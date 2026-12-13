/**
 * Pointer, keyboard and control-button input, then the animation loop.
 *
 * Fragment of the arcade engine. index.ts concatenates the fragments in order
 * inside one guarded IIFE, so they share a single closure (state, helpers and
 * `K = window.PPKit`). ES2019, no modules.
 */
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
