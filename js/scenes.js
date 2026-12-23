// 직접 만든 기본 장면들. 영상 파일 없이 캔버스로 그리고, 배경음도 합성한다. (저작권 걱정 없음)
import { noiseBuf } from './audio.js';
import { TALES, TALE_BG, LOOKS, hanbok } from './tales.js';
import { LIFE, LIFE_BG } from './life.js';
export const W = 1280, H = 720;
const L = (c, s, e, t) => ({ c, s, e, t });

export const SCENES = [
  { id: 'b-ramen', title: '라면 한 입만', dur: 21, bg: 'kitchen', music: 'sneak',
    chars: [{ id: 'a', name: '형', color: '#ffd23f', look: { hair: 'messy', shirt: '#3d6fd1', x: 400 } }, { id: 'b', name: '동생', color: '#5fd0ff', look: { hair: 'bowl', shirt: '#e2574c', x: 890, s: 0.88 } }],
    lines: [L('b', 0.8, 2.6, '형... 지금 새벽 두 시야.'), L('a', 3, 4.6, '조용히 해. 물 끓는다.'), L('b', 5.1, 7, '나 진짜 딱 한 입만.'), L('a', 7.5, 10, '네 한 입은... 한 봉지잖아!'),
      L('b', 10.5, 12.6, '그럼 국물! 국물만!'), L('a', 13, 15.4, '국물에 밥 말 거잖아!!'), L('b', 15.9, 17.6, '...엄마 깨운다?'), L('a', 18.1, 20.2, '앉아. 젓가락 가져와.')],
    shots: [[0, 640, 1], [5, 890, 1.5], [7.4, 400, 1.6], [10.4, 640, 1.1], [13, 400, 1.9], [15.8, 890, 1.9], [18, 640, 1]] },
  { id: 'b-space', title: '우주선에 치킨이 왔다', dur: 24, bg: 'space', music: 'tense',
    chars: [{ id: 'a', name: '선장', color: '#ffd23f', look: { hair: 'cap', shirt: '#26375e', must: 1, x: 300 } }, { id: 'b', name: '인공지능', color: '#5fd0ff', look: { hair: 'robot', shirt: '#8fa7b5', skin: '#b9ccd6', x: 650, s: 0.9 } }, { id: 'c', name: '배달원', color: '#ff8a5c', look: { hair: 'helmet', shirt: '#e8542f', x: 1000 } }],
    lines: [L('b', 0.6, 3, '선장님. 미확인 물체가 접근 중입니다.'), L('a', 3.4, 5.2, '외계인인가?!'), L('b', 5.6, 7.6, '초인종을 눌렀습니다.'), L('c', 8.2, 10.6, '치킨 왔습니다! 문 좀 열어 주세요!'),
      L('a', 11, 13.2, '여긴 화성에서 삼억 킬로미터야...'), L('c', 13.7, 16.2, '그래서 배달비가 좀 나왔어요.'), L('b', 16.7, 19, '산소 예산을 전부 사용했습니다.'), L('a', 19.5, 20.8, '...뭐라고?'), L('c', 21.2, 23.2, '리뷰 이벤트 하실래요?')],
    shots: [[0, 480, 1.25], [3.3, 300, 1.8], [5.5, 650, 1.7], [8, 1000, 1.6], [11, 300, 1.5], [13.6, 1000, 1.7], [16.6, 650, 1.6], [19.4, 300, 2.2], [21, 640, 1]] },
  { id: 'b-court', title: '마지막 붕어빵 재판', dur: 27, bg: 'court', music: 'drama',
    chars: [{ id: 'a', name: '판사', color: '#e59bff', look: { hair: 'wig', shirt: '#2a2333', x: 640, y: -70 } }, { id: 'b', name: '검사', color: '#ffd23f', look: { hair: 'slick', shirt: '#4a4f5c', glass: 1, x: 260 } }, { id: 'c', name: '붕어빵', color: '#ff8a5c', look: { hair: 'fish', shirt: '#c98235', skin: '#d99343', x: 1010, s: 0.9 } }],
    lines: [L('a', 0.6, 2.2, '정숙! 정숙하세요!'), L('b', 2.7, 5.4, '피고는 팥이 들었다고 속였습니다!'), L('c', 5.9, 7.6, '아닙니다! 억울해요!'), L('b', 8.1, 10.4, '그럼 이 노란 건 뭡니까!'), L('c', 11.2, 13.4, '...슈크림입니다.'),
      L('a', 13.8, 15.6, '슈크림이라고?'), L('b', 16, 18.4, '재판장님, 왜 침을 흘리십니까?'), L('a', 18.9, 21.4, '증거물을... 이리 가져오세요.'), L('c', 21.8, 23.6, '꼬리부터는 안 돼요!!'), L('a', 24.1, 26.2, '판결. 아주 맛있다. 땅땅땅!')],
    shots: [[0, 640, 1.5], [2.6, 260, 1.6], [5.8, 1010, 1.6], [8, 260, 2], [10.8, 1010, 2.3], [13.7, 640, 1.8], [15.9, 260, 1.5], [18.8, 640, 2.1], [21.7, 1010, 2], [24, 640, 1]] },
  { id: 'b-dino', title: '공룡도 퇴근하고 싶다', dur: 21, bg: 'volcano', music: 'drama',
    chars: [{ id: 'a', name: '김대리사우루스', color: '#9be564', look: { hair: 'dino', shirt: '#3f8f4f', skin: '#62b567', x: 390, tie: 1 } }, { id: 'b', name: '박부장렉스', color: '#ff7aa8', look: { hair: 'dino', shirt: '#7a3c58', skin: '#b4577d', x: 900, s: 1.12, tie: 1 } }],
    lines: [L('a', 0.7, 3, '부장님, 하늘에서 뭐가 떨어지는데요.'), L('b', 3.5, 5.6, '보고서부터 떨어뜨려.'), L('a', 6.1, 8.2, '저거... 운석 아닙니까?'), L('b', 8.7, 11.2, '운석이면 내일 출근 안 하나?'), L('a', 11.8, 14, '멸종인데 출근을 왜 합니까!!'),
      L('b', 14.5, 16.4, '그럼 재택으로 해.'), L('a', 16.9, 18, '...네.'), L('b', 18.4, 20.4, '아, 회식은 그대로 간다.')],
    shots: [[0, 640, 1], [3.4, 900, 1.6], [6, 390, 1.7], [8.6, 900, 1.8], [11.7, 390, 2.1], [14.4, 900, 1.5], [16.8, 390, 2.2], [18.3, 640, 1.05]] },
  { id: 'b-pudding', title: '누가 푸딩을 먹었나', dur: 34, bg: 'mafia', music: 'sneak',
    chars: [{ id: 'a', name: '보스', color: '#ffd23f', look: { hair: 'fedora', shirt: '#1d1d28', must: 1, x: 640, y: -40, s: 1.05 } }, { id: 'b', name: '오른팔', color: '#5fd0ff', look: { hair: 'slick', shirt: '#354968', glass: 1, x: 400 } }, { id: 'c', name: '막내', color: '#9be564', look: { hair: 'bowl', shirt: '#4f7a45', x: 880, s: 0.86 } },
      { id: 'd', name: '킬러', color: '#ff7aa8', look: { hair: 'long', shirt: '#7c2440', x: 160 } }, { id: 'e', name: '할머니', color: '#e59bff', look: { hair: 'bun', shirt: '#8a62a8', glass: 1, x: 1120, s: 0.85 } }],
    lines: [L('a', 0.8, 3.2, '냉장고에 있던... 내 푸딩.'), L('a', 3.8, 5.4, '누가 먹었지?'), L('b', 5.9, 8, '보스, 저는 다이어트 중입니다.'), L('d', 8.5, 10.8, '난 사람만 처리해. 디저트는 안 해.'), L('c', 11.3, 13, '저, 저는 아니에요!'),
      L('b', 13.4, 15.4, '막내, 입에 캐러멜 묻었다.'), L('c', 15.9, 18, '이건... 원래 있던 점이에요!'), L('d', 18.4, 20, '어제는 없었는데.'), L('e', 20.6, 23, '아이고, 그거 내가 먹었다.'), L('a', 23.6, 25.2, '...할머니?'),
      L('e', 25.7, 28.2, '이름을 써 놨어야지, 이놈아!'), L('a', 28.8, 30.6, '죄송합니다, 할머니.'), L('c', 31, 33, '(이 조직 괜찮은 건가...)')],
    shots: [[0, 640, 1.7], [3.7, 640, 1], [5.8, 400, 1.8], [8.4, 160, 1.8], [11.2, 880, 1.8], [13.3, 640, 1.2], [15.8, 880, 2.3], [18.3, 160, 2], [20.5, 1120, 1.8], [23.5, 640, 2.2], [25.6, 1120, 2], [28.7, 640, 1.8], [30.9, 880, 2.2]] },
  ...TALES, ...LIFE,
].map(s => ({ ...s, builtin: true, rev: 1, bgm: 'keep', by: s.tale ? '옛날이야기' : s.life ? '공감 백 퍼센트' : '기본 장면' }));

const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const ell = (g, x, y, a, b, rot = 0) => { g.beginPath(); g.ellipse(x, y, a, b, rot, 0, 7); g.fill(); };
const poly = (g, ...p) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
const rnd = i => { const x = Math.sin(i * 127.1) * 43758.5; return x - Math.floor(x); };

const BG = {
  ...TALE_BG, ...LIFE_BG,
  kitchen(g, t) {
    g.fillStyle = '#23304a'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#2c3b59'; for (let y = 0; y < 5; y++) for (let x = 0; x < 13; x++) g.fillRect(x * 100 + 3, y * 100 + 3, 94, 94);
    g.fillStyle = '#0c1430'; rr(g, 520, 60, 240, 200, 8); g.fillStyle = '#f4ecc2'; ell(g, 690, 120, 28, 28); g.fillStyle = '#0c1430'; ell(g, 678, 114, 26, 26);
    g.fillStyle = '#3d5078'; g.fillRect(632, 60, 14, 200);
    g.fillStyle = '#d8dde3'; rr(g, 1080, 90, 170, 460, 14); g.fillStyle = '#aab3bd'; g.fillRect(1080, 260, 170, 6); rr(g, 1096, 180, 10, 60, 5); rr(g, 1096, 290, 10, 90, 5);
    const gl = g.createRadialGradient(640, 480, 20, 640, 480, 520); gl.addColorStop(0, 'rgba(255,180,80,.34)'); gl.addColorStop(1, 'rgba(255,180,80,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H);
  },
  kitchenF(g, t) {
    g.fillStyle = '#6b4a35'; g.fillRect(0, 600, W, 120); g.fillStyle = '#84604a'; g.fillRect(0, 600, W, 14);
    g.fillStyle = '#c9a227'; rr(g, 565, 520, 150, 84, 12); g.fillStyle = '#e4bd3b'; rr(g, 552, 510, 176, 18, 8); g.fillRect(530, 530, 36, 12); g.fillRect(714, 530, 36, 12);
    g.fillStyle = 'rgba(255,255,255,.16)'; for (let i = 0; i < 6; i++) { const p = (t * 0.45 + i / 6) % 1; ell(g, 640 + Math.sin(i * 2 + t * 2) * 32, 500 - p * 200, 14 + p * 30, 12 + p * 24); }
  },
  space(g, t) {
    g.fillStyle = '#121a2c'; g.fillRect(0, 0, W, H); g.fillStyle = '#04060f'; rr(g, 130, 50, 1020, 340, 160);
    g.save(); g.beginPath(); g.roundRect(130, 50, 1020, 340, 160); g.clip();
    g.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { const x = (rnd(i) * 1100 - t * (12 + rnd(i + 9) * 50)) % 1060; g.globalAlpha = 0.3 + rnd(i + 3) * 0.7; g.fillRect(130 + (x + 1060) % 1060, 50 + rnd(i + 50) * 340, 3, 3); }
    g.globalAlpha = 1; g.fillStyle = '#c1562f'; ell(g, 330, 330, 120, 120); g.fillStyle = '#a84525'; ell(g, 300, 300, 26, 18); ell(g, 370, 350, 34, 20); g.restore();
    g.strokeStyle = '#33415f'; g.lineWidth = 16; g.beginPath(); g.roundRect(130, 50, 1020, 340, 160); g.stroke();
    if (t < 8) { g.fillStyle = `rgba(255,50,50,${0.12 + 0.1 * Math.sin(t * 7)})`; g.fillRect(0, 0, W, H); }
  },
  spaceF(g, t) {
    g.fillStyle = '#26324c'; poly(g, [0, 610], [W, 610], [W, H], [0, H]); g.fillStyle = '#35446a'; g.fillRect(0, 610, W, 10);
    for (let i = 0; i < 26; i++) { g.fillStyle = ['#ff5c5c', '#ffd23f', '#5fd0ff', '#4fe0b5'][i % 4]; g.globalAlpha = Math.sin(t * 3 + i * 1.7) > 0 ? 1 : 0.25; rr(g, 40 + i * 47, 645, 26, 16, 5); } g.globalAlpha = 1;
    if (t > 8) { g.fillStyle = '#fff'; rr(g, 1060, 540, 120, 84, 8); g.fillStyle = '#e8542f'; g.fillRect(1060, 566, 120, 24); g.fillStyle = '#fff'; g.font = '800 18px sans-serif'; g.textAlign = 'center'; g.fillText('우주치킨', 1120, 585); }
  },
  court(g) {
    g.fillStyle = '#5a3a2a'; g.fillRect(0, 0, W, H); g.fillStyle = '#6c4834'; for (let i = 0; i < 9; i++) rr(g, i * 145 + 12, 40, 118, 430, 6);
    g.fillStyle = '#e6d9bd'; for (const x of [60, 1150]) { g.fillRect(x, 0, 70, 560); g.fillRect(x - 16, 0, 102, 26); }
    g.strokeStyle = '#e3b740'; g.lineWidth = 8; g.beginPath(); g.moveTo(640, 40); g.lineTo(640, 140); g.moveTo(560, 62); g.lineTo(720, 62); g.stroke(); g.beginPath(); g.arc(560, 90, 28, 0, Math.PI); g.arc(720, 90, 28, 0, Math.PI); g.stroke();
  },
  courtF(g) {
    g.fillStyle = '#3f271b'; rr(g, 420, 500, 440, 240, 10); g.fillStyle = '#84573b'; g.fillRect(405, 490, 470, 22); g.fillStyle = '#4d3123'; rr(g, 90, 600, 340, 140, 8); rr(g, 850, 600, 320, 140, 8); g.fillStyle = '#84573b'; g.fillRect(80, 592, 360, 16); g.fillRect(840, 592, 340, 16);
  },
  volcano(g, t) {
    const s = g.createLinearGradient(0, 0, 0, 600); s.addColorStop(0, '#47204a'); s.addColorStop(1, '#f07f45'); g.fillStyle = s; g.fillRect(0, 0, W, H);
    g.fillStyle = '#39202e'; poly(g, [380, 560], [590, 210], [700, 210], [930, 560]); g.fillStyle = '#ff5a2a'; poly(g, [590, 210], [700, 210], [665, 300], [645, 250], [622, 330]);
    g.fillStyle = 'rgba(60,35,50,.65)'; for (let i = 0; i < 7; i++) { const p = (t * 0.12 + i / 7) % 1; ell(g, 645 + p * 160 + Math.sin(i) * 20, 200 - p * 210, 24 + p * 70, 20 + p * 46); }
    const p = t / 21, x = 1180 - p * 420, y = 30 + p * 170, r = 14 + p * 46; g.fillStyle = 'rgba(255,220,110,.45)'; poly(g, [x - r * 0.7, y - r * 0.7], [x + r * 6, y - r * 4], [x + r * 0.7, y + r * 0.7]); g.fillStyle = '#ffe28a'; ell(g, x, y, r, r); g.fillStyle = '#7b4a35'; ell(g, x, y, r * 0.78, r * 0.78);
  },
  volcanoF(g) {
    g.fillStyle = '#2f5134'; g.fillRect(0, 620, W, 100); for (let i = 0; i < 22; i++) { g.fillStyle = i % 2 ? '#3c6a41' : '#274629'; poly(g, [i * 62 - 20, 650], [i * 62 + 14, 580 - rnd(i) * 40], [i * 62 + 40, 650]); }
    g.fillStyle = '#8f8577'; rr(g, 500, 590, 280, 26, 8); g.fillRect(530, 610, 24, 110); g.fillRect(726, 610, 24, 110); g.fillStyle = '#d9d2c4'; g.save(); g.translate(640, 575); g.rotate(-0.06); rr(g, -60, -10, 120, 24, 3); g.restore();
  },
  mafia(g, t) {
    g.fillStyle = '#1b1720'; g.fillRect(0, 0, W, H); g.fillStyle = '#2a2230'; for (let i = 0; i < 16; i += 2) g.fillRect(i * 84, 0, 84, 560);
    const sw = Math.sin(t * 1.3) * 40; g.fillStyle = 'rgba(255,216,130,.15)'; poly(g, [640 + sw - 50, 90], [640 + sw + 50, 90], [1180 + sw, 720], [100 + sw, 720]);
    g.strokeStyle = '#000'; g.lineWidth = 5; g.beginPath(); g.moveTo(640, 0); g.lineTo(640 + sw, 70); g.stroke(); g.fillStyle = '#3f8f6d'; poly(g, [640 + sw - 28, 62], [640 + sw + 28, 62], [640 + sw + 70, 100], [640 + sw - 70, 100]); g.fillStyle = '#ffe9a8'; ell(g, 640 + sw, 102, 24, 10);
  },
  mafiaF(g) {
    g.fillStyle = '#4a2a22'; ell(g, 640, 730, 720, 140); g.fillStyle = '#2c6b50'; ell(g, 640, 735, 680, 118);
    g.fillStyle = '#e9eef0'; ell(g, 640, 640, 70, 18); g.fillStyle = '#7b3f16'; ell(g, 640, 636, 26, 7);
  },
};

// 표정: 대사에 맞춰 얼굴 위에 덧그린다
const FEEL = {
  땀(g, t) { g.fillStyle = '#7fd0ff'; for (const [x, y, p] of [[-112, -330, 0], [116, -300, 0.5]]) { const q = (t * 0.9 + p) % 1; g.globalAlpha = 1 - q; ell(g, x, y + q * 70, 11, 15); poly(g, [x - 9, y - 6 + q * 70], [x + 9, y - 6 + q * 70], [x, y - 30 + q * 70]); } g.globalAlpha = 1; },
  눈물(g, t) { g.fillStyle = '#7fd0ff'; for (const d of [-1, 1]) { rr(g, d * 46 - 9, -236, 18, 70 + Math.sin(t * 9) * 8, 9); ell(g, d * 46, -160 + (t * 60) % 40, 10, 12); } },
  화남(g, t) { const s = 1 + Math.sin(t * 12) * 0.12; g.save(); g.translate(92, -352); g.scale(s, s); g.strokeStyle = '#e8303f'; g.lineWidth = 10; g.lineCap = 'round'; for (let j = 0; j < 4; j++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(8, 28); g.quadraticCurveTo(8, 8, 28, 8); g.stroke(); } g.restore(); },
  하트(g, t) { g.fillStyle = 'rgba(255,100,130,.45)'; for (const d of [-1, 1]) ell(g, d * 66, -212, 21, 12); g.fillStyle = '#ff5f86'; for (let j = 0; j < 3; j++) { const q = (t * 0.5 + j / 3) % 1, x = 118 + Math.sin(t * 3 + j * 2) * 14 - j * 116, y = -330 - q * 90, r = 13; g.globalAlpha = 1 - q; ell(g, x - r * 0.7, y, r, r); ell(g, x + r * 0.7, y, r, r); poly(g, [x - r * 1.6, y + 5], [x + r * 1.6, y + 5], [x, y + r * 2.3]); } g.globalAlpha = 1; },
  놀람(g, t) { g.strokeStyle = '#ffd23f'; g.lineWidth = 10; g.lineCap = 'round'; const o = Math.sin(t * 14) * 5; for (let j = -2; j <= 2; j++) { const a = -Math.PI / 2 + j * 0.42; g.beginPath(); g.moveTo(Math.cos(a) * 168, -240 + Math.sin(a) * (168 + o)); g.lineTo(Math.cos(a) * 205, -240 + Math.sin(a) * (205 + o)); g.stroke(); } },
  반짝(g, t) { g.fillStyle = '#ffe98a'; for (const [x, y, p] of [[-134, -340, 0], [138, -318, 1.6], [124, -190, 3]]) { const r = 12 + 13 * Math.abs(Math.sin(t * 3 + p)), q = r * 0.24; poly(g, [x, y - r], [x + q, y - q], [x + r, y], [x + q, y + q], [x, y + r], [x - q, y + q], [x - r, y], [x - q, y - q]); } },
};
function person(g, c, t, m, i, mood) {
  const k = c.look, s = k.s || 1, talk = Math.min(1, m), skin = k.skin || '#f0c39d', ink = '#22181c', X = LOOKS[k.hair], animal = X?.animal || k.hair === 'fish' || k.hair === 'dino' || k.hair === 'robot';
  g.save(); g.translate(k.x, 610 + (k.y || 0)); g.scale(s, s); g.translate(0, Math.sin(t * 2 + i) * 3 - talk * 10); g.rotate(Math.sin(t * 9 + i) * 0.03 * talk);
  X?.back?.(g, k);
  if (k.hair === 'dino') { g.fillStyle = k.shirt; for (let j = 0; j < 5; j++) poly(g, [-95 + j * 14, -300 + j * 60 - 150], [-150 + j * 6, -280 + j * 60 - 130], [-90 + j * 8, -250 + j * 60 - 120]); }
  if (k.hair === 'long') { g.fillStyle = '#17131c'; rr(g, -112, -380, 224, 300, 90); }
  g.fillStyle = k.shirt; g.beginPath(); g.moveTo(-135, 130); g.quadraticCurveTo(-135, -120, 0, -125); g.quadraticCurveTo(135, -120, 135, 130); g.fill();
  if (['slick', 'fedora'].includes(k.hair)) { g.fillStyle = '#f3f1ec'; poly(g, [-36, -122], [36, -122], [0, -20]); g.fillStyle = '#b3263a'; poly(g, [-9, -112], [9, -112], [13, -45], [0, -28], [-13, -45]); }
  if (k.han) hanbok(g, k);
  if (k.tie) { g.fillStyle = '#f3f1ec'; poly(g, [-34, -124], [34, -124], [0, -60]); g.fillStyle = c.color; poly(g, [-10, -112], [10, -112], [17, -10], [0, 14], [-17, -10]); }
  if (talk > 0.15) { g.strokeStyle = k.shirt; g.lineWidth = 34; g.lineCap = 'round'; g.beginPath(); g.moveTo(105, -30); g.lineTo(165, -90 - talk * 50 + Math.sin(t * 11) * 14); g.stroke(); g.fillStyle = skin; ell(g, 170, -108 - talk * 50 + Math.sin(t * 11) * 14, 22, 22); }
  g.fillStyle = skin; if (!animal) { g.fillRect(-26, -150, 52, 44); ell(g, -100, -232, 18, 24); ell(g, 100, -232, 18, 24); }
  if (k.hair === 'robot') { rr(g, -100, -340, 200, 200, 26); g.fillStyle = '#5f7785'; g.fillRect(-5, -384, 10, 46); g.fillStyle = talk > 0.1 ? '#ff5c5c' : '#7c2a2a'; ell(g, 0, -388, 13, 13); g.fillStyle = '#14242e'; rr(g, -80, -310, 160, 140, 18); }
  else if (k.hair === 'dino') { rr(g, -100, -350, 210, 220, 80); rr(g, -20, -262, 160, 120, 46); g.fillStyle = 'rgba(0,0,0,.35)'; ell(g, 112, -238, 6, 8); }
  else if (k.hair === 'fish') { g.fillStyle = k.shirt; poly(g, [-80, -230], [-180, -320], [-168, -160]); g.fillStyle = skin; ell(g, 0, -236, 124, 104); g.strokeStyle = '#b06f28'; g.lineWidth = 5; for (let j = 0; j < 3; j++) { g.beginPath(); g.arc(-84 + j * 30, -180 - j * 6, 24, -1.2, 1.2); g.stroke(); } }
  else if (X?.face) X.face(g, k, skin);
  else ell(g, 0, -240, 102, 116);
  if (k.lump) { g.fillStyle = skin; ell(g, 104, -190, 44, 48); }
  // 눈
  const blink = (t * 0.37 + i * 0.31) % 1 < 0.03, ex = k.hair === 'dino' ? 18 : 0, ec = k.hair === 'robot' ? '#6ff0ff' : ink;
  for (const d of [-1, 1]) {
    g.fillStyle = '#fff'; if (k.hair !== 'robot' && !blink) ell(g, ex + d * 38, -258, 20, 22 + talk * 5); g.fillStyle = ec;
    if (blink) g.fillRect(ex + d * 38 - 18, -258, 36, 6); else ell(g, ex + d * 38 + Math.sin(t * 0.9 + i) * 5, -256, 10, 12);
    if (k.hair !== 'robot') { g.save(); g.translate(ex + d * 38, -296 - talk * 9); g.rotate(d * (0.12 - talk * 0.3)); g.fillRect(-22, -4, 44, 9); g.restore(); }
  }
  if (k.glass) { g.strokeStyle = ink; g.lineWidth = 6; for (const d of [-1, 1]) { g.beginPath(); g.arc(d * 38, -257, 31, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(-8, -257); g.lineTo(8, -257); g.stroke(); }
  // 입: 말하는 크기에 맞춰 벌어진다
  const mx = k.hair === 'dino' ? 46 : 0, my = k.hair === 'dino' ? -188 : -186;
  if (k.hair === 'robot') { g.fillStyle = '#6ff0ff'; for (let j = -4; j <= 4; j++) { const q = 4 + talk * 34 * Math.abs(Math.sin(t * 17 + j * 1.3)); g.fillRect(j * 13 - 4, -204 - q / 2, 8, q); } }
  else { g.fillStyle = '#5a1a24'; if (talk > 0.06) { ell(g, mx, my, 25 + talk * 10, 5 + talk * 32); g.save(); g.beginPath(); g.ellipse(mx, my, 25 + talk * 10, 5 + talk * 32, 0, 0, 7); g.clip(); g.fillStyle = '#ef7183'; ell(g, mx, my + 24, 24, 18); g.fillStyle = '#fff'; g.fillRect(mx - 30, my - 42, 60, 16); g.restore(); } else rr(g, mx - 24, my - 3, 48, 7, 3); }
  if (k.must) { g.fillStyle = '#3a2a26'; ell(g, -20, -206, 26, 9, -0.2); ell(g, 20, -206, 26, 9, 0.2); }
  // 머리
  g.fillStyle = '#2b2024';
  if (k.hair === 'messy') { for (let j = 0; j < 9; j++) poly(g, [-105 + j * 24, -285 - 40 * Math.sin((j + 0.6) / 9.5 * 3.1)], [-125 + j * 30, -335 - 52 * Math.sin((j + 0.5) / 9 * 3.1)], [-72 + j * 22, -300 - 40 * Math.sin((j + 1) / 9.5 * 3.1)]); g.beginPath(); g.ellipse(0, -290, 103, 72, 0, Math.PI, 0); g.fill(); }
  if (k.hair === 'bowl') { g.beginPath(); g.ellipse(0, -276, 112, 96, 0, Math.PI, 0); g.fill(); g.fillRect(-112, -280, 224, 0); for (let j = 0; j < 7; j++) rr(g, -112 + j * 32, -286, 30, 22, 6); }
  if (k.hair === 'slick') { g.beginPath(); g.moveTo(-104, -250); g.quadraticCurveTo(-120, -370, 10, -368); g.quadraticCurveTo(120, -362, 104, -250); g.quadraticCurveTo(80, -320, -30, -322); g.quadraticCurveTo(-90, -310, -104, -250); g.fill(); }
  if (k.hair === 'long') { g.fillStyle = '#17131c'; g.beginPath(); g.moveTo(-106, -190); g.quadraticCurveTo(-120, -370, 0, -366); g.quadraticCurveTo(120, -370, 106, -190); g.quadraticCurveTo(90, -310, -20, -330); g.quadraticCurveTo(-80, -290, -106, -190); g.fill(); }
  if (k.hair === 'bun') { g.fillStyle = '#cfcad2'; ell(g, 0, -372, 42, 36); g.beginPath(); g.ellipse(0, -282, 108, 84, 0, Math.PI, 0); g.fill(); }
  if (k.hair === 'wig') { g.fillStyle = '#ece7dc'; g.beginPath(); g.ellipse(0, -290, 112, 80, 0, Math.PI, 0); g.fill(); for (const d of [-1, 1]) for (let j = 0; j < 5; j++) { g.fillStyle = j % 2 ? '#ddd6c6' : '#ece7dc'; ell(g, d * 108, -280 + j * 36, 26, 21); } }
  if (k.hair === 'cap') { g.fillStyle = '#26375e'; g.beginPath(); g.ellipse(0, -310, 118, 66, 0, Math.PI, 0); g.fill(); g.fillStyle = '#e3b740'; g.fillRect(-106, -322, 212, 14); g.fillStyle = '#121a2c'; ell(g, 0, -304, 100, 13); g.fillStyle = '#e3b740'; ell(g, 0, -346, 13, 13); }
  if (k.hair === 'fedora') { g.fillStyle = '#2c2c3a'; ell(g, 0, -312, 158, 21); rr(g, -86, -402, 172, 92, 34); g.fillStyle = '#b3263a'; g.fillRect(-86, -338, 172, 20); }
  if (k.hair === 'helmet') { g.fillStyle = '#e8542f'; g.beginPath(); g.ellipse(0, -276, 122, 112, 0, Math.PI, 0); g.fill(); g.fillStyle = '#fff'; g.fillRect(-14, -386, 28, 104); g.fillStyle = '#b53a1c'; rr(g, -124, -288, 248, 16, 8); }
  X?.top?.(g, k);
  FEEL[mood]?.(g, t);
  g.restore();
}

// 배역 고르기에 쓰는 얼굴 그림
export function portrait(c) { const k = document.createElement('canvas'); k.width = k.height = 96; const g = k.getContext('2d'), { x, y, s, ...look } = c.look; g.fillStyle = '#2a4442'; g.fillRect(0, 0, 96, 96); g.scale(0.27, 0.27); g.translate(178, -178); person(g, { ...c, look: { ...look, x: 0 } }, 1, 0, 0); return k.toDataURL('image/png'); }
export function drawScene(g, sc, t, mouth) {
  let a = sc.shots[0], prev = a;
  for (const s of sc.shots) if (s[0] <= t) { prev = a; a = s; }
  const zoom = a[2] * (1 + (t - a[0]) * 0.008), cx = Math.min(W - W / 2 / zoom, Math.max(W / 2 / zoom, a[1])), cy = zoom > 1.3 ? 390 : 360 + (zoom - 1) * 60;
  const cyy = Math.min(H - H / 2 / zoom, Math.max(H / 2 / zoom, cy));
  g.save(); g.translate(W / 2, H / 2); g.scale(zoom, zoom); g.translate(-cx, -cyy);
  BG[sc.bg](g, t, sc);
  sc.chars.filter(c => c.look).forEach((c, i) => person(g, c, t, mouth(c.id), i, sc.moods?.find(x => x[2] === c.id && t >= x[0] && t < x[1])?.[3]));
  BG[sc.bg + 'F']?.(g, t, sc);
  g.restore();
}

export async function sceneMusic(sc) {
  const o = new OfflineAudioContext(2, Math.ceil(sc.dur * 32000), 32000), out = o.createGain(); out.gain.value = sc.tale || sc.life ? 1.05 : 0.5; out.connect(o.destination);
  const note = (t, f, d, v, type = 'triangle', pan = 0) => { if (t >= sc.dur) return; const a = o.createOscillator(), g = o.createGain(), p = o.createStereoPanner(); a.type = type; a.frequency.value = f; p.pan.value = pan; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + d); a.connect(g).connect(p).connect(out); a.start(t); a.stop(t + d); };
  const nb = noiseBuf(o, 0.5, 4), hit = (t, f, v) => { if (t >= sc.dur) return; const s = o.createBufferSource(), q = o.createBiquadFilter(), g = o.createGain(); s.buffer = nb; q.type = 'bandpass'; q.frequency.value = f; g.gain.value = v; s.connect(q).connect(g).connect(out); s.start(t); };
  const m = n => 440 * 2 ** ((n - 69) / 12);
  if (sc.music === 'sneak') { const b = [40, 43, 45, 46, 45, 43, 40, 38]; for (let i = 0, t = 0; t < sc.dur; i++, t += 0.42) { note(t, m(b[i % 8]), 0.34, 0.34); if (i % 2) hit(t, 5000, 0.13); if (i % 8 === 6) note(t, m(64), 0.25, 0.08, 'square', 0.4); } }
  if (sc.music === 'tense') for (let i = 0, t = 0; t < sc.dur; i++, t += 0.25) { note(t, m([33, 33, 45, 33, 36, 33, 44, 33][i % 8]), 0.22, 0.17, 'sawtooth'); if (i % 16 === 0) { note(t, m(69), 1.6, 0.06, 'sine', -0.5); note(t, m(72), 1.6, 0.06, 'sine', 0.5); } }
  if (sc.music === 'drama') { const ch = [[45, 57, 60, 64], [41, 57, 60, 65], [43, 55, 59, 62], [40, 56, 59, 64]]; for (let i = 0, t = 0; t < sc.dur; i++, t += 2.4) ch[i % 4].forEach((n, j) => { note(t, m(n), 2.4, 0.13, 'triangle', j / 2 - 0.7); note(t + 0.6 * j, m(n + 12), 0.8, 0.05, 'sine', 0.5); }); }
  // 옛날이야기: 장구처럼 두드리는 장단 위에 다섯 음 가락
  const beat = { folk: 0.3, march: 0.22, spook: 0.42 }[sc.music];
  if (beat) { const sc5 = sc.music === 'spook' ? [50, 53, 55, 57, 60] : [57, 60, 62, 64, 67], tune = [2, 3, 4, 3, 2, 0, 1, 2, 4, 4, 3, 2, 1, 2, 0, 0, 3, 4, 2, 3, 1, 0, 2, 1]; for (let i = 0, t = 0; t < sc.dur; i++, t += beat) { const k = i % 12; if (k === 0 || k === 7) { note(t, m(33), 0.4, 0.5, 'sine'); hit(t, 180, 0.7); } if ([3, 5, 8, 10, 11].includes(k)) hit(t, 1700, 0.3); if (i % 2 === 0) { const n = sc5[tune[(i / 2) % 24]]; note(t, m(n), beat * 2.6, 0.17, 'triangle', -0.3); if (i % 4 === 0) note(t + 0.02, m(n - 12), beat * 3, 0.09, 'sine', 0.4); } } }
  // 공감 장면: 통통 튀는 팝, 초조한 시계, 능청스러운 걸음
  else if (sc.life) { const pop = sc.music === 'pop', tick = sc.music === 'tick', st = pop ? 0.24 : tick ? 0.5 : 0.36, root = pop ? [48, 53, 55, 48] : tick ? [45, 45, 41, 40] : [43, 48, 41, 46];
    for (let i = 0, t = 0; t < sc.dur; i++, t += st) { const r = root[Math.floor(i / 8) % 4]; if (pop) { if (i % 4 === 0) note(t, m(r - 12), 0.3, 0.42, 'sine'); if (i % 4 === 2) hit(t, 1500, 0.35); [0, 4, 7].forEach((n, j) => i % 8 in { 0: 1, 3: 1, 6: 1 } && note(t, m(r + 12 + n), 0.3, 0.09, 'triangle', j / 2 - 0.5)); if (i % 2) note(t, m(r + 24 + [0, 4, 7, 9][(i >> 1) % 4]), 0.2, 0.07, 'sine', 0.4); }
      else if (tick) { hit(t, i % 2 ? 2600 : 3400, 0.5); if (i % 4 === 0) note(t, m(r), 1.6, 0.26, 'triangle'); if (i % 8 === 5) note(t, m(r + 27), 0.5, 0.1, 'sine', 0.4); }
      else { note(t, m(r + [0, 7, 3, 7, 0, 6, 7, 3][i % 8] - (i % 2 ? 0 : 12)), 0.24, 0.3); if (i % 2) hit(t, 4200, 0.18); if (i % 8 > 5) note(t, m(r + 24 + i % 3), 0.16, 0.08, 'square', 0.4); } } }
  else for (const [t] of sc.shots.slice(1)) hit(t, 300, 0.35);
  if (sc.id === 'b-space') { note(7.6, 988, 0.5, 0.25, 'sine'); note(7.9, 784, 0.7, 0.25, 'sine'); }
  if (sc.id === 'b-court') for (const t of [0.15, 0.35, 26.1, 26.35, 26.6]) hit(t, 700, 2);
  return o.startRendering();
}
