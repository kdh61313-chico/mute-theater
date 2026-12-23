// 영상(또는 기본 장면) + 배경음 + 녹음을 오디오 시계 하나에 맞춰 재생한다
import { ctx, master, vols, makeBgm, i16Buffer, RATE } from './audio.js';
import { SCENES, drawScene, sceneMusic, W, H } from './scenes.js';
import { genreBgm, dress } from './genre.js';
import { drawCues } from './cues.js';
import { NA } from './fun.js';
export const FONT = '"IBM Plex Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const cache = new Map();
const decode = b => b ? b.arrayBuffer().then(x => ctx.decodeAudioData(x)).catch(() => null) : null;
export async function clipAudio(clip) {
  const k = clip.id + '|' + (clip.bed?.size || 0);
  if (!cache.has(k)) {
    if (cache.size > 5) cache.delete(cache.keys().next().value);
    const [orig, bed] = await Promise.all(clip.builtin ? [sceneMusic(clip), null] : [decode(clip.video), decode(clip.bed)]); cache.set(k, { orig, bed });
  }
  const a = cache.get(k); return clip.genre ? { ...a, gen: await genreBgm(clip.genre, clip.dur) } : a;
}
export const bgmOf = (clip, { orig, bed, gen }) => gen || (clip.bgm === 'ai' && bed ? bed : makeBgm(orig, clip.lines.filter(l => l.c !== NA), clip.bgm));
export function takeBuffer(t) { return t.buf || (t.buf = i16Buffer(t.pcm)); }
export function mouthOf(takes) {
  const f = t => cid => {
    let m = 0;
    for (const k of takes) if (k.c === cid) { const i = Math.floor((t - k.start) * RATE); if (i < 0 || i >= k.pcm.length) continue; let s = 0; const e = Math.min(k.pcm.length, i + 700); for (let j = i; j < e; j += 4) s += (k.pcm[j] / 32767) ** 2; m = Math.max(m, Math.min(1, Math.sqrt(s / 175) * 5)); }
    return m;
  };
  f.cues = takes.flatMap(k => (k.cues || []).map(x => [...x, k.c])); return f;
}
export const idleMouth = clip => t => cid => clip.lines.some(l => l.c === cid && t >= l.s && t < l.e) ? 0.35 + 0.35 * Math.sin(t * 19) + 0.25 * Math.sin(t * 31) : 0;
export function drawSub(g, clip, t) {
  const ls = clip.lines.filter(l => l.t && t >= l.s && t < l.e + 0.15).slice(0, 3); if (!ls.length) return;
  g.font = `700 40px ${FONT}`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 9; g.strokeStyle = '#000';
  ls.reverse().forEach((l, i) => { const y = H - 44 - i * 52; g.fillStyle = clip.chars.find(c => c.id === l.c)?.color || '#fff'; g.strokeText(l.t, W / 2, y, W - 80); g.fillText(l.t, W / 2, y, W - 80); });
}
export function paint(g, clip, t, src, mouth, subs) {
  if (clip.builtin) drawScene(g, clip, t, mouth(t));
  else {
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    const w = src?.videoWidth || src?.width, h = src?.videoHeight || src?.height;
    if (w) { const k = Math.min(W / w, H / h); g.drawImage(src, (W - w * k) / 2, (H - h * k) / 2, w * k, h * k); }
  }
  if (clip.genre) dress(g, clip.genre, t, clip.title);
  if (subs) drawSub(g, clip, t);
  if (mouth?.cues?.length) drawCues(g, mouth.cues, t, W, FONT, clip.chars);
  if (clip.sting && t >= clip.sting.t) {   // 밈 장면의 마무리 자막
    const k = Math.min(1, (t - clip.sting.t) / 0.18), z = 1.5 - 0.5 * k; g.fillStyle = `rgba(0,0,0,${0.5 * k})`; g.fillRect(0, 0, W, H);
    g.save(); g.translate(W / 2, H / 2 + 20); g.rotate(-0.035); g.scale(z, z); g.globalAlpha = k; g.font = `400 84px "Black Han Sans", ${FONT}`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = '#000'; g.fillStyle = '#ffd23f'; g.strokeText(clip.sting.text, 0, 0, W - 120); g.fillText(clip.sting.text, 0, 0, W - 120); g.restore();
  }
}

export class Stage {
  constructor(canvas) { this.cv = canvas; canvas.width = W; canvas.height = H; this.g = canvas.getContext('2d'); this.tok = 0; this.t = 0; this.nodes = []; this.mouth = null; this.subs = false; }
  async load(clip) {
    this.stop(); this.clip = clip; this.mouth = idleMouth(clip);
    await this.audio();
    if (!clip.builtin) {
      const v = this.v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = this.url = URL.createObjectURL(clip.video);
      await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('이 브라우저에서 영상을 재생할 수 없어요. 크롬 최신 버전을 써 주세요.')); });
    }
    await this.seek(0);
  }
  async audio() { this.snd = await clipAudio(this.clip); this.orig = this.snd.orig; this.refresh(); }
  refresh() { this.bgm = bgmOf(this.clip, this.snd); }
  draw(t = this.t) { this.t = t; paint(this.g, this.clip, t, this.v, this.mouth, this.subs); }
  async seek(t) {
    const v = this.v;
    if (v && Math.abs(v.currentTime - t) > 0.01) { v.currentTime = t; await new Promise(r => { const d = setTimeout(r, 2500); v.addEventListener('seeked', () => { clearTimeout(d); r(); }, { once: true }); }); }
    if (this.clip) this.draw(t);
  }
  #node(buf, when, off, dur, gain) {
    if (off < 0) { when -= off; dur += off; off = 0; }
    dur = Math.min(dur, buf.duration - off); if (dur <= 0) return;
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; g.gain.value = gain; s.connect(g).connect(master); s.start(when, off, dur); this.nodes.push(s);
  }
  // audio: 'bgm' | 'orig' | 'none'. onStart(t0)는 소리가 시작될 오디오 시각을 알려준다
  async play({ from = 0, to = this.clip.dur, takes = [], audio = 'bgm', bgmGain = 0.8, onStart, onTick, onEnd } = {}) {
    this.stop(); const tok = ++this.tok; await this.seek(from); if (tok !== this.tok) return;
    const t0 = ctx.currentTime + 0.15, b = audio === 'orig' ? this.orig : audio === 'bgm' ? this.bgm : null;
    if (b) this.#node(b, t0, from, to - from, audio === 'orig' ? 1 : bgmGain * vols.bgm);
    for (const k of takes) this.#node(takeBuffer(k), t0, from - k.start, to - from, k.gain ?? 1);
    onStart?.(t0); this.playing = true; let rolling = false;
    const now = () => from + ctx.currentTime - t0 - (ctx.outputLatency || 0);
    const loop = () => {
      if (tok !== this.tok) return;
      const t = now(), v = this.v;
      if (t >= from && v) {
        if (!rolling) { rolling = true; v.playbackRate = 1; v.play().catch(() => {}); }
        const d = v.currentTime - t; if (Math.abs(d) > 0.3 && !v.seeking) v.currentTime = t + 0.05; else v.playbackRate = Math.abs(d) > 0.04 ? (d > 0 ? 0.94 : 1.06) : 1;
      }
      this.draw(Math.min(to, Math.max(from, t))); onTick?.(this.t);
      this.raf = requestAnimationFrame(loop);
    };
    loop();
    const check = () => { if (tok !== this.tok) return; if (now() >= to) { this.stop(); onEnd?.(); } else this.timer = setTimeout(check, 50); };
    this.timer = setTimeout(check, 50);
  }
  stop() { this.tok++; this.playing = false; cancelAnimationFrame(this.raf); clearTimeout(this.timer); for (const n of this.nodes) { try { n.stop(); } catch {} } this.nodes = []; this.v?.pause(); }
  destroy() { this.stop(); if (this.v) { this.v.removeAttribute('src'); this.v.load(); URL.revokeObjectURL(this.url); } }
}
export const builtinById = id => SCENES.find(s => s.id === id);

// 대사 타이밍 띠: 재생선은 고정되고 대사가 왼쪽으로 흐른다
export function drawStrip(cv, clip, t, { mine = null, env = null, envStart = 0, text = true, only = null } = {}) {
  const r = devicePixelRatio || 1, w = cv.clientWidth, H0 = cv.clientHeight; if (cv.width !== Math.round(w * r)) { cv.width = Math.round(w * r); cv.height = Math.round(H0 * r); }
  const g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, H0);
  const pps = Math.max(80, w / 7), px = w * 0.25, X = s => px + (s - t) * pps;
  g.strokeStyle = 'rgba(238,245,238,.12)'; g.lineWidth = 1; for (let s = Math.ceil(Math.max(0, t - 3)); s <= clip.dur && X(s) < w; s++) { g.beginPath(); g.moveTo(X(s), 0); g.lineTo(X(s), H0); g.stroke(); }
  const lines = clip.lines.filter(l => (!only || only.includes(l)) && X(l.e) > 0 && X(l.s) < w), lanes = [];
  for (const l of lines) {
    let k = lanes.findIndex(e => e <= l.s); if (k < 0) k = lanes.length; if (k > 1) k = 1; lanes[k] = l.e;
    const c = clip.chars.find(c => c.id === l.c), me = !mine || mine === l.c, y = 8 + k * 46, x = X(l.s), ww = (l.e - l.s) * pps;
    g.globalAlpha = me ? 1 : 0.32; g.fillStyle = c.color; g.beginPath(); g.roundRect(x, y, ww, 38, 6); g.fill();
    if (t > l.s && me) { g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.roundRect(x, y, Math.min(ww, (t - l.s) * pps), 38, 6); g.fill(); }
    g.save(); g.beginPath(); g.rect(x, y, ww, 38); g.clip(); g.fillStyle = '#10201f'; g.font = `700 15px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(text && l.t ? l.t : c.name, x + 9, y + 20, Math.max(20, ww - 14)); g.restore(); g.globalAlpha = 1;
  }
  if (env) { g.fillStyle = '#ff5a5a'; for (const [s, v] of env) { const x = X(s + envStart); if (x > 0 && x < px + 2) { const a = Math.min(24, v * 160); g.fillRect(x, H0 - 14 - a / 2, 2, Math.max(1, a)); } } }
  g.fillStyle = '#eef5ee'; g.fillRect(px - 1, 0, 3, H0); g.beginPath(); g.moveTo(px - 7, 0); g.lineTo(px + 8, 0); g.lineTo(px + 0.5, 9); g.fill();
}
