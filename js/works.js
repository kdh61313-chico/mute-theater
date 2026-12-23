// 작품 보관함: 완성한 더빙을 이 브라우저에 저장하고 다시 상영한다
import { h, toast, download, uid } from './util.js';
import { Stage, mouthOf, bgmOf, clipAudio } from './stage.js';
import { builtinOf } from './toon.js';
import { listWorks, saveWork, deleteWork, stockFiles, metaOf } from './store.js';
import { memeMaker } from './meme.js';
import { posterMaker } from './poster.js';
export async function keepWork(clip, takes, subs, cast, cut, who) {
  const files = clip.builtin || clip.stock ? {} : { video: clip.video, bed: clip.bed };
  const { shots, ...meta } = metaOf(clip);
  await saveWork({ id: uid(12), at: Date.now(), title: clip.title + (cut ? ` ${cut}컷` : ''), clip: { ...meta, ...files }, subs, cast, who,
    takes: takes.map(({ key, c, start, score, cues, pcm }) => ({ key, c, start, score, cues, pcm: pcm.slice() })) });
}
async function clipOf(w) {
  if (w.clip.builtin) return { ...builtinOf(w.clip), lines: w.clip.lines, genre: w.clip.genre };
  return w.clip.stock ? { ...w.clip, ...await stockFiles(w.clip.id) } : w.clip;
}
export async function worksPage(app, home, pic) {
  const works = (await listWorks().catch(() => [])).sort((a, b) => b.at - a.at); let st = null, mk = null, kind = null, run = 0;
  const cv = h('canvas.screen'), now = h('h2'), tools = h('div.row'), extra = h('div'), stage = h('div', { hidden: true }, h('div.theater', {}, cv), now, tools, extra);
  const clear = () => { run++; st?.destroy(); st = null; mk?.stop(); mk = kind = null; extra.replaceChildren(); };
  const play = async (list, i = 0) => {
    clear(); const my = run, w = list[i]; if (!w) return; stage.hidden = false; now.textContent = `${w.title}${list.length > 1 ? ` (${i + 1}/${list.length})` : ''}`; stage.scrollIntoView({ block: 'nearest' });
    try {
      const clip = await clipOf(w), s = new Stage(cv); if (my !== run) return; st = s; s.subs = w.subs; await s.load(clip); if (my !== run) return s.destroy(); s.mouth = mouthOf(w.takes);
      const tool = (k, make) => { mk?.stop(); mk = null; extra.replaceChildren(); if (kind === k) { kind = null; return; } kind = k; s.stop(); mk = make(); extra.replaceChildren(mk.el); };
      const saveB = h('button', { type: 'button', onclick: async () => { saveB.disabled = true; try { const { exportMovie } = await import('./media.js'); download(await exportMovie(clip, bgmOf(clip, await clipAudio(clip)), w.takes, w.subs, p => { saveB.textContent = `영상 만드는 중 ${Math.round(p * 100)}%`; }), w.title + '.mp4'); } catch (e) { toast(e.message, true); } saveB.disabled = false; saveB.textContent = '영상 저장'; } }, '영상 저장');
      tools.replaceChildren(h('button', { type: 'button', onclick: () => play(list, i) }, '처음부터'), h('button', { type: 'button', onclick: () => s.stop() }, '멈춤'), ...(i + 1 < list.length ? [h('button', { type: 'button', onclick: () => play(list, i + 1) }, '다음 작품')] : []), saveB,
        h('button', { type: 'button', onclick: () => tool('meme', () => memeMaker(clip, w.takes)) }, '짤 만들기'), h('button', { type: 'button', onclick: () => tool('poster', () => posterMaker(clip, w.takes, w.who || w.cast.split(', ').map(n => ['목소리', n]))) }, '포스터 만들기'));
      await s.play({ takes: w.takes, onEnd: () => { if (my === run && i + 1 < list.length) play(list, i + 1); } });
    } catch (e) { if (my === run) toast(e.message, true); }
  };
  const back = () => { clear(); home(); };
  app.replaceChildren(h('div.wrap', {}, h('header.bar', {}, h('h1', {}, '작품 보관함'), h('div.row', {}, h('button.ghost', { type: 'button', onclick: back }, '처음으로'), works.length > 1 && h('button.primary', { type: 'button', onclick: () => play(works) }, '모두 이어서 상영'))), stage,
    works.length ? h('div.grid', {}, works.map(w => h('div.clipbox', {}, h('button.clip', { type: 'button', onclick: () => play([w]) }, pic(w.clip.builtin ? builtinOf(w.clip) : w.clip), h('span', {}, w.title), h('small', {}, `${new Date(w.at).toLocaleDateString('ko-KR')} ${w.cast}`)),
      h('div.tools', {}, h('button', { type: 'button', onclick: async () => { if (confirm(`'${w.title}' 작품을 삭제할까요?`)) { clear(); await deleteWork(w.id); worksPage(app, home, pic); } } }, '삭제'))))) : h('p.hint', {}, '아직 보관한 작품이 없어요. 상영이 끝난 뒤 결과 화면에서 ‘보관함에 담기’를 누르면 여기에 모여요.')));
}
