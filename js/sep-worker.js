// Spleeter 2stems로 목소리와 배경음을 나눈다. 모든 계산은 이 브라우저 안에서 한다.
import * as ort from '../vendor/ai/ort.min.js';
const at = f => new URL('../vendor/ai/' + f, import.meta.url).href;
ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = { mjs: at('ort-wasm.js'), wasm: at('ort-wasm-simd-threaded.wasm') };
const N = 4096, HOP = 1024, B = 1024, F = 512, WIN = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
const COS = Float64Array.from({ length: N / 2 }, (_, i) => Math.cos(2 * Math.PI * i / N)), SIN = Float64Array.from({ length: N / 2 }, (_, i) => Math.sin(2 * Math.PI * i / N));
const REV = Uint16Array.from({ length: N }, (_, i) => { let r = 0; for (let b = 0; b < 12; b++) r |= ((i >> b) & 1) << (11 - b); return r; });
function fft(re, im) {
  for (let i = 0; i < N; i++) { const j = REV[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let s = 2; s <= N; s <<= 1) { const h = s >> 1, st = N / s; for (let i = 0; i < N; i += s) for (let k = 0; k < h; k++) { const c = COS[k * st], q = SIN[k * st], a = i + k, b = a + h, x = re[b] * c + im[b] * q, y = im[b] * c - re[b] * q; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
}
let models = null;
async function load(f, base) {
  const r = await fetch(at(f)); if (!r.ok) throw new Error('모델을 내려받지 못했어요.'); const total = +r.headers.get('content-length') || 19.7e6, rd = r.body.getReader(), parts = []; let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; postMessage({ t: 'p', stage: 'load', p: base + Math.min(1, got / total) / 2 }); }
  return ort.InferenceSession.create(await new Blob(parts).arrayBuffer());
}
onmessage = async ({ data: { L, R } }) => {
  try {
    models ||= [await load('vocals.fp16.onnx', 0), await load('accompaniment.fp16.onnx', 0.5)];
    const n = L.length, frames = Math.ceil((n + N) / HOP), oL = new Float32Array(n), oR = new Float32Array(n), norm = new Float32Array(n), re = new Float64Array(N), im = new Float64Array(N);
    for (let f0 = 0; f0 < frames; f0 += F) {
      const x = new Float32Array(2 * F * B), RE = [], IM = [];
      for (let f = 0; f < F && f0 + f < frames; f++) {
        const p = (f0 + f) * HOP - N + HOP; for (let i = 0; i < N; i++) { const j = p + i; re[i] = j >= 0 && j < n ? L[j] * WIN[i] : 0; im[i] = j >= 0 && j < n ? R[j] * WIN[i] : 0; }
        fft(re, im); RE.push(re.slice()); IM.push(im.slice());
        // 왼쪽을 실수부, 오른쪽을 허수부에 넣었으므로 여기서 다시 나눈다
        for (let k = 0; k < B; k++) { const m = (N - k) % N, a = (re[k] + re[m]) / 2, b = (im[k] - im[m]) / 2, c = (im[k] + im[m]) / 2, d = (re[m] - re[k]) / 2; x[f * B + k] = Math.hypot(a, b); x[(F + f) * B + k] = Math.hypot(c, d); }
      }
      const out = []; for (const m of models) out.push((await m.run({ [m.inputNames[0]]: new ort.Tensor('float32', x, [2, 1, F, B]) }))[m.outputNames[0]].data);
      const [V, A] = out, g = [new Float32Array(N / 2 + 1), new Float32Array(N / 2 + 1)];
      for (let f = 0; f < RE.length; f++) {
        for (let c = 0; c < 2; c++) { let tail = 0; for (let k = 0; k < B; k++) { const i = (c * F + f) * B + k, v = V[i] * V[i], a = A[i] * A[i], q = (a + 5e-11) / (v + a + 1e-10); g[c][k] = q; if (k >= B - 64) tail += q / 64; } g[c].fill(tail, B); }
        const r = RE[f], q = IM[f];
        for (let k = 0; k <= N / 2; k++) {
          const m = (N - k) % N, a = (r[k] + r[m]) / 2 * g[0][k], b = (q[k] - q[m]) / 2 * g[0][k], c = (q[k] + q[m]) / 2 * g[1][k], d = (r[m] - r[k]) / 2 * g[1][k];
          // 역변환은 켤레를 취해 같은 FFT로 계산한다
          re[k] = a - d; im[k] = -(b + c); re[m] = a + d; im[m] = -(c - b);
        }
        fft(re, im); const p = (f0 + f) * HOP - N + HOP;
        for (let i = 0; i < N; i++) { const j = p + i; if (j < 0 || j >= n) continue; oL[j] += re[i] / N * WIN[i]; oR[j] -= im[i] / N * WIN[i]; norm[j] += WIN[i] * WIN[i]; }
      }
      postMessage({ t: 'p', stage: 'run', p: Math.min(1, (f0 + F) / frames) });
    }
    for (let i = 0; i < n; i++) { const w = norm[i] > 1e-6 ? 1 / norm[i] : 0; oL[i] *= w; oR[i] *= w; }
    postMessage({ t: 'done', L: oL, R: oR }, [oL.buffer, oR.buffer]);
  } catch (e) { postMessage({ t: 'err', m: e.message }); }
};
