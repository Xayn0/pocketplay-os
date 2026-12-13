/**
 * Minesweeper 9x9: safe first tap, flood fill and flag mode.
 *
 * Fragment of the puzzle engine. index.ts concatenates the fragments in order
 * inside one guarded IIFE, so they share a single closure (state, helpers and
 * `K = window.PPKit`). ES2019, no modules.
 */
// =========================================================================
// MINESWEEPER (9x9, safe first tap, flood fill)
// =========================================================================
if (subject === 'minesweeper') {
  var ROWS = 9, TOTAL = 81, MINES = 10;
  var mine = [], open = [], flag = [], adj = [], flagMode = false, firstTap = true, ended = false, mSec = 0;
  boardEl.className = 'pz-board pz-mines';
  padEl.className = 'pz-pad';
  var digBtn = document.createElement('button'); digBtn.type = 'button'; digBtn.className = 'pp-btn on'; digBtn.textContent = '⛏️ Dig';
  var flgBtn = document.createElement('button'); flgBtn.type = 'button'; flgBtn.className = 'pp-btn'; flgBtn.textContent = '🚩 Flag';
  digBtn.addEventListener('click', function () { flagMode = false; digBtn.classList.add('on'); flgBtn.classList.remove('on'); });
  flgBtn.addEventListener('click', function () { flagMode = true; flgBtn.classList.add('on'); digBtn.classList.remove('on'); });
  padEl.appendChild(digBtn); padEl.appendChild(flgBtn);
  var mCells = [];
  for (var mi = 0; mi < TOTAL; mi++) {
    var mb = document.createElement('button'); mb.type = 'button'; mb.className = 'pz-mcell';
    (function (idx) {
      mb.addEventListener('click', function () { tapMineCell(idx, flagMode); });
      mb.addEventListener('contextmenu', function (e) { e.preventDefault(); tapMineCell(idx, true); });
    })(mi);
    boardEl.appendChild(mb); mCells.push(mb);
  }
  function neighbors(idx) {
    var r = Math.floor(idx / ROWS), c = idx % ROWS, list = [];
    for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      var nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < ROWS && nc >= 0 && nc < ROWS) list.push(nr * ROWS + nc);
    }
    return list;
  }
  function placeMines(safeIdx) {
    var banned = new Set([safeIdx].concat(neighbors(safeIdx)));
    var pool = shuffle(Array.from({ length: TOTAL }, function (_, i) { return i; }).filter(function (i) { return !banned.has(i); }));
    for (var k = 0; k < MINES; k++) mine[pool[k]] = true;
    for (var i = 0; i < TOTAL; i++) adj[i] = neighbors(i).filter(function (n) { return mine[n]; }).length;
  }
  function flood(start) {
    var q = [start];
    while (q.length) {
      var cur = q.pop();
      if (open[cur] || flag[cur]) continue;
      open[cur] = true;
      if (adj[cur] === 0 && !mine[cur]) neighbors(cur).forEach(function (n) { if (!open[n]) q.push(n); });
    }
  }
  function renderMines() {
    var flags = 0;
    for (var i = 0; i < TOTAL; i++) {
      if (flag[i]) flags++;
      var cell = mCells[i];
      cell.classList.toggle('open', !!open[i]);
      cell.classList.toggle('boom', !!open[i] && !!mine[i]);
      cell.textContent = open[i] ? (mine[i] ? '💣' : adj[i] ? String(adj[i]) : '') : (flag[i] ? '🚩' : '');
    }
    if (leftEl) leftEl.textContent = '💣 ' + (MINES - flags);
    if (midEl) midEl.textContent = flagMode ? 'FLAG MODE' : 'DIG MODE';
    if (rightEl) rightEl.textContent = fmtTime(mSec);
  }
  function tapMineCell(idx, asFlag) {
    if (ended || open[idx]) return;
    K.audio();
    if (asFlag) { flag[idx] = !flag[idx]; renderMines(); K.haptic('light'); return; }
    if (flag[idx]) return;
    if (firstTap) { firstTap = false; placeMines(idx); }
    if (mine[idx]) {
      ended = true;
      for (var i = 0; i < TOTAL; i++) if (mine[i]) open[i] = true;
      renderMines(); K.sfx.tone(160, 0.25, 'sawtooth', 0.14, 70); K.haptic('heavy');
      showBanner('Boom!', 'Mine triggered at ' + fmtTime(mSec), 'Try Again', newMines);
      return;
    }
    flood(idx);
    K.sfx.tone(600, 0.05, 'sine', 0.07);
    var opened = open.filter(Boolean).length;
    if (opened >= TOTAL - MINES) {
      ended = true; K.sfx.chime();
      showBanner('Field Cleared!', 'Completed in ' + fmtTime(mSec), 'Play Again', newMines);
    }
    renderMines();
  }
  function newMines() {
    hideBanner(); mine = Array(TOTAL).fill(false); open = Array(TOTAL).fill(false); flag = Array(TOTAL).fill(false); adj = Array(TOTAL).fill(0);
    firstTap = true; ended = false; mSec = 0; renderMines();
  }
  K.on('newpz', newMines);
  setInterval(function () { if (!ended && !firstTap && !document.hidden) { mSec++; if (rightEl) rightEl.textContent = fmtTime(mSec); } }, 1000);
  newMines();
  return;
}
