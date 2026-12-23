// 시작 전 점검: 브라우저, 마이크, 연결 서버, 친구와 직접 연결될 가능성을 차례로 본다
import { h, sleep } from './util.js';
import * as A from './audio.js';
import { peerOpts } from './net.js';
export function micVerdict(x) {
  const n = 1200, r = []; let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i + n <= x.length; i += n) { let s = 0; for (let j = i; j < i + n; j++) s += x[j] * x[j]; r.push(Math.sqrt(s / n)); } r.sort((a, b) => a - b);
  const quiet = r[Math.floor(r.length * 0.1)] || 0, loud = r[Math.floor(r.length * 0.9)] || 0;
  if (peak < 0.004) return ['bad', '소리가 전혀 안 들어와요. 마이크 음소거 버튼이나 다른 마이크 선택을 확인해 주세요.'];
  if (loud < 0.012) return ['warn', '목소리가 아주 작게 들려요. 마이크를 가까이 대거나 입력 볼륨을 올려 주세요.'];
  if (peak > 0.985) return ['warn', '소리가 너무 커서 찢어져요. 마이크에서 조금 떨어지거나 입력 볼륨을 낮춰 주세요.'];
  if (quiet > 0.02 && loud < quiet * 4) return ['warn', '주변 소리가 커요. 조용한 곳으로 가거나 이어폰 마이크를 써 보세요.'];
  return ['ok', '잘 들려요.'];
}
// 후보 주소를 모아 공유기 종류를 짐작한다. 서로 다른 서버에 다른 번호로 보이면 직접 연결이 까다롭다
export function netVerdict(c) {
  const relay = c.some(x => x.type === 'relay'), pub = c.filter(x => x.type === 'srflx' && !x.address?.includes(':')), by = {};
  for (const x of pub) (by[x.relatedPort || 'x'] ||= new Set()).add(x.address + ':' + x.port);
  const hard = Object.values(by).some(s => s.size > 1);
  if (pub.length && !hard) return ['ok', '친구와 바로 연결될 가능성이 높아요.'];
  if (relay) return ['ok', '직접 연결이 어려운 인터넷이지만, 중계 서버를 거쳐 연결할 수 있어요.'];
  if (pub.length) return ['warn', '친구 쪽 인터넷에 따라 연결이 안 될 수 있어요. 안 되면 휴대폰 핫스팟으로 바꿔 보세요.'];
  return ['bad', '이 인터넷은 친구와의 연결을 막고 있는 것 같아요. 회사나 학교 와이파이라면 휴대폰 핫스팟을 써 보세요.'];
}
async function gather() {
  const base = peerOpts().config?.iceServers || window.peerjs.util.defaultConfig.iceServers, pc = new RTCPeerConnection({ iceServers: [...base, ...(base.length ? [{ urls: 'stun:stun1.l.google.com:19302' }] : [])] }), c = [];
  try { pc.createDataChannel('x'); const end = new Promise(r => { pc.onicecandidate = e => e.candidate ? e.candidate.candidate && c.push(e.candidate) : r(); }); await pc.setLocalDescription(await pc.createOffer()); await Promise.race([end, sleep(9000)]); return c; } finally { pc.close(); }
}
const broker = () => new Promise(r => { const p = new Peer(undefined, peerOpts()), end = v => { clearTimeout(t); p.destroy(); r(v); }, t = setTimeout(() => end(false), 10000); p.on('open', () => end(true)); p.on('error', () => end(false)); });
export function checkPage(app, home, mic) {
  let dead = false, last = null, src = null;
  const row = n => { const s = h('span', {}, '대기'), d = h('small', {}, ''), li = h('li', {}, h('b', {}, n), s, d); return { li, set(k, t) { li.className = k; s.textContent = { ok: '좋아요', warn: '확인 필요', bad: '문제 있음', run: '확인 중' }[k]; d.textContent = t; } }; };
  const R = { br: row('브라우저'), mic: row('마이크'), sv: row('연결 서버'), net: row('친구와 연결') }, sum = h('p.big', { role: 'status' }), bar = h('i');
  const hear = h('button', { type: 'button', hidden: true, onclick: () => { src?.stop(); const b = A.ctx.createBuffer(1, last.length, A.ctx.sampleRate); b.copyToChannel(last, 0); src = A.ctx.createBufferSource(); src.buffer = b; src.connect(A.master); src.start(); } }, '내 목소리 들어보기');
  const go = h('button.primary', { type: 'button', onclick: async () => {
    go.disabled = true; hear.hidden = true; sum.textContent = ''; const all = [], put = (r, v) => { all.push(v[0]); r.set(...v); };
    const miss = [!window.RTCPeerConnection && '친구와 연결', !window.AudioWorkletNode && '녹음'].filter(Boolean);
    put(R.br, miss.length ? ['bad', `이 브라우저에서는 ${miss.join(', ')} 기능을 쓸 수 없어요. 최신 크롬이나 엣지를 써 주세요.`] : window.VideoEncoder ? ['ok', '모든 기능을 쓸 수 있어요.'] : ['warn', '게임은 할 수 있지만 영상 저장과 클립 만들기는 안 돼요. 크롬이나 엣지를 권해요.']);
    if (!miss.length) {
      R.mic.set('run', '3초 동안 “무음극장에 오신 걸 환영합니다”라고 말해 보세요.');
      if (await mic()) { const rec = new A.Recorder(A.ctx.currentTime + 0.05, 3); let on = true; const tick = () => { if (!on) return; bar.style.transform = `scaleX(${Math.min(1, A.micLevel() * 7)})`; requestAnimationFrame(tick); }; tick(); await sleep(3300); on = false; bar.style.transform = 'scaleX(0)'; last = rec.stop(); if (dead) return; put(R.mic, micVerdict(last)); hear.hidden = false; }
      else put(R.mic, ['bad', '마이크를 쓸 수 없어요. 주소창 왼쪽 아이콘에서 허용한 뒤 다시 해 주세요.']);
      R.sv.set('run', '방을 만들어 주는 서버에 닿는지 보고 있어요.'); R.net.set('run', '인터넷 종류를 살펴보고 있어요. 10초쯤 걸려요.');
      await Promise.all([broker().then(ok => !dead && put(R.sv, ok ? ['ok', '방을 만들고 들어갈 수 있어요.'] : ['bad', '연결 서버에 닿지 않아요. 인터넷을 확인하고 잠시 뒤 다시 해 주세요.'])), gather().then(c => !dead && put(R.net, netVerdict(c)), () => put(R.net, ['bad', '연결을 확인하지 못했어요.']))]);
    }
    if (dead) return; sum.textContent = all.includes('bad') ? '아직 고칠 게 있어요. 빨간 칸을 먼저 봐 주세요.' : all.includes('warn') ? '할 수는 있어요. 노란 칸을 한번 봐 주세요.' : '준비 끝! 친구를 불러도 돼요.'; go.disabled = false; go.textContent = '다시 점검';
  } }, '점검 시작');
  app.replaceChildren(h('div.wrap', {}, h('header.bar', {}, h('h1', {}, '시작 전 점검'), h('button.ghost', { type: 'button', onclick: () => { dead = true; try { src?.stop(); } catch {} home(); } }, '처음으로')), h('p.hint', {}, '친구들도 각자 한 번씩 눌러 보면 어디서 막히는지 금방 알 수 있어요. 녹음은 어디에도 보내지 않아요.'), h('div.row', { style: 'margin:14px 0' }, go, hear, h('div.meter', {}, bar)), h('ul.checks', {}, Object.values(R).map(r => r.li)), sum));
}
