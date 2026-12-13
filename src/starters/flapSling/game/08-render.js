/**
 * Canvas rendering of sky, fortress, bird, effects and HUD.
 *
 * Fragment of the flapSling game; see ../index.ts for how fragments are joined.
 */
// Rendering
function draw() {
  var pal = BOOT.palette;
  var isLight = pal.mode === 'light';

  // Sky Backdrop
  var grad = ctx.createLinearGradient(0, 0, 0, viewH);
  grad.addColorStop(0, pal.bg);
  grad.addColorStop(1, pal.surface);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, viewW, viewH);

  // Subtle Stars / Clouds Parallax
  ctx.save();
  ctx.fillStyle = isLight ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.14)';
  for (var st = 0; st < 28; st++) {
    var sx = ((st * 137 - camX * 0.12) % (viewW + 80) + (viewW + 80)) % (viewW + 80) - 40;
    var sy = 36 + ((st * 73) % Math.max(120, viewH * 0.55));
    ctx.beginPath();
    ctx.arc(sx, sy, (st % 3) + 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  var s = getScale();
  var yOffset = getYOffset(s);
  var shakeX = shakeMag > 0 ? (Math.random() - 0.5) * shakeMag * 2 : 0;
  var shakeY = shakeMag > 0 ? (Math.random() - 0.5) * shakeMag * 2 : 0;

  ctx.save();
  ctx.translate(shakeX, yOffset + shakeY);
  ctx.scale(s, s);
  ctx.translate(-camX, 0);

  // Parallax Distant Hills
  ctx.fillStyle = isLight ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.045)';
  var hillStart = Math.floor(camX / 260) * 260 - 260;
  for (var hx = hillStart; hx < camX + viewW / s + 360; hx += 260) {
    ctx.beginPath();
    ctx.arc(hx + 130, GROUND_Y + 30, 170, Math.PI, 0);
    ctx.fill();
  }

  // Ground Strip
  var groundLeft = camX - 100;
  var groundW = viewW / s + 220;
  ctx.fillStyle = isLight ? '#cbd5e1' : '#1e293b';
  ctx.fillRect(groundLeft, GROUND_Y, groundW, WORLD_H - GROUND_Y + 320);
  ctx.fillStyle = pal.primary;
  ctx.fillRect(groundLeft, GROUND_Y, groundW, 5);

  // Sky-Pillars
  for (var pi = 0; pi < pillars.length; pi++) {
    var pil = pillars[pi];
    var topH = pil.gapY - pil.gapH * 0.5;
    var botY = pil.gapY + pil.gapH * 0.5;
    var beamFill = isLight ? 'rgba(30,41,59,0.22)' : 'rgba(148,163,184,0.24)';
    ctx.fillStyle = beamFill;
    ctx.strokeStyle = pal.secondary;
    ctx.lineWidth = 2;

    // Top beam
    ctx.fillRect(pil.x, -800, pil.w, topH + 800);
    ctx.strokeRect(pil.x, -800, pil.w, topH + 800);
    ctx.fillStyle = pal.secondary;
    ctx.fillRect(pil.x - 4, topH - 10, pil.w + 8, 10);

    // Bottom beam
    ctx.fillStyle = beamFill;
    ctx.fillRect(pil.x, botY, pil.w, GROUND_Y - botY);
    ctx.strokeRect(pil.x, botY, pil.w, GROUND_Y - botY);
    ctx.fillStyle = pal.secondary;
    ctx.fillRect(pil.x - 4, botY, pil.w + 8, 10);
  }

  // Golden Rings in Endless Mode
  for (var ri = 0; ri < rings.length; ri++) {
    var rg = rings[ri];
    if (rg.collected) continue;
    ctx.save();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(rg.x, rg.y, rg.r + Math.sin(worldTime * 5 + ri) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Slingshot Back Fork
  ctx.save();
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(SLING_X, GROUND_Y);
  ctx.lineTo(SLING_X, SLING_Y + 26);
  ctx.lineTo(SLING_X - 15, SLING_Y - 6);
  ctx.stroke();
  ctx.restore();

  // Rubber Band Back Strand
  if (phase === 'aim' || phase === 'dragging') {
    var pullRatio = Math.min(1, Math.hypot(bird.x - SLING_X, bird.y - SLING_Y) / MAX_PULL);
    ctx.strokeStyle = pullRatio > 0.72 ? '#f43f5e' : pal.primary;
    ctx.lineWidth = 5 - pullRatio * 1.5;
    ctx.beginPath();
    ctx.moveTo(SLING_X - 15, SLING_Y - 4);
    ctx.lineTo(bird.x, bird.y);
    ctx.stroke();
  }

  // Live Trajectory Preview Arc while Dragging
  if (phase === 'dragging') {
    var ldx = SLING_X - bird.x;
    var ldy = SLING_Y - bird.y;
    if (Math.hypot(ldx, ldy) >= 16) {
      var pvx = Math.max(160, ldx * LAUNCH_POWER);
      var pvy = ldy * LAUNCH_POWER;
      for (var dot = 1; dot <= 14; dot++) {
        var t = dot * 0.055;
        var px = bird.x + pvx * t;
        var py = bird.y + pvy * t + 0.5 * GRAVITY * t * t;
        if (py > GROUND_Y) break;
        ctx.fillStyle = pal.primary;
        ctx.globalAlpha = Math.max(0.14, 1 - dot / 15);
        ctx.beginPath();
        ctx.arc(px, py, 4.2 - dot * 0.18, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  // Destructible Blocks
  for (var bi = 0; bi < blocks.length; bi++) {
    var b = blocks[bi];
    if (!b.alive) continue;
    var m = MAT[b.mat];
    var dmgRatio = 1 - b.hp / b.maxHp;
    ctx.save();
    ctx.translate(b.x + b.w * 0.5, b.y + b.h * 0.5);
    ctx.rotate(b.angle);
    ctx.globalAlpha = b.mat === 'glass' ? 0.78 : 1;
    ctx.fillStyle = m.fill;
    ctx.strokeStyle = m.stroke;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.rect(-b.w * 0.5, -b.h * 0.5, b.w, b.h);
    ctx.fill();
    ctx.stroke();

    // Material detail lines
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    if (b.mat === 'glass') {
      ctx.beginPath();
      ctx.moveTo(-b.w * 0.35, -b.h * 0.35);
      ctx.lineTo(b.w * 0.25, b.h * 0.25);
      ctx.stroke();
    } else if (b.mat === 'wood') {
      ctx.beginPath();
      ctx.moveTo(-b.w * 0.3, -b.h * 0.2);
      ctx.lineTo(b.w * 0.3, -b.h * 0.2);
      ctx.moveTo(-b.w * 0.3, b.h * 0.2);
      ctx.lineTo(b.w * 0.3, b.h * 0.2);
      ctx.stroke();
    }
    // Damage cracks
    if (dmgRatio > 0.25) {
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-b.w * 0.25, -b.h * 0.25);
      ctx.lineTo(0, 0);
      ctx.lineTo(b.w * 0.28, -b.h * 0.12);
      if (dmgRatio > 0.55) {
        ctx.moveTo(0, 0);
        ctx.lineTo(-b.w * 0.15, b.h * 0.3);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // Cheeky Target Slimes
  for (var si = 0; si < slimes.length; si++) {
    var sl = slimes[si];
    if (!sl.alive) continue;
    var sq = Math.sin(worldTime * 5 + sl.bobOffset) * 0.08;
    var panicked = phase === 'flying' && Math.hypot(bird.x - sl.x, bird.y - sl.y) < 160;
    ctx.save();
    ctx.translate(sl.x, sl.y);
    ctx.scale(1 + sq, 1 - sq);
    ctx.fillStyle = sl.hue;
    ctx.strokeStyle = '#064e3b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, sl.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Eyes
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-5, -3, panicked ? 5 : 4, 0, Math.PI * 2);
    ctx.arc(5, -3, panicked ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-5, -3, 2, 0, Math.PI * 2);
    ctx.arc(5, -3, 2, 0, Math.PI * 2);
    ctx.fill();

    // Mouth
    ctx.strokeStyle = '#064e3b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (panicked) {
      ctx.arc(0, 6, 3.5, 0, Math.PI * 2);
    } else {
      ctx.arc(0, 3, 5, 0.15 * Math.PI, 0.85 * Math.PI);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Bird Flight Trail
  for (var ti = 0; ti < bird.trail.length; ti++) {
    var tr = bird.trail[ti];
    ctx.fillStyle = pal.primary;
    ctx.globalAlpha = (ti / bird.trail.length) * 0.45;
    ctx.beginPath();
    ctx.arc(tr.x, tr.y, 2 + (ti / bird.trail.length) * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Glowing Bird Projectile
  ctx.save();
  ctx.translate(bird.x, bird.y);
  ctx.rotate(phase === 'flying' ? Math.max(-0.8, Math.min(0.85, bird.angle)) : 0);

  // Glow halo
  ctx.shadowColor = pal.primary;
  ctx.shadowBlur = 16;
  ctx.fillStyle = pal.primary;
  ctx.beginPath();
  ctx.arc(0, 0, bird.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Belly highlight
  ctx.fillStyle = '#fff7ed';
  ctx.beginPath();
  ctx.arc(2, 5, bird.r * 0.55, 0, Math.PI * 2);
  ctx.fill();

  // Animated Wing
  ctx.save();
  ctx.translate(-3, 1);
  ctx.rotate(-0.35 - bird.wingPhase * 1.15);
  ctx.fillStyle = pal.secondary;
  ctx.beginPath();
  ctx.ellipse(-3, 0, 10, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Beak
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(bird.r - 2, -4);
  ctx.lineTo(bird.r + 10, 1);
  ctx.lineTo(bird.r - 2, 6);
  ctx.closePath();
  ctx.fill();

  // Eye & Fierce Brow
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(6, -5, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(7.5, -5, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(2, -10);
  ctx.lineTo(11, -8);
  ctx.stroke();
  ctx.restore();

  // Slingshot Front Fork & Front Elastic Strand
  if (phase === 'aim' || phase === 'dragging') {
    var pr2 = Math.min(1, Math.hypot(bird.x - SLING_X, bird.y - SLING_Y) / MAX_PULL);
    ctx.strokeStyle = pr2 > 0.72 ? '#f43f5e' : pal.secondary;
    ctx.lineWidth = 5 - pr2 * 1.5;
    ctx.beginPath();
    ctx.moveTo(SLING_X + 14, SLING_Y - 4);
    ctx.lineTo(bird.x, bird.y);
    ctx.stroke();
  }
  ctx.save();
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(SLING_X, SLING_Y + 26);
  ctx.lineTo(SLING_X + 14, SLING_Y - 6);
  ctx.stroke();
  ctx.restore();

  // Particles
  for (var k = 0; k < particles.length; k++) {
    var pa = particles[k];
    ctx.save();
    ctx.translate(pa.x, pa.y);
    ctx.rotate(pa.rot);
    ctx.globalAlpha = Math.max(0, pa.life / pa.maxLife);
    ctx.fillStyle = pa.color;
    if (pa.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, pa.size * 0.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (pa.shape === 'shard') {
      ctx.beginPath();
      ctx.moveTo(0, -pa.size);
      ctx.lineTo(pa.size * 0.8, pa.size * 0.7);
      ctx.lineTo(-pa.size * 0.8, pa.size * 0.5);
      ctx.closePath();
      ctx.fill();
    } else if (pa.shape === 'feather') {
      ctx.beginPath();
      ctx.ellipse(0, 0, pa.size * 1.2, pa.size * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(-pa.size * 0.5, -pa.size * 0.5, pa.size, pa.size);
    }
    ctx.restore();
  }

  // Floating Combo Popups
  for (var fi = 0; fi < popups.length; fi++) {
    var fp = popups[fi];
    ctx.save();
    ctx.globalAlpha = Math.max(0, fp.life / fp.maxLife);
    ctx.font = '800 15px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.lineWidth = 4;
    ctx.strokeText(fp.text, fp.x, fp.y);
    ctx.fillStyle = fp.color;
    ctx.fillText(fp.text, fp.x, fp.y);
    ctx.restore();
  }

  ctx.restore();

  // Off-screen Target Indicator for narrow portrait screens
  if (mode === 'campaign' && phase === 'aim') {
    var rightEdgeWorld = camX + viewW / s;
    var hiddenTargets = 0;
    for (var ht = 0; ht < slimes.length; ht++) {
      if (slimes[ht].alive && slimes[ht].x > rightEdgeWorld) hiddenTargets += 1;
    }
    if (hiddenTargets > 0) {
      ctx.save();
      ctx.fillStyle = pal.surface;
      ctx.strokeStyle = pal.primary;
      ctx.lineWidth = 1.5;
      var bx = viewW - 114;
      var by = viewH * 0.5 - 16;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(bx, by, 102, 30, 15) : ctx.rect(bx, by, 102, 30);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pal.text;
      ctx.font = '700 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(hiddenTargets + ' Slimes ->', bx + 51, by + 19);
      ctx.restore();
    }
  }
}
