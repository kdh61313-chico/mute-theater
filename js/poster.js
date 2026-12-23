// 포스터 만들기: 더빙한 장면 한 컷에 제목, 출연진, 한 줄 평을 얹어 세로 포스터로 저장한다. 문구와 디자인은 전부 새로 만들었다
import { h, toast, download, shuffle } from './util.js';
import { Stage, FONT, mouthOf } from './stage.js';
import { W, H } from './scenes.js';
import { NA } from './fun.js';
const PW = 1080, PH = 1440, BIG = `"Black Han Sans", ${FONT}`;
const STYLES = {
  epic: ['초대형 대작', ['이 겨울, 아무도 시키지 않은 연기가 온다', '제작비 0원, 자신감은 100억', '세상을 구할 시간은 없다. 일단 녹음부터', '단 한 번의 녹음, 돌이킬 수 없는 목소리']],
  chill: ['서늘한 공포', ['불을 끄면, 더빙이 시작된다', '그날 밤, 마이크는 꺼져 있지 않았다', '뒤돌아보지 마. 음 이탈이 따라온다', '이 목소리를 들은 사람은 모두 웃었다']],
  love: ['달달한 로맨스', ['네 목소리가 내 이어폰에 들어온 순간', '사랑은 늘 박자보다 반 박자 늦게 온다', '우리, 다시 녹음할 수 있을까', '설렘 주의. 발연기 더 주의']],
  retro: ['옛날 극장', ['웃음 대폭발! 눈물도 조금 있음!', '온 동네가 기다린 바로 그 소리!', '한 번 들으면 잠이 안 오는 명연기!', '전 좌석 방바닥! 간식은 각자 지참!']],
};
const REVIEWS = ['“귀를 의심했고, 의심은 맞았다”', '“끝까지 들었다. 그게 최고의 칭찬이다”', '“연기인지 진심인지 알 수 없었다”', '“옆집에서도 재밌게 들었다고 한다”', '“대사보다 숨소리가 더 기억에 남는다”', '“두 번 볼 용기는 아직 없다”', '“우리 집 고양이가 처음으로 돌아봤다”', '“배우들의 우정이 걱정되는 작품”'];
const CRITICS = ['옆자리 관객', '방구석 평론가', '지나가던 이웃', '잠에서 깬 룸메이트', '배우의 어머니'];
const one = (a, not) => shuffle(a.filter(x => x !== not))[0];
// cast: [[배역, 사람]], at: 처음 보여 줄 시각
export function posterMaker(clip, takes, cast, at = null) {
  const real = clip.lines.filter(l => l.c !== NA), said = t => real.find(l => t >= l.s && t < l.e);
  const src = h('canvas'), st = new Stage(src), cv = h('canvas.posterview', { width: PW, height: PH, role: 'img', ariaLabel: '포스터 미리보기' }), ready = st.load(clip).then(() => { const m = mouthOf(takes); st.mouth = t => { const f = m(t); return id => { const v = f(id); return said(t)?.c === id ? Math.max(0.65, v) : v; }; }; });
  let style = { horror: 'chill', romance: 'love', melo: 'love' }[clip.genre] || one(Object.keys(STYLES)), review = one(REVIEWS), critic = one(CRITICS), t = 0, busy = false, want = null, off = 0.5;   // off: 자를 때 가운데에 둘 가로 위치 (0~1)
  const title = h('input', { value: clip.title, maxLength: 30, ariaLabel: '포스터 제목', oninput: () => paint() }), tag = h('input', { value: one(STYLES[style][1]), maxLength: 40, ariaLabel: '홍보 문구', oninput: () => paint() });
  const g = cv.getContext('2d');
  const wrap = (s, max, lines) => { const out = []; let cur = ''; for (const w of s.split(' ')) { const n = cur ? cur + ' ' + w : w; if (cur && g.measureText(n).width > max) { out.push(cur); cur = w; } else cur = n; } if (cur) out.push(cur); return out.length <= lines && out.every(x => g.measureText(x).width <= max) ? out : null; };
  // 폭과 줄 수에 맞을 때까지 글자를 줄여 쓰고, 쓴 높이를 돌려준다. y는 첫 줄의 윗변
  const block = (s, x, y, max, size, min, lines, font, { align = 'center', stroke, lw = 0.12, up } = {}) => {
    if (!s) return 0; let ls; for (;; size -= 3) { g.font = `${font === BIG ? 400 : 700} ${size}px ${font}`; ls = wrap(s, max, lines); if (ls || size <= min) break; } ls ||= [s];
    const lh = size * 1.12, hh = ls.length * lh, y0 = up ? y - hh : y; g.textAlign = align; g.textBaseline = 'top'; g.lineJoin = 'round';
    ls.forEach((l, i) => { if (stroke) { g.lineWidth = size * lw; g.strokeStyle = stroke; g.strokeText(l, x, y0 + i * lh, max); } g.fillText(l, x, y0 + i * lh, max); }); return hh;
  };
  const photo = (x, y, w, hh) => { const s = clip.builtin ? src : st.v, sw = clip.builtin ? W : s?.videoWidth, sh = clip.builtin ? H : s?.videoHeight; g.fillStyle = '#111'; g.fillRect(x, y, w, hh); if (!sw) return; const k = Math.max(w / sw, hh / sh), cw = w / k, ch = hh / k; g.drawImage(s, Math.max(0, Math.min(sw - cw, off * sw - cw / 2)), (sh - ch) / 2, cw, ch, x, y, w, hh); };
  const fade = (y0, y1, c0, c1) => { const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, c0); q.addColorStop(1, c1); g.fillStyle = q; g.fillRect(0, Math.min(y0, y1), PW, Math.abs(y1 - y0)); };
  const tint = (c, mode) => { g.globalCompositeOperation = mode; g.fillStyle = c; g.fillRect(0, 0, PW, PH); g.globalCompositeOperation = 'source-over'; };
  const roles = (x, y, max, c1, c2, align) => { g.fillStyle = c1; return block([...new Set(cast.map(c => c[1]))].join('  '), x, y, max, 42, 22, 2, FONT, { align }) + (g.fillStyle = c2, block(cast.map(c => `${c[1]} (${c[0]})`).join(', '), x, y + 62, max, 25, 15, 2, FONT, { align })); };
  const paint = () => {
    const T = title.value.trim(), G = tag.value.trim(); st.subs = false; st.draw(t); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
    const quote = (x, y, max, c, align) => { g.fillStyle = c; const hh = block(review, x, y, max, 30, 18, 2, FONT, { align }); g.globalAlpha = 0.75; block(critic, x, y + hh + 4, max, 22, 16, 1, FONT, { align }); g.globalAlpha = 1; };
    if (style === 'epic') {
      photo(0, 0, PW, 1040); tint('#e8a052', 'soft-light'); g.fillStyle = '#080a12'; g.fillRect(0, 1040, PW, PH - 1040); fade(560, 1041, 'rgba(8,10,18,0)', 'rgba(8,10,18,1)'); fade(1000, PH, 'rgba(8,10,18,0)', 'rgba(8,10,18,1)'); fade(320, 0, 'rgba(8,10,18,0)', 'rgba(8,10,18,.85)');
      quote(PW / 2, 56, 900, '#fff'); g.fillStyle = '#ffd98a'; const hh = block(T, PW / 2, 1140, 980, 150, 54, 2, BIG, { stroke: '#1a0d05', up: true }); g.fillStyle = '#fff'; block(G, PW / 2, 1140 - hh - 18, 960, 36, 22, 1, FONT, { up: true }); roles(PW / 2, 1170, 960, '#fff', '#b9b3a8');
      g.fillStyle = '#ffd98a'; block('지금 내 방에서 절찬 상영 중', PW / 2, 1330, 900, 38, 28, 1, BIG);
    } else if (style === 'chill') {
      photo(0, 0, PW, 1040); tint('#808080', 'saturation'); tint('#5f8f8a', 'multiply'); const q = g.createRadialGradient(PW / 2, 640, 180, PW / 2, 640, 860); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,.97)'); g.fillStyle = q; g.fillRect(0, 0, PW, PH); g.fillStyle = '#000'; g.fillRect(0, 1040, PW, PH - 1040); fade(660, 1041, 'rgba(0,0,0,0)', 'rgba(0,0,0,1)');
      g.fillStyle = '#dfe9e6'; block(G, PW / 2, 90, 900, 40, 24, 2, FONT); g.save(); g.shadowColor = '#e01f2f'; g.shadowBlur = 34; g.fillStyle = '#f0303f'; block(T, PW / 2, 1090, 960, 138, 50, 2, BIG, { up: true }); g.restore(); g.fillStyle = '#f0303f'; for (let i = 0; i < 9; i++) { const x = 190 + i * 88, n = 26 + (i * 47) % 70; g.beginPath(); g.roundRect(x, 1098, 7, n, 4); g.fill(); g.beginPath(); g.arc(x + 3.5, 1098 + n, 7, 0, 7); g.fill(); }
      roles(PW / 2, 1206, 940, '#dfe9e6', '#8fa29e'); quote(PW / 2, 1334, 900, '#c9d6d2');
    } else if (style === 'love') {
      g.fillStyle = '#ffe9ea'; g.fillRect(0, 0, PW, PH); g.save(); g.beginPath(); g.roundRect(70, 330, 940, 720, 360); g.clip(); photo(70, 330, 940, 720); g.globalCompositeOperation = 'soft-light'; g.fillStyle = '#ff9db4'; g.fillRect(70, 330, 940, 720); g.restore(); g.globalCompositeOperation = 'source-over';
      g.fillStyle = '#ff7f9d'; for (const [x, y, r, a] of [[96, 300, 34, -0.3], [980, 350, 46, 0.3], [930, 1060, 30, -0.2], [130, 1040, 40, 0.25], [1010, 480, 20, 0.1]]) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, r); g.bezierCurveTo(-r * 1.8, -r * 0.2, -r * 0.8, -r * 1.3, 0, -r * 0.4); g.bezierCurveTo(r * 0.8, -r * 1.3, r * 1.8, -r * 0.2, 0, r); g.fill(); g.restore(); }
      g.fillStyle = '#8f4a5c'; block(G, PW / 2, 60, 900, 36, 22, 1, FONT); g.fillStyle = '#d8365f'; block(T, PW / 2, 118, 960, 104, 46, 2, BIG, { stroke: '#fff' }); roles(PW / 2, 1100, 920, '#8f2f4a', '#a86a7b'); quote(PW / 2, 1270, 880, '#8f4a5c');
    } else {
      g.fillStyle = '#f0dfb8'; g.fillRect(0, 0, PW, PH); g.fillStyle = '#c8402f'; for (let i = 0; i < 28; i += 2) { const a = i / 28 * Math.PI * 2, b = (i + 1) / 28 * Math.PI * 2; g.beginPath(); g.moveTo(PW / 2, 640); g.lineTo(PW / 2 + Math.cos(a) * 1400, 640 + Math.sin(a) * 1400); g.lineTo(PW / 2 + Math.cos(b) * 1400, 640 + Math.sin(b) * 1400); g.fill(); }
      g.save(); g.translate(PW / 2, 700); g.rotate(-0.025); g.fillStyle = '#23303f'; g.fillRect(-466, -336, 932, 672); photo(-446, -316, 892, 632); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#f2d9a0'; g.fillRect(-446, -316, 892, 632); g.restore(); g.globalCompositeOperation = 'source-over';
      g.fillStyle = '#23303f'; g.fillRect(0, 0, PW, 92); g.fillStyle = '#f0dfb8'; block(G, PW / 2, 24, 1000, 42, 24, 1, BIG); g.fillStyle = '#ffe27a'; block(T, PW / 2, 116, 1000, 124, 50, 2, BIG, { stroke: '#23303f', lw: 0.2 });
      g.fillStyle = '#f0dfb8'; g.fillRect(0, 1090, PW, 350); g.fillStyle = '#23303f'; g.fillRect(0, 1090, PW, 10); roles(PW / 2, 1126, 960, '#c8402f', '#23303f'); quote(PW / 2, 1290, 900, '#23303f');
    }
    g.fillStyle = style === 'love' ? '#a86a7b' : style === 'retro' ? '#23303f' : 'rgba(255,255,255,.7)'; block('무음극장', 26, 1414, 300, 20, 20, 1, FONT, { align: 'left' }); if (clip.film) block(`${clip.film} ${clip.credit || '© Blender Foundation, CC BY 3.0'}`, PW - 26, 1414, 760, 17, 11, 1, FONT, { align: 'right' });
  };
  // 만화 장면이면 말하는 캐릭터가 포스터 가운데에 오도록 자를 위치를 맞춘다
  const aim = t => {
    const c = clip.builtin && clip.chars.find(x => x.id === (said(t) || real[0])?.c); if (!c?.look || !clip.shots) return 0.5;
    let a = clip.shots[0]; for (const s of clip.shots) if (s[0] <= t) a = s; const z = a[2] * (1 + (t - a[0]) * 0.008), cx = Math.min(W - W / 2 / z, Math.max(W / 2 / z, a[1])); return Math.max(0, Math.min(1, ((c.look.x - cx) * z + W / 2) / W));
  };
  const go = async v => { want = v; if (busy) return; busy = true; try { await ready; while (want != null) { t = want; want = null; await st.seek(t); off = aim(t); side.value = off; paint(); } } finally { busy = false; } };
  const slide = h('input.full', { type: 'range', min: 0, max: clip.dur - 0.1, step: 0.04, value: 0, oninput: () => go(+slide.value) }), side = h('input.full', { type: 'range', min: 0, max: 1, step: 0.01, value: 0.5, oninput: () => { off = +side.value; paint(); } });
  const tabs = h('div.row'), drawTabs = () => tabs.replaceChildren(...Object.entries(STYLES).map(([k, [n]]) => h('button', { type: 'button', 'aria-pressed': String(k === style), onclick: () => { const auto = Object.values(STYLES).some(s => s[1].includes(tag.value)); style = k; if (auto) tag.value = one(STYLES[k][1]); drawTabs(); paint(); } }, n))); drawTabs();
  const blob = () => new Promise(r => { paint(); cv.toBlob(r, 'image/png'); });
  const copy = navigator.clipboard?.write && window.ClipboardItem && h('button', { type: 'button', onclick: async () => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': await blob() })]); toast('포스터를 복사했어요. 채팅방에 붙여 넣으세요.'); } catch { toast('복사하지 못했어요. 저장 버튼을 써 주세요.', true); } } }, '복사');
  document.fonts?.load('90px "Black Han Sans"', '가').then(() => paint()).catch(() => {});
  const near = at != null && real.length ? real.reduce((a, l) => Math.abs((l.s + l.e) / 2 - at) < Math.abs((a.s + a.e) / 2 - at) ? l : a) : null, first = near || real[Math.floor(real.length / 2)], start = (first ? (first.s + first.e) / 2 : clip.dur / 2); slide.value = start; go(start).catch(e => toast(e.message, true));
  const el = h('div.meme.poster', {}, cv, h('div', {}, h('b', {}, '분위기'), tabs, h('label.field', {}, '제목', title), h('label.field', {}, '홍보 문구', tag), h('label.field', {}, '장면 고르기', slide), h('label.field', {}, '좌우 위치', side),
    h('div.row', {}, h('button', { type: 'button', onclick: () => { tag.value = one(STYLES[style][1], tag.value); review = one(REVIEWS, review); critic = one(CRITICS, critic); paint(); } }, '문구 다시 뽑기')), h('div.row', { style: 'margin-top:14px' }, h('button.primary', { type: 'button', onclick: async () => download(await blob(), (title.value.trim() || clip.title) + ' 포스터.png') }, '포스터 저장'), copy)));
  return { el, stop: () => st.destroy() };
}
