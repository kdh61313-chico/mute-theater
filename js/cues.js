// 감독 난입: 녹음 중에 튀어나오는 연기 지시. 문구는 전부 새로 썼다. 녹음에는 번호만 남긴다.
import { shuffle } from './util.js';
export const CUES = ['갑자기 울먹이며!', '속삭여!', '두 배로 크게!', '아주 느리게!', '아주 빠르게!', '웃음 참으면서!', '화난 척!', '코 막힌 소리로!', '노래처럼!', '할아버지처럼!', '아기처럼!', '졸린 목소리로!', '무서워하면서!', '세상 행복하게!', '외계인처럼!', '느끼하게!', '숨차게!', '의심하면서!', '뉴스처럼!', '자랑하듯이!'];
export const HOLD = 2.8;
// 대사 시작 직전에 지시를 배치한다. 6초보다 촘촘하지는 않게
export function planCues(lines, from, to) {
  const bag = shuffle(CUES.map((_, i) => i)), out = []; let last = -9;
  for (const l of [...lines].sort((a, b) => a.s - b.s)) { const t = Math.max(from + 0.1, l.s - 0.9); if (t - last >= 6 && t < to && out.length < 8) { out.push([Math.round(t * 100) / 100, bag[out.length]]); last = t; } }
  return out;
}
export const cleanCues = a => Array.isArray(a) ? a.slice(0, 40).filter(x => Array.isArray(x) && Number.isFinite(x[0]) && CUES[x[1]]).map(x => [x[0], x[1]]) : [];
export function drawCues(g, cues, t, W, FONT, chars) {
  let n = 0; for (const [s, i, c] of cues) if (t >= s && t < s + HOLD && n < 2) {
    const k = Math.min(1, (t - s) / 0.15), who = chars.find(x => x.id === c)?.name, text = (who ? who + '에게: ' : '감독: ') + CUES[i]; g.save(); g.font = `400 40px "Black Han Sans", ${FONT}`; const w = g.measureText(text).width + 44;
    g.translate(W - 30 - w + (1 - k) * (w + 40), 96 + n * 76); g.rotate(-0.02); g.fillStyle = '#ff5a5a'; g.fillRect(0, 0, w, 62); g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(text, 22, 33); g.restore(); n++;
  }
}
