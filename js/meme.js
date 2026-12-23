// 짤 만들기: 장면 한 컷에 글자를 얹어 그림으로 저장한다
import { h, toast, download } from './util.js';
import { Stage, FONT, mouthOf } from './stage.js';
import { dress } from './genre.js';
import { W, H } from './scenes.js';
export function memeMaker(clip, takes, at = null) {
  const cv = h('canvas.screen'), st = new Stage(cv), ready = st.load(clip).then(() => { st.mouth = mouthOf(takes); });
  let t = 0, busy = false, want = null;
  const top = h('input', { maxLength: 40, placeholder: '위 글자', oninput: () => paint() }), bot = h('input', { maxLength: 40, placeholder: '아래 글자', oninput: () => paint() });
  const text = (g, s, y, dir) => {
    if (!s) return; g.textAlign = 'center'; g.lineJoin = 'round'; let size = 92, ls = [s]; const fit = z => { g.font = `400 ${z}px "Black Han Sans", ${FONT}`; };
    fit(size); if (g.measureText(s).width > W - 90) { const m = s.length / 2, sp = [...s].map((c, i) => c === ' ' ? i : -1).filter(i => i > 0).sort((a, b) => Math.abs(a - m) - Math.abs(b - m))[0]; if (sp) ls = [s.slice(0, sp), s.slice(sp + 1)]; }
    while (size > 34 && ls.some(l => g.measureText(l).width > W - 90)) fit(size -= 4);
    g.lineWidth = size / 6; g.strokeStyle = '#000'; g.fillStyle = '#fff'; ls.forEach((l, i) => { const yy = dir > 0 ? y + size + i * size * 1.08 : y - (ls.length - 1 - i) * size * 1.08; g.strokeText(l, W / 2, yy); g.fillText(l, W / 2, yy); });
  };
  const paint = () => { const g = cv.getContext('2d'); st.draw(t); if (!clip.builtin && st.v) { const k = Math.max(W / st.v.videoWidth, H / st.v.videoHeight), w = st.v.videoWidth * k, hh = st.v.videoHeight * k; g.drawImage(st.v, (W - w) / 2, (H - hh) / 2, w, hh); if (clip.genre) dress(g, clip.genre, t, clip.title); } text(g, top.value.trim(), 18, 1); text(g, bot.value.trim(), H - 36, -1); if (clip.film) { g.font = `500 18px ${FONT}`; g.textAlign = 'right'; g.lineWidth = 4; const s = `${clip.film} ${clip.credit || '© Blender Foundation, CC BY 3.0'}`; g.strokeStyle = '#000'; g.fillStyle = '#fff'; g.strokeText(s, W - 14, H - 10); g.fillText(s, W - 14, H - 10); } };
  const go = async v => { want = v; if (busy) return; busy = true; await ready; while (want != null) { t = want; want = null; await st.seek(t); paint(); } busy = false; };
  const pick = l => { slide.value = (l.s + l.e) / 2; bot.value = l.t.slice(0, 40); go(+slide.value); };
  const slide = h('input.full', { type: 'range', min: 0, max: clip.dur - 0.1, step: 0.04, value: 0, ariaLabel: '장면 위치', oninput: () => go(+slide.value) });
  const blob = () => new Promise(r => { paint(); cv.toBlob(r, 'image/png'); });
  const copy = navigator.clipboard?.write && window.ClipboardItem && h('button', { type: 'button', onclick: async () => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': await blob() })]); toast('그림을 복사했어요. 채팅방에 붙여 넣으세요.'); } catch { toast('복사하지 못했어요. 저장 버튼을 써 주세요.', true); } } }, '복사');
  document.fonts?.load('90px "Black Han Sans"', '가').then(() => paint()).catch(() => {});
  ready.then(() => at != null ? (slide.value = at, go(at)) : clip.lines[0] ? pick(clip.lines[Math.floor(clip.lines.length / 2)]) : go(0)).catch(e => toast(e.message, true));
  const el = h('div.meme', {}, cv, slide, h('div.memelines', {}, clip.lines.filter(l => l.t).map(l => h('button', { type: 'button', onclick: () => pick(l) }, l.t))), h('div.row', {}, top, bot), h('div.row', {}, h('button.primary', { type: 'button', onclick: async () => download(await blob(), clip.title + ' 짤.png') }, '짤 저장'), copy));
  return { el, stop: () => st.destroy() };
}
