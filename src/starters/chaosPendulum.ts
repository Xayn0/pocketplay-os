import {
  PRESET_PALETTES,
  type ButtonLayout,
  type ThemePalette,
  type ToyApp,
} from '../types/os';
import type { StarterBuildOptions } from './index';

const DEFAULT_PALETTE: ThemePalette = PRESET_PALETTES[0]; // Midnight Neon

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}

function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function buildChaosPendulumHtml(options: StarterBuildOptions = {}): string {
  const palette: ThemePalette = options.palette ?? DEFAULT_PALETTE;
  const buttonLayout: ButtonLayout = options.buttonLayout ?? 'bottom';
  const creatorName = (options.creatorName ?? '').trim();
  const customModes = options.customModes ?? [];
  const title = (options.title ?? 'Chaos Pendulum Lab').trim() || 'Chaos Pendulum Lab';

  const safeTitle = escapeHtml(title);
  const safeCreator = escapeHtml(creatorName);
  const configJson = safeJson({
    title,
    palette,
    buttonLayout,
    creatorName,
    customModes,
  });

  return `<!DOCTYPE html>
<html lang="en" data-theme-mode="${escapeHtml(palette.mode)}" data-button-layout="${escapeHtml(buttonLayout)}">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
<title>${safeTitle}</title>
<style>
  :root {
    --primary: ${escapeHtml(palette.primary)};
    --secondary: ${escapeHtml(palette.secondary)};
    --bg: ${escapeHtml(palette.bg)};
    --surface: ${escapeHtml(palette.surface)};
    --text: ${escapeHtml(palette.text)};
    --border: rgba(255, 255, 255, 0.14);
    --shadow: rgba(0, 0, 0, 0.44);
  }
  [data-theme-mode="light"] {
    --border: rgba(15, 23, 42, 0.14);
    --shadow: rgba(15, 23, 42, 0.16);
  }
  * {
    box-sizing: border-box;
    -webkit-tap-highlight-color: transparent;
  }
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--bg);
    color: var(--text);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
  }
  .app {
    position: relative;
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .stage-wrap {
    position: relative;
    flex: 1;
    width: 100%;
    height: 100%;
    min-height: 0;
    overflow: hidden;
  }
  canvas {
    display: block;
    width: 100%;
    height: 100%;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
  }
  .hud-top {
    position: absolute;
    top: calc(10px + env(safe-area-inset-top, 0px));
    left: 10px;
    right: 10px;
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
    pointer-events: none;
    z-index: 12;
  }
  [data-button-layout="top"] .hud-top {
    top: auto;
    bottom: calc(12px + env(safe-area-inset-bottom, 0px));
  }
  .hud-group {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  .pill {
    background: color-mix(in srgb, var(--surface) 82%, transparent);
    border: 1px solid var(--border);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    border-radius: 999px;
    padding: 5px 10px;
    font-size: 11px;
    font-weight: 700;
    box-shadow: 0 4px 14px var(--shadow);
    display: inline-flex;
    align-items: center;
    gap: 5px;
    white-space: nowrap;
  }
  .pill .label {
    opacity: 0.65;
    font-size: 10px;
    text-transform: uppercase;
  }
  .pill .val {
    color: var(--primary);
    font-variant-numeric: tabular-nums;
  }
  .creator-badge {
    font-size: 10px;
    opacity: 0.82;
    padding: 4px 9px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: color-mix(in srgb, var(--surface) 76%, transparent);
  }
  .controls-panel {
    position: absolute;
    z-index: 20;
    background: color-mix(in srgb, var(--surface) 88%, transparent);
    border: 1px solid var(--border);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    box-shadow: 0 10px 28px var(--shadow);
    border-radius: 18px;
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    max-width: min(520px, calc(100% - 20px));
  }
  [data-button-layout="bottom"] .controls-panel {
    left: 50%;
    bottom: calc(10px + env(safe-area-inset-bottom, 0px));
    transform: translateX(-50%);
    width: min(500px, calc(100% - 20px));
  }
  [data-button-layout="top"] .controls-panel {
    left: 50%;
    top: calc(10px + env(safe-area-inset-top, 0px));
    transform: translateX(-50%);
    width: min(500px, calc(100% - 20px));
  }
  [data-button-layout="floating-right"] .controls-panel {
    right: 10px;
    top: 50%;
    transform: translateY(-50%);
    width: 210px;
  }
  [data-button-layout="minimal"] .controls-panel {
    right: 10px;
    bottom: calc(10px + env(safe-area-inset-bottom, 0px));
    width: 260px;
    padding: 8px 10px;
    opacity: 0.9;
  }
  .row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    justify-content: space-between;
  }
  .btn-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 5px;
  }
  .btn {
    appearance: none;
    border: 1px solid var(--border);
    background: color-mix(in srgb, var(--bg) 55%, var(--surface));
    color: var(--text);
    font-family: inherit;
    font-size: 11px;
    font-weight: 700;
    padding: 6px 9px;
    border-radius: 10px;
    cursor: pointer;
    white-space: nowrap;
    transition: transform 0.1s ease, background 0.15s ease;
  }
  .btn:active {
    transform: scale(0.94);
  }
  .btn.active {
    background: var(--primary);
    color: #090d1a;
    border-color: transparent;
  }
  .btn.secondary.active {
    background: var(--secondary);
    color: #090d1a;
    border-color: transparent;
  }
  .sliders {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  [data-button-layout="floating-right"] .sliders,
  [data-button-layout="minimal"] .sliders {
    grid-template-columns: 1fr;
    gap: 6px;
  }
  .slider-box {
    display: flex;
    flex-direction: column;
    gap: 3px;
    font-size: 10px;
  }
  .slider-head {
    display: flex;
    justify-content: space-between;
    font-weight: 700;
    opacity: 0.85;
  }
  .slider-head span:last-child {
    color: var(--primary);
    font-variant-numeric: tabular-nums;
  }
  input[type="range"] {
    width: 100%;
    accent-color: var(--primary);
    margin: 0;
    height: 16px;
  }
  .drag-tip {
    font-size: 10px;
    opacity: 0.68;
    text-align: center;
  }
</style>
</head>
<body>
<div class="app">
  <div class="stage-wrap" id="stageWrap">
    <canvas id="labCanvas"></canvas>

    <div class="hud-top">
      <div class="hud-group">
        <div class="pill"><span class="label">RK4</span><span class="val" id="gravityReadout">Earth 9.81</span></div>
        <div class="pill"><span class="label">SPREAD</span><span class="val" id="spreadReadout">0.0°</span></div>
      </div>
      <div class="hud-group">
        <div class="pill"><span class="label">GHOSTS</span><span class="val" id="ghostsReadout">5</span></div>
        ${creatorName ? `<div class="creator-badge" id="creatorBadge">by ${safeCreator}</div>` : '<div class="creator-badge" id="creatorBadge" style="display:none"></div>'}
      </div>
    </div>

    <div class="controls-panel" id="controlsBar" data-button-layout="${escapeHtml(buttonLayout)}">
      <div class="row">
        <div class="btn-row" id="gravityRow">
          <button class="btn" data-g="moon" type="button">Moon</button>
          <button class="btn active" data-g="earth" type="button">Earth</button>
          <button class="btn" data-g="mars" type="button">Mars</button>
          <button class="btn" data-g="jupiter" type="button">Jupiter</button>
        </div>
        <div class="btn-row">
          <button class="btn active" id="btnPlay" type="button">Pause</button>
          <button class="btn" id="btnReset" type="button">Sync</button>
          <button class="btn" id="btnClear" type="button">Clear</button>
          <button class="btn secondary active" id="btnChime" type="button">Chimes</button>
        </div>
      </div>

      <div class="sliders">
        <label class="slider-box">
          <span class="slider-head"><span>Ghosts (0.001 rad)</span><span id="valGhosts">5</span></span>
          <input id="slGhosts" type="range" min="1" max="10" step="1" value="5" />
        </label>
        <label class="slider-box">
          <span class="slider-head"><span>Damping</span><span id="valDamp">0.005</span></span>
          <input id="slDamp" type="range" min="0" max="0.06" step="0.002" value="0.005" />
        </label>
        <label class="slider-box">
          <span class="slider-head"><span>Trail Length</span><span id="valTrail">190</span></span>
          <input id="slTrail" type="range" min="40" max="360" step="10" value="190" />
        </label>
      </div>
      <div class="drag-tip">Touch &amp; drag either bob directly to throw the whole swarm!</div>
    </div>
  </div>
</div>

<script>
(function () {
  'use strict';

  var BOOT = ${configJson};
  var PP = window.PocketPlay || null;
  var memStore = Object.create(null);

  function reportErr(err) {
    try {
      if (PP && typeof PP.reportError === 'function') PP.reportError(err);
    } catch (_) {}
  }

  function haptic(style) {
    try {
      if (PP && PP.haptics && typeof PP.haptics.impact === 'function') {
        PP.haptics.impact(style || 'light');
      }
    } catch (_) {}
  }

  function applyRuntimeOverrides() {
    try {
      if (PP && PP.theme && typeof PP.theme.get === 'function') {
        var t = PP.theme.get();
        if (t && t.primary) {
          BOOT.palette = t;
          var r = document.documentElement;
          r.style.setProperty('--primary', t.primary);
          r.style.setProperty('--secondary', t.secondary);
          r.style.setProperty('--bg', t.bg);
          r.style.setProperty('--surface', t.surface);
          r.style.setProperty('--text', t.text);
          r.setAttribute('data-theme-mode', t.mode || 'dark');
        }
      }
      if (PP && PP.layout && typeof PP.layout.get === 'function') {
        var lay = PP.layout.get();
        if (lay && lay.buttonLayout) {
          BOOT.buttonLayout = lay.buttonLayout;
          document.documentElement.setAttribute('data-button-layout', lay.buttonLayout);
          var bar = document.getElementById('controlsBar');
          if (bar) bar.setAttribute('data-button-layout', lay.buttonLayout);
        }
        if (lay && lay.creatorName) {
          var badge = document.getElementById('creatorBadge');
          if (badge) {
            badge.textContent = 'by ' + lay.creatorName;
            badge.style.display = 'inline-flex';
          }
        }
      }
    } catch (e) {
      reportErr(e);
    }
  }

  async function loadPrefs() {
    try {
      if (PP && PP.storage && typeof PP.storage.get === 'function') {
        var s = await PP.storage.get('chaosPendulumPrefs');
        if (s && typeof s === 'object') return s;
      }
    } catch (e) {
      reportErr(e);
    }
    return memStore.chaosPendulumPrefs || null;
  }

  async function savePrefs(prefs) {
    memStore.chaosPendulumPrefs = prefs;
    try {
      if (PP && PP.storage && typeof PP.storage.set === 'function') {
        await PP.storage.set('chaosPendulumPrefs', prefs);
      }
    } catch (e) {
      reportErr(e);
    }
  }

  applyRuntimeOverrides();

  // Gravity Presets (m/s^2)
  var GRAVITIES = {
    moon: { label: 'Moon', g: 1.62 },
    earth: { label: 'Earth', g: 9.81 },
    mars: { label: 'Mars', g: 3.72 },
    jupiter: { label: 'Jupiter', g: 24.79 }
  };

  // WebAudio Soft Pentatonic Chimes
  var PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];
  var audioCtx = null;
  var chimesEnabled = true;
  var lastChimeAt = 0;

  function ensureAudio() {
    if (!chimesEnabled) return null;
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return audioCtx;
    } catch (_) {
      return null;
    }
  }

  function playChime(speedNorm, idx) {
    var ctx = ensureAudio();
    if (!ctx) return;
    var now = ctx.currentTime;
    if (now - lastChimeAt < 0.22) return;
    lastChimeAt = now;
    var noteIdx = Math.min(PENTATONIC.length - 1, Math.max(0, Math.floor(speedNorm * PENTATONIC.length + (idx % 3)) % PENTATONIC.length));
    var freq = PENTATONIC[noteIdx];
    var osc = ctx.createOscillator();
    var osc2 = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = 'sine';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2, now);
    var vol = Math.min(0.08, 0.025 + speedNorm * 0.045);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.65);
    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.68);
    osc2.stop(now + 0.68);
  }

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

  // Exact Double-Pendulum Derivatives for RK4
  function derivatives(s) {
    var a1 = s[0];
    var w1 = s[1];
    var a2 = s[2];
    var w2 = s[3];
    var delta = a1 - a2;
    var sinD = Math.sin(delta);
    var cosD = Math.cos(delta);
    var denom = 2 * M1 + M2 - M2 * Math.cos(2 * delta);

    var num1 =
      -gVal * (2 * M1 + M2) * Math.sin(a1) -
      M2 * gVal * Math.sin(a1 - 2 * a2) -
      2 * sinD * M2 * (w2 * w2 * L2 + w1 * w1 * L1 * cosD);
    var alpha1 = num1 / (L1 * denom) - damping * w1;

    var num2 =
      2 *
      sinD *
      (w1 * w1 * L1 * (M1 + M2) +
        gVal * (M1 + M2) * Math.cos(a1) +
        w2 * w2 * L2 * M2 * cosD);
    var alpha2 = num2 / (L2 * denom) - damping * w2;

    return [w1, alpha1, w2, alpha2];
  }

  function stepRK4(p, dt) {
    var y = [p.a1, p.w1, p.a2, p.w2];
    var k1 = derivatives(y);
    var y2 = [
      y[0] + 0.5 * dt * k1[0],
      y[1] + 0.5 * dt * k1[1],
      y[2] + 0.5 * dt * k1[2],
      y[3] + 0.5 * dt * k1[3]
    ];
    var k2 = derivatives(y2);
    var y3 = [
      y[0] + 0.5 * dt * k2[0],
      y[1] + 0.5 * dt * k2[1],
      y[2] + 0.5 * dt * k2[2],
      y[3] + 0.5 * dt * k2[3]
    ];
    var k3 = derivatives(y3);
    var y4 = [
      y[0] + dt * k3[0],
      y[1] + dt * k3[1],
      y[2] + dt * k3[2],
      y[3] + dt * k3[3]
    ];
    var k4 = derivatives(y4);

    p.a1 += (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
    p.w1 += (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
    p.a2 += (dt / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]);
    p.w2 += (dt / 6) * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3]);

    // Safety clamp on extreme drag throws
    if (p.w1 > 28) p.w1 = 28;
    if (p.w1 < -28) p.w1 = -28;
    if (p.w2 > 28) p.w2 = 28;
    if (p.w2 < -28) p.w2 = -28;
  }

  function bobPositions(p) {
    var x1 = pivotX + armPx * Math.sin(p.a1);
    var y1 = pivotY + armPx * Math.cos(p.a1);
    var x2 = x1 + armPx * Math.sin(p.a2);
    var y2 = y1 + armPx * Math.cos(p.a2);
    return { x1: x1, y1: y1, x2: x2, y2: y2 };
  }

  // UI Bindings
  var elGravityReadout = document.getElementById('gravityReadout');
  var elSpreadReadout = document.getElementById('spreadReadout');
  var elGhostsReadout = document.getElementById('ghostsReadout');
  var elValGhosts = document.getElementById('valGhosts');
  var elValDamp = document.getElementById('valDamp');
  var elValTrail = document.getElementById('valTrail');
  var slGhosts = document.getElementById('slGhosts');
  var slDamp = document.getElementById('slDamp');
  var slTrail = document.getElementById('slTrail');
  var btnPlay = document.getElementById('btnPlay');
  var btnReset = document.getElementById('btnReset');
  var btnClear = document.getElementById('btnClear');
  var btnChime = document.getElementById('btnChime');
  var gravityRow = document.getElementById('gravityRow');

  function syncUi() {
    var gObj = GRAVITIES[gravityKey] || GRAVITIES.earth;
    gVal = gObj.g;
    elGravityReadout.textContent = gObj.label + ' ' + gObj.g.toFixed(2);
    elGhostsReadout.textContent = String(ghostCount);
    elValGhosts.textContent = String(ghostCount);
    elValDamp.textContent = damping.toFixed(3);
    elValTrail.textContent = String(trailMax);
    slGhosts.value = String(ghostCount);
    slDamp.value = String(damping);
    slTrail.value = String(trailMax);
    btnPlay.textContent = paused ? 'Play' : 'Pause';
    btnPlay.classList.toggle('active', !paused);
    btnChime.textContent = chimesEnabled ? 'Chimes On' : 'Chimes Off';
    btnChime.classList.toggle('active', chimesEnabled);
    var btns = gravityRow.querySelectorAll('button[data-g]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('active', btns[i].getAttribute('data-g') === gravityKey);
    }
  }

  function persist() {
    savePrefs({
      gravityKey: gravityKey,
      ghostCount: ghostCount,
      damping: damping,
      trailMax: trailMax,
      chimesEnabled: chimesEnabled
    });
  }

  gravityRow.addEventListener('click', function (ev) {
    var target = ev.target;
    if (!target || !target.getAttribute) return;
    var g = target.getAttribute('data-g');
    if (g && GRAVITIES[g]) {
      gravityKey = g;
      haptic('light');
      syncUi();
      persist();
    }
  });

  btnPlay.addEventListener('click', function () {
    paused = !paused;
    haptic('light');
    syncUi();
  });

  btnReset.addEventListener('click', function () {
    spawnSwarm(Math.PI * 0.68, Math.PI * 0.82, 0, 0);
    paused = false;
    haptic('medium');
    syncUi();
  });

  btnClear.addEventListener('click', function () {
    for (var i = 0; i < pendulums.length; i++) {
      pendulums[i].trail = [];
    }
    haptic('light');
  });

  btnChime.addEventListener('click', function () {
    chimesEnabled = !chimesEnabled;
    if (chimesEnabled) ensureAudio();
    haptic('light');
    syncUi();
    persist();
  });

  slGhosts.addEventListener('input', function () {
    ghostCount = Math.max(1, Math.min(10, parseInt(slGhosts.value, 10) || 5));
    var lead = pendulums[0] || { a1: Math.PI * 0.68, a2: Math.PI * 0.82, w1: 0, w2: 0 };
    spawnSwarm(lead.a1, lead.a2, lead.w1, lead.w2);
    syncUi();
    persist();
  });

  slDamp.addEventListener('input', function () {
    damping = parseFloat(slDamp.value) || 0;
    syncUi();
    persist();
  });

  slTrail.addEventListener('input', function () {
    trailMax = parseInt(slTrail.value, 10) || 180;
    for (var i = 0; i < pendulums.length; i++) {
      while (pendulums[i].trail.length > trailMax) pendulums[i].trail.shift();
    }
    syncUi();
    persist();
  });

  // Direct Touch/Mouse Bob Dragging & Throwing
  canvas.addEventListener('pointerdown', function (ev) {
    if (chimesEnabled) ensureAudio();
    var rect = canvas.getBoundingClientRect();
    var px = ev.clientX - rect.left;
    var py = ev.clientY - rect.top;
    var lead = pendulums[0];
    if (!lead) return;
    var pos = bobPositions(lead);
    var d2 = Math.hypot(px - pos.x2, py - pos.y2);
    var d1 = Math.hypot(px - pos.x1, py - pos.y1);
    if (d2 <= 54 || d2 <= d1) {
      dragBob = 2;
      lastDragAngle = lead.a2;
    } else {
      dragBob = 1;
      lastDragAngle = lead.a1;
    }
    dragPointerId = ev.pointerId;
    lastDragTime = performance.now();
    throwOmega = 0;
    canvas.setPointerCapture(ev.pointerId);
    haptic('light');
    updateBobDrag(px, py);
  });

  function updateBobDrag(px, py) {
    var lead = pendulums[0];
    if (!lead) return;
    var now = performance.now();
    var dt = Math.max(0.008, (now - lastDragTime) / 1000);
    if (dragBob === 1) {
      var ang1 = Math.atan2(px - pivotX, py - pivotY);
      var diff1 = Math.atan2(Math.sin(ang1 - lastDragAngle), Math.cos(ang1 - lastDragAngle));
      throwOmega = throwOmega * 0.45 + (diff1 / dt) * 0.55;
      lastDragAngle = ang1;
      lastDragTime = now;
      spawnSwarm(ang1, lead.a2, 0, 0);
    } else if (dragBob === 2) {
      var x1 = pivotX + armPx * Math.sin(lead.a1);
      var y1 = pivotY + armPx * Math.cos(lead.a1);
      var ang2 = Math.atan2(px - x1, py - y1);
      var diff2 = Math.atan2(Math.sin(ang2 - lastDragAngle), Math.cos(ang2 - lastDragAngle));
      throwOmega = throwOmega * 0.45 + (diff2 / dt) * 0.55;
      lastDragAngle = ang2;
      lastDragTime = now;
      spawnSwarm(lead.a1, ang2, 0, 0);
    }
  }

  canvas.addEventListener('pointermove', function (ev) {
    if (!dragBob || ev.pointerId !== dragPointerId) return;
    var rect = canvas.getBoundingClientRect();
    updateBobDrag(ev.clientX - rect.left, ev.clientY - rect.top);
  });

  function endBobDrag(ev) {
    if (!dragBob || (ev && ev.pointerId !== dragPointerId)) return;
    var lead = pendulums[0];
    if (lead) {
      var clampedW = Math.max(-14, Math.min(14, throwOmega * 0.55));
      if (dragBob === 1) {
        spawnSwarm(lead.a1, lead.a2, clampedW, 0);
      } else {
        spawnSwarm(lead.a1, lead.a2, 0, clampedW);
      }
      paused = false;
      haptic('medium');
      syncUi();
    }
    dragBob = 0;
    dragPointerId = null;
  }

  canvas.addEventListener('pointerup', endBobDrag);
  canvas.addEventListener('pointercancel', endBobDrag);

  // Main Physics + Render Loop
  var lastTs = performance.now();
  function frame(now) {
    var dt = Math.min(0.032, Math.max(0.002, (now - lastTs) / 1000));
    lastTs = now;

    if (!paused && !dragBob) {
      var substeps = 4;
      var subDt = dt / substeps;
      for (var i = 0; i < pendulums.length; i++) {
        var p = pendulums[i];
        for (var s = 0; s < substeps; s++) {
          stepRK4(p, subDt);
        }
        var pos = bobPositions(p);
        p.trail.push({ x: pos.x2, y: pos.y2 });
        while (p.trail.length > trailMax) p.trail.shift();

        // Detect velocity peak on lead pendulum for soft pentatonic chimes
        if (i === 0 && chimesEnabled) {
          var speed = Math.abs(p.w2) + Math.abs(p.w1) * 0.5;
          if (speed > p.prevSpeed) {
            p.rising = true;
          } else if (p.rising && p.prevSpeed > 5.2) {
            p.rising = false;
            playChime(Math.min(1, p.prevSpeed / 14), Math.abs(Math.round(p.a2 * 5)));
          }
          p.prevSpeed = speed;
        }
      }
    }

    // Compute live angular spread across ghosts
    if (pendulums.length > 1) {
      var minA = pendulums[0].a2;
      var maxA = pendulums[0].a2;
      for (var k = 1; k < pendulums.length; k++) {
        if (pendulums[k].a2 < minA) minA = pendulums[k].a2;
        if (pendulums[k].a2 > maxA) maxA = pendulums[k].a2;
      }
      var spreadDeg = Math.min(360, Math.abs(maxA - minA) * (180 / Math.PI));
      elSpreadReadout.textContent = spreadDeg.toFixed(1) + '\u00B0';
    } else {
      elSpreadReadout.textContent = '0.0\u00B0';
    }

    draw();
    requestAnimationFrame(frame);
  }

  function draw() {
    var pal = BOOT.palette;
    var isLight = pal.mode === 'light';

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, viewW, viewH);

    // Subtle polar reference grid
    ctx.save();
    ctx.strokeStyle = isLight ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, armPx, 0, Math.PI * 2);
    ctx.arc(pivotX, pivotY, armPx * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Luminous multi-color fading trails
    for (var i = pendulums.length - 1; i >= 0; i--) {
      var p = pendulums[i];
      var tr = p.trail;
      if (tr.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        var chunk = 6;
        for (var j = 1; j < tr.length; j += chunk) {
          var end = Math.min(tr.length - 1, j + chunk);
          var ratio = end / tr.length;
          ctx.strokeStyle = p.color;
          ctx.globalAlpha = ratio * ratio * (i === 0 ? 0.92 : 0.62);
          ctx.lineWidth = (i === 0 ? 3.2 : 2.1) * (0.35 + ratio * 0.65);
          ctx.beginPath();
          ctx.moveTo(tr[j - 1].x, tr[j - 1].y);
          for (var c = j; c <= end; c++) {
            ctx.lineTo(tr[c].x, tr[c].y);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Rods & Bobs
    for (var idx = pendulums.length - 1; idx >= 0; idx--) {
      var pend = pendulums[idx];
      var pos = bobPositions(pend);
      var isLead = idx === 0;

      ctx.save();
      ctx.globalAlpha = isLead ? 1 : 0.52;
      ctx.strokeStyle = isLead ? (isLight ? '#334155' : 'rgba(248,250,252,0.75)') : pend.color;
      ctx.lineWidth = isLead ? 3 : 1.6;
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(pos.x1, pos.y1);
      ctx.lineTo(pos.x2, pos.y2);
      ctx.stroke();

      // Inner bob
      ctx.fillStyle = isLead ? pal.secondary : pend.color;
      ctx.beginPath();
      ctx.arc(pos.x1, pos.y1, isLead ? 9 : 5, 0, Math.PI * 2);
      ctx.fill();

      // Outer bob with glow
      ctx.shadowColor = pend.color;
      ctx.shadowBlur = isLead ? 18 : 8;
      ctx.fillStyle = pend.color;
      ctx.beginPath();
      ctx.arc(pos.x2, pos.y2, isLead ? 11 : 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Center Pivot Pin
    ctx.save();
    ctx.fillStyle = pal.text;
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  loadPrefs().then(function (saved) {
    if (saved) {
      if (saved.gravityKey && GRAVITIES[saved.gravityKey]) gravityKey = saved.gravityKey;
      if (typeof saved.ghostCount === 'number') ghostCount = Math.max(1, Math.min(10, saved.ghostCount));
      if (typeof saved.damping === 'number') damping = saved.damping;
      if (typeof saved.trailMax === 'number') trailMax = saved.trailMax;
      if (typeof saved.chimesEnabled === 'boolean') chimesEnabled = saved.chimesEnabled;
    }
    syncUi();
    spawnSwarm(Math.PI * 0.68, Math.PI * 0.82, 0, 0);
    requestAnimationFrame(frame);
  });
})();
</script>
</body>
</html>`;
}

export function createChaosPendulumApp(): ToyApp {
  const now = Date.now();
  const palette = DEFAULT_PALETTE;
  const html = buildChaosPendulumHtml({ palette, buttonLayout: 'bottom' });

  return {
    id: 'starter-chaos-pendulum',
    slug: 'chaos-pendulum-lab',
    category: 'physics',
    description:
      '4th-order Runge-Kutta (RK4) double pendulum lab! Launch up to 10 ghost pendulums offset by 0.001 rad across Moon, Earth, Mars, and Jupiter gravity.',
    isStarter: true,
    isDefaultGame: false,
    pinned: true,
    createdAt: now,
    updatedAt: now,
    currentVersion: 1,
    customization: {
      title: 'Chaos Pendulum Lab',
      subtitle: 'RK4 Butterfly-Effect Sandbox',
      icon: 'orbit',
      badgeColor: palette.primary,
      palette,
      buttonLayout: 'bottom',
      customModes: ['Moon', 'Earth', 'Mars', 'Jupiter'],
    },
    capabilities: {
      storage: true,
      audio: true,
      haptics: true,
      canvas: true,
      motion: false,
    },
    versions: [
      {
        version: 1,
        timestamp: now,
        prompt: 'Chaos Pendulum Lab with RK4 physics, 1-10 ghosts at 0.001 rad offset, drag-to-throw, gravity presets, and pentatonic chimes',
        changelog: 'Initial release with exact RK4 integrator, luminous ghost trails, and WebAudio velocity chimes.',
        skillsUsed: ['physics-sandbox', 'canvas-art', 'audio-synth', 'mobile-os-ux', 'personal-customizer'],
        html,
        sizeBytes: byteLength(html),
        verificationScore: 100,
      },
    ],
  };
}
