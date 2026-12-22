// 효과음 버튼. 전부 합성음이라 저작권 걱정이 없다.
import { ctx, master, noiseBuf, RATE } from './audio.js';
export const SFX = [['boom', '두둥'], ['bleep', '삐—'], ['clap', '짝짝짝'], ['fail', '띠로리'], ['fanfare', '빰빠밤'], ['drum', '두구두구'], ['cricket', '썰렁'], ['ding', '딩동'], ['boing', '뿅'], ['violin', '슬픈 음악']];
const LEN = { boom: 1.8, bleep: 0.7, clap: 1.8, fail: 1.5, fanfare: 1.4, drum: 1.8, cricket: 1.8, ding: 1.2, boing: 0.6, violin: 3 };
const made = new Map();
export function sfxBuf(id) {
  if (!LEN[id]) return Promise.resolve(null);
  if (!made.has(id)) made.set(id, build(id)); return made.get(id);
}
async function build(id) {
  const o = new OfflineAudioContext(1, LEN[id] * RATE, RATE), out = o.createDynamicsCompressor(); out.connect(o.destination);
  const tone = (t, f, d, v = 0.3, type = 'sine', to = f, att = 0.01) => { const a = o.createOscillator(), g = o.createGain(); a.type = type; a.frequency.setValueAtTime(f, t); a.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + att); g.gain.exponentialRampToValueAtTime(0.001, t + d); a.connect(g).connect(out); a.start(t); a.stop(t + d); return a; };
  const nb = noiseBuf(o, 0.4, 4), hit = (t, f, v, q = 1) => { const s = o.createBufferSource(), b = o.createBiquadFilter(), g = o.createGain(); s.buffer = nb; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = v; s.connect(b).connect(g).connect(out); s.start(t, 0, 0.3); };
  if (id === 'boom') { tone(0, 95, 1.7, 0.9, 'sine', 42); hit(0, 300, 1.2); }
  if (id === 'bleep') { const a = o.createOscillator(), g = o.createGain(); a.frequency.value = 1000; g.gain.value = 0.3; a.connect(g).connect(out); a.start(0); a.stop(0.65); }
  if (id === 'clap') for (let i = 0; i < 70; i++) hit(Math.random() * 1.4, 900 + Math.random() * 1500, 0.35, 1.5);
  if (id === 'fail') [[0, 392], [0.28, 370], [0.56, 349]].forEach(([t, f]) => tone(t, f, 0.27, 0.25, 'sawtooth')), tone(0.84, 330, 0.65, 0.28, 'sawtooth', 294);
  if (id === 'fanfare') { [[0, 523], [0.14, 523], [0.28, 523]].forEach(([t, f]) => tone(t, f, 0.13, 0.25, 'square')); for (const f of [523, 659, 784, 1047]) tone(0.42, f, 0.9, 0.14, 'sawtooth'); }
  if (id === 'drum') { for (let t = 0; t < 1.35; t += 0.055) { hit(t, 220, 0.3 + t * 0.4); } hit(1.42, 5000, 0.9, 0.4); tone(1.42, 120, 0.3, 0.8, 'sine', 50); }
  if (id === 'cricket') for (const t of [0, 0.7, 1.35]) for (let k = 0; k < 4; k++) tone(t + k * 0.055, 4300, 0.045, 0.16, 'sine', 4500, 0.005);
  if (id === 'ding') { tone(0, 988, 0.6, 0.35); tone(0.3, 784, 0.85, 0.35); }
  if (id === 'boing') tone(0, 240, 0.4, 0.5, 'triangle', 1300);
  if (id === 'violin') [[0, 659], [0.7, 622], [1.4, 587], [2, 554]].forEach(([t, f], i) => { const a = tone(t, f, i === 3 ? 0.95 : 0.75, 0.16, 'sawtooth', f, 0.12), l = o.createOscillator(), g = o.createGain(); l.frequency.value = 6; g.gain.value = 9; l.connect(g).connect(a.frequency); l.start(); });
  return o.startRendering();
}
export async function playSfx(id, gain = 0.8) { const b = await sfxBuf(id); if (!b || !ctx) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = gain; s.connect(g).connect(master); s.start(); }
// 녹음(24kHz)에 효과음을 섞는다. list: [{id, t}] (t는 녹음 시작 기준 초)
export async function mixSfx(x, list) {
  for (const { id, t } of list) { const b = await sfxBuf(id); if (!b) continue; const d = b.getChannelData(0), o = Math.round(t * RATE); for (let i = 0; i < d.length && o + i < x.length; i++) if (o + i >= 0) x[o + i] += d[i] * 0.7; }
  return x;
}
