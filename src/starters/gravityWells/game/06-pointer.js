/**
 * Slingshot launching with trajectory preview and well placement.
 *
 * Fragment of the gravityWells game; see ../index.ts for how fragments are joined.
 */
// Pointer Interactions: Slingshot Launch & Well Placement
function findWellNear(x, y, radius) {
  for (var i = wells.length - 1; i >= 0; i--) {
    if (Math.hypot(wells[i].x - x, wells[i].y - y) <= radius) return i;
  }
  return -1;
}

canvas.addEventListener('pointerdown', function (ev) {
  if (!muted) ensureAudio();
  var rect = canvas.getBoundingClientRect();
  var x = ev.clientX - rect.left;
  var y = ev.clientY - rect.top;

  if (toolMode === 'attractor' || toolMode === 'repulsor') {
    var existing = findWellNear(x, y, 28);
    if (existing >= 0) {
      addPulse(wells[existing].x, wells[existing].y, '#f43f5e', 44);
      wells.splice(existing, 1);
      haptic('light');
    } else {
      var sign = toolMode === 'attractor' ? 1 : -1;
      addWell(x, y, 1.15, sign);
      addPulse(x, y, sign > 0 ? BOOT.palette.primary : BOOT.palette.secondary, 64);
      haptic('medium');
    }
    syncUi();
    return;
  }

  sling = {
    id: ev.pointerId,
    sx: x,
    sy: y,
    px: x,
    py: y,
    color: nextCometColor()
  };
  canvas.setPointerCapture(ev.pointerId);
  haptic('light');
});

canvas.addEventListener('pointermove', function (ev) {
  if (!sling || ev.pointerId !== sling.id) return;
  var rect = canvas.getBoundingClientRect();
  sling.px = ev.clientX - rect.left;
  sling.py = ev.clientY - rect.top;
});

function launchSling(ev) {
  if (!sling || (ev && ev.pointerId !== sling.id)) return;
  var dx = sling.sx - sling.px;
  var dy = sling.sy - sling.py;
  var pullDist = Math.hypot(dx, dy);
  var vx, vy;
  if (pullDist < 7) {
    // Quick tap launches a tangent orbital comet around the closest attractor
    var nearest = null;
    var bestD = 99999;
    for (var i = 0; i < wells.length; i++) {
      if (wells[i].sign < 0) continue;
      var dd = Math.hypot(wells[i].x - sling.sx, wells[i].y - sling.sy);
      if (dd < bestD) { bestD = dd; nearest = wells[i]; }
    }
    if (nearest && bestD > 20) {
      var ang = Math.atan2(sling.sy - nearest.y, sling.sx - nearest.x);
      var orbV = Math.sqrt((G_CONST * nearest.mass) / Math.max(42, bestD));
      vx = -Math.sin(ang) * orbV;
      vy = Math.cos(ang) * orbV;
    } else {
      var ra = Math.random() * Math.PI * 2;
      vx = Math.cos(ra) * 140;
      vy = Math.sin(ra) * 140;
    }
  } else {
    var launchScale = 2.6;
    vx = dx * launchScale;
    vy = dy * launchScale;
  }
  addComet(sling.sx, sling.sy, vx, vy, sling.color, 4.1);
  addPulse(sling.sx, sling.sy, sling.color, 42);
  paused = false;
  haptic('medium');
  sling = null;
  syncUi();
}

canvas.addEventListener('pointerup', launchSling);
canvas.addEventListener('pointercancel', function () { sling = null; });
