// 마이크, 정밀 녹음, 목소리 효과, 배경음 처리, 싱크 점수
export let ctx = null, master = null;
export const vols = { all: +(localStorage.volAll ?? 1), bgm: +(localStorage.volBgm ?? 1) };
export function setVol(k, v) { vols[k] = v; localStorage[k === 'all' ? 'volAll' : 'volBgm'] = v; if (k === 'all' && master) master.gain.value = v; }
let micStream = null, micSrc = null, chatGain = null, analyser = null, tap = null;
export let chatOut = null;           // 음성 채팅으로 나가는 고정 스트림
export const RATE = 24000;           // 녹음 전송용 샘플레이트
const listeners = new Set();

const WORKLET = `registerProcessor('tap', class extends AudioWorkletProcessor {
  process(i){ const c=i[0][0]; if(c) this.port.postMessage({f:currentFrame,d:c.slice()}); return true; } });`;

export async function initAudio() {
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: 'interactive' });
    const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
    await ctx.audioWorklet.addModule(url);
    master = ctx.createGain(); master.gain.value = vols.all; master.connect(ctx.destination);
    chatGain = ctx.createGain(); chatGain.gain.value = 0;
    const dest = ctx.createMediaStreamDestination();
    chatGain.connect(dest); chatOut = dest.stream;
    analyser = ctx.createAnalyser(); analyser.fftSize = 1024;
    tap = new AudioWorkletNode(ctx, 'tap', { numberOfOutputs: 0 });
    tap.port.onmessage = e => { for (const l of listeners) l(e.data); };
  }
  if (ctx.state !== 'running') await ctx.resume();
}
export async function openMic({ deviceId, headset = true } = {}) {
  await initAudio();
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('이 주소에서는 마이크를 쓸 수 없어요. https 주소로 접속해 주세요.');
  const s = await navigator.mediaDevices.getUserMedia({ audio: {
    deviceId: deviceId ? { exact: deviceId } : undefined, channelCount: 1,
    echoCancellation: !headset, noiseSuppression: !headset, autoGainControl: true } });
  micSrc?.disconnect(); micStream?.getTracks().forEach(t => t.stop());
  micStream = s; micSrc = ctx.createMediaStreamSource(s);
  micSrc.connect(chatGain); micSrc.connect(analyser); micSrc.connect(tap);
}
export const hasMic = () => !!micStream && micStream.getAudioTracks()[0]?.readyState === 'live';
export const setChat = on => { if (chatGain) chatGain.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.02); };
export function micLevel() {
  if (!analyser) return 0;
  const a = new Float32Array(analyser.fftSize); analyser.getFloatTimeDomainData(a);
  let s = 0; for (const v of a) s += v * v; return Math.sqrt(s / a.length);
}

// t0(오디오 시계)부터 dur초를 샘플 단위로 맞춰 녹음한다
export class Recorder {
  constructor(t0, dur) {
    this.sr = ctx.sampleRate;
    // 화면이 소리 출력 지연만큼 늦게 보이므로 그만큼 녹음도 늦춰서 잘라낸다
    this.f0 = Math.round((t0 + (ctx.outputLatency || ctx.baseLatency || 0) + 0.02) * this.sr);
    this.buf = new Float32Array(Math.ceil(dur * this.sr)); this.env = [];
    this.fn = ({ f, d }) => {
      let s = 0; for (const v of d) s += v * v;
      const at = f - this.f0;
      if (at >= 0) this.env.push([at / this.sr, Math.sqrt(s / d.length)]);
      for (let i = 0; i < d.length; i++) { const p = at + i; if (p >= 0 && p < this.buf.length) this.buf[p] = d[i]; }
    };
    listeners.add(this.fn);
  }
  stop() { listeners.delete(this.fn); return this.buf; }
}

export const FX = [['none', '그대로'], ['helium', '헬륨'], ['kid', '꼬마'], ['deep', '굵은 목소리'], ['monster', '괴물'], ['robot', '로봇'],
  ['phone', '전화기'], ['mega', '확성기'], ['cave', '동굴'], ['echo', '메아리'], ['shiver', '덜덜'], ['water', '물속']];

function pitch(x, ratio, sr) {
  const win = Math.round(sr * 0.05), out = new Float32Array(x.length), half = win >> 1;
  const at = p => { const i = Math.floor(p), f = p - i; return (x[i] || 0) * (1 - f) + (x[i + 1] || 0) * f; };
  let ph = 0;
  for (let n = 0; n < x.length; n++) {
    const a = ph, b = (ph + 0.5) % 1, ga = Math.sin(Math.PI * a) ** 2;
    out[n] = at(n + half - a * win) * ga + at(n + half - b * win) * (1 - ga);
    ph = (ph + (1 - ratio) / win) % 1; if (ph < 0) ph += 1;
  }
  return out;
}
const curve = k => Float32Array.from({ length: 512 }, (_, i) => Math.tanh(k * (i / 255.5 - 1)));
export function noiseBuf(c, sec, decay) {
  const b = c.createBuffer(1, Math.ceil(sec * c.sampleRate), c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (decay ? (1 - i / d.length) ** decay : 1);
  return b;
}
async function render(x, sr, wire) {
  const off = new OfflineAudioContext(1, x.length, RATE), b = off.createBuffer(1, x.length, sr);
  b.copyToChannel(x, 0);
  const s = off.createBufferSource(); s.buffer = b; wire(off, s, off.destination); s.start();
  return (await off.startRendering()).getChannelData(0);
}
export async function toRate(raw, sr) {
  const n = Math.max(1, Math.round(raw.length * RATE / sr));
  const off = new OfflineAudioContext(1, n, RATE), b = off.createBuffer(1, raw.length, sr);
  b.copyToChannel(raw, 0);
  const s = off.createBufferSource(); s.buffer = b; s.connect(off.destination); s.start();
  return (await off.startRendering()).getChannelData(0).slice();
}
const bi = (o, type, f, q = 0.8) => { const n = o.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
const chain = (...n) => n.reduce((a, b) => (a.connect(b), b));
export async function applyFx(x, fx) {
  const P = { helium: 1.65, kid: 1.32, deep: 0.8, monster: 0.6 }[fx];
  if (P) x = pitch(x, P, RATE);
  if (fx === 'monster') return render(x, RATE, (o, s, d) => { const w = o.createWaveShaper(); w.curve = curve(2.5); chain(s, w, bi(o, 'lowpass', 3500), d); });
  if (fx === 'robot') return render(x, RATE, (o, s, d) => {
    const ring = o.createGain(), osc = o.createOscillator(), w = o.createWaveShaper(); ring.gain.value = 0; w.curve = curve(3);
    osc.type = 'square'; osc.frequency.value = 62; osc.connect(ring.gain); osc.start(); chain(s, ring, w, bi(o, 'lowpass', 5000), d); });
  if (fx === 'phone') return render(x, RATE, (o, s, d) => { const w = o.createWaveShaper(); w.curve = curve(3); chain(s, bi(o, 'highpass', 600), w, bi(o, 'lowpass', 2800), d); });
  if (fx === 'mega') return render(x, RATE, (o, s, d) => { const w = o.createWaveShaper(); w.curve = curve(12); const g = o.createGain(); g.gain.value = 0.6; chain(s, bi(o, 'highpass', 450), w, bi(o, 'peaking', 1600, 1.5), bi(o, 'lowpass', 4200), g, d); });
  if (fx === 'cave') return render(x, RATE, (o, s, d) => { const c = o.createConvolver(); c.buffer = noiseBuf(o, 1.8, 3); const w = o.createGain(); w.gain.value = 0.9; s.connect(d); chain(s, c, w, d); });
  if (fx === 'echo') return render(x, RATE, (o, s, d) => { const dl = o.createDelay(1), g = o.createGain(); dl.delayTime.value = 0.28; g.gain.value = 0.45; s.connect(d); chain(s, dl, g, d); g.connect(dl); });
  if (fx === 'shiver') return render(x, RATE, (o, s, d) => { const dl = o.createDelay(0.1), osc = o.createOscillator(), g = o.createGain(); dl.delayTime.value = 0.012; osc.frequency.value = 8; g.gain.value = 0.004; chain(osc, g, dl.delayTime); osc.start(); chain(s, dl, d); });
  if (fx === 'water') return render(x, RATE, (o, s, d) => { const f = bi(o, 'lowpass', 650, 6), osc = o.createOscillator(), g = o.createGain(); osc.frequency.value = 2.3; g.gain.value = 280; chain(osc, g, f.frequency); osc.start(); chain(s, f, d); });
  return x.slice();
}
export function normalize(x) {
  let p = 0; for (const v of x) p = Math.max(p, Math.abs(v));
  if (p > 0.02) { const g = Math.min(0.85 / p, 8); for (let i = 0; i < x.length; i++) x[i] *= g; }
  return x;
}
export const shift = (x, sec) => { const o = new Float32Array(x.length), n = Math.round(sec * RATE); for (let i = 0; i < x.length; i++) o[i] = x[i - n] || 0; return o; };
export const toI16 = x => Int16Array.from(x, v => Math.max(-1, Math.min(1, v)) * 32767);
export function i16Buffer(i16) {
  const b = ctx.createBuffer(1, Math.max(1, i16.length), RATE), d = b.getChannelData(0);
  for (let i = 0; i < i16.length; i++) d[i] = i16[i] / 32767;
  return b;
}

// 대사 구간을 목소리로 얼마나 채웠는지, 구간 밖으로 얼마나 삐져나갔는지
export function syncScore(x, start, lines) {
  const n = Math.round(RATE * 0.02), rms = [];
  for (let i = 0; i + n <= x.length; i += n) { let s = 0; for (let j = i; j < i + n; j++) s += x[j] * x[j]; rms.push(Math.sqrt(s / n)); }
  const top = [...rms].sort((a, b) => a - b)[Math.floor(rms.length * 0.95)] || 0;
  if (top < 0.01) return 0;
  const th = Math.max(0.01, top * 0.15);
  let voiced = 0, spill = 0; const cov = lines.map(() => [0, 0]);
  rms.forEach((r, i) => {
    const t = start + i * 0.02, on = r > th; let near = false;
    lines.forEach((l, k) => { if (t >= l.s && t <= l.e) { cov[k][0]++; if (on) cov[k][1]++; } if (t > l.s - 0.2 && t < l.e + 0.2) near = true; });
    if (on) { voiced++; if (!near) spill++; }
  });
  const c = cov.reduce((a, [t, v]) => a + Math.min(1, (t ? v / t : 0) / 0.6), 0) / (cov.length || 1);
  return Math.round(100 * c * (1 - 0.7 * (voiced ? spill / voiced : 0)));
}

// 원본 소리에서 목소리를 지운 배경음 만들기
export function makeBgm(orig, lines, mode) {
  if (!orig || mode === 'mute') return null;
  if (mode === 'ai') mode = 'duck'; // 분리한 배경음이 없을 때의 대비책
  if (mode === 'keep') return orig;
  const sr = orig.sampleRate, n = orig.length, L = orig.getChannelData(0), R = orig.numberOfChannels > 1 ? orig.getChannelData(1) : L;
  const out = new AudioBuffer({ length: n, sampleRate: sr, numberOfChannels: 2 }), a = out.getChannelData(0), b = out.getChannelData(1);
  if (mode === 'center') {
    // 양쪽에 똑같이 들어간 소리(대개 목소리)를 빼고 저음만 살린다
    const k = 1 - Math.exp(-2 * Math.PI * 130 / sr); let lp = 0, lp2 = 0;
    for (let i = 0; i < n; i++) { const m = (L[i] + R[i]) / 2; lp += k * (m - lp); lp2 += k * (lp - lp2); const d = (L[i] - R[i]) * 0.8; a[i] = d + lp2; b[i] = -d + lp2; }
    return out;
  }
  a.set(L); b.set(R);
  const g = new Float32Array(n).fill(1), f = 0.06;
  for (const l of lines) for (let i = Math.max(0, Math.floor((l.s - f) * sr)); i < Math.min(n, (l.e + f) * sr); i++) {
    const t = i / sr; g[i] = Math.min(g[i], t < l.s ? (l.s - t) / f : t > l.e ? (t - l.e) / f : 0);
  }
  for (let i = 0; i < n; i++) { a[i] *= g[i]; b[i] *= g[i]; }
  return out;
}
export function beep(f = 660, d = 0.09, v = 0.12) {
  if (!ctx) return; const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = f; g.gain.setValueAtTime(v, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + d);
  o.connect(g).connect(master); o.start(); o.stop(ctx.currentTime + d);
}
