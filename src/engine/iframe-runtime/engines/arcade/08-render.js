/**
 * Particles and all canvas rendering (background, entities, HUD, overlays).
 *
 * Fragment of the arcade engine. index.ts concatenates the fragments in order
 * inside one guarded IIFE, so they share a single closure (state, helpers and
 * `K = window.PPKit`). ES2019, no modules.
 */
// ----- particles -----
function burst(x, y, color, n) {
  for (var i = 0; i < n; i++) {
    var a = Math.random() * Math.PI * 2, v = rand(60, 260) * S;
    particles.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.35, 0.8), max: 0.8, color: color, r: rand(1.5, 3.5) * S });
  }
  if (particles.length > 600) particles.splice(0, particles.length - 600);
}
function puff(x, y, n) { burst(x, y, K.rgba(T().text, 0.6), n); }
function updateParticles(dt) {
  for (var i = particles.length - 1; i >= 0; i--) {
    var p = particles[i];
    p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (var j = floaters.length - 1; j >= 0; j--) {
    floaters[j].y -= 40 * S * dt; floaters[j].life -= dt;
    if (floaters[j].life <= 0) floaters.splice(j, 1);
  }
}

// ----- rendering -----
function roundRect(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function circle(x, y, r, color) { ctx.beginPath(); ctx.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill(); }
function drawBackground(t, dt) {
  ctx.fillStyle = t.bg;
  ctx.fillRect(0, 0, W, H);
  var g = ctx.createRadialGradient(W * 0.5, H * 0.25, 10, W * 0.5, H * 0.25, Math.max(W, H) * 0.9);
  g.addColorStop(0, K.rgba(t.primary, 0.14));
  g.addColorStop(1, K.rgba(t.bg, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  var horizontal = P === 'flappy' || RUNNER;
  var move = state === 'play' ? dt * spd() : dt * 0.2;
  for (var i = 0; i < stars.length; i++) {
    var s = stars[i];
    if (horizontal) { s.x -= move * 0.08 * s.z; if (s.x < 0) s.x += 1; }
    else { s.y += move * 0.06 * s.z * gdir; if (s.y > 1) s.y -= 1; if (s.y < 0) s.y += 1; }
    ctx.globalAlpha = 0.25 + s.z * 0.5;
    circle(s.x * W, s.y * H, s.z * 1.6 * S, t.text);
  }
  ctx.globalAlpha = 1;
}
function drawHazard(h, t) {
  if (h.kind === 'pipe') {
    ctx.fillStyle = t.secondary;
    roundRect(h.x, h.y, h.w, h.h, 8 * S); ctx.fill();
    ctx.fillStyle = K.rgba(t.text, 0.18);
    ctx.fillRect(h.x + h.w * 0.15, h.y, h.w * 0.12, h.h);
    ctx.fillStyle = t.secondary;
    var lipY = h.y > 0 ? h.y : h.y + h.h - 14 * S;
    roundRect(h.x - 5 * S, lipY, h.w + 10 * S, 14 * S, 5 * S); ctx.fill();
  } else if (h.kind === 'spike') {
    ctx.fillStyle = t.secondary;
    var n = Math.max(1, Math.round(h.w / (14 * S))), sw = h.w / n;
    ctx.beginPath();
    for (var i = 0; i < n; i++) {
      if (h.floor) { ctx.moveTo(h.x + i * sw, h.y + h.h); ctx.lineTo(h.x + i * sw + sw / 2, h.y); ctx.lineTo(h.x + (i + 1) * sw, h.y + h.h); }
      else { ctx.moveTo(h.x + i * sw, h.y); ctx.lineTo(h.x + i * sw + sw / 2, h.y + h.h); ctx.lineTo(h.x + (i + 1) * sw, h.y); }
    }
    ctx.fill();
  } else if (h.kind === 'enemy') {
    ctx.save(); ctx.translate(h.x, h.y);
    ctx.fillStyle = t.secondary;
    roundRect(-h.r, -h.r * 0.8, h.r * 2, h.r * 1.6, h.r * 0.5); ctx.fill();
    circle(-h.r * 0.4, -h.r * 0.1, h.r * 0.25, t.bg); circle(h.r * 0.4, -h.r * 0.1, h.r * 0.25, t.bg);
    ctx.fillStyle = t.secondary;
    ctx.fillRect(-h.r, h.r * 0.6, h.r * 0.4, h.r * 0.4); ctx.fillRect(h.r * 0.6, h.r * 0.6, h.r * 0.4, h.r * 0.4);
    ctx.restore();
  } else if (h.kind === 'rock') {
    ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(clock * (h.spin || 0));
    ctx.fillStyle = K.rgba(t.text, 0.45);
    ctx.beginPath();
    for (var k = 0; k < 7; k++) { var a = k / 7 * Math.PI * 2, rr = h.r * (0.8 + ((k * 37) % 5) / 20); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill();
    ctx.restore();
  } else if (h.kind === 'bomb') {
    circle(h.x, h.y, h.r, t.secondary);
    circle(h.x, h.y, h.r * 0.45, t.text);
  } else {
    ctx.fillStyle = K.rgba(t.secondary, 0.25);
    ctx.beginPath(); ctx.moveTo(h.x - h.r * 0.7, h.y); ctx.lineTo(h.x - h.vx * 0.12, h.y - h.vy * 0.12); ctx.lineTo(h.x + h.r * 0.7, h.y); ctx.fill();
    circle(h.x, h.y, h.r, t.secondary);
    circle(h.x - h.r * 0.3, h.y - h.r * 0.25, h.r * 0.35, K.rgba(t.text, 0.25));
  }
}
function drawTarget(o, t) {
  if (o.kind === 'brick') {
    ctx.fillStyle = K.rgba(o.row % 2 ? t.secondary : t.primary, o.hp > 1 ? 1 : 0.75);
    roundRect(o.x, o.y, o.w, o.h, 4 * S); ctx.fill();
    ctx.fillStyle = K.rgba(t.text, 0.18); ctx.fillRect(o.x + 3, o.y + 2, o.w - 6, 2 * S);
  } else if (o.kind === 'block') {
    ctx.fillStyle = t.surface; roundRect(o.x, o.y, o.w, o.h, 3 * S); ctx.fill();
    ctx.strokeStyle = K.rgba(t.text, 0.35); ctx.lineWidth = 2 * S; ctx.stroke();
  } else if (o.kind === 'gem') {
    ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(Math.PI / 4 + clock);
    ctx.shadowColor = t.primary; ctx.shadowBlur = 12 * S;
    ctx.fillStyle = t.primary; ctx.fillRect(-o.r * 0.7, -o.r * 0.7, o.r * 1.4, o.r * 1.4);
    ctx.restore();
  } else {
    circle(o.x, o.y, o.r, t.text);
    circle(o.x, o.y, o.r * 0.7, t.secondary);
    circle(o.x, o.y, o.r * 0.38, t.text);
    circle(o.x, o.y, o.r * 0.16, t.secondary);
  }
}
function drawPlayer(t) {
  var blink = player.inv > 0 && Math.floor(player.inv * 12) % 2 === 0;
  ctx.globalAlpha = blink ? 0.35 : 1;
  if (M.snake && P !== 'snake') {
    for (var s = tailLen; s >= 1; s--) {
      var seg = history[s * 8];
      if (seg) circle(seg.x, seg.y, player.r * (0.75 - s * 0.01), K.rgba(t.primary, 0.85 - s * 0.02));
    }
  }
  if (P === 'snake' && snake) {
    for (var i = snake.body.length - 1; i >= 0; i--) {
      var c = cellCenter(snake.body[i].c, snake.body[i].r), k = 1 - i / (snake.body.length + 4);
      ctx.fillStyle = i === 0 ? t.primary : K.rgba(t.primary, 0.45 + k * 0.5);
      roundRect(c.x - snake.cell * 0.44, c.y - snake.cell * 0.44, snake.cell * 0.88, snake.cell * 0.88, snake.cell * 0.3);
      ctx.fill();
    }
    var hd = cellCenter(snake.body[0].c, snake.body[0].r);
    circle(hd.x + snake.dir.c * snake.cell * 0.15 - snake.dir.r * snake.cell * 0.18, hd.y + snake.dir.r * snake.cell * 0.15 + snake.dir.c * snake.cell * 0.18, snake.cell * 0.09, t.bg);
    circle(hd.x + snake.dir.c * snake.cell * 0.15 + snake.dir.r * snake.cell * 0.18, hd.y + snake.dir.r * snake.cell * 0.15 - snake.dir.c * snake.cell * 0.18, snake.cell * 0.09, t.bg);
  } else if (P === 'brick-breaker') {
    ctx.shadowColor = t.primary; ctx.shadowBlur = 16 * S;
    ctx.fillStyle = t.primary;
    roundRect(player.x - player.w / 2, player.y - player.h / 2, player.w, player.h, player.h / 2); ctx.fill();
    ctx.shadowBlur = 0;
  } else if (P === 'slingshot') {
    ctx.strokeStyle = K.rgba(t.text, 0.7); ctx.lineWidth = 6 * S; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sling.x, groundY()); ctx.lineTo(sling.x, sling.y + 18 * S);
    ctx.moveTo(sling.x, sling.y + 18 * S); ctx.lineTo(sling.x - 14 * S, sling.y - 6 * S);
    ctx.moveTo(sling.x, sling.y + 18 * S); ctx.lineTo(sling.x + 14 * S, sling.y - 6 * S); ctx.stroke();
    if (!pointer.aim && shots > 0) circle(sling.x, sling.y, 8 * S, t.primary);
  } else if (P === 'shooter') {
    ctx.save(); ctx.translate(player.x, player.y); if (gdir < 0) ctx.rotate(Math.PI);
    ctx.shadowColor = t.primary; ctx.shadowBlur = 14 * S;
    ctx.fillStyle = t.primary;
    ctx.beginPath(); ctx.moveTo(0, -player.r * 1.3); ctx.lineTo(player.r, player.r); ctx.lineTo(0, player.r * 0.5); ctx.lineTo(-player.r, player.r); ctx.closePath(); ctx.fill();
    ctx.restore();
  } else if (P === 'flappy' || (M.flappy && !RUNNER)) {
    ctx.save(); ctx.translate(player.x, player.y); ctx.rotate(clamp(player.vy / (900 * S), -0.6, 0.9) * gdir);
    circle(0, 0, player.r, t.primary);
    ctx.fillStyle = K.rgba(t.text, 0.85);
    ctx.beginPath(); ctx.ellipse(-player.r * 0.3, Math.sin(clock * 22) * player.r * 0.25, player.r * 0.55, player.r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    circle(player.r * 0.38, -player.r * 0.3, player.r * 0.26, t.bg);
    circle(player.r * 0.45, -player.r * 0.32, player.r * 0.1, t.text);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath(); ctx.moveTo(player.r * 0.8, -player.r * 0.05); ctx.lineTo(player.r * 1.45, player.r * 0.15); ctx.lineTo(player.r * 0.8, player.r * 0.35); ctx.fill();
    ctx.restore();
  } else {
    ctx.save(); ctx.translate(player.x, player.y);
    if (RUNNER) ctx.rotate(clock * 4 * gdir);
    ctx.shadowColor = t.primary; ctx.shadowBlur = 16 * S;
    ctx.fillStyle = t.primary;
    roundRect(-player.r, -player.r, player.r * 2, player.r * 2, player.r * (RUNNER ? 0.25 : 0.7)); ctx.fill();
    ctx.restore();
  }
  if (player.shield > 0) {
    ctx.strokeStyle = K.rgba(t.primary, 0.7); ctx.lineWidth = 3 * S;
    ctx.beginPath(); ctx.arc(player.x, player.y, (P === 'brick-breaker' ? player.w / 2 : player.r) + 8 * S, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
function drawAim(t) {
  if (!pointer.aim || pointer.x == null) return;
  var ox = P === 'slingshot' ? sling.x : player.x, oy = P === 'slingshot' ? sling.y : player.y;
  var dx = pointer.sx - pointer.x, dy = pointer.sy - pointer.y, len = Math.hypot(dx, dy), max = 120 * S;
  if (len > max) { dx *= max / len; dy *= max / len; }
  var sx = ox - dx, sy = oy - dy;
  ctx.strokeStyle = K.rgba(t.text, 0.6); ctx.lineWidth = 3 * S;
  ctx.beginPath(); ctx.moveTo(ox - 12 * S, oy - 4 * S); ctx.lineTo(sx, sy); ctx.lineTo(ox + 12 * S, oy - 4 * S); ctx.stroke();
  circle(sx, sy, 8 * S, t.primary);
  var vx = dx * 7.5, vy = dy * 7.5, g = 900 * S * grav() * gdir;
  for (var i = 1; i <= 12; i++) {
    var tt = i * 0.07;
    circle(ox + vx * tt, oy + vy * tt + 0.5 * g * tt * tt, 2.4 * S, K.rgba(t.text, 0.5 - i * 0.03));
  }
}
function drawHud(t) {
  ctx.fillStyle = t.text;
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.font = '800 ' + Math.round(28 * S) + 'px system-ui, sans-serif';
  ctx.fillText(String(score), 14, 10);
  ctx.font = '700 ' + Math.round(12 * S) + 'px system-ui, sans-serif';
  ctx.fillStyle = K.rgba(t.text, 0.65);
  var sub = 'BEST ' + best + '  ·  LV ' + level;
  if (P === 'slingshot') sub += '  ·  🪨 ' + shots;
  ctx.fillText(sub, 15, 14 + 30 * S);
  if (combo >= 4) {
    ctx.fillStyle = t.secondary;
    ctx.font = '800 ' + Math.round(16 * S) + 'px system-ui, sans-serif';
    ctx.fillText('COMBO ×' + Math.min(5, 1 + Math.floor(combo / 4)), 15, 30 + 42 * S);
  }
  ctx.textAlign = 'right';
  ctx.font = '700 ' + Math.round(16 * S) + 'px system-ui, sans-serif';
  ctx.fillStyle = t.text;
  var right = md().forgiving ? '∞' : new Array(Math.max(0, lives) + 1).join('♥');
  if (fx.double > 0) right = '2× ' + right;
  if (fx.slow > 0) right = '🐢 ' + right;
  if (player.shield > 0) right = '🛡 ' + right;
  ctx.fillText(right, W - 14, 14);
}
function drawOverlay(t) {
  if (state === 'play') return;
  ctx.fillStyle = K.rgba(t.bg, 0.6);
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = t.text;
  var big = Math.round(clamp(30 * S, 22, 44));
  ctx.font = '800 ' + big + 'px system-ui, sans-serif';
  var title = state === 'over' ? 'Game Over' : state === 'paused' ? 'Paused' : (C.icon ? C.icon + ' ' : '') + (C.title || 'Ready');
  ctx.fillText(title, W / 2, H * 0.4);
  ctx.font = '600 ' + Math.round(big * 0.45) + 'px system-ui, sans-serif';
  ctx.fillStyle = K.rgba(t.text, 0.75);
  if (state === 'over') ctx.fillText('Score ' + score + '  ·  Best ' + best, W / 2, H * 0.4 + big);
  else if (G.hint) ctx.fillText(G.hint, W / 2, H * 0.4 + big, W - 24);
  ctx.fillStyle = t.primary;
  ctx.font = '800 ' + Math.round(big * 0.55) + 'px system-ui, sans-serif';
  ctx.fillText(state === 'over' ? 'Tap to play again' : state === 'paused' ? 'Tap to resume' : 'Tap to start', W / 2, H * 0.4 + big * 2.1);
}
function draw(dt) {
  if (!ctx) return;
  var t = T();
  ctx.save();
  drawBackground(t, dt);
  if (shake > 0) { ctx.translate(rand(-shake, shake), rand(-shake, shake)); shake *= 0.86; if (shake < 0.4) shake = 0; }
  if (RUNNER || P === 'slingshot') {
    ctx.fillStyle = K.rgba(t.text, 0.12);
    ctx.fillRect(0, P === 'slingshot' ? groundY() : H - 30 * S, W, H);
    if (RUNNER) ctx.fillRect(0, 0, W, 30 * S);
  }
  if (P === 'snake' && snake) {
    ctx.strokeStyle = K.rgba(t.text, 0.05); ctx.lineWidth = 1;
    for (var gx = 0; gx <= snake.cols; gx++) { ctx.beginPath(); ctx.moveTo(snake.ox + gx * snake.cell, snake.oy); ctx.lineTo(snake.ox + gx * snake.cell, snake.oy + snake.rows * snake.cell); ctx.stroke(); }
    for (var gy = 0; gy <= snake.rows; gy++) { ctx.beginPath(); ctx.moveTo(snake.ox, snake.oy + gy * snake.cell); ctx.lineTo(snake.ox + snake.cols * snake.cell, snake.oy + gy * snake.cell); ctx.stroke(); }
    rocks.forEach(function (r) { var c = cellCenter(r.c, r.r); ctx.fillStyle = K.rgba(t.text, 0.4); roundRect(c.x - snake.cell * 0.45, c.y - snake.cell * 0.45, snake.cell * 0.9, snake.cell * 0.9, 4); ctx.fill(); });
    if (snake.food) { var f = cellCenter(snake.food.c, snake.food.r); ctx.shadowColor = t.secondary; ctx.shadowBlur = 12; circle(f.x, f.y, snake.cell * (0.32 + Math.sin(clock * 6) * 0.04), t.secondary); ctx.shadowBlur = 0; }
  }
  targets.forEach(function (o) { drawTarget(o, t); });
  hazards.forEach(function (h) { drawHazard(h, t); });
  powers.forEach(function (p) {
    circle(p.x, p.y, p.r, K.rgba(t.primary, 0.25 + Math.sin(clock * 8) * 0.1));
    ctx.fillStyle = t.text; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '700 ' + Math.round(p.r * 1.2) + 'px system-ui, sans-serif';
    ctx.fillText(p.kind === 'shield' ? '🛡' : p.kind === 'double' ? '2×' : '⏱', p.x, p.y + 1);
  });
  bullets.forEach(function (b) { circle(b.x, b.y, b.r, t.primary); });
  stones.forEach(function (s) { circle(s.x, s.y, s.r, K.rgba(t.text, 0.85)); circle(s.x - s.r * 0.3, s.y - s.r * 0.3, s.r * 0.35, K.rgba(t.bg, 0.4)); });
  if (ball) { ctx.shadowColor = t.text; ctx.shadowBlur = 10; circle(ball.x, ball.y, ball.r, t.text); ctx.shadowBlur = 0; }
  drawPlayer(t);
  drawAim(t);
  particles.forEach(function (p) { ctx.globalAlpha = Math.max(0, p.life / p.max); circle(p.x, p.y, p.r, p.color); });
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '800 ' + Math.round(16 * S) + 'px system-ui, sans-serif';
  floaters.forEach(function (f) { ctx.globalAlpha = Math.max(0, f.life / 0.9); ctx.fillStyle = t.text; ctx.fillText(f.text, f.x, f.y); });
  ctx.globalAlpha = 1;
  ctx.restore();
  drawHud(t);
  drawOverlay(t);
}
