// 해설자 대사, 결과 칭호, 업적
import { RATE } from './audio.js';
import { shuffle } from './util.js';
export const NA = '_na';
const OPEN = ['자, 시작부터 분위기가 심상치 않습니다.', '여러분, 오늘 경기장 열기가 뜨겁습니다!', '이 평화는 오래가지 못합니다.', '바로 이 순간을 기다렸습니다.'];
const MID = ['아, 저 표정 보세요!', '이건 교과서에도 없는 장면입니다.', '저라면 도망갔습니다.', '방금 눈빛, 보셨습니까?', '전문가들도 당황하고 있습니다.', '잠시 정적이 흐릅니다.', '이거 편집 안 됩니까?', '제작비가 여기 다 들어갔습니다.', '예, 저도 이해가 안 됩니다.', '느린 그림으로 다시 보고 싶군요.'];
const END = ['이렇게 또 하나의 전설이 탄생합니다.', '오늘 중계는 여기까지입니다!', '그리고 아무도 책임지지 않았습니다.', '다음 이 시간에 뵙겠습니다.'];
export const narrator = () => ({ id: NA, name: '해설자', color: '#c9c4ff', face: null });
// 대사 사이 빈틈에 해설을 넣고, 틈이 모자라면 다른 대사와 겹치게 둔다
export function narrate(clip) {
  const end = clip.sting?.t ?? clip.dur, ls = [...clip.lines].sort((a, b) => a.s - b.s), gaps = []; let t = 0.2;
  for (const l of [...ls, { s: end, e: end }]) { if (l.s - t >= 1.3) gaps.push([t + 0.1, Math.min(l.s - 0.1, t + 3.4)]); t = Math.max(t, l.e); }
  for (const p of [0.06, 0.5, 0.82]) if (gaps.length < 3) { const s = end * p, e = Math.min(end, s + 2.4); if (!gaps.some(g => s < g[1] && e > g[0])) gaps.push([s, e]); }
  gaps.sort((a, b) => a[0] - b[0]); const pick = gaps.length > 6 ? shuffle(gaps.slice(1, -1)).slice(0, 4).concat([gaps[0], gaps.at(-1)]).sort((a, b) => a[0] - b[0]) : gaps, mid = shuffle(MID);
  return pick.map(([s, e], i) => ({ c: NA, s: Math.round(s * 100) / 100, e: Math.round(e * 100) / 100, t: (i === 0 ? shuffle(OPEN) : i === pick.length - 1 ? shuffle(END) : mid)[i % 4] }));
}
export const plainClip = c => { const { genre, ...m } = c; return { ...m, chars: m.chars.filter(x => x.id !== NA), lines: m.lines.filter(l => l.c !== NA) }; };

function listen(takes) {
  let on = 0, run = 0, best = 0, cross = 0, hot = 0, score = 0; const n = Math.round(RATE * 0.02);
  for (const k of takes) { score += k.score; run = 0; for (let i = 0; i + n <= k.pcm.length; i += n) { let s = 0, z = 0; for (let j = i; j < i + n; j++) { const v = k.pcm[j]; s += v * v; if (j > i && (v ^ k.pcm[j - 1]) < 0) z++; } if (Math.sqrt(s / n) > 1300) { on++; run++; best = Math.max(best, run); cross += z; hot += Math.sqrt(s / n); } else run = 0; } }
  return { talk: on * 0.02, breath: best * 0.02, pitch: on ? cross / on : 0, power: on ? hot / on : 0, score: takes.length ? score / takes.length : 0 };
}
// 녹음을 분석해 서로 다른 칭호를 준다. 같은 녹음이면 모두의 화면에서 같은 결과가 나온다
export function titlesOf(ids, takes) {
  const st = ids.map(id => ({ id, ...listen(takes.filter(t => t.pid === id)) })), out = {};
  for (const x of st) if (x.talk < 0.3) out[x.id] = ['침묵의 고수', '목소리가 거의 안 들렸어요'];
  const live = st.filter(x => !out[x.id]), avg = k => live.reduce((a, x) => a + x[k], 0) / (live.length || 1) || 1;
  const D = [['talk', 1, '수다왕', x => `${x.talk.toFixed(1)}초 동안 말했어요`], ['score', 1, '칼박자', x => `타이밍 ${Math.round(x.score)}점`], ['breath', 1, '무호흡 연기', x => `한 번에 ${x.breath.toFixed(1)}초를 이어 말했어요`], ['pitch', 1, '하이톤 요정', () => '목소리가 가장 높고 날카로웠어요'], ['pitch', -1, '동굴 저음', () => '목소리가 가장 낮고 묵직했어요'], ['power', 1, '확성기 내장', () => '목소리에 힘이 가장 많이 들어갔어요'], ['talk', -1, '짧고 굵게', x => `${x.talk.toFixed(1)}초 만에 끝냈어요`], ['power', -1, '속삭임 장인', () => '가장 살살 말했어요']];
  const all = live.flatMap(x => D.map(([k, s, n, f], i) => ({ id: x.id, n, d: f(x), v: s * (x[k] / avg(k) - 1), i }))).sort((a, b) => b.v - a.v || a.i - b.i || (a.id < b.id ? -1 : 1)), used = new Set();
  for (const a of all) if (!out[a.id] && !used.has(a.n)) { out[a.id] = [a.n, a.d]; used.add(a.n); }
  return out;
}

// 반응이 가장 몰린 4초를 찾는다. beats: [[컷, 초], ...]. 웃고 나서 누르므로 조금 앞을 가리킨다
export function hotOf(beats) {
  let best = null; for (const [cut, t] of beats) { const n = beats.filter(b => b[0] === cut && b[1] >= t && b[1] < t + 4).length; if (!best || n > best.n) best = { cut, t, n }; }
  return best && { ...best, from: Math.max(0, best.t - 3), at: Math.max(0, best.t - 0.8) };
}

export const BADGES = [['이어달리기 작가', '릴레이 만화를 세 번 더빙하기', s => s.relay >= 3], ['즉흥의 신', '즉흥극을 다섯 번 해 보기', s => s.improv >= 5], ['지시 완수', '감독 난입으로 세 번 녹음하기', s => s.cue >= 3], ['극장이 뒤집어졌다', '한 상영회에서 반응 서른 개 넘게 받기', s => s.heat >= 30], ['첫 상영', '더빙을 한 번 끝내기', s => s.plays >= 1], ['단골 배우', '열 번 상영하기', s => s.plays >= 10], ['대배우', '서른 번 상영하기', s => s.plays >= 30], ['황금 목청', '최고의 목소리로 뽑히기', s => s.wins >= 1], ['웃음 폭탄', '제일 웃긴 사람으로 세 번 뽑히기', s => s.funny >= 3], ['메트로놈', '타이밍 90점 넘기기', s => s.top >= 90], ['장면 수집가', '서로 다른 장면 열 개 더빙하기', s => s.scenes.length >= 10], ['장르 파괴자', '장르 일곱 개 모두 해 보기', s => s.genres.length >= 7], ['세 가지 맛', '녹음 방식 세 가지 모두 해 보기', s => s.modes.length >= 3], ['명해설', '해설자를 맡아 보기', s => s.narr >= 1], ['대본 작가', '대사 바꿔치기 해 보기', s => s.script >= 1], ['엎친 데 덮친', '재미 규칙 세 개를 한꺼번에 켜기', s => s.twists >= 3], ['만석', '네 명 이상 모여서 하기', s => s.crowd >= 4], ['명탐정', '복면 배우에서 배역을 모두 맞히기', s => s.sleuth >= 1], ['개근 배우', '오늘의 도전을 사흘 연속으로 하기', s => s.dayRun >= 3], ['내 손으로 쓴 이야기', '내 대본으로 상영하기', s => s.own >= 1], ['챔피언', '3판이나 5판 경기에서 우승하기', s => s.champ >= 1]];
const blank = { plays: 0, wins: 0, funny: 0, top: 0, scenes: [], genres: [], modes: [], narr: 0, script: 0, twists: 0, crowd: 0, champ: 0, sleuth: 0, improv: 0, cue: 0, own: 0, dayLast: 0, dayRun: 0, heat: 0, relay: 0 };
export const stats = () => { try { const s = { ...blank, ...JSON.parse(localStorage.stats || '{}') }; for (const k in blank) if (Array.isArray(blank[k]) !== Array.isArray(s[k])) s[k] = blank[k]; return s; } catch { return { ...blank }; } };
export function record(key, fn) {   // 같은 판을 두 번 세지 않는다. 새로 딴 업적을 돌려준다
  try {
    if (sessionStorage.lastPlay === key) return []; const s = stats(), had = BADGES.map(b => b[2](s)); s.scenes = [...s.scenes]; s.genres = [...s.genres]; s.modes = [...s.modes]; fn(s);
    localStorage.stats = JSON.stringify(s); sessionStorage.lastPlay = key; return BADGES.filter((b, i) => !had[i] && b[2](s)).map(b => b[0]);
  } catch { return []; }
}
