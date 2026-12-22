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
export async function exportMovie(clip, bgm, takes, subs, onProgress) {
  const M = await lib(), { v, a } = await codecs(M, W, H), target = new M.BufferTarget(), fps = 30;
  const output = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  const cv = new OffscreenCanvas(W, H), g = cv.getContext('2d');
  const vs = new M.CanvasSource(cv, { codec: v, bitrate: 4e6 }); output.addVideoTrack(vs, { frameRate: fps });
  let as = null; if (a) output.addAudioTrack(as = new M.AudioBufferSource({ codec: a, bitrate: 160e3 }));
  await output.start();
  const off = new OfflineAudioContext(2, Math.ceil(clip.dur * 48000), 48000);
  const put = (b, at, gain) => { const s = off.createBufferSource(), k = off.createGain(); s.buffer = b; k.gain.value = gain; s.connect(k).connect(off.destination); if (at < 0) s.start(0, -at); else s.start(at); };
  if (bgm) put(bgm, 0, 0.8); for (const k of takes) put(takeBuffer(k), k.start, k.gain ?? 1);
  const audio = (async () => { if (as) { await as.add(await off.startRendering()); as.close(); } })();
  const mouth = mouthOf(takes), n = Math.floor(clip.dur * fps); let frames = null;
  if (!clip.builtin) {
    const input = new M.Input({ source: new M.BlobSource(clip.video), formats: M.ALL_FORMATS });
    frames = new M.CanvasSink(await input.getPrimaryVideoTrack(), { poolSize: 2 }).canvasesAtTimestamps(Array.from({ length: n }, (_, i) => i / fps));
  }
  let last = null;
  for (let i = 0; i < n; i++) {
    if (frames) { const f = await frames.next(); if (f.value) last = f.value.canvas; }
    paint(g, clip, i / fps, last, mouth, subs); if (clip.film && i < fps * 4) { g.font = '500 22px sans-serif'; g.textAlign = 'left'; g.lineWidth = 5; g.strokeStyle = '#000'; g.fillStyle = '#fff'; const s = `장면: ${clip.film} ${clip.credit || '© Blender Foundation, CC BY 3.0'}`; g.strokeText(s, 24, 36); g.fillText(s, 24, 36); } await vs.add(i / fps, 1 / fps); if (i % 10 === 0) onProgress?.(i / n);
  }
  vs.close(); await audio; await output.finalize();
  return new Blob([target.buffer], { type: 'video/mp4' });
}
