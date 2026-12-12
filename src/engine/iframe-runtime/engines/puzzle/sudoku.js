/**
 * Sudoku 9x9: randomized solution grid, difficulty levels, notes, hints and undo.
 *
 * Fragment of the puzzle engine. index.ts concatenates the fragments in order
 * inside one guarded IIFE, so they share a single closure (state, helpers and
 * `K = window.PPKit`). ES2019, no modules.
 */
// =========================================================================
// SUDOKU 9x9 (true randomized Latin-square generator + notes + hints)
// =========================================================================
if (subject === 'sudoku') {
  var diff = 'easy';
  var BLANKS = { easy: 34, medium: 45, hard: 53 };
  var sol = [], grid = [], fixed = [], notes = [], undo = [], sel = 0, notesMode = false, mistakes = 0, sec = 0, won = false, wrongMask = [];
  var cells = [], padBtns = [], solvedCount = 0;

  function makeSolution() {
    var digits = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    var bandOrder = shuffle([0, 1, 2]), stackOrder = shuffle([0, 1, 2]);
    var rowMap = [], colMap = [];
    bandOrder.forEach(function (b) { shuffle([0, 1, 2]).forEach(function (r) { rowMap.push(b * 3 + r); }); });
    stackOrder.forEach(function (s) { shuffle([0, 1, 2]).forEach(function (c) { colMap.push(s * 3 + c); }); });
    var out = [];
    for (var r = 0; r < 9; r++) {
      for (var c = 0; c < 9; c++) {
        var mr = rowMap[r], mc = colMap[c];
        out.push(digits[(mr * 3 + Math.floor(mr / 3) + mc) % 9]);
      }
    }
    return out;
  }
  function buildSudokuBoard() {
    boardEl.innerHTML = '';
    boardEl.className = 'pz-board pz-sudoku';
    cells = [];
    for (var i = 0; i < 81; i++) {
      var r = Math.floor(i / 9), c = i % 9;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'pz-cell' + (c === 2 || c === 5 ? ' pz-br' : '') + (r === 2 || r === 5 ? ' pz-bb' : '');
      b.setAttribute('data-pz-cell', String(i));
      b.setAttribute('aria-label', 'Row ' + (r + 1) + ' Col ' + (c + 1));
      (function (idx) {
        b.addEventListener('click', function () { sel = idx; renderSudoku(); K.haptic('light'); });
      })(i);
      boardEl.appendChild(b);
      cells.push(b);
    }
    padEl.innerHTML = '';
    padEl.className = 'pz-pad pz-numpad';
    padBtns = [];
    for (var d = 1; d <= 9; d++) {
      var pb = document.createElement('button');
      pb.type = 'button'; pb.className = 'pp-btn pz-key'; pb.textContent = String(d);
      pb.setAttribute('aria-label', 'Number ' + d);
      (function (val) {
        pb.addEventListener('click', function () { enterDigit(val); });
      })(d);
      padEl.appendChild(pb);
      padBtns.push(pb);
    }
    var eb = document.createElement('button');
    eb.type = 'button'; eb.className = 'pp-btn pz-key pz-erase'; eb.textContent = '⌫';
    eb.setAttribute('aria-label', 'Erase cell');
    eb.addEventListener('click', function () { enterDigit(0); });
    padEl.appendChild(eb);
  }
  function renderDiffBar() {
    if (!subbarEl) return;
    subbarEl.innerHTML = '';
    ['easy', 'medium', 'hard'].forEach(function (k) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'pp-tab' + (diff === k ? ' active' : '');
      b.textContent = k.charAt(0).toUpperCase() + k.slice(1);
      b.addEventListener('click', function () { if (diff !== k) { diff = k; newSudoku(); } });
      subbarEl.appendChild(b);
    });
  }
  function hasConflict(idx, val) {
    if (!val) return false;
    var r = Math.floor(idx / 9), c = idx % 9, br = Math.floor(r / 3) * 3, bc = Math.floor(c / 3) * 3;
    for (var k = 0; k < 9; k++) {
      var ri = r * 9 + k, ci = k * 9 + c, bi = (br + Math.floor(k / 3)) * 9 + (bc + (k % 3));
      if ((ri !== idx && grid[ri] === val) || (ci !== idx && grid[ci] === val) || (bi !== idx && grid[bi] === val)) return true;
    }
    return false;
  }
  function renderSudoku() {
    var counts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (var i = 0; i < 81; i++) if (grid[i]) counts[grid[i]]++;
    var sr = Math.floor(sel / 9), sc = sel % 9, sVal = grid[sel];
    var sBr = Math.floor(sr / 3), sBc = Math.floor(sc / 3);
    for (var i = 0; i < 81; i++) {
      var r = Math.floor(i / 9), c = i % 9, cell = cells[i];
      var v = grid[i];
      var peer = r === sr || c === sc || (Math.floor(r / 3) === sBr && Math.floor(c / 3) === sBc);
      var conflict = v ? (hasConflict(i, v) || !!wrongMask[i]) : false;
      cell.classList.toggle('sel', i === sel);
      cell.classList.toggle('peer', peer && i !== sel);
      cell.classList.toggle('same', !!sVal && v === sVal && i !== sel);
      cell.classList.toggle('fixed', !!fixed[i]);
      cell.classList.toggle('bad', conflict);
      if (v) {
        cell.textContent = String(v);
      } else if (notes[i]) {
        var nh = '<span class="pz-notes">';
        for (var n = 1; n <= 9; n++) nh += '<i>' + ((notes[i] & (1 << n)) ? n : '') + '</i>';
        cell.innerHTML = nh + '</span>';
      } else {
        cell.textContent = '';
      }
    }
    for (var d = 1; d <= 9; d++) {
      if (padBtns[d - 1]) padBtns[d - 1].classList.toggle('done', counts[d] >= 9);
    }
    if (leftEl) leftEl.textContent = diff.toUpperCase() + (notesMode ? ' · NOTES' : '');
    if (midEl) midEl.textContent = 'Mistakes: ' + mistakes;
    if (rightEl) rightEl.textContent = fmtTime(sec) + (solvedCount ? ' · ★' + solvedCount : '');
  }
  function saveSudoku() {
    K.store.set('sudokuState', { diff: diff, sol: sol, grid: grid, fixed: fixed, notes: notes, mistakes: mistakes, sec: sec, won: won });
  }
  function checkWin() {
    for (var i = 0; i < 81; i++) if (!grid[i] || hasConflict(i, grid[i])) return;
    won = true; solvedCount++;
    K.store.set('sudokuStats', { solved: solvedCount });
    saveSudoku();
    K.sfx.chime(); K.haptic('heavy');
    showBanner('Sudoku Solved!', diff.toUpperCase() + ' · ' + fmtTime(sec) + ' · ' + mistakes + ' mistakes', 'New Puzzle', newSudoku);
  }
  function enterDigit(val) {
    if (won || sel < 0 || sel >= 81 || fixed[sel]) return;
    K.audio();
    undo.push({ idx: sel, val: grid[sel], note: notes[sel] });
    if (undo.length > 80) undo.shift();
    wrongMask[sel] = false;
    if (val === 0) {
      grid[sel] = 0; notes[sel] = 0;
      K.sfx.tone(300, 0.05, 'sine', 0.06);
    } else if (notesMode) {
      grid[sel] = 0;
      notes[sel] ^= (1 << val);
      K.sfx.tone(520, 0.04, 'triangle', 0.05);
    } else {
      grid[sel] = val; notes[sel] = 0;
      if (hasConflict(sel, val) || val !== sol[sel]) {
        mistakes++;
        K.sfx.tone(220, 0.12, 'sawtooth', 0.08, 170);
        K.haptic('medium');
      } else {
        // Clear matching pencil marks in row/col/box
        var r = Math.floor(sel / 9), c = sel % 9, br = Math.floor(r / 3) * 3, bc = Math.floor(c / 3) * 3;
        for (var k = 0; k < 9; k++) {
          notes[r * 9 + k] &= ~(1 << val);
          notes[k * 9 + c] &= ~(1 << val);
          notes[(br + Math.floor(k / 3)) * 9 + (bc + (k % 3))] &= ~(1 << val);
        }
        K.sfx.tone(660, 0.07, 'sine', 0.08, 780);
        K.haptic('light');
      }
    }
    renderSudoku(); saveSudoku(); checkWin();
  }
  function newSudoku() {
    hideBanner();
    sol = makeSolution(); grid = sol.slice(); fixed = []; notes = []; undo = []; wrongMask = [];
    for (var i = 0; i < 81; i++) { fixed.push(true); notes.push(0); wrongMask.push(false); }
    var indices = shuffle(Array.from({ length: 81 }, function (_, i) { return i; }));
    var blanks = BLANKS[diff] || 34;
    for (var k = 0; k < blanks; k++) { var idx = indices[k]; grid[idx] = 0; fixed[idx] = false; }
    sel = grid.indexOf(0); if (sel < 0) sel = 0;
    mistakes = 0; sec = 0; won = false;
    renderDiffBar(); renderSudoku(); saveSudoku();
  }
  K.on('newpz', newSudoku);
  K.on('undo', function () {
    var last = undo.pop();
    if (!last) { K.toast('Nothing to undo'); return; }
    grid[last.idx] = last.val; notes[last.idx] = last.note; wrongMask[last.idx] = false; sel = last.idx;
    renderSudoku(); saveSudoku();
  });
  K.on('notes', function (b) {
    notesMode = !notesMode;
    if (b) b.classList.toggle('on', notesMode);
    renderSudoku();
    K.toast(notesMode ? 'Pencil notes ON' : 'Pencil notes OFF');
  });
  K.on('hint', function () {
    if (won) return;
    var target = (!fixed[sel] && grid[sel] !== sol[sel]) ? sel : -1;
    if (target < 0) {
      for (var i = 0; i < 81; i++) if (!grid[i]) { target = i; break; }
    }
    if (target < 0) return;
    sel = target; grid[target] = sol[target]; notes[target] = 0; wrongMask[target] = false;
    K.sfx.tone(880, 0.1, 'triangle', 0.1);
    renderSudoku(); saveSudoku(); checkWin();
    K.toast('Hint placed');
  });
  K.on('check', function () {
    var bad = 0;
    for (var i = 0; i < 81; i++) {
      if (!fixed[i] && grid[i] && grid[i] !== sol[i]) { wrongMask[i] = true; bad++; }
      else wrongMask[i] = false;
    }
    renderSudoku();
    K.toast(bad ? bad + ' cell(s) need another look' : 'Looking great so far!');
  });
  K.onMode(function (m) {
    if (/easy|zen|kids/i.test(m.name)) diff = 'easy';
    else if (/hard|pro|insane/i.test(m.name)) diff = 'hard';
    else diff = 'medium';
    renderDiffBar(); renderSudoku();
  });
  window.addEventListener('keydown', function (e) {
    if (e.key >= '1' && e.key <= '9') enterDigit(Number(e.key));
    else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') enterDigit(0);
    else if (e.key === 'n' || e.key === 'N') { notesMode = !notesMode; renderSudoku(); }
    else if (e.key === 'ArrowRight') { sel = Math.floor(sel / 9) * 9 + ((sel % 9 + 1) % 9); renderSudoku(); }
    else if (e.key === 'ArrowLeft') { sel = Math.floor(sel / 9) * 9 + ((sel % 9 + 8) % 9); renderSudoku(); }
    else if (e.key === 'ArrowDown') { sel = (sel + 9) % 81; renderSudoku(); }
    else if (e.key === 'ArrowUp') { sel = (sel + 72) % 81; renderSudoku(); }
  });
  setInterval(function () { if (!won && !document.hidden) { sec++; if (rightEl) rightEl.textContent = fmtTime(sec) + (solvedCount ? ' · ★' + solvedCount : ''); } }, 1000);
  buildSudokuBoard();
  newSudoku();
  K.store.get('sudokuStats').then(function (s) { if (s && typeof s.solved === 'number') { solvedCount = s.solved; renderSudoku(); } });
  K.store.get('sudokuState').then(function (st) {
    if (st && Array.isArray(st.grid) && st.grid.length === 81 && Array.isArray(st.sol) && st.sol.length === 81 && !st.won) {
      diff = st.diff || 'easy'; sol = st.sol; grid = st.grid; fixed = st.fixed; notes = st.notes || notes;
      mistakes = st.mistakes || 0; sec = st.sec || 0; won = false;
      renderDiffBar(); renderSudoku();
    }
  });
  return;
}
