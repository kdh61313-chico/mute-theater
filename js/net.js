// PeerJS 기반 P2P. 방장이 중심(별 모양)이고, 음성 채팅만 서로 직접 연결한다.
import { uid } from './util.js';
import { chatOut } from './audio.js';
const PREFIX = 'mute-theater-v1-';
export const peerOpts = () => {
  const o = { debug: 1 };
  // 로컬 테스트용 시그널링 서버
  if (['localhost', '127.0.0.1'].includes(location.hostname)) { const p = new URLSearchParams(location.search).get('broker'); if (p) Object.assign(o, { host: 'localhost', port: +p, path: '/', secure: false, config: { iceServers: [] } }); }
  return o;
};
const ERR = { 'browser-incompatible': '이 브라우저는 P2P 연결을 지원하지 않아요.', 'peer-unavailable': '그 코드의 방이 없어요. 코드를 다시 확인해 주세요.',
  network: '연결 서버에 닿지 못했어요. 인터넷을 확인해 주세요.', 'server-error': '연결 서버가 응답하지 않아요. 잠시 뒤 다시 해 주세요.' };

export class Net {
  constructor() { this.conns = new Map(); this.calls = new Map(); this.inbox = new Map(); this.on = {}; this.code = ''; this.host = false; this.muted = false; }
  emit(k, ...a) { this.on[k]?.(...a); }
  open(id) {
    return new Promise((ok, no) => {
      const p = this.peer = new Peer(id, peerOpts()); let up = false;
      p.on('open', i => { this.id = i; up = true; ok(i); });
      p.on('error', e => { const x = new Error(ERR[e.type] || '연결 오류: ' + e.type); x.type = e.type; if (!up) no(x); else this.emit('error', x); });
      p.on('disconnected', () => { if (!p.destroyed) setTimeout(() => { if (!p.destroyed && p.disconnected) p.reconnect(); }, 2000); });
      p.on('call', c => { c.answer(chatOut); this.#voice(c); });
    });
  }
  // code를 주면 새로고침하기 전에 쓰던 방 번호를 되찾는다. 서버가 옛 연결을 정리할 때까지 잠시 걸릴 수 있다
  async hostRoom(code) {
    this.host = true;
    for (let i = 0; ; i++) {
      this.code = code || uid(5).toUpperCase();
      try { await this.open(PREFIX + this.code.toLowerCase()); break; } catch (e) { this.peer.destroy(); if (e.type !== 'unavailable-id' || i > (code ? 14 : 3)) throw code && e.type === 'unavailable-id' ? new Error('방 번호가 아직 정리되지 않았어요. 잠시 뒤 다시 눌러 주세요.') : e; if (code) await new Promise(r => setTimeout(r, 1500)); }
    }
    this.peer.on('connection', c => c.on('open', () => this.#wire(c)));
  }
  async joinRoom(code) {
    this.code = code.trim().toUpperCase(); await this.open(undefined); await this.link();
  }
  // 방장에게 연결한다. 끊긴 뒤에는 같은 id로 다시 부를 수 있다
  async link(ms = 20000) {
    if (this.peer.destroyed) throw new Error('연결이 닫혔어요.');
    const was = this.on.error;
    try { await new Promise((ok, no) => {
      const c = this.peer.connect(PREFIX + this.code.toLowerCase(), { reliable: true });
      const t = setTimeout(() => { no(new Error('방장과 연결하지 못했어요. 회사·학교 와이파이라면 휴대폰 핫스팟으로 바꿔 보세요.')); c?.close(); }, ms);
      this.on.error = e => { clearTimeout(t); no(e); };
      c.on('open', () => { clearTimeout(t); this.hostId = c.peer; this.#wire(c); ok(); });
    }); } finally { this.on.error = was; }
  }
  #wire(c) {
    const old = this.conns.get(c.peer); this.conns.set(c.peer, c); if (old && old !== c) old.close();
    c.on('data', m => this.#recv(c.peer, m));
    const bye = () => { if (this.conns.get(c.peer) !== c) return; this.conns.delete(c.peer); this.hang(c.peer); this.emit('leave', c.peer); };
    c.on('close', bye); c.on('error', bye);
    c.peerConnection?.addEventListener('connectionstatechange', () => { if (['failed', 'closed'].includes(c.peerConnection?.connectionState)) bye(); });
  }
  #recv(from, m) {
    if (m?.k === 'm') return this.emit('msg', from, m.d);
    if (m?.k !== 'b') return;
    const key = from + m.id; let b = this.inbox.get(key);
    if (!b) { if (!(m.n > 0 && m.n < 8000)) return; this.inbox.set(key, b = { parts: [], got: 0, n: m.n, meta: m.meta }); }
    if (!b.parts[m.i]) { b.parts[m.i] = m.d; b.got++; }
    this.emit('progress', from, b.meta, b.got / b.n);
    if (b.got === b.n) { this.inbox.delete(key); new Blob(b.parts).arrayBuffer().then(buf => this.emit('bin', from, b.meta, buf)); }
  }
  send(d, to) { for (const [id, c] of this.conns) if (!to || to === id) if (c.open) c.send({ k: 'm', d }); }
  async sendBin(meta, buf, to) {
    const c = this.conns.get(to); if (!c) return;
    const S = 65536, n = Math.max(1, Math.ceil(buf.byteLength / S)), id = uid();
    for (let i = 0; i < n; i++) {
      while (c.open && c.dataChannel?.bufferedAmount > 2e6) await new Promise(r => setTimeout(r, 15));
      if (!c.open) return;
      c.send({ k: 'b', id, i, n, meta: i ? null : meta, d: buf.slice(i * S, (i + 1) * S) });
    }
  }
  drop(id) { const c = this.conns.get(id); this.conns.delete(id); this.hang(id); c?.close(); }
  callAll(ids) { for (const id of ids) if (id !== this.id && !this.calls.has(id)) { const c = this.peer.call(id, chatOut); if (c) this.#voice(c); } }
  #voice(c) {
    const a = new Audio(); a.autoplay = true; a.muted = this.muted; a.volume = this.vol ?? 1; this.calls.set(c.peer, { c, a });
    c.on('stream', s => { a.srcObject = s; a.play().catch(() => {}); });
    c.on('close', () => { a.srcObject = null; });
  }
  hang(id) { const v = this.calls.get(id); if (v) { v.a.srcObject = null; v.c.close(); this.calls.delete(id); } }
  muteAll(m) { this.muted = m; for (const v of this.calls.values()) v.a.muted = m; }
  volume(v) { this.vol = v; for (const x of this.calls.values()) x.a.volume = Math.min(1, v); }
  close() { this.on = {}; for (const id of [...this.calls.keys()]) this.hang(id); this.peer?.destroy(); this.conns.clear(); }
}
