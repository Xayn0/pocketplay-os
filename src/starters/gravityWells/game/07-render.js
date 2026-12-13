/**
 * Render loop: wells, comets, trails and the aiming preview.
 *
 * Fragment of the gravityWells game; see ../index.ts for how fragments are joined.
 */
// Render Loop
var lastTs = performance.now();
function frame(now) {
  var rawDt = Math.min(0.032, Math.max(0.002, (now - lastTs) / 1000));
  lastTs = now;

  if (!paused) {
    var dt = rawDt * timeScale;
    var substeps = 3;
    var subDt = dt / substeps;
    for (var s = 0; s < substeps; s++) {
      stepSymplecticEuler(subDt);
    }
  }

  for (var k = pulses.length - 1; k >= 0; k--) {
    var pl = pulses[k];
    pl.r += (pl.maxR - pl.r) * 0.12 + 0.9;
    pl.alpha *= 0.92;
    if (pl.alpha < 0.03) pulses.splice(k, 1);
  }

  elCometReadout.textContent = String(comets.length);
  elWellReadout.textContent = String(wells.length);

  draw(now * 0.001);
  requestAnimationFrame(frame);
}

function draw(t) {
  var pal = BOOT.palette;
  var isLight = pal.mode === 'light';

  // Cosmic background fill
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, viewW, viewH);

  // Subtle nebula glow
  var grad = ctx.createRadialGradient(centerX, centerY, 20, centerX, centerY, Math.max(viewW, viewH) * 0.65);
  if (isLight) {
    grad.addColorStop(0, 'rgba(37, 99, 235, 0.07)');
    grad.addColorStop(1, 'rgba(248, 250, 252, 0)');
  } else {
    grad.addColorStop(0, 'rgba(96, 165, 250, 0.11)');
    grad.addColorStop(1, 'rgba(8, 16, 36, 0)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, viewW, viewH);

  // Twinkling starfield
  ctx.save();
  for (var s = 0; s < stars.length; s++) {
    var st = stars[s];
    var tw = 0.65 + 0.35 * Math.sin(t * 1.8 + st.tw);
    ctx.globalAlpha = st.a * tw * (isLight ? 0.35 : 0.9);
    ctx.fillStyle = isLight ? '#334155' : '#e2e8f0';
    ctx.beginPath();
    ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Expanding periapsis / spawn pulse rings
  for (var p = 0; p < pulses.length; p++) {
    var pl = pulses[p];
    ctx.save();
    ctx.globalAlpha = pl.alpha;
    ctx.strokeStyle = pl.color;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(pl.x, pl.y, pl.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Gravity Wells (Attractor Black Holes & Repulsor White Holes)
  for (var w = 0; w < wells.length; w++) {
    var well = wells[w];
    var isAttractor = well.sign > 0;
    var wellColor = isAttractor ? pal.primary : pal.secondary;
    var pulseR = 28 + Math.sin(t * 2.8 + well.phase) * 4;

    ctx.save();
    // Gravitational field rings
    ctx.strokeStyle = wellColor;
    ctx.globalAlpha = isLight ? 0.24 : 0.2;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(well.x, well.y, pulseR * 1.65, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = isLight ? 0.36 : 0.32;
    ctx.beginPath();
    ctx.arc(well.x, well.y, pulseR, 0, Math.PI * 2);
    ctx.stroke();

    // Accretion halo
    var halo = ctx.createRadialGradient(well.x, well.y, 4, well.x, well.y, 34);
    halo.addColorStop(0, wellColor);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = isLight ? 0.34 : 0.55;
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(well.x, well.y, 34, 0, Math.PI * 2);
    ctx.fill();

    // Core singularity
    ctx.globalAlpha = 1;
    ctx.shadowColor = wellColor;
    ctx.shadowBlur = 18;
    ctx.fillStyle = isAttractor ? (isLight ? '#0f172a' : '#020617') : '#ffffff';
    ctx.strokeStyle = wellColor;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(well.x, well.y, 12.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Polarity marker (+ / -)
    ctx.shadowBlur = 0;
    ctx.fillStyle = isAttractor ? wellColor : '#0f172a';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isAttractor ? '+' : '-', well.x, well.y + 0.5);
    ctx.restore();
  }

  // Comet Luminous Trails & Heads
  for (var i = 0; i < comets.length; i++) {
    var c = comets[i];
    var tr = c.trail;
    if (tr.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      var chunk = 6;
      for (var j = 1; j < tr.length; j += chunk) {
        var end = Math.min(tr.length - 1, j + chunk);
        var ratio = end / tr.length;
        ctx.strokeStyle = c.color;
        ctx.globalAlpha = ratio * ratio * (isLight ? 0.78 : 0.88);
        ctx.lineWidth = Math.max(0.8, c.radius * 0.9 * ratio);
        ctx.beginPath();
        ctx.moveTo(tr[j - 1].x, tr[j - 1].y);
        for (var u = j; u <= end; u++) {
          ctx.lineTo(tr[u].x, tr[u].y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.shadowColor = c.color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.radius * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Live Slingshot Velocity Vector & Dashed Symplectic Trajectory Preview
  if (sling) {
    var dx = sling.sx - sling.px;
    var dy = sling.sy - sling.py;
    var vx = dx * 2.6;
    var vy = dy * 2.6;
    var preview = predictTrajectory(sling.sx, sling.sy, vx, vy);

    ctx.save();
    // Dashed orbital trajectory preview
    if (preview.length > 1) {
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = sling.color;
      ctx.globalAlpha = 0.82;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(preview[0].x, preview[0].y);
      for (var pr = 1; pr < preview.length; pr++) {
        ctx.lineTo(preview[pr].x, preview[pr].y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Elastic pull-back cord
    ctx.strokeStyle = isLight ? 'rgba(15,23,42,0.45)' : 'rgba(248,250,252,0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(sling.sx, sling.sy);
    ctx.lineTo(sling.px, sling.py);
    ctx.stroke();

    // Forward velocity vector arrow
    var tipX = sling.sx + dx * 0.85;
    var tipY = sling.sy + dy * 0.85;
    ctx.strokeStyle = pal.secondary;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(sling.sx, sling.sy);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    // Spawn anchor comet
    ctx.shadowColor = sling.color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = sling.color;
    ctx.beginPath();
    ctx.arc(sling.sx, sling.sy, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

loadPrefs().then(function (saved) {
  if (saved) {
    if (saved.preset && PRESET_LABELS[saved.preset]) activePreset = saved.preset;
    if (saved.toolMode === 'slingshot' || saved.toolMode === 'attractor' || saved.toolMode === 'repulsor') {
      toolMode = saved.toolMode;
    }
    if (typeof saved.muted === 'boolean') muted = saved.muted;
  }
  loadPreset(activePreset);
  requestAnimationFrame(frame);
});
