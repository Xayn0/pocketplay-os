/**
 * Rendering of terrain, walker, population ghosts and stats.
 *
 * Fragment of the miniEvoWalker game; see ../index.ts for how fragments are joined.
 */
// Rendering
function drawWalker(w, groundY, isLeader, pal) {
  var lLeg = getLegKinematics(w, w.hL, w.kL);
  var rLeg = getLegKinematics(w, w.hR, w.kR);
  var ox = viewW * 0.34 - camX;

  function sx(wx) { return ox + wx; }
  function sy(wy) { return groundY - wy; }

  ctx.save();
  ctx.globalAlpha = isLeader ? 1.0 : (w.alive ? 0.24 : 0.1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Back leg (Right)
  ctx.strokeStyle = isLeader ? pal.secondary : pal.text;
  ctx.lineWidth = isLeader ? 6 : 4;
  ctx.beginPath();
  ctx.moveTo(sx(rLeg.hipX), sy(rLeg.hipY));
  ctx.lineTo(sx(rLeg.kneeX), sy(rLeg.kneeY));
  ctx.lineTo(sx(rLeg.footX), sy(rLeg.footY));
  ctx.stroke();

  // Front leg (Left)
  ctx.strokeStyle = isLeader ? pal.primary : pal.text;
  ctx.lineWidth = isLeader ? 6 : 4;
  ctx.beginPath();
  ctx.moveTo(sx(lLeg.hipX), sy(lLeg.hipY));
  ctx.lineTo(sx(lLeg.kneeX), sy(lLeg.kneeY));
  ctx.lineTo(sx(lLeg.footX), sy(lLeg.footY));
  ctx.stroke();

  // Joints & Feet on Leader
  if (isLeader) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(sx(lLeg.kneeX), sy(lLeg.kneeY), 3.6, 0, Math.PI * 2);
    ctx.arc(sx(rLeg.kneeX), sy(rLeg.kneeY), 3.6, 0, Math.PI * 2);
    ctx.fill();

    if (w.contactL) {
      ctx.fillStyle = pal.primary;
      ctx.beginPath();
      ctx.arc(sx(lLeg.footX), groundY, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (w.contactR) {
      ctx.fillStyle = pal.secondary;
      ctx.beginPath();
      ctx.arc(sx(rLeg.footX), groundY, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Articulated Torso Capsule
  ctx.save();
  ctx.translate(sx(w.x), sy(w.y));
  ctx.rotate(w.theta);
  if (isLeader) {
    ctx.shadowColor = pal.primary;
    ctx.shadowBlur = 16;
  }
  ctx.fillStyle = isLeader ? pal.primary : pal.text;
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(-13, -18, 26, 22, 9) : ctx.rect(-13, -18, 26, 22);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Robot Visor Eye
  if (isLeader) {
    ctx.fillStyle = pal.bg;
    ctx.fillRect(2, -13, 9, 6);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(6, -12, 4, 4);
  }
  ctx.restore();
  ctx.restore();
}

function drawSparkline(pal) {
  if (bestHistory.length < 2) return;
  var boxW = Math.min(132, viewW * 0.34);
  var boxH = 44;
  var x0 = viewW - boxW - 12;
  var y0 = 64;
  if (document.documentElement.getAttribute('data-button-layout') === 'top') {
    y0 = 114;
  }

  ctx.save();
  ctx.fillStyle = pal.surface;
  ctx.globalAlpha = 0.82;
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(x0, y0, boxW, boxH, 10) : ctx.rect(x0, y0, boxW, boxH);
  ctx.fill();
  ctx.stroke();

  ctx.globalAlpha = 1;
  var maxV = Math.max(2, bestEverDist);
  ctx.strokeStyle = pal.primary;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (var i = 0; i < bestHistory.length; i++) {
    var px = x0 + 8 + (i / (bestHistory.length - 1)) * (boxW - 16);
    var py = y0 + boxH - 8 - (bestHistory[i] / maxV) * (boxH - 18);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.fillStyle = pal.text;
  ctx.globalAlpha = 0.65;
  ctx.font = '700 9px sans-serif';
  ctx.fillText('EVOLUTION', x0 + 8, y0 + 12);
  ctx.restore();
}

function draw() {
  var pal = BOOT.palette;
  var isLight = pal.mode === 'light';
  var groundY = Math.floor(viewH * 0.7);

  // Sky & subtle lab grid
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, viewW, viewH);

  var ox = viewW * 0.34 - camX;
  var gridStep = PX_PER_METER;
  var startMeter = Math.floor((camX - viewW * 0.4) / gridStep);
  var endMeter = Math.ceil((camX + viewW * 0.9) / gridStep);

  ctx.save();
  ctx.strokeStyle = isLight ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (var m = startMeter; m <= endMeter; m++) {
    var gx = ox + m * gridStep;
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, groundY);
    ctx.stroke();
  }
  ctx.restore();

  // Ground Track
  ctx.fillStyle = pal.surface;
  ctx.fillRect(0, groundY, viewW, viewH - groundY);
  ctx.fillStyle = pal.primary;
  ctx.fillRect(0, groundY, viewW, 3);

  // Distance Ruler Markers (0m, 5m, 10m...)
  ctx.save();
  ctx.font = '700 11px monospace';
  ctx.textAlign = 'center';
  for (var dm = startMeter; dm <= endMeter; dm++) {
    if (dm % 2 !== 0) continue;
    var mx = ox + dm * gridStep;
    ctx.fillStyle = isLight ? 'rgba(15,23,42,0.45)' : 'rgba(255,255,255,0.45)';
    ctx.fillRect(mx - 1, groundY + 3, 2, dm % 5 === 0 ? 12 : 6);
    if (dm % 5 === 0 || dm === 0) {
      ctx.fillText(dm + 'm', mx, groundY + 26);
    }
  }

  // All-Time Record Flag
  if (bestEverDist > 0.5) {
    var flagX = ox + bestEverDist * PX_PER_METER;
    ctx.strokeStyle = pal.secondary;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(flagX, groundY);
    ctx.lineTo(flagX, groundY - 68);
    ctx.stroke();
    ctx.fillStyle = pal.secondary;
    ctx.beginPath();
    ctx.moveTo(flagX, groundY - 68);
    ctx.lineTo(flagX + 44, groundY - 58);
    ctx.lineTo(flagX, groundY - 48);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = pal.text;
    ctx.font = '800 10px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('BEST ' + bestEverDist.toFixed(1) + 'm', flagX + 6, groundY - 72);
  }
  ctx.restore();

  // Draw Population Ghosts first, then Highlighted Leader on top
  var leader = getLeader();
  for (var i = 0; i < walkers.length; i++) {
    if (walkers[i] !== leader) {
      drawWalker(walkers[i], groundY, false, pal);
    }
  }
  if (leader) {
    drawWalker(leader, groundY, true, pal);
  }

  drawSparkline(pal);
}
