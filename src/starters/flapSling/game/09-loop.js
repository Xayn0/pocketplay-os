/**
 * Main loop with a short hit-stop freeze on heavy impacts, and startup.
 *
 * Fragment of the flapSling game; see ../index.ts for how fragments are joined.
 */
// Main 60fps Loop with Hit-Stop Micro-Freeze
var lastTs = performance.now();
function loop(now) {
  var dt = Math.min(0.033, Math.max(0.001, (now - lastTs) / 1000));
  lastTs = now;
  if (hitStop > 0) {
    hitStop -= dt;
  } else {
    stepPhysics(dt);
  }
  draw();
  requestAnimationFrame(loop);
}

loadStats().then(function (loaded) {
  stats = loaded || stats;
  buildStage(1);
  requestAnimationFrame(loop);
});
