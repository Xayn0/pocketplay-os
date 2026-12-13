/**
 * Preset, tool, pause and sound controls.
 *
 * Fragment of the gravityWells game; see ../index.ts for how fragments are joined.
 */
// UI Bindings
var elPresetReadout = document.getElementById('presetReadout');
var elCometReadout = document.getElementById('cometReadout');
var elWellReadout = document.getElementById('wellReadout');
var presetRow = document.getElementById('presetRow');
var toolRow = document.getElementById('toolRow');
var customModesRow = document.getElementById('customModesRow');
var btnClearComets = document.getElementById('btnClearComets');
var btnPause = document.getElementById('btnPause');
var btnMute = document.getElementById('btnMute');
var tipText = document.getElementById('tipText');

function syncUi() {
  elPresetReadout.textContent = PRESET_LABELS[activePreset] || 'Binary Star';
  elCometReadout.textContent = String(comets.length);
  elWellReadout.textContent = String(wells.length);
  btnPause.textContent = paused ? 'Play' : 'Pause';
  btnPause.classList.toggle('active', !paused);
  btnMute.textContent = muted ? 'Muted' : 'Chime On';
  btnMute.classList.toggle('active', !muted);

  var pBtns = presetRow.querySelectorAll('button[data-preset]');
  for (var i = 0; i < pBtns.length; i++) {
    pBtns[i].classList.toggle('active', pBtns[i].getAttribute('data-preset') === activePreset);
  }
  var tBtns = toolRow.querySelectorAll('button[data-tool]');
  for (var j = 0; j < tBtns.length; j++) {
    tBtns[j].classList.toggle('active', tBtns[j].getAttribute('data-tool') === toolMode);
  }
  if (tipText) {
    if (toolMode === 'slingshot') {
      tipText.textContent = 'Drag anywhere to slingshot comets with live trajectory preview (tap for auto-orbit)';
    } else if (toolMode === 'attractor') {
      tipText.textContent = 'Tap canvas to place a Black Hole attractor well (tap existing well to remove)';
    } else {
      tipText.textContent = 'Tap canvas to place a White Hole repulsor node (tap existing well to remove)';
    }
  }
}

function persist() {
  savePrefs({
    preset: activePreset,
    toolMode: toolMode,
    muted: muted
  });
}

presetRow.addEventListener('click', function (ev) {
  var target = ev.target;
  if (!target || !target.getAttribute) return;
  var p = target.getAttribute('data-preset');
  if (p && PRESET_LABELS[p]) {
    loadPreset(p);
    paused = false;
    haptic('medium');
    persist();
  }
});

toolRow.addEventListener('click', function (ev) {
  var target = ev.target;
  if (!target || !target.getAttribute) return;
  var t = target.getAttribute('data-tool');
  if (t === 'slingshot' || t === 'attractor' || t === 'repulsor') {
    toolMode = t;
    haptic('light');
    syncUi();
    persist();
  }
});

if (customModesRow) {
  customModesRow.addEventListener('click', function (ev) {
    var target = ev.target;
    if (!target || !target.getAttribute) return;
    var label = target.getAttribute('data-mode-label');
    if (!label) return;
    if (activeCustomMode === label) {
      activeCustomMode = null;
      timeScale = 1.0;
    } else {
      activeCustomMode = label;
      if (/2x|turbo|fast/i.test(label)) timeScale = 1.85;
      else if (/zen|slow|chill/i.test(label)) timeScale = 0.55;
      else timeScale = 1.25;
    }
    var mBtns = customModesRow.querySelectorAll('button[data-mode-label]');
    for (var k = 0; k < mBtns.length; k++) {
      mBtns[k].classList.toggle('active', mBtns[k].getAttribute('data-mode-label') === activeCustomMode);
    }
    haptic('light');
  });
}

btnClearComets.addEventListener('click', function () {
  comets = [];
  haptic('light');
  syncUi();
});

btnPause.addEventListener('click', function () {
  paused = !paused;
  haptic('light');
  syncUi();
});

btnMute.addEventListener('click', function () {
  muted = !muted;
  if (!muted) ensureAudio();
  haptic('light');
  syncUi();
  persist();
});
