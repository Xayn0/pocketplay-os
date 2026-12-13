/**
 * Canvas sizing, simulation state and slingshot drag state.
 *
 * Fragment of the gravityWells game; see ../index.ts for how fragments are joined.
 */
// Canvas & HiDPI ResizeObserver
var canvas = document.getElementById('orbitCanvas');
var wrap = document.getElementById('stageWrap');
var ctx = canvas.getContext('2d');
var viewW = 800;
var viewH = 560;
var centerX = 400;
var centerY = 260;
var stars = [];

function rebuildStars() {
  stars = [];
  var count = Math.min(110, Math.max(45, Math.floor((viewW * viewH) / 7200)));
  for (var i = 0; i < count; i++) {
    stars.push({
      x: Math.random() * viewW,
      y: Math.random() * viewH,
      r: 0.6 + Math.random() * 1.5,
      a: 0.18 + Math.random() * 0.55,
      tw: Math.random() * Math.PI * 2
    });
  }
}

function resize() {
  var rect = wrap.getBoundingClientRect();
  viewW = Math.max(260, Math.floor(rect.width));
  viewH = Math.max(260, Math.floor(rect.height));
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(viewW * dpr);
  canvas.height = Math.floor(viewH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  var layout = document.documentElement.getAttribute('data-button-layout') || 'bottom';
  centerX = layout === 'floating-right' ? viewW * 0.42 : viewW * 0.5;
  centerY = layout === 'top' ? viewH * 0.56 : viewH * 0.45;
  rebuildStars();
}

if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(resize).observe(wrap);
}
window.addEventListener('resize', resize);
resize();

// Simulation State
var PRESET_LABELS = {
  binary: 'Binary Star',
  nebula: 'Ring Nebula',
  chaos: 'Slingshot Chaos',
  zerog: 'Zero-G Paint'
};

var G_CONST = 58000;
var COMET_G = 1400;
var SOFTENING_SQ = 380;
var MAX_COMETS = 80;
var MAX_WELLS = 14;
var TRAIL_CAP = 135;

var activePreset = 'binary';
var toolMode = 'slingshot'; // slingshot | attractor | repulsor
var paused = false;
var timeScale = 1.0;
var activeCustomMode = null;

var wells = [];
var comets = [];
var pulses = [];
var hueCounter = 0;

// Slingshot Drag State
var sling = null; // { id, sx, sy, px, py, color }

function nextCometColor() {
  hueCounter = (hueCounter + 41) % 360;
  return 'hsl(' + hueCounter + ', 94%, 66%)';
}

function addWell(x, y, mass, sign) {
  if (wells.length >= MAX_WELLS) wells.shift();
  wells.push({
    x: x,
    y: y,
    mass: mass || 1.0,
    sign: sign >= 0 ? 1 : -1, // 1 = Attractor (Black Hole), -1 = Repulsor (White Hole)
    phase: Math.random() * Math.PI * 2
  });
}

function addComet(x, y, vx, vy, color, radius) {
  if (comets.length >= MAX_COMETS) comets.shift();
  comets.push({
    x: x,
    y: y,
    vx: vx,
    vy: vy,
    radius: radius || (3.2 + Math.random() * 2.2),
    color: color || nextCometColor(),
    trail: [{ x: x, y: y }],
    prevDist: 9999,
    approaching: false
  });
}

function addPulse(x, y, color, maxR) {
  pulses.push({ x: x, y: y, r: 8, maxR: maxR || 56, alpha: 0.85, color: color });
}

function loadPreset(presetKey) {
  activePreset = PRESET_LABELS[presetKey] ? presetKey : 'binary';
  wells = [];
  comets = [];
  pulses = [];
  var minDim = Math.min(viewW, viewH);
  var scale = Math.max(0.55, Math.min(1.25, minDim / 520));

  if (activePreset === 'binary') {
    var sep = 95 * scale;
    addWell(centerX - sep, centerY, 1.05, 1);
    addWell(centerX + sep, centerY, 1.05, 1);
    // Resonant figure-8 and outer planets
    addComet(centerX, centerY - 125 * scale, 195 * Math.sqrt(scale), 22, BOOT.palette.primary, 4.6);
    addComet(centerX, centerY + 125 * scale, -195 * Math.sqrt(scale), -22, BOOT.palette.secondary, 4.6);
    addComet(centerX - sep, centerY - 62 * scale, 172 * Math.sqrt(scale), 0, '#38bdf8', 3.8);
    addComet(centerX + sep, centerY + 62 * scale, -172 * Math.sqrt(scale), 0, '#f472b6', 3.8);
    addComet(centerX, centerY - 185 * scale, 165 * Math.sqrt(scale), 0, '#34d399', 4.2);
  } else if (activePreset === 'nebula') {
    addWell(centerX, centerY, 1.55, 1);
    var ringCount = 22;
    for (var i = 0; i < ringCount; i++) {
      var ang = (i / ringCount) * Math.PI * 2;
      var dist = (92 + (i % 3) * 34) * scale;
      var speed = Math.sqrt((G_CONST * 1.55) / Math.max(40, dist));
      var cx = centerX + Math.cos(ang) * dist;
      var cy = centerY + Math.sin(ang) * dist;
      var vx = -Math.sin(ang) * speed;
      var vy = Math.cos(ang) * speed;
      var col = 'hsl(' + Math.round((i / ringCount) * 320 + 180) % 360 + ', 92%, 66%)';
      addComet(cx, cy, vx, vy, col, 3.4);
    }
  } else if (activePreset === 'chaos') {
    addWell(centerX - 105 * scale, centerY - 45 * scale, 1.15, 1);
    addWell(centerX + 108 * scale, centerY + 40 * scale, 1.15, 1);
    addWell(centerX, centerY - 5 * scale, 0.85, -1); // Central White Hole Repulsor
    for (var k = 0; k < 12; k++) {
      var theta = (k / 12) * Math.PI * 2;
      var rad = (135 + (k % 2) * 35) * scale;
      var sx = centerX + Math.cos(theta) * rad;
      var sy = centerY + Math.sin(theta) * rad;
      var spd = (145 + (k % 3) * 30) * Math.sqrt(scale);
      addComet(
        sx,
        sy,
        -Math.sin(theta) * spd + (k % 2 === 0 ? 18 : -18),
        Math.cos(theta) * spd,
        nextCometColor(),
        3.8
      );
    }
  } else if (activePreset === 'zerog') {
    // Zero-G Paint: gentle zero-well canvas with luminous ribbon comets
    for (var z = 0; z < 6; z++) {
      var za = (z / 6) * Math.PI * 2;
      addComet(
        centerX + Math.cos(za) * 70 * scale,
        centerY + Math.sin(za) * 70 * scale,
        Math.cos(za + 1.3) * 95,
        Math.sin(za + 1.3) * 95,
        nextCometColor(),
        4.4
      );
    }
  }

  syncUi();
}
