// 방 상태와 진행. 방장 브라우저가 판정하고 전체 상태를 모두에게 보낸다.
import { Net } from './net.js';
import { COLORS, shuffle, sleep, uid } from './util.js';
import { FX } from './audio.js';
import { SFX } from './sfx.js';
import { cleanMeta, metaOf, unpackClip, packClip, stockFiles } from './store.js';
import { GENRES } from './genre.js';
import { CUES, cleanCues } from './cues.js';
import { situation } from './improv.js';
import { NA, narrator, narrate, plainClip } from './fun.js';
import { builtinOf } from './toon.js';
import { newRelay, speaker, toToon, filler } from './relay.js';
import { MOODS } from './toon.js';
export const MAX = 8;
const FAIRY = '아무 말 요정';   // 건너뛴 줄을 대신 채우는 이름
export const MODES = { together: ['동시 녹음', '각자 따로 녹음하고, 상영회에서 처음 합쳐 들어요.'], story: ['이어 녹음', '대사 순서대로 한 명씩. 바로 앞 대사 소리만 듣고 이어가요.'], versus: ['맞대결', '한 배역을 두 명이 연기하고 투표로 승자를 가려요.'] };

const GRACE = 25000;   // 끊긴 사람의 자리를 비워 두는 시간
export const TWISTS = { mask: ['복면 배우', '배역을 비밀로 나누고 목소리도 바꿔요. 상영회가 끝나면 누가 누구였는지 맞혀요. 세 명부터.'], cue: ['감독 난입', '녹음 중에 연기 지시가 튀어나와요. 먼저 끝낸 친구도 지시를 보낼 수 있어요.'], improv: ['즉흥극', '대사가 사라져요. 상황 카드와 나만 아는 속마음을 보고 마음대로 지어내요.'], script: ['대사 바꿔치기', '녹음 전에 서로의 대사를 몰래 새로 써요. 친구가 쓴 말을 그대로 연기해야 해요.'], genre: ['장르 바꾸기', '공포, 멜로, 속보처럼 음악과 화면이 통째로 바뀌어요. 장르는 시작할 때 뽑아요.'], narr: ['해설자 추가', '빈틈에 끼어드는 해설 배역이 생겨요. 배역이 모자랄 때도 좋아요.'], mission: ['비밀 미션', '저마다 몰래 연기 미션을 받아요. 정답은 결과에서 공개돼요.'], blind: ['눈 가리고 녹음', '화면 없이 대사 칸만 보고 녹음해요.'], fx: ['랜덤 목소리', '어떤 목소리로 바뀔지 상영회에서 처음 알게 돼요.'] };
const MISSIONS = ['사투리로 말하기', '처음부터 끝까지 속삭이기', '모든 대사를 울면서', '뉴스 앵커처럼', '문장 끝마다 “냥” 붙이기', '아주 느끼하게', '화를 꾹 참는 사람처럼', '세 살 아이처럼', '사극 말투로', '노래하듯이', '로봇처럼 또박또박', '홈쇼핑 진행자처럼', '잠에서 막 깬 목소리로', '군대 조교처럼', '웃음을 참으면서', '모든 대사를 질문처럼 끝 올리기', '축구 중계하듯이', '무서운 이야기 들려주듯이', '세상에서 제일 신난 사람처럼', '중간에 “아니 근데” 꼭 넣기', '코 막힌 목소리로', '첫사랑에게 말하듯이'];
export function tasksOf(S) {
  const c = S.clip; if (!c) return [];
  if (S.mode === 'story') return c.lines.map((l, i) => ({ key: 'L' + i, line: l, c: l.c, pid: S.cast[l.c]?.[0], from: Math.max(0, l.s - 1), to: Math.min(c.dur, l.e + 0.7) }));
  return c.chars.flatMap(ch => (S.cast[ch.id] || []).slice(0, S.mode === 'versus' && S.vs === ch.id ? 2 : 1).filter(Boolean)
    .map((pid, i) => ({ key: ch.id + '|' + pid, c: ch.id, pid, from: 0, to: c.dur, cut: S.mode === 'versus' && S.vs === ch.id ? 'AB'[i] : null })));
}
export const pending = S => { const t = tasksOf(S).filter(t => !S.done[t.key]); return S.mode === 'story' ? t.slice(0, 1) : t; };

export class Room {
  constructor(name, ui) { this.name = name; this.ui = ui; this.takes = new Map(); this.clips = new Map(); this.round = -1; this.net = null; this.keys = {}; this.timers = {}; this.alias = {}; }
  static fresh() { return { phase: 'lobby', round: 0, players: [], mode: 'together', subs: true, twist: {}, missions: {}, fx: {}, clip: null, cast: {}, vs: null, done: {}, voted: [], result: null, wins: {}, hs: {}, writer: {}, wrote: [], series: null, genre: null, situ: null, daily: null, script: null, picks: {}, relay: null, credits: null }; }
  async host() { this.isHost = true; const n = this.net = new Net(); this.#wire(); await n.hostRoom(); this.me = n.id; this.S = Room.fresh(); this.#add(this.me, this.name); this.push(); }
  // 방장이 새로고침한 뒤 같은 방을 다시 연다. 녹음은 사라지므로 장면 고르기부터 이어 간다
  async reopen(seat, mine) {
    this.isHost = true; const n = this.net = new Net(); this.#wire(); await n.hostRoom(seat.code); this.me = n.id; const S = this.S = { ...Room.fresh(), ...seat.S }; this.keys = seat.keys || {}; this.#restore();
    const c = S.clip; if (c && !c.builtin && !c.stock) { const f = mine.find(x => x.id === c.id && x.rev === c.rev); if (f) this.#store(c, { video: f.video, bed: f.bed }); else { S.clip = null; S.cast = {}; } }
    S.phase = 'lobby'; S.relay = null; S.done = {}; S.result = null; if (S.series?.played >= S.series?.total) S.series = { total: S.series.total, played: 0, pts: {} };
    for (const p of S.players) { p.late = false; p.off = p.id !== this.me; if (p.off) this.timers[p.id] = setTimeout(() => this.#gone(p.id), 60000); } this.push();
  }
  static seat() { try { const s = JSON.parse(sessionStorage.hostSeat || 'null'); return s && Date.now() - s.at < 6e5 && s.S?.players?.length ? s : null; } catch { return null; } }
  solo() { this.isHost = true; this.me = 'solo'; this.S = Room.fresh(); this.#add('solo', this.name); this.push(); }
  async join(code) {
    code = code.trim().toUpperCase(); let seat = null; try { seat = JSON.parse(sessionStorage.seat || 'null'); } catch {}
    this.key = seat?.code === code ? seat.key : uid(20); const n = this.net = new Net(); this.#wire(); await n.joinRoom(code); this.me = n.id; n.on.error = e => this.ui.toast(e.message, true); this.#hello(); sessionStorage.seat = JSON.stringify({ code, key: this.key }); }
  #hello() { this.resume = true; this.sent = null; this.act({ a: 'hello', name: this.name, key: this.key }); }
  async #relink() {
    if (this.linking || this.dead) return; this.linking = true; this.ui.link?.(true);
    const end = Date.now() + 55000;   // 방장이 새로고침하고 돌아올 시간까지 기다린다
    for (let i = 0; Date.now() < end && !this.dead; i++) { try { await sleep(i ? 2000 : 400); if (this.dead) return; await this.net.link(7000); this.linking = false; this.ui.link?.(false); this.#hello(); return; } catch (e) { console.warn(e.message); } }
    this.linking = false; if (!this.dead) this.ui.ended('방장과 연결이 끊겨서 방이 닫혔어요.');
  }
  #wire() {
    const n = this.net;
    n.on.msg = (from, d) => { let m; try { m = JSON.parse(d); } catch { return; } if (this.isHost) this.#handle(from, m); else if (from === n.hostId) this.#fromHost(m); };
    n.on.bin = (from, meta, buf) => this.#bin(from, meta, buf).catch(e => { console.error(e); this.ui.toast('받은 파일을 읽지 못했어요: ' + e.message, true); });
    n.on.progress = (f, meta, p) => { if (meta?.k !== 'take') this.ui.progress?.(p); };
    n.on.leave = id => { if (this.dead) return; if (this.isHost) this.#lost(id); else if (id === n.hostId) this.#relink(); };
    n.on.error = e => this.ui.toast(e.message, true);
  }
  leave() {
    const n = this.net; this.dead = true; this.net = null; Object.values(this.timers).forEach(clearTimeout); clearTimeout(this.goT); try { sessionStorage.removeItem('seat'); sessionStorage.removeItem('hostSeat'); } catch {} if (!n) return;
    n.send(JSON.stringify(this.isHost ? { t: 'full', why: '방장이 방을 닫았어요.' } : { a: 'bye' })); n.on = {}; setTimeout(() => n.close(), 400);
  }
  act(m) { if (this.isHost) this.#handle(this.me, m); else this.net?.send(JSON.stringify(m)); }
  name_(pid) { return this.S.players.find(p => p.id === pid)?.name || '나간 사람'; }
  // ── 모두 ──
  #apply(S) {
    this.S = S;
    if (S.round !== this.round) { this.round = S.round; this.takes.clear(); this.sent = null; this.alias = {}; }
    if (this.resume && !this.isHost) { this.resume = false; for (const t of tasksOf(S)) { const k = this.takes.get(t.key); if (S.phase === 'record' && t.pid === this.me && !S.done[t.key] && k) this.#sendTake(k); } }
    if (!this.isHost) this.net.callAll(S.players.slice(0, S.players.findIndex(p => p.id === this.me)).map(p => p.id));
    if (S.phase === 'load' || this.catching()) this.#ensureClip();
    if (S.phase === 'premiere') this.#checkLoaded();
    this.ui.state(S);
  }
  // 중간에 새로고침해서 돌아온 사람은 영상을 다시 받아야 한다
  catching() { const S = this.S; return !['lobby', 'load', 'relay'].includes(S.phase) && !S.players.find(p => p.id === this.me)?.late && !this.clip(); }
  #got() { this.act({ a: 'ready' }); if (this.S.phase !== 'load') this.#apply(this.S); }
  #ensureClip() {
    if (this.sent === 'load' + this.round) return; this.sent = 'load' + this.round;
    const m = this.S.clip, round = this.round;
    if (m.stock && !this.clip()) return stockFiles(m.id).then(f => { this.#store(m, f); if (round === this.round && !this.dead) this.#got(); }, e => { this.sent = null; this.ui.toast(e.message + ' 새로고침한 뒤 다시 들어와 주세요.', true); });
    setTimeout(() => this.act(this.clip() ? { a: 'ready' } : { a: 'need' }));
  }
  #store(m, f) { if (this.clips.size > 5) this.clips.delete(this.clips.keys().next().value); this.clips.set(m.id + m.rev, f); }
  clip() { const m = this.S.clip; if (!m) return null; if (m.builtin) { const b = builtinOf(m); return { ...b, lines: m.lines, genre: this.S.genre, chars: [...b.chars, ...m.chars.filter(c => c.id === NA)] }; } const v = this.clips.get(m.id + m.rev); return v ? { ...m, ...v, genre: this.S.genre, ...(this.S.situ && m.sting ? { sting: { ...m.sting, text: '대본 없음!' } } : {}) } : null; }
  #checkLoaded() {
    if (this.sent === 'pre' + this.round) return;
    if (this.clip() && tasksOf(this.S).every(t => this.S.done[t.key] !== 1 || this.takes.has(t.key))) { this.sent = 'pre' + this.round; setTimeout(() => this.act({ a: 'loaded' })); }
  }
  submit(take) {   // {key,c,start,score,pcm}
    const { pcm, buf, ...meta } = take, bytes = pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + pcm.byteLength);
    if (this.isHost) this.#take(this.me, meta, bytes); else { this.takes.set(meta.key, { ...meta, pid: this.me, pcm }); this.#sendTake(this.takes.get(meta.key)); }
  }
  #sendTake({ pid, pcm, buf, ...meta }) { this.net.sendBin({ k: 'take', ...meta, round: this.round }, pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + pcm.byteLength), this.net.hostId); }
  async proposeClip(c) { await this.net.sendBin({ k: 'propose' }, await packClip(c).arrayBuffer(), this.net.hostId); }
  async #bin(from, meta, buf) {
    if (meta.k === 'take') {
      if (this.isHost) { if (meta.round === this.S.round) this.#take(from, meta, buf); }
      else if (from === this.net.hostId && meta.round === this.round) { this.#keep(meta, meta.pid, buf); if (this.S.phase === 'premiere') this.#checkLoaded(); this.ui.take?.(meta.key); }
    } else if (meta.k === 'clip' && from === this.net.hostId) { const c = await unpackClip(new Blob([buf])); this.#store(c, { video: c.video, bed: c.bed }); this.#got(); this.ui.progress?.(1); }
    else if (meta.k === 'propose' && this.isHost) { const c = await unpackClip(new Blob([buf])); this.ui.proposed(c, this.name_(from)); }
  }
  #keep(meta, pid, buf) { const f = s => this.alias[s] ? f(this.alias[s]) : s, id = f(pid), key = String(meta.key).replace(pid, id); this.takes.set(key, { key, c: meta.c, pid: id, start: +meta.start || 0, score: Math.max(0, Math.min(100, Math.round(+meta.score) || 0)), cues: cleanCues(meta.cues), pcm: new Int16Array(buf) }); }
  #fromHost(m) {
    if (m.t === 'state') { if (m.S.players.some(p => p.id === this.me)) this.#apply(m.S); }
    else if (m.t === 'full') { this.ui.ended(m.why); }
    else if (m.t === 'rename') this.#rename(m.from, m.to);
    else this.#event(m);
  }
  #event(m) { if (m.t === 'go') this.ui.go(m.cut, m.again); if (m.t === 'react') this.ui.react(m.pid, m.e); if (m.t === 'cue') this.ui.cue(m.pid, m.i); if (m.t === 'sfx') this.ui.sfx(m.pid, m.id); if (m.t === 'chat') this.ui.chat(m.pid, m.name, m.text); }
  #rename(from, to) {
    this.alias[from] = to; for (const [k, t] of [...this.takes]) if (t.pid === from) { this.takes.delete(k); const key = k.replace(from, to); this.takes.set(key, { ...t, key, pid: to }); }
  }
  // ── 방장 ──
  push() { if (this.dead) return; const j = JSON.stringify(this.S); this.net?.send(JSON.stringify({ t: 'state', S: JSON.parse(j) })); if (this.net) try { sessionStorage.hostSeat = JSON.stringify({ code: this.net.code, at: Date.now(), keys: this.keys, S: this.S }); } catch {} this.#apply(JSON.parse(j)); }
  #all(m) { this.net?.send(JSON.stringify(m)); this.#event(m); }
  #add(id, name) {
    const S = this.S, used = S.players.map(p => p.color); let n = String(name || '손님').trim().slice(0, 12) || '손님', b = n, i = 2;
    while (S.players.some(p => p.name === n)) n = b + i++;
    S.players.push({ id, name: n, color: COLORS.find(c => !used.includes(c)) || COLORS[0], mic: true, late: S.phase !== 'lobby' });
  }
  setClip(c) {
    const S = this.S; if (c.builtin) S.clip = metaOf(c), S.clip.shots = undefined; else { S.clip = metaOf(c); if (!c.stock) this.#store(c, { video: c.video, bed: c.bed }); }
    S.clip.chars = [...S.clip.chars]; S.clip.lines = S.clip.lines.map(l => ({ ...l })); S.daily = null; S.script = null; this.#narr(); S.cast = {}; S.vs = c.chars[0]?.id; if (S.mode === 'story' && !c.lines.length) S.mode = 'together'; this.push();
  }
  set(o) { if (o.twist?.improv && o.twist.script) o.twist[this.S.twist.improv ? 'improv' : 'script'] = false; Object.assign(this.S, o); if (o.twist || o.mode) this.S.daily = null; if (o.twist) this.#narr(); this.push(); }
  // 해설자 규칙이 켜져 있으면 배역과 대사를 더하고, 꺼지면 뺀다
  #narr() {
    const S = this.S, c = S.clip; if (!c || c.chars.some(x => x.id === NA) === !!S.twist.narr) return;
    if (S.twist.narr) { c.chars.push(narrator()); c.lines = [...c.lines, ...narrate(c)].sort((a, b) => a.s - b.s); }
    else { Object.assign(c, plainClip(c)); delete S.cast[NA]; if (S.vs === NA) { S.vs = c.chars[0]?.id; S.cast = {}; } }
  }
  // 장면, 재미 규칙, 배역을 한 번에 무작위로 정한다
  surprise(c) { const k = shuffle(Object.keys(TWISTS).filter(x => x !== 'mask' || this.S.players.length > 2)).slice(0, 1 + Math.floor(Math.random() * 2)); this.S.twist = Object.fromEntries(k.filter(x => x !== 'script' || !k.includes('improv')).map(x => [x, true])); this.S.mode = 'together'; this.setClip(c); this.deal(); }
  challenge(d) { const S = this.S; S.twist = Object.fromEntries(d.rules.map(x => [x, true])); S.mode = 'together'; this.setClip(d.clip); this.S.daily = d.day; this.deal(); }
  // ── 릴레이 만화 ──
  startRelay() {
    const S = this.S; if (S.phase !== 'lobby') return; if (S.players.length < 2) return this.ui.toast('릴레이 만화는 두 명부터 할 수 있어요.', true);
    S.relay = newRelay(S.players.map(p => p.id)); this.lines = []; S.phase = 'relay'; S.picks = {}; this.#turn();
  }
  #turn() {
    const S = this.S, r = S.relay, live = r.order.filter(id => S.players.some(p => p.id === id));
    if (r.n >= r.total) {
      const clip = toToon(r, this.lines, [...new Set(this.lines.map(l => l.by).filter(n => n !== FAIRY))]), by = this.lines.map(l => l.by);
      S.phase = 'lobby'; S.relay = null; S.subs = true; S.mode = 'together'; S.twist = { ...S.twist, improv: false, script: false }; S.players.forEach(p => { p.late = false; }); S.credits = { id: clip.id, by }; this.setClip(clip); this.deal();
      return this.#all({ t: 'chat', pid: null, name: '', text: '릴레이 만화가 완성됐어요! 이제 더빙해 볼까요?' });
    }
    r.turn = live[r.n % live.length]; r.c = speaker(r, this.lines); this.push();
  }
  #line(t, m, by) { const r = this.S.relay; this.lines.push({ c: r.c, t, m, by }); r.prev = { c: r.c, t, m }; r.n++; this.#turn(); }
  passRelay() { if (this.S.phase === 'relay') this.#line(filler(), '', FAIRY); }
  stopRelay() { this.S.relay = null; this.toLobby(); }
  // 해설자 줄은 두고 배역 대사만 새 글로 바꾼다
  script(t, name) { let i = 0; for (const l of this.S.clip.lines) if (l.c !== NA) l.t = String(t[i++] ?? l.t).slice(0, 60); this.S.script = name; this.push(); }
  castTo(c, slot, pid) { const a = [...(this.S.cast[c] || [])]; a[slot] = pid || null; if (pid && a[1 - slot] === pid) a[1 - slot] = null; this.S.cast[c] = a; this.push(); }
  deal() {
    const S = this.S, bag = []; S.cast = {}; const next = () => { if (!bag.length) bag.push(...shuffle(S.players.map(p => p.id))); return bag.pop(); };
    for (const c of shuffle(S.clip.chars)) S.cast[c.id] = [next()];
    if (S.mode === 'versus' && S.players.length > 1) S.cast[S.vs][1] = shuffle(S.players.map(p => p.id).filter(p => p !== S.cast[S.vs][0]))[0];
    this.push();
  }
  start() {
    const S = this.S; if (!S.clip || S.phase !== 'lobby') return; this.#restore();
    if (S.mode === 'versus') { if (S.players.length < 2) return this.ui.toast('맞대결은 두 명부터 할 수 있어요.', true); const a = S.cast[S.vs] || []; if (!a[0] || !a[1]) return this.ui.toast('맞대결 배역에 두 명을 정해 주세요.', true); }
    const masked = !!S.twist.mask; if (masked && (S.players.length < 3 || S.mode !== 'together')) return this.ui.toast(S.players.length < 3 ? '복면 배우는 세 명부터 할 수 있어요.' : '복면 배우는 ‘동시 녹음’에서만 할 수 있어요.', true);
    if (masked) { S.cast = {}; const bag = []; for (const c of shuffle(S.clip.chars)) { if (!bag.length) bag.push(...shuffle(S.players)); S.cast[c.id] = [bag.pop().id]; } }
    const load = p => S.clip.chars.filter(c => S.cast[c.id]?.includes(p.id)).length;
    for (const c of S.clip.chars) if (!S.cast[c.id]?.[0]) (S.cast[c.id] = S.cast[c.id] || [])[0] = shuffle(S.players).sort((a, b) => load(a) - load(b))[0].id;
    S.round++; S.phase = 'load'; S.done = {}; S.voted = []; S.result = null; S.hs = {}; S.players.forEach(p => { p.late = false; p.ok = false; }); this.votes = {};
    const deck = shuffle(MISSIONS); S.missions = S.twist.mission ? Object.fromEntries(S.players.map((p, i) => [p.id, deck[i % deck.length]])) : {};
    S.picks = {}; S.genre = S.twist.genre ? shuffle(Object.keys(GENRES).filter(g => g !== S.genre))[0] : null;
    S.writer = {}; S.wrote = []; this.drafts = {}; S.orig = null; S.situ = S.twist.improv ? situation(S.clip.chars, S.situ?.s) : null;
    if (S.situ) { S.orig = S.clip.lines.map(l => l.t); S.clip.lines.forEach(l => { l.t = ''; }); }
    if (S.twist.script && S.clip.lines.length) {
      S.subs = true; const n = {}, cast = l => S.cast[l.c] || [];   // 되도록 남이 연기할 대사를 고르게 나눠 맡긴다
      S.clip.lines.forEach((l, i) => { const o = S.players.filter(p => !cast(l).includes(p.id)), w = shuffle(o.length ? o : S.players).sort((a, b) => (n[a.id] || 0) - (n[b.id] || 0))[0].id; n[w] = (n[w] || 0) + 1; S.writer[i] = w; });
    }
    if (S.series && S.series.played >= S.series.total) S.series = { total: S.series.total, played: 0, pts: {} };
    S.fx = S.twist.fx || masked ? Object.fromEntries(tasksOf(S).map(t => [t.key, shuffle(FX.slice(1))[0][0]])) : {};
    this.push();
  }
  // 같은 장면을 배역만 바꿔서 바로 한 번 더
  encore() {
    const S = this.S, ids = S.players.map(p => p.id), next = id => ids[(ids.indexOf(id) + 1) % ids.length]; S.phase = 'lobby'; S.players.forEach(p => { p.late = false; });
    for (const c in S.cast) S.cast[c] = S.cast[c].map(p => p && next(p)); this.start(); if (S.phase === 'lobby') this.push();
  }
  #restore() { const S = this.S; if (S.orig) S.clip.lines.forEach((l, i) => { l.t = S.orig[i]; }); S.orig = null; }
  skipWrite() { this.S.wrote = [...new Set(Object.values(this.S.writer))]; this.#next(); }
  toLobby() { this.#restore(); this.S.phase = 'lobby'; if (this.S.series?.played >= this.S.series?.total) this.S.series = { total: this.S.series.total, played: 0, pts: {} }; this.S.done = {}; this.S.players.forEach(p => { p.late = false; }); this.push(); }
  skipWait() { for (const t of tasksOf(this.S)) this.S.done[t.key] ||= 2; this.#next(); }
  again(cut) { this.#all({ t: 'go', cut, again: true }); }
  #next() {
    const S = this.S, live = S.players.filter(p => !p.late);
    if (S.phase === 'relay' && !S.players.some(p => p.id === S.relay.turn)) return this.#turn();
    if (S.phase === 'load' && live.every(p => p.ok || p.off)) S.phase = Object.keys(S.writer).length ? 'write' : 'record';
    if (S.phase === 'write' && Object.values(S.writer).every(id => S.wrote.includes(id) || !S.players.some(p => p.id === id))) { S.orig = S.clip.lines.map(l => l.t); S.clip.lines.forEach((l, i) => { l.t = this.drafts[i] || l.t; }); S.phase = 'record'; }
    if (S.phase === 'record') { for (const t of tasksOf(S)) if (!S.players.some(p => p.id === t.pid)) S.done[t.key] ||= 2; if (!pending(S).length) { S.phase = 'premiere'; live.forEach(p => { p.ok = false; }); const r = S.round; clearTimeout(this.goT); this.goT = setTimeout(() => { if (this.S.round === r) this.#go(); }, 45000); } }
    this.push();
    if (S.phase === 'premiere') this.#tryGo();
  }
  #tryGo() { if (this.S.players.filter(p => !p.late && !p.off).every(p => p.ok)) this.#go(); }
  #go() { if (this.S.phase !== 'premiere' || this.gone_ === this.S.round) return; this.gone_ = this.S.round; this.beats = []; clearTimeout(this.goT); this.#all({ t: 'go', cut: this.S.mode === 'versus' ? 'A' : null }); }
  beat(cut, t) { if (this.S.phase === 'premiere' && this.beats?.length < 400 && t > 0) this.beats.push([cut || '', Math.round(t * 10) / 10]); }
  premiereDone() {
    const S = this.S; if (S.phase !== 'premiere') return;
    if (S.players.filter(p => !p.late).length < 2) return this.#tally(); S.phase = 'vote'; this.push();
  }
  #tally() {
    const guess = {}; if (this.S.twist.mask) for (const [id, v] of Object.entries(this.votes || {})) guess[id] = Object.entries(v.who || {}).filter(([c, p]) => this.S.cast[c]?.[0] === p).length;
    const S = this.S, best = {}, fun = {}, ab = { A: 0, B: 0 }; for (const v of Object.values(this.votes || {})) { if (v.best) best[v.best] = (best[v.best] || 0) + 1; if (v.fun) fun[v.fun] = (fun[v.fun] || 0) + 1; if (v.ab) ab[v.ab]++; }
    const lead = o => { const top = Math.max(0, ...Object.values(o)); return top ? Object.keys(o).filter(k => o[k] === top) : []; }, win = lead(best), funny = lead(fun), duel = S.mode === 'versus' ? (ab.A === ab.B ? 'draw' : ab.A > ab.B ? 'A' : 'B') : null;
    for (const w of [...win, ...funny]) S.wins[w] = (S.wins[w] || 0) + 1;
    if (duel && duel !== 'draw') { const p = S.cast[S.vs][duel === 'A' ? 0 : 1]; S.wins[p] = (S.wins[p] || 0) + 1; }
    if (S.series) { const s = S.series, add = (id, v) => { s.pts[id] = (s.pts[id] || 0) + v; }; for (const o of [best, fun]) for (const id in o) add(id, o[id]); if (duel && duel !== 'draw') add(S.cast[S.vs][duel === 'A' ? 0 : 1], 2); for (const id of this.sharp()) add(id, 1); for (const id in guess) add(id, guess[id]); s.played++; }
    S.result = { beats: this.beats || [], guess, best, win, fun, funny, ab, duel }; S.phase = 'result'; this.push();
  }
  // 타이밍 점수 평균이 가장 높은 사람 (두 명이면 표가 늘 비기므로 이 1점이 승부를 가른다)
  sharp() {
    const by = {}; for (const t of this.takes.values()) (by[t.pid] ||= []).push(t.score);
    const avg = Object.entries(by).map(([id, a]) => [id, Math.round(a.reduce((x, y) => x + y, 0) / a.length)]), top = Math.max(0, ...avg.map(x => x[1]));
    return top ? avg.filter(x => x[1] === top).map(x => x[0]) : [];
  }
  closeVote() { if (this.S.phase === 'vote') this.#tally(); }
  #take(pid, meta, buf) {
    const S = this.S, t = pending(S).find(t => t.key === meta.key && t.pid === pid); if (S.phase !== 'record' || !t || buf.byteLength > 1.2e7) return;
    this.#keep({ ...meta, c: t.c }, pid, buf); const k = this.takes.get(t.key);
    for (const id of this.net?.conns.keys() || []) if (id !== pid) this.#relay(k, id);
    S.done[t.key] = 1; this.#next();
  }
  #lost(id) {
    const p = this.S.players.find(p => p.id === id); if (!p) return; p.off = true; this.ui.toast(`${p.name} 님의 연결이 끊겼어요. 잠시 기다려 볼게요.`);
    clearTimeout(this.timers[id]); this.timers[id] = setTimeout(() => this.#gone(id), GRACE); if (this.S.phase === 'vote' && this.#voted()) return this.#tally(); this.#next();
  }
  // 새로고침한 사람은 연결 id가 바뀌므로 배역, 점수, 녹음을 새 id로 옮긴다
  #back(old, pid) {
    clearTimeout(this.timers[old]); if (old !== pid) {
      this.net.drop(old); this.keys[pid] = this.keys[old]; delete this.keys[old]; const f = o => JSON.parse(JSON.stringify(o).replaceAll(old, pid)); this.S = f(this.S); this.votes = f(this.votes || {});
      this.net.send(JSON.stringify({ t: 'rename', from: old, to: pid })); this.#rename(old, pid);
    }
    const S = this.S; S.players.find(p => p.id === pid).off = false; this.push();
    if (!['lobby', 'load'].includes(S.phase)) for (const k of this.takes.values()) this.#relay(k, pid);
    this.#all({ t: 'chat', pid: null, name: '', text: `${this.name_(pid)} 님이 다시 들어왔어요.` });
  }
  #relay(k, id) { this.net.sendBin({ k: 'take', key: k.key, c: k.c, pid: k.pid, start: k.start, score: k.score, cues: k.cues, round: this.S.round }, k.pcm.buffer.slice(k.pcm.byteOffset, k.pcm.byteOffset + k.pcm.byteLength), id); }
  #gone(id) { const S = this.S; clearTimeout(this.timers[id]); delete this.keys[id]; if (!S.players.some(p => p.id === id)) return; const n = this.name_(id); S.players = S.players.filter(p => p.id !== id); delete S.picks[id]; if (S.phase === 'lobby') for (const c in S.cast) S.cast[c] = S.cast[c].map(p => p === id ? null : p); this.ui.toast(n + ' 님이 나갔어요.'); if (S.phase === 'vote' && this.#voted()) return this.#tally(); this.#next(); }
  #voted() { return this.S.players.filter(p => !p.late && !p.off).every(p => this.votes[p.id]); }
  async #handle(pid, m) {
    const S = this.S, p = S.players.find(p => p.id === pid);
    if (m.a === 'hello') {
      const key = String(m.key || '').slice(0, 40), old = key && Object.keys(this.keys).find(id => this.keys[id] === key && S.players.some(q => q.id === id)); if (old) return this.#back(old, pid); if (p) return;
      if (S.players.length >= MAX) { this.net.send(JSON.stringify({ t: 'full', why: '방이 꽉 찼어요. (최대 8명)' }), pid); await sleep(500); this.net.conns.get(pid)?.close(); return; }
      this.#add(pid, m.name); if (key) this.keys[pid] = key; this.push(); this.#all({ t: 'chat', pid: null, name: '', text: `${this.name_(pid)} 님이 들어왔어요.` }); return;
    }
    if (!p) return;
    switch (m.a) {
      case 'bye': this.net.drop(pid); this.#gone(pid); break;
      case 'write': if (S.phase === 'write' && m.t && !S.wrote.includes(pid)) { for (const i in S.writer) if (S.writer[i] === pid) this.drafts[i] = String(m.t[i] || '').trim().slice(0, 60); S.wrote.push(pid); this.#next(); } break;
      case 'line': { const t = String(m.t || '').replace(/\s+/g, ' ').trim().slice(0, 60); if (S.phase === 'relay' && S.relay.turn === pid && m.n === S.relay.n && t) this.#line(t, MOODS.includes(m.m) ? m.m : '', p.name); break; }
      case 'mic': p.mic = !!m.on; this.push(); break;
      case 'pick': if (S.phase === 'lobby' && typeof m.id === 'string' && m.id.length < 41) { if (S.picks[pid] === m.id) delete S.picks[pid]; else S.picks[pid] = m.id; this.push(); } break;
      case 'claim': { if (S.phase !== 'lobby' || !S.clip?.chars.some(c => c.id === m.c)) break; const a = S.cast[m.c] || [], i = a.indexOf(pid); if (i >= 0) this.castTo(m.c, i, null); else { const n = S.mode === 'versus' && S.vs === m.c ? 2 : 1; for (let k = 0; k < n; k++) if (!a[k]) { this.castTo(m.c, k, pid); break; } } break; }
      case 'need': { const c = this.clip(); if (c?.video) this.net.sendBin({ k: 'clip', id: c.id + c.rev }, await (await packClip(c)).arrayBuffer(), pid); break; }
      case 'ready': if (S.phase === 'load') { p.ok = true; this.#next(); } break;
      case 'loaded': if (S.phase === 'premiere') { p.ok = true; this.#tryGo(); } break;
      case 'vote': { const ok = v => S.players.some(q => q.id === v) && v !== pid ? v : null; if (S.phase === 'vote' && !p.late && !this.votes[pid]) { this.votes[pid] = { best: ok(m.best), fun: ok(m.fun), ab: ['A', 'B'].includes(m.ab) ? m.ab : null, who: S.twist.mask && m.who ? Object.fromEntries(S.clip.chars.filter(c => S.cast[c.id]?.[0] !== pid && S.players.some(q => q.id === m.who[c.id])).map(c => [c.id, m.who[c.id]])) : null }; S.voted.push(pid); if (this.#voted()) this.#tally(); else this.push(); } break; }
      case 'sfx': { const now = Date.now(); this.sfxAt ||= {}; if (!SFX.some(x => x[0] === m.id) || now - (this.sfxAt[pid] || 0) < 350) break; this.sfxAt[pid] = now; this.#all({ t: 'sfx', pid, id: m.id }); break; }
      case 'cue': { const now = Date.now(); this.cueAt ||= {}; if (S.phase !== 'record' || !S.twist.cue || !CUES[m.i] || pending(S).some(t => t.pid === pid) || now - (this.cueAt[pid] || 0) < 3500) break; this.cueAt[pid] = now; this.#all({ t: 'cue', pid, i: +m.i }); break; }
      case 'react': if (typeof m.e === 'string' && m.e.length < 9) this.#all({ t: 'react', pid, e: m.e }); break;
      case 'chat': { const t = String(m.text || '').trim().slice(0, 200); if (t) this.#all({ t: 'chat', pid, name: p.name, text: t }); break; }
      case 'score': { const v = +m.v; if (!Number.isFinite(v)) break; const c = S.hs[m.g]; if (['react', 'seven', 'pop', 'nums'].includes(m.g) && (!c || (m.g === 'pop' ? v > c.v : v < c.v))) { S.hs[m.g] = { name: p.name, v }; this.push(); } break; }
    }
  }
}
export { cleanMeta };
