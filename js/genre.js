// 장르 바꾸기: 같은 장면에 새 음악과 색을 입힌다. 음악은 전부 여기서 합성한 창작곡이다.
import { noiseBuf } from './audio.js';
import { W, H } from './scenes.js';
export const GENRES = { horror: ['공포', '숨소리까지 무섭게'], romance: ['멜로', '눈빛으로 고백하듯이'], news: ['긴급 속보', '아나운서처럼 또박또박'], sports: ['스포츠 중계', '결승전처럼 흥분해서'], noir: ['흑백 영화', '낮고 쓸쓸하게'], arcade: ['오락실 게임', '게임 캐릭터처럼 과장해서'], saga: ['사극', '근엄하게, 어투는 옛날식으로'] };
const mtof = m => 440 * 2 ** ((m - 69) / 12);
const cache = new Map();
export function genreBgm(id, dur) { const k = id + dur; if (!cache.has(k)) { if (cache.size > 4) cache.delete(cache.keys().next().value); cache.set(k, compose(id, dur)); } return cache.get(k); }
// 한 바퀴만 작곡하고 여운을 겹쳐 가며 이어 붙인다 (긴 장면에서도 금방 준비된다)
const LOOP = { horror: 18, romance: 22.4, news: 8, sports: 7.36, noir: 17.6, arcade: 9.6, saga: 14.4 }, TAIL = 2.5;
async function compose(id, dur) {
  const n = LOOP[id]; if (dur <= n + TAIL) return score(id, dur, dur);
  const one = await score(id, n, n + TAIL), sr = one.sampleRate, out = new AudioBuffer({ length: Math.ceil(dur * sr), sampleRate: sr, numberOfChannels: 2 });
  for (let c = 0; c < 2; c++) { const a = one.getChannelData(c), b = out.getChannelData(c); for (let at = 0; at < dur; at += n) { const o = Math.round(at * sr); for (let i = 0; i < a.length && o + i < b.length; i++) b[o + i] += a[i]; } }
  return out;
}
async function score(id, dur, len) {
  const sr = 44100, o = new OfflineAudioContext(2, Math.ceil(len * sr), sr), out = o.createGain(), comp = o.createDynamicsCompressor(), nb = noiseBuf(o, 0.5, 3); out.gain.value = 0.5; out.connect(comp).connect(o.destination);
  const note = (t, m, d, { type = 'triangle', v = 0.2, a = 0.01, cut = 6000, pan = 0, vib = 0 } = {}) => {
    if (t >= dur) return; const s = o.createOscillator(), g = o.createGain(), f = o.createBiquadFilter(), p = o.createStereoPanner(); s.type = type; s.frequency.value = mtof(m); f.frequency.value = cut; p.pan.value = pan;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, d * 0.6)); g.gain.linearRampToValueAtTime(0, t + d); s.connect(f).connect(g).connect(p).connect(out);
    if (vib) { const l = o.createOscillator(), lg = o.createGain(); l.frequency.value = 5.5; lg.gain.value = vib; l.connect(lg).connect(s.frequency); l.start(t); l.stop(t + d); } s.start(t); s.stop(t + d + 0.02);
  };
  const hit = (t, f, v, q = 1, type = 'bandpass') => { if (t >= dur) return; const s = o.createBufferSource(), b = o.createBiquadFilter(), g = o.createGain(); s.buffer = nb; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = v; s.connect(b).connect(g).connect(out); s.start(t); };
  const kick = (t, v = 0.7, f = 110) => { if (t >= dur) return; const s = o.createOscillator(), g = o.createGain(); s.frequency.setValueAtTime(f, t); s.frequency.exponentialRampToValueAtTime(40, t + 0.14); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35); s.connect(g).connect(out); s.start(t); s.stop(t + 0.36); };
  const each = (step, fn) => { for (let t = 0, i = 0; t < dur; t += step, i++) fn(t, i); };
  if (id === 'horror') {
    each(6, t => { for (const [m, p] of [[33, -0.5], [39, 0.5], [34, 0]]) note(t, m, 6.4, { type: 'sawtooth', v: 0.13, a: 2, cut: 260, pan: p }); });
    each(1.5, (t, i) => { kick(t, 0.6, 70); kick(t + 0.28, 0.4, 60); if (i % 4 === 2) note(t + 0.7, [87, 88, 93, 86][(i >> 2) % 4], 2.4, { type: 'sine', v: 0.1, vib: 14, pan: i % 8 < 4 ? -0.7 : 0.7 }); if (i % 6 === 5) hit(t, 900, 0.7, 6); });
  }
  if (id === 'romance') { const C = [[60, 64, 67, 71], [57, 60, 64, 69], [53, 57, 60, 64], [55, 59, 62, 67]], M = [76, 74, 71, 79, 76, 72, 74, 71]; each(2.8, (t, i) => { const c = C[i % 4]; c.forEach((m, k) => note(t, m - 12, 3, { v: 0.09, a: 0.5, cut: 1200, pan: k / 3 - 0.5 })); for (let k = 0; k < 8; k++) note(t + k * 0.35, c[[0, 1, 2, 3, 2, 3, 1, 2][k]] + 12, 0.8, { type: 'sine', v: 0.13, pan: 0.3 }); note(t + 0.7, M[i % 8], 1.9, { type: 'sine', v: 0.14, a: 0.15, vib: 4 }); }); }
  if (id === 'news') each(0.25, (t, i) => { const c = [[45, 57], [45, 57], [41, 53], [43, 55]][(i >> 3) % 4]; note(t, c[0] + (i % 2) * 12, 0.2, { type: 'sawtooth', v: 0.16, cut: 900 }); if (i % 2 === 0) hit(t, 7000, 0.18, 1, 'highpass'); if (i % 8 === 0) { kick(t); for (const m of [c[1], c[1] + 7, c[1] + 12]) note(t, m, 0.7, { type: 'sawtooth', v: 0.08, cut: 2600 }); } if (i % 8 === 6) note(t, 81, 0.16, { type: 'square', v: 0.05 }); });
  if (id === 'sports') { each(0.23, (t, i) => { if (i % 4 === 0) kick(t, 0.8); if (i % 4 === 2) hit(t, 1800, 0.7); hit(t, 8000, 0.14, 1, 'highpass'); const r = [40, 40, 43, 45][(i >> 3) % 4]; note(t, r + (i % 4 === 3 ? 12 : 0), 0.2, { type: 'sawtooth', v: 0.2, cut: 800 }); if ([0, 3, 6].includes(i % 8)) for (const m of [r + 24, r + 31, r + 36]) note(t, m, 0.22, { type: 'square', v: 0.05, cut: 3000 }); }); each(0.4, t => hit(t, 700, 0.22, 0.3)); }
  if (id === 'noir') { const B = [38, 41, 45, 44, 43, 46, 50, 49], L = [69, 68, 65, 62, 64, 65, 60, 62]; each(0.55, (t, i) => { note(t, B[i % 8], 0.5, { v: 0.32, cut: 700 }); if (i % 2) hit(t, 6000, 0.16, 1, 'highpass'); if (i % 2) hit(t + 0.36, 6000, 0.08, 1, 'highpass'); if (i % 4 === 1) note(t + 0.18, L[(i >> 2) % 8], 1.5, { type: 'sawtooth', v: 0.1, a: 0.12, cut: 1300, vib: 3 }); if (i % 8 === 0) for (const m of [57, 60, 64]) note(t, m, 1.6, { v: 0.06, cut: 1500 }); }); }
  if (id === 'arcade') { const M = [72, 76, 79, 76, 74, 77, 81, 77, 71, 74, 79, 74, 72, 79, 76, 84]; each(0.15, (t, i) => { note(t, M[i % 16] + ((i >> 5) % 2 ? 5 : 0), 0.13, { type: 'square', v: 0.09 }); if (i % 2 === 0) note(t, [36, 41, 43, 36][(i >> 2) % 4] + (i % 4 ? 12 : 0), 0.14, { type: 'triangle', v: 0.3 }); if (i % 8 === 4) hit(t, 3000, 0.4); if (i % 8 === 0) kick(t, 0.5); }); }
  if (id === 'saga') { const P = [57, 60, 62, 64, 67], S = [3, 4, 3, 2, 1, 2, 0, 1, 2, 4, 3, 1, 2, 1, 0, 0]; each(0.9, (t, i) => { if (i % 4 === 0) { kick(t, 1, 95); hit(t, 200, 0.5); } if (i % 4 === 3) { kick(t + 0.45, 0.6, 95); hit(t + 0.65, 1500, 0.3, 3); } note(t, P[S[i % 16]] + 12, 1.2, { type: 'triangle', v: 0.2, a: 0.02, cut: 2200, vib: 7 }); if (i % 3 === 0) note(t + 0.45, P[S[(i + 5) % 16]], 0.7, { v: 0.12, pan: 0.5 }); }); each(7.2, t => note(t, 45, 7.4, { type: 'sawtooth', v: 0.05, a: 1.5, cut: 500 })); }
  return o.startRendering();
}
let small = null;
export function dress(g, id, t, title) {   // 그려진 장면 위에 장르 색과 소품을 얹는다
  const full = (op, c) => { g.globalCompositeOperation = op; g.fillStyle = c; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; };
  const tag = (x, y, s, bg, fg, z = 34) => { g.font = `800 ${z}px sans-serif`; g.textAlign = 'left'; g.textBaseline = 'middle'; const w = Math.min(g.measureText(s).width, 900) + 32; g.fillStyle = bg; g.fillRect(x, y, w, z * 1.7); g.fillStyle = fg; g.fillText(s, x + 16, y + z * 0.87, 900); return x + w; };
  g.save();
  if (id === 'horror') { full('multiply', Math.sin(t * 21) > 0.93 ? '#1c2a38' : '#5b7f96'); const v = g.createRadialGradient(W / 2, H / 2, 160, W / 2, H / 2, 720); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.92)'); g.fillStyle = v; g.fillRect(0, 0, W, H); }
  if (id === 'romance') { full('soft-light', '#ff8fb0'); g.fillStyle = 'rgba(255,170,195,.75)'; for (let i = 0; i < 12; i++) { const p = (t * 0.09 + i * 0.083) % 1, x = (i * 397 % W) + Math.sin(t + i) * 30, y = H + 40 - p * (H + 80), s = 9 + i % 4 * 5; g.beginPath(); g.moveTo(x, y + s); g.bezierCurveTo(x - s * 2, y - s * 0.4, x - s * 0.8, y - s * 1.6, x, y - s * 0.5); g.bezierCurveTo(x + s * 0.8, y - s * 1.6, x + s * 2, y - s * 0.4, x, y + s); g.fill(); } }
  if (id === 'news') { const x = tag(36, 34, '긴급 속보', '#d8232a', '#fff'); tag(x, 34, title, '#f4f6f8', '#15223a'); g.fillStyle = 'rgba(16,24,40,.75)'; g.fillRect(W - 176, 34, 148, 58); g.font = '800 30px sans-serif'; g.fillStyle = Math.sin(t * 6) > 0 ? '#ff4040' : '#701818'; g.beginPath(); g.arc(W - 150, 63, 11, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillText('생중계', W - 128, 64); }
  if (id === 'sports') { const x = tag(36, 34, '결승전', '#0f3d2e', '#fff', 30), y = tag(x, 34, '연기 3 : 3 웃음', '#fff', '#0f3d2e', 30); tag(y, 34, `연장 ${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`, '#ffd23f', '#10201f', 30); }
  if (id === 'noir') { full('saturation', '#000'); full('multiply', '#d6d6d6'); g.fillStyle = 'rgba(255,255,255,.22)'; const k = Math.floor(t * 12); for (let i = 0; i < 3; i++) g.fillRect((k * 131 + i * 487) % W, 0, 2, H); for (let i = 0; i < 9; i++) g.fillRect((k * 277 + i * 613) % W, (k * 89 + i * 211) % H, 3, 5); }
  if (id === 'arcade') { small ||= new OffscreenCanvas(256, 144); const s = small.getContext('2d'); s.drawImage(g.canvas, 0, 0, 256, 144); g.imageSmoothingEnabled = false; g.drawImage(small, 0, 0, W, H); g.fillStyle = 'rgba(0,0,0,.2)'; for (let y = 0; y < H; y += 5) g.fillRect(0, y, W, 2); g.font = '700 32px monospace'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(`점수 ${String(Math.floor(t * 137)).padStart(6, '0')}`, 40, 52); g.fillStyle = '#ff5a5a'; g.fillText('♥♥♥', W - 130, 52); }
  if (id === 'saga') { full('color', 'rgba(170,120,55,.6)'); full('multiply', '#f0dcb4'); g.fillStyle = '#7d1f1a'; g.fillRect(W - 96, 40, 58, Math.min(12, title.length) * 40 + 24); g.fillStyle = '#fbeecb'; g.font = '700 32px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; [...title].slice(0, 12).forEach((c, i) => g.fillText(c, W - 67, 72 + i * 40)); }
  g.restore();
}
