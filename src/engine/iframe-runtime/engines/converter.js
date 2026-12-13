/**
 * Decision tools engine: spinning wheel, dice roller, unit converter and quick calculator.
 *
 * Engine body: index.ts wraps it in an IIFE that binds `K = window.PPKit` and
 * reports any thrown error through `K.report`. ES2019, no modules.
 */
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
