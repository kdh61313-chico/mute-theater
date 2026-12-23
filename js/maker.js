// 만화 장면 만들기 화면
import { h, toast, uid, shuffle } from './util.js';
import { Stage } from './stage.js';
import { portrait } from './scenes.js';
import { saveClip } from './store.js';
import { ACTORS, PLACES, TUNES, MOODS, MAXLINES, buildToon } from './toon.js';
import { IDEAS } from './write.js';
const faces = {}, faceOf = a => faces[a.key] ||= portrait({ color: '#ffd23f', ...a }), actor = k => ACTORS.find(a => a.key === k);
const TITLES = ['아무도 묻지 않은 이야기', '이 만남은 잘못됐다', '긴급 가족회의', '비밀은 5분이면 충분하다', '누가 불 켜 놨어', '오늘의 주인공은 나', '일단 앉아 봐', '말하자면 길어요'];
const pickOne = a => a[Math.floor(Math.random() * a.length)];
export function maker(root, clip, exit) {
  let d = clip ? structuredClone(clip.toon) : { id: uid(10), title: '', place: 'living', tune: 'pop', cast: shuffle(ACTORS).slice(0, 2).map(a => ({ actor: a.key, name: a.name })), script: [{ c: 0, t: '', m: '' }, { c: 1, t: '', m: '' }] }, dirty = false, st = null, run = 0, timer;
  const cv = h('canvas.screen'), info = h('p.hint'), castBox = h('div.cast'), linesBox = h('ol.script'), gallery = h('div.actors', { hidden: true }); let slot = 0;
  const made = () => buildToon({ ...d, script: d.script.some(l => l.t.trim()) ? d.script : [{ c: 0, t: '...', m: '' }] });
  // 고칠 때마다 미리보기를 새로 그린다
  const show = (at = 0) => { clearTimeout(timer); timer = setTimeout(async () => { const my = ++run, c = made(), s = new Stage(cv); s.subs = true; try { await s.load({ ...c, id: 'preview' + d.tune, rev: uid(6) }); } catch (e) { return toast(e.message, true); } if (my !== run) return s.destroy(); st?.destroy(); st = s; const l = c.lines[at]; await s.seek(l ? (l.s + l.e) / 2 : 0); info.textContent = `${Math.round(c.dur)}초, 대사 ${d.script.filter(x => x.t.trim()).length}개`; }, 200); };
  const change = at => { dirty = true; show(at); };
  const indexOf = i => d.script.slice(0, i).filter(l => l.t.trim()).length;
  const play = async from => { if (!st) return; await st.play({ from }); };
  const title = h('input', { value: d.title, maxLength: 30, placeholder: '예: 우리 반 청소 시간', oninput: () => { d.title = title.value; dirty = true; } });
  const sel = (o, k, name) => { const s = h('select', { ariaLabel: name, onchange: () => { d[k] = s.value; change(0); } }, Object.entries(o).map(([v, n]) => h('option', { value: v, selected: d[k] === v }, n))); return s; };
  const place = sel(PLACES, 'place', '배경'), tune = sel(TUNES, 'tune', '음악');
  const drawCast = () => {
    castBox.replaceChildren(...d.cast.map((c, i) => h('div.castone', {}, h('button', { type: 'button', ariaLabel: `${c.name} 배우 바꾸기`, 'aria-pressed': String(!gallery.hidden && slot === i), onclick: () => { gallery.hidden = !gallery.hidden && slot === i; slot = i; drawCast(); } }, h('img', { src: faceOf(actor(c.actor)), alt: '' }), h('small', {}, '배우 바꾸기')),
      h('input', { value: c.name, maxLength: 12, ariaLabel: `${i + 1}번째 배역 이름`, oninput: e => { c.name = e.target.value; dirty = true; for (const o of linesBox.querySelectorAll(`.mk select:first-child option[value="${i}"]`)) o.textContent = c.name || `배역 ${i + 1}`; }, onchange: () => change(0) }),
      d.cast.length > 2 && h('button.ghost', { type: 'button', onclick: () => { d.cast.splice(i, 1); d.script = d.script.filter(l => l.c !== i).map(l => ({ ...l, c: l.c > i ? l.c - 1 : l.c })); if (!d.script.length) d.script.push({ c: 0, t: '', m: '' }); gallery.hidden = true; drawCast(); drawLines(); change(0); } }, '빼기'))),
      d.cast.length < 4 && h('button.ghost', { type: 'button', onclick: () => { const a = pickOne(ACTORS.filter(a => !d.cast.some(c => c.actor === a.key))); d.cast.push({ actor: a.key, name: a.name }); drawCast(); drawLines(); change(0); } }, '배역 추가'));
    gallery.replaceChildren(...(gallery.hidden ? [] : ACTORS.map(a => h('button', { type: 'button', title: a.name, ariaLabel: a.name, 'aria-pressed': String(d.cast[slot]?.actor === a.key), onclick: () => { const c = d.cast[slot]; if (!c.name || c.name === actor(c.actor).name) c.name = a.name; c.actor = a.key; gallery.hidden = true; drawCast(); drawLines(); change(0); } }, h('img', { src: faceOf(a), alt: '' })))));
  };
  const drawLines = focus => {
    linesBox.replaceChildren(...d.script.map((l, i) => {
      const t = h('input', { value: l.t, maxLength: 60, placeholder: '대사', ariaLabel: `${i + 1}번째 대사`, oninput: () => { l.t = t.value; dirty = true; }, onchange: () => change(indexOf(i)),
        onkeydown: e => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); if (i + 1 < d.script.length) linesBox.children[i + 1].querySelector('input').focus(); else add(); },
        onpaste: e => { const rows = e.clipboardData.getData('text').split(/\r?\n/).map(x => x.trim()).filter(Boolean); if (rows.length < 2) return; e.preventDefault(); rows.forEach((x, k) => { if (i + k >= MAXLINES) return; d.script[i + k] ||= { c: (d.script[i + k - 1].c + 1) % d.cast.length, t: '', m: '' }; d.script[i + k].t = x.slice(0, 60); }); drawLines(); change(0); } });
      const move = n => { const j = i + n; [d.script[i], d.script[j]] = [d.script[j], d.script[i]]; drawLines(); change(0); };
      return h('li.mk', {}, h('select', { ariaLabel: `${i + 1}번째 대사를 말할 배역`, onchange: e => { l.c = +e.target.value; change(indexOf(i)); } }, d.cast.map((c, k) => h('option', { value: k, selected: l.c === k }, c.name || `배역 ${k + 1}`))), t,
        h('select', { ariaLabel: `${i + 1}번째 대사의 표정`, onchange: e => { l.m = e.target.value; change(indexOf(i)); } }, h('option', { value: '' }, '표정 없음'), MOODS.map(m => h('option', { value: m, selected: l.m === m }, m))),
        h('div.mktools', {}, h('button.ghost', { type: 'button', disabled: i === 0, ariaLabel: `${i + 1}번째 대사 위로`, onclick: () => move(-1) }, '위로'), h('button.ghost', { type: 'button', disabled: i === d.script.length - 1, ariaLabel: `${i + 1}번째 대사 아래로`, onclick: () => move(1) }, '아래로'), h('button.ghost', { type: 'button', disabled: d.script.length < 2, ariaLabel: `${i + 1}번째 대사 삭제`, onclick: () => { d.script.splice(i, 1); drawLines(); change(0); } }, '삭제')));
    }));
    addB.disabled = d.script.length >= MAXLINES; if (focus != null) linesBox.children[focus]?.querySelector('input').focus();
  };
  const add = () => { if (d.script.length >= MAXLINES) return toast(`대사는 ${MAXLINES}개까지 쓸 수 있어요.`, true); d.script.push({ c: (d.script.at(-1).c + 1) % d.cast.length, t: '', m: '' }); dirty = true; drawLines(d.script.length - 1); };
  const addB = h('button', { type: 'button', onclick: add }, '대사 추가');
  const random = () => { if (d.script.some(l => l.t.trim()) && !confirm('지금 쓴 내용을 지우고 새로 뽑을까요?')) return; const cast = shuffle(ACTORS).slice(0, 2 + Math.floor(Math.random() * 2)); d = { ...d, title: pickOne(TITLES), place: pickOne(Object.keys(PLACES)), tune: pickOne(Object.keys(TUNES)), cast: cast.map(a => ({ actor: a.key, name: a.name })), script: shuffle(IDEAS).slice(0, 8).map((t, i) => ({ c: i % cast.length, t, m: Math.random() < 0.6 ? pickOne(MOODS) : '' })) }; title.value = d.title; place.value = d.place; tune.value = d.tune; gallery.hidden = true; drawCast(); drawLines(); change(0); };
  const save = async () => {
    if (!d.title.trim()) { toast('제목을 적어 주세요.', true); title.focus(); return false; }
    if (!d.script.some(l => l.t.trim())) { toast('대사를 하나 이상 써 주세요.', true); linesBox.querySelector('input').focus(); return false; }
    const quiet = d.cast.find((c, i) => !d.script.some(l => l.c === i && l.t.trim())); if (quiet) { toast(`${quiet.name || '이름 없는 배역'}의 대사가 없어요. 대사를 쓰거나 배역을 빼 주세요.`, true); return false; }
    try { d.rev = Date.now(); await saveClip(buildToon({ ...d })); dirty = false; toast('내 클립에 저장했어요. 방에서 ‘내 클립’을 누르면 고를 수 있어요.'); return true; } catch { toast('저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.', true); return false; }
  };
  const quit = () => { clearTimeout(timer); run++; st?.destroy(); exit(); };
  root.replaceChildren(h('div.wrap.wide', {}, h('header.bar', {}, h('h1', {}, '만화 장면 만들기'), h('div.row', {}, h('button.ghost', { type: 'button', onclick: () => { if (!dirty || confirm('저장하지 않은 내용이 사라져요. 나갈까요?')) quit(); } }, '나가기'), h('button', { type: 'button', onclick: random }, '아무렇게나 뽑기'), h('button.primary', { type: 'button', onclick: async () => { if (await save()) quit(); } }, '저장'))),
    h('div.writing', {}, h('div.mkside', {}, h('div.theater', {}, cv), h('div.row', {}, h('button', { type: 'button', onclick: () => play(0) }, '미리보기'), h('button.ghost', { type: 'button', onclick: () => st?.stop() }, '멈춤'), info), h('label.field', {}, '제목', title), h('div.mkpair', {}, h('label.field', {}, '배경', place), h('label.field', {}, '음악', tune))),
      h('div', {}, h('h2', { style: 'margin-top:0' }, '배역'), castBox, gallery, h('h2', {}, '대사'), h('p.hint', { style: 'margin-bottom:10px' }, '대사 길이에 맞춰 시간과 화면 전환이 저절로 정해져요. 엔터를 누르면 다음 칸으로 가고, 여러 줄을 붙여 넣으면 칸마다 들어가요.'), linesBox, addB))));
  drawCast(); drawLines(); show(0);
}
