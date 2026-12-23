import { h, $, toast, sleep, download, shuffle } from './util.js';
import * as A from './audio.js';
import { Stage, drawStrip, mouthOf, clipAudio, bgmOf } from './stage.js';
import { SCENES, drawScene, portrait, W, H } from './scenes.js';
import { listClips, deleteClip, saveClip, packClip, unpackClip, stockList, stockFiles } from './store.js';
import { Room, MODES, TWISTS, tasksOf, pending } from './room.js';
import { SFX, playSfx, mixSfx } from './sfx.js';
import { memeMaker } from './meme.js';
import { posterMaker } from './poster.js';
import { writeScreen } from './write.js';
import { relayScreen } from './relay.js';
import { worksPage, keepWork } from './works.js';
import { GENRES } from './genre.js';
import { NA, hotOf, BADGES, stats, record, titlesOf, plainClip } from './fun.js';
import { CUES, HOLD, planCues } from './cues.js';
import { scriptDialog } from './script.js';
import { daily, today, streak } from './daily.js';
import { checkPage } from './check.js';
import { builtinOf } from './toon.js';
import { arcade } from './games.js';

const app = $('#app'), EMOJI = ['😂', '👏', '🔥', '😱', '😭', '💀'];
let room = null, view = null, side = null, mine = [], films = [];
const headset = () => localStorage.headset !== '0';
const thumbs = {};
function thumb(c) {
  if (!c.builtin) return c.thumb;
  const id = c.id + c.rev;
  if (!thumbs[id]) { const s = builtinOf(c), k = h('canvas', { width: 480, height: 270 }), g = k.getContext('2d'); g.scale(480 / W, 270 / H); drawScene(g, { ...s, shots: [[0, 640, 1]] }, 9, id => id === s.chars[1].id ? 0.6 : 0); thumbs[id] = k.toDataURL('image/jpeg', 0.8); }
  return thumbs[id];
}
const heads = {}, headOf = c => c.face || (c.look?.hair && (heads[c.name + c.look.hair + c.look.shirt] ||= portrait(c)));
const face = c => h('span.face', { style: `--c:${c.color}` }, headOf(c) ? h('img', { src: headOf(c), alt: '' }) : c.name.slice(0, 1));
const pic = c => thumb(c) ? h('img', { src: thumb(c), alt: '' }) : h('div.noimg');
const P = id => room.S.players.find(p => p.id === id);
async function mic(quiet) {
  try { if (!A.hasMic()) await A.openMic({ deviceId: localStorage.mic || undefined, headset: headset() }); return true; }
  catch (e) {
    if (e.name === 'OverconstrainedError') { localStorage.removeItem('mic'); return mic(quiet); }
    if (!quiet) toast(e.name === 'NotAllowedError' ? '마이크가 막혀 있어요. 주소창 왼쪽 아이콘에서 마이크를 허용해 주세요.' : e.name === 'NotFoundError' ? '마이크를 찾지 못했어요. 연결을 확인해 주세요.' : e.message, true); return false;
  }
}

// ───────── 첫 화면 ─────────
let homeStop = null;
function home() {
  room = view = side = null; homeStop?.();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, cv = h('video.screen', { src: 'clips/m-robothand.mp4#t=4', poster: 'clips/m-robothand.jpg', muted: true, loop: true, autoplay: !still, playsInline: true, ariaHidden: 'true' }); cv.muted = true; let on = true, raf;
  const loop = () => { if (!on) return; const l = A.hasMic() ? Math.min(1, A.micLevel() * 7) : 0; bar.style.transform = `scaleX(${l})`; raf = requestAnimationFrame(loop); };
  const name = h('input', { value: localStorage.name || '', maxLength: 12, placeholder: '친구들에게 보일 이름', oninput: () => { localStorage.name = name.value.trim(); } });
  const code = h('input', { value: location.hash.slice(1, 7).toUpperCase(), maxLength: 5, placeholder: '방 코드', ariaLabel: '방 코드', autocomplete: 'off', onkeydown: e => { if (e.key === 'Enter') joinB.click(); } });
  const bar = h('i'), devs = h('select', { hidden: true, ariaLabel: '마이크 선택', onchange: async () => { localStorage.mic = devs.value; try { await A.openMic({ deviceId: devs.value, headset: headset() }); } catch (e) { toast(e.message, true); } } });
  const test = h('button', { type: 'button', onclick: async () => { if (!await mic()) return; test.textContent = '말해 보세요'; const l = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput'); devs.replaceChildren(...l.map(d => h('option', { value: d.deviceId, selected: d.deviceId === localStorage.mic }, d.label || '마이크'))); devs.hidden = l.length < 2; } }, '마이크 확인');
  const enter = async (b, fn) => {
    if (!name.value.trim()) { toast('이름을 먼저 적어 주세요.', true); name.focus(); return; }
    const bs = [...app.querySelectorAll('button')], was = b.textContent; bs.forEach(x => { x.disabled = true; }); b.textContent = '연결하는 중...';
    try { await A.initAudio(); await mic(); [mine, films] = await Promise.all([listClips().catch(() => []), stockList()]); room = new Room(name.value.trim(), ui); await fn(room); homeStop?.(); history.replaceState(null, '', room.net ? '#' + room.net.code : location.pathname + location.search); if (!side) shell(); if (room.S) ui.state(room.S); }
    catch (e) { console.error(e); room?.leave(); room = null; toast(e.message, true); bs.forEach(x => { x.disabled = false; }); b.textContent = was; }
  };
  const old = Room.seat(), backB = old && h('button.full.primary', { type: 'button', onclick: () => enter(backB, r => r.reopen(old, mine)) }, `하던 방 ${old.code} 다시 열기`);
  let seated = false; try { seated = !!code.value && JSON.parse(sessionStorage.seat || 'null')?.code === code.value; } catch {}
  if (old && code.value === old.code) code.value = '';
  const makeB = h('button.full' + (code.value || old ? '' : '.primary'), { type: 'button', onclick: () => enter(makeB, r => r.host()) }, '새 방 만들기');
  const joinB = h('button' + (code.value ? '.primary' : ''), { type: 'button', onclick: () => code.value.trim().length < 5 ? toast('다섯 글자 방 코드를 적어 주세요.', true) : enter(joinB, r => r.join(code.value)) }, seated ? '다시 들어가기' : '들어가기');
  const soloB = h('button.ghost', { type: 'button', onclick: () => enter(soloB, async r => r.solo()) }, '혼자 하기');
  app.replaceChildren(h('div.home', {}, h('section', {}, h('h1.logo', {}, '무음극장'), cv, h('p.lede', {}, '소리가 사라진 장면에 각자 몰래 목소리를 넣고, 상영회에서 처음으로 합쳐 듣는 더빙 게임이에요. 갖고 있는 애니나 드라마 영상도 AI가 목소리를 지워서 바로 더빙할 수 있어요.'), h('p.hint', { style: 'margin-top:10px' }, '장면: Tears of Steel, Sintel © Blender Foundation, ', h('a', { href: 'clips/credits.html', target: '_blank' }, 'CC BY 3.0'))),
    h('section.panel', {}, h('label.field', {}, '이름', name), h('div.row', {}, test, h('div.meter', {}, bar)), devs,
      h('label.check', {}, h('input', { type: 'checkbox', checked: headset(), onchange: async e => { localStorage.headset = e.target.checked ? '1' : '0'; if (A.hasMic()) await A.openMic({ deviceId: localStorage.mic || undefined, headset: headset() }).catch(x => toast(x.message, true)); } }), '이어폰이나 헤드셋을 쓰고 있어요'), h('p.hint', {}, '스피커로 들으면 배경음이 녹음에 섞여요.'),
      h('h2', {}, '방'), backB && [backB, h('p.hint', { style: 'margin:6px 0 14px' }, '친구들이 1분쯤 기다리고 있어요. 점수와 배역은 그대로예요.')], makeB, h('div.join.row', {}, code, joinB),
      h('div.links', {}, soloB, h('button.ghost', { type: 'button', onclick: () => { homeStop?.(); library(); } }, '내 클립 만들기'), h('button.ghost', { type: 'button', onclick: () => { homeStop?.(); A.initAudio(); worksPage(app, home, pic); } }, '작품 보관함'), h('button.ghost', { type: 'button', onclick: () => { homeStop?.(); badges(); } }, '업적'), h('button.ghost', { type: 'button', onclick: () => { homeStop?.(); checkPage(app, home, mic); } }, '시작 전 점검')))));
  homeStop = () => { on = false; cancelAnimationFrame(raf); homeStop = null; }; loop();
}

// ───────── 업적 ─────────
function badges() {
  const s = stats(), got = BADGES.filter(b => b[2](s)).length;
  app.replaceChildren(h('div.wrap', {}, h('header.bar', {}, h('h1', {}, `업적 ${got} / ${BADGES.length}`), h('button.ghost', { type: 'button', onclick: home }, '처음으로')), h('p.hint', { style: 'margin-bottom:16px' }, `지금까지 ${s.plays}번 상영했고, 장면 ${s.scenes.length}개를 더빙했어요. 기록은 이 브라우저에만 남아요.`),
    h('ul.badges', {}, BADGES.map(([n, d, f]) => h('li' + (f(s) ? '.got' : ''), {}, h('b', {}, n), h('small', {}, d), h('span', {}, f(s) ? '달성' : '아직'))))));
}

// ───────── 내 클립 ─────────
async function openEditor(clip, back) { if (clip?.toon) return openMaker(clip, back); const { editor } = await import('./editor.js'); await A.initAudio(); editor(app, clip, back); scrollTo(0, 0); }
async function openMaker(clip, back) { const { maker } = await import('./maker.js'); await A.initAudio(); maker(app, clip, back); scrollTo(0, 0); }
async function library() {
  mine = await listClips().catch(() => []);
  const file = h('input', { type: 'file', accept: '.dub', hidden: true, onchange: async () => { try { const c = await unpackClip(file.files[0]); await saveClip(c); toast(`'${c.title}' 클립을 넣었어요.`); library(); } catch (e) { toast(e.message, true); } } });
  app.replaceChildren(h('div.wrap', {}, h('header.bar', {}, h('h1', {}, '내 클립'), h('div.row', {}, h('button.ghost', { type: 'button', onclick: home }, '처음으로'), h('button', { type: 'button', onclick: () => file.click() }, '.dub 파일 넣기'), h('button', { type: 'button', onclick: () => openMaker(null, library) }, '만화 만들기'), h('button.primary', { type: 'button', onclick: () => openEditor(null, library) }, '새 클립 만들기'))), file,
    mine.length ? h('div.grid', {}, mine.map(c => h('div.clipbox', {}, h('button.clip', { type: 'button', onclick: () => openEditor(c, library) }, pic(c), h('span', {}, c.title), h('small', {}, `${c.chars.length}명, ${Math.round(c.dur)}초`)),
      h('div.tools', {}, h('button', { type: 'button', onclick: () => download(packClip(c), c.title + '.dub') }, '내보내기'), h('button', { type: 'button', onclick: async () => { if (confirm(`'${c.title}' 클립을 삭제할까요?`)) { await deleteClip(c.id); library(); } } }, '삭제'))))) : h('p.hint', {}, '아직 만든 클립이 없어요. 가지고 있는 영상에서 재밌는 장면을 자르거나, 영상 없이 ‘만화 만들기’로 우리만의 장면을 만들어 보세요.')));
}

// ───────── 방 공통 ─────────
function shell() {
  const people = h('ul.people'), chat = h('div.chat', { role: 'log' }), main = h('section.stagecol'), solo = !room.net;
  const inp = h('input', { placeholder: '채팅', maxLength: 200, ariaLabel: '채팅', onkeydown: e => { if (e.key === 'Enter' && !e.isComposing && inp.value.trim()) { room.act({ a: 'chat', text: inp.value }); inp.value = ''; } } });
  const link = () => location.origin + location.pathname + location.search + '#' + room.net.code;
  const micB = h('button', { type: 'button', onclick: async () => { const me = P(room.me); if (!A.hasMic() && !await mic()) return; room.act({ a: 'mic', on: !me.mic }); } });
  side = { main, people, chat, micB };
  app.replaceChildren(h('div.room', {}, main, h('aside.side', {}, solo ? h('b', {}, '혼자 하기') : h('div.code', {}, h('div', {}, h('small.hint', {}, '방 코드'), h('br'), h('b', {}, room.net.code)), h('button', { type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(link()); toast('초대 링크를 복사했어요.'); } catch { prompt('이 주소를 친구에게 보내세요.', link()); } } }, '초대 링크')),
    people, !solo && micB, h('details', {}, h('summary', {}, '소리 크기'), [['all', '전체 소리', 1], ['bgm', '배경음', 1.5]].map(([k, n, m]) => h('label', {}, n, h('input.full', { type: 'range', min: 0, max: m, step: 0.05, value: A.vols[k], oninput: e => A.setVol(k, +e.target.value) }))), !solo && h('label', {}, '친구 목소리', h('input.full', { type: 'range', min: 0, max: 1, step: 0.05, value: 1, oninput: e => room.net.volume(+e.target.value) }))), chat, !solo && inp, h('button.ghost', { type: 'button', onclick: () => { if (confirm(room.isHost && !solo ? '방장이 나가면 방이 닫혀요. 나갈까요?' : '나갈까요?')) quit(); } }, '나가기'))));
  scrollTo(0, 0);
}
function quit() { ui.link(false); view?.stop?.(); A.setChat(false); room?.leave(); history.replaceState(null, '', location.pathname + location.search); home(); }
addEventListener('beforeunload', e => { if (room?.net && room.S?.players.length > 1) e.preventDefault(); });

let awake = null;
async function keepAwake() { try { if (room && !document.hidden && (!awake || awake.released)) awake = await navigator.wakeLock?.request('screen'); } catch {} }
addEventListener('visibilitychange', keepAwake);
function drawSide(S) {
  const pend = S.phase === 'record' ? pending(S).map(t => t.pid) : [];
  side.people.replaceChildren(...S.players.map((p, i) => h('li', { style: `--c:${p.color}` }, h('span.dot'), h('span.nm', {}, p.name + (p.id === room.me ? ' (나)' : '')), h('small', {}, [i === 0 && room.net && '방장', p.off && '연결 끊김', p.late && '다음 판부터', S.series?.played > 0 && `${S.series.pts[p.id] || 0}점`, pend.includes(p.id) && (!S.twist.mask || p.id === room.me) && '녹음 중', S.wins[p.id] && `★${S.wins[p.id]}`, !p.mic && '음소거'].filter(Boolean).join(' · ')))));
  const me = P(room.me); side.micB.textContent = me.mic ? '음성 채팅 켜짐' : '음성 채팅 꺼짐'; side.micB.setAttribute('aria-pressed', me.mic);
  const busy = S.phase === 'record' && pend.includes(room.me); A.setChat(me.mic && !busy); room.net?.muteAll(busy);
}
const ui = {
  toast,
  state(S) {
    keepAwake();
    if (room?.S !== S || (!side && homeStop && !room.me)) return;
    if (!side) shell(); drawSide(S);
    const me = P(room.me); let k = S.phase, make = SCREENS[k];
    if (me.late && k !== 'lobby') { k = 'late'; make = lateScreen; }
    else if (room.catching()) { k = 'catch' + S.round; make = loadScreen; }
    else if (k === 'record') { const t = pending(S).find(t => t.pid === room.me); if (t) { k = 'rec' + S.round + t.key; make = s => recScreen(s, t); } else { k = 'wait'; make = waitScreen; } }
    else if (k !== 'lobby') k += S.round;
    if (view?.k === k) return view.update?.(S);
    view?.stop?.(); view = { k }; side.main.replaceChildren(); Object.assign(view, make(S) || {}); if (innerWidth < 960 || scrollY > 100) scrollTo(0, 0);
  },
  go(cut, again) { if (again && view?.replay) return view.replay(cut); view?.go?.(cut); },
  react(pid, e) { const box = view?.box; if (!box) return; if (room.isHost && view.time) room.beat(...view.time()); const p = P(pid), f = h('div.fly', { style: `left:${8 + Math.random() * 80}%` }, e, h('small', {}, p?.name || '')); box.append(f); setTimeout(() => f.remove(), 2700); },
  cue(pid, i) { view?.cue?.(i, P(pid)?.name); },
  sfx(pid, id) { if (!view?.box) return; playSfx(id); ui.react(pid, SFX.find(x => x[0] === id)?.[1] || ''); },
  chat(pid, name, text) { if (!side) return; side.chat.append(pid ? h('p', { style: `--c:${P(pid)?.color || '#fff'}` }, h('b', {}, name + ' '), text) : h('p.sys', {}, text)); while (side.chat.children.length > 100) side.chat.firstChild.remove(); side.chat.scrollTop = 1e9; },
  progress(p) { view?.progress?.(p); }, take() {},
  async proposed(c, who) { await saveClip(c).catch(() => {}); mine = [...mine.filter(x => x.id !== c.id), c]; toast(`${who} 님이 '${c.title}' 클립을 보냈어요. 내 클립에 있어요.`); if (view?.k === 'lobby') view.update(room.S, true); },
  link(on) { $('#relink')?.remove(); if (on) document.body.append(h('div', { id: 'relink', role: 'status' }, '연결이 끊겨서 다시 잇고 있어요. 방장이 새로고침했다면 1분까지 기다려요.')); },
  ended(why) { ui.link(false); if (!room) return; quit(); toast(why, true); },
};

// ───────── 로비 ─────────
let tab = 'life', query = '', size = 0;
function lobbyScreen() {
  const root = h('div'); side.main.append(root); let last = '';
  const update = (S, force) => {
    const j = JSON.stringify([S, tab, size]); if (j === last && !force) return; last = j;
    const host = room.isHost, c = S.clip, kids = [];
    const all = { film: films.filter(x => !x.meme), meme: films.filter(x => x.meme && !x.anim), anim: films.filter(x => x.anim), mine, tale: SCENES.filter(x => x.tale), life: SCENES.filter(x => x.life), toon: SCENES.filter(x => !x.tale && !x.life) }[tab], fit = x => !size || (size === 3 ? x.chars.length > 2 : x.chars.length === size), list = all.filter(x => fit(x) && x.title.toLowerCase().includes(query.toLowerCase())), seen = stats().scenes;
    const votes = x => Object.entries(S.picks).filter(([, id]) => id === x.id).map(([p]) => room.name_(p)), lobbyQ = [...films, ...mine, ...SCENES].filter(x => votes(x).length).sort((a, b) => votes(b).length - votes(a).length);
    const tabs = h('div.tabs', {}, [['life', '공감'], ['tale', '옛날이야기'], ['anim', '애니'], ['meme', '밈'], ['film', '영화'], ['mine', `내 클립 ${mine.length || ''}`], ['toon', '짧은 만화']].map(([k, n]) => h('button.tab', { type: 'button', 'aria-pressed': String(tab === k), onclick: () => { tab = k; update(room.S); } }, n)), h('button.ghost', { type: 'button', style: 'margin-left:auto', onclick: () => { const l = list.filter(x => x.id !== c?.id); if (l.length) room.setClip(shuffle(l)[0]); } }, '아무거나 골라 줘'), h('button', { type: 'button', onclick: () => room.surprise(shuffle([...films, ...mine, ...SCENES.filter(x => x.tale || x.life)].filter(x => x.id !== c?.id && x.chars.length && x.lines.length))[0] || SCENES[0]) }, '전부 랜덤'));
    const dd = host && daily([...films, ...SCENES.filter(x => x.tale || x.life)]), run = streak(stats()), dayBox = dd && h('div.daily', {}, pic(dd.clip), h('div', {}, h('b', {}, '오늘의 도전'), h('p', {}, dd.clip.title), h('small', {}, dd.rules.map(k => TWISTS[k][0]).join(' + ') + (run ? `, ${run}일 연속` : '') + (stats().dayLast === today() ? ', 오늘 완료' : ''))), h('button', { type: 'button', 'aria-pressed': String(S.daily === dd.day), onclick: () => room.challenge(dd) }, S.daily === dd.day ? '골랐어요' : '도전하기'));
    const cards = (l, send) => l.length ? h('div.grid', {}, l.map(x => h('button.clip', { type: 'button', 'aria-pressed': String(host ? c?.id === x.id : S.picks[room.me] === x.id), onclick: async e => { if (host) room.setClip(x); else if (!send) room.act({ a: 'pick', id: x.id }); else { const b = e.currentTarget; b.disabled = true; await room.proposeClip(x); toast('방장에게 보냈어요.'); b.disabled = false; } } }, pic(x), !send && votes(x).length > 0 && h('em.pick', {}, `추천 ${votes(x).length}`), h('span', {}, x.title), h('small', {}, `${x.chars.length}명, ${Math.round(x.dur)}초${seen.includes(x.id) ? ', 해 봤어요' : ''}`)))) : h('p.hint', {}, query || size ? '조건에 맞는 장면이 없어요.' : '아직 내 클립이 없어요. 첫 화면의 ‘내 클립 만들기’에서 갖고 있는 영상을 넣거나 만화를 만들어 보세요. 친구가 만든 클립을 받아도 여기에 모여요.');
    const finder = h('div.finder', {}, h('input', { value: query, placeholder: '제목으로 찾기', ariaLabel: '장면 찾기', onchange: e => { query = e.target.value.trim(); update(room.S, true); } }), [[0, '인원 전체'], [1, '1명'], [2, '2명'], [3, '3명 이상']].map(([n, t]) => h('button.tab', { type: 'button', 'aria-pressed': String(size === n), onclick: () => { size = n; update(room.S); } }, t)));
    if (host) kids.push(h('h1', {}, '어떤 장면을 더빙할까요?'), h('div', { style: 'height:14px' }), dayBox, S.players.length > 1 && (rl => h('div.daily.relay' + (rl ? '.ready' : ''), {}, rl && pic(c), h('div', {}, h('b', {}, rl ? '릴레이 만화 완성' : '릴레이 만화'), h('p', {}, rl ? c.title : '다 같이 한 줄씩 이어 쓰고, 그 이야기를 바로 더빙해요'), h('small', {}, rl ? '지금 이 장면이 골라져 있어요. 녹음 시작을 누르세요' : '바로 앞 대사만 볼 수 있어요')), h('button', { type: 'button', onclick: () => room.startRelay() }, rl ? '새로 이어 쓰기' : '이어 쓰기 시작')))(!!c && S.credits?.id === c.id), tabs, finder, lobbyQ.length > 0 && h('p.hint', { style: 'margin-bottom:10px' }, '친구들 추천: ', lobbyQ.map(x => h('button', { type: 'button', style: 'margin:0 6px 6px 0', onclick: () => room.setClip(x) }, `${x.title} (${votes(x).join(', ')})`))), cards(list), ['film', 'meme', 'anim'].includes(tab) && h('p.hint', { style: 'margin-top:8px' }, tab === 'anim' ? '애니 장면에 엉뚱한 대사를 새로 붙였어요. 영상: Big Buck Bunny, Caminandes © Blender Foundation, CC BY 3.0 / Elephants Dream © Blender Foundation, Netherlands Media Art Institute, CC BY 2.5' : tab === 'meme' ? '영화 장면에 엉뚱한 대사를 새로 붙였어요. 영상: Tears of Steel, Sintel © Blender Foundation, CC BY 3.0' : 'Tears of Steel, Sintel © Blender Foundation, CC BY 3.0'), tab === 'life' && h('p.hint', { style: 'margin-top:8px' }, '명절, 시험, 회의처럼 다들 겪어 본 상황이에요. 우리 이야기로 바꾸고 싶으면 장면을 고르고 "대사 직접 쓰기"를 누르세요.'), tab === 'tale' && h('p.hint', { style: 'margin-top:8px' }, '누구나 아는 전래동화와 우화를 비틀어 새로 쓴 이야기예요. 그림과 음악도 무음극장이 직접 만들었어요.'));
    else { kids.push(h('h1', {}, c ? c.title : '방장이 장면을 고르고 있어요')); if (c) kids.push(h('div', { style: 'height:14px' }), h('div.picked', {}, pic(c), h('p', {}, `${c.chars.length}명이 나오는 ${Math.round(c.dur)}초짜리 장면이에요. 방식은 ‘${MODES[S.mode][0]}’. ${MODES[S.mode][1]}`))); }
    if (c) {
      if (host) kids.push(h('h2', {}, '방식'), h('div.modes', {}, Object.entries(MODES).map(([k, [n, d]]) => h('button', { type: 'button', 'aria-pressed': String(S.mode === k), disabled: (k === 'story' && !c.lines.length) || (k === 'versus' && S.players.length < 2), onclick: () => room.set({ mode: k, cast: k === 'versus' ? S.cast : Object.fromEntries(Object.entries(S.cast).map(([a, b]) => [a, [b[0] || b[1]]])) }) }, h('b', {}, n), h('small', {}, d)))));
      const tw = Object.entries(TWISTS).filter(([k]) => host || S.twist[k]);
      if (tw.length) kids.push(h('h2', {}, host ? '재미 규칙 (여러 개 골라도 돼요)' : '이번 판 재미 규칙'), h('div.modes.twists', {}, tw.map(([k, [n, d]]) => h('button', { type: 'button', disabled: !host, 'aria-pressed': String(!!S.twist[k]), onclick: () => room.set({ twist: { ...S.twist, [k]: !S.twist[k] } }) }, h('b', {}, n), h('small', {}, d)))));
      if (S.players.length > 1 && (host || S.series)) kids.push(h('h2', {}, S.series ? `${S.series.total}판 경기, ${S.series.played + 1}번째 판` : '경기'), S.series?.played ? h('p.hint', {}, '점수: ' + S.players.map(p => `${p.name} ${S.series.pts[p.id] || 0}점`).join(', ')) : h('p.hint', {}, '받은 표 하나에 1점, 맞대결에서 이기면 2점, 타이밍 점수 1등은 1점, 복면 배우를 맞히면 배역마다 1점이에요. 마지막 판이 끝나면 최종 우승자를 뽑아요.'),
        host && h('div.row', { style: 'margin-top:10px' }, S.series?.played ? h('button', { type: 'button', onclick: () => { if (confirm('지금까지의 점수를 지우고 경기를 그만할까요?')) room.set({ series: null }); } }, '경기 그만하기') : [[0, '한 판씩'], [3, '3판 경기'], [5, '5판 경기']].map(([n, t]) => h('button', { type: 'button', 'aria-pressed': String((S.series?.total || 0) === n), onclick: () => room.set({ series: n ? { total: n, played: 0, pts: {} } : null }) }, t))));
      if (host && c.lines.some(l => l.c !== NA)) kids.push(h('h2', {}, '대본'), h('div.row', { style: 'margin-top:0' }, h('b', {}, S.script || '원래 대본'), h('button', { type: 'button', onclick: async e => { const b = e.currentTarget; b.disabled = true; let src; try { src = [...films, ...mine, ...SCENES].find(x => x.id === c.id) || plainClip(room.clip()); if (src.stock) src = { ...src, ...await stockFiles(src.id) }; } catch (x) { return toast(x.message, true); } finally { b.disabled = false; } scriptDialog(src, c.lines.filter(l => l.c !== NA).map(l => l.t), (t, n) => room.script(t, n)); } }, '대사 직접 쓰기'), h('span.hint', {}, S.twist.improv ? '즉흥극을 켜면 대본은 쓰지 않아요.' : '')));
      else if (!host && S.script) kids.push(h('p.hint', {}, `대본: ${S.script}`));
      if (S.mode === 'versus' && host) kids.push(h('label.field', { style: 'margin-top:14px;max-width:320px' }, '맞대결할 배역', h('select', { onchange: e => room.set({ vs: e.target.value, cast: {} }) }, c.chars.map(x => h('option', { value: x.id, selected: S.vs === x.id }, x.name)))));
      kids.push(h('div.bar', { style: 'margin:22px 0 10px' }, h('h2', { style: 'margin:0' }, '배역'), host && !S.twist.mask && S.players.length > 1 && h('button', { type: 'button', onclick: () => room.deal() }, '무작위로 나누기')));
      if (S.twist.mask) kids.push(h('p.hint', {}, '복면 배우를 켜서, 시작하면 배역을 몰래 다시 나눠요. 자기 배역은 녹음 화면에서만 보여요.')); else kids.push(h('div.roles', {}, c.chars.map(x => {
        const duel = S.mode === 'versus' && S.vs === x.id, got = S.cast[x.id] || [], n = c.lines.filter(l => l.c === x.id).length, me = got.includes(room.me), full = got[0] && (!duel || got[1]);
        return h('div.role', { style: `--c:${x.color}` }, h('header', {}, face(x), h('div', {}, h('b', {}, x.name), h('small', {}, `대사 ${n}개${duel ? ', 맞대결' : ''}`))),
          host ? (duel ? [0, 1] : [0]).map(s => h('select', { ariaLabel: x.name + ' 배우', onchange: e => room.castTo(x.id, s, e.target.value) }, h('option', { value: '' }, '비어 있음 (자동 배정)'), S.players.map(p => h('option', { value: p.id, selected: got[s] === p.id }, p.name))))
            : [h('p.who', {}, got.filter(Boolean).map(i => room.name_(i)).join(' 대 ') || '비어 있음'), h('button.full', { type: 'button', disabled: full && !me, onclick: () => room.act({ a: 'claim', c: x.id }) }, me ? '내려놓기' : '내가 할래요')]);
      })));
      if (host) kids.push(h('div.startbar', {}, h('button.primary', { type: 'button', onclick: () => room.start() }, '녹음 시작'), h('label.check', {}, h('input', { type: 'checkbox', checked: S.subs || S.twist.script, disabled: !!S.twist.script, onchange: e => room.set({ subs: e.target.checked }) }), '대사 보여 주기'), h('span.hint', {}, S.subs || S.twist.script ? '' : '애드리브 모드. 말할 타이밍만 보여요.')));
    }
    if (!host) { tabs.lastChild.previousSibling.remove(); tabs.lastChild.remove(); if (tab === 'mine') tab = 'life'; tabs.children[5].remove(); kids.push(h('h2', {}, '하고 싶은 장면 추천하기'), h('p.hint', { style: 'margin-bottom:10px' }, '누르면 방장에게 추천이 보여요. 다시 누르면 취소돼요.'), tabs, finder, cards(list)); if (mine.length) kids.push(h('h2', {}, '방장에게 내 클립 보내기'), cards(mine, true)); }
    root.replaceChildren(...kids.filter(Boolean));
  };
  update(room.S); return { update };
}
const lateScreen = () => { side.main.append(h('h1', {}, '지금은 다른 친구들이 녹음하고 있어요'), h('p.hint', { style: 'margin-top:10px' }, '이번 판이 끝나면 함께할 수 있어요. 그동안 음성 채팅과 채팅은 쓸 수 있어요.')); };
function loadScreen() { const p = h('progress', { max: 1, value: 0 }); side.main.append(h('h1', {}, '필름을 나눠 주고 있어요'), h('p.hint', { style: 'margin:10px 0' }, '모두가 영상을 받으면 바로 시작해요.'), p); return { progress: v => { p.value = v; } }; }

// ───────── 녹음 ─────────
function recScreen(S, task) {
  const clip = room.clip(), ch = clip.chars.find(c => c.id === task.c), story = S.mode === 'story', cv = h('canvas.screen'), strip = h('canvas.strip'), box = h('div.theater', {}, cv), ctl = h('div.row'), tune = h('div.tune', { hidden: true }), secretFx = S.fx[task.key];
  let sfx = [], added = false;
  const sfxInfo = h('span.hint'), tap = id => { playSfx(id); if (st.playing && (rec || take)) { sfx.push({ id, t: st.t - task.from }); if (!rec) added = true; sfxInfo.textContent = `효과음 ${sfx.length}개 들어감`; } else sfxInfo.textContent = '녹음하거나 들어보는 중에 누르면 그 순간에 들어가요.'; };
  const pads = h('div.pads', {}, SFX.map(([id, n], i) => h('button', { type: 'button', title: `단축키 ${(i + 1) % 10}`, onclick: () => tap(id) }, n)), h('button.ghost', { type: 'button', onclick: async () => { if (!sfx.length) return; sfx = []; added = false; sfxInfo.textContent = '효과음을 모두 뺐어요.'; if (raw && !rec) await rebake(); } }, '효과음 빼기'), sfxInfo);
  const lines = story ? [task.line] : clip.lines.filter(l => l.c === ch.id), only = story ? lines : null, prev = story ? tasksOf(S)[+task.key.slice(1) - 1] : null;
  const own = story ? [] : [...room.takes.values()].filter(t => t.pid === room.me);   // 내가 먼저 녹음한 다른 배역은 같이 들린다
  let cues = [], plan = [], cueEl = null, cueOff = 0;
  const cue = (i, who) => { if (!rec || !st.playing) return; cues.push([Math.round(st.t * 100) / 100, i]); cueEl?.remove(); cueEl = h('div.cue', { role: 'status' }, h('small', {}, who ? `${who} 감독` : '감독'), CUES[i]); box.append(cueEl); clearTimeout(cueOff); cueOff = setTimeout(() => cueEl?.remove(), HOLD * 1000); };
  let raw = null, env = null, take = null, fx = 'none', off = 0, vol = 1, rec = null, dead = false, job = 0, sent = false;
  side.main.append(h('div.as', {}, face(ch), h('div', {}, h('h1', {}, ch.name + ' 역'), h('p.hint', {}, story ? `${+task.key.slice(1) + 1}번째 대사예요. ${clip.lines.length}개 중.` : `색이 진한 칸이 재생선에 닿을 때 말하세요. 대사 ${lines.length}개.`))), S.genre && h('p.mission.genre', {}, h('b', {}, `이번 장르: ${GENRES[S.genre][0]} `), GENRES[S.genre][1]) || '', S.situ && h('p.mission.situ', {}, h('b', {}, '상황 '), S.situ.s, h('br'), h('b', {}, `${ch.name}의 속마음 `), S.situ.goals[ch.id], h('small', {}, '속마음은 나만 보여요. 칸 길이에 맞춰 아무 말이나 지어내세요.')) || '', S.missions[room.me] && h('p.mission', {}, h('b', {}, '비밀 미션 '), S.missions[room.me]) || '', box, strip, ctl, pads, tune);
  if (S.twist.blind) box.append(h('div.blind', {}, '화면은 상영회에서 공개돼요'));
  const st = new Stage(cv); st.subs = S.subs && !story;
  const strp = () => drawStrip(strip, clip, st.t, { mine: ch.id, env, envStart: envFrom, text: S.subs, only });
  const btn = (t, f, c = '') => h('button' + c, { type: 'button', onclick: f }, t);
  const reset = () => { st.stop(); if (rec) { rec.stop(); rec = null; } cueEl?.remove(); $('.live', box)?.remove(); $('.count', box)?.remove(); };
  const idle = () => {
    ctl.replaceChildren(btn(take ? '다시 녹음' : '녹음 시작', record, take ? '' : '.rec'), ...(take ? [btn('들어보기', () => play([...own, take]), ''), btn('제출하기', send, '.primary')] : S.twist.blind ? [] : [btn('장면 먼저 보기', () => play(own))]), ...(prev && room.takes.has(prev.key) ? [btn('앞 대사 듣기', async () => { st.stop(); const s = A.ctx.createBufferSource(); s.buffer = A.i16Buffer(room.takes.get(prev.key).pcm); s.connect(A.master); s.start(); })] : []));
    if (added) { added = false; bake().then(() => { if (!dead) sfxInfo.textContent = `효과음 ${sfx.length}개 들어감`; }); }
    if (!clip.builtin) ctl.append(btn('원본 목소리 듣기', () => play([], 'orig'), '.ghost'));
    ctl.append(h('span.hint.keys', {}, take ? 'R 다시 녹음, P 듣기, Enter 제출' : 'R 녹음, P 장면 보기'));
    paintLines();
    tune.hidden = !take;
  };
  const play = (takes, audio = 'bgm') => { reset(); st.mouth = takes.length ? mouthOf(takes) : st.mouth; st.play({ from: task.from, to: task.to, takes, audio, onTick: strp, onEnd: idle }); ctl.replaceChildren(btn('멈춤', () => { reset(); idle(); })); };
  async function record(line) {
    const one = line?.s != null ? line : null, from = one ? Math.max(task.from, one.s - 1.2) : task.from, to = one ? Math.min(task.to, one.e + 0.6) : task.to; part = one;     if (sent || !await mic()) return; reset(); await A.initAudio(); tune.hidden = true; const my = ++job; env = null; sfx = one ? sfx.filter(x => x.t + task.from < one.s - 0.3 || x.t + task.from > one.e + 0.4) : []; sfxInfo.textContent = '';
    if (S.twist.cue) { cues = one ? cues.filter(x => x[0] < from || x[0] > to) : []; plan = planCues(one ? [one] : lines, from, to); }
    ctl.replaceChildren(btn('취소', () => { job++; reset(); idle(); })); await st.seek(from); envFrom = from; strp();
    const cnt = h('div.count'); box.append(cnt); for (const n of [3, 2, 1]) { cnt.textContent = n; A.beep(n === 1 ? 880 : 620); await sleep(one ? 450 : 700); if (my !== job || dead) return cnt.remove(); } cnt.remove();
    st.mouth = t => id => id === ch.id ? Math.min(1, A.micLevel() * 6) : mouthOf(own)(t)(id);
    await st.play({ from, to, takes: own, bgmGain: 0.55, onStart: t0 => { rec = new A.Recorder(t0, to - from); env = rec.env; }, onTick: t => { strp(); if (plan.length && t >= plan[0][0]) cue(plan.shift()[1]); }, onEnd: () => finish(my) });
    if (my !== job || dead) return reset(); box.append(h('div.live', {}, '녹음 중'));
    ctl.replaceChildren(btn('여기까지만 녹음', () => finish(my), '.rec'), btn('취소', () => { job++; reset(); env = null; idle(); }));
  }
  async function finish(my) {
    if (my !== job || !rec) return; job++; await sleep(120); const r = rec; reset(); if (!r || dead) return;
    const got = await A.toRate(r.buf, r.sr); if (part && raw) splice(got, part); else raw = got; let pk = 0; for (const v of got) pk = Math.max(pk, Math.abs(v)); if (pk < 0.008) toast('소리가 거의 안 들어왔어요. 마이크를 확인해 주세요.', true); await bake(); if (!dead) { st.mouth = mouthOf([take]); idle(); }
  }
  // 한 줄만 다시 녹음하면 그 대사 구간만 갈아 끼운다
  let part = null, envFrom = task.from;
  function splice(got, l) {
    const i = lines.indexOf(l), a = Math.max(l.s - 0.6, i > 0 ? (lines[i - 1].e + l.s) / 2 : 0, envFrom), b = Math.min(l.e + 0.5, i < lines.length - 1 ? (l.e + lines[i + 1].s) / 2 : clip.dur), F = 0.015 * A.RATE; raw = raw.slice();
    const i0 = Math.round((a - task.from) * A.RATE), n = Math.round((b - a) * A.RATE), o = Math.round((a - envFrom) * A.RATE);
    for (let k = 0; k < n && i0 + k < raw.length; k++) { const w = Math.min(1, k / F, (n - k) / F); raw[i0 + k] = raw[i0 + k] * (1 - w) + (got[o + k] || 0) * w; }
  }
  const retakes = h('div.retakes');
  const paintLines = () => { retakes.replaceChildren(...(take && !story && lines.length > 1 ? [h('b', {}, '한 줄만 다시 녹음'), ...lines.map((l, i) => h('button', { type: 'button', onclick: () => record(l) }, `${i + 1}. ${S.subs && l.t ? l.t : '대사'}`))] : [])); };
  let baking = 0;
  async function bake(final) { const my = ++baking, x = A.normalize(await A.applyFx(A.shift(raw, off), final && secretFx || fx)); if (my !== baking) return; if (vol !== 1) for (let i = 0; i < x.length; i++) x[i] *= vol; await mixSfx(x, sfx); if (my !== baking) return; take = { key: task.key, c: ch.id, pid: room.me, start: task.from, score: A.syncScore(A.shift(raw, off), task.from, lines), cues, pcm: A.toI16(x) }; }
  const rebake = async () => { reset(); await bake(); idle(); };
  const offv = h('b', {}, '0초');
  tune.append(retakes, secretFx ? h('p.hint', { style: 'grid-column:1/-1' }, '목소리 효과는 비밀이에요. 제출하면 자동으로 걸려요.') : h('div.fx', {}, A.FX.map(([k, n]) => h('button', { type: 'button', 'aria-pressed': String(k === fx), onclick: async e => { fx = k; for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', b === e.currentTarget); await rebake(); play([...own, take]); } }, n))),
    h('label', {}, '타이밍 맞추기 ', offv, h('input.full', { type: 'range', min: -0.4, max: 0.4, step: 0.02, value: 0, oninput: e => { off = +e.target.value; offv.textContent = off === 0 ? '0초' : `${Math.abs(off).toFixed(2)}초 ${off < 0 ? '당김' : '늦춤'}`; }, onchange: rebake })),
    h('label', {}, '목소리 크기', h('input.full', { type: 'range', min: 0.3, max: 1.15, step: 0.05, value: 1, oninput: e => { vol = +e.target.value; }, onchange: rebake })));
  const send = async () => { if (sent || !take) return; sent = true; reset(); ctl.replaceChildren(h('p.hint', {}, '보내는 중...')); if (secretFx || added) await bake(true); if (!dead) room.submit(take); };
  st.load(clip).then(() => { if (!dead) { st.seek(task.from).then(strp); tune.dataset.ready = '1'; idle(); } }).catch(e => toast(e.message, true));
  const ro = new ResizeObserver(strp); st.clip = clip; ro.observe(strip);
  const key = e => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range' || sent || tune.dataset.ready !== '1') return;
    if (/^Digit\d$/.test(e.code)) { const i = (+e.code[5] + 9) % 10; if (SFX[i]) tap(SFX[i][0]); }
    if (e.code === 'KeyR') { if (rec) finish(job); else if (!ctl.textContent.includes('취소')) record(); }
    if (e.code === 'KeyP') { if (rec || ctl.textContent.includes('취소')) return; if (st.playing) { reset(); idle(); } else play(take ? [...own, take] : own); }
    if (e.code === 'Enter' && e.target.tagName !== 'BUTTON' && take && !rec && !ctl.textContent.includes('취소')) send();
  };
  addEventListener('keydown', key);
  return { cue, stop() { dead = true; clearTimeout(cueOff); removeEventListener('keydown', key); job++; reset(); st.destroy(); ro.disconnect(); } };
}

// ───────── 대기실 ─────────
function waitScreen(S) {
  const ul = h('ul'), head = h('h1'), game = arcade((g, v) => room.act({ a: 'score', g, v }), () => room.S.hs), skip = h('button', { type: 'button', onclick: () => { if (confirm('아직 녹음 중인 배역은 소리 없이 상영돼요. 넘어갈까요?')) room.skipWait(); } }, '기다리지 않고 상영하기');
  const update = S => { const T = tasksOf(S), n = pending(S)[0]; head.textContent = S.mode === 'story' && n ? `${room.name_(n.pid)} 님 차례예요` : '다른 친구들을 기다리고 있어요';
    ul.replaceChildren(...S.players.filter(p => !p.late).map(p => { const t = T.filter(t => t.pid === p.id), d = t.filter(t => S.done[t.key]).length; return h('li', { style: `--c:${p.color}` }, h('span.dot'), p.name, h('small', {}, S.twist.mask && p.id !== room.me ? '비밀' : t.length ? d === t.length ? '완료' : `${d} / ${t.length}` : '관객')); })); game.refresh(); };
  let bag = []; const deck = h('div.row'), told = h('span.hint', { role: 'status' }), refill = () => { if (bag.length < 4) bag = [...bag, ...shuffle(CUES.map((_, i) => i))]; deck.replaceChildren(...bag.splice(0, 4).map(i => h('button', { type: 'button', onclick: () => { room.act({ a: 'cue', i }); told.textContent = `“${CUES[i]}” 보냈어요.`; for (const b of deck.children) b.disabled = true; setTimeout(refill, 3600); } }, CUES[i]))); };
  if (S.twist.cue) { refill(); side.main.append(h('div.director', {}, h('h2', {}, '지금부터 내가 감독'), h('p.hint', {}, '아직 녹음 중인 친구 화면에 지시가 떠요.'), deck, told)); }
  side.main.append(head, h('div', { style: 'height:16px' }), h('div.wait', {}, h('div', {}, ul, room.isHost && h('div.row', {}, skip)), game)); update(S);
  return { update, stop: game.stop };
}

// ───────── 상영 ─────────
function castOf(S, cut) { const T = tasksOf(S).filter(t => !cut || !t.cut || t.cut === cut); return { T, takes: T.map(t => room.takes.get(t.key)).filter(Boolean) }; }
function bill(S, cut) { if (S.twist.mask && S.phase !== 'result') return [h('p', {}, '출연: 비밀')]; const { T } = castOf(S, cut); return S.clip.chars.map(c => { const w = [...new Set(T.filter(t => t.c === c.id).map(t => room.name_(t.pid)))]; return w.length ? h('p', {}, `${c.name}  ${w.join(', ')}`) : null; }); }
function theater(S, onDone) {
  const cv = h('canvas.screen'), curtain = h('div.curtain'), pb = h('div.playbill'), box = h('div.theater', {}, cv, curtain, pb), st = new Stage(cv); st.subs = S.subs; let dead = false, ready = null, run = 0;
  const load = () => ready ||= st.load(room.clip()); let cur = null;
  // 막과 자막표 없이 한 부분만 바로 튼다
  const part = async (cut, from, to) => { const my = ++run; st.stop(); try { await load(); } catch (e) { return toast(e.message, true); } if (dead || my !== run) return; const { takes } = castOf(S, cut || null); st.mouth = mouthOf(takes); pb.classList.add('off'); curtain.classList.add('open'); await st.play({ from, to: Math.min(to, st.clip.dur), takes }); };
  const show = async cut => {
    const my = ++run; cur = cut; st.stop(); curtain.classList.remove('open'); pb.classList.remove('off'); pb.replaceChildren(h('div.big', {}, S.clip.title + (cut ? ` ${cut}컷` : '')), ...bill(S, cut));
    try { await Promise.all([load(), sleep(2600)]); } catch (e) { toast(e.message, true); return onDone?.(cut); } if (dead || my !== run) return;
    const { takes } = castOf(S, cut); st.mouth = mouthOf(takes); await st.seek(0); if (dead || my !== run) return; pb.classList.add('off'); curtain.classList.add('open'); await sleep(900); if (dead || my !== run) return;
    await st.play({ takes, onEnd: async () => { await sleep(700); if (dead || my !== run) return; curtain.classList.remove('open'); await sleep(1300); if (!dead && my === run) onDone?.(cut); } });
  };
  const reacts = h('div.reacts', {}, EMOJI.map(e => h('button', { type: 'button', onclick: () => room.act({ a: 'react', e }) }, e)), h('div.pads', {}, SFX.map(([id, n]) => h('button', { type: 'button', onclick: () => room.act({ a: 'sfx', id }) }, n))));
  return { box, reacts, show, part, pb, halt() { run++; st.stop(); }, time: () => [cur, st.playing ? st.t : 0], stop() { dead = true; st.destroy(); } };
}
function premiereScreen(S) {
  const th = theater(S, cut => { if (cut === 'A') return th.show('B'); if (room.isHost) room.premiereDone(); });
  th.pb.append(h('div.big', {}, S.clip.title), h('p', {}, '필름을 합치고 있어요')); side.main.append(th.box, th.reacts);
  return { box: th.box, go: th.show, time: th.time, stop: th.stop };
}
function voteScreen(S) {
  const T = tasksOf(S), people = S.players.filter(p => T.some(t => t.pid === p.id && S.done[t.key] === 1)), v = {}, info = h('p.hint'), sendB = h('button.primary', { type: 'button', onclick: () => { room.act({ a: 'vote', ...v }); sendB.disabled = true; sendB.textContent = '투표했어요'; } }, '투표하기');
  const ballot = (key, items) => h('div.ballot', {}, items.map(([val, color, a, b, dis]) => h('button', { type: 'button', style: `--c:${color}`, disabled: dis, 'aria-pressed': 'false', onclick: e => { v[key] = val; for (const x of e.currentTarget.parentNode.children) x.setAttribute('aria-pressed', x === e.currentTarget); } }, h('b', {}, a), h('small', {}, b))));
  const part = p => T.filter(t => t.pid === p.id).map(t => S.clip.chars.findIndex(c => c.id === t.c)), mask = S.twist.mask, nm = p => mask ? part(p).map(i => S.clip.chars[i].name).join(', ') : p.name, hue = p => mask ? S.clip.chars[part(p)[0]].color : p.color;
  if (mask) people.sort((a, b) => part(a)[0] - part(b)[0]);
  const roles = p => mask && p.id !== room.me ? '' : p.id === room.me ? '나에게는 투표할 수 없어요' : [...new Set(T.filter(t => t.pid === p.id).map(t => S.clip.chars.find(c => c.id === t.c).name))].join(', ');
  const th = theater(S), kids = [];
  if (S.mode === 'versus') kids.push(h('h2', {}, `${S.clip.chars.find(c => c.id === S.vs).name} 역은 누가 더 잘했나요?`), ballot('ab', S.cast[S.vs].slice(0, 2).map((p, i) => ['AB'[i], P(p)?.color || '#fff', 'AB'[i] + '컷', room.name_(p)])));
  if (S.twist.mask) { v.who = {}; for (const c of S.clip.chars.filter(c => S.cast[c.id]?.[0] !== room.me)) kids.push(h('h2.whois', {}, face(c), `${c.name} 역은 누구였을까요?`), h('div.ballot.who', {}, S.players.filter(p => p.id !== room.me && !p.late).map(p => h('button', { type: 'button', style: `--c:${p.color}`, 'aria-pressed': 'false', onclick: e => { v.who[c.id] = p.id; for (const x of e.currentTarget.parentNode.children) x.setAttribute('aria-pressed', x === e.currentTarget); } }, h('b', {}, p.name))))); }
  kids.push(h('h2', {}, '최고의 목소리는?'), ballot('best', people.map(p => [p.id, hue(p), nm(p), roles(p), p.id === room.me])), h('h2', {}, '제일 웃긴 사람은?'), ballot('fun', people.map(p => [p.id, hue(p), nm(p), roles(p), p.id === room.me])));
  const again = room.isHost && h('div.row', {}, (S.mode === 'versus' ? ['A', 'B'] : [null]).map(c => h('button', { type: 'button', onclick: () => room.again(c) }, c ? c + '컷 다시 보기' : '다시 보기')));
  const seen = h('div', { hidden: true }, th.box, th.reacts);
  side.main.append(h('h1', {}, '투표할 시간이에요'), seen, ...kids, h('div.row', {}, sendB, info, room.isHost && h('button.ghost', { type: 'button', onclick: () => room.closeVote() }, '투표 마감')), again || '');
  const update = S => { info.textContent = `${S.players.filter(p => !p.late).length}명 중 ${S.voted.length}명 투표`; }; update(S);
  return { box: th.box, update, replay: c => { seen.hidden = false; seen.scrollIntoView({ block: 'nearest' }); th.show(c); }, stop: th.stop };
}
function resultScreen(S) {
  const r = S.result, T = tasksOf(S), th = theater(S), seen = h('div', { hidden: true }, th.box, th.reacts), vs = S.mode === 'versus', cuts = vs ? ['A', 'B'] : [null];
  const score = p => { const s = T.filter(t => t.pid === p.id).map(t => room.takes.get(t.key)?.score).filter(x => x != null); return s.length ? Math.round(s.reduce((a, b) => a + b, 0) / s.length) : null; };
  const rows = S.players.filter(p => T.some(t => t.pid === p.id)).map(p => ({ p, s: score(p), v: r.best[p.id] || 0 })).sort((a, b) => b.v - a.v || (b.s ?? -1) - (a.s ?? -1));
  const head = r.win.length ? '오늘의 목소리: ' + r.win.map(i => room.name_(i)).join(', ') : S.players.filter(p => !p.late).length < 2 ? '상영을 마쳤어요' : '이번엔 표가 없었어요';
  const replay = c => { seen.hidden = false; seen.scrollIntoView({ block: 'nearest' }); th.show(c); };
  const save = cut => { const b = h('button', { type: 'button', onclick: async () => { b.disabled = true; try { const { exportMovie } = await import('./media.js'), clip = room.clip(); const blob = await exportMovie(clip, bgmOf(clip, await clipAudio(clip)), castOf(S, cut).takes, S.subs, p => { b.textContent = `영상 만드는 중 ${Math.round(p * 100)}%`; }); download(blob, `${clip.title}${cut ? ' ' + cut + '컷' : ''}.mp4`); toast('영상을 저장했어요.'); } catch (e) { console.error(e); toast(e.message, true); } b.disabled = false; b.textContent = label; } }), label = (cut ? cut + '컷 ' : '') + '영상 저장'; b.textContent = label; return b; };
  const own = room.clip(), keep = own && (!own.builtin || own.toon) && !own.stock && !mine.some(m => m.id === own.id) && h('button.ghost', { type: 'button', onclick: async e => { const b = e.currentTarget; b.disabled = true; try { const p = plainClip(S.orig ? { ...own, lines: own.lines.map((l, i) => ({ ...l, t: S.orig[i] ?? l.t })) } : own); await saveClip(p); mine.push(p); toast('내 클립에 담았어요.'); } catch { b.disabled = false; toast('저장하지 못했어요.', true); } } }, '이 클립 내 클립에 담기');
  const keepW = h('button', { type: 'button', onclick: async () => { keepW.disabled = true; try { const clip = room.clip(); for (const c of cuts) await keepWork(clip, castOf(S, c).takes, S.subs, rows.map(x => x.p.name).join(', '), c, castOf(S, c).takes.map(k => [S.clip.chars.find(x => x.id === k.c)?.name || '', room.name_(k.pid)]).filter((x, i, a) => a.findIndex(y => y.join() === x.join()) === i)); keepW.textContent = '보관했어요'; toast('작품 보관함에 담았어요. 첫 화면에서 다시 볼 수 있어요.'); } catch (e) { console.error(e); keepW.disabled = false; toast('보관하지 못했어요. 브라우저 저장 공간을 확인해 주세요.', true); } } }, '보관함에 담기');
  const se = S.series, last = se && se.played >= se.total, rank = se && S.players.map(p => ({ p, n: se.pts[p.id] || 0 })).sort((a, b) => b.n - a.n), champ = last && rank[0].n > 0 ? rank.filter(x => x.n === rank[0].n) : [];
  const beats = r.beats || [], hot = hotOf(beats), dur = S.clip.dur;
  // 이 판에서 가장 반응이 컸던 부분을 하이라이트에 모아 둔다. 반응이 없었으면 마지막 부분을 쓴다
  room.reel ||= []; if (!room.reel.some(x => x.round === S.round) && room.clip()) { const cut = hot ? hot.cut || null : cuts[0], takes = castOf(S, cut).takes, end = S.clip.sting ? Math.min(dur, S.clip.sting.t + 1) : dur, from = hot ? hot.from : Math.max(0, end - 7); if (takes.length) { room.reel.push({ round: S.round, title: S.clip.title, clip: room.clip(), takes, subs: S.subs, from, to: Math.min(dur, from + 7.5) }); if (room.reel.length > 10) room.reel.shift(); } }
  const saver = (label, name, parts) => { const b = h('button', { type: 'button', onclick: async () => { b.disabled = true; try { const { exportParts } = await import('./media.js'), ps = []; for (const x of parts()) ps.push({ ...x, bgm: bgmOf(x.clip, await clipAudio(x.clip)) }); download(await exportParts(ps, p => { b.textContent = `영상 만드는 중 ${Math.round(p * 100)}%`; }), name + '.mp4'); toast('영상을 저장했어요.'); } catch (e) { console.error(e); toast(e.message, true); } b.disabled = false; b.textContent = label; } }, label); return b; };
  const reelBox = h('div'); let reelSt = null, reelRun = 0;
  const stopReel = () => { reelRun++; reelSt?.destroy(); reelSt = null; };
  const playReel = async () => {
    stopReel(); th.halt(); const my = reelRun, cv = h('canvas.screen'), card = h('div.playbill'), box = h('div.theater.reel', {}, cv, card); reelBox.replaceChildren(box); reelBox.scrollIntoView({ block: 'nearest' });
    for (const [i, x] of room.reel.entries()) {
      const s = new Stage(cv); reelSt = s; s.subs = x.subs; card.classList.remove('off'); card.replaceChildren(h('p', {}, `하이라이트 ${i + 1} / ${room.reel.length}`), h('div.big', {}, x.title));
      try { await Promise.all([s.load(x.clip), sleep(1500)]); if (my !== reelRun) return; s.mouth = mouthOf(x.takes); await s.seek(x.from); if (my !== reelRun) return; card.classList.add('off'); await new Promise(r => s.play({ from: x.from, to: x.to, takes: x.takes, onEnd: r }).catch(r)); } catch (e) { toast(e.message, true); }
      if (my !== reelRun) return; s.destroy();
    }
    card.classList.remove('off'); card.replaceChildren(h('div.big', {}, '오늘의 하이라이트 끝'), h('p', {}, '함께해 줘서 고마워요!')); reelSt = null;
  };
  const reel = room.reel.length > 1 && h('div.heatbox', {}, h('h2', {}, `오늘의 하이라이트 ${room.reel.length}편`), h('div.row', {}, h('button' + (last ? '.primary' : ''), { type: 'button', onclick: () => room.isHost ? room.again('reel') : playReel() }, room.isHost && S.players.length > 1 ? '다 같이 하이라이트 보기' : '하이라이트 보기'), saver('하이라이트 영상 저장', '무음극장 하이라이트', () => room.reel.map((x, i) => ({ ...x, title: `${i + 1}. ${x.title}` })))), reelBox);
  const N = 30, heat = hot && h('div.heatbox', {}, h('h2', {}, '빵 터진 순간'), cuts.filter(c => beats.some(b => b[0] === (c || ''))).map(c => { const n = Array(N).fill(0); for (const b of beats) if (b[0] === (c || '')) n[Math.min(N - 1, Math.floor(Math.max(0, b[1] - 0.8) / dur * N))]++; const top = Math.max(...n); return h('div.heat', { ariaLabel: (c ? c + '컷 ' : '') + '반응 그래프' }, c && h('b', {}, c), n.map((v, i) => h('button', { type: 'button', ariaLabel: `${Math.round(i / N * dur)}초, 반응 ${v}개`, title: `${Math.round(i / N * dur)}초, 반응 ${v}개`, onclick: () => moment(c, Math.max(0, i / N * dur - 1.5), i / N * dur + 5) }, h('i', { style: `height:${8 + v / top * 92}%` })))); }), h('div.row', {}, h('button', { type: 'button', onclick: () => moment(hot.cut, hot.from, hot.from + 7.5) }, `${hot.cut ? hot.cut + '컷 ' : ''}${Math.round(hot.at)}초 다시 보기`), saver('이 순간만 영상 저장', S.clip.title + ' 빵 터진 순간', () => [{ clip: room.clip(), takes: castOf(S, hot.cut || null).takes, subs: S.subs, from: hot.from, to: Math.min(dur, hot.from + 7.5) }]), h('span.hint', {}, `상영회에서 반응 ${beats.length}개가 나왔어요. 막대를 누르면 그 부분부터 틀어요.`)));
  const moment = (c, a, b) => { stopReel(); reelBox.replaceChildren(); seen.hidden = false; seen.scrollIntoView({ block: 'nearest' }); th.part(c, a, b); };
  let mk = null, mkKind = null; const memeBox = h('div'), open = (kind, make) => { mk?.stop(); mk = null; memeBox.replaceChildren(); if (mkKind === kind) { mkKind = null; return; } mkKind = kind; mk = make(); memeBox.replaceChildren(mk.el); memeBox.scrollIntoView({ block: 'nearest' }); }, mkCut = vs ? hot?.cut || 'A' : null;
  const posterB = h('button', { type: 'button', onclick: () => open('poster', () => { const clip = room.clip(), tk = castOf(S, mkCut).takes; return posterMaker(clip, tk, clip.chars.flatMap(c => { const k = tk.find(x => x.c === c.id); return k ? [[c.name, room.name_(k.pid)]] : []; }), hot?.at); }) }, '포스터 만들기');
  const memeB = h('button', { type: 'button', onclick: () => open('meme', () => memeMaker(room.clip(), castOf(S, mkCut).takes, hot?.at)) }, '짤 만들기'), fxName = k => A.FX.find(f => f[0] === k)?.[1], secrets = rows.filter(({ p }) => S.missions[p.id] || T.some(t => t.pid === p.id && S.fx[t.key]));
  const credit = S.credits?.id === S.clip.id && h('details.credits', {}, h('summary', {}, '누가 어떤 대사를 썼을까요?'), h('ol', {}, S.clip.lines.filter(l => l.c !== NA).map((l, i) => h('li', {}, h('b', {}, S.credits.by[i] || ''), ' ', l.t))));
  const tt = titlesOf(rows.map(x => x.p.id), [...room.takes.values()]), my = rows.find(x => x.p.id === room.me);
  if (my && T.some(t => t.pid === room.me && S.done[t.key] === 1)) {
    const got = record((room.net?.code || 'solo') + room.me + S.round, s => { const add = (k, v) => { if (v && !s[k].includes(v)) s[k].push(v); }; s.plays++; if (S.credits?.id === S.clip.id) s.relay++; if (r.win.includes(room.me)) s.wins++; if (r.funny?.includes(room.me)) s.funny++; s.top = Math.max(s.top, my.s || 0); add('scenes', S.clip.id); add('genres', S.genre); add('modes', S.mode); if (T.some(t => t.pid === room.me && t.c === NA)) s.narr++; if (S.twist.script) s.script++; if (S.situ) s.improv++; else if (S.script) s.own++; if (S.daily && Math.abs(S.daily - today()) < 2 && s.dayLast < S.daily) { s.dayRun = s.dayLast === S.daily - 1 ? s.dayRun + 1 : 1; s.dayLast = S.daily; } if (S.twist.cue) s.cue++; s.heat = Math.max(s.heat, beats.length); s.twists = Math.max(s.twists, Object.values(S.twist).filter(Boolean).length); s.crowd = Math.max(s.crowd, S.players.length); if (champ.some(x => x.p.id === room.me)) s.champ++; if (S.twist.mask && r.guess?.[room.me] > 0 && r.guess[room.me] === S.clip.chars.filter(c => S.cast[c.id]?.[0] !== room.me).length) s.sleuth++; });
    got.forEach(n => toast(`업적 달성: ${n}`));
  }
  const unmask = S.twist.mask && h('div.unmask', {}, h('h2', {}, '복면 공개'), h('div.reveal', {}, S.clip.chars.map((c, i) => h('div', { style: `--c:${c.color};animation-delay:${0.5 + i * 0.7}s` }, face(c), h('span', {}, c.name), h('b', {}, room.name_(S.cast[c.id][0]))))), h('p.hint', {}, '맞힌 배역: ' + S.players.filter(p => r.guess?.[p.id] != null).map(p => `${p.name} ${r.guess[p.id]}개`).join(', ')));
  side.main.append(champ.length ? h('div.champ', {}, h('small', {}, `${se.total}판 경기 최종 우승`), h('b', {}, champ.map(x => x.p.name).join(', '))) : '', h('h1.star', {}, head), se ? h('p.hint', {}, `${se.total}판 중 ${se.played}판 끝. ` + rank.map(x => `${x.p.name} ${x.n}점`).join(', ')) : '', r.funny?.length ? h('p.big', {}, '제일 웃긴 사람: ' + r.funny.map(i => room.name_(i)).join(', ')) : '', unmask || '', credit || '', vs ? h('p', {}, r.duel === 'draw' ? `맞대결은 ${r.ab.A} 대 ${r.ab.B}, 무승부예요.` : `맞대결은 ${r.ab.A} 대 ${r.ab.B}, ${room.name_(S.cast[S.vs][r.duel === 'A' ? 0 : 1])} 님이 이겼어요.`) : '', seen,
    h('div.row', {}, cuts.map(c => h('button', { type: 'button', onclick: () => { stopReel(); reelBox.replaceChildren(); replay(c); } }, (c ? c + '컷 ' : '') + '다시 보기')), cuts.map(save), keepW, memeB, posterB, keep), memeBox, heat || '', reel || '', S.situ ? h('div.mission.situ', {}, h('b', {}, '상황 '), S.situ.s, S.clip.chars.map(c => h('div', {}, h('b', {}, `${c.name}의 속마음 `), S.situ.goals[c.id]))) : '', secrets.length ? h('ul.secrets', {}, secrets.map(({ p }) => { const f = [...new Set(T.filter(t => t.pid === p.id).map(t => fxName(S.fx[t.key])).filter(Boolean))]; return h('li', {}, h('b', {}, p.name + ' '), [S.missions[p.id] && `미션: ${S.missions[p.id]}`, f.length && `목소리: ${f.join(', ')}`].filter(Boolean).join(' / ')); })) : '',
    h('div.scroll', {}, h('table.table', {}, h('thead', {}, h('tr', {}, h('th', {}, '배우'), h('th', {}, '배역'), h('th.n', {}, '타이밍 점수'), h('th.n', {}, '목소리 표'), h('th.n', {}, '웃음 표'))), h('tbody', {}, rows.map(({ p, s, v }) => h('tr', {}, h('td', {}, p.name, tt[p.id] && h('small.title', { title: tt[p.id][1] }, `${tt[p.id][0]} · ${tt[p.id][1]}`)), h('td', {}, [...new Set(T.filter(t => t.pid === p.id).map(t => S.clip.chars.find(c => c.id === t.c).name))].join(', ')), h('td.n', {}, s ?? '없음'), h('td.n', {}, v), h('td.n', {}, r.fun?.[p.id] || 0)))))),
    h('p.hint', { style: 'margin-top:8px' }, '타이밍 점수는 대사 칸을 목소리로 얼마나 채웠는지만 봐요. 연기력은 친구들이 정해요.'),
    room.isHost ? h('div.row', { style: 'margin-top:22px' }, h('button.primary', { type: 'button', onclick: () => room.toLobby() }, last ? '새 경기 시작하기' : '다음 장면 고르기'), S.players.length > 1 && h('button', { type: 'button', onclick: () => room.encore() }, '배역 바꿔서 한 번 더')) : h('p.hint', { style: 'margin-top:22px' }, '방장이 다음 장면을 고르면 넘어가요.'));
  return { box: th.box, replay: c => { if (c === 'reel') return playReel(); stopReel(); reelBox.replaceChildren(); replay(c); }, stop() { stopReel(); th.stop(); mk?.stop(); } };
}
const SCREENS = { lobby: lobbyScreen, load: loadScreen, relay: () => relayScreen(side.main, room), write: S => writeScreen(side.main, room, S), premiere: premiereScreen, vote: voteScreen, result: resultScreen };
home();
