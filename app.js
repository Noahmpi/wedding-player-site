(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const audio = $('audio');
  const KEY = 'wp.state.v1';
  const SPEEDS = [1, 1.25, 1.5];
  const REPEATS = ['off', 'all', 'one'];

  let data = [];
  let viewWedding = null;           // wedding shown in playlist view
  let cur = { w: null, i: -1 };      // currently loaded wedding + track index
  let order = [];                    // play order (indices) for current wedding
  let pendingSeek = 0;
  let dragging = false;
  const saved = load();
  let speed = SPEEDS.includes(saved.speed) ? saved.speed : 1;
  let shuffle = !!saved.shuffle;
  let repeat = REPEATS.includes(saved.repeat) ? saved.repeat : 'off';

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
  function save() {
    const s = { speed, shuffle, repeat };
    if (cur.w) { s.w = cur.w.id; s.t = cur.i; s.pos = Math.floor(audio.currentTime || pendingSeek || 0); }
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
  }

  const fmt = s => {
    s = Math.max(0, Math.floor(s || 0));
    const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`;
  };
  const fmtLen = s => { const m = Math.round(s / 60); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
  const fmtDate = d => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const kindIcon = t => t.kind === 'speech' ? '#i-mic' : '#i-note';
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const icon = href => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); const u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', href); s.appendChild(u); return s; };

  // ---------- Library ----------
  async function init() {
    const st = $('libState');
    st.hidden = false; st.textContent = 'Loading';
    try {
      const r = await fetch('weddings.json', { cache: 'no-cache' });
      if (!r.ok) throw new Error(r.status);
      data = await r.json();
      st.hidden = true;
    } catch (e) {
      st.textContent = 'Could not load the weddings.';
      const b = el('button', null, 'Retry'); b.onclick = init; st.appendChild(el('br')); st.appendChild(b);
      return;
    }
    renderLibrary();
    restore();
    route();
  }

  function renderLibrary() {
    const ul = $('weddingList'); ul.textContent = '';
    data.forEach(w => {
      const li = el('li'); const b = el('button', 'row-btn');
      const main = el('span', 'w-main');
      main.appendChild(el('span', 'w-title one-line', w.title));
      main.appendChild(el('span', 'w-perf', w.performers.join(', ')));
      const meta = el('span', 'w-meta');
      meta.appendChild(el('span', null, fmtDate(w.date)));
      meta.appendChild(el('span', null, `${w.tracks.length} tracks`));
      b.append(main, meta);
      b.onclick = () => { location.hash = w.id; };
      li.appendChild(b); ul.appendChild(li);
    });
  }

  // ---------- Playlist ----------
  function showPlaylist(w) {
    viewWedding = w;
    $('plTitle').textContent = w.title;
    const total = w.tracks.reduce((a, t) => a + (t.duration || 0), 0);
    $('plDate').textContent = `${fmtDate(w.date)}, ${fmtLen(total)}`;
    $('plPerformers').textContent = w.performers.join(', ');
    const ol = $('trackList'); ol.textContent = '';
    w.tracks.forEach((t, i) => {
      const li = el('li'); li.dataset.i = i;
      const b = el('button', 'row-btn');
      b.setAttribute('aria-label', `Play ${t.name}`);
      const ic = icon(kindIcon(t)); ic.setAttribute('class', 't-icon');
      b.append(el('span', 't-n', t.n), ic, el('span', 't-name', t.name), el('span', 't-dur', fmt(t.duration)));
      b.onclick = () => { if (cur.w === w && cur.i === i) togglePlay(); else playTrack(w, i, 0, true); };
      li.appendChild(b); ol.appendChild(li);
    });
    markActive();
    $('library').hidden = true; $('playlist').hidden = false;
    window.scrollTo(0, 0);
  }
  function markActive() {
    document.querySelectorAll('#trackList li').forEach(li => {
      li.classList.toggle('active', viewWedding && cur.w === viewWedding && +li.dataset.i === cur.i);
    });
  }
  function route() {
    const id = decodeURIComponent(location.hash.slice(1));
    const w = data.find(x => x.id === id);
    if (w) showPlaylist(w);
    else { viewWedding = null; $('playlist').hidden = true; $('library').hidden = false; }
  }
  window.addEventListener('hashchange', route);
  $('backBtn').onclick = () => { if (history.length > 1 && location.hash) history.back(); else location.hash = ''; };
  $('plPlay').onclick = () => {
    if (!viewWedding) return;
    if (cur.w === viewWedding) { togglePlay(); return; }
    const start = shuffle ? Math.floor(Math.random() * viewWedding.tracks.length) : 0;
    playTrack(viewWedding, start, 0, true);
  };

  // ---------- Playback ----------
  function buildOrder(w, first) {
    const idx = w.tracks.map((_, i) => i);
    if (!shuffle) return idx;
    const rest = idx.filter(i => i !== first);
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    return [first, ...rest];
  }

  function loadTrack(w, i, pos) {
    const changedWedding = cur.w !== w;
    cur = { w, i };
    if (changedWedding || !order.includes(i)) order = buildOrder(w, i);
    const t = w.tracks[i];
    pendingSeek = pos || 0;
    audio.src = t.file;
    audio.playbackRate = speed;
    updateUI(); setMediaSession(); markActive(); save();
  }
  function playTrack(w, i, pos, play) {
    loadTrack(w, i, pos);
    if (play) audio.play().catch(() => {});
  }
  function togglePlay() {
    if (!cur.w) return;
    if (audio.paused) audio.play().catch(() => {}); else audio.pause();
  }
  function step(dir, auto) {
    if (!cur.w) return;
    const p = order.indexOf(cur.i);
    let np = p + dir;
    if (np >= order.length) {
      if (repeat === 'all' || !auto) np = 0;
      else { audio.pause(); audio.currentTime = 0; return; }
    }
    if (np < 0) np = repeat === 'all' ? order.length - 1 : 0;
    playTrack(cur.w, order[np], 0, true);
  }
  function prev() {
    if (audio.currentTime > 3) { audio.currentTime = 0; return; }
    step(-1);
  }
  function seekBy(s) {
    if (!cur.w) return;
    const d = audio.duration || cur.w.tracks[cur.i].duration;
    const target = Math.min(Math.max(0, (audio.currentTime || pendingSeek) + s), d - 0.5);
    if (audio.readyState >= 1) audio.currentTime = target; else pendingSeek = target;
    updateTime();
  }

  audio.addEventListener('loadedmetadata', () => {
    if (pendingSeek) { try { audio.currentTime = pendingSeek; } catch {} pendingSeek = 0; }
    audio.playbackRate = speed;
    updateTime();
  });
  audio.addEventListener('play', updatePlayState);
  audio.addEventListener('pause', () => { updatePlayState(); save(); });
  audio.addEventListener('timeupdate', () => { if (!dragging) updateTime(); });
  audio.addEventListener('ended', () => {
    if (repeat === 'one') { audio.currentTime = 0; audio.play().catch(() => {}); return; }
    step(1, true);
  });
  let lastSave = 0;
  audio.addEventListener('timeupdate', () => { const n = Date.now(); if (n - lastSave > 5000) { lastSave = n; save(); } });
  window.addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

  // ---------- UI ----------
  function setPlayIcons(playing) {
    const href = playing ? '#i-pause' : '#i-play';
    const label = playing ? 'Pause' : 'Play';
    ['miniPlay', 'bPlay'].forEach(id => { $(id).querySelector('use').setAttribute('href', href); $(id).setAttribute('aria-label', label); });
    const plp = $('plPlay');
    const isCur = viewWedding && cur.w === viewWedding;
    plp.querySelector('use').setAttribute('href', isCur && playing ? '#i-pause' : '#i-play');
    plp.setAttribute('aria-label', isCur && playing ? 'Pause' : 'Play from the start');
  }
  function updatePlayState() {
    const playing = !audio.paused;
    setPlayIcons(playing);
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
  }
  function updateUI() {
    if (!cur.w) return;
    const t = cur.w.tracks[cur.i];
    $('mini').hidden = false;
    $('miniTitle').textContent = t.name;
    $('miniSub').textContent = cur.w.title + ', ' + fmtDate(cur.w.date);
    $('miniKind').setAttribute('href', kindIcon(t));
    $('npKind').setAttribute('href', kindIcon(t));
    $('npTitle').textContent = t.name;
    $('npSub').textContent = cur.w.title + ', ' + fmtDate(cur.w.date);
    $('npCount').textContent = `${t.n} of ${cur.w.tracks.length}`;
    updateTime(); updatePlayState(); updateModes();
  }
  function updateTime(forced) {
    if (!cur.w) return;
    const d = audio.duration && isFinite(audio.duration) ? audio.duration : cur.w.tracks[cur.i].duration;
    const c = forced != null ? forced : (audio.readyState >= 1 ? audio.currentTime : pendingSeek);
    const pct = d ? Math.min(100, c / d * 100) : 0;
    $('seekFill').style.width = pct + '%';
    $('seekThumb').style.left = pct + '%';
    $('miniFill').style.width = pct + '%';
    $('tCur').textContent = fmt(c);
    $('tRem').textContent = '-' + fmt(d - c);
    const s = $('seek');
    s.setAttribute('aria-valuemax', Math.floor(d)); s.setAttribute('aria-valuenow', Math.floor(c));
    s.setAttribute('aria-valuetext', `${fmt(c)} of ${fmt(d)}`);
    if ('mediaSession' in navigator && navigator.mediaSession.setPositionState && d && audio.readyState >= 1) {
      try { navigator.mediaSession.setPositionState({ duration: d, position: Math.min(c, d), playbackRate: speed }); } catch {}
    }
  }
  function updateModes() {
    $('bSpeed').textContent = speed + 'x';
    $('bSpeed').classList.toggle('on', speed !== 1);
    $('bShuffle').classList.toggle('on', shuffle);
    $('bShuffle').setAttribute('aria-pressed', shuffle);
    $('bRepeat').classList.toggle('on', repeat !== 'off');
    $('bRepeat').setAttribute('aria-pressed', repeat !== 'off');
    $('bRepeat').setAttribute('aria-label', 'Repeat ' + repeat);
    $('repeatIcon').setAttribute('href', repeat === 'one' ? '#i-repeat1' : '#i-repeat');
  }

  // ---------- Seek bar ----------
  const seekEl = $('seek');
  function seekPos(e) {
    const r = seekEl.querySelector('.seek-track').getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const d = audio.duration && isFinite(audio.duration) ? audio.duration : (cur.w ? cur.w.tracks[cur.i].duration : 0);
    return f * d;
  }
  seekEl.addEventListener('pointerdown', e => {
    if (!cur.w) return;
    dragging = true; seekEl.classList.add('drag'); seekEl.setPointerCapture(e.pointerId);
    updateTime(seekPos(e));
  });
  seekEl.addEventListener('pointermove', e => { if (dragging) updateTime(seekPos(e)); });
  const endDrag = e => {
    if (!dragging) return;
    dragging = false; seekEl.classList.remove('drag');
    const t = seekPos(e);
    if (audio.readyState >= 1) audio.currentTime = t; else pendingSeek = t;
    updateTime(); save();
  };
  seekEl.addEventListener('pointerup', endDrag);
  seekEl.addEventListener('pointercancel', () => { dragging = false; seekEl.classList.remove('drag'); updateTime(); });
  seekEl.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { seekBy(-5); e.preventDefault(); }
    if (e.key === 'ArrowRight') { seekBy(5); e.preventDefault(); }
  });

  // ---------- Controls ----------
  $('miniPlay').onclick = togglePlay;
  $('bPlay').onclick = togglePlay;
  $('bPrev').onclick = prev;
  $('bNext').onclick = () => step(1);
  $('b15').onclick = () => seekBy(-15);
  $('f30').onclick = () => seekBy(30);
  $('bSpeed').onclick = () => { speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]; audio.playbackRate = speed; updateModes(); updateTime(); save(); };
  $('bShuffle').onclick = () => { shuffle = !shuffle; if (cur.w) order = buildOrder(cur.w, cur.i); updateModes(); save(); };
  $('bRepeat').onclick = () => { repeat = REPEATS[(REPEATS.indexOf(repeat) + 1) % REPEATS.length]; updateModes(); save(); };

  const sheet = $('sheet');
  function openSheet() { if (!cur.w) return; sheet.hidden = false; document.body.style.overflow = 'hidden'; history.pushState({ sheet: 1 }, ''); }
  function closeSheet(fromPop) {
    if (sheet.hidden) return;
    sheet.classList.add('closing');
    setTimeout(() => { sheet.hidden = true; sheet.classList.remove('closing'); document.body.style.overflow = ''; }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220);
    if (!fromPop && history.state && history.state.sheet) history.back();
  }
  $('miniOpen').onclick = openSheet;
  $('sheetClose').onclick = () => closeSheet(false);
  window.addEventListener('popstate', () => closeSheet(true));
  let ty = null;
  sheet.addEventListener('touchstart', e => { if (!e.target.closest('.seek')) ty = e.touches[0].clientY; }, { passive: true });
  sheet.addEventListener('touchend', e => { if (ty != null && e.changedTouches[0].clientY - ty > 90) closeSheet(false); ty = null; });

  // ---------- Media Session ----------
  function setMediaSession() {
    if (!('mediaSession' in navigator) || !cur.w) return;
    const t = cur.w.tracks[cur.i];
    navigator.mediaSession.metadata = new MediaMetadata({
      title: t.name,
      artist: cur.w.performers.join(', '),
      album: cur.w.title + ', ' + fmtDate(cur.w.date),
      artwork: [192, 512].map(s => ({ src: `/icons/icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png' }))
    });
  }
  if ('mediaSession' in navigator) {
    const ms = navigator.mediaSession;
    const h = (a, f) => { try { ms.setActionHandler(a, f); } catch {} };
    h('play', () => audio.play());
    h('pause', () => audio.pause());
    h('previoustrack', prev);
    h('nexttrack', () => step(1));
    h('seekbackward', d => seekBy(-((d && d.seekOffset) || 15)));
    h('seekforward', d => seekBy((d && d.seekOffset) || 30));
    h('seekto', d => { if (d.fastSeek && audio.fastSeek) audio.fastSeek(d.seekTime); else audio.currentTime = d.seekTime; updateTime(); });
  }

  // ---------- Restore ----------
  function restore() {
    if (!saved.w) return;
    const w = data.find(x => x.id === saved.w);
    if (!w || !w.tracks[saved.t]) return;
    loadTrack(w, saved.t, saved.pos || 0);
  }

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  init();
})();
