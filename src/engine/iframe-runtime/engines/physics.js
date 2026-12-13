/**
 * Physics sandbox engine: Verlet particles, springs, orbits, pendulums and a walker.
 *
 * Engine body: index.ts wraps it in an IIFE that binds `K = window.PPKit` and
 * reports any thrown error through `K.report`. ES2019, no modules.
 */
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
