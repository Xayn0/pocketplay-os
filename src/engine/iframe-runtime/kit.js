/**
 * PocketPlay kit: the shared runtime loaded into every built-in toy document,
 * before the archetype engine. Exposes `window.PPKit` (bridge-backed storage
 * with an in-memory fallback, Web Audio helpers, haptics, toasts, theme and
 * layout application, play modes, canvas fitting and control wiring).
 *
 * Runs inside the sandboxed iframe: ES2019 syntax, no modules, never touches
 * web storage, cookies or the embedding window. See ./index.ts.
 */
(function () {
  'use strict';
  var CFG = window.PP_CFG || {};
  var bridge = window.PocketPlay || null;
  var mem = new Map();
  var lastErr = '', lastErrAt = 0;

  function report(err) {
    var msg = err && err.message ? err.message : String(err);
    var now = Date.now();
    if (msg === lastErr && now - lastErrAt < 3000) return;
    lastErr = msg; lastErrAt = now;
    try { if (bridge && typeof bridge.reportError === 'function') bridge.reportError(err); } catch (e) { /* host gone */ }
    try { console.error('[PocketPlay toy]', err); } catch (e) { /* no console */ }
  }
  window.addEventListener('error', function (e) { report(e.error || e.message); });
  window.addEventListener('unhandledrejection', function (e) { report(e.reason); });

  function viaBridge(method, args, fallback) {
    if (bridge && bridge.storage && typeof bridge.storage[method] === 'function') {
      return Promise.resolve()
        .then(function () { return bridge.storage[method].apply(bridge.storage, args); })
        .catch(function (e) { report(e); return fallback(); });
    }
    return Promise.resolve(fallback());
  }
  var store = {
    get: function (k) {
      return viaBridge('get', [k], function () { return mem.has(k) ? mem.get(k) : null; })
        .then(function (v) { return v === undefined ? null : v; });
    },
    set: function (k, v) { mem.set(k, v); return viaBridge('set', [k, v], function () {}); },
    remove: function (k) { mem.delete(k); return viaBridge('remove', [k], function () {}); },
    keys: function () { return viaBridge('keys', [], function () { return Array.from(mem.keys()); }); }
  };

  function haptic(style) {
    try {
      if (bridge && bridge.haptics && typeof bridge.haptics.impact === 'function') bridge.haptics.impact(style || 'light');
      else if (navigator.vibrate) navigator.vibrate(style === 'heavy' ? 28 : style === 'medium' ? 16 : 8);
    } catch (e) { /* haptics are best effort */ }
  }

  var toastTimer = 0;
  function toast(msg) {
    try { if (bridge && typeof bridge.toast === 'function') { bridge.toast(String(msg)); return; } } catch (e) { /* fall through */ }
    var el = document.getElementById('pp-toast');
    if (!el) return;
    el.textContent = String(msg);
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 1800);
  }

  var actx = null, master = null, muted = false, noiseBuf = null;
  function audio() {
    if (!actx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        actx = new AC();
        master = actx.createGain();
        master.gain.value = muted ? 0 : 0.7;
        master.connect(actx.destination);
      } catch (e) { report(e); actx = null; return null; }
    }
    if (actx.state === 'suspended' && actx.resume) { try { actx.resume(); } catch (e) { /* ignore */ } }
    return actx;
  }
  function tone(freq, dur, type, vol, slideTo, when) {
    if (muted) return;
    var a = audio(); if (!a) return;
    var t0 = when || a.currentTime, o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol == null ? 0.2 : vol), t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function noiseBuffer(a) {
    if (!noiseBuf) {
      noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return noiseBuf;
  }
  function noise(dur, vol, hp, when) {
    if (muted) return;
    var a = audio(); if (!a) return;
    var t0 = when || a.currentTime, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = noiseBuffer(a);
    f.type = 'highpass'; f.frequency.value = hp || 800;
    g.gain.setValueAtTime(Math.max(0.0002, vol == null ? 0.2 : vol), t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t0); s.stop(t0 + dur + 0.05);
  }
  function chime() {
    tone(880, 0.9, 'sine', 0.22);
    setTimeout(function () { tone(1318.5, 1, 'sine', 0.18); }, 160);
    setTimeout(function () { tone(1760, 1.2, 'triangle', 0.12); }, 320);
  }
  function setMuted(m) {
    muted = !!m;
    if (master) master.gain.value = muted ? 0 : 0.7;
  }

  var theme = CFG.palette || {};
  var themeFns = [];
  function validColor(v) { return typeof v === 'string' && /^(#[0-9a-fA-F]{3,8}|rgba?\(|hsla?\()/.test(v); }
  function applyTheme(p) {
    if (!p || !validColor(p.primary)) return;
    var next = {};
    ['primary', 'secondary', 'bg', 'surface', 'text'].forEach(function (k) { next[k] = validColor(p[k]) ? p[k] : theme[k]; });
    next.mode = p.mode === 'light' ? 'light' : 'dark';
    theme = next;
    var s = document.documentElement.style;
    ['primary', 'secondary', 'bg', 'surface', 'text'].forEach(function (k) { s.setProperty('--pp-' + k, next[k]); });
    document.documentElement.setAttribute('data-mode', next.mode);
    themeFns.forEach(function (fn) { try { fn(next); } catch (e) { report(e); } });
  }
  function rgba(c, a) {
    if (typeof c !== 'string' || c.charAt(0) !== '#') return c;
    var h = c.slice(1);
    if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    if (h.length < 6) return c;
    var n = parseInt(h.slice(0, 6), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  // name: [speed, gravity, difficulty, visual, forgiving]
  var MODE_LIB = {
    Classic: [1, 1, 1, 'normal', 0], Zen: [0.75, 0.7, 0.6, 'calm', 1], Hard: [1.2, 1.15, 1.6, 'normal', 0],
    Turbo: [1.8, 1.2, 1.2, 'neon', 0], 'Slow-Mo': [0.5, 0.6, 0.9, 'calm', 0], Night: [1, 1, 1, 'night', 0],
    Party: [1.15, 1, 1, 'party', 0], Study: [0.85, 0.8, 0.8, 'calm', 1], Pro: [1.35, 1.25, 1.8, 'neon', 0],
    Easy: [0.85, 0.85, 0.6, 'normal', 1], Chaos: [1.5, 1.4, 1.5, 'party', 0], Rainbow: [1, 1, 1, 'party', 0],
    Retro: [1, 1, 1, 'retro', 0], Kids: [0.8, 0.8, 0.5, 'normal', 1], Insane: [2, 1.5, 2, 'neon', 0]
  };
  function modeProfile(name) {
    var e = MODE_LIB[name];
    if (!e) {
      var h = 7;
      for (var i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
      e = [0.8 + (h % 7) / 10, 0.7 + ((h >> 3) % 7) / 10, 0.8 + ((h >> 6) % 9) / 10, ['normal', 'neon', 'party', 'night', 'calm'][(h >> 9) % 5], 0];
    }
    return { name: name, speed: e[0], gravity: e[1], difficulty: e[2], visual: e[3], forgiving: !!e[4] };
  }
  var currentMode = modeProfile('Classic');
  var modeFns = [];
  function setMode(name, silent) {
    currentMode = modeProfile(name);
    var app = document.getElementById('pp-app');
    if (app) app.className = app.className.replace(/\bpp-vis-[a-z]+\b/g, '').replace(/\s+/g, ' ').trim() + ' pp-vis-' + currentMode.visual;
    var pills = document.querySelectorAll('#pp-modes [data-mode]');
    for (var i = 0; i < pills.length; i++) {
      var on = pills[i].getAttribute('data-mode') === name;
      pills[i].classList.toggle('active', on);
      pills[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    modeFns.forEach(function (fn) { try { fn(currentMode); } catch (e) { report(e); } });
    if (!silent) { toast(name + ' mode'); haptic('medium'); }
  }
  function renderModes(names) {
    var bar = document.getElementById('pp-modes');
    if (!bar) return;
    bar.innerHTML = '';
    if (!names.length) { bar.hidden = true; return; }
    bar.hidden = false;
    ['Classic'].concat(names).forEach(function (n) {
      var b = document.createElement('button');
      b.className = 'pp-pill' + (n === currentMode.name ? ' active' : '');
      b.setAttribute('data-mode', n);
      b.textContent = n;
      bar.appendChild(b);
    });
  }

  function applyLayout(l) {
    if (!l) return;
    var app = document.getElementById('pp-app');
    if (!app) return;
    if (/^(bottom|top|floating-right|minimal)$/.test(l.buttonLayout || '')) {
      app.className = app.className.replace(/\blayout-[a-z-]+/, 'layout-' + l.buttonLayout);
    }
    if (typeof l.creatorName === 'string') {
      var badge = document.getElementById('pp-creator');
      if (l.creatorName) {
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'pp-creator';
          badge.id = 'pp-creator';
          var header = document.querySelector('.pp-header');
          if (header) header.appendChild(badge);
        }
        badge.textContent = 'Made for ' + l.creatorName;
      } else if (badge && badge.parentNode) {
        badge.parentNode.removeChild(badge);
      }
    }
    if (Array.isArray(l.customModes)) {
      var have = Array.prototype.map.call(document.querySelectorAll('#pp-modes [data-mode]'), function (b) { return b.getAttribute('data-mode'); });
      var want = l.customModes.filter(function (m) { return typeof m === 'string' && m && m !== 'Classic'; });
      if (have.slice(1).join('|') !== want.join('|')) renderModes(want);
    }
    window.dispatchEvent(new Event('resize'));
  }

  var actions = {};
  function on(act, fn) { actions[act] = fn; }
  function setBtn(act, ico, label) {
    var b = document.querySelector('[data-act="' + act + '"]');
    if (!b) return;
    var i = b.querySelector('.pp-ico'), l = b.querySelector('.pp-lbl');
    if (i && ico != null) i.textContent = ico;
    if (l && label != null) { l.textContent = label; b.setAttribute('aria-label', label); }
  }
  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target : null;
    if (!el) return;
    var m = el.closest('[data-mode]');
    if (m) { setMode(m.getAttribute('data-mode')); return; }
    var b = el.closest('[data-act]');
    if (b && actions[b.getAttribute('data-act')]) {
      haptic('light');
      try { actions[b.getAttribute('data-act')](b, e); } catch (err) { report(err); }
    }
  });
  on('sound', function () {
    setMuted(!muted);
    var b = document.querySelector('[data-act="sound"]');
    if (b) b.classList.toggle('on', muted);
    setBtn('sound', muted ? '🔇' : '🔊', null);
    toast(muted ? 'Sound off' : 'Sound on');
  });

  function fit(canvas, onResize, opts) {
    var ctx = canvas.getContext('2d');
    var st = { canvas: canvas, ctx: ctx, w: 0, h: 0, dpr: 1 };
    function resize() {
      var r = canvas.getBoundingClientRect();
      var w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
      var dpr = Math.min(window.devicePixelRatio || 1, 3);
      if (w === st.w && h === st.h && dpr === st.dpr) return;
      var snap = null, oldDpr = st.dpr;
      if (opts && opts.preserve && st.w > 1 && canvas.width > 1) {
        try {
          snap = document.createElement('canvas');
          snap.width = canvas.width; snap.height = canvas.height;
          var sctx = snap.getContext('2d');
          if (sctx) sctx.drawImage(canvas, 0, 0); else snap = null;
        } catch (e) { snap = null; }
      }
      st.w = w; st.h = h; st.dpr = dpr;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (snap) { try { ctx.drawImage(snap, 0, 0, snap.width / oldDpr, snap.height / oldDpr); } catch (e) { /* ignore */ } }
      }
      if (onResize) onResize(st);
    }
    st.resize = resize;
    resize();
    window.addEventListener('resize', resize);
    if (window.ResizeObserver) { try { new ResizeObserver(function () { resize(); }).observe(canvas); } catch (e) { /* ignore */ } }
    return st;
  }
  function pos(e, el) {
    var r = el.getBoundingClientRect();
    return { x: (e.clientX || 0) - r.left, y: (e.clientY || 0) - r.top };
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function tabs(root, initial, onChange) {
    var scope = root || document;
    function show(name) {
      var ts = scope.querySelectorAll('.pp-tab[data-tab]');
      for (var i = 0; i < ts.length; i++) ts[i].classList.toggle('active', ts[i].getAttribute('data-tab') === name);
      var ps = scope.querySelectorAll('.pp-panel');
      for (var j = 0; j < ps.length; j++) ps[j].classList.toggle('active', ps[j].id.split('-').pop() === name);
      if (onChange) onChange(name);
    }
    scope.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('.pp-tab[data-tab]') : null;
      if (t) { haptic('light'); show(t.getAttribute('data-tab')); }
    });
    show(initial);
    return show;
  }

  window.PPKit = {
    cfg: CFG, store: store, haptic: haptic, toast: toast, report: report,
    sfx: { tone: tone, noise: noise, chime: chime },
    audio: audio,
    audioOut: function () { audio(); return master; },
    noiseBuffer: function () { var a = audio(); return a ? noiseBuffer(a) : null; },
    setMuted: setMuted, isMuted: function () { return muted; },
    theme: function () { return theme; }, onTheme: function (fn) { themeFns.push(fn); },
    mode: function () { return currentMode; }, onMode: function (fn) { modeFns.push(fn); }, setMode: setMode,
    fit: fit, pos: pos, on: on, setBtn: setBtn, rgba: rgba, clamp: clamp, tabs: tabs
  };

  try { if (bridge && bridge.theme && typeof bridge.theme.get === 'function') applyTheme(bridge.theme.get()); } catch (e) { report(e); }
  try { if (bridge && bridge.layout && typeof bridge.layout.get === 'function') applyLayout(bridge.layout.get()); } catch (e) { report(e); }
  setMode('Classic', true);
})();
