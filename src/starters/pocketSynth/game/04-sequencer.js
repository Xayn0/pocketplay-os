/**
 * Building and updating the 16-step grid.
 *
 * Fragment of the pocketSynth game; see ../index.ts for how fragments are joined.
 */
// Build Sequencer Grid DOM
var elStepNums = document.getElementById('stepNums');
var elTracksHost = document.getElementById('tracksHost');
var elPadsWrap = document.getElementById('padsWrap');
var elBpmReadout = document.getElementById('bpmReadout');
var elPresetsRow = document.getElementById('presetsRow');
var slBpm = document.getElementById('slBpm');
var btnPlay = document.getElementById('btnPlay');
var btnSwing = document.getElementById('btnSwing');
var btnRand = document.getElementById('btnRand');
var btnClear = document.getElementById('btnClear');

var cellEls = [];
var numEls = [];

function buildGridUi() {
  elStepNums.innerHTML = '';
  var spacer = document.createElement('div');
  spacer.textContent = 'STEP';
  elStepNums.appendChild(spacer);
  numEls = [];
  for (var s = 0; s < 16; s++) {
    var nd = document.createElement('div');
    nd.className = 'step-num';
    nd.textContent = String(s + 1);
    elStepNums.appendChild(nd);
    numEls.push(nd);
  }

  elTracksHost.innerHTML = '';
  cellEls = [];
  for (var r = 0; r < TRACKS.length; r++) {
    var tr = TRACKS[r];
    var rowEl = document.createElement('div');
    rowEl.className = 'track-row';
    var lbl = document.createElement('div');
    lbl.className = 'track-label';
    lbl.textContent = tr.label;
    lbl.style.color = tr.color;
    lbl.dataset.row = String(r);
    lbl.addEventListener('click', (function (rowIndex, labelEl) {
      return function () {
        mutedTracks[rowIndex] = !mutedTracks[rowIndex];
        labelEl.classList.toggle('muted', mutedTracks[rowIndex]);
        haptic('light');
      };
    })(r, lbl));
    rowEl.appendChild(lbl);

    var rowCells = [];
    for (var c = 0; c < 16; c++) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'step-cell' + (Math.floor(c / 4) % 2 === 1 ? ' beat-group' : '');
      btn.style.setProperty('--track-color', tr.color);
      btn.setAttribute('aria-label', tr.label + ' step ' + (c + 1));
      btn.addEventListener('click', (function (rowIndex, colIndex) {
        return function () {
          ensureAudio();
          grid[rowIndex][colIndex] = grid[rowIndex][colIndex] ? 0 : 1;
          refreshGridUi();
          persist();
          haptic('light');
        };
      })(r, c));
      rowEl.appendChild(btn);
      rowCells.push(btn);
    }
    cellEls.push(rowCells);
    elTracksHost.appendChild(rowEl);
  }
}

function refreshGridUi() {
  for (var r = 0; r < TRACKS.length; r++) {
    for (var c = 0; c < 16; c++) {
      cellEls[r][c].classList.toggle('on', Boolean(grid[r][c]));
    }
  }
  elBpmReadout.textContent = bpm + ' BPM' + (swing ? ' • SWING' : '');
  slBpm.value = String(bpm);
  btnSwing.textContent = swing ? 'Swing On' : 'Swing Off';
  btnSwing.classList.toggle('active', swing);
  var pBtns = elPresetsRow.querySelectorAll('button[data-preset]');
  for (var i = 0; i < pBtns.length; i++) {
    pBtns[i].classList.toggle('active', pBtns[i].getAttribute('data-preset') === activePreset);
  }
}

function highlightPlayhead(step) {
  if (visualStep >= 0 && visualStep < 16) {
    numEls[visualStep].classList.remove('now');
    for (var r = 0; r < TRACKS.length; r++) {
      cellEls[r][visualStep].classList.remove('playhead');
    }
  }
  visualStep = step;
  if (step >= 0 && step < 16) {
    numEls[step].classList.add('now');
    for (var r2 = 0; r2 < TRACKS.length; r2++) {
      cellEls[r2][step].classList.add('playhead');
    }
  }
}

function persist() {
  saveBeatState({
    grid: grid,
    bpm: bpm,
    swing: swing,
    activePreset: activePreset
  });
}
