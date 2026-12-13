/**
 * Slingshot: target levels, aiming and launching stones.
 *
 * Fragment of the arcade engine. index.ts concatenates the fragments in order
 * inside one guarded IIFE, so they share a single closure (state, helpers and
 * `K = window.PPKit`). ES2019, no modules.
 */
// ----- slingshot -----
function initSlingLevel() {
  targets = targets.filter(function (t) { return t.kind === 'brick'; });
  shots = 4 + Math.ceil(3 / md().difficulty);
  var ground = groundY(), n = 2 + Math.min(4, level);
  for (var i = 0; i < n; i++) {
    var x = W * 0.56 + (n > 1 ? i / (n - 1) : 0.5) * W * 0.36, h = rand(40, 110) * S;
    targets.push({ kind: 'block', x: x - 9 * S, y: ground - h, w: 18 * S, h: h, hp: 1 });
    targets.push({ kind: 'target', x: x, y: ground - h - 14 * S, r: 13 * S, vy: 0, hp: 1, bob: level > 2 ? rand(0, 6) : 0 });
  }
}
function updateSlingTargets(gt) {
  var g = groundY();
  targets.forEach(function (t) {
    if (t.kind !== 'target' || P !== 'slingshot') return;
    var support = t.y + t.r >= g - 0.5 || targets.some(function (b) {
      return b.kind === 'block' && t.x > b.x - t.r * 0.6 && t.x < b.x + b.w + t.r * 0.6 && Math.abs(t.y + t.r - b.y) < 3;
    });
    if (support) { t.vy = 0; return; }
    t.vy += 900 * S * grav() * gt;
    t.y += t.vy * gt;
    var landing = g;
    targets.forEach(function (b) { if (b.kind === 'block' && t.x > b.x - t.r * 0.6 && t.x < b.x + b.w + t.r * 0.6 && b.y >= t.y) landing = Math.min(landing, b.y); });
    if (t.y + t.r >= landing) {
      t.y = landing - t.r;
      if (t.vy > 420 * S) { t.dead = true; burst(t.x, t.y, T().secondary, 16); addScore(20, t.x, t.y); }
      t.vy = 0;
    }
  });
  targets = targets.filter(function (t) { return !t.dead; });
}
function checkSlingLevel() {
  if (!targets.some(function (t) { return t.kind === 'target'; })) {
    addScore(shots * 10, W / 2, H / 3, true);
    levelUp();
    stones = [];
    initSlingLevel();
    return;
  }
  if (shots <= 0 && stones.length === 0) {
    if (md().forgiving) { shots = 3; K.toast('+3 stones'); } else gameOver();
  }
}
function launch(fromX, fromY, dx, dy) {
  var max = 120 * S, len = Math.hypot(dx, dy);
  if (len < 8) return false;
  if (len > max) { dx *= max / len; dy *= max / len; }
  stones.push({ x: fromX, y: fromY, vx: dx * 7.5, vy: dy * 7.5, r: 8 * S, life: 6, hits: 0 });
  K.sfx.tone(300, 0.18, 'triangle', 0.18, 900);
  K.haptic('medium');
  return true;
}
function canSling() { return P === 'slingshot' ? shots > 0 : (M.slingshot && P !== 'snake'); }
function slingRelease(p) {
  var dx = pointer.sx - p.x, dy = pointer.sy - p.y;
  if (P === 'slingshot') { if (shots > 0 && launch(sling.x, sling.y, dx, dy)) shots--; }
  else launch(player.x, player.y, dx, dy);
}
