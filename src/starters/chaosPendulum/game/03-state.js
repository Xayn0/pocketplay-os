/**
 * Canvas sizing, simulation parameters, drag state and ghost colors.
 *
 * Fragment of the chaosPendulum game; see ../index.ts for how fragments are joined.
 */
// Canvas & ResizeObserver
var canvas = document.getElementById('labCanvas');
var wrap = document.getElementById('stageWrap');
var ctx = canvas.getContext('2d');
var viewW = 800;
var viewH = 560;
var pivotX = 400;
var pivotY = 200;
var armPx = 110;

function resize() {
  var rect = wrap.getBoundingClientRect();
  viewW = Math.max(260, Math.floor(rect.width));
  viewH = Math.max(260, Math.floor(rect.height));
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(viewW * dpr);
  canvas.height = Math.floor(viewH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  var layout = document.documentElement.getAttribute('data-button-layout') || 'bottom';
  pivotX = layout === 'floating-right' ? viewW * 0.42 : viewW * 0.5;
  pivotY = layout === 'top' ? viewH * 0.52 : viewH * 0.36;
  armPx = Math.max(54, Math.min(Math.min(viewW, viewH) * 0.21, 138));
}

if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(resize).observe(wrap);
}
window.addEventListener('resize', resize);
resize();

// Simulation Parameters
var L1 = 1.0;
var L2 = 1.0;
var M1 = 1.0;
var M2 = 1.0;
var gravityKey = 'earth';
var gVal = GRAVITIES.earth.g;
var damping = 0.005;
var trailMax = 190;
var ghostCount = 5;
var paused = false;
var pendulums = [];

// Dragging state
var dragBob = 0; // 0 none, 1 bob1, 2 bob2
var dragPointerId = null;
var lastDragAngle = 0;
var lastDragTime = 0;
var throwOmega = 0;

// Color Palette for 1..10 Ghost Pendulums
function ghostColor(index, total) {
  if (index === 0) return BOOT.palette.primary;
  var hue = (195 + (index / Math.max(1, total)) * 280) % 360;
  return 'hsl(' + Math.round(hue) + ', 92%, 64%)';
}

function spawnSwarm(a1, a2, w1, w2) {
  pendulums = [];
  for (var i = 0; i < ghostCount; i++) {
    pendulums.push({
      a1: a1,
      a2: a2 + i * 0.001, // Exact 0.001 rad butterfly-effect separation
      w1: w1 || 0,
      w2: w2 || 0,
      prevSpeed: 0,
      rising: false,
      trail: [],
      color: ghostColor(i, ghostCount)
    });
  }
}
