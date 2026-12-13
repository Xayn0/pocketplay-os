/**
 * Fixed-substep simulation and render loop.
 *
 * Fragment of the chaosPendulum game; see ../index.ts for how fragments are joined.
 */
// Main Physics + Render Loop
var lastTs = performance.now();
function frame(now) {
  var dt = Math.min(0.032, Math.max(0.002, (now - lastTs) / 1000));
  lastTs = now;

  if (!paused && !dragBob) {
    var substeps = 4;
    var subDt = dt / substeps;
    for (var i = 0; i < pendulums.length; i++) {
      var p = pendulums[i];
      for (var s = 0; s < substeps; s++) {
        stepRK4(p, subDt);
      }
      var pos = bobPositions(p);
      p.trail.push({ x: pos.x2, y: pos.y2 });
      while (p.trail.length > trailMax) p.trail.shift();

      // Detect velocity peak on lead pendulum for soft pentatonic chimes
      if (i === 0 && chimesEnabled) {
        var speed = Math.abs(p.w2) + Math.abs(p.w1) * 0.5;
        if (speed > p.prevSpeed) {
          p.rising = true;
        } else if (p.rising && p.prevSpeed > 5.2) {
          p.rising = false;
          playChime(Math.min(1, p.prevSpeed / 14), Math.abs(Math.round(p.a2 * 5)));
        }
        p.prevSpeed = speed;
      }
    }
  }

  // Compute live angular spread across ghosts
  if (pendulums.length > 1) {
    var minA = pendulums[0].a2;
    var maxA = pendulums[0].a2;
    for (var k = 1; k < pendulums.length; k++) {
      if (pendulums[k].a2 < minA) minA = pendulums[k].a2;
      if (pendulums[k].a2 > maxA) maxA = pendulums[k].a2;
    }
    var spreadDeg = Math.min(360, Math.abs(maxA - minA) * (180 / Math.PI));
    elSpreadReadout.textContent = spreadDeg.toFixed(1) + '°';
  } else {
    elSpreadReadout.textContent = '0.0°';
  }

  draw();
  requestAnimationFrame(frame);
}

function draw() {
  var pal = BOOT.palette;
  var isLight = pal.mode === 'light';

  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, viewW, viewH);

  // Subtle polar reference grid
  ctx.save();
  ctx.strokeStyle = isLight ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(pivotX, pivotY, armPx, 0, Math.PI * 2);
  ctx.arc(pivotX, pivotY, armPx * 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Luminous multi-color fading trails
  for (var i = pendulums.length - 1; i >= 0; i--) {
    var p = pendulums[i];
    var tr = p.trail;
    if (tr.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      var chunk = 6;
      for (var j = 1; j < tr.length; j += chunk) {
        var end = Math.min(tr.length - 1, j + chunk);
        var ratio = end / tr.length;
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = ratio * ratio * (i === 0 ? 0.92 : 0.62);
        ctx.lineWidth = (i === 0 ? 3.2 : 2.1) * (0.35 + ratio * 0.65);
        ctx.beginPath();
        ctx.moveTo(tr[j - 1].x, tr[j - 1].y);
        for (var c = j; c <= end; c++) {
          ctx.lineTo(tr[c].x, tr[c].y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Rods & Bobs
  for (var idx = pendulums.length - 1; idx >= 0; idx--) {
    var pend = pendulums[idx];
    var pos = bobPositions(pend);
    var isLead = idx === 0;

    ctx.save();
    ctx.globalAlpha = isLead ? 1 : 0.52;
    ctx.strokeStyle = isLead ? (isLight ? '#334155' : 'rgba(248,250,252,0.75)') : pend.color;
    ctx.lineWidth = isLead ? 3 : 1.6;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(pos.x1, pos.y1);
    ctx.lineTo(pos.x2, pos.y2);
    ctx.stroke();

    // Inner bob
    ctx.fillStyle = isLead ? pal.secondary : pend.color;
    ctx.beginPath();
    ctx.arc(pos.x1, pos.y1, isLead ? 9 : 5, 0, Math.PI * 2);
    ctx.fill();

    // Outer bob with glow
    ctx.shadowColor = pend.color;
    ctx.shadowBlur = isLead ? 18 : 8;
    ctx.fillStyle = pend.color;
    ctx.beginPath();
    ctx.arc(pos.x2, pos.y2, isLead ? 11 : 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Center Pivot Pin
  ctx.save();
  ctx.fillStyle = pal.text;
  ctx.beginPath();
  ctx.arc(pivotX, pivotY, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

loadPrefs().then(function (saved) {
  if (saved) {
    if (saved.gravityKey && GRAVITIES[saved.gravityKey]) gravityKey = saved.gravityKey;
    if (typeof saved.ghostCount === 'number') ghostCount = Math.max(1, Math.min(10, saved.ghostCount));
    if (typeof saved.damping === 'number') damping = saved.damping;
    if (typeof saved.trailMax === 'number') trailMax = saved.trailMax;
    if (typeof saved.chimesEnabled === 'boolean') chimesEnabled = saved.chimesEnabled;
  }
  syncUi();
  spawnSwarm(Math.PI * 0.68, Math.PI * 0.82, 0, 0);
  requestAnimationFrame(frame);
});
