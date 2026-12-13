/**
 * Real-time oscilloscope drawn from the analyser node.
 *
 * Fragment of the pocketSynth game; see ../index.ts for how fragments are joined.
 */
// Real-Time AnalyserNode Oscilloscope Canvas
var scopeCanvas = document.getElementById('scopeCanvas');
var scopeWrap = document.getElementById('scopeWrap');
var sctx = scopeCanvas.getContext('2d');
var sW = 400;
var sH = 76;
var idlePhase = 0;

function resizeScope() {
  var rect = scopeWrap.getBoundingClientRect();
  sW = Math.max(200, Math.floor(rect.width));
  sH = Math.max(48, Math.floor(rect.height));
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  scopeCanvas.width = Math.floor(sW * dpr);
  scopeCanvas.height = Math.floor(sH * dpr);
  sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(resizeScope).observe(scopeWrap);
}
window.addEventListener('resize', resizeScope);
resizeScope();

function drawScope() {
  var pal = BOOT.palette;
  sctx.clearRect(0, 0, sW, sH);
  sctx.fillStyle = pal.surface;
  sctx.fillRect(0, 0, sW, sH);

  // Center reference line
  sctx.strokeStyle = pal.mode === 'light' ? 'rgba(15,23,42,0.1)' : 'rgba(255,255,255,0.08)';
  sctx.lineWidth = 1;
  sctx.beginPath();
  sctx.moveTo(0, sH * 0.5);
  sctx.lineTo(sW, sH * 0.5);
  sctx.stroke();

  var grad = sctx.createLinearGradient(0, 0, sW, 0);
  grad.addColorStop(0, pal.primary);
  grad.addColorStop(1, pal.secondary);
  sctx.strokeStyle = grad;
  sctx.lineWidth = 2.4;
  sctx.shadowColor = pal.primary;
  sctx.shadowBlur = 10;
  sctx.beginPath();

  if (analyser && waveData) {
    analyser.getByteTimeDomainData(waveData);
    var slice = sW / waveData.length;
    for (var i = 0; i < waveData.length; i++) {
      var v = (waveData[i] - 128) / 128;
      var y = sH * 0.5 + v * (sH * 0.42);
      if (i === 0) sctx.moveTo(0, y);
      else sctx.lineTo(i * slice, y);
    }
  } else {
    idlePhase += 0.04;
    for (var x = 0; x <= sW; x += 4) {
      var y2 = sH * 0.5 + Math.sin(x * 0.03 + idlePhase) * 6 * Math.sin(x * 0.008);
      if (x === 0) sctx.moveTo(x, y2);
      else sctx.lineTo(x, y2);
    }
  }
  sctx.stroke();
  sctx.shadowBlur = 0;
  requestAnimationFrame(drawScope);
}

buildGridUi();
buildPadsUi();

loadBeatState().then(function (saved) {
  if (saved) {
    if (Array.isArray(saved.grid) && saved.grid.length === 5) grid = cloneGrid(saved.grid);
    if (typeof saved.bpm === 'number') bpm = Math.max(70, Math.min(170, saved.bpm));
    if (typeof saved.swing === 'boolean') swing = saved.swing;
    if (typeof saved.activePreset === 'string') activePreset = saved.activePreset;
  }
  refreshGridUi();
  btnPlay.classList.remove('active');
  requestAnimationFrame(drawScope);
});
