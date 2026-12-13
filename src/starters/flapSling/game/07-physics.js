/**
 * Physics step: bird flight, block and slime damage, collisions, scoring and the endless run.
 *
 * Fragment of the flapSling game; see ../index.ts for how fragments are joined.
 */
// Physics Step
function damageBlock(b, dmg, ix, iy) {
  if (!b.alive) return;
  b.hp -= dmg;
  b.vx += ix / b.mass;
  b.vy += iy / b.mass;
  b.angVel += ((Math.random() - 0.5) * 4);
  if (b.hp <= 0) {
    b.alive = false;
    var m = MAT[b.mat];
    if (b.mat === 'glass') sfxGlass();
    else if (b.mat === 'wood') sfxWood();
    else sfxStone();
    spawnParticles(b.x + b.w * 0.5, b.y + b.h * 0.5, m.fill, b.mat === 'glass' ? 14 : 11, 240, b.mat === 'glass' ? 'shard' : 'square');
    addScore(m.score, b.x + b.w * 0.5, b.y, b.mat === 'glass' ? 'SHATTER!' : 'SMASH!');
    triggerImpactJuice(b.mat === 'stone' ? 2 : 1);
  } else {
    if (b.mat === 'stone') sfxStone();
    else sfxWood();
    spawnParticles(b.x + b.w * 0.5, b.y + b.h * 0.5, MAT[b.mat].stroke, 4, 120, 'square');
  }
}

function popSlime(s) {
  if (!s.alive) return;
  s.alive = false;
  sfxSlimePop();
  spawnParticles(s.x, s.y, s.hue, 18, 260, 'circle');
  spawnParticles(s.x, s.y, '#fef08a', 8, 200, 'shard');
  addScore(400, s.x, s.y - 12, 'SLIME POP!');
  triggerImpactJuice(2);
}

function stepPhysics(dt) {
  worldTime += dt;
  if (comboTimer > 0) {
    comboTimer -= dt;
    if (comboTimer <= 0) combo = 0;
  }
  if (shakeMag > 0.1) {
    shakeMag *= Math.pow(0.001, dt);
  } else {
    shakeMag = 0;
  }
  if (bird.wingPhase > 0) {
    bird.wingPhase = Math.max(0, bird.wingPhase - dt * 4.5);
  }

  // Bird flight
  if (phase === 'flying') {
    bird.vy += GRAVITY * dt;
    if (mode === 'endless' && bird.vx < 240) {
      bird.vx += 240 * dt;
    }
    bird.x += bird.vx * dt;
    bird.y += bird.vy * dt;
    bird.angle = Math.atan2(bird.vy, Math.max(80, bird.vx));

    if (bird.trail.length === 0 || Math.hypot(bird.x - bird.trail[bird.trail.length - 1].x, bird.y - bird.trail[bird.trail.length - 1].y) > 9) {
      bird.trail.push({ x: bird.x, y: bird.y });
      if (bird.trail.length > 26) bird.trail.shift();
    }

    // Ceiling soft clamp
    if (bird.y < 24) {
      bird.y = 24;
      if (bird.vy < 0) bird.vy *= -0.35;
    }

    // Ground bounce
    if (bird.y + bird.r >= GROUND_Y) {
      bird.y = GROUND_Y - bird.r;
      if (Math.abs(bird.vy) > 95) {
        bird.vy *= -0.45;
        bird.vx *= 0.72;
        sfxWood();
        spawnParticles(bird.x, GROUND_Y, '#94a3b8', 6, 120, 'circle');
      } else {
        bird.vy = 0;
        bird.vx *= 0.85;
      }
      if (mode === 'endless') {
        endEndlessRun();
        return;
      }
    }

    // Sky-pillar collisions & gate scoring
    for (var p = 0; p < pillars.length; p++) {
      var pil = pillars[p];
      var topH = pil.gapY - pil.gapH * 0.5;
      var botY = pil.gapY + pil.gapH * 0.5;
      if (!pil.passed && bird.x > pil.x + pil.w) {
        pil.passed = true;
        if (mode === 'endless') {
          endlessGatesCleared += 1;
          addScore(100, bird.x, bird.y - 24, 'GATE!');
        } else {
          addScore(60, bird.x, bird.y - 24, 'CLEAN!');
        }
      }
      // Check AABB circle overlap with top or bottom beam
      if (bird.x + bird.r > pil.x && bird.x - bird.r < pil.x + pil.w) {
        if (bird.y - bird.r < topH || bird.y + bird.r > botY) {
          if (mode === 'endless') {
            triggerImpactJuice(2);
            sfxStone();
            spawnParticles(bird.x, bird.y, BOOT.palette.primary, 14, 240, 'feather');
            endEndlessRun();
            return;
          } else {
            // Deflect slightly in campaign so it feels forgiving & fun
            if (bird.y - bird.r < topH) {
              bird.y = topH + bird.r;
              bird.vy = Math.abs(bird.vy) * 0.5 + 80;
            } else {
              bird.y = botY - bird.r;
              bird.vy = -Math.abs(bird.vy) * 0.5 - 80;
            }
            bird.vx *= 0.78;
            sfxStone();
            haptic('light');
            spawnParticles(bird.x, bird.y, '#e2e8f0', 6, 150, 'shard');
          }
        }
      }
    }

    // Endless rings
    for (var rg = 0; rg < rings.length; rg++) {
      var ring = rings[rg];
      if (!ring.collected && Math.hypot(bird.x - ring.x, bird.y - ring.y) < bird.r + ring.r) {
        ring.collected = true;
        sfxFlap();
        addScore(150, ring.x, ring.y, 'RING!');
        spawnParticles(ring.x, ring.y, '#facc15', 10, 170, 'shard');
      }
    }

    // Bird vs Destructible Blocks
    for (var i = 0; i < blocks.length; i++) {
      var b = blocks[i];
      if (!b.alive) continue;
      var nearX = Math.max(b.x, Math.min(bird.x, b.x + b.w));
      var nearY = Math.max(b.y, Math.min(bird.y, b.y + b.h));
      var dx = bird.x - nearX;
      var dy = bird.y - nearY;
      var dist = Math.hypot(dx, dy);
      if (dist < bird.r) {
        var speed = Math.hypot(bird.vx, bird.vy);
        var dmg = Math.max(26, speed * 0.24);
        var impX = bird.vx * 0.55;
        var impY = bird.vy * 0.45 - 60;
        damageBlock(b, dmg, impX, impY);

        // Push bird back slightly unless it obliterated glass
        if (b.alive || b.mat !== 'glass') {
          var nx = dist > 0.001 ? dx / dist : -1;
          var ny = dist > 0.001 ? dy / dist : 0;
          bird.x = nearX + nx * bird.r;
          bird.y = nearY + ny * bird.r;
          bird.vx *= b.mat === 'stone' ? 0.52 : 0.72;
          bird.vy *= 0.65;
        } else {
          bird.vx *= 0.92;
        }
        bird.hitCount += 1;
      }
    }

    // Bird vs Target Slimes
    for (var sIdx = 0; sIdx < slimes.length; sIdx++) {
      var sl = slimes[sIdx];
      if (!sl.alive) continue;
      if (Math.hypot(bird.x - sl.x, bird.y - sl.y) < bird.r + sl.r + 3) {
        popSlime(sl);
        bird.vx *= 0.85;
      }
    }

    // Spawn ahead in endless mode
    if (mode === 'endless') {
      spawnEndlessChunks(bird.x + 1200);
      // Cleanup far behind
      var cullX = camX - 240;
      if (pillars.length > 18) {
        pillars = pillars.filter(function (item) { return item.x > cullX; });
        blocks = blocks.filter(function (item) { return item.alive && item.x > cullX; });
        slimes = slimes.filter(function (item) { return item.alive && item.x > cullX; });
        rings = rings.filter(function (item) { return !item.collected && item.x > cullX; });
      }
    }

    // Check campaign turn end
    if (mode === 'campaign') {
      var spdNow = Math.hypot(bird.vx, bird.vy);
      if (bird.x > stageWidth + 120 || (spdNow < 28 && bird.y + bird.r >= GROUND_Y - 2) || bird.hitCount > 6) {
        phase = 'settling';
        settleTimer = 1.05;
      }
    }
  }

  // Block gravity, collapse & block-to-block / slime crush physics
  for (var bi = 0; bi < blocks.length; bi++) {
    var blk = blocks[bi];
    if (!blk.alive) continue;
    blk.vy += GRAVITY * dt;
    blk.x += blk.vx * dt;
    blk.y += blk.vy * dt;
    blk.vx *= Math.pow(0.22, dt);
    blk.angle += blk.angVel * dt;
    blk.angVel *= Math.pow(0.15, dt);
    blk.angle *= Math.pow(0.3, dt);

    // Ground
    if (blk.y + blk.h >= GROUND_Y) {
      if (blk.vy > 260) {
        damageBlock(blk, (blk.vy - 200) * 0.14, 0, 0);
      }
      blk.y = GROUND_Y - blk.h;
      blk.vy = 0;
      blk.vx *= 0.65;
    }

    // Support from other blocks below
    for (var bj = 0; bj < blocks.length; bj++) {
      if (bi === bj) continue;
      var other = blocks[bj];
      if (!other.alive) continue;
      if (
        blk.x + blk.w - 3 > other.x &&
        blk.x + 3 < other.x + other.w &&
        blk.y + blk.h > other.y &&
        blk.y < other.y + other.h
      ) {
        var overlapY = blk.y + blk.h - other.y;
        if (overlapY > 0 && overlapY < 32 && blk.vy >= 0) {
          if (blk.vy > 220) {
            var crush = (blk.vy - 170) * 0.14 * blk.mass;
            damageBlock(other, crush, blk.vx * 0.3, 0);
            damageBlock(blk, crush * 0.5, 0, 0);
          }
          blk.y = other.y - blk.h;
          blk.vy = 0;
          blk.vx = blk.vx * 0.78 + other.vx * 0.22;
        } else {
          // Horizontal nudge
          var dir = (blk.x + blk.w * 0.5) < (other.x + other.w * 0.5) ? -1 : 1;
          if (Math.abs(blk.vx) > 90) {
            damageBlock(other, Math.abs(blk.vx) * 0.12, blk.vx * 0.5, -20);
          }
          blk.x += dir * 1.5;
          other.vx += -dir * Math.abs(blk.vx) * 0.25;
          blk.vx *= 0.6;
        }
      }
    }

    // Block crushing slimes
    for (var si = 0; si < slimes.length; si++) {
      var target = slimes[si];
      if (!target.alive) continue;
      var nx2 = Math.max(blk.x, Math.min(target.x, blk.x + blk.w));
      var ny2 = Math.max(blk.y, Math.min(target.y, blk.y + blk.h));
      if (Math.hypot(target.x - nx2, target.y - ny2) < target.r) {
        var relSpd = Math.hypot(blk.vx - target.vx, blk.vy - target.vy);
        if (relSpd > 75) {
          popSlime(target);
        }
      }
    }
  }

  // Slime gravity & settling
  for (var sk = 0; sk < slimes.length; sk++) {
    var sm = slimes[sk];
    if (!sm.alive) continue;
    sm.vy += GRAVITY * dt;
    sm.x += sm.vx * dt;
    sm.y += sm.vy * dt;
    if (sm.y + sm.r >= GROUND_Y) {
      if (sm.vy > 260) {
        popSlime(sm);
        continue;
      }
      sm.y = GROUND_Y - sm.r;
      sm.vy = 0;
      sm.vx *= 0.8;
    }
    for (var bl = 0; bl < blocks.length; bl++) {
      var sup = blocks[bl];
      if (!sup.alive) continue;
      if (sm.x > sup.x && sm.x < sup.x + sup.w && sm.y + sm.r >= sup.y && sm.y + sm.r <= sup.y + 22 && sm.vy >= 0) {
        sm.y = sup.y - sm.r;
        sm.vy = 0;
      }
    }
  }

  // Particles & Floating Popups
  for (var pi = particles.length - 1; pi >= 0; pi--) {
    var pt = particles[pi];
    pt.vy += 420 * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.rot += pt.vrot * dt;
    pt.life -= dt;
    if (pt.life <= 0) particles.splice(pi, 1);
  }
  for (var ui = popups.length - 1; ui >= 0; ui--) {
    var pop = popups[ui];
    pop.y += pop.vy * dt;
    pop.life -= dt;
    if (pop.life <= 0) popups.splice(ui, 1);
  }

  // Campaign Victory / Next Bird Check
  if (mode === 'campaign' && (phase === 'flying' || phase === 'settling')) {
    var aliveSlimes = 0;
    for (var a = 0; a < slimes.length; a++) {
      if (slimes[a].alive) aliveSlimes += 1;
    }
    if (aliveSlimes === 0) {
      phase = 'won';
      var bonus = Math.max(0, birdsLeft - 1) * 300;
      if (bonus > 0) {
        score += bonus;
        if (score > stats.bestScore) stats.bestScore = score;
      }
      if (stage + 1 > stats.bestStage) stats.bestStage = stage + 1;
      saveStats(stats);
      updateHud();
      sfxVictory();
      haptic('heavy');
      showOverlay(
        'Stage ' + stage + ' Cleared!',
        bonus > 0 ? 'All slimes popped! +' + bonus + ' spare bird bonus.' : 'Every target slime obliterated!',
        'Next Stage',
        true
      );
    } else if (phase === 'settling') {
      settleTimer -= dt;
      if (settleTimer <= 0) {
        birdsLeft -= 1;
        if (birdsLeft > 0) {
          resetBirdOnSling();
        } else {
          phase = 'lost';
          showOverlay(
            'Out of Birds!',
            aliveSlimes + ' sneaky slime' + (aliveSlimes > 1 ? 's' : '') + ' survived. Try a sharper flap arc!',
            'Retry Stage',
            false
          );
        }
      }
    }
  }

  // Smooth Camera Follow
  var s = getScale();
  var visibleWorldW = viewW / s;
  var targetCam = 0;
  if (mode === 'endless') {
    targetCam = Math.max(0, bird.x - visibleWorldW * 0.28);
  } else if (phase === 'flying' || phase === 'settling') {
    targetCam = Math.max(0, Math.min(stageWidth - visibleWorldW, bird.x - visibleWorldW * 0.35));
  } else {
    targetCam = 0;
  }
  camX += (targetCam - camX) * Math.min(1, dt * 6.5);
}

function endEndlessRun() {
  phase = 'lost';
  if (score > stats.endlessBest) {
    stats.endlessBest = score;
    saveStats(stats);
  }
  updateHud();
  showOverlay(
    'Bus Run Over!',
    'You cleared ' + endlessGatesCleared + ' sky gates and racked up ' + score + ' pts.',
    'Fly Again',
    false
  );
}
