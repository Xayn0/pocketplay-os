/**
 * Canvas sizing for high-DPI screens and DOM element handles.
 *
 * Fragment of the flapSling game; see ../index.ts for how fragments are joined.
 */
// Canvas & Viewport Management
var canvas = document.getElementById('gameCanvas');
var wrap = document.getElementById('stageWrap');
var ctx = canvas.getContext('2d');
var viewW = 800;
var viewH = 500;
var dpr = 1;

function resize() {
  var rect = wrap.getBoundingClientRect();
  viewW = Math.max(280, Math.floor(rect.width));
  viewH = Math.max(240, Math.floor(rect.height));
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(viewW * dpr);
  canvas.height = Math.floor(viewH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(resize).observe(wrap);
}
window.addEventListener('resize', resize);
resize();

// DOM Elements
var elStageLabel = document.getElementById('stageLabel');
var elStageVal = document.getElementById('stageVal');
var elScoreVal = document.getElementById('scoreVal');
var elBestVal = document.getElementById('bestVal');
var elBirdsPill = document.getElementById('birdsPill');
var elBirdsVal = document.getElementById('birdsVal');
var elFlapsVal = document.getElementById('flapsVal');
var elHint = document.getElementById('hintBanner');
var elOverlay = document.getElementById('overlay');
var elOvTitle = document.getElementById('ovTitle');
var elOvSub = document.getElementById('ovSub');
var elOvScore = document.getElementById('ovScore');
var elOvBest = document.getElementById('ovBest');
var btnCampaign = document.getElementById('btnCampaign');
var btnEndless = document.getElementById('btnEndless');
var btnReset = document.getElementById('btnReset');
var btnNext = document.getElementById('btnNext');
var btnMute = document.getElementById('btnMute');
var ovRetry = document.getElementById('ovRetry');
var ovPrimary = document.getElementById('ovPrimary');
