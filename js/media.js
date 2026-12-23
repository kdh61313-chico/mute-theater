// 무거운 영상 처리 (필요할 때만 불러온다)
import { paint, mouthOf, takeBuffer } from './stage.js';
import { W, H } from './scenes.js';
const lib = () => import('../vendor/mediabunny.min.js');
async function codecs(M, w, h) {
  const v = await M.getFirstEncodableVideoCodec(['avc', 'vp9', 'vp8', 'av1'], { width: w, height: h });
  const a = await M.getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: 2, sampleRate: 48000 });
  if (!v) throw new Error('이 브라우저는 영상 만들기를 지원하지 않아요. 최신 크롬이나 엣지를 써 주세요.');
  return { v, a };
}
// 원본에서 필요한 구간만 잘라 720p 이하로 줄인다
export async function cutVideo(file, start, end, onProgress) {
  const M = await lib(), input = new M.Input({ source: new M.BlobSource(file), formats: M.ALL_FORMATS });
  const track = await input.getPrimaryVideoTrack(); if (!track) throw new Error('영상이 들어 있지 않은 파일이에요.');
  const { v, a } = await codecs(M, 1280, 720), target = new M.BufferTarget();
  const output = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  const tall = Math.min(720, track.displayHeight || 720) & ~1;
  const conv = await M.Conversion.init({ input, output, tracks: 'primary', trim: { start, end },
    video: { height: tall, codec: v, bitrate: 1.8e6, frameRate: 30, forceTranscode: true }, audio: a ? { codec: a, bitrate: 128e3, numberOfChannels: 2, sampleRate: 48000, forceTranscode: true } : { discard: true } });
  if (!conv.isValid || conv.discardedTracks.some(d => d.track.type === 'video')) throw new Error('이 영상 형식은 이 브라우저에서 읽을 수 없어요. MP4(H.264)로 바꿔서 다시 넣어 주세요.');
  const lostAudio = conv.discardedTracks.some(d => d.track.type === 'audio');
  conv.onProgress = onProgress; await conv.execute();
  return { video: new Blob([target.buffer], { type: 'video/mp4' }), lostAudio };
}
export async function encodeAudio(buf) {
  const M = await lib(), codec = await M.getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: 2, sampleRate: buf.sampleRate }) || await M.getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: 2, sampleRate: 48000 }), target = new M.BufferTarget();
  if (!codec) throw new Error('이 브라우저는 소리 저장을 지원하지 않아요.');
  if (codec === 'opus') { const o = new OfflineAudioContext(2, Math.ceil(buf.duration * 48000), 48000), s = o.createBufferSource(); s.buffer = buf; s.connect(o.destination); s.start(); buf = await o.startRendering(); }
  const output = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target }), src = new M.AudioBufferSource({ codec, bitrate: 128e3 });
  output.addAudioTrack(src); await output.start(); await src.add(buf); src.close(); await output.finalize(); return new Blob([target.buffer], { type: 'audio/mp4' });
}
// 완성본을 MP4로 뽑는다
export const exportMovie = (clip, bgm, takes, subs, onProgress) => exportParts([{ clip, bgm, takes, subs, from: 0, to: clip.dur }], onProgress);
// 여러 장면의 일부분을 차례로 이어 한 파일로 만든다. title이 있으면 앞에 제목 화면을 넣는다
export async function exportParts(parts, onProgress) {
  const M = await lib(), { v, a } = await codecs(M, W, H), target = new M.BufferTarget(), fps = 30, CARD = 1.4;
  const output = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  const cv = new OffscreenCanvas(W, H), g = cv.getContext('2d');
  const vs = new M.CanvasSource(cv, { codec: v, bitrate: 4e6 }); output.addVideoTrack(vs, { frameRate: fps });
  let as = null; if (a) output.addAudioTrack(as = new M.AudioBufferSource({ codec: a, bitrate: 160e3 }));
  await output.start();
  let at = 0; const plan = parts.map(p => { const card = p.title ? Math.round(CARD * fps) : 0, n = Math.max(1, Math.floor((Math.min(p.to, p.clip.dur) - p.from) * fps)), o = { ...p, card, n, at }; at += card + n; return o; }), total = at;
  const off = new OfflineAudioContext(2, Math.ceil(total / fps * 48000), 48000);
  for (const p of plan) {
    const t0 = (p.at + p.card) / fps, end = t0 + p.n / fps;
    const put = (b, rel, gain) => { let when = t0 + rel, o = 0; if (when < t0) { o = t0 - when; when = t0; } const d = Math.min(b.duration - o, end - when); if (d <= 0) return; const s = off.createBufferSource(), k = off.createGain(); s.buffer = b; k.gain.value = gain; s.connect(k).connect(off.destination); s.start(when, o, d); };
    if (p.bgm) put(p.bgm, -p.from, 0.8); for (const k of p.takes) put(takeBuffer(k), k.start - p.from, k.gain ?? 1);
  }
  const audio = (async () => { if (as) { await as.add(await off.startRendering()); as.close(); } })();
  for (const p of plan) {
    const { clip } = p, mouth = mouthOf(p.takes); let frames = null, last = null;
    for (let i = 0; i < p.card; i++) { g.fillStyle = '#10201f'; g.fillRect(0, 0, W, H); g.font = '400 64px "Black Han Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd23f'; g.fillText(p.title, W / 2, H / 2, W - 120); g.textBaseline = 'alphabetic'; await vs.add((p.at + i) / fps, 1 / fps); }
    if (!clip.builtin) {
      const input = new M.Input({ source: new M.BlobSource(clip.video), formats: M.ALL_FORMATS });
      frames = new M.CanvasSink(await input.getPrimaryVideoTrack(), { poolSize: 2 }).canvasesAtTimestamps(Array.from({ length: p.n }, (_, i) => p.from + i / fps));
    }
    for (let i = 0; i < p.n; i++) {
      if (frames) { const f = await frames.next(); if (f.value) last = f.value.canvas; }
      paint(g, clip, p.from + i / fps, last, mouth, p.subs); if (clip.film && i < fps * 4) { g.font = '500 22px sans-serif'; g.textAlign = 'left'; g.lineWidth = 5; g.strokeStyle = '#000'; g.fillStyle = '#fff'; const s = `장면: ${clip.film} ${clip.credit || '© Blender Foundation, CC BY 3.0'}`; g.strokeText(s, 24, 36); g.fillText(s, 24, 36); }
      await vs.add((p.at + p.card + i) / fps, 1 / fps); if (i % 10 === 0) onProgress?.((p.at + p.card + i) / total);
    }
  }
  vs.close(); await audio; await output.finalize();
  return new Blob([target.buffer], { type: 'video/mp4' });
}
