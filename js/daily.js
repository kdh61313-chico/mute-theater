// 오늘의 도전: 날짜만으로 장면과 규칙을 정하므로 서버 없이도 모두에게 같은 도전이 나온다
const KEYS = ['cue', 'improv', 'script', 'genre', 'narr', 'mission', 'blind', 'fx'];
export const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5);
const rnd = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function order(a, seed) { const r = rnd(seed); a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function daily(films, day = today()) {
  const f = [...films].sort((a, b) => a.id < b.id ? -1 : 1); if (!f.length) return null;
  const clip = order(f, Math.floor(day / f.length) * 7919 + 11)[day % f.length], k = order(KEYS, day * 104729), a = k[0], b = k.slice(1).find(x => !(['improv', 'script'].includes(a) && ['improv', 'script'].includes(x)));   // 장면은 한 바퀴 도는 동안 겹치지 않는다
  return { day, clip, rules: [a, b] };
}
export const streak = s => s.dayLast >= today() - 1 ? s.dayRun : 0;
