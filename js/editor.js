// 내 영상으로 클립 만들기
import { h, uid, clamp, fmt, toast, COLORS, download } from './util.js';
import { Stage } from './stage.js';
import { saveClip, packClip } from './store.js';
import { cutVideo } from './media.js';
import { initAudio, ctx } from './audio.js';
import { separate, findLines, splitByPitch, readSubs } from './smart.js';
const MAXLEN = 120;
const BGM = { ai: ['AI로 목소리만 지우기', '음악과 효과음은 남기고 목소리만 지워요.'], duck: ['대사 구간만 소거', '표시한 대사 동안 소리를 완전히 꺼요. 배경음도 잠깐 끊겨요.'], center: ['목소리만 줄이기', '가운데 소리를 빼서 음악과 효과음을 살려요. 영상에 따라 목소리가 조금 남아요.'], mute: ['전부 끄기', '원본 소리를 모두 꺼요.'], keep: ['원본 그대로', '대사가 원래 없는 영상에 써요.'] };

export function editor(root, clip, exit) {
  let stage = null, off = [], source = null;
  const clear = () => { stage?.destroy(); stage = null; off.forEach(f => f()); off = []; }, quit = () => { clear(); exit(); };
  const bar = t => h('header.bar', {}, h('h1', {}, t), h('button.ghost', { type: 'button', onclick: quit }, '나가기'));
  clip ? edit({ ...clip, chars: clip.chars.map(c => ({ ...c })), lines: clip.lines.map(l => ({ ...l })) }) : pick();

  function pick() {
    const input = h('input', { type: 'file', accept: 'video/*,.mkv', hidden: true, onchange: () => input.files[0] && trim(input.files[0]) });
    const drop = h('button.drop', { type: 'button', onclick: () => input.click(), ondragover: e => e.preventDefault(), ondrop: e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) trim(f); } }, h('b', {}, '영상 파일 고르기'), h('span', {}, '여기로 끌어다 놓아도 돼요. 긴 영상도 괜찮고, 다음 단계에서 2분 이내로 잘라요.'));
    root.replaceChildren(h('div.wrap', {}, bar('새 클립 만들기'), drop, input, navigator.mediaDevices?.getDisplayMedia && window.MediaRecorder && h('div.capture', {}, h('div', {}, h('b', {}, '파일이 없다면 화면 녹화로 가져오기'), h('p.hint', {}, '다른 탭에서 장면을 틀어 두고 녹화하세요. 탭을 고를 때 ‘탭 오디오도 공유’를 켜야 소리가 들어와요. 넷플릭스처럼 녹화를 막아 둔 곳은 검은 화면만 나와요.')), h('button', { type: 'button', onclick: e => capture(e.currentTarget) }, '화면 녹화')), h('p.hint', {}, '친구들끼리만 즐기고, 저작권이 있는 영상은 인터넷에 올리지 마세요. 영상은 인터넷에 올라가지 않아요. 이 브라우저에 저장되고, 게임을 시작할 때 방에 있는 친구에게만 전달돼요.')));
  }

  async function capture(btn) {
    let s; try { s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30, height: { ideal: 720 } }, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); } catch { return; }
    if (!s.getAudioTracks().length) toast('소리 없이 녹화되고 있어요. 소리가 필요하면 멈추고, 탭을 고를 때 오디오 공유를 켜 주세요.', true);
    const parts = [], r = new MediaRecorder(s, { videoBitsPerSecond: 5e6 }), t0 = Date.now(), iv = setInterval(() => { const t = (Date.now() - t0) / 1000; btn.textContent = `녹화 끝내기 ${fmt(t)}`; if (t > 600) stop(); }, 200);
    const stop = () => { if (r.state !== 'inactive') r.stop(); }; off.push(stop); btn.className = 'rec'; btn.onclick = null; btn.replaceWith(btn = btn.cloneNode(true)); btn.addEventListener('click', stop);
    s.getVideoTracks()[0].onended = stop; r.ondataavailable = e => e.data.size && parts.push(e.data); r.onstop = () => { clearInterval(iv); s.getTracks().forEach(t => t.stop()); if (root.contains(btn) && parts.length) trim(new File(parts, '녹화한 장면.webm', { type: 'video/webm' })); }; r.start(1000);
  }

  function trim(file, a0 = 0) {
    source = file; let a = a0, b = a0 + 30; const url = URL.createObjectURL(file); off.push(() => URL.revokeObjectURL(url));
    const v = h('video.trimvid', { src: url, controls: true, playsInline: true }), info = h('p.big'), msg = h('p.hint'), prog = h('progress', { max: 1, value: 0, hidden: true }), ai = h('input', { type: 'checkbox', checked: true });
    const show = () => { const n = b - a, bad = n < 1 || n > MAXLEN; info.textContent = `${fmt(a)} 부터 ${fmt(b)} 까지, ${n.toFixed(1)}초`; msg.textContent = n > MAXLEN ? '2분보다 길어요. 조금 줄여 주세요.' : n < 1 ? '끝이 시작보다 1초 이상 뒤여야 해요.' : ''; go.disabled = bad; };
    const go = h('button.primary', { type: 'button', onclick: async () => {
      v.pause(); go.disabled = true; prog.hidden = false; go.textContent = '자르는 중...';
      try { await initAudio(); const r = await cutVideo(file, a, b, p => { prog.value = p; }); if (r.lostAudio) toast('이 영상의 소리 형식은 읽지 못해서 소리 없이 만들었어요.', true);
        const c = { id: uid(12), rev: 0, title: file.name.replace(/\.[^.]+$/, '').slice(0, 40), dur: b - a, video: r.video, bgm: 'duck', by: localStorage.name || '', chars: [{ id: uid(4), name: '배역 1', color: COLORS[0], face: null }, { id: uid(4), name: '배역 2', color: COLORS[1], face: null }], lines: [], from: a };
        if (ai.checked && !r.lostAudio) await erase(c, (t, p) => { go.textContent = t; prog.value = p; }).catch(e => { console.error(e); toast('AI 분리는 실패해서 대사 구간만 소거로 바꿨어요. ' + e.message, true); });
        clear(); edit(c); }
      catch (e) { console.error(e); toast(e.message, true); go.disabled = false; go.textContent = '이 구간으로 만들기'; prog.hidden = true; } } }, '이 구간으로 만들기');
    v.onloadedmetadata = () => { if (Number.isFinite(v.duration)) { if (a > v.duration - 1) a = 0; b = Math.min(v.duration, a + 30); v.currentTime = a; } else { v.ondurationchange = () => { if (Number.isFinite(v.duration)) { v.ondurationchange = null; if (a > v.duration - 1) a = 0; b = Math.min(v.duration, a + 30); v.currentTime = a; show(); } }; v.currentTime = 1e7; } show(); };
    v.onerror = () => toast('이 브라우저에서 미리볼 수 없는 형식이에요. MP4 파일로 바꿔 주세요.', true);
    root.replaceChildren(h('div.wrap', {}, bar('쓸 구간 고르기'), v, h('div.row', {}, h('button', { type: 'button', onclick: () => { a = v.currentTime; if (b <= a) b = Math.min(v.duration, a + 30); show(); } }, '지금 위치를 시작으로'), h('button', { type: 'button', onclick: () => { b = v.currentTime; show(); } }, '지금 위치를 끝으로'), h('button.ghost', { type: 'button', onclick: () => { v.currentTime = a; v.play(); } }, '시작점부터 보기')), info, msg, h('label.check', {}, ai, 'AI로 목소리를 지우고 대사 칸도 자동으로 만들기'), h('p.hint', {}, '처음 한 번만 약 55MB를 내려받아요. 30초 장면이면 보통 1분 안에 끝나요.'), h('div', { style: 'height:12px' }), prog, h('div.row', {}, go))); show();
  }

  // 목소리를 지우고, 대사가 비어 있으면 말하는 구간까지 찾아 준다
  async function erase(c, tell) {
    const buf = await ctx.decodeAudioData(await c.video.arrayBuffer()).catch(() => null); if (!buf) throw new Error('이 클립에는 소리가 없어요.');
    const r = await separate(buf, (s, p) => tell(s === 'load' ? 'AI 내려받는 중...' : '목소리 지우는 중...', p)); c.bed = r.bed; c.bgm = 'ai';
    if (!c.lines.length) { while (c.chars.length < 2) c.chars.push({ id: uid(4), name: '배역 2', color: COLORS[1], face: null }); c.lines = findLines(r.voice).filter(l => l.s < c.dur - 0.2).map(l => ({ ...l, e: Math.min(l.e, c.dur) })); const two = splitByPitch(r.voice, c.lines, c.chars[0].id, c.chars[1].id); toast(c.lines.length ? `대사 ${c.lines.length}개를 찾았어요.${two ? ' 목소리 높이로 배역도 나눠 봤어요.' : ''} 틀린 곳만 고쳐 주세요.` : '말하는 구간을 찾지 못했어요. 직접 표시해 주세요.'); }
  }
  function addSubs(c, subs) {
    const at = c.from || 0, L = subs.map(l => ({ ...l, s: l.s - at, e: l.e - at })).filter(l => l.e > 0.2 && l.s < c.dur - 0.2).map(l => ({ ...l, s: clamp(l.s, 0, c.dur), e: clamp(l.e, 0, c.dur) }));
    if (!L.length) throw new Error('이 장면 시간에 맞는 자막이 없어요. 영상과 자막이 같은 판인지 확인해 주세요.');
    const names = [...new Set(L.map(l => l.who).filter(Boolean))].slice(0, 8), old = c.lines;
    if (names.length) { names.forEach((n, i) => { if (!c.chars[i]) c.chars.push({ id: uid(4), color: COLORS[i], face: null }); c.chars[i].name = n.slice(0, 20); }); }
    c.lines = L.map(l => { const near = old.map(o => [Math.min(o.e, l.e) - Math.max(o.s, l.s), o.c]).sort((x, y) => y[0] - x[0])[0], n = names.indexOf(l.who); return { s: l.s, e: l.e, t: l.t.slice(0, 200), c: n >= 0 ? c.chars[n].id : near && near[0] > 0 ? near[1] : c.chars[0].id }; });
  }

  async function edit(c) {
    await initAudio(); let sel = null, who = c.chars[0].id, audio = 'orig', hold = null, dirty = false;
    const cv = h('canvas.screen'), tl = h('canvas.timeline', { tabIndex: 0, ariaLabel: '대사 타임라인' }), clock = h('span.clock'), play = h('button', { type: 'button', onclick: () => toggle() }, '재생'), charBox = h('div.chars'), lineBox = h('div.lines'), bgmHint = h('p.hint');
    const mark = h('button.primary.hold', { type: 'button' }, '누르는 동안 대사로 표시 (D 키)');
    const subIn = h('input', { type: 'file', accept: '.srt,.vtt,.ass,.ssa,.smi', hidden: true, onchange: async () => { const f = subIn.files[0]; subIn.value = ''; if (!f) return; if (c.lines.some(l => l.t) && !confirm('지금 있는 대사를 자막으로 바꿀까요?')) return; try { addSubs(c, await readSubs(f)); sel = null; dirty = true; chars(); lines(); drawTl(); toast(`자막에서 대사 ${c.lines.length}개를 가져왔어요.`); } catch (e) { toast(e.message, true); } } });
    const aiB = h('button', { type: 'button', onclick: async () => { stage.stop(); play.textContent = '재생'; aiB.disabled = true; try { await erase(c, (t, p) => { aiB.textContent = `${t} ${Math.round(p * 100)}%`; }); await stage.audio(); dirty = true; bgmSel.value = 'ai'; hint(); chars(); lines(); drawTl(); toast('목소리를 지웠어요. ‘게임에서 들릴 소리’로 들어 보세요.'); } catch (e) { console.error(e); toast(e.message, true); } aiB.disabled = false; aiB.textContent = 'AI로 목소리 지우기'; } }, 'AI로 목소리 지우기');
    const nudge = d => { if (!c.lines.length) return; const k = d < 0 ? Math.max(d, -Math.min(...c.lines.map(l => l.s))) : Math.min(d, c.dur - Math.max(...c.lines.map(l => l.e))); for (const l of c.lines) { l.s += k; l.e += k; } dirty = true; lines(); drawTl(); };
    const bgmSel = h('select', { onchange: e => { if (e.target.value === 'ai' && !c.bed) { e.target.value = c.bgm; return aiB.click(); } c.bgm = e.target.value; dirty = true; stage.refresh(); hint(); } }, Object.entries(BGM).map(([k, [n]]) => h('option', { value: k, selected: c.bgm === k }, n)));
    const title = h('input', { value: c.title, maxLength: 40, oninput: () => { c.title = title.value; dirty = true; } });
    root.replaceChildren(h('div.wrap.wide', {}, h('header.bar', {}, h('h1', {}, '클립 편집'), h('div.row', {}, h('button.ghost', { type: 'button', onclick: () => { if (!dirty || confirm('저장하지 않은 내용이 사라져요. 나갈까요?')) quit(); } }, '나가기'), h('button', { type: 'button', onclick: async () => { if (await save()) download(packClip(c), c.title + '.dub'); } }, '파일로 내보내기'), h('button.primary', { type: 'button', onclick: async () => { if (await save()) quit(); } }, '저장'), source && h('button', { type: 'button', onclick: async () => { if (await save()) { const f = source, at = c.from + c.dur; clear(); trim(f, at); } } }, '저장하고 다음 장면 자르기'))),
      h('div.edit', {}, h('div', {}, cv, h('div.row', {}, play, clock, h('label.sel', {}, '듣기', h('select', { onchange: e => { audio = e.target.value; if (stage.playing) toggle(true); } }, h('option', { value: 'orig' }, '원본 소리'), h('option', { value: 'bgm' }, '게임에서 들릴 소리')))), tl, h('div.row', {}, mark), h('div.row', {}, subIn, h('button', { type: 'button', onclick: () => subIn.click() }, '자막 파일 넣기'), aiB, h('span.nudge', {}, '대사 전체 밀기', h('button', { type: 'button', ariaLabel: '0.1초 앞으로', onclick: () => nudge(-0.1) }, '−0.1'), h('button', { type: 'button', ariaLabel: '0.1초 뒤로', onclick: () => nudge(0.1) }, '+0.1'))), h('p.hint', {}, '자막은 srt, vtt, ass, smi를 읽어요.'),
        h('p.hint', {}, '재생하면서 배역을 고르고, 말하는 동안 버튼을 누르고 있으면 대사 칸이 생겨요. 칸은 끌어서 옮기고, 양 끝을 끌어 길이를 바꿔요.')),
      h('div', {}, h('label.field', {}, '제목', title), h('label.field', {}, '원래 목소리 지우기', bgmSel), bgmHint, h('h2', {}, '배역'), charBox, h('h2', {}, '대사'), lineBox))));
    const hint = () => { bgmHint.textContent = BGM[c.bgm][1]; }; hint();
    // 영상이 준비되기 전에는 버튼을 누를 수 없게 한다
    root.inert = true; stage = new Stage(cv); try { await stage.load(c); } catch (e) { root.inert = false; toast(e.message, true); return quit(); }
    c.dur = Math.min(c.dur, stage.v.duration || c.dur);
    const col = id => c.chars.find(x => x.id === id)?.color || '#fff';
    const peaks = (() => { const o = stage.orig; if (!o) return []; const d = o.getChannelData(0), n = 900, s = d.length / n; return Array.from({ length: n }, (_, i) => { let m = 0; for (let j = Math.floor(i * s); j < (i + 1) * s; j += 8) m = Math.max(m, Math.abs(d[j] || 0)); return m; }); })();
    const tick = () => { clock.textContent = `${fmt(stage.t)} / ${fmt(c.dur)}`; if (hold) hold.e = clamp(stage.t, hold.s + 0.1, c.dur); drawTl(); };
    async function toggle(keep) { const was = stage.playing; if (was) { stage.stop(); play.textContent = '재생'; if (!keep) return; } stage.refresh(); play.textContent = '멈춤'; await stage.play({ from: stage.t >= c.dur - 0.1 ? 0 : stage.t, audio, bgmGain: 1, onTick: tick, onEnd: () => { endHold(); play.textContent = '재생'; } }); }
    const LH = 26, top = 44;
    function drawTl() {
      const r = devicePixelRatio || 1, w = tl.clientWidth, H = top + c.chars.length * LH + 6; tl.style.height = H + 'px'; if (tl.width !== Math.round(w * r) || tl.height !== Math.round(H * r)) { tl.width = Math.round(w * r); tl.height = Math.round(H * r); }
      const g = tl.getContext('2d'), X = t => t / c.dur * w; g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, H);
      g.fillStyle = '#4d7774'; peaks.forEach((p, i) => g.fillRect(i / peaks.length * w, 21 - p * 18, Math.max(1, w / peaks.length - 0.3), Math.max(1, p * 36)));
      c.chars.forEach((ch, i) => { g.fillStyle = ch.id === who ? 'rgba(255,210,63,.13)' : 'rgba(238,245,238,.05)'; g.fillRect(0, top + i * LH, w, LH - 3); });
      for (const l of c.lines) { const i = c.chars.findIndex(x => x.id === l.c), x = X(l.s), ww = Math.max(4, X(l.e) - x); g.fillStyle = col(l.c); g.beginPath(); g.roundRect(x, top + i * LH + 1, ww, LH - 5, 4); g.fill(); if (l === sel) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); } }
      g.fillStyle = '#fff'; g.fillRect(X(stage.t) - 1, 0, 2, H);
    }
    let drag = null; const at = e => { const r = tl.getBoundingClientRect(); return { t: clamp((e.clientX - r.left) / r.width * c.dur, 0, c.dur), y: e.clientY - r.top, px: c.dur / r.width }; };
    tl.style.touchAction = 'none';
    tl.onpointerdown = e => { const p = at(e), i = Math.floor((p.y - top) / LH); tl.setPointerCapture(e.pointerId); const l = p.y > top && c.lines.find(l => l.c === c.chars[i]?.id && p.t >= l.s - 5 * p.px && p.t <= l.e + 5 * p.px);
      if (l) { sel = l; const m = Math.min(8 * p.px, (l.e - l.s) / 3); drag = { l, k: p.t < l.s + m ? 's' : p.t > l.e - m ? 'e' : 'm', o: p.t - l.s }; } else { sel = null; drag = { k: 'seek' }; if (c.chars[i] && p.y > top) { who = c.chars[i].id; chars(); } stage.stop(); play.textContent = '재생'; seek(p.t); } lines(); drawTl(); };
    let seeking = false, want = null; async function seek(t) { want = t; if (seeking) return; seeking = true; while (want != null) { const q = want; want = null; await stage.seek(q); tick(); } seeking = false; }
    tl.onpointermove = e => { if (!drag) return; const p = at(e), { l, k, o } = drag; if (k === 'seek') return seek(p.t); dirty = true; if (k === 's') l.s = clamp(p.t, 0, l.e - 0.15); if (k === 'e') l.e = clamp(p.t, l.s + 0.15, c.dur); if (k === 'm') { const d = l.e - l.s; l.s = clamp(p.t - o, 0, c.dur - d); l.e = l.s + d; } drawTl(); };
    tl.onpointerup = () => { if (drag?.l) lines(); drag = null; };
    const startHold = () => { if (hold) return; hold = sel = { c: who, s: Math.max(0, stage.t - 0.05), e: stage.t + 0.1, t: '' }; c.lines.push(hold); dirty = true; if (!stage.playing) toggle(); };
    const endHold = () => { if (!hold) return; hold.e = clamp(hold.e, hold.s + 0.15, c.dur); hold = null; sort(); lines(); drawTl(); };
    const sort = () => c.lines.sort((a, b) => a.s - b.s);
    mark.onpointerdown = e => { mark.setPointerCapture(e.pointerId); startHold(); }; mark.onpointerup = mark.onpointercancel = endHold;
    const typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
    const kd = e => { if (typing(e) || e.repeat) return; if (e.code === 'KeyD') startHold(); if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); toggle(); } if (e.code === 'Delete' && sel) { c.lines = stage.clip.lines = c.lines.filter(l => l !== sel); sel = null; lines(); drawTl(); } if (/^Digit[1-9]$/.test(e.code)) { const x = c.chars[e.code.slice(5) - 1]; if (x) { who = x.id; chars(); drawTl(); } } };
    const ku = e => { if (e.code === 'KeyD') endHold(); }; addEventListener('keydown', kd); addEventListener('keyup', ku); off.push(() => { removeEventListener('keydown', kd); removeEventListener('keyup', ku); });
    const rs = () => drawTl(); addEventListener('resize', rs); off.push(() => removeEventListener('resize', rs));
    function snap(w, hh, zoom) { const k = h('canvas', { width: w, height: hh }), g = k.getContext('2d'), sw = 720 * w / hh > 1280 ? 1280 : 720 * w / hh, z = sw / zoom, zh = z * hh / w; g.drawImage(cv, 640 - z / 2, zoom > 1 ? 90 : 0, z, zh, 0, 0, w, hh); return k.toDataURL('image/jpeg', 0.75); }
    function chars() {
      charBox.replaceChildren(...c.chars.map((ch, i) => h('div.char-row' + (ch.id === who ? '.on' : ''), { onclick: () => { if (who !== ch.id) { who = ch.id; for (const r of charBox.children) r.classList.remove('on'); charBox.children[i].classList.add('on'); drawTl(); } } },
        h('button.face', { type: 'button', title: '지금 장면을 얼굴로 쓰기', style: `--c:${ch.color}`, onclick: () => { ch.face = snap(96, 96, 1.25); dirty = true; chars(); } }, ch.face ? h('img', { src: ch.face, alt: '' }) : '얼굴 찍기'),
        h('input', { value: ch.name, maxLength: 20, ariaLabel: '배역 이름', oninput: e => { ch.name = e.target.value; dirty = true; }, onchange: () => lines() }),
        h('input', { type: 'color', value: ch.color, ariaLabel: '배역 색', oninput: e => { ch.color = e.target.value; dirty = true; drawTl(); } }),
        c.chars.length > 1 && h('button.x', { type: 'button', ariaLabel: ch.name + ' 삭제', onclick: e => { e.stopPropagation(); if (c.lines.some(l => l.c === ch.id) && !confirm(`${ch.name}의 대사도 함께 지워요. 삭제할까요?`)) return; c.chars = stage.clip.chars = c.chars.filter(x => x !== ch); c.lines = stage.clip.lines = c.lines.filter(l => l.c !== ch.id); who = c.chars[0].id; dirty = true; chars(); lines(); drawTl(); } }, '×'))),
        c.chars.length < 8 && h('button.ghost', { type: 'button', onclick: () => { const n = { id: uid(4), name: '배역 ' + (c.chars.length + 1), color: COLORS.find(x => !c.chars.some(y => y.color === x)) || COLORS[0], face: null }; c.chars.push(n); who = n.id; dirty = true; chars(); lines(); drawTl(); } }, '배역 추가'));
    }
    function lines() {
      if (!c.lines.length) return lineBox.replaceChildren(h('p.hint', {}, '아직 대사가 없어요. 재생하면서 D 키를 눌러 표시해 보세요.'));
      lineBox.replaceChildren(...c.lines.map(l => h('div.line-row' + (l === sel ? '.on' : ''), { style: `--c:${col(l.c)}` },
        h('button.time', { type: 'button', title: '여기로 이동', onclick: () => { stage.stop(); play.textContent = '재생'; sel = l; seek(l.s); lines(); } }, fmt(l.s)),
        h('select', { ariaLabel: '배역', onchange: e => { l.c = e.target.value; dirty = true; lines(); drawTl(); } }, c.chars.map(x => h('option', { value: x.id, selected: x.id === l.c }, x.name))),
        h('input', { value: l.t, placeholder: '대사 (비워도 돼요)', maxLength: 200, oninput: e => { l.t = e.target.value; dirty = true; } }),
        h('button.x', { type: 'button', ariaLabel: '대사 삭제', onclick: () => { c.lines = stage.clip.lines = c.lines.filter(x => x !== l); dirty = true; lines(); drawTl(); } }, '×'))));
      lineBox.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
    }
    async function save() {
      endHold(); stage.stop(); play.textContent = '재생'; c.title = c.title.trim() || '제목 없음'; c.chars.forEach((x, i) => { x.name = x.name.trim() || '배역 ' + (i + 1); }); sort();
      if (!c.lines.length && !confirm('대사가 하나도 없어요. 그러면 목소리 구간이 지워지지 않고 이어 녹음도 할 수 없어요. 그래도 저장할까요?')) return false;
      await stage.seek(c.lines[0] ? c.lines[0].s + 0.1 : 0); c.thumb = snap(240, 135, 1); c.rev++;
      try { await saveClip(c); dirty = false; toast('내 클립에 저장했어요.'); return true; } catch (e) { toast('저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.', true); return false; }
    }
    chars(); lines(); tick(); root.inert = false;
  }
}
