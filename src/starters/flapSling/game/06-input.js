/**
 * World/screen coordinate transforms, pointer and keyboard input, and the control buttons.
 *
 * Fragment of the flapSling game; see ../index.ts for how fragments are joined.
 */
// Coordinate Transforms (Fit WORLD_H nicely above bottom controls on any screen)
function getScale() {
  return Math.min(viewH / WORLD_H, Math.max(0.55, viewW / 680));
}

function getYOffset(scale) {
  var layout = document.documentElement.getAttribute('data-button-layout') || 'bottom';
  var bottomReserve = layout === 'bottom' ? 52 : 6;
  return viewH - bottomReserve - WORLD_H * scale;
}

function screenToWorld(sx, sy) {
  var s = getScale();
  var yOffset = getYOffset(s);
  return {
    x: sx / s + camX,
    y: (sy - yOffset) / s
  };
}

// Pointer & Keyboard Controls
canvas.addEventListener('pointerdown', function (ev) {
  ensureAudio();
  var rect = canvas.getBoundingClientRect();
  var pt = screenToWorld(ev.clientX - rect.left, ev.clientY - rect.top);

  if (phase === 'aim') {
    var dist = Math.hypot(pt.x - bird.x, pt.y - bird.y);
    if (dist <= 86 || pt.x < SLING_X + 120) {
      phase = 'dragging';
      dragPointerId = ev.pointerId;
      canvas.setPointerCapture(ev.pointerId);
      hideHint();
      updateDrag(pt.x, pt.y);
    }
  } else if (phase === 'flying') {
    doFlap();
  }
});

function updateDrag(wx, wy) {
  var dx = wx - SLING_X;
  var dy = wy - SLING_Y;
  var d = Math.hypot(dx, dy);
  if (d > MAX_PULL) {
    dx = (dx / d) * MAX_PULL;
    dy = (dy / d) * MAX_PULL;
    d = MAX_PULL;
  }
  // Keep bird slightly above ground
  if (SLING_Y + dy > GROUND_Y - 22) {
    dy = GROUND_Y - 22 - SLING_Y;
  }
  bird.x = SLING_X + dx;
  bird.y = SLING_Y + dy;
  if (d > 20) sfxCreak(d / MAX_PULL);
}

canvas.addEventListener('pointermove', function (ev) {
  if (phase !== 'dragging' || ev.pointerId !== dragPointerId) return;
  var rect = canvas.getBoundingClientRect();
  var pt = screenToWorld(ev.clientX - rect.left, ev.clientY - rect.top);
  updateDrag(pt.x, pt.y);
});

function releaseSling(ev) {
  if (phase !== 'dragging' || (ev && ev.pointerId !== dragPointerId)) return;
  dragPointerId = null;
  var dx = SLING_X - bird.x;
  var dy = SLING_Y - bird.y;
  var pull = Math.hypot(dx, dy);
  if (pull < 16) {
    bird.x = SLING_X;
    bird.y = SLING_Y;
    phase = 'aim';
    return;
  }
  bird.vx = dx * LAUNCH_POWER;
  bird.vy = dy * LAUNCH_POWER;
  if (bird.vx < 160) bird.vx = 160;
  phase = 'flying';
  sfxLaunch();
  haptic('medium');
  spawnParticles(bird.x, bird.y, BOOT.palette.secondary, 10, 170, 'feather');
  if (mode === 'campaign') {
    showHint('Tap anywhere or press Space to FLAP through sky pillars!');
    setTimeout(function () { if (phase === 'flying') hideHint(); }, 1800);
  }
}

canvas.addEventListener('pointerup', releaseSling);
canvas.addEventListener('pointercancel', releaseSling);

window.addEventListener('keydown', function (ev) {
  if (ev.code === 'Space' || ev.code === 'ArrowUp' || ev.code === 'KeyW') {
    ev.preventDefault();
    ensureAudio();
    if (phase === 'flying') {
      doFlap();
    } else if (phase === 'aim') {
      // Quick keyboard launch at nice arc
      bird.vx = 430;
      bird.vy = -310;
      phase = 'flying';
      sfxLaunch();
      haptic('medium');
      hideHint();
    }
  } else if (ev.code === 'KeyR') {
    if (mode === 'campaign') buildStage(stage);
    else startEndless();
  }
});

// UI Buttons
btnCampaign.addEventListener('click', function () {
  ensureAudio();
  mode = 'campaign';
  score = 0;
  buildStage(stage);
});

btnEndless.addEventListener('click', function () {
  ensureAudio();
  mode = 'endless';
  startEndless();
});

btnReset.addEventListener('click', function () {
  ensureAudio();
  if (mode === 'campaign') {
    buildStage(stage);
  } else {
    startEndless();
  }
  toast('Stage reset');
});

btnNext.addEventListener('click', function () {
  ensureAudio();
  stage += 1;
  if (stage > stats.bestStage) {
    stats.bestStage = stage;
    saveStats(stats);
  }
  buildStage(stage);
});

btnMute.addEventListener('click', function () {
  muted = !muted;
  btnMute.textContent = muted ? 'SFX Off' : 'SFX On';
  btnMute.classList.toggle('active', !muted);
});

ovRetry.addEventListener('click', function () {
  ensureAudio();
  if (mode === 'campaign') buildStage(stage);
  else startEndless();
});

ovPrimary.addEventListener('click', function () {
  ensureAudio();
  if (mode === 'campaign' && ovPrimary.dataset.action === 'next') {
    stage += 1;
    if (stage > stats.bestStage) {
      stats.bestStage = stage;
      saveStats(stats);
    }
    buildStage(stage);
  } else {
    if (mode === 'campaign') buildStage(stage);
    else startEndless();
  }
});
