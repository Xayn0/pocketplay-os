/**
 * Play, swing, clear, randomize, tempo and preset controls.
 *
 * Fragment of the pocketSynth game; see ../index.ts for how fragments are joined.
 */
// Control Listeners
btnPlay.addEventListener('click', function () {
  if (isPlaying) stopPlayback();
  else startPlayback();
});

btnSwing.addEventListener('click', function () {
  swing = !swing;
  refreshGridUi();
  persist();
  haptic('light');
});

btnClear.addEventListener('click', function () {
  for (var r = 0; r < TRACKS.length; r++) {
    for (var c = 0; c < 16; c++) grid[r][c] = 0;
  }
  activePreset = '';
  refreshGridUi();
  persist();
  haptic('light');
});

btnRand.addEventListener('click', function () {
  ensureAudio();
  for (var c = 0; c < 16; c++) {
    grid[0][c] = c % 4 === 0 || (c % 2 === 1 && Math.random() < 0.22) ? 1 : 0;
    grid[1][c] = c === 4 || c === 12 || Math.random() < 0.12 ? 1 : 0;
    grid[2][c] = c % 2 === 0 || Math.random() < 0.35 ? 1 : 0;
    grid[3][c] = c % 4 === 0 || Math.random() < 0.25 ? 1 : 0;
    grid[4][c] = Math.random() < 0.28 ? 1 : 0;
  }
  activePreset = '';
  refreshGridUi();
  persist();
  haptic('medium');
});

slBpm.addEventListener('input', function () {
  bpm = Math.max(70, Math.min(170, parseInt(slBpm.value, 10) || 118));
  refreshGridUi();
  persist();
});

elPresetsRow.addEventListener('click', function (ev) {
  var t = ev.target;
  if (!t || !t.getAttribute) return;
  var key = t.getAttribute('data-preset');
  if (!key || !PRESETS[key]) return;
  ensureAudio();
  var pr = PRESETS[key];
  activePreset = key;
  grid = cloneGrid(pr.grid);
  bpm = pr.bpm;
  swing = pr.swing;
  refreshGridUi();
  persist();
  haptic('medium');
});
