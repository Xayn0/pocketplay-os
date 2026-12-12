/**
 * Arcade state, geometry helpers, layout and reset.
 *
 * Fragment of the arcade engine. index.ts concatenates the fragments in order
 * inside one guarded IIFE, so they share a single closure (state, helpers and
 * `K = window.PPKit`). ES2019, no modules.
 */
var C = K.cfg;
var G = C.game || { primary: 'dodger', mechanics: ['dodger'], powerups: false, hint: '' };
var P = G.primary;
var M = {};
G.mechanics.forEach(function (m) { M[m] = true; });
var RUNNER = P === 'dodger' && M['gravity-flip'];
var FOLLOW = (P === 'dodger' && !RUNNER) || P === 'shooter' || P === 'brick-breaker';
var clamp = K.clamp;

var W = 1, H = 1, S = 1;
var state = 'ready', score = 0, best = 0, combo = 0, comboT = 0, lives = 3, level = 1, clock = 0, shake = 0, gdir = 1, shots = 0, tailLen = 0;
var timers = {};
var player = { x: 0, y: 0, vy: 0, r: 14, w: 90, h: 14, inv: 0, shield: 0 };
var hazards = [], targets = [], bullets = [], stones = [], particles = [], powers = [], floaters = [], stars = [], history = [], rocks = [];
var ball = null, snake = null, sling = null;
var fx = { double: 0, slow: 0 };
var pointer = { down: false, x: null, y: null, sx: 0, sy: 0, aim: false, consumed: false };
var keys = {};

var canvas = document.getElementById('pp-canvas');
var view = K.fit(canvas, function (s) { W = s.w; H = s.h; layout(); });
var ctx = view.ctx;

K.store.get('best').then(function (v) { best = Number(v) || 0; });

function T() { return K.theme(); }
function md() { return K.mode(); }
function spd() { return C.speed * md().speed * (fx.slow > 0 ? 0.5 : 1); }
function grav() { return C.gravity * md().gravity; }
function diff() { return md().difficulty * (1 + (level - 1) * 0.08); }
function rand(a, b) { return a + Math.random() * (b - a); }
function d2(ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
function circleHit(a, b) { var r = (a.r || 0) + (b.r || 0); return d2(a.x, a.y, b.x, b.y) < r * r; }
function circleRect(c, r) { var nx = clamp(c.x, r.x, r.x + r.w), ny = clamp(c.y, r.y, r.y + r.h); return d2(c.x, c.y, nx, ny) < c.r * c.r; }
function rectRect(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
function overlaps(c, o) { return o.w != null ? circleRect(c, o) : circleHit(c, o); }
function playerBody() {
  if (P === 'brick-breaker') return { x: player.x - player.w / 2, y: player.y - player.h / 2, w: player.w, h: player.h };
  return { x: player.x, y: player.y, r: player.r * 0.85 };
}
function hitsPlayer(o) {
  var pb = playerBody();
  if (pb.w != null) return o.w != null ? rectRect(o, pb) : circleRect(o, pb);
  return o.w != null ? circleRect(pb, o) : circleHit(pb, o);
}
function baseY() { return gdir > 0 ? H - 70 * S : 70 * S; }
function groundY() { return H - 28 * S; }

function layout() {
  S = clamp(Math.min(W, H * 0.75) / 420, 0.55, 1.8);
  if (P !== 'snake') player.r = 14 * S;
  if (P === 'flappy') { player.x = W * 0.28; if (state !== 'play') player.y = H * 0.45; }
  else if (P === 'slingshot') { sling = { x: W * 0.18, y: H * 0.68 }; player.x = sling.x; player.y = sling.y; }
  else if (P === 'brick-breaker') {
    player.w = clamp(W * 0.24, 60, 170) * (md().forgiving ? 1.3 : 1);
    player.h = 14 * S; player.y = H - 40 * S;
    if (!player.x) player.x = W / 2;
  } else if (RUNNER) {
    player.x = W * 0.25;
    if (state !== 'play') player.y = H - 30 * S - player.r;
  } else if (P !== 'snake') {
    if (!player.x || state !== 'play') player.x = W / 2;
    player.y = baseY();
  }
  if (snake && state !== 'play') initSnake();
  if (!stars.length) for (var i = 0; i < 70; i++) stars.push({ x: Math.random(), y: Math.random(), z: rand(0.2, 1) });
}

function reset() {
  score = 0; combo = 0; comboT = 0; level = 1; lives = 3; clock = 0; gdir = 1; tailLen = 0;
  hazards = []; targets = []; bullets = []; stones = []; particles = []; powers = []; floaters = []; history = []; rocks = [];
  fx.double = 0; fx.slow = 0; player.inv = 0; player.shield = 0; player.vy = 0; player.x = 0;
  timers = { hazard: 1.2, target: 2.5, power: 7, enemy: 2.5, fire: 0, rock: 3, drop: 2 };
  ball = null; snake = null;
  state = 'ready';
  layout();
  if (P === 'snake') { initSnake(); if (M.obstacles) placeRocks(); }
  if (P === 'brick-breaker' || M['brick-breaker']) { initBricks(); resetBall(); }
  if (P === 'slingshot') initSlingLevel();
}
