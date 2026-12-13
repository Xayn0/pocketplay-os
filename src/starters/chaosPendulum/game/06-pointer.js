/**
 * Dragging and throwing the bobs with touch or mouse.
 *
 * Fragment of the chaosPendulum game; see ../index.ts for how fragments are joined.
 */
// Direct Touch/Mouse Bob Dragging & Throwing
canvas.addEventListener('pointerdown', function (ev) {
  if (chimesEnabled) ensureAudio();
  var rect = canvas.getBoundingClientRect();
  var px = ev.clientX - rect.left;
  var py = ev.clientY - rect.top;
  var lead = pendulums[0];
  if (!lead) return;
  var pos = bobPositions(lead);
  var d2 = Math.hypot(px - pos.x2, py - pos.y2);
  var d1 = Math.hypot(px - pos.x1, py - pos.y1);
  if (d2 <= 54 || d2 <= d1) {
    dragBob = 2;
    lastDragAngle = lead.a2;
  } else {
    dragBob = 1;
    lastDragAngle = lead.a1;
  }
  dragPointerId = ev.pointerId;
  lastDragTime = performance.now();
  throwOmega = 0;
  canvas.setPointerCapture(ev.pointerId);
  haptic('light');
  updateBobDrag(px, py);
});

function updateBobDrag(px, py) {
  var lead = pendulums[0];
  if (!lead) return;
  var now = performance.now();
  var dt = Math.max(0.008, (now - lastDragTime) / 1000);
  if (dragBob === 1) {
    var ang1 = Math.atan2(px - pivotX, py - pivotY);
    var diff1 = Math.atan2(Math.sin(ang1 - lastDragAngle), Math.cos(ang1 - lastDragAngle));
    throwOmega = throwOmega * 0.45 + (diff1 / dt) * 0.55;
    lastDragAngle = ang1;
    lastDragTime = now;
    spawnSwarm(ang1, lead.a2, 0, 0);
  } else if (dragBob === 2) {
    var x1 = pivotX + armPx * Math.sin(lead.a1);
    var y1 = pivotY + armPx * Math.cos(lead.a1);
    var ang2 = Math.atan2(px - x1, py - y1);
    var diff2 = Math.atan2(Math.sin(ang2 - lastDragAngle), Math.cos(ang2 - lastDragAngle));
    throwOmega = throwOmega * 0.45 + (diff2 / dt) * 0.55;
    lastDragAngle = ang2;
    lastDragTime = now;
    spawnSwarm(lead.a1, ang2, 0, 0);
  }
}

canvas.addEventListener('pointermove', function (ev) {
  if (!dragBob || ev.pointerId !== dragPointerId) return;
  var rect = canvas.getBoundingClientRect();
  updateBobDrag(ev.clientX - rect.left, ev.clientY - rect.top);
});

function endBobDrag(ev) {
  if (!dragBob || (ev && ev.pointerId !== dragPointerId)) return;
  var lead = pendulums[0];
  if (lead) {
    var clampedW = Math.max(-14, Math.min(14, throwOmega * 0.55));
    if (dragBob === 1) {
      spawnSwarm(lead.a1, lead.a2, clampedW, 0);
    } else {
      spawnSwarm(lead.a1, lead.a2, 0, clampedW);
    }
    paused = false;
    haptic('medium');
    syncUi();
  }
  dragBob = 0;
  dragPointerId = null;
}

canvas.addEventListener('pointerup', endBobDrag);
canvas.addEventListener('pointercancel', endBobDrag);
