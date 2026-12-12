/**
 * 2048: sliding merge board with undo and best score.
 *
 * Fragment of the puzzle engine. index.ts concatenates the fragments in order
 * inside one guarded IIFE, so they share a single closure (state, helpers and
 * `K = window.PPKit`). ES2019, no modules.
 */
// =========================================================================
// 2048 SLIDING MERGE PUZZLE
// =========================================================================
if (subject === '2048') {
  var b2048 = [], undo2048 = [], score = 0, best = 0, won2048 = false;
  boardEl.className = 'pz-board pz-2048';
  padEl.className = 'pz-pad pz-dpad';
  var tiles = [];
  for (var i = 0; i < 16; i++) {
    var t = document.createElement('div'); t.className = 'pz-tile'; boardEl.appendChild(t); tiles.push(t);
  }
  [['◀', 'left', -1], ['▲', 'up', -2], ['▼', 'down', 2], ['▶', 'right', 1]].forEach(function (d) {
    var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'pp-btn pz-dkey';
    btn.textContent = d[0]; btn.setAttribute('aria-label', 'Slide ' + d[1]);
    btn.addEventListener('click', function () { slide(d[1]); });
    padEl.appendChild(btn);
  });
  function spawnTile() {
    var empty = [];
    for (var i = 0; i < 16; i++) if (!b2048[i]) empty.push(i);
    if (empty.length) b2048[empty[Math.floor(Math.random() * empty.length)]] = Math.random() < 0.9 ? 2 : 4;
  }
  function render2048() {
    for (var i = 0; i < 16; i++) {
      var v = b2048[i];
      tiles[i].textContent = v ? String(v) : '';
      tiles[i].setAttribute('data-v', String(v));
    }
    if (leftEl) leftEl.textContent = 'SCORE ' + score;
    if (midEl) midEl.textContent = '';
    if (rightEl) rightEl.textContent = 'BEST ' + best;
  }
  function canMove() {
    for (var i = 0; i < 16; i++) {
      if (!b2048[i]) return true;
      if (i % 4 < 3 && b2048[i] === b2048[i + 1]) return true;
      if (i < 12 && b2048[i] === b2048[i + 4]) return true;
    }
    return false;
  }
  function slide(dir) {
    var prev = b2048.slice(), prevScore = score, moved = false;
    for (var line = 0; line < 4; line++) {
      var idxs = [];
      for (var k = 0; k < 4; k++) {
        var r = dir === 'up' ? k : dir === 'down' ? 3 - k : line;
        var c = dir === 'left' ? k : dir === 'right' ? 3 - k : line;
        idxs.push(r * 4 + c);
      }
      var vals = idxs.map(function (i) { return b2048[i]; }).filter(Boolean);
      for (var j = 0; j < vals.length - 1; j++) {
        if (vals[j] === vals[j + 1]) { vals[j] *= 2; score += vals[j]; vals.splice(j + 1, 1); }
      }
      while (vals.length < 4) vals.push(0);
      for (var k = 0; k < 4; k++) {
        if (b2048[idxs[k]] !== vals[k]) moved = true;
        b2048[idxs[k]] = vals[k];
      }
    }
    if (!moved) return;
    K.audio(); K.sfx.tone(540, 0.05, 'triangle', 0.06);
    undo2048.push({ b: prev, s: prevScore }); if (undo2048.length > 20) undo2048.shift();
    spawnTile();
    if (score > best) { best = score; K.store.set('best2048', best); }
    render2048();
    if (!won2048 && b2048.some(function (v) { return v >= 2048; })) {
      won2048 = true; K.sfx.chime();
      showBanner('2048 Reached!', 'Score ' + score, 'Keep Playing', hideBanner);
    } else if (!canMove()) {
      showBanner('No Moves Left', 'Final Score ' + score, 'Try Again', new2048);
    }
  }
  function new2048() {
    hideBanner(); b2048 = Array(16).fill(0); undo2048 = []; score = 0; won2048 = false;
    spawnTile(); spawnTile(); render2048();
  }
  var swp = null;
  boardEl.addEventListener('pointerdown', function (e) { swp = { x: e.clientX, y: e.clientY }; });
  boardEl.addEventListener('pointerup', function (e) {
    if (!swp) return;
    var dx = e.clientX - swp.x, dy = e.clientY - swp.y; swp = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
    slide(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  });
  window.addEventListener('keydown', function (e) {
    var map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' };
    if (map[e.key]) { e.preventDefault(); slide(map[e.key]); }
  });
  K.on('newpz', new2048);
  K.on('undo', function () {
    var u = undo2048.pop();
    if (u) { b2048 = u.b; score = u.s; render2048(); } else K.toast('Nothing to undo');
  });
  new2048();
  K.store.get('best2048').then(function (b) { if (typeof b === 'number') { best = b; render2048(); } });
  return;
}
