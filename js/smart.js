// AI 목소리 분리, 대사 자동 찾기, 자막 파일 읽기
import { encodeAudio } from './media.js';
let worker = null;
export async function separate(buf, onProgress) {
  const n = Math.ceil(buf.duration * 44100), off = new OfflineAudioContext(2, n, 44100), s = off.createBufferSource(); s.buffer = buf; s.connect(off.destination); s.start();
  const r = await off.startRendering(), L = r.getChannelData(0).slice(), R = r.getChannelData(1).slice();
  worker ||= new Worker(new URL('./sep-worker.js', import.meta.url), { type: 'module' });
  const out = await new Promise((ok, no) => { worker.onmessage = ({ data: d }) => { if (d.t === 'p') onProgress?.(d.stage, d.p); else if (d.t === 'done') ok(d); else no(new Error(d.m)); }; worker.onerror = e => { worker = null; no(new Error(e.message || 'AI를 시작하지 못했어요.')); }; worker.postMessage({ L, R }); });
  const bed = new AudioBuffer({ length: n, sampleRate: 44100, numberOfChannels: 2 }); bed.copyToChannel(out.L, 0); bed.copyToChannel(out.R, 1);
  const voice = new Float32Array(n); for (let i = 0; i < n; i++) voice[i] = (L[i] + R[i] - out.L[i] - out.R[i]) / 2;
  return { bed: await encodeAudio(bed), voice };
}
// 분리한 목소리에서 말하는 구간을 찾는다
export function findLines(voice) {
  const sr = 44100, h = sr * 0.05 | 0, r = []; let lp = 0, hp = 0;
  for (let i = 0; i + h <= voice.length; i += h) { let s = 0; for (let j = i; j < i + h; j++) { lp += 0.4 * (voice[j] - lp); hp += 0.03 * (lp - hp); const v = lp - hp; s += v * v; } r.push(Math.sqrt(s / h)); }
  const top = [...r].sort((a, b) => a - b)[Math.floor(r.length * 0.95)] || 0; if (top < 0.002) return [];
  const th = top * 0.16, out = [];
  r.forEach((v, i) => { if (v <= th) return; const t = i * 0.05, l = out.at(-1); if (l && t - l.e < 0.24) l.e = t + 0.05; else out.push({ s: t, e: t + 0.05 }); });
  // 너무 긴 칸은 가장 조용한 순간에서 다시 나눈다
  for (let i = 0; i < out.length; i++) { const l = out[i]; if (l.e - l.s < 3.2) continue; const a = Math.round((l.s + 0.9) / 0.05), b = Math.round((l.e - 0.9) / 0.05); let k = -1, m = top * 0.3; for (let j = a; j < b; j++) { const v = (r[j - 1] + r[j] + r[j + 1]) / 3; if (v < m) { m = v; k = j; } } if (k > 0) { out.splice(i + 1, 0, { s: (k + 1) * 0.05, e: l.e }); l.e = k * 0.05; i--; } }
  return out.filter(l => l.e - l.s >= 0.25).map((l, i, a) => ({ s: Math.max(0, l.s - 0.05), e: Math.min(l.e + 0.1, a[i + 1] ? Math.max(l.e, a[i + 1].s - 0.06) : 1e9), t: '' }));
}
function pitchOf(x, s, e) {
  const sr = 44100, D = 4, n = 1024, f0 = []; for (let t = s; t < e; t += 0.06) {
    const o = Math.floor(t * sr); if (o + n * D * 1.5 > x.length) break; const a = new Float32Array(n * 1.5); for (let i = 0; i < a.length; i++) { let q = 0; for (let k = 0; k < D; k++) q += x[o + i * D + k]; a[i] = q; }
    let e0 = 0; for (let i = 0; i < n; i++) e0 += a[i] * a[i]; if (e0 < 1e-3) continue; let best = 0, lag = 0;
    for (let l = 28; l < 150; l++) { let c = 0, e1 = 0; for (let i = 0; i < n; i++) { c += a[i] * a[i + l]; e1 += a[i + l] ** 2; } c /= Math.sqrt(e0 * e1) + 1e-9; if (c > best + 0.02) { best = c; lag = l; } }
    if (best > 0.6) f0.push(sr / D / lag);
  } return f0.length > 2 ? f0.sort((a, b) => a - b)[f0.length >> 1] : null;
}
// 목소리 높이가 뚜렷하게 둘로 갈리면 두 배역으로 나눈다
export function splitByPitch(voice, lines, lo, hi) {
  const p = lines.map(l => pitchOf(voice, l.s, l.e)), k = p.filter(Boolean).map(Math.log).sort((a, b) => a - b); for (const l of lines) l.c = lo; if (k.length < 3) return false;
  let a = k[0], b = k.at(-1); for (let i = 0; i < 12; i++) { const A = k.filter(v => Math.abs(v - a) <= Math.abs(v - b)), Z = k.filter(v => Math.abs(v - a) > Math.abs(v - b)); if (!Z.length) return false; a = A.reduce((x, y) => x + y) / A.length; b = Z.reduce((x, y) => x + y) / Z.length; }
  if (b - a < Math.log(1.35)) return false; lines.forEach((l, i) => { if (p[i] && Math.log(p[i]) > (a + b) / 2) l.c = hi; }); return true;
}
export async function readSubs(file) {
  const b = await file.arrayBuffer(), u = new Uint8Array(b); let x;
  if (u[0] === 0xff && u[1] === 0xfe) x = new TextDecoder('utf-16le').decode(b); else if (u[0] === 0xfe && u[1] === 0xff) x = new TextDecoder('utf-16be').decode(b);
  else try { x = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { x = new TextDecoder('euc-kr').decode(b); }
  return parseSubs(x);
}
export function parseSubs(x) {
  x = x.replace(/^\ufeff/, '').replace(/\r/g, ''); const T = s => s.trim().replace(',', '.').split(':').reduce((a, v) => a * 60 + parseFloat(v), 0), out = [];
  const clean = s => { const d = new DOMParser().parseFromString(s.replace(/<br\s*\/?>/gi, ' '), 'text/html'); return (d.body.textContent || '').replace(/\{[^}]*\}/g, '').replace(/\s+/g, ' ').trim(); };
  if (/<sync/i.test(x)) { const m = [...x.matchAll(/<sync\s+start\s*=\s*"?(\d+)"?[^>]*>([\s\S]*?)(?=<sync|<\/body|$)/gi)]; m.forEach((k, i) => { const t = clean(k[2]); if (t) out.push({ s: k[1] / 1000, e: m[i + 1] ? Math.min(m[i + 1][1] / 1000, k[1] / 1000 + 8) : k[1] / 1000 + 3, t }); }); }
  else if (/^Dialogue:/m.test(x)) { const f = (x.match(/\[Events\][\s\S]*?^Format:(.*)$/m)?.[1] || 'Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text').split(',').map(s => s.trim().toLowerCase()); for (const [, d] of x.matchAll(/^Dialogue:(.*)$/gm)) { const p = d.split(','), g = k => p[f.indexOf(k)] || '', t = clean(p.slice(f.length - 1).join(',').replace(/\\[Nnh]/g, ' ')); if (t && !/\\p[1-9]/.test(d)) out.push({ s: T(g('start')), e: T(g('end')), t, who: g('name').trim() }); } }
  else for (const m of x.matchAll(/([\d:]+[.,]\d+)\s*-->\s*([\d:]+[.,]\d+)[^\n]*\n([\s\S]*?)(?=\n\s*\n|$)/g)) { const t = clean(m[3]); if (t) out.push({ s: T(m[1]), e: T(m[2]), t, who: m[3].match(/<v\s+([^>]+)>/)?.[1] }); }
  return out.filter(l => l.e > l.s && Number.isFinite(l.s)).sort((a, b) => a.s - b.s);
}
