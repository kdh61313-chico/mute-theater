// 대사 바꿔치기: 친구가 연기할 대사를 새로 쓴다
import { h, toast, shuffle } from './util.js';
import { Stage } from './stage.js';
export const IDEAS = ['아니 근데 진짜로 배고파.', '이거 녹화되고 있는 거 아니지?', '우리 엄마한테는 비밀이다.', '와이파이 비밀번호가 뭐예요?', '어제 산 건데 벌써 고장 났어.', '제가 안 그랬는데요.', '일단 앉아서 얘기해.', '너 혹시 방귀 뀌었어?', '사장님이 미쳤어요!', '그건 제 전문 분야가 아닙니다.', '나 지금 되게 신나.', '양말이 또 한 짝만 없어.', '이 정도면 많이 참았다.', '계산은 네가 해.', '다시 한번 말해 줄래? 못 들은 걸로 할게.', '역시 나는 천재야.', '집에 가고 싶다.', '이거 반품 되나요?', '잠깐만, 전화 좀 받고.', '네? 제가요? 왜요?', '아무도 안 웃네.', '비 오는데 빨래 널었다!', '충전기 있는 사람!', '나 사실 너희 둘이 아는 사이인 줄 몰랐어.'];
export function writeScreen(main, room, S) {
  const clip = room.clip(), mineIdx = Object.keys(S.writer).filter(i => S.writer[i] === room.me).map(Number), cv = h('canvas.screen'), st = new Stage(cv), wait = h('p.hint'); let sent = S.wrote.includes(room.me), bag = [];
  const ready = st.load(clip).then(() => mineIdx.length && st.seek((clip.lines[mineIdx[0]].s + clip.lines[mineIdx[0]].e) / 2)).catch(e => toast(e.message, true));
  const see = async l => { await ready; st.play({ from: Math.max(0, l.s - 1), to: Math.min(clip.dur, l.e + 0.6) }); };
  const name = l => clip.chars.find(c => c.id === l.c), inputs = {};
  const rows = clip.lines.map((l, i) => {
    const c = name(l); if (!mineIdx.includes(i)) return h('li.other', { style: `--c:${c.color}` }, h('b', {}, c.name), h('span', {}, l.t || '(대사 없음)'));
    const inp = inputs[i] = h('input', { maxLength: 60, placeholder: l.t || '새 대사', ariaLabel: `${c.name}의 새 대사`, disabled: sent, onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) { const n = mineIdx[mineIdx.indexOf(i) + 1]; n != null ? inputs[n].focus() : done.focus(); } } });
    return h('li', { style: `--c:${c.color}` }, h('b', {}, c.name), h('div.writeline', {}, inp, h('small', {}, `${(l.e - l.s).toFixed(1)}초, ${Math.max(3, Math.round((l.e - l.s) * 6))}자쯤이 딱 맞아요`)),
      h('button', { type: 'button', onclick: () => see(l) }, '장면 보기'), h('button.ghost', { type: 'button', onclick: () => { if (sent) return; if (!bag.length) bag = shuffle(IDEAS); inp.value = bag.pop(); } }, '아무 말'));
  });
  const done = h('button.primary', { type: 'button', disabled: sent, onclick: () => { sent = true; done.disabled = true; Object.values(inputs).forEach(x => { x.disabled = true; }); room.act({ a: 'write', t: Object.fromEntries(Object.entries(inputs).map(([i, x]) => [i, x.value.trim()])) }); } }, '다 썼어요');
  main.append(h('h1', {}, mineIdx.length ? '친구가 말할 대사를 써 주세요' : '친구들이 대사를 쓰고 있어요'), h('p.hint', { style: 'margin:8px 0 14px' }, '밝은 칸이 내가 쓸 대사예요. 비워 두면 원래 대사로 진행돼요. 누가 무엇을 썼는지는 녹음할 때까지 비밀이에요.'),
    h('div.writing', {}, h('div.theater', {}, cv), h('div', {}, h('ol.script', {}, rows), h('div.row', {}, mineIdx.length > 0 && done, wait, room.isHost && S.players.length > 1 && h('button.ghost', { type: 'button', onclick: () => { if (confirm('아직 안 쓴 대사는 원래 대사로 진행돼요. 넘어갈까요?')) room.skipWrite(); } }, '기다리지 않고 녹음하기')))));
  const update = S => { const ids = [...new Set(Object.values(S.writer))].filter(id => S.players.some(p => p.id === id)); wait.textContent = `${ids.length}명 중 ${ids.filter(i => S.wrote.includes(i)).length}명이 다 썼어요`; }; update(S);
  return { update, stop: () => st.destroy() };
}
