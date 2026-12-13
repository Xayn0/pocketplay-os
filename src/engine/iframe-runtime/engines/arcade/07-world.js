/**
 * Projectiles, collisions and the per-frame world update.
 *
 * Fragment of the arcade engine. index.ts concatenates the fragments in order
 * inside one guarded IIFE, so they share a single closure (state, helpers and
 * `K = window.PPKit`). ES2019, no modules.
 */
// ----- projectiles -----
function projectileHit(p, power) {
  for (var i = hazards.length - 1; i >= 0; i--) {
    var h = hazards[i];
    if (!overlaps(p, h)) continue;
    if (h.kind === 'pipe' || h.kind === 'spike') return true;
    h.hp = (h.hp || 1) - power;
    if (h.hp <= 0) {
      hazards.splice(i, 1);
      burst(h.x, h.y, T().secondary, 14);
      addScore(h.kind === 'enemy' ? 10 : 3, h.x, h.y);
      if (h.kind === 'enemy' && Math.random() < 0.3) targets.push({ kind: 'gem', x: h.x, y: h.y, r: 9 * S, vx: 0, vy: gdir * 90 * S });
    } else burst(h.x, h.y, T().text, 4);
    return true;
  }
  for (var j = targets.length - 1; j >= 0; j--) {
    var t = targets[j];
    if (t.kind === 'gem' || !overlaps(p, t)) continue;
    if (t.kind === 'brick') { damageBrick(t); return true; }
    targets.splice(j, 1);
    burst(t.x + (t.w || 0) / 2, t.y + (t.h || 0) / 2, t.kind === 'target' ? T().primary : T().text, 14);
    addScore(t.kind === 'target' ? 15 : 5, t.x, t.y);
    if (t.kind === 'target') tailLen = Math.min(30, tailLen + 1);
    return true;
  }
  if (P === 'snake' && snake) {
    var c = Math.floor((p.x - snake.ox) / snake.cell), r = Math.floor((p.y - snake.oy) / snake.cell);
    for (var k = 0; k < rocks.length; k++) {
      if (rocks[k].c === c && rocks[k].r === r) { var rc = cellCenter(c, r); rocks.splice(k, 1); burst(rc.x, rc.y, T().text, 10); addScore(3, rc.x, rc.y); return true; }
    }
  }
  return false;
}
function updateBullets(gt) {
  for (var i = bullets.length - 1; i >= 0; i--) {
    var b = bullets[i];
    b.x += b.vx * gt; b.y += b.vy * gt;
    if (b.x < -20 || b.x > W + 20 || b.y < -20 || b.y > H + 20 || projectileHit(b, 1)) bullets.splice(i, 1);
  }
}
function updateStones(gt) {
  var g = groundY();
  for (var i = stones.length - 1; i >= 0; i--) {
    var s = stones[i];
    s.vy += 900 * S * grav() * gdir * gt;
    s.x += s.vx * gt; s.y += s.vy * gt; s.life -= gt;
    if (P === 'slingshot' && s.y > g - s.r) { s.y = g - s.r; s.vy *= -0.4; s.vx *= 0.75; }
    if (projectileHit(s, 2)) { s.vx *= 0.55; s.vy *= 0.55; s.hits++; }
    var slow = P === 'slingshot' && Math.abs(s.vx) < 15 * S && Math.abs(s.vy) < 40 * S && s.y >= g - s.r - 1;
    if (s.life <= 0 || s.hits > 3 || slow || s.x < -60 || s.x > W + 60 || s.y > H + 80 || s.y < -400) stones.splice(i, 1);
  }
}

// ----- world -----
function moveList(list, gt) {
  for (var i = 0; i < list.length; i++) {
    var o = list[i];
    o.x += (o.vx || 0) * gt; o.y += (o.vy || 0) * gt;
    if (o.sway) o.x += Math.sin(clock * 2 + o.sway) * 40 * S * gt;
    if (o.bob) o.y += Math.sin(clock * 3 + o.bob) * 24 * S * gt;
    if (o.life != null) o.life -= gt;
  }
}
function offscreen(o, pad) {
  var w = o.w || 0, h = o.h || 0, r = o.r || 0;
  return o.x + w + r < -pad || o.x - r > W + pad || o.y + h + r < -pad || o.y - r > H + pad;
}
function collide() {
  for (var i = hazards.length - 1; i >= 0; i--) {
    var h = hazards[i];
    if (h.gate && !h.passed && h.x + (h.w || 0) < player.x - player.r) { h.passed = true; addScore(1, player.x, player.y - 30 * S); }
    if (player.inv <= 0 && hitsPlayer(h)) {
      hurt(false);
      if (h.kind !== 'pipe' && h.kind !== 'spike') { burst(h.x, h.y, T().secondary, 12); hazards.splice(i, 1); }
      continue;
    }
    if (M.snake && tailLen > 0) {
      for (var s = 1; s <= tailLen; s++) {
        var seg = history[s * 8];
        if (seg && overlaps({ x: seg.x, y: seg.y, r: player.r * 0.6 }, h)) { tailLen = s - 1; burst(seg.x, seg.y, T().primary, 8); K.sfx.tone(240, 0.1, 'square', 0.08); break; }
      }
    }
    if (offscreen(h, 60)) {
      if (h.dodge && !h.hitPlayer) addScore(1, null, null, true);
      hazards.splice(i, 1);
    }
  }
  for (var j = targets.length - 1; j >= 0; j--) {
    var t = targets[j];
    if ((t.kind === 'gem' || (t.kind === 'target' && P !== 'slingshot')) && hitsPlayer(t)) {
      targets.splice(j, 1);
      burst(t.x, t.y, T().primary, 10);
      addScore(t.kind === 'gem' ? 5 : 10, t.x, t.y);
      if (M.snake) tailLen = Math.min(30, tailLen + 1);
      continue;
    }
    if (t.kind !== 'brick' && t.kind !== 'block' && !(P === 'slingshot' && t.kind === 'target') && offscreen(t, 80)) targets.splice(j, 1);
  }
  for (var k = powers.length - 1; k >= 0; k--) {
    var pw = powers[k];
    if (hitsPlayer(pw)) {
      powers.splice(k, 1);
      if (pw.kind === 'shield') player.shield = 1;
      if (pw.kind === 'double') fx.double = 8;
      if (pw.kind === 'slow') fx.slow = 5;
      K.toast(pw.kind === 'shield' ? 'Shield up!' : pw.kind === 'double' ? '2× score!' : 'Slow-mo!');
      K.sfx.tone(700, 0.2, 'sine', 0.15, 1400);
      K.haptic('medium');
    } else if (pw.life <= 0 || offscreen(pw, 60)) powers.splice(k, 1);
  }
}
function update(dt) {
  var gt = dt * spd();
  clock += gt;
  player.inv = Math.max(0, player.inv - dt);
  fx.double = Math.max(0, fx.double - dt);
  fx.slow = Math.max(0, fx.slow - dt);
  if (comboT > 0) { comboT -= dt; if (comboT <= 0) combo = 0; }
  updatePlayer(dt, gt);
  spawn(gt);
  moveList(hazards, gt); moveList(targets, gt); moveList(powers, gt);
  if (P === 'snake' && snake) {
    snake.t += gt;
    var interval = 0.14 / (0.9 + 0.1 * md().difficulty);
    var guard = 0;
    while (snake.t >= interval && state === 'play' && guard++ < 4) { snake.t -= interval; stepSnake(); }
  }
  if (P === 'slingshot') updateSlingTargets(gt);
  updateBall(gt);
  autoFire(gt);
  updateBullets(gt);
  updateStones(gt);
  if (state === 'play') collide();
  if (state === 'play' && P === 'slingshot') checkSlingLevel();
}
