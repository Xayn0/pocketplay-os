/**
 * Art engine: symmetric mandala brush, pixel grid and glow painter with undo and PNG export.
 *
 * Engine body: index.ts wraps it in an IIFE that binds `K = window.PPKit` and
 * reports any thrown error through `K.report`. ES2019, no modules.
 */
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
