/**
 * Music engine: 16-step sequencer, keyboard and XY pad on top of the kit's Web Audio graph.
 *
 * Engine body: index.ts wraps it in an IIFE that binds `K = window.PPKit` and
 * reports any thrown error through `K.report`. ES2019, no modules.
 */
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
