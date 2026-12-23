// 내 대본: 기본 장면이나 내 클립의 대사를 새로 써서 이름을 붙여 저장하고 골라 쓴다 (이 브라우저에만 저장)
import { h, toast, uid } from './util.js';
import { Stage } from './stage.js';
import { NA } from './fun.js';
const all = () => { try { const a = JSON.parse(localStorage.scripts || '[]'); return Array.isArray(a) ? a.filter(x => x && Array.isArray(x.t)) : []; } catch { return []; } };
const store = a => { try { localStorage.scripts = JSON.stringify(a.slice(-200)); return true; } catch { toast('저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.', true); return false; } };
export const scriptsOf = (id, n) => all().filter(x => x.clip === id && x.t.length === n);
// clip: 원래 대사가 담긴 장면(파일 포함), now: 지금 방에 걸린 대사 글, apply(글 목록, 대본 이름)
export function scriptDialog(clip, now, apply) {
  const lines = clip.lines.filter(l => l.c !== NA), cv = h('canvas.screen'), st = new Stage(cv); let id = null;
  const ready = st.load({ ...clip, lines, chars: clip.chars.filter(c => c.id !== NA) }).then(() => lines[0] && st.seek((lines[0].s + lines[0].e) / 2)).catch(e => toast(e.message, true));
  const see = async l => { await ready; st.play({ from: Math.max(0, l.s - 1), to: Math.min(clip.dur, l.e + 0.6) }); };
  const name = h('input', { maxLength: 20, placeholder: '대본 이름', ariaLabel: '대본 이름' });
  const inputs = lines.map((l, i) => h('input', { maxLength: 60, value: now[i] ?? l.t, placeholder: l.t || '대사', ariaLabel: `${i + 1}번째 대사`,
    onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); inputs[i + 1]?.focus(); } },
    onpaste: e => { const rows = e.clipboardData.getData('text').split(/\r?\n/).map(x => x.trim()).filter(Boolean); if (rows.length < 2) return; e.preventDefault(); rows.forEach((x, k) => { if (inputs[i + k]) inputs[i + k].value = x.slice(0, 60); }); } }));
  const fill = t => inputs.forEach((x, i) => { x.value = t[i] ?? ''; }), read = () => inputs.map(x => x.value.trim());
  const pick = h('select', { ariaLabel: '저장한 대본', onchange: () => { const s = scriptsOf(clip.id, lines.length).find(x => x.id === pick.value); id = s?.id || null; name.value = s?.name || ''; fill(s ? s.t : lines.map(l => l.t)); del.hidden = !s; } });
  const list = () => { pick.replaceChildren(h('option', { value: '' }, '원래 대본'), ...scriptsOf(clip.id, lines.length).map(s => h('option', { value: s.id, selected: s.id === id }, s.name))); del.hidden = !id; };
  const save = () => { const n = name.value.trim(); if (!n) { toast('대본 이름을 적어 주세요.', true); name.focus(); return false; } id ||= uid(10); if (!store([...all().filter(x => x.id !== id), { id, clip: clip.id, name: n, t: read() }])) return false; list(); return true; };
  const del = h('button.ghost', { type: 'button', hidden: true, onclick: () => { if (!confirm(`'${name.value}' 대본을 삭제할까요?`)) return; store(all().filter(x => x.id !== id)); id = null; name.value = ''; fill(lines.map(l => l.t)); list(); } }, '삭제');
  const box = h('dialog.scriptbox', { ariaLabel: '대본 쓰기', onclose: () => { st.destroy(); box.remove(); } }, h('header.bar', {}, h('h1', {}, clip.title), h('button.ghost', { type: 'button', onclick: () => box.close() }, '닫기')),
    h('div.writing', {}, h('div.theater', {}, cv), h('div', {}, h('div.row', {}, pick, name), h('p.hint', { style: 'margin-bottom:10px' }, '여러 줄을 복사해서 한 칸에 붙여 넣으면 아래 칸까지 차례로 들어가요.'),
      h('ol.script', {}, lines.map((l, i) => { const c = clip.chars.find(x => x.id === l.c); return h('li', { style: `--c:${c.color}` }, h('b', {}, c.name), h('div.writeline', {}, inputs[i], h('small', {}, `${(l.e - l.s).toFixed(1)}초, ${Math.max(3, Math.round((l.e - l.s) * 6))}자쯤이 딱 맞아요`)), h('button', { type: 'button', onclick: () => see(l) }, '장면 보기')); })),
      h('div.row', {}, h('button.primary', { type: 'button', onclick: () => { const t = read(), n = name.value.trim(), same = t.every((x, i) => x === lines[i].t); if (n && !same && !save()) return; apply(t, same ? null : n || '즉석 대본'); toast(same ? '원래 대본으로 할게요.' : '이 대본으로 할게요.'); box.close(); } }, '이 대본으로 하기'),
        h('button', { type: 'button', onclick: () => { if (save()) toast('대본을 저장했어요.'); } }, '저장'), h('button', { type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(read().join('\n')); toast('대본을 복사했어요.'); } catch { toast('복사하지 못했어요.', true); } } }, '글로 복사'), del))));
  document.body.append(box); list(); box.showModal(); inputs[0]?.focus();
}
