/**
 * World constants and mutable game state.
 *
 * Fragment of the flapSling game; see ../index.ts for how fragments are joined.
 */
// Constants & World
var WORLD_H = 540;
var GROUND_Y = 472;
var GRAVITY = 880;
var SLING_X = 135;
var SLING_Y = GROUND_Y - 82;
var MAX_PULL = 96;
var LAUNCH_POWER = 8.4;

var MAT = {
  glass: { hp: 22, mass: 0.7, fill: '#38bdf8', stroke: '#bae6fd', score: 90 },
  wood: { hp: 56, mass: 1.3, fill: '#d97706', stroke: '#fde68a', score: 130 },
  stone: { hp: 118, mass: 2.6, fill: '#64748b', stroke: '#cbd5e1', score: 180 }
};

// Game State
var mode = 'campaign'; // 'campaign' | 'endless'
var stage = 1;
var score = 0;
var combo = 0;
var comboTimer = 0;
var stats = { bestScore: 0, bestStage: 1, endlessBest: 0 };
var birdsLeft = 3;
var maxFlaps = 8;
var flapsLeft = 8;
var phase = 'aim'; // 'aim' | 'dragging' | 'flying' | 'settling' | 'won' | 'lost'
var settleTimer = 0;
var hitStop = 0;
var shakeMag = 0;
var camX = 0;
var stageWidth = 1120;
var endlessNextX = 480;
var endlessGatesCleared = 0;
var worldTime = 0;
var dragPointerId = null;

var bird = {
  x: SLING_X,
  y: SLING_Y,
  vx: 0,
  vy: 0,
  r: 16,
  angle: 0,
  wingPhase: 0,
  trail: [],
  hitCount: 0
};

var blocks = [];
var slimes = [];
var pillars = [];
var rings = [];
var particles = [];
var popups = [];
