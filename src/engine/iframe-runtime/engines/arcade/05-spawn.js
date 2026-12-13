/**
 * Spawning of pipes, spikes, meteors, enemies, drones, gems and power-ups.
 *
 * Fragment of the arcade engine. index.ts concatenates the fragments in order
 * inside one guarded IIFE, so they share a single closure (state, helpers and
 * `K = window.PPKit`). ES2019, no modules.
 */
// ----- spawning -----
function every(name, interval, gt) {
  if (timers[name] == null) timers[name] = interval;
  timers[name] -= gt;
  if (timers[name] <= 0) { timers[name] = interval * rand(0.8, 1.2); return true; }
  return false;
}
function spawnPipes() {
  var gap = clamp(200 * S / Math.sqrt(diff()), 120 * S, 260 * S) * (md().forgiving ? 1.25 : 1);
  var gy = rand(H * 0.2 + gap / 2, H * 0.8 - gap / 2), w = 56 * S;
  hazards.push({ kind: 'pipe', x: W + 10, y: -20, w: w, h: gy - gap / 2 + 20, vx: -170 * S, vy: 0, gate: true });
  hazards.push({ kind: 'pipe', x: W + 10, y: gy + gap / 2, w: w, h: H - gy - gap / 2 + 20, vx: -170 * S, vy: 0 });
  if (M.slingshot) targets.push({ kind: 'target', x: W + w + 110 * S, y: rand(H * 0.15, H * 0.85), r: 14 * S, vx: -170 * S, vy: 0, hp: 1 });
  if (Math.random() < 0.5) targets.push({ kind: 'gem', x: W + w / 2 + 10, y: gy, r: 9 * S, vx: -170 * S, vy: 0 });
}
function spawnSpike() {
  var floor = Math.random() < 0.5, h = rand(26, 46) * S, w = rand(22, 40) * S;
  hazards.push({ kind: 'spike', x: W + 10, y: floor ? H - 30 * S - h : 30 * S, w: w, h: h, vx: -(230 + level * 10) * S, vy: 0, floor: floor, gate: true });
}
function spawnMeteor() {
  var fromTop = RUNNER ? Math.random() < 0.5 : gdir > 0, r = rand(9, 20) * S;
  hazards.push({ kind: 'meteor', x: rand(r, W - r), y: fromTop ? -r : H + r, r: r, vx: rand(-30, 30) * S, vy: (fromTop ? 1 : -1) * rand(170, 260) * S, spin: rand(-3, 3), dodge: P === 'dodger' });
}
function spawnEnemy() {
  hazards.push({ kind: 'enemy', x: rand(24 * S, W - 24 * S), y: -20 * S, r: 15 * S, vx: 0, vy: (60 + level * 6) * S, hp: 1 + Math.floor(level / 3), sway: rand(0, 6) });
}
function spawnDrone() {
  if (P === 'flappy' || RUNNER) hazards.push({ kind: 'enemy', x: W + 20, y: rand(H * 0.15, H * 0.85), r: 14 * S, vx: -130 * S, vy: 0, hp: 1, sway: 0 });
  else if (P === 'snake') { var left = Math.random() < 0.5; hazards.push({ kind: 'enemy', x: left ? -20 : W + 20, y: rand(H * 0.1, H * 0.9), r: 12 * S, vx: (left ? 1 : -1) * 80 * S, vy: 0, hp: 1 }); }
  else spawnEnemy();
}
function spawnGem() {
  if (P === 'flappy' || RUNNER) targets.push({ kind: 'gem', x: W + 20, y: rand(H * 0.2, H * 0.8), r: 9 * S, vx: -200 * S, vy: 0 });
  else targets.push({ kind: 'gem', x: rand(20, W - 20), y: gdir > 0 ? -12 : H + 12, r: 9 * S, vx: 0, vy: gdir * 140 * S });
}
function spawnFloatTarget() {
  var left = Math.random() < 0.5;
  targets.push({ kind: 'target', x: left ? -20 : W + 20, y: gdir > 0 ? rand(H * 0.12, H * 0.45) : rand(H * 0.55, H * 0.88), r: 14 * S, vx: (left ? 1 : -1) * 90 * S, vy: 0, hp: 1 });
}
function spawnRock() {
  if (P === 'flappy' || RUNNER) hazards.push({ kind: 'rock', x: W + 30, y: rand(H * 0.15, H * 0.85), r: rand(12, 22) * S, vx: -120 * S, vy: 0, hp: 2, spin: rand(-2, 2) });
  else hazards.push({ kind: 'rock', x: rand(30, W - 30), y: gdir > 0 ? -30 : H + 30, r: rand(18, 26) * S, vx: 0, vy: gdir * 90 * S, hp: 3, spin: rand(-2, 2) });
}
function spawnPower(x, y) {
  var kinds = ['shield', 'double', 'slow'], kind = kinds[Math.floor(Math.random() * kinds.length)];
  var o = { kind: kind, r: 12 * S, life: 10 };
  if (x != null) { o.x = x; o.y = y; o.vx = 0; o.vy = 110 * S; }
  else if (P === 'flappy' || RUNNER) { o.x = W + 20; o.y = rand(H * 0.2, H * 0.8); o.vx = -150 * S; o.vy = 0; }
  else if (P === 'snake' && snake) { var cpos = randomFreeCell(), cc = cellCenter(cpos.c, cpos.r); o.x = cc.x; o.y = cc.y; o.vx = 0; o.vy = 0; }
  else if (P === 'slingshot') { o.x = rand(W * 0.4, W * 0.9); o.y = rand(H * 0.15, H * 0.4); o.vx = 0; o.vy = 0; }
  else { o.x = rand(20, W - 20); o.y = gdir > 0 ? -12 : H + 12; o.vx = 0; o.vy = gdir * 120 * S; }
  powers.push(o);
}
function dropBomb() {
  var bs = targets.filter(function (t) { return t.kind === 'brick'; });
  if (!bs.length) return spawnMeteor();
  var b = bs[Math.floor(Math.random() * bs.length)];
  hazards.push({ kind: 'bomb', x: b.x + b.w / 2, y: b.y + b.h, r: 6 * S, vx: 0, vy: 200 * S });
}
function spawn(gt) {
  var d = diff();
  if (P === 'flappy' && every('hazard', 1.65 / Math.sqrt(d), gt)) spawnPipes();
  if (P === 'dodger') {
    if (RUNNER) { if (every('hazard', 1.25 / Math.sqrt(d), gt)) spawnSpike(); }
    else if (every('hazard', 0.75 / d, gt)) spawnMeteor();
    if (every('target', 1.6, gt)) spawnGem();
  }
  if (P === 'shooter' && every('enemy', 1.05 / d, gt)) spawnEnemy();
  if (M.dodger && P !== 'dodger' && every('drop', 1.4 / d, gt)) { if (P === 'brick-breaker') dropBomb(); else spawnMeteor(); }
  if (RUNNER && M.dodger && every('drop', 2.4 / d, gt)) spawnMeteor();
  if (M.shooter && P !== 'shooter' && P !== 'brick-breaker' && P !== 'slingshot' && every('enemy', 2.2 / d, gt)) spawnDrone();
  if (M.slingshot && P !== 'slingshot' && P !== 'flappy' && every('target', 2.6, gt)) spawnFloatTarget();
  if (M.obstacles && P !== 'snake' && every('rock', 2.8 / d, gt)) spawnRock();
  if (G.powerups && every('power', 9, gt)) spawnPower();
}
