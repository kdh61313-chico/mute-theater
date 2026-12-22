// 먼저 녹음을 끝낸 사람을 위한 대기실 미니게임
import { h, shuffle } from './util.js';
export const GAMES = { react: ['번쩍 반응', v => v + 'ms'], seven: ['7초 멈춰', v => v.toFixed(2) + '초 차이'], pop: ['팝콘 받기', v => v + '개'], nums: ['1부터 16', v => v.toFixed(2) + '초'] };
export function arcade(report, scores) {
  const box = h('div.arcade'), area = h('div.arcade-area'), rec = h('p.hint'); let stop = () => {}, cur = 'react';
  const tabs = h('div.tabs', {}, Object.entries(GAMES).map(([k, [n]]) => h('button.tab', { type: 'button', 'data-g': k, onclick: () => open(k) }, n)));
  const showRec = () => { const r = scores()[cur]; rec.textContent = r ? `이 방 최고 기록: ${r.name}, ${GAMES[cur][1](r.v)}` : '아직 기록이 없어요. 첫 기록을 세워 보세요.'; };
  const open = k => { stop(); cur = k; area.replaceChildren(); for (const t of tabs.children) t.setAttribute('aria-pressed', t.dataset.g === k); stop = G[k](area, v => { report(k, v); }) || (() => {}); showRec(); };
  box.append(tabs, area, rec); open('react');
  box.refresh = showRec; box.stop = () => stop(); return box;
}
const G = {
  react(a, done) {
    let st = 0, t, t0; const b = h('button.pad', { type: 'button', onpointerdown: () => {
      if (st === 0) { st = 1; b.className = 'pad wait'; b.textContent = '노란색이 되면 누르세요'; t = setTimeout(() => { st = 2; b.className = 'pad go'; b.textContent = '지금!'; t0 = performance.now(); }, 1200 + Math.random() * 2800); }
      else if (st === 1) { clearTimeout(t); st = 0; b.className = 'pad'; b.textContent = '너무 빨랐어요. 눌러서 다시'; }
      else { const v = Math.round(performance.now() - t0); st = 0; b.className = 'pad'; b.textContent = v + 'ms. 눌러서 다시'; done(v); } } }, '눌러서 시작');
    a.append(b); return () => clearTimeout(t);
  },
  seven(a, done) {
    let t0 = 0, i; const b = h('button.pad', { type: 'button', onpointerdown: () => {
      if (!t0) { t0 = performance.now(); i = setInterval(() => { const s = (performance.now() - t0) / 1000; b.textContent = s < 2.5 ? s.toFixed(1) : '속으로 세세요. 7초에 누르기'; }, 60); }
      else { clearInterval(i); const s = (performance.now() - t0) / 1000; t0 = 0; b.textContent = s.toFixed(2) + '초. 눌러서 다시'; done(Math.round(Math.abs(s - 7) * 100) / 100); } } }, '정확히 7초에 멈추기');
    a.append(b); return () => clearInterval(i);
  },
  nums(a, done) {
    let n, t0; const grid = h('div.nums'); a.append(grid);
    const start = () => { n = 1; t0 = 0; grid.replaceChildren(...shuffle(Array.from({ length: 16 }, (_, i) => i + 1)).map(v => h('button', { type: 'button', onpointerdown: e => { if (v !== n) return; if (v === 1) t0 = performance.now(); e.currentTarget.classList.add('hit'); if (++n > 16) { const s = Math.round((performance.now() - t0) / 10) / 100; done(s); grid.replaceChildren(h('button.pad', { type: 'button', onclick: start }, s.toFixed(2) + '초. 다시')); } } }, v))); };
    start();
  },
  pop(a, done) {
    const c = h('canvas.pop', { width: 480, height: 260 }), g = c.getContext('2d'); a.append(c); let x = 240, p = [], n = 0, life = 3, raf, t = 0, on = false, last = 0;
    c.onpointermove = e => { const r = c.getBoundingClientRect(); x = (e.clientX - r.left) / r.width * 480; }; c.style.touchAction = 'none';
    c.onpointerdown = e => { c.onpointermove(e); if (!on) { on = true; n = 0; life = 3; p = []; t = 0; last = performance.now(); loop(); } };
    const txt = s => { g.fillStyle = '#eef5ee'; g.font = '700 20px sans-serif'; g.textAlign = 'center'; g.fillText(s, 240, 120); };
    const paint = () => { g.fillStyle = '#0c1a1c'; g.fillRect(0, 0, 480, 260); g.fillStyle = '#ff5a5a'; g.beginPath(); g.moveTo(x - 34, 212); g.lineTo(x + 34, 212); g.lineTo(x + 24, 256); g.lineTo(x - 24, 256); g.fill(); g.fillStyle = '#fff'; g.fillRect(x - 13, 212, 8, 44); g.fillRect(x + 5, 212, 8, 44); g.fillStyle = '#ffe9a0'; for (const q of p) for (const [dx, dy] of [[-5, 0], [5, 0], [0, -6]]) { g.beginPath(); g.arc(q.x + dx, q.y + dy, 7, 0, 7); g.fill(); } g.fillStyle = '#eef5ee'; g.font = '700 16px sans-serif'; g.textAlign = 'left'; g.fillText(`${n}개   기회 ${life}`, 10, 22); };
    const loop = () => { const now = performance.now(), d = Math.min(0.05, (now - last) / 1000); last = now; t += d; if (Math.random() < d * (1.1 + t * 0.06)) p.push({ x: 20 + Math.random() * 440, y: -10, v: 90 + t * 5 + Math.random() * 60 });
      p = p.filter(q => { q.y += q.v * d; if (q.y > 208 && q.y < 240 && Math.abs(q.x - x) < 38) { n++; return false; } if (q.y > 270) { life--; return false; } return true; }); paint();
      if (life <= 0) { on = false; txt(`${n}개! 눌러서 다시`); if (n) done(n); } else raf = requestAnimationFrame(loop); };
    paint(); txt('눌러서 시작'); return () => cancelAnimationFrame(raf);
  },
};
