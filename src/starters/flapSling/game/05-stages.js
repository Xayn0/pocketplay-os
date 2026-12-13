/**
 * The five hand-built fortress stages and the procedural generator for stage 6 onwards.
 *
 * Fragment of the flapSling game; see ../index.ts for how fragments are joined.
 */
// Handcrafted 5 Stages + Procedural Stage 6+
function makeBlock(x, y, w, h, mat) {
  var m = MAT[mat];
  return {
    x: x,
    y: y,
    w: w,
    h: h,
    vx: 0,
    vy: 0,
    angle: 0,
    angVel: 0,
    mat: mat,
    hp: m.hp,
    maxHp: m.hp,
    mass: m.mass,
    alive: true
  };
}

function makeSlime(x, y, r) {
  return {
    x: x,
    y: y,
    vx: 0,
    vy: 0,
    r: r || 17,
    hp: 26,
    alive: true,
    bobOffset: Math.random() * Math.PI * 2,
    hue: Math.random() < 0.5 ? '#34d399' : '#a3e635'
  };
}

function makePillar(x, gapY, gapH, w) {
  return {
    x: x,
    gapY: gapY,
    gapH: gapH,
    w: w || 34,
    passed: false
  };
}

function buildStage(num) {
  blocks = [];
  slimes = [];
  pillars = [];
  rings = [];
  particles = [];
  popups = [];
  birdsLeft = 3;
  maxFlaps = 8;
  combo = 0;
  comboTimer = 0;
  camX = 0;
  stageWidth = 1120;

  if (num === 1) {
    // Stage 1: Glass Outpost
    pillars.push(makePillar(440, 260, 170, 32));
    var bx = 760;
    blocks.push(makeBlock(bx, GROUND_Y - 76, 22, 76, 'wood'));
    blocks.push(makeBlock(bx + 110, GROUND_Y - 76, 22, 76, 'wood'));
    blocks.push(makeBlock(bx - 6, GROUND_Y - 96, 144, 20, 'glass'));
    blocks.push(makeBlock(bx + 16, GROUND_Y - 156, 20, 60, 'glass'));
    blocks.push(makeBlock(bx + 96, GROUND_Y - 156, 20, 60, 'glass'));
    blocks.push(makeBlock(bx + 10, GROUND_Y - 174, 112, 18, 'wood'));
    slimes.push(makeSlime(bx + 66, GROUND_Y - 18, 18));
    slimes.push(makeSlime(bx + 66, GROUND_Y - 114, 16));
  } else if (num === 2) {
    // Stage 2: Twin Timber Towers
    pillars.push(makePillar(390, 235, 162, 32));
    pillars.push(makePillar(585, 295, 162, 32));
    var t1 = 760;
    var t2 = 910;
    blocks.push(makeBlock(t1, GROUND_Y - 82, 20, 82, 'wood'));
    blocks.push(makeBlock(t1 + 78, GROUND_Y - 82, 20, 82, 'wood'));
    blocks.push(makeBlock(t1 - 4, GROUND_Y - 102, 106, 20, 'wood'));
    blocks.push(makeBlock(t1 + 12, GROUND_Y - 158, 18, 56, 'glass'));
    blocks.push(makeBlock(t1 + 68, GROUND_Y - 158, 18, 56, 'glass'));
    blocks.push(makeBlock(t1 + 6, GROUND_Y - 176, 86, 18, 'glass'));
    slimes.push(makeSlime(t1 + 49, GROUND_Y - 18, 17));
    slimes.push(makeSlime(t1 + 49, GROUND_Y - 120, 16));

    blocks.push(makeBlock(t2, GROUND_Y - 92, 22, 92, 'stone'));
    blocks.push(makeBlock(t2 + 76, GROUND_Y - 92, 22, 92, 'wood'));
    blocks.push(makeBlock(t2 - 4, GROUND_Y - 112, 106, 20, 'wood'));
    slimes.push(makeSlime(t2 + 48, GROUND_Y - 18, 18));
  } else if (num === 3) {
    // Stage 3: Stone Bastion
    pillars.push(makePillar(415, 210, 154, 34));
    pillars.push(makePillar(600, 315, 154, 34));
    var cx = 775;
    blocks.push(makeBlock(cx, GROUND_Y - 90, 24, 90, 'stone'));
    blocks.push(makeBlock(cx + 88, GROUND_Y - 90, 24, 90, 'glass'));
    blocks.push(makeBlock(cx + 176, GROUND_Y - 90, 24, 90, 'stone'));
    blocks.push(makeBlock(cx - 4, GROUND_Y - 110, 118, 20, 'wood'));
    blocks.push(makeBlock(cx + 92, GROUND_Y - 110, 112, 20, 'wood'));
    blocks.push(makeBlock(cx + 28, GROUND_Y - 182, 20, 72, 'glass'));
    blocks.push(makeBlock(cx + 150, GROUND_Y - 182, 20, 72, 'glass'));
    blocks.push(makeBlock(cx + 22, GROUND_Y - 202, 154, 20, 'stone'));
    slimes.push(makeSlime(cx + 56, GROUND_Y - 18, 17));
    slimes.push(makeSlime(cx + 144, GROUND_Y - 18, 17));
    slimes.push(makeSlime(cx + 98, GROUND_Y - 128, 16));
    slimes.push(makeSlime(cx + 98, GROUND_Y - 220, 16));
  } else if (num === 4) {
    // Stage 4: Sky Bridge Citadel
    stageWidth = 1220;
    pillars.push(makePillar(375, 290, 152, 34));
    pillars.push(makePillar(555, 200, 152, 34));
    var sx = 760;
    blocks.push(makeBlock(sx, GROUND_Y - 84, 24, 84, 'stone'));
    blocks.push(makeBlock(sx + 102, GROUND_Y - 84, 24, 84, 'stone'));
    blocks.push(makeBlock(sx + 204, GROUND_Y - 84, 24, 84, 'stone'));
    blocks.push(makeBlock(sx - 4, GROUND_Y - 104, 236, 20, 'wood'));
    blocks.push(makeBlock(sx + 18, GROUND_Y - 178, 20, 74, 'wood'));
    blocks.push(makeBlock(sx + 104, GROUND_Y - 178, 20, 74, 'glass'));
    blocks.push(makeBlock(sx + 190, GROUND_Y - 178, 20, 74, 'wood'));
    blocks.push(makeBlock(sx + 12, GROUND_Y - 198, 204, 20, 'glass'));
    blocks.push(makeBlock(sx + 60, GROUND_Y - 258, 20, 60, 'glass'));
    blocks.push(makeBlock(sx + 148, GROUND_Y - 258, 20, 60, 'glass'));
    blocks.push(makeBlock(sx + 54, GROUND_Y - 278, 120, 20, 'wood'));
    slimes.push(makeSlime(sx + 63, GROUND_Y - 18, 17));
    slimes.push(makeSlime(sx + 164, GROUND_Y - 18, 17));
    slimes.push(makeSlime(sx + 114, GROUND_Y - 216, 16));
    slimes.push(makeSlime(sx + 114, GROUND_Y - 296, 17));
  } else if (num === 5) {
    // Stage 5: Grand Obsidian Keep
    stageWidth = 1280;
    pillars.push(makePillar(370, 225, 148, 34));
    pillars.push(makePillar(555, 305, 148, 34));
    var kx = 760;
    blocks.push(makeBlock(kx, GROUND_Y - 94, 24, 94, 'stone'));
    blocks.push(makeBlock(kx + 84, GROUND_Y - 94, 20, 94, 'wood'));
    blocks.push(makeBlock(kx + 168, GROUND_Y - 94, 20, 94, 'wood'));
    blocks.push(makeBlock(kx + 252, GROUND_Y - 94, 24, 94, 'stone'));
    blocks.push(makeBlock(kx - 4, GROUND_Y - 114, 140, 20, 'stone'));
    blocks.push(makeBlock(kx + 142, GROUND_Y - 114, 140, 20, 'stone'));
    blocks.push(makeBlock(kx + 32, GROUND_Y - 190, 22, 76, 'glass'));
    blocks.push(makeBlock(kx + 128, GROUND_Y - 190, 22, 76, 'wood'));
    blocks.push(makeBlock(kx + 224, GROUND_Y - 190, 22, 76, 'glass'));
    blocks.push(makeBlock(kx + 26, GROUND_Y - 210, 226, 20, 'wood'));
    blocks.push(makeBlock(kx + 76, GROUND_Y - 274, 20, 64, 'glass'));
    blocks.push(makeBlock(kx + 180, GROUND_Y - 274, 20, 64, 'glass'));
    blocks.push(makeBlock(kx + 70, GROUND_Y - 294, 136, 20, 'stone'));
    slimes.push(makeSlime(kx + 52, GROUND_Y - 18, 17));
    slimes.push(makeSlime(kx + 136, GROUND_Y - 18, 18));
    slimes.push(makeSlime(kx + 220, GROUND_Y - 18, 17));
    slimes.push(makeSlime(kx + 138, GROUND_Y - 228, 17));
    slimes.push(makeSlime(kx + 138, GROUND_Y - 312, 18));
  } else {
    // Procedural Fortress for Stage 6+
    stageWidth = 1280;
    var seed = num * 2654435761;
    function rand() {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    var pCount = 2 + (num % 2);
    for (var p = 0; p < pCount; p++) {
      pillars.push(makePillar(365 + p * 165, 195 + rand() * 130, 146, 34));
    }
    var cols = 3 + (num % 2);
    var baseX = 760;
    var colGap = 86;
    var mats = ['glass', 'wood', 'stone'];
    for (var c = 0; c < cols; c++) {
      var bxP = baseX + c * colGap;
      var mat1 = mats[Math.floor(rand() * 3)];
      blocks.push(makeBlock(bxP, GROUND_Y - 88, 22, 88, mat1));
      if (c < cols - 1) {
        blocks.push(makeBlock(bxP - 2, GROUND_Y - 108, colGap + 26, 20, mats[Math.floor(rand() * 3)]));
        slimes.push(makeSlime(bxP + colGap * 0.55, GROUND_Y - 18, 17));
      }
    }
    // Second tier
    for (var c2 = 0; c2 < cols - 1; c2++) {
      var tx = baseX + 20 + c2 * colGap;
      blocks.push(makeBlock(tx, GROUND_Y - 178, 20, 70, mats[Math.floor(rand() * 2)]));
      blocks.push(makeBlock(tx + 54, GROUND_Y - 178, 20, 70, mats[Math.floor(rand() * 2)]));
      blocks.push(makeBlock(tx - 4, GROUND_Y - 198, 82, 20, mats[Math.floor(rand() * 3)]));
      slimes.push(makeSlime(tx + 37, GROUND_Y - 126, 16));
    }
  }

  resetBirdOnSling();
  updateHud();
  showHint('Stage ' + num + ': Pull back the sling, launch, then tap / Space to FLAP!');
}

function startEndless() {
  blocks = [];
  slimes = [];
  pillars = [];
  rings = [];
  particles = [];
  popups = [];
  score = 0;
  combo = 0;
  comboTimer = 0;
  camX = 0;
  endlessGatesCleared = 0;
  endlessNextX = 430;
  birdsLeft = 1;
  maxFlaps = 999;
  spawnEndlessChunks(1600);
  resetBirdOnSling();
  updateHud();
  showHint('Bus Run: Sling into the sky, tap to FLAP through pillars & smash towers!');
}

function spawnEndlessChunks(untilX) {
  while (endlessNextX < untilX) {
    var gapY = 175 + Math.random() * 165;
    var gapH = Math.max(136, 176 - endlessGatesCleared * 1.4);
    pillars.push(makePillar(endlessNextX, gapY, gapH, 34));
    rings.push({ x: endlessNextX + 17, y: gapY, r: 22, collected: false });

    // Mini destructible tower between gates
    var tx = endlessNextX + 150;
    var towerMat = Math.random() < 0.55 ? 'glass' : 'wood';
    blocks.push(makeBlock(tx, GROUND_Y - 68, 18, 68, towerMat));
    blocks.push(makeBlock(tx + 52, GROUND_Y - 68, 18, 68, towerMat));
    blocks.push(makeBlock(tx - 4, GROUND_Y - 86, 78, 18, 'glass'));
    slimes.push(makeSlime(tx + 35, GROUND_Y - 17, 16));

    endlessNextX += 310;
  }
}

function resetBirdOnSling() {
  bird.x = SLING_X;
  bird.y = SLING_Y;
  bird.vx = 0;
  bird.vy = 0;
  bird.angle = 0;
  bird.wingPhase = 0;
  bird.trail = [];
  bird.hitCount = 0;
  flapsLeft = mode === 'endless' ? 99 : maxFlaps;
  phase = 'aim';
  settleTimer = 0;
  hideOverlay();
  updateHud();
}

function showHint(text) {
  elHint.textContent = text;
  elHint.style.opacity = '1';
}

function hideHint() {
  elHint.style.opacity = '0';
}

function showOverlay(titleText, subText, primaryText, isWin) {
  elOvTitle.textContent = titleText;
  elOvSub.textContent = subText;
  elOvScore.textContent = String(score);
  elOvBest.textContent = String(mode === 'endless' ? stats.endlessBest : stats.bestScore);
  ovPrimary.textContent = primaryText;
  ovPrimary.dataset.action = isWin ? 'next' : 'retry';
  elOverlay.classList.add('show');
}

function hideOverlay() {
  elOverlay.classList.remove('show');
}

function updateHud() {
  elStageLabel.textContent = mode === 'endless' ? 'GATES' : 'STAGE';
  elStageVal.textContent = String(mode === 'endless' ? endlessGatesCleared : stage);
  elScoreVal.textContent = String(score);
  elBestVal.textContent = String(mode === 'endless' ? stats.endlessBest : stats.bestScore);
  elBirdsPill.style.display = mode === 'endless' ? 'none' : 'inline-flex';
  elBirdsVal.textContent = String(birdsLeft);
  elFlapsVal.textContent = mode === 'endless' ? 'INF' : String(flapsLeft);
  btnCampaign.classList.toggle('active', mode === 'campaign');
  btnEndless.classList.toggle('active', mode === 'endless');
  btnNext.style.display = mode === 'campaign' ? 'inline-block' : 'none';
}

function addScore(pts, x, y, label) {
  combo += 1;
  comboTimer = 1.6;
  var mult = Math.min(4, 1 + Math.floor((combo - 1) / 2));
  var total = pts * mult;
  score += total;
  var txt = '+' + total + (label ? ' ' + label : '') + (mult > 1 ? ' x' + mult : '');
  popups.push({ x: x, y: y, vy: -52, text: txt, life: 1.0, maxLife: 1.0, color: mult > 1 ? '#fde047' : '#ffffff' });

  var dirty = false;
  if (mode === 'campaign' && score > stats.bestScore) {
    stats.bestScore = score;
    dirty = true;
  } else if (mode === 'endless' && score > stats.endlessBest) {
    stats.endlessBest = score;
    dirty = true;
  }
  if (dirty) saveStats(stats);
  updateHud();
}

function spawnParticles(x, y, color, count, speed, shape) {
  for (var i = 0; i < count; i++) {
    var ang = Math.random() * Math.PI * 2;
    var spd = (0.35 + Math.random() * 0.95) * speed;
    particles.push({
      x: x,
      y: y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 60,
      size: 3 + Math.random() * 5,
      color: color,
      life: 0.45 + Math.random() * 0.45,
      maxLife: 0.9,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 12,
      shape: shape || 'square'
    });
  }
}

function triggerImpactJuice(strength) {
  if (strength >= 2) {
    hitStop = 0.035; // 35ms crisp micro-freeze
    shakeMag = Math.max(shakeMag, 10);
    haptic('heavy');
  } else {
    shakeMag = Math.max(shakeMag, 5);
    haptic('medium');
  }
}

function doFlap() {
  if (phase !== 'flying') return;
  if (mode === 'campaign' && flapsLeft <= 0) return;
  if (mode === 'campaign') flapsLeft -= 1;
  bird.vy = Math.min(bird.vy * 0.2, 0) - 345;
  if (bird.vx < 245) bird.vx = Math.min(285, bird.vx + 45);
  bird.wingPhase = 1.0;
  sfxFlap();
  haptic('light');
  spawnParticles(bird.x - 10, bird.y + 4, BOOT.palette.primary, 6, 130, 'feather');
  updateHud();
}
