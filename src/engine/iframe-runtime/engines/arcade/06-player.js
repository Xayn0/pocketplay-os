/**
 * Player actions (flap, flip, fire), movement, scoring, damage and game state.
 *
 * Fragment of the arcade engine. index.ts concatenates the fragments in order
 * inside one guarded IIFE, so they share a single closure (state, helpers and
 * `K = window.PPKit`). ES2019, no modules.
 */
// ----- player -----
function flap() {
  player.vy = -gdir * 430 * S * (0.65 + 0.35 * Math.sqrt(Math.max(0.05, grav())));
  K.sfx.tone(520, 0.09, 'triangle', 0.12, 780);
  K.haptic('light');
  puff(player.x - player.r, player.y, 4);
}
function flip() {
  gdir *= -1;
  K.sfx.tone(gdir > 0 ? 600 : 300, 0.14, 'sine', 0.16, gdir > 0 ? 260 : 900);
  K.haptic('medium');
  puff(player.x, player.y, 8);
}
function fire() {
  var sp = 620 * S, vx = 0, vy = -gdir * sp;
  if (P === 'flappy' || RUNNER) { vx = sp; vy = 0; }
  if (P === 'snake' && snake) { vx = snake.dir.c * sp; vy = snake.dir.r * sp; }
  if (P === 'brick-breaker') {
    bullets.push({ x: player.x - player.w * 0.4, y: player.y, vx: 0, vy: -sp, r: 3 * S });
    bullets.push({ x: player.x + player.w * 0.4, y: player.y, vx: 0, vy: -sp, r: 3 * S });
  } else bullets.push({ x: player.x, y: player.y, vx: vx, vy: vy, r: 3.5 * S });
  K.sfx.tone(880, 0.05, 'square', 0.05, 440);
}
function autoFire(gt) {
  if (!(P === 'shooter' || (M.shooter && P !== 'slingshot'))) return;
  timers.fire = (timers.fire || 0) - gt;
  if (timers.fire > 0) return;
  timers.fire = P === 'brick-breaker' ? 0.6 : 0.3;
  fire();
}
function action() {
  if (state !== 'play') return;
  if (P === 'flappy') return flap();
  if (RUNNER) return flip();
  if ((P === 'dodger' || P === 'shooter') && M.flappy) return flap();
  if (ball && ball.stuck) return launchBall();
  if (P === 'shooter') return fire();
  if (M['gravity-flip']) return flip();
}
function actsOnDown() { return P === 'flappy' || RUNNER || ((P === 'dodger' || P === 'shooter') && M.flappy); }

function updatePlayer(dt, gt) {
  if (P === 'snake' || P === 'slingshot') return;
  var flyer = P === 'flappy' || (M.flappy && (P === 'dodger' || P === 'shooter') && !RUNNER);
  if (FOLLOW) {
    var kx = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0);
    if (kx) { player.x += kx * 420 * S * dt; pointer.x = null; }
    else if (pointer.x != null && !pointer.aim) player.x += (pointer.x - player.x) * Math.min(1, dt * 14);
    var half = P === 'brick-breaker' ? player.w / 2 : player.r;
    player.x = clamp(player.x, half, W - half);
  }
  if (flyer) {
    player.vy = clamp(player.vy + 1500 * S * grav() * gdir * gt, -900 * S, 900 * S);
    player.y += player.vy * gt;
    var top = player.r, bot = H - player.r;
    if (player.y > bot || player.y < top) {
      var onFloorSide = (gdir > 0 && player.y > bot) || (gdir < 0 && player.y < top);
      player.y = clamp(player.y, top, bot);
      if (P === 'flappy' && onFloorSide && !md().forgiving) { hurt(false); player.vy = -gdir * 380 * S; }
      else player.vy = 0;
    }
  } else if (RUNNER) {
    player.x = W * 0.25;
    player.vy += 2600 * S * Math.max(0.2, grav()) * gdir * gt;
    player.y += player.vy * gt;
    var floor = H - 30 * S - player.r, ceil = 30 * S + player.r;
    if (player.y > floor) { player.y = floor; player.vy = 0; }
    if (player.y < ceil) { player.y = ceil; player.vy = 0; }
  } else if (P !== 'flappy') {
    player.y += (baseY() - player.y) * Math.min(1, dt * 10);
  }
  if (M.snake) { history.unshift({ x: player.x, y: player.y }); if (history.length > 600) history.length = 600; }
}

// ----- scoring & damage -----
function addScore(n, x, y, quiet) {
  if (!quiet) { combo = comboT > 0 ? combo + 1 : 1; comboT = 1.8; }
  var mult = Math.min(5, 1 + Math.floor(combo / 4)) * (fx.double > 0 ? 2 : 1) * (1 + tailLen * 0.05);
  var gain = Math.max(1, Math.round(n * mult));
  score += gain;
  if (x != null) floaters.push({ x: x, y: y, text: '+' + gain, life: 0.9 });
  if (!quiet) { K.sfx.tone(600 + Math.min(combo, 12) * 40, 0.07, 'triangle', 0.1); K.haptic('light'); }
  if ((P === 'flappy' || P === 'dodger' || P === 'shooter') && score >= level * 40) levelUp();
}
function levelUp() {
  level++;
  K.toast('Level ' + level + '!');
  [523, 659, 784].forEach(function (f, i) { setTimeout(function () { K.sfx.tone(f, 0.12, 'triangle', 0.12); }, i * 90); });
  if (P === 'snake' && M.obstacles && snake) placeRocks();
}
function hurt(force) {
  if (state !== 'play') return;
  if (!force && player.inv > 0) return;
  if (player.shield > 0) {
    player.shield = 0; player.inv = 1;
    K.sfx.tone(300, 0.15, 'triangle', 0.15);
    burst(player.x, player.y, T().primary, 16);
    return;
  }
  combo = 0; comboT = 0; shake = 10; player.inv = 1.2;
  K.haptic('heavy');
  K.sfx.tone(180, 0.3, 'sawtooth', 0.16, 60);
  burst(player.x, player.y, T().secondary, 22);
  if (md().forgiving) { score = Math.max(0, score - 5); return; }
  lives -= 1;
  if (lives <= 0) gameOver();
}
function gameOver() {
  state = 'over';
  pointer.aim = false;
  K.setBtn('pause', '▶', 'Play');
  if (score > best) {
    best = score;
    K.store.set('best', best);
    K.toast('New best: ' + best + '!');
    K.sfx.chime();
  } else K.sfx.tone(220, 0.5, 'triangle', 0.15, 110);
}
function start() {
  state = 'play';
  K.audio();
  K.setBtn('pause', '⏸', 'Pause');
  if (ball && ball.stuck && P !== 'brick-breaker') launchBall();
}
function togglePause() {
  if (state === 'play') { state = 'paused'; K.setBtn('pause', '▶', 'Resume'); }
  else if (state === 'paused') { state = 'play'; K.setBtn('pause', '⏸', 'Pause'); }
  else { if (state === 'over') reset(); start(); }
}
