// 릴레이 만화: 한 줄씩 돌아가며 쓴다. 자기 차례에 바로 앞 대사만 볼 수 있다. 다 쓰면 그대로 더빙할 장면이 된다
import { h, toast, shuffle, uid } from './util.js';
import { Stage } from './stage.js';
import { beep } from './audio.js';
import { ACTORS, PLACES, TUNES, MOODS, buildToon } from './toon.js';
import { IDEAS } from './write.js';
const one = a => a[Math.floor(Math.random() * a.length)];
export const filler = () => one(IDEAS);
export function newRelay(ids) {
  const cast = []; for (const a of shuffle(ACTORS)) if (cast.length < (Math.random() < 0.5 ? 2 : 3) && !cast.some(c => c.name === a.name)) cast.push({ actor: a.key, name: a.name }); else if (cast.length > 1) break;
  return { id: uid(10), place: one(Object.keys(PLACES)), tune: one(Object.keys(TUNES)), cast, order: shuffle(ids), total: ids.length * Math.max(2, Math.ceil(8 / ids.length)), n: 0, turn: null, c: 0, prev: null };
}
// 다음에 말할 배역: 방금 말한 배역은 빼고, 적게 말한 배역부터
export function speaker(r, lines) { const last = lines.at(-1)?.c, cnt = i => lines.filter(l => l.c === i).length; return shuffle(r.cast.map((_, i) => i).filter(i => i !== last)).sort((a, b) => cnt(a) - cnt(b))[0]; }
export const toToon = (r, lines, names) => buildToon({ id: r.id, rev: Date.now(), title: !names.length ? '아무 말 릴레이 만화' : names.length < 4 && names.join('').length < 19 ? `${names.join(', ')}의 릴레이 만화` : `${names.length}명의 릴레이 만화`, place: r.place, tune: r.tune, cast: r.cast, script: lines });

export function relayScreen(main, room) {
  const cv = h('canvas.screen'), st = new Stage(cv); st.subs = true; const head = h('h1'), sub = h('p.hint', { style: 'margin:8px 0 14px' }), bar = h('progress', { max: 1, value: 0 }), body = h('div'); let key = '', run = 0;
  main.append(head, sub, h('div.writing', {}, h('div.theater', {}, cv), h('div', {}, bar, body)));
  const update = S => {
    const r = S.relay; if (!r) return; const k = r.n + '|' + r.turn; if (k === key) return; key = k;
    const mine = r.turn === room.me, who = S.players.find(p => p.id === r.turn), ch = r.cast[r.c], last = r.n === r.total - 1; bar.max = r.total; bar.value = r.n;
    head.textContent = mine ? '내 차례예요' : `${who?.name || '친구'} 님이 쓰고 있어요`;
    sub.textContent = `${r.total}줄 중 ${r.n + 1}번째 대사예요. 바로 앞 대사만 보고 이어 쓰고, 다 쓰면 이 이야기를 그대로 더빙해요.`;
    const my = ++run, c = buildToon({ id: 'relay', rev: r.n + 1, title: '릴레이 만화', place: r.place, tune: r.tune, cast: r.cast, script: [mine && r.prev ? r.prev : { c: r.c, t: '...' }] });
    st.load({ ...c, id: 'relay' + r.id, rev: 1, shots: [[0, 640, 1]] }).then(() => my === run && st.seek((c.lines[0].s + c.lines[0].e) / 2)).catch(e => toast(e.message, true));
    const skip = room.isHost && !mine && h('button.ghost', { type: 'button', onclick: () => { if (confirm('이 줄은 아무 말로 채우고 넘어갈까요?')) room.passRelay(); } }, '이 줄 건너뛰기');
    const stop = room.isHost && h('button.ghost', { type: 'button', onclick: () => { if (confirm('지금까지 쓴 내용을 버리고 그만할까요?')) room.stopRelay(); } }, '그만하기');
    if (!mine) return body.replaceChildren(h('p', { style: 'margin:16px 0' }, '지금까지의 이야기는 비밀이에요. 내 차례가 오면 바로 앞 대사를 보여 줄게요.'), h('div.row', {}, skip || '', stop || ''));
    const t = h('input', { maxLength: 60, placeholder: '여기에 이어 쓰세요', ariaLabel: '이어 쓸 대사', onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); done(); } } }), m = h('select', { ariaLabel: '표정' }, h('option', { value: '' }, '표정 없음'), MOODS.map(x => h('option', { value: x }, x)));
    const b = h('button.primary', { type: 'button', onclick: () => done() }, '이 대사로 넘기기'), done = () => { if (!t.value.trim()) { toast('대사를 써 주세요.', true); return t.focus(); } b.disabled = t.disabled = true; room.act({ a: 'line', n: r.n, t: t.value, m: m.value }); };
    body.replaceChildren(r.prev ? h('blockquote.prev', {}, h('small', {}, `${r.cast[r.prev.c].name}의 말`), r.prev.t) : h('p', { style: 'margin:16px 0' }, '첫 대사예요. 무슨 일이 벌어졌는지 마음대로 시작해 보세요.'), last && h('p.mission', {}, '마지막 대사예요. 이야기를 끝내 주세요!') || '',
      h('h2', {}, `${ch.name}의 대답`.replace('대답', r.prev ? '대답' : '첫마디')), t, h('div.row', { style: 'margin:10px 0 16px' }, m, h('button.ghost', { type: 'button', onclick: () => { t.value = filler(); t.focus(); } }, '아무 말')), h('div.row', {}, b, stop || ''));
    beep(740, 0.12, 0.1); if (document.activeElement?.tagName !== 'INPUT') t.focus();
  };
  update(room.S); return { update, stop: () => { run++; st.destroy(); } };
}
