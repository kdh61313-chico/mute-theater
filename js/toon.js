// 직접 만든 만화: 배경, 음악, 배우, 대사만 담은 작은 정보로 장면을 조립한다. 영상 파일이 없어서 친구에게 바로 전해진다.
import { SCENES } from './scenes.js';
import { tale } from './tales.js';
import { COLORS } from './util.js';
export const PLACES = { living: '거실', kitchen: '부엌', classroom: '교실', office: '회의실', cafe: '카페', street: '지하철역 앞', clinic: '치과', barracks: '생활관', studio: '방송 스튜디오', court: '법정', mafia: '지하 아지트', space: '우주선', volcano: '화산', yard: '한옥 마당', night: '한밤의 한옥', woods: '숲속 연못', sea: '바닷속 궁궐', cave: '동굴', hall: '옛 관아' };
export const TUNES = { pop: '통통 튀는 팝', sly: '능청스러운 걸음', tick: '초조한 시계', sneak: '살금살금', tense: '긴박한 추격', drama: '슬픈 드라마', folk: '흥겨운 국악', march: '신나는 행진', spook: '으스스한 밤' };
export const MOODS = ['땀', '눈물', '화남', '하트', '놀람', '반짝'];
export const ACTORS = (() => { const seen = new Set(); return SCENES.flatMap(s => s.chars.map(c => { const { x, y, ...look } = c.look; return { key: s.id + '/' + c.id, name: c.name, look }; })).filter(a => { const k = a.look.hair + a.look.shirt + (a.look.skin || ''); if (seen.has(k)) return false; seen.add(k); return true; }); })();
const X = { 2: [370, 900], 3: [290, 650, 1010], 4: [230, 510, 790, 1070] }, str = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
export const MAXLINES = 24;
// 밖에서 온 정보일 수 있으니 정해진 값만 받아들인다
export function cleanToon(d) {
  if (!d || !Array.isArray(d.cast) || !Array.isArray(d.script)) throw new Error('만화 장면이 아니에요.');
  const cast = d.cast.slice(0, 4).map(c => { const a = ACTORS.find(x => x.key === c?.actor) || ACTORS[0]; return { actor: a.key, name: str(c?.name, 12) || a.name }; });
  while (cast.length < 2) cast.push({ actor: ACTORS[cast.length].key, name: ACTORS[cast.length].name });
  const has = (o, k, d) => Object.hasOwn(o, k) ? k : d;
  return { id: 'u-' + str(d.id, 24).replace(/[^a-z0-9]/gi, ''), rev: Number.isFinite(+d.rev) ? +d.rev : 1, title: str(d.title, 30) || '제목 없는 만화', place: has(PLACES, d.place, 'living'), tune: has(TUNES, d.tune, 'pop'), cast,
    script: d.script.slice(0, MAXLINES).map(l => ({ c: Math.min(cast.length - 1, Math.max(0, Math.floor(+l?.c) || 0)), t: str(l?.t, 60), m: MOODS.includes(l?.m) ? l.m : '' })).filter(l => l.t) };
}
const memo = new WeakMap();
export function buildToon(raw) {
  if (memo.has(raw)) return memo.get(raw);
  const d = cleanToon(raw), chars = d.cast.map((c, i) => ({ id: 'c' + i, name: c.name, color: COLORS[i], look: { ...ACTORS.find(a => a.key === c.actor).look, x: X[d.cast.length][i] } }));
  const s = tale(d.id, d.title, d.place, d.tune, chars, d.script.map(l => ['c' + l.c, l.t, l.m || undefined]));
  const r = { ...s, id: d.id, rev: d.rev, tale: ['folk', 'march', 'spook'].includes(d.tune), life: ['pop', 'sly', 'tick'].includes(d.tune), builtin: true, bgm: 'keep', by: '직접 만든 만화', toon: { ...d, id: d.id.slice(2) } };
  memo.set(raw, r); return r;
}
// 기본 장면이면 목록에서, 직접 만든 만화면 조립해서 돌려준다
export const builtinOf = m => m.toon ? buildToon(m.toon) : SCENES.find(s => s.id === m.id);
