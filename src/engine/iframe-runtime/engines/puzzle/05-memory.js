/**
 * Memory match: 4x4 emoji card pairs with best-moves tracking.
 *
 * Fragment of the puzzle engine. index.ts concatenates the fragments in order
 * inside one guarded IIFE, so they share a single closure (state, helpers and
 * `K = window.PPKit`). ES2019, no modules.
 */
// =========================================================================
// MEMORY CARD MATCH (4x4)
// =========================================================================
var EMOJIS = ['🦊', '🚀', '⚡', '🪐', '🎹', '🧬', '💎', '🌊'];
var deck = [], matched = [], openIdx = [], moves = 0, locked = false, bestMoves = 0;
boardEl.className = 'pz-board pz-memory';
padEl.className = 'pz-pad';
var memBtns = [];
for (var ci = 0; ci < 16; ci++) {
  var cb = document.createElement('button'); cb.type = 'button'; cb.className = 'pz-card';
  (function (idx) { cb.addEventListener('click', function () { flipCard(idx); }); })(ci);
  boardEl.appendChild(cb); memBtns.push(cb);
}
function renderMem() {
  for (var i = 0; i < 16; i++) {
    var up = matched[i] || openIdx.indexOf(i) >= 0;
    memBtns[i].classList.toggle('up', up);
    memBtns[i].classList.toggle('hit', !!matched[i]);
    memBtns[i].textContent = up ? deck[i] : '?';
  }
  if (leftEl) leftEl.textContent = 'MOVES ' + moves;
  if (midEl) midEl.textContent = 'PAIRS ' + (matched.filter(Boolean).length / 2) + '/8';
  if (rightEl) rightEl.textContent = bestMoves ? 'BEST ' + bestMoves : 'MATCH ALL';
}
function flipCard(idx) {
  if (locked || matched[idx] || openIdx.indexOf(idx) >= 0) return;
  K.audio(); K.sfx.tone(520, 0.05, 'triangle', 0.07);
  openIdx.push(idx); renderMem();
  if (openIdx.length < 2) return;
  moves++;
  var a = openIdx[0], b = openIdx[1];
  if (deck[a] === deck[b]) {
    matched[a] = true; matched[b] = true; openIdx = [];
    K.sfx.tone(880, 0.1, 'sine', 0.12); K.haptic('medium'); renderMem();
    if (matched.every(Boolean)) {
      if (!bestMoves || moves < bestMoves) { bestMoves = moves; K.store.set('bestMem', bestMoves); }
      K.sfx.chime();
      showBanner('All Pairs Matched!', moves + ' moves', 'Play Again', newMem);
    }
  } else {
    locked = true;
    setTimeout(function () { openIdx = []; locked = false; renderMem(); }, 520);
  }
}
function newMem() {
  hideBanner(); deck = shuffle(EMOJIS.concat(EMOJIS)); matched = Array(16).fill(false); openIdx = []; moves = 0; locked = false; renderMem();
}
K.on('newpz', newMem);
K.store.get('bestMem').then(function (b) { if (typeof b === 'number' && b > 0) { bestMoves = b; renderMem(); } });
newMem();
