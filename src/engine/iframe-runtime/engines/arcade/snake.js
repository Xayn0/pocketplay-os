/**
 * Snake: grid, food and rock placement, turning and stepping.
 *
 * Fragment of the arcade engine. index.ts concatenates the fragments in order
 * inside one guarded IIFE, so they share a single closure (state, helpers and
 * `K = window.PPKit`). ES2019, no modules.
 */
// ----- snake -----
function initSnake() {
  var cell = Math.max(14, Math.floor(Math.min(W, H) / 18));
  var cols = Math.max(8, Math.floor(W / cell)), rows = Math.max(8, Math.floor(H / cell));
  var cx = Math.floor(cols / 2), cy = Math.floor(rows / 2);
  snake = {
    cell: cell, cols: cols, rows: rows, ox: (W - cols * cell) / 2, oy: (H - rows * cell) / 2,
    body: [{ c: cx, r: cy }, { c: cx - 1, r: cy }, { c: cx - 2, r: cy }],
    dir: { c: 1, r: 0 }, next: { c: 1, r: 0 }, t: 0, grow: 0, food: null
  };
  placeFood();
  syncHead();
}
function cellFree(c, r) {
  if (snake.body.some(function (b) { return b.c === c && b.r === r; })) return false;
  if (snake.food && snake.food.c === c && snake.food.r === r) return false;
  return !rocks.some(function (k) { return k.c === c && k.r === r; });
}
function randomFreeCell() {
  for (var i = 0; i < 300; i++) {
    var c = Math.floor(Math.random() * snake.cols), r = Math.floor(Math.random() * snake.rows);
    if (cellFree(c, r)) return { c: c, r: r };
  }
  return { c: 0, r: 0 };
}
function placeFood() { snake.food = null; snake.food = randomFreeCell(); }
function placeRocks() {
  var n = Math.round((5 + level * 2) * md().difficulty), head = snake.body[0];
  for (var i = 0; i < n; i++) {
    var p = randomFreeCell();
    if (Math.abs(p.r - head.r) <= 1 && Math.abs(p.c - head.c) < 6) continue;
    rocks.push(p);
  }
}
function cellCenter(c, r) { return { x: snake.ox + (c + 0.5) * snake.cell, y: snake.oy + (r + 0.5) * snake.cell }; }
function syncHead() { var h = cellCenter(snake.body[0].c, snake.body[0].r); player.x = h.x; player.y = h.y; player.r = snake.cell * 0.42; }
function turn(dc, dr) {
  if (!snake) return;
  if (dc === -snake.dir.c && dr === -snake.dir.r) return;
  snake.next = { c: dc, r: dr };
}
function stepSnake() {
  snake.dir = snake.next;
  var h = snake.body[0], nc = h.c + snake.dir.c, nr = h.r + snake.dir.r;
  if (nc < 0 || nr < 0 || nc >= snake.cols || nr >= snake.rows) {
    if (!md().forgiving) hurt(true);
    nc = (nc + snake.cols) % snake.cols; nr = (nr + snake.rows) % snake.rows;
    if (state !== 'play') return;
  }
  for (var i = 0; i < snake.body.length - 1; i++) {
    if (snake.body[i].c === nc && snake.body[i].r === nr) { snake.body = snake.body.slice(0, Math.max(3, i)); hurt(true); break; }
  }
  if (state !== 'play') return;
  for (var k = 0; k < rocks.length; k++) {
    if (rocks[k].c === nc && rocks[k].r === nr) { rocks.splice(k, 1); hurt(true); break; }
  }
  if (state !== 'play') return;
  snake.body.unshift({ c: nc, r: nr });
  if (snake.food && nc === snake.food.c && nr === snake.food.r) {
    snake.grow += 2;
    var fc = cellCenter(nc, nr);
    addScore(10, fc.x, fc.y);
    burst(fc.x, fc.y, T().primary, 10);
    placeFood();
    if (score >= level * 80) levelUp();
  }
  if (snake.grow > 0) snake.grow--; else snake.body.pop();
  syncHead();
}
