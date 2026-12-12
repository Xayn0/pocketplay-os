/**
 * Plain-JS runtimes embedded verbatim into generated toy documents.
 *
 * Each export is a `String.raw` literal with no interpolation, so the code
 * below is exactly what runs inside the sandboxed iframe. Constraints:
 *  - ES2017-level syntax, no modules, no backticks or template placeholders.
 *  - Never touch web storage, cookies, dynamic code evaluation, or the
 *    embedding window; persist through window.PocketPlay.storage only.
 */

/** Shared PocketPlay kit: bridge, storage fallback, audio, theme, layout, modes. */
export const RUNTIME_JS = String.raw`(function () {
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
})();`;

/** Arcade engine with composable mashup mechanics. */
export const ARCADE_JS = String.raw`(function () {
  var K = window.PPKit;
  if (!K) return;
  try {
  var C = K.cfg;
  var G = C.game || { primary: 'dodger', mechanics: ['dodger'], powerups: false, hint: '' };
  var P = G.primary;
  var M = {};
  G.mechanics.forEach(function (m) { M[m] = true; });
  var RUNNER = P === 'dodger' && M['gravity-flip'];
  var FOLLOW = (P === 'dodger' && !RUNNER) || P === 'shooter' || P === 'brick-breaker';
  var clamp = K.clamp;

  var W = 1, H = 1, S = 1;
  var state = 'ready', score = 0, best = 0, combo = 0, comboT = 0, lives = 3, level = 1, clock = 0, shake = 0, gdir = 1, shots = 0, tailLen = 0;
  var timers = {};
  var player = { x: 0, y: 0, vy: 0, r: 14, w: 90, h: 14, inv: 0, shield: 0 };
  var hazards = [], targets = [], bullets = [], stones = [], particles = [], powers = [], floaters = [], stars = [], history = [], rocks = [];
  var ball = null, snake = null, sling = null;
  var fx = { double: 0, slow: 0 };
  var pointer = { down: false, x: null, y: null, sx: 0, sy: 0, aim: false, consumed: false };
  var keys = {};

  var canvas = document.getElementById('pp-canvas');
  var view = K.fit(canvas, function (s) { W = s.w; H = s.h; layout(); });
  var ctx = view.ctx;

  K.store.get('best').then(function (v) { best = Number(v) || 0; });

  function T() { return K.theme(); }
  function md() { return K.mode(); }
  function spd() { return C.speed * md().speed * (fx.slow > 0 ? 0.5 : 1); }
  function grav() { return C.gravity * md().gravity; }
  function diff() { return md().difficulty * (1 + (level - 1) * 0.08); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function d2(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
  function circleHit(a, b) { var r = (a.r || 0) + (b.r || 0); return d2(a.x, a.y, b.x, b.y) < r * r; }
  function circleRect(c, r) { var nx = clamp(c.x, r.x, r.x + r.w), ny = clamp(c.y, r.y, r.y + r.h); return d2(c.x, c.y, nx, ny) < c.r * c.r; }
  function rectRect(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
  function overlaps(c, o) { return o.w != null ? circleRect(c, o) : circleHit(c, o); }
  function playerBody() {
    if (P === 'brick-breaker') return { x: player.x - player.w / 2, y: player.y - player.h / 2, w: player.w, h: player.h };
    return { x: player.x, y: player.y, r: player.r * 0.85 };
  }
  function hitsPlayer(o) {
    var pb = playerBody();
    if (pb.w != null) return o.w != null ? rectRect(o, pb) : circleRect(o, pb);
    return o.w != null ? circleRect(pb, o) : circleHit(pb, o);
  }
  function baseY() { return gdir > 0 ? H - 70 * S : 70 * S; }
  function groundY() { return H - 28 * S; }

  function layout() {
    S = clamp(Math.min(W, H * 0.75) / 420, 0.55, 1.8);
    if (P !== 'snake') player.r = 14 * S;
    if (P === 'flappy') { player.x = W * 0.28; if (state !== 'play') player.y = H * 0.45; }
    else if (P === 'slingshot') { sling = { x: W * 0.18, y: H * 0.68 }; player.x = sling.x; player.y = sling.y; }
    else if (P === 'brick-breaker') {
      player.w = clamp(W * 0.24, 60, 170) * (md().forgiving ? 1.3 : 1);
      player.h = 14 * S; player.y = H - 40 * S;
      if (!player.x) player.x = W / 2;
    } else if (RUNNER) {
      player.x = W * 0.25;
      if (state !== 'play') player.y = H - 30 * S - player.r;
    } else if (P !== 'snake') {
      if (!player.x || state !== 'play') player.x = W / 2;
      player.y = baseY();
    }
    if (snake && state !== 'play') initSnake();
    if (!stars.length) for (var i = 0; i < 70; i++) stars.push({ x: Math.random(), y: Math.random(), z: rand(0.2, 1) });
  }

  function reset() {
    score = 0; combo = 0; comboT = 0; level = 1; lives = 3; clock = 0; gdir = 1; tailLen = 0;
    hazards = []; targets = []; bullets = []; stones = []; particles = []; powers = []; floaters = []; history = []; rocks = [];
    fx.double = 0; fx.slow = 0; player.inv = 0; player.shield = 0; player.vy = 0; player.x = 0;
    timers = { hazard: 1.2, target: 2.5, power: 7, enemy: 2.5, fire: 0, rock: 3, drop: 2 };
    ball = null; snake = null;
    state = 'ready';
    layout();
    if (P === 'snake') { initSnake(); if (M.obstacles) placeRocks(); }
    if (P === 'brick-breaker' || M['brick-breaker']) { initBricks(); resetBall(); }
    if (P === 'slingshot') initSlingLevel();
  }

  // ----- bricks & ball -----
  function initBricks() {
    targets = targets.filter(function (t) { return t.kind !== 'brick'; });
    var cols = clamp(Math.floor(W / (58 * S)), 4, 12), rowsN = P === 'brick-breaker' ? 4 + Math.min(4, level) : 3;
    var gap = 4 * S, top = 52 * S, bw = (W - gap * (cols + 1)) / cols, bh = 16 * S;
    for (var r = 0; r < rowsN; r++) for (var c = 0; c < cols; c++) {
      targets.push({ kind: 'brick', x: gap + c * (bw + gap), y: top + r * (bh + gap), w: bw, h: bh, hp: r < Math.round(diff()) - 1 ? 2 : 1, row: r });
    }
  }
  function paddleTop() { return { x: player.x, y: P === 'brick-breaker' ? player.y - player.h / 2 : player.y - player.r }; }
  function resetBall() { var p = paddleTop(); ball = { x: p.x, y: p.y - 10 * S, vx: 0, vy: 0, r: 7 * S, stuck: true }; }
  function launchBall() {
    if (!ball || !ball.stuck) return;
    var a = rand(-0.5, 0.5) - Math.PI / 2;
    ball.vx = Math.cos(a) * 300 * S; ball.vy = Math.sin(a) * 300 * S; ball.stuck = false;
    K.sfx.tone(520, 0.08, 'square', 0.12);
  }
  function damageBrick(t) {
    t.hp -= 1;
    burst(t.x + t.w / 2, t.y + t.h / 2, t.row % 2 ? T().secondary : T().primary, 8);
    if (t.hp > 0) { K.sfx.tone(300, 0.05, 'square', 0.08); return; }
    var i = targets.indexOf(t);
    if (i >= 0) targets.splice(i, 1);
    addScore(P === 'brick-breaker' ? 10 : 5, t.x + t.w / 2, t.y);
    if (G.powerups && Math.random() < 0.15) spawnPower(t.x + t.w / 2, t.y);
    if (!targets.some(function (b) { return b.kind === 'brick'; })) {
      levelUp();
      initBricks();
      if (P === 'brick-breaker') resetBall();
    }
  }
  function updateBall(gt) {
    if (!ball) return;
    if (ball.stuck) { var pt = paddleTop(); ball.x = pt.x; ball.y = pt.y - ball.r - 2; return; }
    var target = 340 * S * (1 + 0.05 * (level - 1)) * md().difficulty;
    var sp = Math.hypot(ball.vx, ball.vy) || 1;
    ball.vx *= target / sp; ball.vy *= target / sp;
    ball.x += ball.vx * gt; ball.y += ball.vy * gt;
    if (ball.x < ball.r) { ball.x = ball.r; ball.vx = Math.abs(ball.vx); }
    if (ball.x > W - ball.r) { ball.x = W - ball.r; ball.vx = -Math.abs(ball.vx); }
    if (ball.y < ball.r) { ball.y = ball.r; ball.vy = Math.abs(ball.vy); }
    var pb = playerBody();
    var hitP = pb.w != null ? circleRect(ball, pb) : circleHit(ball, pb);
    if (hitP && ball.vy > 0) {
      var half = pb.w != null ? pb.w / 2 : pb.r;
      var off = clamp((ball.x - player.x) / half, -1, 1), a = -Math.PI / 2 + off * 1.05, s = Math.hypot(ball.vx, ball.vy);
      ball.vx = Math.cos(a) * s; ball.vy = Math.sin(a) * s;
      K.sfx.tone(440 + Math.abs(off) * 220, 0.06, 'square', 0.1);
      K.haptic('light');
    }
    for (var i = 0; i < targets.length; i++) {
      var t = targets[i];
      if (t.kind !== 'brick' || !circleRect(ball, t)) continue;
      var cx = clamp(ball.x, t.x, t.x + t.w), cy = clamp(ball.y, t.y, t.y + t.h);
      if (Math.abs(ball.x - cx) > Math.abs(ball.y - cy)) ball.vx *= -1; else ball.vy *= -1;
      damageBrick(t);
      break;
    }
    if (ball.y > H + ball.r) {
      if (P === 'brick-breaker') { hurt(true); if (state === 'play') resetBall(); }
      else { ball.y = H - ball.r; ball.vy = -Math.abs(ball.vy); }
    }
  }

  // ----- snake -----
  function initSnake() {
    var cell = Math.max(14, Math.floor(Math.min(W, H) / 18));
    var cols = Math.max(8, Math.floor(W / cell)), rows = Math.max(8, Math.floor(H / cell));
    var cx = Math.floor(cols / 2), cy = Math.floor(rows / 2);
    snake = {
      cell: cell, cols: cols, rows: rows, ox: (W - cols * cell) / 2, oy: (H - rows * cell) / 2,
      body: [{ c: cx, r: cy }, { c: cx - 1, r: cy }, { c: cx - 2, r: cy }],
      dir: { c: 1, r: 0 }, next: { c: 1, r: 0 }, t: 0, grow: 0, food: null
    };
    placeFood();
    syncHead();
  }
  function cellFree(c, r) {
    if (snake.body.some(function (b) { return b.c === c && b.r === r; })) return false;
    if (snake.food && snake.food.c === c && snake.food.r === r) return false;
    return !rocks.some(function (k) { return k.c === c && k.r === r; });
  }
  function randomFreeCell() {
    for (var i = 0; i < 300; i++) {
      var c = Math.floor(Math.random() * snake.cols), r = Math.floor(Math.random() * snake.rows);
      if (cellFree(c, r)) return { c: c, r: r };
    }
    return { c: 0, r: 0 };
  }
  function placeFood() { snake.food = null; snake.food = randomFreeCell(); }
  function placeRocks() {
    var n = Math.round((5 + level * 2) * md().difficulty), head = snake.body[0];
    for (var i = 0; i < n; i++) {
      var p = randomFreeCell();
      if (Math.abs(p.r - head.r) <= 1 && Math.abs(p.c - head.c) < 6) continue;
      rocks.push(p);
    }
  }
  function cellCenter(c, r) { return { x: snake.ox + (c + 0.5) * snake.cell, y: snake.oy + (r + 0.5) * snake.cell }; }
  function syncHead() { var h = cellCenter(snake.body[0].c, snake.body[0].r); player.x = h.x; player.y = h.y; player.r = snake.cell * 0.42; }
  function turn(dc, dr) {
    if (!snake) return;
    if (dc === -snake.dir.c && dr === -snake.dir.r) return;
    snake.next = { c: dc, r: dr };
  }
  function stepSnake() {
    snake.dir = snake.next;
    var h = snake.body[0], nc = h.c + snake.dir.c, nr = h.r + snake.dir.r;
    if (nc < 0 || nr < 0 || nc >= snake.cols || nr >= snake.rows) {
      if (!md().forgiving) hurt(true);
      nc = (nc + snake.cols) % snake.cols; nr = (nr + snake.rows) % snake.rows;
      if (state !== 'play') return;
    }
    for (var i = 0; i < snake.body.length - 1; i++) {
      if (snake.body[i].c === nc && snake.body[i].r === nr) { snake.body = snake.body.slice(0, Math.max(3, i)); hurt(true); break; }
    }
    if (state !== 'play') return;
    for (var k = 0; k < rocks.length; k++) {
      if (rocks[k].c === nc && rocks[k].r === nr) { rocks.splice(k, 1); hurt(true); break; }
    }
    if (state !== 'play') return;
    snake.body.unshift({ c: nc, r: nr });
    if (snake.food && nc === snake.food.c && nr === snake.food.r) {
      snake.grow += 2;
      var fc = cellCenter(nc, nr);
      addScore(10, fc.x, fc.y);
      burst(fc.x, fc.y, T().primary, 10);
      placeFood();
      if (score >= level * 80) levelUp();
    }
    if (snake.grow > 0) snake.grow--; else snake.body.pop();
    syncHead();
  }

  // ----- slingshot -----
  function initSlingLevel() {
    targets = targets.filter(function (t) { return t.kind === 'brick'; });
    shots = 4 + Math.ceil(3 / md().difficulty);
    var ground = groundY(), n = 2 + Math.min(4, level);
    for (var i = 0; i < n; i++) {
      var x = W * 0.56 + (n > 1 ? i / (n - 1) : 0.5) * W * 0.36, h = rand(40, 110) * S;
      targets.push({ kind: 'block', x: x - 9 * S, y: ground - h, w: 18 * S, h: h, hp: 1 });
      targets.push({ kind: 'target', x: x, y: ground - h - 14 * S, r: 13 * S, vy: 0, hp: 1, bob: level > 2 ? rand(0, 6) : 0 });
    }
  }
  function updateSlingTargets(gt) {
    var g = groundY();
    targets.forEach(function (t) {
      if (t.kind !== 'target' || P !== 'slingshot') return;
      var support = t.y + t.r >= g - 0.5 || targets.some(function (b) {
        return b.kind === 'block' && t.x > b.x - t.r * 0.6 && t.x < b.x + b.w + t.r * 0.6 && Math.abs(t.y + t.r - b.y) < 3;
      });
      if (support) { t.vy = 0; return; }
      t.vy += 900 * S * grav() * gt;
      t.y += t.vy * gt;
      var landing = g;
      targets.forEach(function (b) { if (b.kind === 'block' && t.x > b.x - t.r * 0.6 && t.x < b.x + b.w + t.r * 0.6 && b.y >= t.y) landing = Math.min(landing, b.y); });
      if (t.y + t.r >= landing) {
        t.y = landing - t.r;
        if (t.vy > 420 * S) { t.dead = true; burst(t.x, t.y, T().secondary, 16); addScore(20, t.x, t.y); }
        t.vy = 0;
      }
    });
    targets = targets.filter(function (t) { return !t.dead; });
  }
  function checkSlingLevel() {
    if (!targets.some(function (t) { return t.kind === 'target'; })) {
      addScore(shots * 10, W / 2, H / 3, true);
      levelUp();
      stones = [];
      initSlingLevel();
      return;
    }
    if (shots <= 0 && stones.length === 0) {
      if (md().forgiving) { shots = 3; K.toast('+3 stones'); } else gameOver();
    }
  }
  function launch(fromX, fromY, dx, dy) {
    var max = 120 * S, len = Math.hypot(dx, dy);
    if (len < 8) return false;
    if (len > max) { dx *= max / len; dy *= max / len; }
    stones.push({ x: fromX, y: fromY, vx: dx * 7.5, vy: dy * 7.5, r: 8 * S, life: 6, hits: 0 });
    K.sfx.tone(300, 0.18, 'triangle', 0.18, 900);
    K.haptic('medium');
    return true;
  }
  function canSling() { return P === 'slingshot' ? shots > 0 : (M.slingshot && P !== 'snake'); }
  function slingRelease(p) {
    var dx = pointer.sx - p.x, dy = pointer.sy - p.y;
    if (P === 'slingshot') { if (shots > 0 && launch(sling.x, sling.y, dx, dy)) shots--; }
    else launch(player.x, player.y, dx, dy);
  }

  // ----- spawning -----
  function every(name, interval, gt) {
    if (timers[name] == null) timers[name] = interval;
    timers[name] -= gt;
    if (timers[name] <= 0) { timers[name] = interval * rand(0.8, 1.2); return true; }
    return false;
  }
  function spawnPipes() {
    var gap = clamp(200 * S / Math.sqrt(diff()), 120 * S, 260 * S) * (md().forgiving ? 1.25 : 1);
    var gy = rand(H * 0.2 + gap / 2, H * 0.8 - gap / 2), w = 56 * S;
    hazards.push({ kind: 'pipe', x: W + 10, y: -20, w: w, h: gy - gap / 2 + 20, vx: -170 * S, vy: 0, gate: true });
    hazards.push({ kind: 'pipe', x: W + 10, y: gy + gap / 2, w: w, h: H - gy - gap / 2 + 20, vx: -170 * S, vy: 0 });
    if (M.slingshot) targets.push({ kind: 'target', x: W + w + 110 * S, y: rand(H * 0.15, H * 0.85), r: 14 * S, vx: -170 * S, vy: 0, hp: 1 });
    if (Math.random() < 0.5) targets.push({ kind: 'gem', x: W + w / 2 + 10, y: gy, r: 9 * S, vx: -170 * S, vy: 0 });
  }
  function spawnSpike() {
    var floor = Math.random() < 0.5, h = rand(26, 46) * S, w = rand(22, 40) * S;
    hazards.push({ kind: 'spike', x: W + 10, y: floor ? H - 30 * S - h : 30 * S, w: w, h: h, vx: -(230 + level * 10) * S, vy: 0, floor: floor, gate: true });
  }
  function spawnMeteor() {
    var fromTop = RUNNER ? Math.random() < 0.5 : gdir > 0, r = rand(9, 20) * S;
    hazards.push({ kind: 'meteor', x: rand(r, W - r), y: fromTop ? -r : H + r, r: r, vx: rand(-30, 30) * S, vy: (fromTop ? 1 : -1) * rand(170, 260) * S, spin: rand(-3, 3), dodge: P === 'dodger' });
  }
  function spawnEnemy() {
    hazards.push({ kind: 'enemy', x: rand(24 * S, W - 24 * S), y: -20 * S, r: 15 * S, vx: 0, vy: (60 + level * 6) * S, hp: 1 + Math.floor(level / 3), sway: rand(0, 6) });
  }
  function spawnDrone() {
    if (P === 'flappy' || RUNNER) hazards.push({ kind: 'enemy', x: W + 20, y: rand(H * 0.15, H * 0.85), r: 14 * S, vx: -130 * S, vy: 0, hp: 1, sway: 0 });
    else if (P === 'snake') { var left = Math.random() < 0.5; hazards.push({ kind: 'enemy', x: left ? -20 : W + 20, y: rand(H * 0.1, H * 0.9), r: 12 * S, vx: (left ? 1 : -1) * 80 * S, vy: 0, hp: 1 }); }
    else spawnEnemy();
  }
  function spawnGem() {
    if (P === 'flappy' || RUNNER) targets.push({ kind: 'gem', x: W + 20, y: rand(H * 0.2, H * 0.8), r: 9 * S, vx: -200 * S, vy: 0 });
    else targets.push({ kind: 'gem', x: rand(20, W - 20), y: gdir > 0 ? -12 : H + 12, r: 9 * S, vx: 0, vy: gdir * 140 * S });
  }
  function spawnFloatTarget() {
    var left = Math.random() < 0.5;
    targets.push({ kind: 'target', x: left ? -20 : W + 20, y: gdir > 0 ? rand(H * 0.12, H * 0.45) : rand(H * 0.55, H * 0.88), r: 14 * S, vx: (left ? 1 : -1) * 90 * S, vy: 0, hp: 1 });
  }
  function spawnRock() {
    if (P === 'flappy' || RUNNER) hazards.push({ kind: 'rock', x: W + 30, y: rand(H * 0.15, H * 0.85), r: rand(12, 22) * S, vx: -120 * S, vy: 0, hp: 2, spin: rand(-2, 2) });
    else hazards.push({ kind: 'rock', x: rand(30, W - 30), y: gdir > 0 ? -30 : H + 30, r: rand(18, 26) * S, vx: 0, vy: gdir * 90 * S, hp: 3, spin: rand(-2, 2) });
  }
  function spawnPower(x, y) {
    var kinds = ['shield', 'double', 'slow'], kind = kinds[Math.floor(Math.random() * kinds.length)];
    var o = { kind: kind, r: 12 * S, life: 10 };
    if (x != null) { o.x = x; o.y = y; o.vx = 0; o.vy = 110 * S; }
    else if (P === 'flappy' || RUNNER) { o.x = W + 20; o.y = rand(H * 0.2, H * 0.8); o.vx = -150 * S; o.vy = 0; }
    else if (P === 'snake' && snake) { var cpos = randomFreeCell(), cc = cellCenter(cpos.c, cpos.r); o.x = cc.x; o.y = cc.y; o.vx = 0; o.vy = 0; }
    else if (P === 'slingshot') { o.x = rand(W * 0.4, W * 0.9); o.y = rand(H * 0.15, H * 0.4); o.vx = 0; o.vy = 0; }
    else { o.x = rand(20, W - 20); o.y = gdir > 0 ? -12 : H + 12; o.vx = 0; o.vy = gdir * 120 * S; }
    powers.push(o);
  }
  function dropBomb() {
    var bs = targets.filter(function (t) { return t.kind === 'brick'; });
    if (!bs.length) return spawnMeteor();
    var b = bs[Math.floor(Math.random() * bs.length)];
    hazards.push({ kind: 'bomb', x: b.x + b.w / 2, y: b.y + b.h, r: 6 * S, vx: 0, vy: 200 * S });
  }
  function spawn(gt) {
    var d = diff();
    if (P === 'flappy' && every('hazard', 1.65 / Math.sqrt(d), gt)) spawnPipes();
    if (P === 'dodger') {
      if (RUNNER) { if (every('hazard', 1.25 / Math.sqrt(d), gt)) spawnSpike(); }
      else if (every('hazard', 0.75 / d, gt)) spawnMeteor();
      if (every('target', 1.6, gt)) spawnGem();
    }
    if (P === 'shooter' && every('enemy', 1.05 / d, gt)) spawnEnemy();
    if (M.dodger && P !== 'dodger' && every('drop', 1.4 / d, gt)) { if (P === 'brick-breaker') dropBomb(); else spawnMeteor(); }
    if (RUNNER && M.dodger && every('drop', 2.4 / d, gt)) spawnMeteor();
    if (M.shooter && P !== 'shooter' && P !== 'brick-breaker' && P !== 'slingshot' && every('enemy', 2.2 / d, gt)) spawnDrone();
    if (M.slingshot && P !== 'slingshot' && P !== 'flappy' && every('target', 2.6, gt)) spawnFloatTarget();
    if (M.obstacles && P !== 'snake' && every('rock', 2.8 / d, gt)) spawnRock();
    if (G.powerups && every('power', 9, gt)) spawnPower();
  }

  // ----- player -----
  function flap() {
    player.vy = -gdir * 430 * S * (0.65 + 0.35 * Math.sqrt(Math.max(0.05, grav())));
    K.sfx.tone(520, 0.09, 'triangle', 0.12, 780);
    K.haptic('light');
    puff(player.x - player.r, player.y, 4);
  }
  function flip() {
    gdir *= -1;
    K.sfx.tone(gdir > 0 ? 600 : 300, 0.14, 'sine', 0.16, gdir > 0 ? 260 : 900);
    K.haptic('medium');
    puff(player.x, player.y, 8);
  }
  function fire() {
    var sp = 620 * S, vx = 0, vy = -gdir * sp;
    if (P === 'flappy' || RUNNER) { vx = sp; vy = 0; }
    if (P === 'snake' && snake) { vx = snake.dir.c * sp; vy = snake.dir.r * sp; }
    if (P === 'brick-breaker') {
      bullets.push({ x: player.x - player.w * 0.4, y: player.y, vx: 0, vy: -sp, r: 3 * S });
      bullets.push({ x: player.x + player.w * 0.4, y: player.y, vx: 0, vy: -sp, r: 3 * S });
    } else bullets.push({ x: player.x, y: player.y, vx: vx, vy: vy, r: 3.5 * S });
    K.sfx.tone(880, 0.05, 'square', 0.05, 440);
  }
  function autoFire(gt) {
    if (!(P === 'shooter' || (M.shooter && P !== 'slingshot'))) return;
    timers.fire = (timers.fire || 0) - gt;
    if (timers.fire > 0) return;
    timers.fire = P === 'brick-breaker' ? 0.6 : 0.3;
    fire();
  }
  function action() {
    if (state !== 'play') return;
    if (P === 'flappy') return flap();
    if (RUNNER) return flip();
    if ((P === 'dodger' || P === 'shooter') && M.flappy) return flap();
    if (ball && ball.stuck) return launchBall();
    if (P === 'shooter') return fire();
    if (M['gravity-flip']) return flip();
  }
  function actsOnDown() { return P === 'flappy' || RUNNER || ((P === 'dodger' || P === 'shooter') && M.flappy); }

  function updatePlayer(dt, gt) {
    if (P === 'snake' || P === 'slingshot') return;
    var flyer = P === 'flappy' || (M.flappy && (P === 'dodger' || P === 'shooter') && !RUNNER);
    if (FOLLOW) {
      var kx = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0);
      if (kx) { player.x += kx * 420 * S * dt; pointer.x = null; }
      else if (pointer.x != null && !pointer.aim) player.x += (pointer.x - player.x) * Math.min(1, dt * 14);
      var half = P === 'brick-breaker' ? player.w / 2 : player.r;
      player.x = clamp(player.x, half, W - half);
    }
    if (flyer) {
      player.vy = clamp(player.vy + 1500 * S * grav() * gdir * gt, -900 * S, 900 * S);
      player.y += player.vy * gt;
      var top = player.r, bot = H - player.r;
      if (player.y > bot || player.y < top) {
        var onFloorSide = (gdir > 0 && player.y > bot) || (gdir < 0 && player.y < top);
        player.y = clamp(player.y, top, bot);
        if (P === 'flappy' && onFloorSide && !md().forgiving) { hurt(false); player.vy = -gdir * 380 * S; }
        else player.vy = 0;
      }
    } else if (RUNNER) {
      player.x = W * 0.25;
      player.vy += 2600 * S * Math.max(0.2, grav()) * gdir * gt;
      player.y += player.vy * gt;
      var floor = H - 30 * S - player.r, ceil = 30 * S + player.r;
      if (player.y > floor) { player.y = floor; player.vy = 0; }
      if (player.y < ceil) { player.y = ceil; player.vy = 0; }
    } else if (P !== 'flappy') {
      player.y += (baseY() - player.y) * Math.min(1, dt * 10);
    }
    if (M.snake) { history.unshift({ x: player.x, y: player.y }); if (history.length > 600) history.length = 600; }
  }

  // ----- scoring & damage -----
  function addScore(n, x, y, quiet) {
    if (!quiet) { combo = comboT > 0 ? combo + 1 : 1; comboT = 1.8; }
    var mult = Math.min(5, 1 + Math.floor(combo / 4)) * (fx.double > 0 ? 2 : 1) * (1 + tailLen * 0.05);
    var gain = Math.max(1, Math.round(n * mult));
    score += gain;
    if (x != null) floaters.push({ x: x, y: y, text: '+' + gain, life: 0.9 });
    if (!quiet) { K.sfx.tone(600 + Math.min(combo, 12) * 40, 0.07, 'triangle', 0.1); K.haptic('light'); }
    if ((P === 'flappy' || P === 'dodger' || P === 'shooter') && score >= level * 40) levelUp();
  }
  function levelUp() {
    level++;
    K.toast('Level ' + level + '!');
    [523, 659, 784].forEach(function (f, i) { setTimeout(function () { K.sfx.tone(f, 0.12, 'triangle', 0.12); }, i * 90); });
    if (P === 'snake' && M.obstacles && snake) placeRocks();
  }
  function hurt(force) {
    if (state !== 'play') return;
    if (!force && player.inv > 0) return;
    if (player.shield > 0) {
      player.shield = 0; player.inv = 1;
      K.sfx.tone(300, 0.15, 'triangle', 0.15);
      burst(player.x, player.y, T().primary, 16);
      return;
    }
    combo = 0; comboT = 0; shake = 10; player.inv = 1.2;
    K.haptic('heavy');
    K.sfx.tone(180, 0.3, 'sawtooth', 0.16, 60);
    burst(player.x, player.y, T().secondary, 22);
    if (md().forgiving) { score = Math.max(0, score - 5); return; }
    lives -= 1;
    if (lives <= 0) gameOver();
  }
  function gameOver() {
    state = 'over';
    pointer.aim = false;
    K.setBtn('pause', '▶', 'Play');
    if (score > best) {
      best = score;
      K.store.set('best', best);
      K.toast('New best: ' + best + '!');
      K.sfx.chime();
    } else K.sfx.tone(220, 0.5, 'triangle', 0.15, 110);
  }
  function start() {
    state = 'play';
    K.audio();
    K.setBtn('pause', '⏸', 'Pause');
    if (ball && ball.stuck && P !== 'brick-breaker') launchBall();
  }
  function togglePause() {
    if (state === 'play') { state = 'paused'; K.setBtn('pause', '▶', 'Resume'); }
    else if (state === 'paused') { state = 'play'; K.setBtn('pause', '⏸', 'Pause'); }
    else { if (state === 'over') reset(); start(); }
  }

  // ----- projectiles -----
  function projectileHit(p, power) {
    for (var i = hazards.length - 1; i >= 0; i--) {
      var h = hazards[i];
      if (!overlaps(p, h)) continue;
      if (h.kind === 'pipe' || h.kind === 'spike') return true;
      h.hp = (h.hp || 1) - power;
      if (h.hp <= 0) {
        hazards.splice(i, 1);
        burst(h.x, h.y, T().secondary, 14);
        addScore(h.kind === 'enemy' ? 10 : 3, h.x, h.y);
        if (h.kind === 'enemy' && Math.random() < 0.3) targets.push({ kind: 'gem', x: h.x, y: h.y, r: 9 * S, vx: 0, vy: gdir * 90 * S });
      } else burst(h.x, h.y, T().text, 4);
      return true;
    }
    for (var j = targets.length - 1; j >= 0; j--) {
      var t = targets[j];
      if (t.kind === 'gem' || !overlaps(p, t)) continue;
      if (t.kind === 'brick') { damageBrick(t); return true; }
      targets.splice(j, 1);
      burst(t.x + (t.w || 0) / 2, t.y + (t.h || 0) / 2, t.kind === 'target' ? T().primary : T().text, 14);
      addScore(t.kind === 'target' ? 15 : 5, t.x, t.y);
      if (t.kind === 'target') tailLen = Math.min(30, tailLen + 1);
      return true;
    }
    if (P === 'snake' && snake) {
      var c = Math.floor((p.x - snake.ox) / snake.cell), r = Math.floor((p.y - snake.oy) / snake.cell);
      for (var k = 0; k < rocks.length; k++) {
        if (rocks[k].c === c && rocks[k].r === r) { var rc = cellCenter(c, r); rocks.splice(k, 1); burst(rc.x, rc.y, T().text, 10); addScore(3, rc.x, rc.y); return true; }
      }
    }
    return false;
  }
  function updateBullets(gt) {
    for (var i = bullets.length - 1; i >= 0; i--) {
      var b = bullets[i];
      b.x += b.vx * gt; b.y += b.vy * gt;
      if (b.x < -20 || b.x > W + 20 || b.y < -20 || b.y > H + 20 || projectileHit(b, 1)) bullets.splice(i, 1);
    }
  }
  function updateStones(gt) {
    var g = groundY();
    for (var i = stones.length - 1; i >= 0; i--) {
      var s = stones[i];
      s.vy += 900 * S * grav() * gdir * gt;
      s.x += s.vx * gt; s.y += s.vy * gt; s.life -= gt;
      if (P === 'slingshot' && s.y > g - s.r) { s.y = g - s.r; s.vy *= -0.4; s.vx *= 0.75; }
      if (projectileHit(s, 2)) { s.vx *= 0.55; s.vy *= 0.55; s.hits++; }
      var slow = P === 'slingshot' && Math.abs(s.vx) < 15 * S && Math.abs(s.vy) < 40 * S && s.y >= g - s.r - 1;
      if (s.life <= 0 || s.hits > 3 || slow || s.x < -60 || s.x > W + 60 || s.y > H + 80 || s.y < -400) stones.splice(i, 1);
    }
  }

  // ----- world -----
  function moveList(list, gt) {
    for (var i = 0; i < list.length; i++) {
      var o = list[i];
      o.x += (o.vx || 0) * gt; o.y += (o.vy || 0) * gt;
      if (o.sway) o.x += Math.sin(clock * 2 + o.sway) * 40 * S * gt;
      if (o.bob) o.y += Math.sin(clock * 3 + o.bob) * 24 * S * gt;
      if (o.life != null) o.life -= gt;
    }
  }
  function offscreen(o, pad) {
    var w = o.w || 0, h = o.h || 0, r = o.r || 0;
    return o.x + w + r < -pad || o.x - r > W + pad || o.y + h + r < -pad || o.y - r > H + pad;
  }
  function collide() {
    for (var i = hazards.length - 1; i >= 0; i--) {
      var h = hazards[i];
      if (h.gate && !h.passed && h.x + (h.w || 0) < player.x - player.r) { h.passed = true; addScore(1, player.x, player.y - 30 * S); }
      if (player.inv <= 0 && hitsPlayer(h)) {
        hurt(false);
        if (h.kind !== 'pipe' && h.kind !== 'spike') { burst(h.x, h.y, T().secondary, 12); hazards.splice(i, 1); }
        continue;
      }
      if (M.snake && tailLen > 0) {
        for (var s = 1; s <= tailLen; s++) {
          var seg = history[s * 8];
          if (seg && overlaps({ x: seg.x, y: seg.y, r: player.r * 0.6 }, h)) { tailLen = s - 1; burst(seg.x, seg.y, T().primary, 8); K.sfx.tone(240, 0.1, 'square', 0.08); break; }
        }
      }
      if (offscreen(h, 60)) {
        if (h.dodge && !h.hitPlayer) addScore(1, null, null, true);
        hazards.splice(i, 1);
      }
    }
    for (var j = targets.length - 1; j >= 0; j--) {
      var t = targets[j];
      if ((t.kind === 'gem' || (t.kind === 'target' && P !== 'slingshot')) && hitsPlayer(t)) {
        targets.splice(j, 1);
        burst(t.x, t.y, T().primary, 10);
        addScore(t.kind === 'gem' ? 5 : 10, t.x, t.y);
        if (M.snake) tailLen = Math.min(30, tailLen + 1);
        continue;
      }
      if (t.kind !== 'brick' && t.kind !== 'block' && !(P === 'slingshot' && t.kind === 'target') && offscreen(t, 80)) targets.splice(j, 1);
    }
    for (var k = powers.length - 1; k >= 0; k--) {
      var pw = powers[k];
      if (hitsPlayer(pw)) {
        powers.splice(k, 1);
        if (pw.kind === 'shield') player.shield = 1;
        if (pw.kind === 'double') fx.double = 8;
        if (pw.kind === 'slow') fx.slow = 5;
        K.toast(pw.kind === 'shield' ? 'Shield up!' : pw.kind === 'double' ? '2× score!' : 'Slow-mo!');
        K.sfx.tone(700, 0.2, 'sine', 0.15, 1400);
        K.haptic('medium');
      } else if (pw.life <= 0 || offscreen(pw, 60)) powers.splice(k, 1);
    }
  }
  function update(dt) {
    var gt = dt * spd();
    clock += gt;
    player.inv = Math.max(0, player.inv - dt);
    fx.double = Math.max(0, fx.double - dt);
    fx.slow = Math.max(0, fx.slow - dt);
    if (comboT > 0) { comboT -= dt; if (comboT <= 0) combo = 0; }
    updatePlayer(dt, gt);
    spawn(gt);
    moveList(hazards, gt); moveList(targets, gt); moveList(powers, gt);
    if (P === 'snake' && snake) {
      snake.t += gt;
      var interval = 0.14 / (0.9 + 0.1 * md().difficulty);
      var guard = 0;
      while (snake.t >= interval && state === 'play' && guard++ < 4) { snake.t -= interval; stepSnake(); }
    }
    if (P === 'slingshot') updateSlingTargets(gt);
    updateBall(gt);
    autoFire(gt);
    updateBullets(gt);
    updateStones(gt);
    if (state === 'play') collide();
    if (state === 'play' && P === 'slingshot') checkSlingLevel();
  }

  // ----- particles -----
  function burst(x, y, color, n) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, v = rand(60, 260) * S;
      particles.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.35, 0.8), max: 0.8, color: color, r: rand(1.5, 3.5) * S });
    }
    if (particles.length > 600) particles.splice(0, particles.length - 600);
  }
  function puff(x, y, n) { burst(x, y, K.rgba(T().text, 0.6), n); }
  function updateParticles(dt) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (var j = floaters.length - 1; j >= 0; j--) {
      floaters[j].y -= 40 * S * dt; floaters[j].life -= dt;
      if (floaters[j].life <= 0) floaters.splice(j, 1);
    }
  }

  // ----- rendering -----
  function roundRect(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function circle(x, y, r, color) { ctx.beginPath(); ctx.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill(); }
  function drawBackground(t, dt) {
    ctx.fillStyle = t.bg;
    ctx.fillRect(0, 0, W, H);
    var g = ctx.createRadialGradient(W * 0.5, H * 0.25, 10, W * 0.5, H * 0.25, Math.max(W, H) * 0.9);
    g.addColorStop(0, K.rgba(t.primary, 0.14));
    g.addColorStop(1, K.rgba(t.bg, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    var horizontal = P === 'flappy' || RUNNER;
    var move = state === 'play' ? dt * spd() : dt * 0.2;
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      if (horizontal) { s.x -= move * 0.08 * s.z; if (s.x < 0) s.x += 1; }
      else { s.y += move * 0.06 * s.z * gdir; if (s.y > 1) s.y -= 1; if (s.y < 0) s.y += 1; }
      ctx.globalAlpha = 0.25 + s.z * 0.5;
      circle(s.x * W, s.y * H, s.z * 1.6 * S, t.text);
    }
    ctx.globalAlpha = 1;
  }
  function drawHazard(h, t) {
    if (h.kind === 'pipe') {
      ctx.fillStyle = t.secondary;
      roundRect(h.x, h.y, h.w, h.h, 8 * S); ctx.fill();
      ctx.fillStyle = K.rgba(t.text, 0.18);
      ctx.fillRect(h.x + h.w * 0.15, h.y, h.w * 0.12, h.h);
      ctx.fillStyle = t.secondary;
      var lipY = h.y > 0 ? h.y : h.y + h.h - 14 * S;
      roundRect(h.x - 5 * S, lipY, h.w + 10 * S, 14 * S, 5 * S); ctx.fill();
    } else if (h.kind === 'spike') {
      ctx.fillStyle = t.secondary;
      var n = Math.max(1, Math.round(h.w / (14 * S))), sw = h.w / n;
      ctx.beginPath();
      for (var i = 0; i < n; i++) {
        if (h.floor) { ctx.moveTo(h.x + i * sw, h.y + h.h); ctx.lineTo(h.x + i * sw + sw / 2, h.y); ctx.lineTo(h.x + (i + 1) * sw, h.y + h.h); }
        else { ctx.moveTo(h.x + i * sw, h.y); ctx.lineTo(h.x + i * sw + sw / 2, h.y + h.h); ctx.lineTo(h.x + (i + 1) * sw, h.y); }
      }
      ctx.fill();
    } else if (h.kind === 'enemy') {
      ctx.save(); ctx.translate(h.x, h.y);
      ctx.fillStyle = t.secondary;
      roundRect(-h.r, -h.r * 0.8, h.r * 2, h.r * 1.6, h.r * 0.5); ctx.fill();
      circle(-h.r * 0.4, -h.r * 0.1, h.r * 0.25, t.bg); circle(h.r * 0.4, -h.r * 0.1, h.r * 0.25, t.bg);
      ctx.fillStyle = t.secondary;
      ctx.fillRect(-h.r, h.r * 0.6, h.r * 0.4, h.r * 0.4); ctx.fillRect(h.r * 0.6, h.r * 0.6, h.r * 0.4, h.r * 0.4);
      ctx.restore();
    } else if (h.kind === 'rock') {
      ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(clock * (h.spin || 0));
      ctx.fillStyle = K.rgba(t.text, 0.45);
      ctx.beginPath();
      for (var k = 0; k < 7; k++) { var a = k / 7 * Math.PI * 2, rr = h.r * (0.8 + ((k * 37) % 5) / 20); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill();
      ctx.restore();
    } else if (h.kind === 'bomb') {
      circle(h.x, h.y, h.r, t.secondary);
      circle(h.x, h.y, h.r * 0.45, t.text);
    } else {
      ctx.fillStyle = K.rgba(t.secondary, 0.25);
      ctx.beginPath(); ctx.moveTo(h.x - h.r * 0.7, h.y); ctx.lineTo(h.x - h.vx * 0.12, h.y - h.vy * 0.12); ctx.lineTo(h.x + h.r * 0.7, h.y); ctx.fill();
      circle(h.x, h.y, h.r, t.secondary);
      circle(h.x - h.r * 0.3, h.y - h.r * 0.25, h.r * 0.35, K.rgba(t.text, 0.25));
    }
  }
  function drawTarget(o, t) {
    if (o.kind === 'brick') {
      ctx.fillStyle = K.rgba(o.row % 2 ? t.secondary : t.primary, o.hp > 1 ? 1 : 0.75);
      roundRect(o.x, o.y, o.w, o.h, 4 * S); ctx.fill();
      ctx.fillStyle = K.rgba(t.text, 0.18); ctx.fillRect(o.x + 3, o.y + 2, o.w - 6, 2 * S);
    } else if (o.kind === 'block') {
      ctx.fillStyle = t.surface; roundRect(o.x, o.y, o.w, o.h, 3 * S); ctx.fill();
      ctx.strokeStyle = K.rgba(t.text, 0.35); ctx.lineWidth = 2 * S; ctx.stroke();
    } else if (o.kind === 'gem') {
      ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(Math.PI / 4 + clock);
      ctx.shadowColor = t.primary; ctx.shadowBlur = 12 * S;
      ctx.fillStyle = t.primary; ctx.fillRect(-o.r * 0.7, -o.r * 0.7, o.r * 1.4, o.r * 1.4);
      ctx.restore();
    } else {
      circle(o.x, o.y, o.r, t.text);
      circle(o.x, o.y, o.r * 0.7, t.secondary);
      circle(o.x, o.y, o.r * 0.38, t.text);
      circle(o.x, o.y, o.r * 0.16, t.secondary);
    }
  }
  function drawPlayer(t) {
    var blink = player.inv > 0 && Math.floor(player.inv * 12) % 2 === 0;
    ctx.globalAlpha = blink ? 0.35 : 1;
    if (M.snake && P !== 'snake') {
      for (var s = tailLen; s >= 1; s--) {
        var seg = history[s * 8];
        if (seg) circle(seg.x, seg.y, player.r * (0.75 - s * 0.01), K.rgba(t.primary, 0.85 - s * 0.02));
      }
    }
    if (P === 'snake' && snake) {
      for (var i = snake.body.length - 1; i >= 0; i--) {
        var c = cellCenter(snake.body[i].c, snake.body[i].r), k = 1 - i / (snake.body.length + 4);
        ctx.fillStyle = i === 0 ? t.primary : K.rgba(t.primary, 0.45 + k * 0.5);
        roundRect(c.x - snake.cell * 0.44, c.y - snake.cell * 0.44, snake.cell * 0.88, snake.cell * 0.88, snake.cell * 0.3);
        ctx.fill();
      }
      var hd = cellCenter(snake.body[0].c, snake.body[0].r);
      circle(hd.x + snake.dir.c * snake.cell * 0.15 - snake.dir.r * snake.cell * 0.18, hd.y + snake.dir.r * snake.cell * 0.15 + snake.dir.c * snake.cell * 0.18, snake.cell * 0.09, t.bg);
      circle(hd.x + snake.dir.c * snake.cell * 0.15 + snake.dir.r * snake.cell * 0.18, hd.y + snake.dir.r * snake.cell * 0.15 - snake.dir.c * snake.cell * 0.18, snake.cell * 0.09, t.bg);
    } else if (P === 'brick-breaker') {
      ctx.shadowColor = t.primary; ctx.shadowBlur = 16 * S;
      ctx.fillStyle = t.primary;
      roundRect(player.x - player.w / 2, player.y - player.h / 2, player.w, player.h, player.h / 2); ctx.fill();
      ctx.shadowBlur = 0;
    } else if (P === 'slingshot') {
      ctx.strokeStyle = K.rgba(t.text, 0.7); ctx.lineWidth = 6 * S; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sling.x, groundY()); ctx.lineTo(sling.x, sling.y + 18 * S);
      ctx.moveTo(sling.x, sling.y + 18 * S); ctx.lineTo(sling.x - 14 * S, sling.y - 6 * S);
      ctx.moveTo(sling.x, sling.y + 18 * S); ctx.lineTo(sling.x + 14 * S, sling.y - 6 * S); ctx.stroke();
      if (!pointer.aim && shots > 0) circle(sling.x, sling.y, 8 * S, t.primary);
    } else if (P === 'shooter') {
      ctx.save(); ctx.translate(player.x, player.y); if (gdir < 0) ctx.rotate(Math.PI);
      ctx.shadowColor = t.primary; ctx.shadowBlur = 14 * S;
      ctx.fillStyle = t.primary;
      ctx.beginPath(); ctx.moveTo(0, -player.r * 1.3); ctx.lineTo(player.r, player.r); ctx.lineTo(0, player.r * 0.5); ctx.lineTo(-player.r, player.r); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else if (P === 'flappy' || (M.flappy && !RUNNER)) {
      ctx.save(); ctx.translate(player.x, player.y); ctx.rotate(clamp(player.vy / (900 * S), -0.6, 0.9) * gdir);
      circle(0, 0, player.r, t.primary);
      ctx.fillStyle = K.rgba(t.text, 0.85);
      ctx.beginPath(); ctx.ellipse(-player.r * 0.3, Math.sin(clock * 22) * player.r * 0.25, player.r * 0.55, player.r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
      circle(player.r * 0.38, -player.r * 0.3, player.r * 0.26, t.bg);
      circle(player.r * 0.45, -player.r * 0.32, player.r * 0.1, t.text);
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath(); ctx.moveTo(player.r * 0.8, -player.r * 0.05); ctx.lineTo(player.r * 1.45, player.r * 0.15); ctx.lineTo(player.r * 0.8, player.r * 0.35); ctx.fill();
      ctx.restore();
    } else {
      ctx.save(); ctx.translate(player.x, player.y);
      if (RUNNER) ctx.rotate(clock * 4 * gdir);
      ctx.shadowColor = t.primary; ctx.shadowBlur = 16 * S;
      ctx.fillStyle = t.primary;
      roundRect(-player.r, -player.r, player.r * 2, player.r * 2, player.r * (RUNNER ? 0.25 : 0.7)); ctx.fill();
      ctx.restore();
    }
    if (player.shield > 0) {
      ctx.strokeStyle = K.rgba(t.primary, 0.7); ctx.lineWidth = 3 * S;
      ctx.beginPath(); ctx.arc(player.x, player.y, (P === 'brick-breaker' ? player.w / 2 : player.r) + 8 * S, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function drawAim(t) {
    if (!pointer.aim || pointer.x == null) return;
    var ox = P === 'slingshot' ? sling.x : player.x, oy = P === 'slingshot' ? sling.y : player.y;
    var dx = pointer.sx - pointer.x, dy = pointer.sy - pointer.y, len = Math.hypot(dx, dy), max = 120 * S;
    if (len > max) { dx *= max / len; dy *= max / len; }
    var sx = ox - dx, sy = oy - dy;
    ctx.strokeStyle = K.rgba(t.text, 0.6); ctx.lineWidth = 3 * S;
    ctx.beginPath(); ctx.moveTo(ox - 12 * S, oy - 4 * S); ctx.lineTo(sx, sy); ctx.lineTo(ox + 12 * S, oy - 4 * S); ctx.stroke();
    circle(sx, sy, 8 * S, t.primary);
    var vx = dx * 7.5, vy = dy * 7.5, g = 900 * S * grav() * gdir;
    for (var i = 1; i <= 12; i++) {
      var tt = i * 0.07;
      circle(ox + vx * tt, oy + vy * tt + 0.5 * g * tt * tt, 2.4 * S, K.rgba(t.text, 0.5 - i * 0.03));
    }
  }
  function drawHud(t) {
    ctx.fillStyle = t.text;
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = '800 ' + Math.round(28 * S) + 'px system-ui, sans-serif';
    ctx.fillText(String(score), 14, 10);
    ctx.font = '700 ' + Math.round(12 * S) + 'px system-ui, sans-serif';
    ctx.fillStyle = K.rgba(t.text, 0.65);
    var sub = 'BEST ' + best + '  ·  LV ' + level;
    if (P === 'slingshot') sub += '  ·  🪨 ' + shots;
    ctx.fillText(sub, 15, 14 + 30 * S);
    if (combo >= 4) {
      ctx.fillStyle = t.secondary;
      ctx.font = '800 ' + Math.round(16 * S) + 'px system-ui, sans-serif';
      ctx.fillText('COMBO ×' + Math.min(5, 1 + Math.floor(combo / 4)), 15, 30 + 42 * S);
    }
    ctx.textAlign = 'right';
    ctx.font = '700 ' + Math.round(16 * S) + 'px system-ui, sans-serif';
    ctx.fillStyle = t.text;
    var right = md().forgiving ? '∞' : new Array(Math.max(0, lives) + 1).join('♥');
    if (fx.double > 0) right = '2× ' + right;
    if (fx.slow > 0) right = '🐢 ' + right;
    if (player.shield > 0) right = '🛡 ' + right;
    ctx.fillText(right, W - 14, 14);
  }
  function drawOverlay(t) {
    if (state === 'play') return;
    ctx.fillStyle = K.rgba(t.bg, 0.6);
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = t.text;
    var big = Math.round(clamp(30 * S, 22, 44));
    ctx.font = '800 ' + big + 'px system-ui, sans-serif';
    var title = state === 'over' ? 'Game Over' : state === 'paused' ? 'Paused' : (C.icon ? C.icon + ' ' : '') + (C.title || 'Ready');
    ctx.fillText(title, W / 2, H * 0.4);
    ctx.font = '600 ' + Math.round(big * 0.45) + 'px system-ui, sans-serif';
    ctx.fillStyle = K.rgba(t.text, 0.75);
    if (state === 'over') ctx.fillText('Score ' + score + '  ·  Best ' + best, W / 2, H * 0.4 + big);
    else if (G.hint) ctx.fillText(G.hint, W / 2, H * 0.4 + big, W - 24);
    ctx.fillStyle = t.primary;
    ctx.font = '800 ' + Math.round(big * 0.55) + 'px system-ui, sans-serif';
    ctx.fillText(state === 'over' ? 'Tap to play again' : state === 'paused' ? 'Tap to resume' : 'Tap to start', W / 2, H * 0.4 + big * 2.1);
  }
  function draw(dt) {
    if (!ctx) return;
    var t = T();
    ctx.save();
    drawBackground(t, dt);
    if (shake > 0) { ctx.translate(rand(-shake, shake), rand(-shake, shake)); shake *= 0.86; if (shake < 0.4) shake = 0; }
    if (RUNNER || P === 'slingshot') {
      ctx.fillStyle = K.rgba(t.text, 0.12);
      ctx.fillRect(0, P === 'slingshot' ? groundY() : H - 30 * S, W, H);
      if (RUNNER) ctx.fillRect(0, 0, W, 30 * S);
    }
    if (P === 'snake' && snake) {
      ctx.strokeStyle = K.rgba(t.text, 0.05); ctx.lineWidth = 1;
      for (var gx = 0; gx <= snake.cols; gx++) { ctx.beginPath(); ctx.moveTo(snake.ox + gx * snake.cell, snake.oy); ctx.lineTo(snake.ox + gx * snake.cell, snake.oy + snake.rows * snake.cell); ctx.stroke(); }
      for (var gy = 0; gy <= snake.rows; gy++) { ctx.beginPath(); ctx.moveTo(snake.ox, snake.oy + gy * snake.cell); ctx.lineTo(snake.ox + snake.cols * snake.cell, snake.oy + gy * snake.cell); ctx.stroke(); }
      rocks.forEach(function (r) { var c = cellCenter(r.c, r.r); ctx.fillStyle = K.rgba(t.text, 0.4); roundRect(c.x - snake.cell * 0.45, c.y - snake.cell * 0.45, snake.cell * 0.9, snake.cell * 0.9, 4); ctx.fill(); });
      if (snake.food) { var f = cellCenter(snake.food.c, snake.food.r); ctx.shadowColor = t.secondary; ctx.shadowBlur = 12; circle(f.x, f.y, snake.cell * (0.32 + Math.sin(clock * 6) * 0.04), t.secondary); ctx.shadowBlur = 0; }
    }
    targets.forEach(function (o) { drawTarget(o, t); });
    hazards.forEach(function (h) { drawHazard(h, t); });
    powers.forEach(function (p) {
      circle(p.x, p.y, p.r, K.rgba(t.primary, 0.25 + Math.sin(clock * 8) * 0.1));
      ctx.fillStyle = t.text; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '700 ' + Math.round(p.r * 1.2) + 'px system-ui, sans-serif';
      ctx.fillText(p.kind === 'shield' ? '🛡' : p.kind === 'double' ? '2×' : '⏱', p.x, p.y + 1);
    });
    bullets.forEach(function (b) { circle(b.x, b.y, b.r, t.primary); });
    stones.forEach(function (s) { circle(s.x, s.y, s.r, K.rgba(t.text, 0.85)); circle(s.x - s.r * 0.3, s.y - s.r * 0.3, s.r * 0.35, K.rgba(t.bg, 0.4)); });
    if (ball) { ctx.shadowColor = t.text; ctx.shadowBlur = 10; circle(ball.x, ball.y, ball.r, t.text); ctx.shadowBlur = 0; }
    drawPlayer(t);
    drawAim(t);
    particles.forEach(function (p) { ctx.globalAlpha = Math.max(0, p.life / p.max); circle(p.x, p.y, p.r, p.color); });
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '800 ' + Math.round(16 * S) + 'px system-ui, sans-serif';
    floaters.forEach(function (f) { ctx.globalAlpha = Math.max(0, f.life / 0.9); ctx.fillStyle = t.text; ctx.fillText(f.text, f.x, f.y); });
    ctx.globalAlpha = 1;
    ctx.restore();
    drawHud(t);
    drawOverlay(t);
  }

  // ----- input -----
  canvas.addEventListener('pointerdown', function (e) {
    var p = K.pos(e, canvas);
    pointer.down = true; pointer.sx = pointer.x = p.x; pointer.sy = pointer.y = p.y; pointer.aim = false; pointer.consumed = false;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* unsupported */ }
    K.audio();
    if (state === 'ready' || state === 'over') { if (state === 'over') reset(); start(); pointer.consumed = true; return; }
    if (state === 'paused') { togglePause(); pointer.consumed = true; return; }
    if (actsOnDown()) action();
  });
  canvas.addEventListener('pointermove', function (e) {
    var p = K.pos(e, canvas);
    pointer.x = p.x; pointer.y = p.y;
    if (!pointer.down || pointer.consumed || pointer.aim || !canSling() || state !== 'play') return;
    if (FOLLOW && Math.hypot(pointer.sx - player.x, pointer.sy - player.y) > 56 * S) return;
    if (Math.hypot(p.x - pointer.sx, p.y - pointer.sy) > 16 * S) pointer.aim = true;
  });
  function release(e) {
    if (!pointer.down) return;
    pointer.down = false;
    var p = K.pos(e, canvas);
    if (pointer.consumed || state !== 'play') { pointer.aim = false; return; }
    if (pointer.aim) { pointer.aim = false; slingRelease(p); return; }
    var dx = p.x - pointer.sx, dy = p.y - pointer.sy;
    if (P === 'snake') {
      if (Math.hypot(dx, dy) > 24 * S) {
        if (Math.abs(dx) > Math.abs(dy)) turn(dx > 0 ? 1 : -1, 0); else turn(0, dy > 0 ? 1 : -1);
      } else if (snake) {
        if (p.x < W / 2) turn(snake.dir.r, -snake.dir.c); else turn(-snake.dir.r, snake.dir.c);
      }
      return;
    }
    if (!actsOnDown()) action();
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', function () { pointer.down = false; pointer.aim = false; });
  canvas.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse' && !pointer.down) pointer.x = null; });

  window.addEventListener('keydown', function (e) {
    var k = e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key;
    keys[k] = true;
    if (k === ' ' || k.indexOf('Arrow') === 0) e.preventDefault();
    if (k === 'p') return togglePause();
    if (k === 'r') { reset(); start(); return; }
    if (state !== 'play') { if (k === ' ' || k === 'Enter' || k === 'ArrowUp') { if (state === 'over') reset(); if (state === 'paused') togglePause(); else start(); } return; }
    if (P === 'snake') {
      if (k === 'ArrowUp' || k === 'w') turn(0, -1);
      if (k === 'ArrowDown' || k === 's') turn(0, 1);
      if (k === 'ArrowLeft' || k === 'a') turn(-1, 0);
      if (k === 'ArrowRight' || k === 'd') turn(1, 0);
      if (k === ' ' && M.shooter) fire();
      return;
    }
    if (k === 'f' && M['gravity-flip']) return flip();
    if ((k === 'x' || k === 'Enter') && (P === 'shooter' || M.shooter)) return fire();
    if (k === ' ' || k === 'ArrowUp' || k === 'w') action();
  });
  window.addEventListener('keyup', function (e) { var k = e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key; keys[k] = false; });

  K.on('pause', togglePause);
  K.on('restart', function () { reset(); start(); });
  K.on('flip', function () { if (state === 'play') flip(); });
  K.on('left', function () { turn(-1, 0); });
  K.on('right', function () { turn(1, 0); });
  K.on('up', function () { turn(0, -1); });
  K.on('down', function () { turn(0, 1); });
  K.onMode(function () { if (P === 'brick-breaker') layout(); });

  reset();
  var last = 0;
  function frame(ts) {
    var dt = last ? Math.min(0.033, (ts - last) / 1000) : 0.016;
    last = ts;
    try {
      if (state === 'play') update(dt);
      updateParticles(dt);
      draw(dt);
    } catch (err) { K.report(err); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  } catch (err) { K.report(err); }
})();`;

/** Verlet physics & robotics sandbox. */
export const PHYSICS_JS = String.raw`(function () {
  var K = window.PPKit;
  if (!K) return;
  try {
  var C = K.cfg;
  var subject = (C.physics && C.physics.subject) || 'gravity';
  var W = 1, H = 1, S = 1;
  var pts = [], cons = [], wells = [], walkers = [];
  var paused = false, trails = true, time = 0, dtPrev = 1 / 120, bodyId = 0;
  var drag = null, press = null;
  var gSlider = document.getElementById('pp-gravity'), bSlider = document.getElementById('pp-bounce');
  var canvas = document.getElementById('pp-canvas');
  var view = K.fit(canvas, function (s) { W = s.w; H = s.h; S = K.clamp(Math.min(W, H) / 420, 0.5, 2); });
  var ctx = view.ctx;

  function rand(a, b) { return a + Math.random() * (b - a); }
  function gravity() { return (gSlider ? parseFloat(gSlider.value) : C.gravity) * K.mode().gravity; }
  function bounce() { return bSlider ? parseFloat(bSlider.value) : 0.6; }
  function timeScale() { return C.speed * K.mode().speed; }
  function pick() { var t = K.theme(), c = [t.primary, t.secondary, t.text]; return c[Math.floor(Math.random() * c.length)]; }

  function addPoint(x, y, r, vx, vy, pinned, body) {
    var p = { x: x, y: y, px: x - (vx || 0) * dtPrev, py: y - (vy || 0) * dtPrev, r: r, pinned: !!pinned, color: pick(), trail: [], body: body || 0 };
    pts.push(p);
    return p;
  }
  function link(a, b, stiff, amp, phase, freq) {
    var len = Math.hypot(a.x - b.x, a.y - b.y);
    var c = { a: a, b: b, base: len, len: len, stiff: stiff == null ? 1 : stiff, amp: amp || 0, phase: phase || 0, freq: freq || 4 };
    cons.push(c);
    return c;
  }
  function makeBall(x, y, vx, vy) { return addPoint(x, y, rand(8, 22) * S, vx, vy, false, 0); }
  function makePegs() {
    var rows = 5, cols = Math.max(4, Math.floor(W / (60 * S)));
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      addPoint((c + (r % 2 ? 1 : 0.5)) * W / (cols + 0.5), H * 0.45 + r * 48 * S, 5 * S, 0, 0, true, -1).color = K.theme().text;
    }
  }
  function makePendulum(x, y, links, kick) {
    var id = ++bodyId, anchor = addPoint(x, y, 5 * S, 0, 0, true, id), prev = anchor;
    var L = Math.min(H * 0.6, 260 * S) / links;
    for (var k = 0; k < links; k++) {
      var p = addPoint(x + kick * L * (k + 1) * 0.7, y + L * (k + 1) * 0.7, (9 + k * 3) * S, 0, 0, false, id);
      link(prev, p, 1);
      prev = p;
    }
  }
  function makeWalker(x, y, dir) {
    var id = ++bodyId, w = 70 * S, h = 26 * S;
    var a = addPoint(x - w / 2, y - h / 2, 6 * S, 0, 0, false, id), b = addPoint(x + w / 2, y - h / 2, 6 * S, 0, 0, false, id);
    var c = addPoint(x + w / 2, y + h / 2, 6 * S, 0, 0, false, id), d = addPoint(x - w / 2, y + h / 2, 6 * S, 0, 0, false, id);
    var f1 = addPoint(x + w * 0.45, y + h / 2 + 46 * S, 7 * S, 0, 0, false, id), f2 = addPoint(x - w * 0.45, y + h / 2 + 46 * S, 7 * S, 0, 0, false, id);
    f1.foot = f2.foot = true;
    link(a, b); link(b, c); link(c, d); link(d, a); link(a, c); link(b, d);
    var m1 = link(c, f1, 1, 0.28, 0, 5), m2 = link(d, f2, 1, 0.28, dir * Math.PI / 2, 5);
    link(d, f1, 1); link(c, f2, 1);
    walkers.push({ pts: [a, b, c, d, f1, f2], m2: m2, m1: m1, dir: dir || 1 });
  }
  function makeJelly(x, y, R) {
    var id = ++bodyId, n = 10, center = addPoint(x, y, 5 * S, 0, 0, false, id), ring = [];
    for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2; ring.push(addPoint(x + Math.cos(a) * R, y + Math.sin(a) * R, 6 * S, 0, 0, false, id)); }
    for (var j = 0; j < n; j++) {
      link(ring[j], ring[(j + 1) % n], 0.9);
      link(ring[j], ring[(j + 2) % n], 0.25);
      link(center, ring[j], 0.12, subject === 'spring' ? 0.12 : 0, j * 0.6, 3);
    }
  }
  function spawnPlanet(x, y) {
    var w = nearestWell(x, y);
    if (!w) return addPoint(x, y, rand(5, 11) * S, 0, 0);
    var dx = x - w.x, dy = y - w.y, r = Math.max(30 * S, Math.hypot(dx, dy)), v = Math.sqrt(w.m * gravity() / r);
    return addPoint(x, y, rand(5, 11) * S, -dy / r * v, dx / r * v);
  }
  function nearestWell(x, y) {
    var best = null, bd = Infinity;
    wells.forEach(function (w) { var d = Math.hypot(w.x - x, w.y - y); if (d < bd) { bd = d; best = w; } });
    return best;
  }
  function addWell(x, y) { wells.push({ x: x, y: y, m: 6e6 * S, r: 16 * S }); }
  function spawnAt(x, y) {
    if (pts.length > 220) { K.toast('Max bodies — tap Clear'); return; }
    if (subject === 'orbit') spawnPlanet(x, y);
    else if (subject === 'pendulum') makePendulum(x, Math.min(y, H * 0.4), 2 + Math.floor(Math.random() * 2), rand(-1, 1));
    else if (subject === 'walker') makeWalker(x, Math.min(y, H - 90 * S), Math.random() < 0.5 ? 1 : -1);
    else if (subject === 'spring') makeJelly(x, y, rand(24, 44) * S);
    else makeBall(x, y, rand(-120, 120) * S, rand(-60, 60) * S);
    K.sfx.tone(440 + Math.random() * 300, 0.08, 'sine', 0.08);
  }
  function reset() {
    pts = []; cons = []; wells = []; walkers = []; time = 0;
    var i;
    if (subject === 'orbit') {
      addWell(W / 2, H / 2);
      for (i = 0; i < 7; i++) { var a = rand(0, Math.PI * 2), r = (60 + i * 26) * S; spawnPlanet(W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r); }
    } else if (subject === 'pendulum') {
      var n = W > 520 ? 4 : 3;
      for (i = 0; i < n; i++) makePendulum(W * (i + 1) / (n + 1), H * 0.1, 2 + (i % 2), i % 2 ? 1 : -1);
    } else if (subject === 'walker') {
      makeWalker(W * 0.3, H - 120 * S, 1);
      makeWalker(W * 0.68, H - 160 * S, -1);
    } else if (subject === 'spring') {
      makeJelly(W * 0.33, H * 0.3, 40 * S);
      makeJelly(W * 0.66, H * 0.18, 30 * S);
      for (i = 0; i < 5; i++) makeBall(rand(20, W - 20), rand(20, H * 0.3), 0, 0);
    } else {
      for (i = 0; i < 14; i++) makeBall(rand(20, W - 20), rand(20, H * 0.4), rand(-200, 200) * S, rand(-100, 100) * S);
      if (subject === 'gravity') makePegs();
    }
  }

  function solveCons() {
    for (var i = 0; i < cons.length; i++) {
      var c = cons[i], a = c.a, b = c.b, dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 0.0001;
      var diff = (d - c.len) / d * c.stiff;
      var ia = a.pinned || (drag && drag.p === a) ? 0 : 1, ib = b.pinned || (drag && drag.p === b) ? 0 : 1, tot = ia + ib;
      if (!tot) continue;
      var ox = dx * diff, oy = dy * diff;
      a.x += ox * ia / tot; a.y += oy * ia / tot;
      b.x -= ox * ib / tot; b.y -= oy * ib / tot;
    }
  }
  function collide() {
    var n = Math.min(pts.length, 240);
    for (var i = 0; i < n; i++) {
      var a = pts[i];
      for (var j = i + 1; j < n; j++) {
        var b = pts[j];
        if (a.body && a.body === b.body) continue;
        var dx = b.x - a.x, dy = b.y - a.y, r = a.r + b.r, dd = dx * dx + dy * dy;
        if (dd >= r * r || dd === 0) continue;
        var ia = a.pinned ? 0 : 1, ib = b.pinned ? 0 : 1, tot = ia + ib;
        if (!tot) continue;
        var d = Math.sqrt(dd), o = (r - d) / d;
        a.x -= dx * o * ia / tot; a.y -= dy * o * ia / tot;
        b.x += dx * o * ib / tot; b.y += dy * o * ib / tot;
      }
    }
  }
  function bounds() {
    var e = bounce();
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      if (p.pinned) continue;
      var vx = p.x - p.px, vy = p.y - p.py;
      if (p.y > H - p.r) { p.y = H - p.r; p.py = p.y + vy * e; p.px = p.x - vx * (p.foot ? 0.35 : 0.97); }
      if (p.y < p.r) { p.y = p.r; p.py = p.y + vy * e; }
      if (p.x < p.r) { p.x = p.r; p.px = p.x + vx * e; }
      if (p.x > W - p.r) { p.x = W - p.r; p.px = p.x + vx * e; }
    }
  }
  function step(dt) {
    var g = subject === 'orbit' ? 0 : 1400 * S * gravity();
    var ratio = dt / dtPrev;
    dtPrev = dt;
    time += dt;
    var energy = K.mode().difficulty;
    for (var c = 0; c < cons.length; c++) {
      var k = cons[c];
      if (k.amp) k.len = k.base * (1 + k.amp * Math.min(1.6, energy) * Math.sin(time * k.freq + k.phase));
    }
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      if (p.pinned || (drag && drag.p === p)) { p.px = p.x; p.py = p.y; continue; }
      var vx = (p.x - p.px) * ratio * 0.999, vy = (p.y - p.py) * ratio * 0.999, ax = 0, ay = g;
      for (var j = 0; j < wells.length; j++) {
        var w = wells[j], dx = w.x - p.x, dy = w.y - p.y, d2 = dx * dx + dy * dy + 900 * S * S, d = Math.sqrt(d2), f = w.m * gravity() / d2;
        ax += dx / d * f; ay += dy / d * f;
      }
      p.px = p.x; p.py = p.y;
      p.x += vx + ax * dt * dt;
      p.y += vy + ay * dt * dt;
    }
    for (var it = 0; it < 8; it++) {
      solveCons();
      if (subject !== 'orbit' && it % 4 === 0) collide();
      if (subject !== 'orbit') bounds();
    }
    walkers.forEach(function (wk) {
      var cx = 0; wk.pts.forEach(function (q) { cx += q.x; }); cx /= wk.pts.length;
      if ((cx > W - 70 * S && wk.dir > 0) || (cx < 70 * S && wk.dir < 0)) { wk.dir *= -1; wk.m2.phase = wk.dir * Math.PI / 2; }
    });
    if (subject === 'orbit') {
      var lim = Math.max(W, H) * 3;
      pts = pts.filter(function (q) { return Math.abs(q.x - W / 2) < lim && Math.abs(q.y - H / 2) < lim; });
      for (var m = pts.length - 1; m >= 0; m--) {
        var q = pts[m];
        for (var n = 0; n < wells.length; n++) {
          if (Math.hypot(q.x - wells[n].x, q.y - wells[n].y) < wells[n].r * 0.8) { pts.splice(m, 1); K.sfx.tone(180, 0.2, 'sine', 0.06, 60); break; }
        }
      }
    }
  }

  function draw() {
    if (!ctx) return;
    var t = K.theme();
    ctx.fillStyle = t.bg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = K.rgba(t.text, 0.05); ctx.lineWidth = 1;
    var gs = 40 * S;
    for (var gx = 0; gx < W; gx += gs) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
    for (var gy = 0; gy < H; gy += gs) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
    wells.forEach(function (w) {
      var g = ctx.createRadialGradient(w.x, w.y, 2, w.x, w.y, w.r * 6);
      g.addColorStop(0, K.rgba(t.secondary, 0.55)); g.addColorStop(1, K.rgba(t.secondary, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(w.x, w.y, w.r * 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = t.secondary; ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2); ctx.fill();
    });
    if (trails) {
      pts.forEach(function (p) {
        if (p.trail.length < 2) return;
        ctx.strokeStyle = K.rgba(p.color, 0.35); ctx.lineWidth = Math.max(1, p.r * 0.35);
        ctx.beginPath(); ctx.moveTo(p.trail[0].x, p.trail[0].y);
        for (var i = 1; i < p.trail.length; i++) ctx.lineTo(p.trail[i].x, p.trail[i].y);
        ctx.stroke();
      });
    }
    cons.forEach(function (c) {
      ctx.strokeStyle = c.amp ? t.secondary : K.rgba(t.text, c.stiff < 0.5 ? 0.25 : 0.55);
      ctx.lineWidth = (c.amp ? 4 : 2.5) * S;
      ctx.beginPath(); ctx.moveTo(c.a.x, c.a.y); ctx.lineTo(c.b.x, c.b.y); ctx.stroke();
    });
    pts.forEach(function (p) {
      if (p.pinned) { ctx.fillStyle = K.rgba(t.text, 0.7); ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); return; }
      var g = ctx.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.35, 1, p.x, p.y, p.r);
      g.addColorStop(0, K.rgba(t.text, 0.9)); g.addColorStop(0.35, p.color); g.addColorStop(1, K.rgba(p.color, 0.75));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = K.rgba(t.text, 0.7);
    ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
    ctx.fillText((paused ? '⏸ PAUSED · ' : '') + pts.length + ' bodies · g ×' + gravity().toFixed(2) + ' · e ' + bounce().toFixed(2) + ' · ' + subject, 12, H - 10);
    if (pts.length === 0) {
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '700 16px system-ui, sans-serif';
      ctx.fillText('Tap anywhere to spawn', W / 2, H / 2);
    }
  }

  canvas.addEventListener('pointerdown', function (e) {
    var p = K.pos(e, canvas);
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* unsupported */ }
    K.audio();
    var hit = null, bd = Infinity;
    pts.forEach(function (q) { var d = Math.hypot(q.x - p.x, q.y - p.y); if (d < q.r + 24 * S && d < bd) { bd = d; hit = q; } });
    var wellHit = null;
    wells.forEach(function (w) { if (Math.hypot(w.x - p.x, w.y - p.y) < w.r + 24 * S) wellHit = w; });
    if (wellHit) drag = { p: wellHit, well: true, lx: p.x, ly: p.y, vx: 0, vy: 0, t: performance.now() };
    else if (hit) { drag = { p: hit, well: false, lx: p.x, ly: p.y, vx: 0, vy: 0, t: performance.now() }; K.haptic('light'); }
    else press = { x: p.x, y: p.y, t: Date.now() };
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var p = K.pos(e, canvas), now = performance.now(), dt = Math.max(1, now - drag.t) / 1000;
    drag.vx = drag.vx * 0.5 + (p.x - drag.lx) / dt * 0.5;
    drag.vy = drag.vy * 0.5 + (p.y - drag.ly) / dt * 0.5;
    drag.lx = p.x; drag.ly = p.y; drag.t = now;
    drag.p.x = p.x; drag.p.y = p.y;
  });
  function release(e) {
    var p = K.pos(e, canvas);
    if (drag) {
      if (!drag.well && !drag.p.pinned) { drag.p.px = drag.p.x - drag.vx * dtPrev; drag.p.py = drag.p.y - drag.vy * dtPrev; }
      drag = null;
      return;
    }
    if (press && Math.hypot(p.x - press.x, p.y - press.y) < 12) {
      if (subject === 'orbit' && Date.now() - press.t > 450) { addWell(p.x, p.y); K.toast('Gravity well added'); }
      else spawnAt(p.x, p.y);
    }
    press = null;
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', function () { drag = null; press = null; });

  K.on('pause', function () { paused = !paused; K.setBtn('pause', paused ? '▶' : '⏯', paused ? 'Play' : 'Pause'); });
  K.on('spawn', function () { spawnAt(rand(40, W - 40), rand(40, H * 0.5)); });
  K.on('well', function () { addWell(rand(W * 0.2, W * 0.8), rand(H * 0.2, H * 0.8)); K.toast('Gravity well added'); });
  K.on('clear', function () {
    if (subject === 'orbit') { pts = []; cons = []; }
    else { pts = pts.filter(function (q) { return q.body === -1; }); cons = []; walkers = []; }
  });
  K.on('reset', reset);
  K.on('trails', function (b) { trails = !trails; b.classList.toggle('on', trails); if (!trails) pts.forEach(function (q) { q.trail = []; }); });
  window.addEventListener('keydown', function (e) {
    if (e.key === ' ') { e.preventDefault(); paused = !paused; }
    if (e.key === 'c') pts = [];
    if (e.key === 'r') reset();
  });

  reset();
  var last = 0;
  function frame(ts) {
    var dt = last ? Math.min(0.033, (ts - last) / 1000) : 0.016;
    last = ts;
    try {
      if (!paused) {
        var sdt = dt * timeScale() / 2;
        if (sdt > 0) { step(sdt); step(sdt); }
        if (trails) pts.forEach(function (q) { if (q.pinned) return; q.trail.push({ x: q.x, y: q.y }); if (q.trail.length > 26) q.trail.shift(); });
      }
      draw();
    } catch (err) { K.report(err); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  } catch (err) { K.report(err); }
})();`;

/** WebAudio synth: step sequencer, scale keys, XY pad, oscilloscope. */
export const MUSIC_JS = String.raw`(function () {
  var K = window.PPKit;
  if (!K) return;
  try {
  var C = K.cfg;
  var subject = (C.music && C.music.subject) || 'beat';
  var ROWS = ['Kick', 'Snare', 'Hat', 'Hi', 'Up', 'Mid', 'Low', 'Root'];
  var DEGREES = [8, 6, 4, 2, 0];
  var SCALE = [0, 2, 4, 7, 9];
  var NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  var KEYMAP = 'asdfghjklqw';
  var settings = { wave: subject === 'theremin' ? 'sine' : subject === 'piano' ? 'triangle' : 'sawtooth' };
  var pattern = defaultPattern();
  var playing = false, step = 0, nextTime = 0, timerId = 0, out = null, analyser = null, padVoice = null, saveTimer = 0;
  var bpmEl = document.getElementById('mx-bpm'), pitchEl = document.getElementById('mx-pitch');
  var grid = document.getElementById('mx-grid'), keyrow = document.getElementById('mx-keyrow'), xy = document.getElementById('mx-xy'), dot = document.getElementById('mx-dot');
  var scope = document.getElementById('pp-scope');
  var view = K.fit(scope, null);
  var sctx = view.ctx;

  function defaultPattern() {
    var p = ROWS.map(function () { return new Array(16).fill(false); });
    [0, 4, 8, 12].forEach(function (s) { p[0][s] = true; });
    [4, 12].forEach(function (s) { p[1][s] = true; });
    for (var s = 0; s < 16; s += 2) p[2][s] = true;
    if (subject !== 'drum') { p[7][0] = p[5][3] = p[4][6] = p[6][8] = p[3][10] = p[5][12] = p[4][14] = true; }
    return p;
  }
  function rootFreq() { return 220 * Math.pow(2, Number(pitchEl ? pitchEl.value : 0) / 12); }
  function freqOf(deg) { var oct = Math.floor(deg / 5), i = ((deg % 5) + 5) % 5; return rootFreq() * Math.pow(2, oct + SCALE[i] / 12); }
  function noteName(deg) { var semi = 9 + Number(pitchEl ? pitchEl.value : 0) + SCALE[((deg % 5) + 5) % 5]; return NAMES[((semi % 12) + 12) % 12]; }
  function effBpm() { return K.clamp(Number(bpmEl ? bpmEl.value : 110) * K.mode().speed * C.speed, 40, 260); }

  function ensureGraph() {
    var a = K.audio();
    if (!a) return null;
    if (!out) {
      out = a.createGain(); out.gain.value = 0.9;
      analyser = a.createAnalyser(); analyser.fftSize = 1024;
      out.connect(analyser); analyser.connect(K.audioOut());
    }
    return a;
  }
  function voice(f, t, dur, vol, wave) {
    var a = ensureGraph(); if (!a) return;
    var o = a.createOscillator(), g = a.createGain(), flt = a.createBiquadFilter();
    o.type = wave || settings.wave;
    o.frequency.setValueAtTime(f, t);
    flt.type = 'lowpass'; flt.frequency.value = 2600;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(flt); flt.connect(g); g.connect(out);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function kick(t) {
    var a = ensureGraph(); if (!a) return;
    var o = a.createOscillator(), g = a.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.25);
    g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.35);
  }
  function noiseHit(t, dur, hp, vol) {
    var a = ensureGraph(); if (!a) return;
    var s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = K.noiseBuffer();
    f.type = 'highpass'; f.frequency.value = hp;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + dur + 0.05);
  }
  function snare(t) { noiseHit(t, 0.18, 1200, 0.5); voice(190, t, 0.1, 0.25, 'triangle'); }
  function hat(t) { noiseHit(t, 0.05, 7000, 0.22); }

  function scheduleStep(s, t) {
    if (pattern[0][s]) kick(t);
    if (pattern[1][s]) snare(t);
    if (pattern[2][s]) hat(t);
    for (var r = 3; r < ROWS.length; r++) if (pattern[r][s]) voice(freqOf(DEGREES[r - 3]), t, 0.32, 0.22);
  }
  function highlight(s) {
    var cells = grid.querySelectorAll('.mx-cell');
    for (var i = 0; i < cells.length; i++) cells[i].classList.toggle('now', Number(cells[i].getAttribute('data-c')) === s);
  }
  function scheduler() {
    var a = K.audio(); if (!a) return;
    while (nextTime < a.currentTime + 0.12) {
      scheduleStep(step, nextTime);
      (function (s, delay) { setTimeout(function () { if (playing) highlight(s); }, delay); })(step, Math.max(0, (nextTime - a.currentTime) * 1000));
      nextTime += 60 / effBpm() / 4;
      step = (step + 1) % 16;
    }
  }
  function play() {
    var a = ensureGraph();
    if (!a) { K.toast('Audio is not supported here'); return; }
    playing = true; step = 0; nextTime = a.currentTime + 0.06;
    clearInterval(timerId);
    timerId = setInterval(scheduler, 25);
    K.setBtn('play', '⏹', 'Stop');
  }
  function stop() { playing = false; clearInterval(timerId); highlight(-1); K.setBtn('play', '▶', 'Play'); }

  function buildGrid() {
    grid.innerHTML = '';
    ROWS.forEach(function (name, r) {
      var lab = document.createElement('div');
      lab.className = 'mx-lab'; lab.textContent = r < 3 ? name : noteName(DEGREES[r - 3]);
      grid.appendChild(lab);
      for (var c = 0; c < 16; c++) {
        var b = document.createElement('button');
        b.className = 'mx-cell' + (r < 3 ? ' drum' : '') + (c % 4 === 0 ? ' beat4' : '') + (pattern[r][c] ? ' on' : '');
        b.setAttribute('data-r', r); b.setAttribute('data-c', c);
        b.setAttribute('aria-label', name + ' step ' + (c + 1));
        grid.appendChild(b);
      }
    });
  }
  grid.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.mx-cell') : null;
    if (!b) return;
    var r = Number(b.getAttribute('data-r')), c = Number(b.getAttribute('data-c'));
    pattern[r][c] = !pattern[r][c];
    b.classList.toggle('on', pattern[r][c]);
    K.haptic('light');
    if (pattern[r][c]) { var a = ensureGraph(); if (a) scheduleSingle(r, a.currentTime + 0.01); }
    persist();
  });
  function scheduleSingle(r, t) { if (r === 0) kick(t); else if (r === 1) snare(t); else if (r === 2) hat(t); else voice(freqOf(DEGREES[r - 3]), t, 0.3, 0.22); }

  function buildKeys() {
    keyrow.innerHTML = '';
    for (var i = 0; i < 11; i++) {
      var k = document.createElement('button');
      k.className = 'mx-key'; k.setAttribute('data-deg', i);
      k.textContent = noteName(i);
      k.setAttribute('aria-label', 'Note ' + noteName(i) + ' (key ' + KEYMAP.charAt(i).toUpperCase() + ')');
      keyrow.appendChild(k);
    }
  }
  function pressKey(deg) {
    var a = ensureGraph(); if (!a) return;
    voice(freqOf(deg), a.currentTime + 0.005, 0.9, 0.3);
    var el = keyrow.querySelector('[data-deg="' + deg + '"]');
    if (el) { el.classList.add('down'); setTimeout(function () { el.classList.remove('down'); }, 160); }
    K.haptic('light');
  }
  keyrow.addEventListener('pointerdown', function (e) {
    var k = e.target.closest ? e.target.closest('.mx-key') : null;
    if (k) { e.preventDefault(); pressKey(Number(k.getAttribute('data-deg'))); }
  });

  function padUpdate(e) {
    var r = xy.getBoundingClientRect(), x = K.clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1), y = K.clamp((e.clientY - r.top) / Math.max(1, r.height), 0, 1);
    dot.style.left = (x * 100) + '%'; dot.style.top = (y * 100) + '%';
    if (!padVoice) return;
    var a = K.audio();
    var f = 110 * Math.pow(2, x * 4) * Math.pow(2, Number(pitchEl ? pitchEl.value : 0) / 12);
    padVoice.o.frequency.setTargetAtTime(f, a.currentTime, 0.02);
    padVoice.f.frequency.setTargetAtTime(300 + (1 - y) * 6000, a.currentTime, 0.03);
  }
  xy.addEventListener('pointerdown', function (e) {
    var a = ensureGraph(); if (!a) return;
    try { xy.setPointerCapture(e.pointerId); } catch (err) { /* unsupported */ }
    var o = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain();
    o.type = settings.wave; f.type = 'lowpass'; f.Q.value = 6;
    g.gain.setValueAtTime(0.0001, a.currentTime); g.gain.exponentialRampToValueAtTime(0.35, a.currentTime + 0.05);
    o.connect(f); f.connect(g); g.connect(out); o.start();
    padVoice = { o: o, f: f, g: g };
    xy.classList.add('active');
    padUpdate(e);
  });
  xy.addEventListener('pointermove', function (e) { if (padVoice) padUpdate(e); });
  function padRelease() {
    if (!padVoice) return;
    var a = K.audio(), v = padVoice;
    padVoice = null;
    v.g.gain.setTargetAtTime(0.0001, a.currentTime, 0.08);
    v.o.stop(a.currentTime + 0.5);
    xy.classList.remove('active');
  }
  xy.addEventListener('pointerup', padRelease);
  xy.addEventListener('pointercancel', padRelease);

  function setWave(w) {
    settings.wave = w;
    var bs = document.querySelectorAll('[data-act="wave"]');
    for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('on', bs[i].getAttribute('data-wave') === w);
    persist();
  }
  function persist() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      K.store.set('pattern', pattern);
      K.store.set('music', { wave: settings.wave, bpm: Number(bpmEl.value), pitch: Number(pitchEl.value) });
    }, 300);
  }

  K.on('play', function () { if (playing) stop(); else play(); });
  K.on('wave', function (b) { setWave(b.getAttribute('data-wave')); var a = ensureGraph(); if (a) voice(freqOf(4), a.currentTime + 0.01, 0.25, 0.2); });
  K.on('clear', function () { pattern = ROWS.map(function () { return new Array(16).fill(false); }); buildGrid(); persist(); });
  K.on('random', function () {
    var density = 0.18 * K.mode().difficulty;
    pattern = ROWS.map(function (_, r) {
      return new Array(16).fill(false).map(function (__, c) {
        if (r === 0) return c % 4 === 0 || Math.random() < density * 0.4;
        if (r === 1) return c % 8 === 4 || Math.random() < density * 0.25;
        if (r === 2) return c % 2 === 0 || Math.random() < density;
        return Math.random() < density * 0.7;
      });
    });
    buildGrid(); persist();
  });
  if (pitchEl) pitchEl.addEventListener('input', function () { buildGrid(); buildKeys(); persist(); });
  if (bpmEl) bpmEl.addEventListener('input', persist);
  window.addEventListener('keydown', function (e) {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return;
    var i = KEYMAP.indexOf((e.key || '').toLowerCase());
    if (i >= 0 && !e.repeat) pressKey(i);
    if (e.key === ' ') { e.preventDefault(); if (playing) stop(); else play(); }
  });

  function drawScope() {
    if (!sctx) return;
    var t = K.theme(), w = view.w, h = view.h;
    sctx.clearRect(0, 0, w, h);
    sctx.strokeStyle = K.rgba(t.text, 0.08); sctx.lineWidth = 1;
    sctx.beginPath(); sctx.moveTo(0, h / 2); sctx.lineTo(w, h / 2); sctx.stroke();
    sctx.strokeStyle = t.primary; sctx.lineWidth = 2.5; sctx.shadowColor = t.primary; sctx.shadowBlur = 10;
    sctx.beginPath();
    if (analyser) {
      var data = new Uint8Array(analyser.fftSize);
      analyser.getByteTimeDomainData(data);
      for (var i = 0; i < data.length; i++) { var x = i / (data.length - 1) * w, y = data[i] / 255 * h; if (i) sctx.lineTo(x, y); else sctx.moveTo(x, y); }
    } else {
      var now = performance.now() / 1000;
      for (var j = 0; j <= 120; j++) { var xx = j / 120 * w, yy = h / 2 + Math.sin(j / 9 + now * 2) * h * 0.12; if (j) sctx.lineTo(xx, yy); else sctx.moveTo(xx, yy); }
    }
    sctx.stroke();
    sctx.shadowBlur = 0;
  }
  function frame() { try { drawScope(); } catch (err) { K.report(err); } requestAnimationFrame(frame); }

  K.tabs(document.querySelector('.mx'), (C.music && C.music.tab) || 'seq');
  buildGrid(); buildKeys(); setWave(settings.wave);
  K.store.get('pattern').then(function (p) {
    if (Array.isArray(p) && p.length === ROWS.length) { pattern = p.map(function (row) { return new Array(16).fill(false).map(function (_, i) { return !!(row && row[i]); }); }); buildGrid(); }
  });
  K.store.get('music').then(function (s) {
    if (!s) return;
    if (s.wave) setWave(s.wave);
    if (s.bpm && bpmEl) bpmEl.value = s.bpm;
    if (s.pitch != null && pitchEl) { pitchEl.value = s.pitch; buildGrid(); buildKeys(); }
  });
  requestAnimationFrame(frame);
  } catch (err) { K.report(err); }
})();`;

/** Symmetry / pixel / glow painter with undo and PNG export. */
export const ART_JS = String.raw`(function () {
  var K = window.PPKit;
  if (!K) return;
  try {
  var C = K.cfg;
  var tool = (C.art && C.art.subject) || 'mandala';
  var W = 1, H = 1;
  var undo = [], particles = [], drawing = false, last = null, hue = 0, color = null, eraser = false, rainbow = false;
  var sizeEl = document.getElementById('art-size'), symEl = document.getElementById('art-sym');
  var stage = document.getElementById('pp-stage'), swatches = document.getElementById('art-swatches');
  var preview = document.getElementById('art-preview'), previewImg = document.getElementById('art-img');
  var canvas = document.getElementById('pp-canvas');
  var view = K.fit(canvas, function (s) { W = s.w; H = s.h; undo = []; }, { preserve: true });
  var ctx = view.ctx;

  function size() { return Number(sizeEl ? sizeEl.value : 6); }
  function sym() { return Math.max(1, Number(symEl ? symEl.value : 8)); }
  function cell() { return Math.max(4, Math.round(size())); }
  function currentColor() {
    if (rainbow) { hue = (hue + 3) % 360; return 'hsl(' + hue + ',90%,60%)'; }
    return color || K.theme().primary;
  }
  function snapshot() {
    if (!ctx) return;
    try { undo.push(ctx.getImageData(0, 0, canvas.width, canvas.height)); } catch (e) { return; }
    if (undo.length > 20) undo.shift();
  }

  function buildSwatches() {
    var t = K.theme();
    var list = [t.primary, t.secondary, t.text, '#ff5d8f', '#ffd166', '#06d6a0', '#4cc9f0', '#9b5de5', 'rainbow', 'eraser'];
    swatches.innerHTML = '';
    list.forEach(function (c, i) {
      var b = document.createElement('button');
      b.className = 'art-sw' + (c === 'rainbow' ? ' rainbow' : c === 'eraser' ? ' eraser' : '');
      if (c !== 'rainbow' && c !== 'eraser') b.style.background = c;
      if (c === 'eraser') b.textContent = '⌫';
      b.setAttribute('data-color', c);
      b.setAttribute('aria-label', c === 'eraser' ? 'Eraser' : c === 'rainbow' ? 'Rainbow' : 'Color ' + c);
      if ((i === 0 && !color && !rainbow && !eraser) || c === color) b.classList.add('active');
      swatches.appendChild(b);
    });
  }
  swatches.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-color]') : null;
    if (!b) return;
    var c = b.getAttribute('data-color');
    eraser = c === 'eraser'; rainbow = c === 'rainbow';
    if (!eraser && !rainbow) color = c;
    var all = swatches.querySelectorAll('.art-sw');
    for (var i = 0; i < all.length; i++) all[i].classList.toggle('active', all[i] === b);
    K.haptic('light');
  });

  function setTool(name) {
    tool = name;
    stage.classList.toggle('art-grid', tool === 'pixel');
    stage.style.backgroundSize = tool === 'pixel' ? cell() + 'px ' + cell() + 'px' : '';
  }
  if (sizeEl) sizeEl.addEventListener('input', function () { if (tool === 'pixel') setTool('pixel'); });

  function mirrorPoints(x, y) {
    var n = sym(), cx = W / 2, cy = H / 2, out = [], dx = x - cx, dy = y - cy;
    for (var k = 0; k < n; k++) {
      var a = k / n * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      out.push({ x: cx + dx * ca - dy * sa, y: cy + dx * sa + dy * ca });
      if (n > 1) out.push({ x: cx + dx * ca + dy * sa, y: cy + dx * sa - dy * ca });
    }
    return out;
  }
  function strokeMandala(a, b) {
    var col = currentColor(), pa = mirrorPoints(a.x, a.y), pb = mirrorPoints(b.x, b.y);
    ctx.save();
    ctx.globalCompositeOperation = eraser ? 'destination-out' : 'source-over';
    ctx.strokeStyle = col; ctx.lineWidth = size(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (K.mode().visual === 'neon' || K.mode().visual === 'night') { ctx.shadowColor = col; ctx.shadowBlur = size() * 2; }
    for (var i = 0; i < pa.length; i++) { ctx.beginPath(); ctx.moveTo(pa[i].x, pa[i].y); ctx.lineTo(pb[i].x, pb[i].y); ctx.stroke(); }
    ctx.restore();
  }
  function paintCell(cx, cy) {
    var c = cell(), n = sym(), list = [{ x: cx, y: cy }];
    var mx = Math.floor((W - (cx + c)) / c) * c, my = Math.floor((H - (cy + c)) / c) * c;
    if (n >= 2) list.push({ x: mx, y: cy });
    if (n >= 4) { list.push({ x: cx, y: my }); list.push({ x: mx, y: my }); }
    ctx.save();
    ctx.fillStyle = currentColor();
    list.forEach(function (p) { if (eraser) ctx.clearRect(p.x, p.y, c, c); else ctx.fillRect(p.x, p.y, c, c); });
    ctx.restore();
  }
  function strokePixel(a, b) {
    var c = cell(), x0 = Math.floor(a.x / c), y0 = Math.floor(a.y / c), x1 = Math.floor(b.x / c), y1 = Math.floor(b.y / c);
    var steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (var i = 0; i <= steps; i++) paintCell(Math.round(x0 + (x1 - x0) * i / steps) * c, Math.round(y0 + (y1 - y0) * i / steps) * c);
  }
  function emitGlow(a, b) {
    var vx = (b.x - a.x) * 6, vy = (b.y - a.y) * 6;
    var pa = mirrorPoints(b.x, b.y), base = rainbow ? null : currentColor();
    pa.forEach(function (p) {
      for (var i = 0; i < 2; i++) {
        particles.push({ x: p.x, y: p.y, vx: vx * 0.3 + (Math.random() - 0.5) * 80, vy: vy * 0.3 + (Math.random() - 0.5) * 80, life: 1, r: size() * (0.3 + Math.random() * 0.5), color: base || currentColor() });
      }
    });
    if (particles.length > 1600) particles.splice(0, particles.length - 1600);
  }
  function stepGlow(dt) {
    if (!particles.length || !ctx) return;
    var t = performance.now() / 1000, sp = C.speed * K.mode().speed;
    ctx.save();
    ctx.globalCompositeOperation = eraser ? 'destination-out' : 'lighter';
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      var ang = Math.sin(p.x * 0.01 + t) * Math.cos(p.y * 0.012 - t * 0.7) * Math.PI * 2;
      p.vx += Math.cos(ang) * 60 * dt * sp; p.vy += Math.sin(ang) * 60 * dt * sp;
      p.vx *= 0.96; p.vy *= 0.96;
      p.x += p.vx * dt * sp; p.y += p.vy * dt * sp;
      p.life -= dt * 0.8;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      ctx.globalAlpha = p.life * 0.35;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.r * p.life), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  function strokeTo(p) {
    if (!last) { last = p; if (tool === 'pixel') strokePixel(p, p); return; }
    if (tool === 'pixel') strokePixel(last, p);
    else if (tool === 'fluid') emitGlow(last, p);
    else strokeMandala(last, p);
    last = p;
  }

  canvas.addEventListener('pointerdown', function (e) {
    if (!ctx) return;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* unsupported */ }
    snapshot();
    drawing = true; last = null;
    strokeTo(K.pos(e, canvas));
    if (tool === 'mandala') strokeMandala(last, { x: last.x + 0.1, y: last.y + 0.1 });
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!drawing) return;
    var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (var i = 0; i < evs.length; i++) strokeTo(K.pos(evs[i], canvas));
  });
  function end() { drawing = false; last = null; }
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  function exportPng() {
    var out = document.createElement('canvas');
    out.width = canvas.width; out.height = canvas.height;
    var o = out.getContext('2d');
    if (!o) return null;
    o.fillStyle = K.theme().bg; o.fillRect(0, 0, out.width, out.height);
    o.drawImage(canvas, 0, 0);
    return out.toDataURL('image/png');
  }
  K.on('undo', function () {
    var img = undo.pop();
    if (img && ctx) ctx.putImageData(img, 0, 0); else K.toast('Nothing to undo');
  });
  K.on('clear', function () { if (!ctx) return; snapshot(); particles = []; ctx.clearRect(0, 0, W, H); });
  K.on('save', function () {
    var url = exportPng();
    if (!url) return;
    try {
      var a = document.createElement('a');
      a.href = url; a.download = (C.slug || 'artwork') + '.png';
      document.body.appendChild(a); a.click(); a.parentNode.removeChild(a);
    } catch (e) { K.report(e); }
    previewImg.src = url;
    preview.classList.add('show');
    K.toast('Saved PNG');
    K.haptic('medium');
  });
  K.on('closepreview', function () { preview.classList.remove('show'); });
  K.onTheme(buildSwatches);
  window.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) { e.preventDefault(); var img = undo.pop(); if (img && ctx) ctx.putImageData(img, 0, 0); }
  });

  K.tabs(document.querySelector('.art-bar'), tool, setTool);
  buildSwatches();
  var prev = 0;
  function frame(ts) {
    var dt = prev ? Math.min(0.05, (ts - prev) / 1000) : 0.016;
    prev = ts;
    try { stepGlow(dt); } catch (err) { K.report(err); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  } catch (err) { K.report(err); }
})();`;

/** Focus timer (SVG ring) + habit streak tracker. */
export const TIMER_JS = String.raw`(function () {
  var K = window.PPKit;
  if (!K) return;
  try {
  var C = K.cfg;
  var subject = (C.timer && C.timer.subject) || 'pomodoro';
  var CIRC = 2 * Math.PI * 112;
  var presets = subject === 'countdown' ? [1, 3, 5, 10] : [5, 15, 25, 50];
  var preset = subject === 'countdown' ? 5 : 25;
  var phase = 'focus', running = false, endAt = 0, remaining = 0, total = 0, sessions = 0;
  var stats = { days: {}, totalMin: 0 };
  var habits = null;
  var prog = document.getElementById('tm-prog'), timeEl = document.getElementById('tm-time'), labelEl = document.getElementById('tm-label');
  var ring = document.getElementById('tm-ring-wrap'), presetsEl = document.getElementById('tm-presets'), statsEl = document.getElementById('tm-stats');
  var list = document.getElementById('tm-list'), newInput = document.getElementById('tm-new'), addBtn = document.getElementById('tm-add-btn');

  function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function daysAgo(n) { var d = new Date(); d.setDate(d.getDate() - n); return dayKey(d); }
  function factor() { var m = K.mode(); return Math.max(0.2, m.difficulty / (m.speed * C.speed)); }
  function phaseMinutes() { return phase === 'break' ? (sessions > 0 && sessions % 4 === 0 ? 15 : 5) : preset * factor(); }
  function fmt(ms) { var s = Math.max(0, Math.ceil(ms / 1000)), m = Math.floor(s / 60); return String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }

  function setPhase(p) {
    phase = p; running = false;
    total = Math.round(phaseMinutes() * 60000);
    remaining = total;
    K.setBtn('start', '▶', 'Start');
    render();
  }
  function render() {
    var left = running ? Math.max(0, endAt - Date.now()) : remaining;
    timeEl.textContent = fmt(left);
    var m = K.mode();
    labelEl.textContent = (phase === 'break' ? 'Break' : subject === 'countdown' ? 'Countdown' : 'Focus') + (m.name !== 'Classic' ? ' · ' + m.name : '');
    prog.style.strokeDashoffset = String(CIRC * (1 - (total ? left / total : 0)));
    ring.classList.toggle('breathe', running && m.visual === 'calm');
  }
  function renderPresets() {
    presetsEl.innerHTML = '';
    presets.forEach(function (p) {
      var b = document.createElement('button');
      b.className = 'pp-btn' + (p === preset ? ' on' : '');
      b.textContent = p + ' min';
      b.addEventListener('click', function () { preset = p; renderPresets(); setPhase('focus'); K.haptic('light'); });
      presetsEl.appendChild(b);
    });
  }
  function streakDays(dates) {
    var set = {}; (dates || []).forEach(function (d) { set[d] = true; });
    var n = 0, i = set[dayKey()] ? 0 : 1;
    while (set[daysAgo(i)]) { n++; i++; }
    return n;
  }
  function renderStats() {
    var today = stats.days[dayKey()] || 0;
    var streak = streakDays(Object.keys(stats.days));
    statsEl.textContent = '🍅 ' + today + ' today · ⏱ ' + Math.round(stats.totalMin) + ' min total · 🔥 ' + streak + '-day streak';
  }
  function complete() {
    running = false; remaining = 0;
    K.sfx.chime(); K.haptic('heavy');
    ring.classList.remove('done'); void ring.offsetWidth; ring.classList.add('done');
    if (phase === 'focus') {
      sessions++;
      var k = dayKey();
      stats.days[k] = (stats.days[k] || 0) + 1;
      stats.totalMin += total / 60000;
      K.store.set('focusStats', stats);
      renderStats();
      K.toast('Session complete! Take a break.');
      setPhase(subject === 'countdown' ? 'focus' : 'break');
    } else {
      K.toast('Break over — back to it!');
      setPhase('focus');
    }
  }
  function toggle() {
    K.audio();
    if (running) { remaining = Math.max(0, endAt - Date.now()); running = false; K.setBtn('start', '▶', 'Resume'); }
    else { if (remaining <= 0) setPhase(phase); endAt = Date.now() + remaining; running = true; K.setBtn('start', '⏸', 'Pause'); }
    render();
  }

  function emojiFor(name) {
    var n = name.toLowerCase(), map = [['water', '💧'], ['drink', '💧'], ['read', '📚'], ['book', '📚'], ['run', '🏃'], ['walk', '🚶'], ['move', '🏃'], ['gym', '💪'], ['workout', '💪'], ['sleep', '😴'], ['meditat', '🧘'], ['stretch', '🧘'], ['code', '💻'], ['study', '📖'], ['journal', '📝'], ['write', '📝'], ['fruit', '🍎'], ['veg', '🥦'], ['music', '🎵'], ['practice', '🎯']];
    var found = name.match(/\p{Extended_Pictographic}/u);
    if (found) return found[0];
    for (var i = 0; i < map.length; i++) if (n.indexOf(map[i][0]) >= 0) return map[i][1];
    return '✅';
  }
  function renderHabits() {
    list.innerHTML = '';
    if (!habits.length) { var li = document.createElement('li'); li.className = 'tm-stats'; li.textContent = 'Add your first habit above ✨'; list.appendChild(li); return; }
    habits.forEach(function (h) {
      var li = document.createElement('li'); li.className = 'tm-item';
      var em = document.createElement('span'); em.className = 'tm-emoji'; em.textContent = h.emoji;
      var info = document.createElement('div'); info.className = 'tm-info';
      var name = document.createElement('div'); name.className = 'tm-name'; name.textContent = h.name;
      var week = document.createElement('div'); week.className = 'tm-week';
      for (var i = 6; i >= 0; i--) { var dot = document.createElement('span'); dot.className = 'tm-dot' + (h.days.indexOf(daysAgo(i)) >= 0 ? ' on' : ''); week.appendChild(dot); }
      info.appendChild(name); info.appendChild(week);
      var streak = document.createElement('span'); streak.className = 'tm-streak';
      var s = streakDays(h.days); h.best = Math.max(h.best || 0, s);
      streak.textContent = '🔥 ' + s + (h.best > s ? ' · best ' + h.best : '');
      var done = document.createElement('button'); done.className = 'tm-done' + (h.days.indexOf(dayKey()) >= 0 ? ' on' : '');
      done.textContent = '✓'; done.setAttribute('aria-label', 'Mark ' + h.name + ' done today');
      done.addEventListener('click', function () {
        var k = dayKey(), idx = h.days.indexOf(k);
        if (idx >= 0) h.days.splice(idx, 1); else { h.days.push(k); K.sfx.tone(660, 0.12, 'triangle', 0.15, 990); K.haptic('medium'); }
        if (h.days.length > 400) h.days = h.days.slice(-400);
        saveHabits(); renderHabits();
      });
      var del = document.createElement('button'); del.className = 'tm-del'; del.textContent = '✕'; del.setAttribute('aria-label', 'Delete ' + h.name);
      del.addEventListener('click', function () { habits = habits.filter(function (x) { return x !== h; }); saveHabits(); renderHabits(); });
      li.appendChild(em); li.appendChild(info); li.appendChild(streak); li.appendChild(done); li.appendChild(del);
      list.appendChild(li);
    });
  }
  function saveHabits() { K.store.set('habits', habits); }
  function addHabit() {
    var name = (newInput.value || '').trim();
    if (!name) return;
    habits.push({ id: Date.now().toString(36), name: name.replace(/\p{Extended_Pictographic}/gu, '').trim() || name, emoji: emojiFor(name), days: [], best: 0 });
    newInput.value = '';
    saveHabits(); renderHabits();
    K.haptic('light');
  }
  addBtn.addEventListener('click', addHabit);
  newInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); addHabit(); } });

  K.on('start', toggle);
  K.on('reset', function () { setPhase(phase); });
  K.on('skip', function () { setPhase(phase === 'focus' && subject !== 'countdown' ? 'break' : 'focus'); });
  K.on('sound', function (b) { var m = !K.isMuted(); K.setMuted(m); b.classList.toggle('on', m); K.setBtn('sound', m ? '🔕' : '🔔', null); K.toast(m ? 'Chime off' : 'Chime on'); });
  K.onMode(function () { if (!running) setPhase(phase); else render(); });
  window.addEventListener('keydown', function (e) { if (e.key === ' ' && !(e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) { e.preventDefault(); toggle(); } });

  K.tabs(document.querySelector('.tm'), (C.timer && C.timer.tab) || 'focus');
  renderPresets();
  setPhase('focus');
  renderStats();
  habits = [];
  renderHabits();
  K.store.get('focusStats').then(function (s) { if (s && s.days) { stats = s; renderStats(); } });
  K.store.get('habits').then(function (h) {
    habits = Array.isArray(h) ? h.filter(function (x) { return x && x.name; }).map(function (x) { return { id: x.id, name: x.name, emoji: x.emoji || '✅', days: Array.isArray(x.days) ? x.days : [], best: x.best || 0 }; })
      : [{ id: 'water', name: 'Drink water', emoji: '💧', days: [], best: 0 }, { id: 'move', name: 'Move 15 min', emoji: '🏃', days: [], best: 0 }, { id: 'read', name: 'Read 10 pages', emoji: '📚', days: [], best: 0 }];
    renderHabits();
  });
  setInterval(function () {
    try {
      if (running && Date.now() >= endAt) complete(); else if (running) render();
    } catch (err) { K.report(err); }
  }, 250);
  } catch (err) { K.report(err); }
})();`;

/** Decision wheel, dice roller and unit converter + safe calculator. */
export const CONVERTER_JS = String.raw`(function () {
  var K = window.PPKit;
  if (!K) return;
  try {
  var C = K.cfg;
  var tab = (C.tool && C.tool.subject) || 'wheel';
  var history = [];
  var UNITS = {
    Length: { m: 1, km: 1000, cm: 0.01, mm: 0.001, mi: 1609.344, yd: 0.9144, ft: 0.3048, 'in': 0.0254 },
    Weight: { kg: 1, g: 0.001, lb: 0.45359237, oz: 0.028349523125, st: 6.35029318 },
    Volume: { L: 1, mL: 0.001, gal: 3.785411784, qt: 0.946352946, cup: 0.2365882365, 'fl oz': 0.0295735295625 },
    Speed: { 'm/s': 1, 'km/h': 1 / 3.6, mph: 0.44704, knot: 0.514444 },
    Data: { B: 1, KB: 1e3, MB: 1e6, GB: 1e9, KiB: 1024, MiB: 1048576, GiB: 1073741824 },
    Temperature: { '°C': 'c', '°F': 'f', K: 'k' }
  };
  var $ = function (id) { return document.getElementById(id); };

  // ----- history -----
  function addHistory(kind, text) {
    history.unshift({ kind: kind, text: text, t: Date.now() });
    if (history.length > 30) history.length = 30;
    K.store.set('history', history);
    renderHistory();
  }
  function renderHistory() {
    var ul = $('cv-hist');
    ul.innerHTML = '';
    if (!history.length) { var e = document.createElement('li'); e.textContent = 'Nothing yet'; ul.appendChild(e); return; }
    history.slice(0, 12).forEach(function (h) {
      var li = document.createElement('li'), span = document.createElement('span'), time = document.createElement('time');
      span.textContent = h.kind + ' · ' + h.text;
      var d = new Date(h.t); time.textContent = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
      li.appendChild(span); li.appendChild(time); ul.appendChild(li);
    });
  }

  // ----- wheel -----
  var wheelCanvas = $('cv-wheel-canvas'), optionsEl = $('cv-options');
  var wv = K.fit(wheelCanvas, function () { if (wv) drawWheel(); });
  var angle = 0, vel = 0, spinning = false, lastIdx = -1;
  function options() { var o = optionsEl.value.split(/[,\n]/).map(function (s) { return s.trim(); }).filter(Boolean); return o.length ? o.slice(0, 24) : ['Yes', 'No']; }
  function idxAtPointer(opts) {
    var seg = Math.PI * 2 / opts.length;
    var a = ((-Math.PI / 2 - angle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    return Math.floor(a / seg) % opts.length;
  }
  function drawWheel() {
    var ctx = wv.ctx; if (!ctx) return;
    var t = K.theme(), w = wv.w, h = wv.h, r = Math.min(w, h) / 2 - 6, cx = w / 2, cy = h / 2, opts = options(), seg = Math.PI * 2 / opts.length;
    ctx.clearRect(0, 0, w, h);
    var cols = [t.primary, t.secondary, K.rgba(t.primary, 0.6), K.rgba(t.secondary, 0.6)];
    for (var i = 0; i < opts.length; i++) {
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, angle + i * seg, angle + (i + 1) * seg); ctx.closePath();
      ctx.fillStyle = cols[i % (opts.length % 2 && i === opts.length - 1 ? 3 : cols.length)]; ctx.fill();
      ctx.strokeStyle = t.bg; ctx.lineWidth = 2; ctx.stroke();
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle + (i + 0.5) * seg);
      ctx.fillStyle = t.bg; ctx.font = '800 ' + Math.max(10, Math.min(18, r / 8)) + 'px system-ui, sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      var label = opts[i].length > 14 ? opts[i].slice(0, 13) + '…' : opts[i];
      ctx.fillText(label, r - 12, 0);
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.14, 0, Math.PI * 2); ctx.fillStyle = t.surface; ctx.fill();
    ctx.strokeStyle = t.text; ctx.lineWidth = 3; ctx.stroke();
  }
  function spin() {
    if (spinning) return;
    K.audio();
    vel = (10 + Math.random() * 8) * Math.max(0.5, K.mode().speed);
    spinning = true;
    $('cv-wheel-result').textContent = 'Spinning…';
  }
  function stepWheel(dt) {
    if (!spinning) return;
    angle += vel * dt;
    vel *= Math.exp(-dt * 1.1 / Math.max(0.5, K.mode().speed));
    var opts = options(), idx = idxAtPointer(opts);
    if (idx !== lastIdx) { lastIdx = idx; K.sfx.tone(1200, 0.02, 'square', 0.04); }
    if (vel < 0.08) {
      spinning = false; vel = 0;
      var win = opts[idx];
      $('cv-wheel-result').textContent = '🎉 ' + win;
      K.toast(win + '!'); K.haptic('heavy'); K.sfx.chime();
      addHistory('Wheel', win);
    }
    drawWheel();
  }
  optionsEl.addEventListener('input', function () { drawWheel(); K.store.set('wheelOptions', optionsEl.value); });

  // ----- dice -----
  var DIE = [4, 6, 8, 10, 12, 20], sides = 6, count = 2, rolling = false;
  function renderDiceTypes() {
    var el = $('cv-dtypes'); el.innerHTML = '';
    DIE.forEach(function (d) {
      var b = document.createElement('button');
      b.className = 'pp-btn' + (d === sides ? ' on' : ''); b.textContent = 'd' + d; b.type = 'button';
      b.addEventListener('click', function () { sides = d; renderDiceTypes(); K.haptic('light'); });
      el.appendChild(b);
    });
    $('cv-n').textContent = String(count);
  }
  function roll() {
    if (rolling) return;
    rolling = true; K.audio();
    var out = $('cv-dice-out'); out.innerHTML = '';
    var dice = [];
    for (var i = 0; i < count; i++) { var d = document.createElement('div'); d.className = 'cv-die rolling'; out.appendChild(d); dice.push(d); }
    var dur = 650 / Math.max(0.5, K.mode().speed), started = Date.now();
    var iv = setInterval(function () {
      dice.forEach(function (d) { d.textContent = String(1 + Math.floor(Math.random() * sides)); });
      K.sfx.noise(0.03, 0.05, 2000);
      if (Date.now() - started > dur) {
        clearInterval(iv);
        var vals = dice.map(function (d) { var v = 1 + Math.floor(Math.random() * sides); d.textContent = String(v); d.classList.remove('rolling'); return v; });
        var sum = vals.reduce(function (a, b) { return a + b; }, 0);
        $('cv-total').textContent = 'Total ' + sum + (vals.length > 1 ? '  (' + vals.join(' + ') + ')' : '');
        if (sides === 20 && vals.indexOf(20) >= 0) K.toast('Natural 20! 🎉');
        K.haptic('heavy'); K.sfx.tone(660, 0.15, 'triangle', 0.15, 990);
        addHistory(count + 'd' + sides, String(sum) + (vals.length > 1 ? ' [' + vals.join(',') + ']' : ''));
        rolling = false;
      }
    }, 60);
  }
  $('cv-minus').addEventListener('click', function () { count = Math.max(1, count - 1); renderDiceTypes(); });
  $('cv-plus').addEventListener('click', function () { count = Math.min(8, count + 1); renderDiceTypes(); });

  // ----- converter -----
  var cat = $('cv-cat'), from = $('cv-from'), to = $('cv-to'), input = $('cv-in'), output = $('cv-out'), expr = $('cv-expr'), exprOut = $('cv-expr-out');
  function fillSelect(sel, items, value) {
    sel.innerHTML = '';
    items.forEach(function (it) { var o = document.createElement('option'); o.value = it; o.textContent = it; sel.appendChild(o); });
    if (value != null) sel.value = value;
  }
  function setCategory(name) {
    var units = Object.keys(UNITS[name]);
    fillSelect(from, units, units[0]);
    fillSelect(to, units, units[1] || units[0]);
    convert();
  }
  function toBase(v, u, table) {
    var f = table[u];
    if (f === 'c') return v + 273.15;
    if (f === 'f') return (v - 32) * 5 / 9 + 273.15;
    if (f === 'k') return v;
    return v * f;
  }
  function fromBase(v, u, table) {
    var f = table[u];
    if (f === 'c') return v - 273.15;
    if (f === 'f') return (v - 273.15) * 9 / 5 + 32;
    if (f === 'k') return v;
    return v / f;
  }
  function pretty(n) {
    if (!isFinite(n)) return '–';
    var a = Math.abs(n);
    if (a !== 0 && (a >= 1e9 || a < 1e-4)) return n.toExponential(4);
    return String(Math.round(n * 1e6) / 1e6);
  }
  function convert() {
    var v = parseFloat(input.value), table = UNITS[cat.value];
    if (!table || isNaN(v)) { output.textContent = '–'; return null; }
    var r = fromBase(toBase(v, from.value, table), to.value, table);
    output.textContent = pretty(r) + ' ' + to.value;
    return pretty(v) + ' ' + from.value + ' = ' + pretty(r) + ' ' + to.value;
  }
  function calc(src) {
    var s = String(src).replace(/\s+/g, '').replace(/×/g, '*').replace(/÷/g, '/').replace(/,/g, '.'), i = 0;
    function peek() { return s.charAt(i); }
    function num() {
      var m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i));
      if (!m) throw new Error('Expected a number');
      i += m[0].length;
      return parseFloat(m[0]);
    }
    function atom() {
      var c = peek();
      if (c === '(') { i++; var v = sum(); if (peek() !== ')') throw new Error('Missing )'); i++; return v; }
      if (c === '-') { i++; return -power(); }
      if (c === '+') { i++; return power(); }
      if (s.slice(i, i + 4) === 'sqrt') { i += 4; return Math.sqrt(atom()); }
      if (s.slice(i, i + 2) === 'pi') { i += 2; return Math.PI; }
      return num();
    }
    function power() { var b = atom(); if (peek() === '^') { i++; return Math.pow(b, power()); } return b; }
    function product() {
      var v = power();
      for (;;) {
        var c = peek();
        if (c === '*') { i++; v *= power(); } else if (c === '/') { i++; v /= power(); } else if (c === '%') { i++; v = v / 100 * (i < s.length && /[\d(.]/.test(peek()) ? power() : 1); } else return v;
      }
    }
    function sum() {
      var v = product();
      for (;;) { var c = peek(); if (c === '+') { i++; v += product(); } else if (c === '-') { i++; v -= product(); } else return v; }
    }
    if (!s) return null;
    var out = sum();
    if (i < s.length) throw new Error('Unexpected "' + s.charAt(i) + '"');
    return out;
  }
  function runCalc() {
    try { var r = calc(expr.value); exprOut.textContent = r == null ? '' : '= ' + pretty(r); return r == null ? null : expr.value.trim() + ' = ' + pretty(r); }
    catch (e) { exprOut.textContent = e.message; return null; }
  }
  fillSelect(cat, Object.keys(UNITS), 'Length');
  cat.addEventListener('change', function () { setCategory(cat.value); });
  [from, to, input].forEach(function (el) { el.addEventListener('input', convert); el.addEventListener('change', convert); });
  $('cv-swap').addEventListener('click', function () { var a = from.value; from.value = to.value; to.value = a; convert(); K.haptic('light'); });
  expr.addEventListener('input', runCalc);
  expr.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var r = runCalc(); if (r) addHistory('Calc', r); } });

  // ----- wiring -----
  var labels = { wheel: ['🎡', 'Spin'], dice: ['🎲', 'Roll'], units: ['💾', 'Save'] };
  K.tabs(document.querySelector('.cv'), tab, function (name) {
    tab = name;
    K.setBtn('go', labels[name][0], labels[name][1]);
    if (name === 'wheel') { wv.resize(); drawWheel(); }
  });
  K.on('go', function () {
    if (tab === 'wheel') spin();
    else if (tab === 'dice') roll();
    else { var r = expr.value.trim() ? runCalc() : convert(); if (r) { addHistory(expr.value.trim() ? 'Calc' : cat.value, r); K.toast('Saved'); } }
  });
  K.on('clearhist', function () { history = []; K.store.set('history', history); renderHistory(); });
  K.onTheme(drawWheel);

  setCategory('Length');
  renderDiceTypes();
  renderHistory();
  drawWheel();
  K.store.get('history').then(function (h) { if (Array.isArray(h)) { history = h; renderHistory(); } });
  K.store.get('wheelOptions').then(function (v) { if (typeof v === 'string' && v.trim()) { optionsEl.value = v; drawWheel(); } });
  var prev = 0;
  function frame(ts) {
    var dt = prev ? Math.min(0.05, (ts - prev) / 1000) : 0.016;
    prev = ts;
    try { stepWheel(dt); } catch (err) { K.report(err); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  } catch (err) { K.report(err); }
})();`;

/** Flashcards with mastery tracking plus multiple-choice quiz. */
export const STUDY_JS = String.raw`(function () {
  var K = window.PPKit;
  if (!K) return;
  try {
  var C = K.cfg;
  var topic = (C.study && C.study.topic) || 'General';
  var KEY = 'deck:' + topic;
  var deck = ((C.study && C.study.deck) || []).map(function (p, i) { return { id: 'c' + i, q: p[0], a: p[1], box: 0 }; });
  var current = null, lastId = null, flipped = false, autoTimer = 0, autoStart = 0, quizScore = 0, quizTotal = 0, quizCard = null, tab = 'cards';
  var $ = function (id) { return document.getElementById(id); };
  var card = $('st-card'), front = $('st-front'), back = $('st-back'), modal = $('st-modal');

  function save() { K.store.set(KEY, deck); }
  function mastered() { return deck.filter(function (c) { return c.box >= 2; }).length; }
  function renderProgress() {
    var m = mastered();
    $('st-bar').style.width = (deck.length ? m / deck.length * 100 : 0) + '%';
    $('st-meta').textContent = m + ' / ' + deck.length + ' mastered';
  }
  function pickNext() {
    if (!deck.length) return null;
    var minBox = Math.min.apply(null, deck.map(function (c) { return c.box; }));
    var pool = deck.filter(function (c) { return c.box <= minBox + 1 && c.id !== lastId; });
    if (!pool.length) pool = deck;
    pool.sort(function (a, b) { return a.box - b.box || Math.random() - 0.5; });
    return pool[Math.floor(Math.random() * Math.min(pool.length, 3))];
  }
  function showCard() {
    current = pickNext();
    flipped = false;
    card.classList.remove('flipped');
    if (!current) { front.textContent = 'Add a card to start 📚'; back.textContent = ''; return; }
    lastId = current.id;
    setTimeout(function () { front.textContent = current.q; back.textContent = current.a; }, 120);
    startAuto();
    renderProgress();
  }
  function flip() {
    if (!current) return;
    flipped = !flipped;
    card.classList.toggle('flipped', flipped);
    K.haptic('light');
    K.sfx.tone(flipped ? 520 : 440, 0.06, 'sine', 0.06);
    stopAuto();
  }
  function startAuto() {
    stopAuto();
    var sp = K.mode().speed * C.speed;
    if (sp < 1.3 || tab !== 'cards') { $('st-timer-bar').style.width = '0'; return; }
    var dur = 6000 / sp;
    autoStart = Date.now();
    autoTimer = setInterval(function () {
      var f = Math.min(1, (Date.now() - autoStart) / dur);
      $('st-timer-bar').style.width = (f * 100) + '%';
      if (f >= 1) { stopAuto(); if (!flipped) flip(); }
    }, 50);
  }
  function stopAuto() { clearInterval(autoTimer); autoTimer = 0; }
  function grade(ok) {
    if (!current) return;
    if (!flipped) { flip(); return; }
    if (ok) { current.box = Math.min(4, current.box + 1); K.sfx.tone(784, 0.12, 'triangle', 0.14, 1046); K.haptic('medium'); card.classList.add('got'); setTimeout(function () { card.classList.remove('got'); }, 400); }
    else { current.box = 0; K.sfx.tone(300, 0.15, 'sine', 0.12, 220); K.haptic('light'); }
    save();
    if (deck.length && mastered() === deck.length) { K.toast('Deck mastered! 🎉'); K.sfx.chime(); }
    showCard();
  }

  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function nextQuiz() {
    var opts = $('st-opts');
    opts.innerHTML = '';
    if (deck.length < 2) { $('st-q').textContent = 'Add at least 2 cards for quiz mode'; return; }
    quizCard = pickNext();
    lastId = quizCard.id;
    var n = Math.min(deck.length, K.mode().difficulty > 1.3 ? 6 : 4);
    var wrong = shuffle(deck.filter(function (c) { return c.a !== quizCard.a; }).map(function (c) { return c.a; }))
      .filter(function (a, i, arr) { return arr.indexOf(a) === i; }).slice(0, n - 1);
    $('st-q').textContent = quizCard.q;
    shuffle(wrong.concat([quizCard.a])).forEach(function (a) {
      var b = document.createElement('button');
      b.className = 'st-opt'; b.textContent = a; b.type = 'button';
      b.addEventListener('click', function () {
        if (opts.getAttribute('data-done')) return;
        opts.setAttribute('data-done', '1');
        quizTotal++;
        var ok = a === quizCard.a;
        if (ok) { quizScore++; quizCard.box = Math.min(4, quizCard.box + 1); b.classList.add('right'); K.sfx.tone(784, 0.12, 'triangle', 0.14, 1046); K.haptic('medium'); }
        else {
          quizCard.box = 0; b.classList.add('wrong'); K.sfx.tone(300, 0.15, 'sine', 0.12, 220); K.haptic('heavy');
          Array.prototype.forEach.call(opts.children, function (x) { if (x.textContent === quizCard.a) x.classList.add('right'); });
        }
        $('st-qscore').textContent = 'Score ' + quizScore + ' / ' + quizTotal;
        save(); renderProgress();
        setTimeout(function () { opts.removeAttribute('data-done'); nextQuiz(); }, ok ? 650 : 1300);
      });
      opts.appendChild(b);
    });
  }

  card.addEventListener('click', flip);
  card.addEventListener('keydown', function (e) { if (e.key === 'Enter') flip(); });
  window.addEventListener('keydown', function (e) {
    if (modal.classList.contains('show') || (e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) return;
    if (e.key === ' ') { e.preventDefault(); flip(); }
    if (e.key === 'ArrowRight') grade(true);
    if (e.key === 'ArrowLeft') grade(false);
  });
  K.on('got', function () { if (tab === 'cards') grade(true); else nextQuiz(); });
  K.on('again', function () { if (tab === 'cards') grade(false); else nextQuiz(); });
  K.on('add', function () { modal.classList.add('show'); setTimeout(function () { $('st-in-q').focus(); }, 50); });
  K.on('cancelcard', function () { modal.classList.remove('show'); });
  K.on('savecard', function () {
    var q = $('st-in-q').value.trim(), a = $('st-in-a').value.trim();
    if (!q || !a) { K.toast('Fill in both sides'); return; }
    deck.push({ id: 'u' + Date.now().toString(36), q: q, a: a, box: 0 });
    $('st-in-q').value = ''; $('st-in-a').value = '';
    modal.classList.remove('show');
    save(); renderProgress();
    K.toast('Card added ✨');
    if (!current) showCard();
  });
  K.on('shuffle', function () { shuffle(deck); lastId = null; showCard(); K.toast('Shuffled'); });
  K.on('resetdeck', function () { deck.forEach(function (c) { c.box = 0; }); quizScore = 0; quizTotal = 0; $('st-qscore').textContent = ''; save(); showCard(); K.toast('Progress reset'); });
  K.onMode(function () { if (tab === 'cards') startAuto(); else nextQuiz(); });
  $('st-in-a').addEventListener('keydown', function (e) { if (e.key === 'Enter') { var b = document.querySelector('[data-act="savecard"]'); if (b) b.click(); } });

  K.tabs(document.querySelector('.st'), 'cards', function (name) {
    tab = name;
    K.setBtn('got', name === 'cards' ? '✓' : '⏭', name === 'cards' ? 'Got It' : 'Next');
    K.setBtn('again', name === 'cards' ? '✗' : '⏭', name === 'cards' ? 'Practice Again' : 'Skip');
    if (name === 'quiz') { stopAuto(); nextQuiz(); } else showCard();
  });
  K.store.get(KEY).then(function (saved) {
    if (Array.isArray(saved) && saved.length) {
      deck = saved.filter(function (c) { return c && c.q && c.a; }).map(function (c, i) { return { id: c.id || 's' + i, q: String(c.q), a: String(c.a), box: Number(c.box) || 0 }; });
      showCard();
    }
  });
  } catch (err) { K.report(err); }
})();`;

/** Built-in tactile puzzle suite: randomized 9x9 Sudoku, 2048 Merge, Minesweeper, and Memory Match. */
export const PUZZLE_JS = String.raw`(function () {
  var K = window.PPKit;
  if (!K) return;
  try {
  var C = K.cfg;
  var subject = (C.puzzle && C.puzzle.subject) || 'sudoku';
  var $ = function (id) { return document.getElementById(id); };
  var boardEl = $('pz-board'), padEl = $('pz-pad'), subbarEl = $('pz-subbar');
  var leftEl = $('pz-left'), midEl = $('pz-mid'), rightEl = $('pz-right');
  var bannerEl = $('pz-banner'), bTitleEl = $('pz-btitle'), bSubEl = $('pz-bsub'), bActEl = $('pz-bact');
  if (!boardEl || !padEl) return;

  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
  function fmtTime(sec) {
    var s = Math.max(0, Math.floor(sec));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }
  function showBanner(title, sub, actLabel, onAct) {
    if (!bannerEl) return;
    if (bTitleEl) bTitleEl.textContent = title;
    if (bSubEl) bSubEl.textContent = sub;
    if (bActEl) {
      bActEl.textContent = actLabel || 'Play Again';
      bActEl.onclick = onAct;
    }
    bannerEl.hidden = false;
  }
  function hideBanner() { if (bannerEl) bannerEl.hidden = true; }

  K.on('sound', function (b) {
    var m = !K.isMuted(); K.setMuted(m);
    if (b) b.classList.toggle('on', m);
    K.setBtn('sound', m ? '🔇' : '🔊', null);
    K.toast(m ? 'Sound muted' : 'Sound on');
  });

  // =========================================================================
  // SUDOKU 9x9 (true randomized Latin-square generator + notes + hints)
  // =========================================================================
  if (subject === 'sudoku') {
    var diff = 'easy';
    var BLANKS = { easy: 34, medium: 45, hard: 53 };
    var sol = [], grid = [], fixed = [], notes = [], undo = [], sel = 0, notesMode = false, mistakes = 0, sec = 0, won = false, wrongMask = [];
    var cells = [], padBtns = [], solvedCount = 0;

    function makeSolution() {
      var digits = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      var bandOrder = shuffle([0, 1, 2]), stackOrder = shuffle([0, 1, 2]);
      var rowMap = [], colMap = [];
      bandOrder.forEach(function (b) { shuffle([0, 1, 2]).forEach(function (r) { rowMap.push(b * 3 + r); }); });
      stackOrder.forEach(function (s) { shuffle([0, 1, 2]).forEach(function (c) { colMap.push(s * 3 + c); }); });
      var out = [];
      for (var r = 0; r < 9; r++) {
        for (var c = 0; c < 9; c++) {
          var mr = rowMap[r], mc = colMap[c];
          out.push(digits[(mr * 3 + Math.floor(mr / 3) + mc) % 9]);
        }
      }
      return out;
    }
    function buildSudokuBoard() {
      boardEl.innerHTML = '';
      boardEl.className = 'pz-board pz-sudoku';
      cells = [];
      for (var i = 0; i < 81; i++) {
        var r = Math.floor(i / 9), c = i % 9;
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'pz-cell' + (c === 2 || c === 5 ? ' pz-br' : '') + (r === 2 || r === 5 ? ' pz-bb' : '');
        b.setAttribute('data-pz-cell', String(i));
        b.setAttribute('aria-label', 'Row ' + (r + 1) + ' Col ' + (c + 1));
        (function (idx) {
          b.addEventListener('click', function () { sel = idx; renderSudoku(); K.haptic('light'); });
        })(i);
        boardEl.appendChild(b);
        cells.push(b);
      }
      padEl.innerHTML = '';
      padEl.className = 'pz-pad pz-numpad';
      padBtns = [];
      for (var d = 1; d <= 9; d++) {
        var pb = document.createElement('button');
        pb.type = 'button'; pb.className = 'pp-btn pz-key'; pb.textContent = String(d);
        pb.setAttribute('aria-label', 'Number ' + d);
        (function (val) {
          pb.addEventListener('click', function () { enterDigit(val); });
        })(d);
        padEl.appendChild(pb);
        padBtns.push(pb);
      }
      var eb = document.createElement('button');
      eb.type = 'button'; eb.className = 'pp-btn pz-key pz-erase'; eb.textContent = '⌫';
      eb.setAttribute('aria-label', 'Erase cell');
      eb.addEventListener('click', function () { enterDigit(0); });
      padEl.appendChild(eb);
    }
    function renderDiffBar() {
      if (!subbarEl) return;
      subbarEl.innerHTML = '';
      ['easy', 'medium', 'hard'].forEach(function (k) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'pp-tab' + (diff === k ? ' active' : '');
        b.textContent = k.charAt(0).toUpperCase() + k.slice(1);
        b.addEventListener('click', function () { if (diff !== k) { diff = k; newSudoku(); } });
        subbarEl.appendChild(b);
      });
    }
    function hasConflict(idx, val) {
      if (!val) return false;
      var r = Math.floor(idx / 9), c = idx % 9, br = Math.floor(r / 3) * 3, bc = Math.floor(c / 3) * 3;
      for (var k = 0; k < 9; k++) {
        var ri = r * 9 + k, ci = k * 9 + c, bi = (br + Math.floor(k / 3)) * 9 + (bc + (k % 3));
        if ((ri !== idx && grid[ri] === val) || (ci !== idx && grid[ci] === val) || (bi !== idx && grid[bi] === val)) return true;
      }
      return false;
    }
    function renderSudoku() {
      var counts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      for (var i = 0; i < 81; i++) if (grid[i]) counts[grid[i]]++;
      var sr = Math.floor(sel / 9), sc = sel % 9, sVal = grid[sel];
      var sBr = Math.floor(sr / 3), sBc = Math.floor(sc / 3);
      for (var i = 0; i < 81; i++) {
        var r = Math.floor(i / 9), c = i % 9, cell = cells[i];
        var v = grid[i];
        var peer = r === sr || c === sc || (Math.floor(r / 3) === sBr && Math.floor(c / 3) === sBc);
        var conflict = v ? (hasConflict(i, v) || !!wrongMask[i]) : false;
        cell.classList.toggle('sel', i === sel);
        cell.classList.toggle('peer', peer && i !== sel);
        cell.classList.toggle('same', !!sVal && v === sVal && i !== sel);
        cell.classList.toggle('fixed', !!fixed[i]);
        cell.classList.toggle('bad', conflict);
        if (v) {
          cell.textContent = String(v);
        } else if (notes[i]) {
          var nh = '<span class="pz-notes">';
          for (var n = 1; n <= 9; n++) nh += '<i>' + ((notes[i] & (1 << n)) ? n : '') + '</i>';
          cell.innerHTML = nh + '</span>';
        } else {
          cell.textContent = '';
        }
      }
      for (var d = 1; d <= 9; d++) {
        if (padBtns[d - 1]) padBtns[d - 1].classList.toggle('done', counts[d] >= 9);
      }
      if (leftEl) leftEl.textContent = diff.toUpperCase() + (notesMode ? ' · NOTES' : '');
      if (midEl) midEl.textContent = 'Mistakes: ' + mistakes;
      if (rightEl) rightEl.textContent = fmtTime(sec) + (solvedCount ? ' · ★' + solvedCount : '');
    }
    function saveSudoku() {
      K.store.set('sudokuState', { diff: diff, sol: sol, grid: grid, fixed: fixed, notes: notes, mistakes: mistakes, sec: sec, won: won });
    }
    function checkWin() {
      for (var i = 0; i < 81; i++) if (!grid[i] || hasConflict(i, grid[i])) return;
      won = true; solvedCount++;
      K.store.set('sudokuStats', { solved: solvedCount });
      saveSudoku();
      K.sfx.chime(); K.haptic('heavy');
      showBanner('Sudoku Solved!', diff.toUpperCase() + ' · ' + fmtTime(sec) + ' · ' + mistakes + ' mistakes', 'New Puzzle', newSudoku);
    }
    function enterDigit(val) {
      if (won || sel < 0 || sel >= 81 || fixed[sel]) return;
      K.audio();
      undo.push({ idx: sel, val: grid[sel], note: notes[sel] });
      if (undo.length > 80) undo.shift();
      wrongMask[sel] = false;
      if (val === 0) {
        grid[sel] = 0; notes[sel] = 0;
        K.sfx.tone(300, 0.05, 'sine', 0.06);
      } else if (notesMode) {
        grid[sel] = 0;
        notes[sel] ^= (1 << val);
        K.sfx.tone(520, 0.04, 'triangle', 0.05);
      } else {
        grid[sel] = val; notes[sel] = 0;
        if (hasConflict(sel, val) || val !== sol[sel]) {
          mistakes++;
          K.sfx.tone(220, 0.12, 'sawtooth', 0.08, 170);
          K.haptic('medium');
        } else {
          // Clear matching pencil marks in row/col/box
          var r = Math.floor(sel / 9), c = sel % 9, br = Math.floor(r / 3) * 3, bc = Math.floor(c / 3) * 3;
          for (var k = 0; k < 9; k++) {
            notes[r * 9 + k] &= ~(1 << val);
            notes[k * 9 + c] &= ~(1 << val);
            notes[(br + Math.floor(k / 3)) * 9 + (bc + (k % 3))] &= ~(1 << val);
          }
          K.sfx.tone(660, 0.07, 'sine', 0.08, 780);
          K.haptic('light');
        }
      }
      renderSudoku(); saveSudoku(); checkWin();
    }
    function newSudoku() {
      hideBanner();
      sol = makeSolution(); grid = sol.slice(); fixed = []; notes = []; undo = []; wrongMask = [];
      for (var i = 0; i < 81; i++) { fixed.push(true); notes.push(0); wrongMask.push(false); }
      var indices = shuffle(Array.from({ length: 81 }, function (_, i) { return i; }));
      var blanks = BLANKS[diff] || 34;
      for (var k = 0; k < blanks; k++) { var idx = indices[k]; grid[idx] = 0; fixed[idx] = false; }
      sel = grid.indexOf(0); if (sel < 0) sel = 0;
      mistakes = 0; sec = 0; won = false;
      renderDiffBar(); renderSudoku(); saveSudoku();
    }
    K.on('newpz', newSudoku);
    K.on('undo', function () {
      var last = undo.pop();
      if (!last) { K.toast('Nothing to undo'); return; }
      grid[last.idx] = last.val; notes[last.idx] = last.note; wrongMask[last.idx] = false; sel = last.idx;
      renderSudoku(); saveSudoku();
    });
    K.on('notes', function (b) {
      notesMode = !notesMode;
      if (b) b.classList.toggle('on', notesMode);
      renderSudoku();
      K.toast(notesMode ? 'Pencil notes ON' : 'Pencil notes OFF');
    });
    K.on('hint', function () {
      if (won) return;
      var target = (!fixed[sel] && grid[sel] !== sol[sel]) ? sel : -1;
      if (target < 0) {
        for (var i = 0; i < 81; i++) if (!grid[i]) { target = i; break; }
      }
      if (target < 0) return;
      sel = target; grid[target] = sol[target]; notes[target] = 0; wrongMask[target] = false;
      K.sfx.tone(880, 0.1, 'triangle', 0.1);
      renderSudoku(); saveSudoku(); checkWin();
      K.toast('Hint placed');
    });
    K.on('check', function () {
      var bad = 0;
      for (var i = 0; i < 81; i++) {
        if (!fixed[i] && grid[i] && grid[i] !== sol[i]) { wrongMask[i] = true; bad++; }
        else wrongMask[i] = false;
      }
      renderSudoku();
      K.toast(bad ? bad + ' cell(s) need another look' : 'Looking great so far!');
    });
    K.onMode(function (m) {
      if (/easy|zen|kids/i.test(m.name)) diff = 'easy';
      else if (/hard|pro|insane/i.test(m.name)) diff = 'hard';
      else diff = 'medium';
      renderDiffBar(); renderSudoku();
    });
    window.addEventListener('keydown', function (e) {
      if (e.key >= '1' && e.key <= '9') enterDigit(Number(e.key));
      else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') enterDigit(0);
      else if (e.key === 'n' || e.key === 'N') { notesMode = !notesMode; renderSudoku(); }
      else if (e.key === 'ArrowRight') { sel = Math.floor(sel / 9) * 9 + ((sel % 9 + 1) % 9); renderSudoku(); }
      else if (e.key === 'ArrowLeft') { sel = Math.floor(sel / 9) * 9 + ((sel % 9 + 8) % 9); renderSudoku(); }
      else if (e.key === 'ArrowDown') { sel = (sel + 9) % 81; renderSudoku(); }
      else if (e.key === 'ArrowUp') { sel = (sel + 72) % 81; renderSudoku(); }
    });
    setInterval(function () { if (!won && !document.hidden) { sec++; if (rightEl) rightEl.textContent = fmtTime(sec) + (solvedCount ? ' · ★' + solvedCount : ''); } }, 1000);
    buildSudokuBoard();
    newSudoku();
    K.store.get('sudokuStats').then(function (s) { if (s && typeof s.solved === 'number') { solvedCount = s.solved; renderSudoku(); } });
    K.store.get('sudokuState').then(function (st) {
      if (st && Array.isArray(st.grid) && st.grid.length === 81 && Array.isArray(st.sol) && st.sol.length === 81 && !st.won) {
        diff = st.diff || 'easy'; sol = st.sol; grid = st.grid; fixed = st.fixed; notes = st.notes || notes;
        mistakes = st.mistakes || 0; sec = st.sec || 0; won = false;
        renderDiffBar(); renderSudoku();
      }
    });
    return;
  }

  // =========================================================================
  // 2048 SLIDING MERGE PUZZLE
  // =========================================================================
  if (subject === '2048') {
    var b2048 = [], undo2048 = [], score = 0, best = 0, won2048 = false;
    boardEl.className = 'pz-board pz-2048';
    padEl.className = 'pz-pad pz-dpad';
    var tiles = [];
    for (var i = 0; i < 16; i++) {
      var t = document.createElement('div'); t.className = 'pz-tile'; boardEl.appendChild(t); tiles.push(t);
    }
    [['◀', 'left', -1], ['▲', 'up', -2], ['▼', 'down', 2], ['▶', 'right', 1]].forEach(function (d) {
      var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'pp-btn pz-dkey';
      btn.textContent = d[0]; btn.setAttribute('aria-label', 'Slide ' + d[1]);
      btn.addEventListener('click', function () { slide(d[1]); });
      padEl.appendChild(btn);
    });
    function spawnTile() {
      var empty = [];
      for (var i = 0; i < 16; i++) if (!b2048[i]) empty.push(i);
      if (empty.length) b2048[empty[Math.floor(Math.random() * empty.length)]] = Math.random() < 0.9 ? 2 : 4;
    }
    function render2048() {
      for (var i = 0; i < 16; i++) {
        var v = b2048[i];
        tiles[i].textContent = v ? String(v) : '';
        tiles[i].setAttribute('data-v', String(v));
      }
      if (leftEl) leftEl.textContent = 'SCORE ' + score;
      if (midEl) midEl.textContent = '';
      if (rightEl) rightEl.textContent = 'BEST ' + best;
    }
    function canMove() {
      for (var i = 0; i < 16; i++) {
        if (!b2048[i]) return true;
        if (i % 4 < 3 && b2048[i] === b2048[i + 1]) return true;
        if (i < 12 && b2048[i] === b2048[i + 4]) return true;
      }
      return false;
    }
    function slide(dir) {
      var prev = b2048.slice(), prevScore = score, moved = false;
      for (var line = 0; line < 4; line++) {
        var idxs = [];
        for (var k = 0; k < 4; k++) {
          var r = dir === 'up' ? k : dir === 'down' ? 3 - k : line;
          var c = dir === 'left' ? k : dir === 'right' ? 3 - k : line;
          idxs.push(r * 4 + c);
        }
        var vals = idxs.map(function (i) { return b2048[i]; }).filter(Boolean);
        for (var j = 0; j < vals.length - 1; j++) {
          if (vals[j] === vals[j + 1]) { vals[j] *= 2; score += vals[j]; vals.splice(j + 1, 1); }
        }
        while (vals.length < 4) vals.push(0);
        for (var k = 0; k < 4; k++) {
          if (b2048[idxs[k]] !== vals[k]) moved = true;
          b2048[idxs[k]] = vals[k];
        }
      }
      if (!moved) return;
      K.audio(); K.sfx.tone(540, 0.05, 'triangle', 0.06);
      undo2048.push({ b: prev, s: prevScore }); if (undo2048.length > 20) undo2048.shift();
      spawnTile();
      if (score > best) { best = score; K.store.set('best2048', best); }
      render2048();
      if (!won2048 && b2048.some(function (v) { return v >= 2048; })) {
        won2048 = true; K.sfx.chime();
        showBanner('2048 Reached!', 'Score ' + score, 'Keep Playing', hideBanner);
      } else if (!canMove()) {
        showBanner('No Moves Left', 'Final Score ' + score, 'Try Again', new2048);
      }
    }
    function new2048() {
      hideBanner(); b2048 = Array(16).fill(0); undo2048 = []; score = 0; won2048 = false;
      spawnTile(); spawnTile(); render2048();
    }
    var swp = null;
    boardEl.addEventListener('pointerdown', function (e) { swp = { x: e.clientX, y: e.clientY }; });
    boardEl.addEventListener('pointerup', function (e) {
      if (!swp) return;
      var dx = e.clientX - swp.x, dy = e.clientY - swp.y; swp = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
      slide(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    });
    window.addEventListener('keydown', function (e) {
      var map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' };
      if (map[e.key]) { e.preventDefault(); slide(map[e.key]); }
    });
    K.on('newpz', new2048);
    K.on('undo', function () {
      var u = undo2048.pop();
      if (u) { b2048 = u.b; score = u.s; render2048(); } else K.toast('Nothing to undo');
    });
    new2048();
    K.store.get('best2048').then(function (b) { if (typeof b === 'number') { best = b; render2048(); } });
    return;
  }

  // =========================================================================
  // MINESWEEPER (9x9, safe first tap, flood fill)
  // =========================================================================
  if (subject === 'minesweeper') {
    var ROWS = 9, TOTAL = 81, MINES = 10;
    var mine = [], open = [], flag = [], adj = [], flagMode = false, firstTap = true, ended = false, mSec = 0;
    boardEl.className = 'pz-board pz-mines';
    padEl.className = 'pz-pad';
    var digBtn = document.createElement('button'); digBtn.type = 'button'; digBtn.className = 'pp-btn on'; digBtn.textContent = '⛏️ Dig';
    var flgBtn = document.createElement('button'); flgBtn.type = 'button'; flgBtn.className = 'pp-btn'; flgBtn.textContent = '🚩 Flag';
    digBtn.addEventListener('click', function () { flagMode = false; digBtn.classList.add('on'); flgBtn.classList.remove('on'); });
    flgBtn.addEventListener('click', function () { flagMode = true; flgBtn.classList.add('on'); digBtn.classList.remove('on'); });
    padEl.appendChild(digBtn); padEl.appendChild(flgBtn);
    var mCells = [];
    for (var i = 0; i < TOTAL; i++) {
      var mb = document.createElement('button'); mb.type = 'button'; mb.className = 'pz-mcell';
      (function (idx) {
        mb.addEventListener('click', function () { tapMineCell(idx, flagMode); });
        mb.addEventListener('contextmenu', function (e) { e.preventDefault(); tapMineCell(idx, true); });
      })(i);
      boardEl.appendChild(mb); mCells.push(mb);
    }
    function neighbors(idx) {
      var r = Math.floor(idx / ROWS), c = idx % ROWS, list = [];
      for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        var nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < ROWS && nc >= 0 && nc < ROWS) list.push(nr * ROWS + nc);
      }
      return list;
    }
    function placeMines(safeIdx) {
      var banned = new Set([safeIdx].concat(neighbors(safeIdx)));
      var pool = shuffle(Array.from({ length: TOTAL }, function (_, i) { return i; }).filter(function (i) { return !banned.has(i); }));
      for (var k = 0; k < MINES; k++) mine[pool[k]] = true;
      for (var i = 0; i < TOTAL; i++) adj[i] = neighbors(i).filter(function (n) { return mine[n]; }).length;
    }
    function flood(start) {
      var q = [start];
      while (q.length) {
        var cur = q.pop();
        if (open[cur] || flag[cur]) continue;
        open[cur] = true;
        if (adj[cur] === 0 && !mine[cur]) neighbors(cur).forEach(function (n) { if (!open[n]) q.push(n); });
      }
    }
    function renderMines() {
      var flags = 0;
      for (var i = 0; i < TOTAL; i++) {
        if (flag[i]) flags++;
        var cell = mCells[i];
        cell.classList.toggle('open', !!open[i]);
        cell.classList.toggle('boom', !!open[i] && !!mine[i]);
        cell.textContent = open[i] ? (mine[i] ? '💣' : adj[i] ? String(adj[i]) : '') : (flag[i] ? '🚩' : '');
      }
      if (leftEl) leftEl.textContent = '💣 ' + (MINES - flags);
      if (midEl) midEl.textContent = flagMode ? 'FLAG MODE' : 'DIG MODE';
      if (rightEl) rightEl.textContent = fmtTime(mSec);
    }
    function tapMineCell(idx, asFlag) {
      if (ended || open[idx]) return;
      K.audio();
      if (asFlag) { flag[idx] = !flag[idx]; renderMines(); K.haptic('light'); return; }
      if (flag[idx]) return;
      if (firstTap) { firstTap = false; placeMines(idx); }
      if (mine[idx]) {
        ended = true;
        for (var i = 0; i < TOTAL; i++) if (mine[i]) open[i] = true;
        renderMines(); K.sfx.tone(160, 0.25, 'sawtooth', 0.14, 70); K.haptic('heavy');
        showBanner('Boom!', 'Mine triggered at ' + fmtTime(mSec), 'Try Again', newMines);
        return;
      }
      flood(idx);
      K.sfx.tone(600, 0.05, 'sine', 0.07);
      var opened = open.filter(Boolean).length;
      if (opened >= TOTAL - MINES) {
        ended = true; K.sfx.chime();
        showBanner('Field Cleared!', 'Completed in ' + fmtTime(mSec), 'Play Again', newMines);
      }
      renderMines();
    }
    function newMines() {
      hideBanner(); mine = Array(TOTAL).fill(false); open = Array(TOTAL).fill(false); flag = Array(TOTAL).fill(false); adj = Array(TOTAL).fill(0);
      firstTap = true; ended = false; mSec = 0; renderMines();
    }
    K.on('newpz', newMines);
    setInterval(function () { if (!ended && !firstTap && !document.hidden) { mSec++; if (rightEl) rightEl.textContent = fmtTime(mSec); } }, 1000);
    newMines();
    return;
  }

  // =========================================================================
  // MEMORY CARD MATCH (4x4)
  // =========================================================================
  var EMOJIS = ['🦊', '🚀', '⚡', '🪐', '🎹', '🧬', '💎', '🌊'];
  var deck = [], matched = [], openIdx = [], moves = 0, locked = false, bestMoves = 0;
  boardEl.className = 'pz-board pz-memory';
  padEl.className = 'pz-pad';
  var memBtns = [];
  for (var i = 0; i < 16; i++) {
    var cb = document.createElement('button'); cb.type = 'button'; cb.className = 'pz-card';
    (function (idx) { cb.addEventListener('click', function () { flipCard(idx); }); })(i);
    boardEl.appendChild(cb); memBtns.push(cb);
  }
  function renderMem() {
    for (var i = 0; i < 16; i++) {
      var up = matched[i] || openIdx.indexOf(i) >= 0;
      memBtns[i].classList.toggle('up', up);
      memBtns[i].classList.toggle('hit', !!matched[i]);
      memBtns[i].textContent = up ? deck[i] : '?';
    }
    if (leftEl) leftEl.textContent = 'MOVES ' + moves;
    if (midEl) midEl.textContent = 'PAIRS ' + (matched.filter(Boolean).length / 2) + '/8';
    if (rightEl) rightEl.textContent = bestMoves ? 'BEST ' + bestMoves : 'MATCH ALL';
  }
  function flipCard(idx) {
    if (locked || matched[idx] || openIdx.indexOf(idx) >= 0) return;
    K.audio(); K.sfx.tone(520, 0.05, 'triangle', 0.07);
    openIdx.push(idx); renderMem();
    if (openIdx.length < 2) return;
    moves++;
    var a = openIdx[0], b = openIdx[1];
    if (deck[a] === deck[b]) {
      matched[a] = true; matched[b] = true; openIdx = [];
      K.sfx.tone(880, 0.1, 'sine', 0.12); K.haptic('medium'); renderMem();
      if (matched.every(Boolean)) {
        if (!bestMoves || moves < bestMoves) { bestMoves = moves; K.store.set('bestMem', bestMoves); }
        K.sfx.chime();
        showBanner('All Pairs Matched!', moves + ' moves', 'Play Again', newMem);
      }
    } else {
      locked = true;
      setTimeout(function () { openIdx = []; locked = false; renderMem(); }, 520);
    }
  }
  function newMem() {
    hideBanner(); deck = shuffle(EMOJIS.concat(EMOJIS)); matched = Array(16).fill(false); openIdx = []; moves = 0; locked = false; renderMem();
  }
  K.on('newpz', newMem);
  K.store.get('bestMem').then(function (b) { if (typeof b === 'number' && b > 0) { bestMoves = b; renderMem(); } });
  newMem();
  } catch (err) { K.report(err); }
})();`;
