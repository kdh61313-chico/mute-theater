import { buildToon } from './toon.js';
// 내 클립 보관함 (이 브라우저의 IndexedDB) + .dub 파일 입출력
const open = () => new Promise((ok, no) => {
  const r = indexedDB.open('mute-theater', 2);
  r.onupgradeneeded = () => { for (const n of ['clips', 'works']) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n, { keyPath: 'id' }); };
  r.onblocked = () => no(new Error('다른 탭에 열린 무음극장을 닫고 다시 해 주세요.'));
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
async function tx(mode, fn, name = 'clips') {
  const db = await open();
  try { return await new Promise((ok, no) => { const t = db.transaction(name, mode), q = fn(t.objectStore(name)); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); }
  finally { db.close(); }
}
export const listClips = async () => (await tx('readonly', s => s.getAll())).map(c => c.toon ? buildToon(c.toon) : c);
export const saveClip = c => tx('readwrite', s => s.put(c));
export const deleteClip = id => tx('readwrite', s => s.delete(id));
export const listWorks = () => tx('readonly', s => s.getAll(), 'works');
export const saveWork = w => tx('readwrite', s => s.put(w), 'works');
export const deleteWork = id => tx('readwrite', s => s.delete(id), 'works');

const num = (v, d = 0) => Number.isFinite(+v) ? +v : d;
// 밖에서 온 클립 정보는 필요한 필드만, 정해진 형태로만 받아들인다
export function cleanMeta(m) {
  if (!m || !Array.isArray(m.chars) || !Array.isArray(m.lines)) throw new Error('클립 파일이 아니에요.');
  const color = c => /^#[0-9a-f]{6}$/i.test(c) ? c : '#ffd23f';
  const chars = m.chars.slice(0, 12).map(c => ({ id: String(c.id).slice(0, 20), name: String(c.name).slice(0, 20), color: color(c.color),
    face: /^data:image\/(jpeg|png|webp);base64,/.test(c.face) && c.face.length < 60000 ? c.face : null }));
  const ids = new Set(chars.map(c => c.id)), dur = Math.min(200, Math.max(0.5, num(m.dur, 10)));
  const pic = p => /^data:image\/(jpeg|png|webp);base64,/.test(p) && p.length < 60000 ? p : null;
  return { from: num(m.from), thumb: pic(m.thumb), id: String(m.id).slice(0, 40), rev: num(m.rev, 1), title: String(m.title || '제목 없음').slice(0, 40), dur, chars,
    bgm: ['ai', 'mute', 'duck', 'center', 'keep'].includes(m.bgm) ? m.bgm : 'duck', by: String(m.by || '').slice(0, 16),
    lines: m.lines.slice(0, 200).map(l => ({ c: String(l.c), s: num(l.s), e: num(l.e), t: String(l.t || '').slice(0, 200) }))
      .filter(l => ids.has(l.c) && l.e > l.s && l.s >= 0 && l.s < dur).sort((a, b) => a.s - b.s) };
}
export const metaOf = c => { const { video, bed, ...m } = c; return m; };
export function packClip(c) {
  const head = new TextEncoder().encode(JSON.stringify({ ...metaOf(c), bedLen: c.bed?.size || 0 }));
  return new Blob(['DUB1', new Uint32Array([head.length]), head, c.video || '', ...(c.bed ? [c.bed] : [])], { type: 'application/octet-stream' });
}
export async function unpackClip(blob) {
  const top = await blob.slice(0, 8).arrayBuffer();
  if (new TextDecoder().decode(top.slice(0, 4)) !== 'DUB1') throw new Error('.dub 클립 파일이 아니에요.');
  const n = new Uint32Array(top.slice(4))[0];
  if (n > 2e6) throw new Error('클립 파일이 손상됐어요.');
  const j = JSON.parse(await blob.slice(8, 8 + n).text()); if (j.toon) return buildToon(j.toon); const m = cleanMeta(j), cut = blob.size - Math.min(Math.max(0, num(j.bedLen)), blob.size - 8 - n);
  return { ...m, video: new Blob([blob.slice(8 + n, cut)], { type: 'video/mp4' }), bed: cut < blob.size ? new Blob([blob.slice(cut)], { type: 'audio/mp4' }) : null };
}

// 사이트에 함께 올라가 있는 영화 장면
let stock = null;
export const stockList = () => stock ||= fetch('clips/index.json').then(r => { if (!r.ok) throw new Error(); return r.json(); }).then(l => l.map(c => ({ ...c, thumb: `clips/${c.id}.jpg` }))).catch(() => { stock = null; return []; });
export async function stockFiles(id) {
  if (!/^mm?-[a-z]+$/.test(id)) throw new Error('없는 장면이에요.');
  const get = async (f, type) => { const r = await fetch(`clips/${id}.${f}`); if (!r.ok) throw new Error('장면을 내려받지 못했어요.'); return new Blob([await r.arrayBuffer()], { type }); };
  const [video, bed] = await Promise.all([get('mp4', 'video/mp4'), get('m4a', 'audio/mp4')]); return { video, bed };
}
