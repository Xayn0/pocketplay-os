import {
  PRESET_PALETTES,
  type ButtonLayout,
  type ThemePalette,
  type ToyApp,
} from '../types/os';
import { utf8ByteLength } from '../runtime';
import type { StarterBuildOptions } from './index';

const DEFAULT_PALETTE: ThemePalette = PRESET_PALETTES[5]; // Cyber Cobalt

const DEFAULT_PRESET_NAMES = new Set([
  'binary star',
  'ring nebula',
  'slingshot chaos',
  'zero-g paint',
]);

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

export function buildGravityWellsHtml(options: StarterBuildOptions = {}): string {
  const palette: ThemePalette = options.palette ?? DEFAULT_PALETTE;
  const buttonLayout: ButtonLayout = options.buttonLayout ?? 'bottom';
  const creatorName = (options.creatorName ?? '').trim();
  const customModes = (options.customModes ?? []).filter(Boolean);
  const extraModes = customModes.filter((m) => !DEFAULT_PRESET_NAMES.has(m.trim().toLowerCase()));
  const title = (options.title ?? 'Gravity Wells').trim() || 'Gravity Wells';

  const safeTitle = escapeHtml(title);
  const safeCreator = escapeHtml(creatorName);
  const configJson = safeJson({
    title,
    palette,
    buttonLayout,
    creatorName,
    customModes,
  });

  const extraModeButtonsHtml = extraModes
    .map(
      (mode, idx) =>
        `<button class="btn mode-pill" type="button" data-custom-mode="${idx}" data-mode-label="${escapeHtml(mode)}">${escapeHtml(mode)}</button>`,
    )
    .join('');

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
    --shadow: rgba(0, 0, 0, 0.48);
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
    background: color-mix(in srgb, var(--surface) 84%, transparent);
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
  .pill .val.sec {
    color: var(--secondary);
  }
  .creator-badge {
    font-size: 10px;
    opacity: 0.84;
    padding: 4px 9px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: color-mix(in srgb, var(--surface) 78%, transparent);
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
    padding: 9px 11px;
    display: flex;
    flex-direction: column;
    gap: 7px;
    max-width: min(540px, calc(100% - 20px));
  }
  [data-button-layout="bottom"] .controls-panel {
    left: 50%;
    bottom: calc(10px + env(safe-area-inset-bottom, 0px));
    transform: translateX(-50%);
    width: min(520px, calc(100% - 20px));
  }
  [data-button-layout="top"] .controls-panel {
    left: 50%;
    top: calc(10px + env(safe-area-inset-top, 0px));
    transform: translateX(-50%);
    width: min(520px, calc(100% - 20px));
  }
  [data-button-layout="floating-right"] .controls-panel {
    right: 10px;
    top: 50%;
    transform: translateY(-50%);
    width: 215px;
  }
  [data-button-layout="minimal"] .controls-panel {
    right: 10px;
    bottom: calc(10px + env(safe-area-inset-bottom, 0px));
    width: 270px;
    padding: 8px 9px;
    opacity: 0.92;
  }
  .row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 5px;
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
    background: color-mix(in srgb, var(--bg) 56%, var(--surface));
    color: var(--text);
    font-family: inherit;
    font-size: 11px;
    font-weight: 700;
    padding: 6px 9px;
    border-radius: 10px;
    cursor: pointer;
    white-space: nowrap;
    transition: transform 0.09s ease, background 0.15s ease;
  }
  .btn:active {
    transform: scale(0.94);
  }
  .btn.active {
    background: var(--primary);
    color: #071022;
    border-color: transparent;
  }
  .btn.secondary.active {
    background: var(--secondary);
    color: #0b1020;
    border-color: transparent;
  }
  .btn.mode-pill {
    border-radius: 999px;
    font-size: 10px;
    padding: 4px 9px;
  }
  .tip {
    font-size: 10px;
    opacity: 0.7;
    text-align: center;
  }
  [data-button-layout="minimal"] .tip {
    display: none;
  }
</style>
</head>
<body>
<div class="app">
  <div class="stage-wrap" id="stageWrap">
    <canvas id="orbitCanvas"></canvas>

    <div class="hud-top">
      <div class="hud-group">
        <div class="pill"><span class="label">PRESET</span><span class="val" id="presetReadout">Binary Star</span></div>
        <div class="pill"><span class="label">COMETS</span><span class="val sec" id="cometReadout">0</span></div>
        <div class="pill"><span class="label">WELLS</span><span class="val" id="wellReadout">0</span></div>
      </div>
      <div class="hud-group">
        ${creatorName ? `<div class="creator-badge" id="creatorBadge">by ${safeCreator}</div>` : '<div class="creator-badge" id="creatorBadge" style="display:none"></div>'}
      </div>
    </div>

    <div class="controls-panel" id="controlsBar" data-button-layout="${escapeHtml(buttonLayout)}">
      <div class="row">
        <div class="btn-row" id="presetRow">
          <button class="btn active" data-preset="binary" type="button">Binary Star</button>
          <button class="btn" data-preset="nebula" type="button">Ring Nebula</button>
          <button class="btn" data-preset="chaos" type="button">Slingshot Chaos</button>
          <button class="btn" data-preset="zerog" type="button">Zero-G Paint</button>
        </div>
      </div>

      <div class="row">
        <div class="btn-row" id="toolRow">
          <button class="btn secondary active" data-tool="slingshot" type="button">Slingshot</button>
          <button class="btn secondary" data-tool="attractor" type="button">Attractor</button>
          <button class="btn secondary" data-tool="repulsor" type="button">Repulsor</button>
        </div>
        <div class="btn-row">
          <button class="btn" id="btnClearComets" type="button">Clear Comets</button>
          <button class="btn active" id="btnPause" type="button">Pause</button>
          <button class="btn active" id="btnMute" type="button">Chime On</button>
        </div>
      </div>

      ${extraModes.length > 0 ? `<div class="btn-row" id="customModesRow">${extraModeButtonsHtml}</div>` : '<div class="btn-row" id="customModesRow" style="display:none"></div>'}

      <div class="tip" id="tipText">Drag anywhere to slingshot comets with live orbit preview &bull; Switch tool to place black/white holes</div>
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
        var saved = await PP.storage.get('gravityWellsPrefs');
        if (saved && typeof saved === 'object') return saved;
      }
    } catch (e) {
      reportErr(e);
    }
    return memStore.gravityWellsPrefs || null;
  }

  async function savePrefs(prefs) {
    memStore.gravityWellsPrefs = prefs;
    try {
      if (PP && PP.storage && typeof PP.storage.set === 'function') {
        await PP.storage.set('gravityWellsPrefs', prefs);
      }
    } catch (e) {
      reportErr(e);
    }
  }

  applyRuntimeOverrides();

  // Procedural WebAudio Harmonic Orbital Chimes
  var HARMONIC_SCALE = [261.63, 329.63, 392.0, 493.88, 523.25, 659.25, 783.99, 987.77, 1046.5];
  var audioCtx = null;
  var muted = false;
  var lastChimeAt = 0;

  function ensureAudio() {
    if (muted) return null;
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

  function playPeriapsisChime(speedNorm, wellSign) {
    if (muted) return;
    var ctx = ensureAudio();
    if (!ctx) return;
    var now = ctx.currentTime;
    if (now - lastChimeAt < 0.16) return;
    lastChimeAt = now;
    var idx = Math.min(
      HARMONIC_SCALE.length - 1,
      Math.max(0, Math.floor(speedNorm * (HARMONIC_SCALE.length - 1)))
    );
    var freq = HARMONIC_SCALE[idx] * (wellSign < 0 ? 1.25 : 1.0);
    var osc = ctx.createOscillator();
    var over = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = 'sine';
    over.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    over.frequency.setValueAtTime(freq * 1.5, now);
    var peak = Math.min(0.075, 0.024 + speedNorm * 0.045);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0007, now + 0.62);
    osc.connect(gain);
    over.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    over.start(now);
    osc.stop(now + 0.65);
    over.stop(now + 0.65);
  }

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

  // Exact Symplectic Euler Acceleration Helper
  function computeWellAccel(x, y) {
    var ax = 0;
    var ay = 0;
    var nearestDist = 99999;
    var nearestSign = 1;
    for (var w = 0; w < wells.length; w++) {
      var well = wells[w];
      var dx = well.x - x;
      var dy = well.y - y;
      var distSq = dx * dx + dy * dy;
      var dist = Math.sqrt(distSq);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearestSign = well.sign;
      }
      var invDist = 1 / Math.sqrt(distSq + SOFTENING_SQ);
      var force = (G_CONST * well.mass * well.sign) * invDist * invDist * invDist;
      ax += dx * force;
      ay += dy * force;
    }
    return { ax: ax, ay: ay, nearestDist: nearestDist, nearestSign: nearestSign };
  }

  function stepSymplecticEuler(dt) {
    var n = comets.length;
    var useNBody = n > 1 && n <= 32;
    var trailLimit = activePreset === 'zerog' ? 240 : TRAIL_CAP;

    for (var i = 0; i < n; i++) {
      var c = comets[i];
      var field = computeWellAccel(c.x, c.y);
      var ax = field.ax;
      var ay = field.ay;

      // Subtle mutual N-body comet-comet gravity
      if (useNBody) {
        for (var j = 0; j < n; j++) {
          if (i === j) continue;
          var o = comets[j];
          var ddx = o.x - c.x;
          var ddy = o.y - c.y;
          var d2 = ddx * ddx + ddy * ddy + 520;
          var inv = 1 / Math.sqrt(d2);
          var f = COMET_G * inv * inv * inv;
          ax += ddx * f;
          ay += ddy * f;
        }
      }

      // Symplectic Euler: velocity update first, then position from updated velocity
      c.vx += ax * dt;
      c.vy += ay * dt;

      // Safety velocity clamp
      var spdSq = c.vx * c.vx + c.vy * c.vy;
      if (spdSq > 950 * 950) {
        var sc = 950 / Math.sqrt(spdSq);
        c.vx *= sc;
        c.vy *= sc;
      }

      c.x += c.vx * dt;
      c.y += c.vy * dt;

      // In Zero-G Paint wrap gently around viewport edges
      if (activePreset === 'zerog') {
        var wrapped = false;
        if (c.x < -12) { c.x = viewW + 12; wrapped = true; }
        else if (c.x > viewW + 12) { c.x = -12; wrapped = true; }
        if (c.y < -12) { c.y = viewH + 12; wrapped = true; }
        else if (c.y > viewH + 12) { c.y = -12; wrapped = true; }
        if (wrapped) c.trail = [];
      }

      // Close periapsis pass harmonic chime detection
      if (wells.length > 0) {
        var dNow = field.nearestDist;
        if (dNow < c.prevDist) {
          c.approaching = true;
        } else if (c.approaching && c.prevDist < 92) {
          c.approaching = false;
          var speedNorm = Math.min(1, Math.sqrt(spdSq) / 480);
          playPeriapsisChime(speedNorm, field.nearestSign);
          addPulse(c.x, c.y, c.color, 38);
        }
        c.prevDist = dNow;
      }

      c.trail.push({ x: c.x, y: c.y });
      if (c.trail.length > trailLimit) c.trail.shift();
    }

    // Prune comets that escaped very far outside the system
    var maxMargin = Math.max(viewW, viewH) * 1.35;
    for (var p = comets.length - 1; p >= 0; p--) {
      var cm = comets[p];
      if (
        cm.x < -maxMargin ||
        cm.x > viewW + maxMargin ||
        cm.y < -maxMargin ||
        cm.y > viewH + maxMargin
      ) {
        comets.splice(p, 1);
      }
    }
  }

  function predictTrajectory(sx, sy, vx, vy) {
    var pts = [{ x: sx, y: sy }];
    var x = sx;
    var y = sy;
    var pvx = vx;
    var pvy = vy;
    var stepDt = 0.022;
    for (var s = 0; s < 58; s++) {
      var field = computeWellAccel(x, y);
      pvx += field.ax * stepDt;
      pvy += field.ay * stepDt;
      x += pvx * stepDt;
      y += pvy * stepDt;
      if (s % 2 === 0) pts.push({ x: x, y: y });
    }
    return pts;
  }

  // UI Bindings
  var elPresetReadout = document.getElementById('presetReadout');
  var elCometReadout = document.getElementById('cometReadout');
  var elWellReadout = document.getElementById('wellReadout');
  var presetRow = document.getElementById('presetRow');
  var toolRow = document.getElementById('toolRow');
  var customModesRow = document.getElementById('customModesRow');
  var btnClearComets = document.getElementById('btnClearComets');
  var btnPause = document.getElementById('btnPause');
  var btnMute = document.getElementById('btnMute');
  var tipText = document.getElementById('tipText');

  function syncUi() {
    elPresetReadout.textContent = PRESET_LABELS[activePreset] || 'Binary Star';
    elCometReadout.textContent = String(comets.length);
    elWellReadout.textContent = String(wells.length);
    btnPause.textContent = paused ? 'Play' : 'Pause';
    btnPause.classList.toggle('active', !paused);
    btnMute.textContent = muted ? 'Muted' : 'Chime On';
    btnMute.classList.toggle('active', !muted);

    var pBtns = presetRow.querySelectorAll('button[data-preset]');
    for (var i = 0; i < pBtns.length; i++) {
      pBtns[i].classList.toggle('active', pBtns[i].getAttribute('data-preset') === activePreset);
    }
    var tBtns = toolRow.querySelectorAll('button[data-tool]');
    for (var j = 0; j < tBtns.length; j++) {
      tBtns[j].classList.toggle('active', tBtns[j].getAttribute('data-tool') === toolMode);
    }
    if (tipText) {
      if (toolMode === 'slingshot') {
        tipText.textContent = 'Drag anywhere to slingshot comets with live trajectory preview (tap for auto-orbit)';
      } else if (toolMode === 'attractor') {
        tipText.textContent = 'Tap canvas to place a Black Hole attractor well (tap existing well to remove)';
      } else {
        tipText.textContent = 'Tap canvas to place a White Hole repulsor node (tap existing well to remove)';
      }
    }
  }

  function persist() {
    savePrefs({
      preset: activePreset,
      toolMode: toolMode,
      muted: muted
    });
  }

  presetRow.addEventListener('click', function (ev) {
    var target = ev.target;
    if (!target || !target.getAttribute) return;
    var p = target.getAttribute('data-preset');
    if (p && PRESET_LABELS[p]) {
      loadPreset(p);
      paused = false;
      haptic('medium');
      persist();
    }
  });

  toolRow.addEventListener('click', function (ev) {
    var target = ev.target;
    if (!target || !target.getAttribute) return;
    var t = target.getAttribute('data-tool');
    if (t === 'slingshot' || t === 'attractor' || t === 'repulsor') {
      toolMode = t;
      haptic('light');
      syncUi();
      persist();
    }
  });

  if (customModesRow) {
    customModesRow.addEventListener('click', function (ev) {
      var target = ev.target;
      if (!target || !target.getAttribute) return;
      var label = target.getAttribute('data-mode-label');
      if (!label) return;
      if (activeCustomMode === label) {
        activeCustomMode = null;
        timeScale = 1.0;
      } else {
        activeCustomMode = label;
        if (/2x|turbo|fast/i.test(label)) timeScale = 1.85;
        else if (/zen|slow|chill/i.test(label)) timeScale = 0.55;
        else timeScale = 1.25;
      }
      var mBtns = customModesRow.querySelectorAll('button[data-mode-label]');
      for (var k = 0; k < mBtns.length; k++) {
        mBtns[k].classList.toggle('active', mBtns[k].getAttribute('data-mode-label') === activeCustomMode);
      }
      haptic('light');
    });
  }

  btnClearComets.addEventListener('click', function () {
    comets = [];
    haptic('light');
    syncUi();
  });

  btnPause.addEventListener('click', function () {
    paused = !paused;
    haptic('light');
    syncUi();
  });

  btnMute.addEventListener('click', function () {
    muted = !muted;
    if (!muted) ensureAudio();
    haptic('light');
    syncUi();
    persist();
  });

  // Pointer Interactions: Slingshot Launch & Well Placement
  function findWellNear(x, y, radius) {
    for (var i = wells.length - 1; i >= 0; i--) {
      if (Math.hypot(wells[i].x - x, wells[i].y - y) <= radius) return i;
    }
    return -1;
  }

  canvas.addEventListener('pointerdown', function (ev) {
    if (!muted) ensureAudio();
    var rect = canvas.getBoundingClientRect();
    var x = ev.clientX - rect.left;
    var y = ev.clientY - rect.top;

    if (toolMode === 'attractor' || toolMode === 'repulsor') {
      var existing = findWellNear(x, y, 28);
      if (existing >= 0) {
        addPulse(wells[existing].x, wells[existing].y, '#f43f5e', 44);
        wells.splice(existing, 1);
        haptic('light');
      } else {
        var sign = toolMode === 'attractor' ? 1 : -1;
        addWell(x, y, 1.15, sign);
        addPulse(x, y, sign > 0 ? BOOT.palette.primary : BOOT.palette.secondary, 64);
        haptic('medium');
      }
      syncUi();
      return;
    }

    sling = {
      id: ev.pointerId,
      sx: x,
      sy: y,
      px: x,
      py: y,
      color: nextCometColor()
    };
    canvas.setPointerCapture(ev.pointerId);
    haptic('light');
  });

  canvas.addEventListener('pointermove', function (ev) {
    if (!sling || ev.pointerId !== sling.id) return;
    var rect = canvas.getBoundingClientRect();
    sling.px = ev.clientX - rect.left;
    sling.py = ev.clientY - rect.top;
  });

  function launchSling(ev) {
    if (!sling || (ev && ev.pointerId !== sling.id)) return;
    var dx = sling.sx - sling.px;
    var dy = sling.sy - sling.py;
    var pullDist = Math.hypot(dx, dy);
    var vx, vy;
    if (pullDist < 7) {
      // Quick tap launches a tangent orbital comet around the closest attractor
      var nearest = null;
      var bestD = 99999;
      for (var i = 0; i < wells.length; i++) {
        if (wells[i].sign < 0) continue;
        var dd = Math.hypot(wells[i].x - sling.sx, wells[i].y - sling.sy);
        if (dd < bestD) { bestD = dd; nearest = wells[i]; }
      }
      if (nearest && bestD > 20) {
        var ang = Math.atan2(sling.sy - nearest.y, sling.sx - nearest.x);
        var orbV = Math.sqrt((G_CONST * nearest.mass) / Math.max(42, bestD));
        vx = -Math.sin(ang) * orbV;
        vy = Math.cos(ang) * orbV;
      } else {
        var ra = Math.random() * Math.PI * 2;
        vx = Math.cos(ra) * 140;
        vy = Math.sin(ra) * 140;
      }
    } else {
      var launchScale = 2.6;
      vx = dx * launchScale;
      vy = dy * launchScale;
    }
    addComet(sling.sx, sling.sy, vx, vy, sling.color, 4.1);
    addPulse(sling.sx, sling.sy, sling.color, 42);
    paused = false;
    haptic('medium');
    sling = null;
    syncUi();
  }

  canvas.addEventListener('pointerup', launchSling);
  canvas.addEventListener('pointercancel', function () { sling = null; });

  // Render Loop
  var lastTs = performance.now();
  function frame(now) {
    var rawDt = Math.min(0.032, Math.max(0.002, (now - lastTs) / 1000));
    lastTs = now;

    if (!paused) {
      var dt = rawDt * timeScale;
      var substeps = 3;
      var subDt = dt / substeps;
      for (var s = 0; s < substeps; s++) {
        stepSymplecticEuler(subDt);
      }
    }

    for (var k = pulses.length - 1; k >= 0; k--) {
      var pl = pulses[k];
      pl.r += (pl.maxR - pl.r) * 0.12 + 0.9;
      pl.alpha *= 0.92;
      if (pl.alpha < 0.03) pulses.splice(k, 1);
    }

    elCometReadout.textContent = String(comets.length);
    elWellReadout.textContent = String(wells.length);

    draw(now * 0.001);
    requestAnimationFrame(frame);
  }

  function draw(t) {
    var pal = BOOT.palette;
    var isLight = pal.mode === 'light';

    // Cosmic background fill
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, viewW, viewH);

    // Subtle nebula glow
    var grad = ctx.createRadialGradient(centerX, centerY, 20, centerX, centerY, Math.max(viewW, viewH) * 0.65);
    if (isLight) {
      grad.addColorStop(0, 'rgba(37, 99, 235, 0.07)');
      grad.addColorStop(1, 'rgba(248, 250, 252, 0)');
    } else {
      grad.addColorStop(0, 'rgba(96, 165, 250, 0.11)');
      grad.addColorStop(1, 'rgba(8, 16, 36, 0)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);

    // Twinkling starfield
    ctx.save();
    for (var s = 0; s < stars.length; s++) {
      var st = stars[s];
      var tw = 0.65 + 0.35 * Math.sin(t * 1.8 + st.tw);
      ctx.globalAlpha = st.a * tw * (isLight ? 0.35 : 0.9);
      ctx.fillStyle = isLight ? '#334155' : '#e2e8f0';
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Expanding periapsis / spawn pulse rings
    for (var p = 0; p < pulses.length; p++) {
      var pl = pulses[p];
      ctx.save();
      ctx.globalAlpha = pl.alpha;
      ctx.strokeStyle = pl.color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(pl.x, pl.y, pl.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Gravity Wells (Attractor Black Holes & Repulsor White Holes)
    for (var w = 0; w < wells.length; w++) {
      var well = wells[w];
      var isAttractor = well.sign > 0;
      var wellColor = isAttractor ? pal.primary : pal.secondary;
      var pulseR = 28 + Math.sin(t * 2.8 + well.phase) * 4;

      ctx.save();
      // Gravitational field rings
      ctx.strokeStyle = wellColor;
      ctx.globalAlpha = isLight ? 0.24 : 0.2;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(well.x, well.y, pulseR * 1.65, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = isLight ? 0.36 : 0.32;
      ctx.beginPath();
      ctx.arc(well.x, well.y, pulseR, 0, Math.PI * 2);
      ctx.stroke();

      // Accretion halo
      var halo = ctx.createRadialGradient(well.x, well.y, 4, well.x, well.y, 34);
      halo.addColorStop(0, wellColor);
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = isLight ? 0.34 : 0.55;
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(well.x, well.y, 34, 0, Math.PI * 2);
      ctx.fill();

      // Core singularity
      ctx.globalAlpha = 1;
      ctx.shadowColor = wellColor;
      ctx.shadowBlur = 18;
      ctx.fillStyle = isAttractor ? (isLight ? '#0f172a' : '#020617') : '#ffffff';
      ctx.strokeStyle = wellColor;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(well.x, well.y, 12.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Polarity marker (+ / -)
      ctx.shadowBlur = 0;
      ctx.fillStyle = isAttractor ? wellColor : '#0f172a';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isAttractor ? '+' : '-', well.x, well.y + 0.5);
      ctx.restore();
    }

    // Comet Luminous Trails & Heads
    for (var i = 0; i < comets.length; i++) {
      var c = comets[i];
      var tr = c.trail;
      if (tr.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        var chunk = 6;
        for (var j = 1; j < tr.length; j += chunk) {
          var end = Math.min(tr.length - 1, j + chunk);
          var ratio = end / tr.length;
          ctx.strokeStyle = c.color;
          ctx.globalAlpha = ratio * ratio * (isLight ? 0.78 : 0.88);
          ctx.lineWidth = Math.max(0.8, c.radius * 0.9 * ratio);
          ctx.beginPath();
          ctx.moveTo(tr[j - 1].x, tr[j - 1].y);
          for (var u = j; u <= end; u++) {
            ctx.lineTo(tr[u].x, tr[u].y);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.save();
      ctx.shadowColor = c.color;
      ctx.shadowBlur = 12;
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.radius * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Live Slingshot Velocity Vector & Dashed Symplectic Trajectory Preview
    if (sling) {
      var dx = sling.sx - sling.px;
      var dy = sling.sy - sling.py;
      var vx = dx * 2.6;
      var vy = dy * 2.6;
      var preview = predictTrajectory(sling.sx, sling.sy, vx, vy);

      ctx.save();
      // Dashed orbital trajectory preview
      if (preview.length > 1) {
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = sling.color;
        ctx.globalAlpha = 0.82;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(preview[0].x, preview[0].y);
        for (var pr = 1; pr < preview.length; pr++) {
          ctx.lineTo(preview[pr].x, preview[pr].y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Elastic pull-back cord
      ctx.strokeStyle = isLight ? 'rgba(15,23,42,0.45)' : 'rgba(248,250,252,0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sling.sx, sling.sy);
      ctx.lineTo(sling.px, sling.py);
      ctx.stroke();

      // Forward velocity vector arrow
      var tipX = sling.sx + dx * 0.85;
      var tipY = sling.sy + dy * 0.85;
      ctx.strokeStyle = pal.secondary;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(sling.sx, sling.sy);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      // Spawn anchor comet
      ctx.shadowColor = sling.color;
      ctx.shadowBlur = 14;
      ctx.fillStyle = sling.color;
      ctx.beginPath();
      ctx.arc(sling.sx, sling.sy, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  loadPrefs().then(function (saved) {
    if (saved) {
      if (saved.preset && PRESET_LABELS[saved.preset]) activePreset = saved.preset;
      if (saved.toolMode === 'slingshot' || saved.toolMode === 'attractor' || saved.toolMode === 'repulsor') {
        toolMode = saved.toolMode;
      }
      if (typeof saved.muted === 'boolean') muted = saved.muted;
    }
    loadPreset(activePreset);
    requestAnimationFrame(frame);
  });
})();
</script>
</body>
</html>`;
}

export function createGravityWellsApp(): ToyApp {
  const now = Date.now();
  const palette = DEFAULT_PALETTE;
  const html = buildGravityWellsHtml({ palette, buttonLayout: 'bottom' });

  return {
    id: 'starter-gravity-wells',
    slug: 'gravity-wells',
    category: 'physics',
    description:
      '60fps Symplectic Euler N-body orbital & gravity wells sandbox! Slingshot comets with live trajectory preview, place black holes & repulsors, and explore 4 cosmic presets.',
    isStarter: true,
    isDefaultGame: false,
    pinned: true,
    createdAt: now,
    updatedAt: now,
    currentVersion: 1,
    customization: {
      title: 'Gravity Wells',
      subtitle: 'N-Body Orbital Sandbox',
      icon: 'orbit',
      badgeColor: palette.primary,
      palette,
      buttonLayout: 'bottom',
      customModes: ['Binary Star', 'Ring Nebula', 'Slingshot Chaos', 'Zero-G Paint'],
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
        prompt:
          'Gravity Wells 60fps Symplectic Euler N-body orbital sandbox with slingshot trajectory preview, attractor/repulsor wells, 4 cosmic presets, and periapsis harmonic chimes',
        changelog:
          'Initial release with Symplectic Euler N-body orbits, live dashed trajectory preview, attractor/repulsor wells, and harmonic orbital chimes.',
        skillsUsed: ['physics-sandbox', 'canvas-art', 'audio-synth', 'mobile-os-ux', 'personal-customizer'],
        html,
        sizeBytes: utf8ByteLength(html),
        verificationScore: 100,
      },
    ],
  };
}
