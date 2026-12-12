/**
 * Brick-breaker: brick wall, paddle-attached ball and ball physics.
 *
 * Fragment of the arcade engine. index.ts concatenates the fragments in order
 * inside one guarded IIFE, so they share a single closure (state, helpers and
 * `K = window.PPKit`). ES2019, no modules.
 */
// ----- bricks & ball -----
function initBricks() {
  targets = targets.filter(function (t) { return t.kind !== 'brick'; });
  var cols = clamp(Math.floor(W / (58 * S)), 4, 12), rowsN = P === 'brick-breaker' ? 4 + Math.min(4, level) : 3;
  var gap = 4 * S, top = 52 * S, bw = (W - gap * (cols + 1)) / cols, bh = 16 * S;
  for (var r = 0; r < rowsN; r++) for (var c = 0; c < cols; c++) {
    targets.push({ kind: 'brick', x: gap + c * (bw + gap), y: top + r * (bh + gap), w: bw, h: bh, hp: r < Math.round(diff()) - 1 ? 2 : 1, row: r });
  }
}
function paddleTop() { return { x: player.x, y: P === 'brick-breaker' ? player.y - player.h / 2 : player.y - player.r }; }
function resetBall() { var p = paddleTop(); ball = { x: p.x, y: p.y - 10 * S, vx: 0, vy: 0, r: 7 * S, stuck: true }; }
function launchBall() {
  if (!ball || !ball.stuck) return;
  var a = rand(-0.5, 0.5) - Math.PI / 2;
  ball.vx = Math.cos(a) * 300 * S; ball.vy = Math.sin(a) * 300 * S; ball.stuck = false;
  K.sfx.tone(520, 0.08, 'square', 0.12);
}
function damageBrick(t) {
  t.hp -= 1;
  burst(t.x + t.w / 2, t.y + t.h / 2, t.row % 2 ? T().secondary : T().primary, 8);
  if (t.hp > 0) { K.sfx.tone(300, 0.05, 'square', 0.08); return; }
  var i = targets.indexOf(t);
  if (i >= 0) targets.splice(i, 1);
  addScore(P === 'brick-breaker' ? 10 : 5, t.x + t.w / 2, t.y);
  if (G.powerups && Math.random() < 0.15) spawnPower(t.x + t.w / 2, t.y);
  if (!targets.some(function (b) { return b.kind === 'brick'; })) {
    levelUp();
    initBricks();
    if (P === 'brick-breaker') resetBall();
  }
}
function updateBall(gt) {
  if (!ball) return;
  if (ball.stuck) { var pt = paddleTop(); ball.x = pt.x; ball.y = pt.y - ball.r - 2; return; }
  var target = 340 * S * (1 + 0.05 * (level - 1)) * md().difficulty;
  var sp = Math.hypot(ball.vx, ball.vy) || 1;
  ball.vx *= target / sp; ball.vy *= target / sp;
  ball.x += ball.vx * gt; ball.y += ball.vy * gt;
  if (ball.x < ball.r) { ball.x = ball.r; ball.vx = Math.abs(ball.vx); }
  if (ball.x > W - ball.r) { ball.x = W - ball.r; ball.vx = -Math.abs(ball.vx); }
  if (ball.y < ball.r) { ball.y = ball.r; ball.vy = Math.abs(ball.vy); }
  var pb = playerBody();
  var hitP = pb.w != null ? circleRect(ball, pb) : circleHit(ball, pb);
  if (hitP && ball.vy > 0) {
    var half = pb.w != null ? pb.w / 2 : pb.r;
    var off = clamp((ball.x - player.x) / half, -1, 1), a = -Math.PI / 2 + off * 1.05, s = Math.hypot(ball.vx, ball.vy);
    ball.vx = Math.cos(a) * s; ball.vy = Math.sin(a) * s;
    K.sfx.tone(440 + Math.abs(off) * 220, 0.06, 'square', 0.1);
    K.haptic('light');
  }
  for (var i = 0; i < targets.length; i++) {
    var t = targets[i];
    if (t.kind !== 'brick' || !circleRect(ball, t)) continue;
    var cx = clamp(ball.x, t.x, t.x + t.w), cy = clamp(ball.y, t.y, t.y + t.h);
    if (Math.abs(ball.x - cx) > Math.abs(ball.y - cy)) ball.vx *= -1; else ball.vy *= -1;
    damageBrick(t);
    break;
  }
  if (ball.y > H + ball.r) {
    if (P === 'brick-breaker') { hurt(true); if (state === 'play') resetBall(); }
    else { ball.y = H - ball.r; ball.vy = -Math.abs(ball.vy); }
  }
}
