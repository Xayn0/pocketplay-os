/**
 * Control bindings: gravity presets, play / reset / clear, chime toggle and the ghost, damping and trail sliders.
 *
 * Fragment of the chaosPendulum game; see ../index.ts for how fragments are joined.
 */
// UI Bindings
var elGravityReadout = document.getElementById('gravityReadout');
var elSpreadReadout = document.getElementById('spreadReadout');
var elGhostsReadout = document.getElementById('ghostsReadout');
var elValGhosts = document.getElementById('valGhosts');
var elValDamp = document.getElementById('valDamp');
var elValTrail = document.getElementById('valTrail');
var slGhosts = document.getElementById('slGhosts');
var slDamp = document.getElementById('slDamp');
var slTrail = document.getElementById('slTrail');
var btnPlay = document.getElementById('btnPlay');
var btnReset = document.getElementById('btnReset');
var btnClear = document.getElementById('btnClear');
var btnChime = document.getElementById('btnChime');
var gravityRow = document.getElementById('gravityRow');

function syncUi() {
  var gObj = GRAVITIES[gravityKey] || GRAVITIES.earth;
  gVal = gObj.g;
  elGravityReadout.textContent = gObj.label + ' ' + gObj.g.toFixed(2);
  elGhostsReadout.textContent = String(ghostCount);
  elValGhosts.textContent = String(ghostCount);
  elValDamp.textContent = damping.toFixed(3);
  elValTrail.textContent = String(trailMax);
  slGhosts.value = String(ghostCount);
  slDamp.value = String(damping);
  slTrail.value = String(trailMax);
  btnPlay.textContent = paused ? 'Play' : 'Pause';
  btnPlay.classList.toggle('active', !paused);
  btnChime.textContent = chimesEnabled ? 'Chimes On' : 'Chimes Off';
  btnChime.classList.toggle('active', chimesEnabled);
  var btns = gravityRow.querySelectorAll('button[data-g]');
  for (var i = 0; i < btns.length; i++) {
    btns[i].classList.toggle('active', btns[i].getAttribute('data-g') === gravityKey);
  }
}

function persist() {
  savePrefs({
    gravityKey: gravityKey,
    ghostCount: ghostCount,
    damping: damping,
    trailMax: trailMax,
    chimesEnabled: chimesEnabled
  });
}

gravityRow.addEventListener('click', function (ev) {
  var target = ev.target;
  if (!target || !target.getAttribute) return;
  var g = target.getAttribute('data-g');
  if (g && GRAVITIES[g]) {
    gravityKey = g;
    haptic('light');
    syncUi();
    persist();
  }
});

btnPlay.addEventListener('click', function () {
  paused = !paused;
  haptic('light');
  syncUi();
});

btnReset.addEventListener('click', function () {
  spawnSwarm(Math.PI * 0.68, Math.PI * 0.82, 0, 0);
  paused = false;
  haptic('medium');
  syncUi();
});

btnClear.addEventListener('click', function () {
  for (var i = 0; i < pendulums.length; i++) {
    pendulums[i].trail = [];
  }
  haptic('light');
});

btnChime.addEventListener('click', function () {
  chimesEnabled = !chimesEnabled;
  if (chimesEnabled) ensureAudio();
  haptic('light');
  syncUi();
  persist();
});

slGhosts.addEventListener('input', function () {
  ghostCount = Math.max(1, Math.min(10, parseInt(slGhosts.value, 10) || 5));
  var lead = pendulums[0] || { a1: Math.PI * 0.68, a2: Math.PI * 0.82, w1: 0, w2: 0 };
  spawnSwarm(lead.a1, lead.a2, lead.w1, lead.w2);
  syncUi();
  persist();
});

slDamp.addEventListener('input', function () {
  damping = parseFloat(slDamp.value) || 0;
  syncUi();
  persist();
});

slTrail.addEventListener('input', function () {
  trailMax = parseInt(slTrail.value, 10) || 180;
  for (var i = 0; i < pendulums.length; i++) {
    while (pendulums[i].trail.length > trailMax) pendulums[i].trail.shift();
  }
  syncUi();
  persist();
});
