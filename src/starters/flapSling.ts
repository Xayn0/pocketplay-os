import {
  PRESET_PALETTES,
  type ButtonLayout,
  type ThemePalette,
  type ToyApp,
} from '../types/os';
import type { StarterBuildOptions } from './index';

const DEFAULT_PALETTE: ThemePalette = PRESET_PALETTES[1]; // Solar Ember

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

export function buildFlapSlingHtml(options: StarterBuildOptions = {}): string {
  const palette: ThemePalette = options.palette ?? DEFAULT_PALETTE;
  const buttonLayout: ButtonLayout = options.buttonLayout ?? 'bottom';
  const creatorName = (options.creatorName ?? '').trim();
  const customModes = options.customModes ?? [];
  const title = (options.title ?? 'FlapSling').trim() || 'FlapSling';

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
    --shadow: rgba(0, 0, 0, 0.42);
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
    top: calc(64px + env(safe-area-inset-top, 0px));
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
    padding: 5px 11px;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.02em;
    box-shadow: 0 4px 14px var(--shadow);
    display: inline-flex;
    align-items: center;
    gap: 6px;
    white-space: nowrap;
  }
  .pill .label {
    opacity: 0.68;
    font-weight: 600;
    font-size: 10px;
    text-transform: uppercase;
  }
  .pill .val {
    color: var(--primary);
    font-variant-numeric: tabular-nums;
  }
  .creator-badge {
    font-size: 10px;
    opacity: 0.8;
    padding: 4px 9px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: color-mix(in srgb, var(--surface) 76%, transparent);
  }
  .controls {
    position: absolute;
    z-index: 20;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 7px 10px;
    background: color-mix(in srgb, var(--surface) 88%, transparent);
    border: 1px solid var(--border);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    box-shadow: 0 8px 24px var(--shadow);
    border-radius: 16px;
    flex-wrap: wrap;
  }
  [data-button-layout="bottom"] .controls {
    left: 50%;
    bottom: calc(12px + env(safe-area-inset-bottom, 0px));
    transform: translateX(-50%);
    max-width: calc(100% - 20px);
  }
  [data-button-layout="top"] .controls {
    left: 50%;
    top: calc(10px + env(safe-area-inset-top, 0px));
    transform: translateX(-50%);
    max-width: calc(100% - 20px);
  }
  [data-button-layout="floating-right"] .controls {
    right: 10px;
    top: 50%;
    transform: translateY(-50%);
    flex-direction: column;
    padding: 8px 6px;
    border-radius: 18px;
  }
  [data-button-layout="minimal"] .controls {
    right: 10px;
    bottom: calc(10px + env(safe-area-inset-bottom, 0px));
    padding: 5px 7px;
    gap: 4px;
    opacity: 0.86;
    border-radius: 999px;
  }
  .btn {
    appearance: none;
    border: 1px solid var(--border);
    background: color-mix(in srgb, var(--bg) 55%, var(--surface));
    color: var(--text);
    font-family: inherit;
    font-size: 12px;
    font-weight: 700;
    padding: 7px 11px;
    border-radius: 11px;
    cursor: pointer;
    transition: transform 0.1s ease, background 0.15s ease, border-color 0.15s ease;
    white-space: nowrap;
  }
  [data-button-layout="minimal"] .btn {
    padding: 5px 8px;
    font-size: 11px;
    border-radius: 999px;
  }
  .btn:active {
    transform: scale(0.94);
  }
  .btn.active {
    background: var(--primary);
    color: #0b0f1a;
    border-color: transparent;
  }
  .btn.accent {
    background: linear-gradient(135deg, var(--primary), var(--secondary));
    color: #0b0f1a;
    border-color: transparent;
  }
  .hint-banner {
    position: absolute;
    left: 50%;
    bottom: calc(74px + env(safe-area-inset-bottom, 0px));
    transform: translateX(-50%);
    background: color-mix(in srgb, var(--surface) 84%, transparent);
    border: 1px solid var(--border);
    border-radius: 999px;
    padding: 6px 14px;
    font-size: 12px;
    font-weight: 600;
    pointer-events: none;
    z-index: 11;
    transition: opacity 0.25s ease;
    text-align: center;
    max-width: calc(100% - 28px);
  }
  [data-button-layout="top"] .hint-banner,
  [data-button-layout="floating-right"] .hint-banner,
  [data-button-layout="minimal"] .hint-banner {
    bottom: calc(18px + env(safe-area-inset-bottom, 0px));
  }
  @media (max-width: 520px) {
    [data-button-layout="bottom"] .controls,
    [data-button-layout="top"] .controls {
      flex-wrap: nowrap;
      justify-content: flex-start;
      overflow-x: auto;
      scrollbar-width: none;
      gap: 4px;
      padding: 5px 7px;
      border-radius: 12px;
      max-width: calc(100% - 16px);
    }
    .controls::-webkit-scrollbar {
      display: none;
    }
    .controls .btn {
      padding: 5px 8px;
      font-size: 11px;
      flex-shrink: 0;
    }
    [data-button-layout="bottom"] .hint-banner {
      bottom: calc(56px + env(safe-area-inset-bottom, 0px));
      font-size: 11px;
      padding: 4px 10px;
    }
  }
  .overlay {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(5, 8, 16, 0.56);
    backdrop-filter: blur(6px);
    -webkit-backdrop-filter: blur(6px);
    z-index: 30;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.2s ease;
    padding: 16px;
  }
  .overlay.show {
    opacity: 1;
    pointer-events: auto;
  }
  .card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 22px;
    padding: 22px 24px;
    max-width: 340px;
    width: 100%;
    text-align: center;
    box-shadow: 0 20px 50px var(--shadow);
  }
  .card h2 {
    margin: 0 0 6px;
    font-size: 22px;
    color: var(--primary);
  }
  .card p {
    margin: 0 0 14px;
    font-size: 13px;
    opacity: 0.85;
    line-height: 1.45;
  }
  .card-stats {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 8px;
    margin-bottom: 16px;
  }
  .stat-box {
    background: color-mix(in srgb, var(--bg) 70%, var(--surface));
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 8px;
  }
  .stat-box .k {
    font-size: 10px;
    text-transform: uppercase;
    opacity: 0.65;
  }
  .stat-box .v {
    font-size: 18px;
    font-weight: 800;
    color: var(--secondary);
  }
  .card-actions {
    display: flex;
    gap: 8px;
    justify-content: center;
  }
  .card-actions .btn {
    flex: 1;
    padding: 10px 14px;
    font-size: 13px;
  }
</style>
</head>
<body>
<div class="app" id="appRoot">
  <div class="stage-wrap" id="stageWrap">
    <canvas id="gameCanvas"></canvas>

    <div class="hud-top">
      <div class="hud-group">
        <div class="pill"><span class="label" id="stageLabel">STAGE</span><span class="val" id="stageVal">1</span></div>
        <div class="pill"><span class="label">SCORE</span><span class="val" id="scoreVal">0</span></div>
        <div class="pill"><span class="label">BEST</span><span class="val" id="bestVal">0</span></div>
      </div>
      <div class="hud-group">
        <div class="pill" id="birdsPill"><span class="label">BIRDS</span><span class="val" id="birdsVal">3</span></div>
        <div class="pill" id="flapsPill"><span class="label">FLAPS</span><span class="val" id="flapsVal">8</span></div>
        ${creatorName ? `<div class="creator-badge" id="creatorBadge">by ${safeCreator}</div>` : '<div class="creator-badge" id="creatorBadge" style="display:none"></div>'}
      </div>
    </div>

    <div class="hint-banner" id="hintBanner">Pull back the slingshot to launch, then tap or Space to FLAP!</div>

    <div class="controls" id="controlsBar" data-button-layout="${escapeHtml(buttonLayout)}">
      <button class="btn active" id="btnCampaign" type="button">Campaign</button>
      <button class="btn" id="btnEndless" type="button">Bus Run</button>
      <button class="btn" id="btnReset" type="button">Reset</button>
      <button class="btn accent" id="btnNext" type="button">Next</button>
      <button class="btn" id="btnMute" type="button">SFX On</button>
    </div>

    <div class="overlay" id="overlay">
      <div class="card">
        <h2 id="ovTitle">Fortress Smashed!</h2>
        <p id="ovSub">Clean flight and crisp demolition.</p>
        <div class="card-stats">
          <div class="stat-box"><div class="k">Score</div><div class="v" id="ovScore">0</div></div>
          <div class="stat-box"><div class="k">Best</div><div class="v" id="ovBest">0</div></div>
        </div>
        <div class="card-actions">
          <button class="btn" id="ovRetry" type="button">Replay</button>
          <button class="btn accent" id="ovPrimary" type="button">Next Stage</button>
        </div>
      </div>
    </div>
  </div>
</div>

<script>
(function () {
  'use strict';

  var BOOT = ${configJson};
  var PP = window.PocketPlay || null;
  var memStore = Object.create(null);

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

  function toast(msg) {
    try {
      if (PP && typeof PP.toast === 'function') PP.toast(msg);
    } catch (_) {}
  }

  async function loadStats() {
    try {
      if (PP && PP.storage && typeof PP.storage.get === 'function') {
        var saved = await PP.storage.get('flapSlingStats');
        if (saved && typeof saved === 'object') return saved;
      }
    } catch (e) {
      reportErr(e);
    }
    return memStore.flapSlingStats || { bestScore: 0, bestStage: 1, endlessBest: 0 };
  }

  async function saveStats(next) {
    memStore.flapSlingStats = next;
    try {
      if (PP && PP.storage && typeof PP.storage.set === 'function') {
        await PP.storage.set('flapSlingStats', next);
      }
    } catch (e) {
      reportErr(e);
    }
  }

  applyRuntimeOverrides();

  // Procedural WebAudio Engine
  var audioCtx = null;
  var muted = false;
  var lastCreakTime = 0;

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

  function sfxCreak(ratio) {
    var ctx = ensureAudio();
    if (!ctx) return;
    var now = ctx.currentTime;
    if (now - lastCreakTime < 0.09) return;
    lastCreakTime = now;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110 + ratio * 150, now);
    osc.frequency.exponentialRampToValueAtTime(150 + ratio * 180, now + 0.05);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  function sfxLaunch() {
    var ctx = ensureAudio();
    if (!ctx) return;
    var now = ctx.currentTime;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  function sfxFlap() {
    var ctx = ensureAudio();
    if (!ctx) return;
    var now = ctx.currentTime;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.09);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  function sfxGlass() {
    var ctx = ensureAudio();
    if (!ctx) return;
    var now = ctx.currentTime;
    var freqs = [1480, 2120, 2890];
    for (var i = 0; i < freqs.length; i++) {
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freqs[i] + Math.random() * 220, now + i * 0.015);
      gain.gain.setValueAtTime(0.06, now + i * 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13 + i * 0.02);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.015);
      osc.stop(now + 0.16 + i * 0.02);
    }
  }

  function sfxWood() {
    var ctx = ensureAudio();
    if (!ctx) return;
    var now = ctx.currentTime;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.09);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  function sfxStone() {
    var ctx = ensureAudio();
    if (!ctx) return;
    var now = ctx.currentTime;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  function sfxSlimePop() {
    var ctx = ensureAudio();
    if (!ctx) return;
    var now = ctx.currentTime;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(290, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.11);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  function sfxVictory() {
    var ctx = ensureAudio();
    if (!ctx) return;
    var now = ctx.currentTime;
    var notes = [523.25, 659.25, 783.99, 1046.5];
    for (var i = 0; i < notes.length; i++) {
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(notes[i], now + i * 0.085);
      gain.gain.setValueAtTime(0.1, now + i * 0.085);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.085 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.085);
      osc.stop(now + i * 0.085 + 0.27);
    }
  }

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

  // Handcrafted 5 Stages + Procedural Stage 6+
  function makeBlock(x, y, w, h, mat) {
    var m = MAT[mat];
    return {
      x: x,
      y: y,
      w: w,
      h: h,
      vx: 0,
      vy: 0,
      angle: 0,
      angVel: 0,
      mat: mat,
      hp: m.hp,
      maxHp: m.hp,
      mass: m.mass,
      alive: true
    };
  }

  function makeSlime(x, y, r) {
    return {
      x: x,
      y: y,
      vx: 0,
      vy: 0,
      r: r || 17,
      hp: 26,
      alive: true,
      bobOffset: Math.random() * Math.PI * 2,
      hue: Math.random() < 0.5 ? '#34d399' : '#a3e635'
    };
  }

  function makePillar(x, gapY, gapH, w) {
    return {
      x: x,
      gapY: gapY,
      gapH: gapH,
      w: w || 34,
      passed: false
    };
  }

  function buildStage(num) {
    blocks = [];
    slimes = [];
    pillars = [];
    rings = [];
    particles = [];
    popups = [];
    birdsLeft = 3;
    maxFlaps = 8;
    combo = 0;
    comboTimer = 0;
    camX = 0;
    stageWidth = 1120;

    if (num === 1) {
      // Stage 1: Glass Outpost
      pillars.push(makePillar(440, 260, 170, 32));
      var bx = 760;
      blocks.push(makeBlock(bx, GROUND_Y - 76, 22, 76, 'wood'));
      blocks.push(makeBlock(bx + 110, GROUND_Y - 76, 22, 76, 'wood'));
      blocks.push(makeBlock(bx - 6, GROUND_Y - 96, 144, 20, 'glass'));
      blocks.push(makeBlock(bx + 16, GROUND_Y - 156, 20, 60, 'glass'));
      blocks.push(makeBlock(bx + 96, GROUND_Y - 156, 20, 60, 'glass'));
      blocks.push(makeBlock(bx + 10, GROUND_Y - 174, 112, 18, 'wood'));
      slimes.push(makeSlime(bx + 66, GROUND_Y - 18, 18));
      slimes.push(makeSlime(bx + 66, GROUND_Y - 114, 16));
    } else if (num === 2) {
      // Stage 2: Twin Timber Towers
      pillars.push(makePillar(390, 235, 162, 32));
      pillars.push(makePillar(585, 295, 162, 32));
      var t1 = 760;
      var t2 = 910;
      blocks.push(makeBlock(t1, GROUND_Y - 82, 20, 82, 'wood'));
      blocks.push(makeBlock(t1 + 78, GROUND_Y - 82, 20, 82, 'wood'));
      blocks.push(makeBlock(t1 - 4, GROUND_Y - 102, 106, 20, 'wood'));
      blocks.push(makeBlock(t1 + 12, GROUND_Y - 158, 18, 56, 'glass'));
      blocks.push(makeBlock(t1 + 68, GROUND_Y - 158, 18, 56, 'glass'));
      blocks.push(makeBlock(t1 + 6, GROUND_Y - 176, 86, 18, 'glass'));
      slimes.push(makeSlime(t1 + 49, GROUND_Y - 18, 17));
      slimes.push(makeSlime(t1 + 49, GROUND_Y - 120, 16));

      blocks.push(makeBlock(t2, GROUND_Y - 92, 22, 92, 'stone'));
      blocks.push(makeBlock(t2 + 76, GROUND_Y - 92, 22, 92, 'wood'));
      blocks.push(makeBlock(t2 - 4, GROUND_Y - 112, 106, 20, 'wood'));
      slimes.push(makeSlime(t2 + 48, GROUND_Y - 18, 18));
    } else if (num === 3) {
      // Stage 3: Stone Bastion
      pillars.push(makePillar(415, 210, 154, 34));
      pillars.push(makePillar(600, 315, 154, 34));
      var cx = 775;
      blocks.push(makeBlock(cx, GROUND_Y - 90, 24, 90, 'stone'));
      blocks.push(makeBlock(cx + 88, GROUND_Y - 90, 24, 90, 'glass'));
      blocks.push(makeBlock(cx + 176, GROUND_Y - 90, 24, 90, 'stone'));
      blocks.push(makeBlock(cx - 4, GROUND_Y - 110, 118, 20, 'wood'));
      blocks.push(makeBlock(cx + 92, GROUND_Y - 110, 112, 20, 'wood'));
      blocks.push(makeBlock(cx + 28, GROUND_Y - 182, 20, 72, 'glass'));
      blocks.push(makeBlock(cx + 150, GROUND_Y - 182, 20, 72, 'glass'));
      blocks.push(makeBlock(cx + 22, GROUND_Y - 202, 154, 20, 'stone'));
      slimes.push(makeSlime(cx + 56, GROUND_Y - 18, 17));
      slimes.push(makeSlime(cx + 144, GROUND_Y - 18, 17));
      slimes.push(makeSlime(cx + 98, GROUND_Y - 128, 16));
      slimes.push(makeSlime(cx + 98, GROUND_Y - 220, 16));
    } else if (num === 4) {
      // Stage 4: Sky Bridge Citadel
      stageWidth = 1220;
      pillars.push(makePillar(375, 290, 152, 34));
      pillars.push(makePillar(555, 200, 152, 34));
      var sx = 760;
      blocks.push(makeBlock(sx, GROUND_Y - 84, 24, 84, 'stone'));
      blocks.push(makeBlock(sx + 102, GROUND_Y - 84, 24, 84, 'stone'));
      blocks.push(makeBlock(sx + 204, GROUND_Y - 84, 24, 84, 'stone'));
      blocks.push(makeBlock(sx - 4, GROUND_Y - 104, 236, 20, 'wood'));
      blocks.push(makeBlock(sx + 18, GROUND_Y - 178, 20, 74, 'wood'));
      blocks.push(makeBlock(sx + 104, GROUND_Y - 178, 20, 74, 'glass'));
      blocks.push(makeBlock(sx + 190, GROUND_Y - 178, 20, 74, 'wood'));
      blocks.push(makeBlock(sx + 12, GROUND_Y - 198, 204, 20, 'glass'));
      blocks.push(makeBlock(sx + 60, GROUND_Y - 258, 20, 60, 'glass'));
      blocks.push(makeBlock(sx + 148, GROUND_Y - 258, 20, 60, 'glass'));
      blocks.push(makeBlock(sx + 54, GROUND_Y - 278, 120, 20, 'wood'));
      slimes.push(makeSlime(sx + 63, GROUND_Y - 18, 17));
      slimes.push(makeSlime(sx + 164, GROUND_Y - 18, 17));
      slimes.push(makeSlime(sx + 114, GROUND_Y - 216, 16));
      slimes.push(makeSlime(sx + 114, GROUND_Y - 296, 17));
    } else if (num === 5) {
      // Stage 5: Grand Obsidian Keep
      stageWidth = 1280;
      pillars.push(makePillar(370, 225, 148, 34));
      pillars.push(makePillar(555, 305, 148, 34));
      var kx = 760;
      blocks.push(makeBlock(kx, GROUND_Y - 94, 24, 94, 'stone'));
      blocks.push(makeBlock(kx + 84, GROUND_Y - 94, 20, 94, 'wood'));
      blocks.push(makeBlock(kx + 168, GROUND_Y - 94, 20, 94, 'wood'));
      blocks.push(makeBlock(kx + 252, GROUND_Y - 94, 24, 94, 'stone'));
      blocks.push(makeBlock(kx - 4, GROUND_Y - 114, 140, 20, 'stone'));
      blocks.push(makeBlock(kx + 142, GROUND_Y - 114, 140, 20, 'stone'));
      blocks.push(makeBlock(kx + 32, GROUND_Y - 190, 22, 76, 'glass'));
      blocks.push(makeBlock(kx + 128, GROUND_Y - 190, 22, 76, 'wood'));
      blocks.push(makeBlock(kx + 224, GROUND_Y - 190, 22, 76, 'glass'));
      blocks.push(makeBlock(kx + 26, GROUND_Y - 210, 226, 20, 'wood'));
      blocks.push(makeBlock(kx + 76, GROUND_Y - 274, 20, 64, 'glass'));
      blocks.push(makeBlock(kx + 180, GROUND_Y - 274, 20, 64, 'glass'));
      blocks.push(makeBlock(kx + 70, GROUND_Y - 294, 136, 20, 'stone'));
      slimes.push(makeSlime(kx + 52, GROUND_Y - 18, 17));
      slimes.push(makeSlime(kx + 136, GROUND_Y - 18, 18));
      slimes.push(makeSlime(kx + 220, GROUND_Y - 18, 17));
      slimes.push(makeSlime(kx + 138, GROUND_Y - 228, 17));
      slimes.push(makeSlime(kx + 138, GROUND_Y - 312, 18));
    } else {
      // Procedural Fortress for Stage 6+
      stageWidth = 1280;
      var seed = num * 2654435761;
      function rand() {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      }
      var pCount = 2 + (num % 2);
      for (var p = 0; p < pCount; p++) {
        pillars.push(makePillar(365 + p * 165, 195 + rand() * 130, 146, 34));
      }
      var cols = 3 + (num % 2);
      var baseX = 760;
      var colGap = 86;
      var mats = ['glass', 'wood', 'stone'];
      for (var c = 0; c < cols; c++) {
        var bxP = baseX + c * colGap;
        var mat1 = mats[Math.floor(rand() * 3)];
        blocks.push(makeBlock(bxP, GROUND_Y - 88, 22, 88, mat1));
        if (c < cols - 1) {
          blocks.push(makeBlock(bxP - 2, GROUND_Y - 108, colGap + 26, 20, mats[Math.floor(rand() * 3)]));
          slimes.push(makeSlime(bxP + colGap * 0.55, GROUND_Y - 18, 17));
        }
      }
      // Second tier
      for (var c2 = 0; c2 < cols - 1; c2++) {
        var tx = baseX + 20 + c2 * colGap;
        blocks.push(makeBlock(tx, GROUND_Y - 178, 20, 70, mats[Math.floor(rand() * 2)]));
        blocks.push(makeBlock(tx + 54, GROUND_Y - 178, 20, 70, mats[Math.floor(rand() * 2)]));
        blocks.push(makeBlock(tx - 4, GROUND_Y - 198, 82, 20, mats[Math.floor(rand() * 3)]));
        slimes.push(makeSlime(tx + 37, GROUND_Y - 126, 16));
      }
    }

    resetBirdOnSling();
    updateHud();
    showHint('Stage ' + num + ': Pull back the sling, launch, then tap / Space to FLAP!');
  }

  function startEndless() {
    blocks = [];
    slimes = [];
    pillars = [];
    rings = [];
    particles = [];
    popups = [];
    score = 0;
    combo = 0;
    comboTimer = 0;
    camX = 0;
    endlessGatesCleared = 0;
    endlessNextX = 430;
    birdsLeft = 1;
    maxFlaps = 999;
    spawnEndlessChunks(1600);
    resetBirdOnSling();
    updateHud();
    showHint('Bus Run: Sling into the sky, tap to FLAP through pillars & smash towers!');
  }

  function spawnEndlessChunks(untilX) {
    while (endlessNextX < untilX) {
      var gapY = 175 + Math.random() * 165;
      var gapH = Math.max(136, 176 - endlessGatesCleared * 1.4);
      pillars.push(makePillar(endlessNextX, gapY, gapH, 34));
      rings.push({ x: endlessNextX + 17, y: gapY, r: 22, collected: false });

      // Mini destructible tower between gates
      var tx = endlessNextX + 150;
      var towerMat = Math.random() < 0.55 ? 'glass' : 'wood';
      blocks.push(makeBlock(tx, GROUND_Y - 68, 18, 68, towerMat));
      blocks.push(makeBlock(tx + 52, GROUND_Y - 68, 18, 68, towerMat));
      blocks.push(makeBlock(tx - 4, GROUND_Y - 86, 78, 18, 'glass'));
      slimes.push(makeSlime(tx + 35, GROUND_Y - 17, 16));

      endlessNextX += 310;
    }
  }

  function resetBirdOnSling() {
    bird.x = SLING_X;
    bird.y = SLING_Y;
    bird.vx = 0;
    bird.vy = 0;
    bird.angle = 0;
    bird.wingPhase = 0;
    bird.trail = [];
    bird.hitCount = 0;
    flapsLeft = mode === 'endless' ? 99 : maxFlaps;
    phase = 'aim';
    settleTimer = 0;
    hideOverlay();
    updateHud();
  }

  function showHint(text) {
    elHint.textContent = text;
    elHint.style.opacity = '1';
  }

  function hideHint() {
    elHint.style.opacity = '0';
  }

  function showOverlay(titleText, subText, primaryText, isWin) {
    elOvTitle.textContent = titleText;
    elOvSub.textContent = subText;
    elOvScore.textContent = String(score);
    elOvBest.textContent = String(mode === 'endless' ? stats.endlessBest : stats.bestScore);
    ovPrimary.textContent = primaryText;
    ovPrimary.dataset.action = isWin ? 'next' : 'retry';
    elOverlay.classList.add('show');
  }

  function hideOverlay() {
    elOverlay.classList.remove('show');
  }

  function updateHud() {
    elStageLabel.textContent = mode === 'endless' ? 'GATES' : 'STAGE';
    elStageVal.textContent = String(mode === 'endless' ? endlessGatesCleared : stage);
    elScoreVal.textContent = String(score);
    elBestVal.textContent = String(mode === 'endless' ? stats.endlessBest : stats.bestScore);
    elBirdsPill.style.display = mode === 'endless' ? 'none' : 'inline-flex';
    elBirdsVal.textContent = String(birdsLeft);
    elFlapsVal.textContent = mode === 'endless' ? 'INF' : String(flapsLeft);
    btnCampaign.classList.toggle('active', mode === 'campaign');
    btnEndless.classList.toggle('active', mode === 'endless');
    btnNext.style.display = mode === 'campaign' ? 'inline-block' : 'none';
  }

  function addScore(pts, x, y, label) {
    combo += 1;
    comboTimer = 1.6;
    var mult = Math.min(4, 1 + Math.floor((combo - 1) / 2));
    var total = pts * mult;
    score += total;
    var txt = '+' + total + (label ? ' ' + label : '') + (mult > 1 ? ' x' + mult : '');
    popups.push({ x: x, y: y, vy: -52, text: txt, life: 1.0, maxLife: 1.0, color: mult > 1 ? '#fde047' : '#ffffff' });

    var dirty = false;
    if (mode === 'campaign' && score > stats.bestScore) {
      stats.bestScore = score;
      dirty = true;
    } else if (mode === 'endless' && score > stats.endlessBest) {
      stats.endlessBest = score;
      dirty = true;
    }
    if (dirty) saveStats(stats);
    updateHud();
  }

  function spawnParticles(x, y, color, count, speed, shape) {
    for (var i = 0; i < count; i++) {
      var ang = Math.random() * Math.PI * 2;
      var spd = (0.35 + Math.random() * 0.95) * speed;
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        size: 3 + Math.random() * 5,
        color: color,
        life: 0.45 + Math.random() * 0.45,
        maxLife: 0.9,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
        shape: shape || 'square'
      });
    }
  }

  function triggerImpactJuice(strength) {
    if (strength >= 2) {
      hitStop = 0.035; // 35ms crisp micro-freeze
      shakeMag = Math.max(shakeMag, 10);
      haptic('heavy');
    } else {
      shakeMag = Math.max(shakeMag, 5);
      haptic('medium');
    }
  }

  function doFlap() {
    if (phase !== 'flying') return;
    if (mode === 'campaign' && flapsLeft <= 0) return;
    if (mode === 'campaign') flapsLeft -= 1;
    bird.vy = Math.min(bird.vy * 0.2, 0) - 345;
    if (bird.vx < 245) bird.vx = Math.min(285, bird.vx + 45);
    bird.wingPhase = 1.0;
    sfxFlap();
    haptic('light');
    spawnParticles(bird.x - 10, bird.y + 4, BOOT.palette.primary, 6, 130, 'feather');
    updateHud();
  }

  // Coordinate Transforms (Fit WORLD_H nicely above bottom controls on any screen)
  function getScale() {
    return Math.min(viewH / WORLD_H, Math.max(0.55, viewW / 680));
  }

  function getYOffset(scale) {
    var layout = document.documentElement.getAttribute('data-button-layout') || 'bottom';
    var bottomReserve = layout === 'bottom' ? 52 : 6;
    return viewH - bottomReserve - WORLD_H * scale;
  }

  function screenToWorld(sx, sy) {
    var s = getScale();
    var yOffset = getYOffset(s);
    return {
      x: sx / s + camX,
      y: (sy - yOffset) / s
    };
  }

  // Pointer & Keyboard Controls
  canvas.addEventListener('pointerdown', function (ev) {
    ensureAudio();
    var rect = canvas.getBoundingClientRect();
    var pt = screenToWorld(ev.clientX - rect.left, ev.clientY - rect.top);

    if (phase === 'aim') {
      var dist = Math.hypot(pt.x - bird.x, pt.y - bird.y);
      if (dist <= 86 || pt.x < SLING_X + 120) {
        phase = 'dragging';
        dragPointerId = ev.pointerId;
        canvas.setPointerCapture(ev.pointerId);
        hideHint();
        updateDrag(pt.x, pt.y);
      }
    } else if (phase === 'flying') {
      doFlap();
    }
  });

  function updateDrag(wx, wy) {
    var dx = wx - SLING_X;
    var dy = wy - SLING_Y;
    var d = Math.hypot(dx, dy);
    if (d > MAX_PULL) {
      dx = (dx / d) * MAX_PULL;
      dy = (dy / d) * MAX_PULL;
      d = MAX_PULL;
    }
    // Keep bird slightly above ground
    if (SLING_Y + dy > GROUND_Y - 22) {
      dy = GROUND_Y - 22 - SLING_Y;
    }
    bird.x = SLING_X + dx;
    bird.y = SLING_Y + dy;
    if (d > 20) sfxCreak(d / MAX_PULL);
  }

  canvas.addEventListener('pointermove', function (ev) {
    if (phase !== 'dragging' || ev.pointerId !== dragPointerId) return;
    var rect = canvas.getBoundingClientRect();
    var pt = screenToWorld(ev.clientX - rect.left, ev.clientY - rect.top);
    updateDrag(pt.x, pt.y);
  });

  function releaseSling(ev) {
    if (phase !== 'dragging' || (ev && ev.pointerId !== dragPointerId)) return;
    dragPointerId = null;
    var dx = SLING_X - bird.x;
    var dy = SLING_Y - bird.y;
    var pull = Math.hypot(dx, dy);
    if (pull < 16) {
      bird.x = SLING_X;
      bird.y = SLING_Y;
      phase = 'aim';
      return;
    }
    bird.vx = dx * LAUNCH_POWER;
    bird.vy = dy * LAUNCH_POWER;
    if (bird.vx < 160) bird.vx = 160;
    phase = 'flying';
    sfxLaunch();
    haptic('medium');
    spawnParticles(bird.x, bird.y, BOOT.palette.secondary, 10, 170, 'feather');
    if (mode === 'campaign') {
      showHint('Tap anywhere or press Space to FLAP through sky pillars!');
      setTimeout(function () { if (phase === 'flying') hideHint(); }, 1800);
    }
  }

  canvas.addEventListener('pointerup', releaseSling);
  canvas.addEventListener('pointercancel', releaseSling);

  window.addEventListener('keydown', function (ev) {
    if (ev.code === 'Space' || ev.code === 'ArrowUp' || ev.code === 'KeyW') {
      ev.preventDefault();
      ensureAudio();
      if (phase === 'flying') {
        doFlap();
      } else if (phase === 'aim') {
        // Quick keyboard launch at nice arc
        bird.vx = 430;
        bird.vy = -310;
        phase = 'flying';
        sfxLaunch();
        haptic('medium');
        hideHint();
      }
    } else if (ev.code === 'KeyR') {
      if (mode === 'campaign') buildStage(stage);
      else startEndless();
    }
  });

  // UI Buttons
  btnCampaign.addEventListener('click', function () {
    ensureAudio();
    mode = 'campaign';
    score = 0;
    buildStage(stage);
  });

  btnEndless.addEventListener('click', function () {
    ensureAudio();
    mode = 'endless';
    startEndless();
  });

  btnReset.addEventListener('click', function () {
    ensureAudio();
    if (mode === 'campaign') {
      buildStage(stage);
    } else {
      startEndless();
    }
    toast('Stage reset');
  });

  btnNext.addEventListener('click', function () {
    ensureAudio();
    stage += 1;
    if (stage > stats.bestStage) {
      stats.bestStage = stage;
      saveStats(stats);
    }
    buildStage(stage);
  });

  btnMute.addEventListener('click', function () {
    muted = !muted;
    btnMute.textContent = muted ? 'SFX Off' : 'SFX On';
    btnMute.classList.toggle('active', !muted);
  });

  ovRetry.addEventListener('click', function () {
    ensureAudio();
    if (mode === 'campaign') buildStage(stage);
    else startEndless();
  });

  ovPrimary.addEventListener('click', function () {
    ensureAudio();
    if (mode === 'campaign' && ovPrimary.dataset.action === 'next') {
      stage += 1;
      if (stage > stats.bestStage) {
        stats.bestStage = stage;
        saveStats(stats);
      }
      buildStage(stage);
    } else {
      if (mode === 'campaign') buildStage(stage);
      else startEndless();
    }
  });

  // Physics Step
  function damageBlock(b, dmg, ix, iy) {
    if (!b.alive) return;
    b.hp -= dmg;
    b.vx += ix / b.mass;
    b.vy += iy / b.mass;
    b.angVel += ((Math.random() - 0.5) * 4);
    if (b.hp <= 0) {
      b.alive = false;
      var m = MAT[b.mat];
      if (b.mat === 'glass') sfxGlass();
      else if (b.mat === 'wood') sfxWood();
      else sfxStone();
      spawnParticles(b.x + b.w * 0.5, b.y + b.h * 0.5, m.fill, b.mat === 'glass' ? 14 : 11, 240, b.mat === 'glass' ? 'shard' : 'square');
      addScore(m.score, b.x + b.w * 0.5, b.y, b.mat === 'glass' ? 'SHATTER!' : 'SMASH!');
      triggerImpactJuice(b.mat === 'stone' ? 2 : 1);
    } else {
      if (b.mat === 'stone') sfxStone();
      else sfxWood();
      spawnParticles(b.x + b.w * 0.5, b.y + b.h * 0.5, MAT[b.mat].stroke, 4, 120, 'square');
    }
  }

  function popSlime(s) {
    if (!s.alive) return;
    s.alive = false;
    sfxSlimePop();
    spawnParticles(s.x, s.y, s.hue, 18, 260, 'circle');
    spawnParticles(s.x, s.y, '#fef08a', 8, 200, 'shard');
    addScore(400, s.x, s.y - 12, 'SLIME POP!');
    triggerImpactJuice(2);
  }

  function stepPhysics(dt) {
    worldTime += dt;
    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) combo = 0;
    }
    if (shakeMag > 0.1) {
      shakeMag *= Math.pow(0.001, dt);
    } else {
      shakeMag = 0;
    }
    if (bird.wingPhase > 0) {
      bird.wingPhase = Math.max(0, bird.wingPhase - dt * 4.5);
    }

    // Bird flight
    if (phase === 'flying') {
      bird.vy += GRAVITY * dt;
      if (mode === 'endless' && bird.vx < 240) {
        bird.vx += 240 * dt;
      }
      bird.x += bird.vx * dt;
      bird.y += bird.vy * dt;
      bird.angle = Math.atan2(bird.vy, Math.max(80, bird.vx));

      if (bird.trail.length === 0 || Math.hypot(bird.x - bird.trail[bird.trail.length - 1].x, bird.y - bird.trail[bird.trail.length - 1].y) > 9) {
        bird.trail.push({ x: bird.x, y: bird.y });
        if (bird.trail.length > 26) bird.trail.shift();
      }

      // Ceiling soft clamp
      if (bird.y < 24) {
        bird.y = 24;
        if (bird.vy < 0) bird.vy *= -0.35;
      }

      // Ground bounce
      if (bird.y + bird.r >= GROUND_Y) {
        bird.y = GROUND_Y - bird.r;
        if (Math.abs(bird.vy) > 95) {
          bird.vy *= -0.45;
          bird.vx *= 0.72;
          sfxWood();
          spawnParticles(bird.x, GROUND_Y, '#94a3b8', 6, 120, 'circle');
        } else {
          bird.vy = 0;
          bird.vx *= 0.85;
        }
        if (mode === 'endless') {
          endEndlessRun();
          return;
        }
      }

      // Sky-pillar collisions & gate scoring
      for (var p = 0; p < pillars.length; p++) {
        var pil = pillars[p];
        var topH = pil.gapY - pil.gapH * 0.5;
        var botY = pil.gapY + pil.gapH * 0.5;
        if (!pil.passed && bird.x > pil.x + pil.w) {
          pil.passed = true;
          if (mode === 'endless') {
            endlessGatesCleared += 1;
            addScore(100, bird.x, bird.y - 24, 'GATE!');
          } else {
            addScore(60, bird.x, bird.y - 24, 'CLEAN!');
          }
        }
        // Check AABB circle overlap with top or bottom beam
        if (bird.x + bird.r > pil.x && bird.x - bird.r < pil.x + pil.w) {
          if (bird.y - bird.r < topH || bird.y + bird.r > botY) {
            if (mode === 'endless') {
              triggerImpactJuice(2);
              sfxStone();
              spawnParticles(bird.x, bird.y, BOOT.palette.primary, 14, 240, 'feather');
              endEndlessRun();
              return;
            } else {
              // Deflect slightly in campaign so it feels forgiving & fun
              if (bird.y - bird.r < topH) {
                bird.y = topH + bird.r;
                bird.vy = Math.abs(bird.vy) * 0.5 + 80;
              } else {
                bird.y = botY - bird.r;
                bird.vy = -Math.abs(bird.vy) * 0.5 - 80;
              }
              bird.vx *= 0.78;
              sfxStone();
              haptic('light');
              spawnParticles(bird.x, bird.y, '#e2e8f0', 6, 150, 'shard');
            }
          }
        }
      }

      // Endless rings
      for (var rg = 0; rg < rings.length; rg++) {
        var ring = rings[rg];
        if (!ring.collected && Math.hypot(bird.x - ring.x, bird.y - ring.y) < bird.r + ring.r) {
          ring.collected = true;
          sfxFlap();
          addScore(150, ring.x, ring.y, 'RING!');
          spawnParticles(ring.x, ring.y, '#facc15', 10, 170, 'shard');
        }
      }

      // Bird vs Destructible Blocks
      for (var i = 0; i < blocks.length; i++) {
        var b = blocks[i];
        if (!b.alive) continue;
        var nearX = Math.max(b.x, Math.min(bird.x, b.x + b.w));
        var nearY = Math.max(b.y, Math.min(bird.y, b.y + b.h));
        var dx = bird.x - nearX;
        var dy = bird.y - nearY;
        var dist = Math.hypot(dx, dy);
        if (dist < bird.r) {
          var speed = Math.hypot(bird.vx, bird.vy);
          var dmg = Math.max(26, speed * 0.24);
          var impX = bird.vx * 0.55;
          var impY = bird.vy * 0.45 - 60;
          damageBlock(b, dmg, impX, impY);

          // Push bird back slightly unless it obliterated glass
          if (b.alive || b.mat !== 'glass') {
            var nx = dist > 0.001 ? dx / dist : -1;
            var ny = dist > 0.001 ? dy / dist : 0;
            bird.x = nearX + nx * bird.r;
            bird.y = nearY + ny * bird.r;
            bird.vx *= b.mat === 'stone' ? 0.52 : 0.72;
            bird.vy *= 0.65;
          } else {
            bird.vx *= 0.92;
          }
          bird.hitCount += 1;
        }
      }

      // Bird vs Target Slimes
      for (var sIdx = 0; sIdx < slimes.length; sIdx++) {
        var sl = slimes[sIdx];
        if (!sl.alive) continue;
        if (Math.hypot(bird.x - sl.x, bird.y - sl.y) < bird.r + sl.r + 3) {
          popSlime(sl);
          bird.vx *= 0.85;
        }
      }

      // Spawn ahead in endless mode
      if (mode === 'endless') {
        spawnEndlessChunks(bird.x + 1200);
        // Cleanup far behind
        var cullX = camX - 240;
        if (pillars.length > 18) {
          pillars = pillars.filter(function (item) { return item.x > cullX; });
          blocks = blocks.filter(function (item) { return item.alive && item.x > cullX; });
          slimes = slimes.filter(function (item) { return item.alive && item.x > cullX; });
          rings = rings.filter(function (item) { return !item.collected && item.x > cullX; });
        }
      }

      // Check campaign turn end
      if (mode === 'campaign') {
        var spdNow = Math.hypot(bird.vx, bird.vy);
        if (bird.x > stageWidth + 120 || (spdNow < 28 && bird.y + bird.r >= GROUND_Y - 2) || bird.hitCount > 6) {
          phase = 'settling';
          settleTimer = 1.05;
        }
      }
    }

    // Block gravity, collapse & block-to-block / slime crush physics
    for (var bi = 0; bi < blocks.length; bi++) {
      var blk = blocks[bi];
      if (!blk.alive) continue;
      blk.vy += GRAVITY * dt;
      blk.x += blk.vx * dt;
      blk.y += blk.vy * dt;
      blk.vx *= Math.pow(0.22, dt);
      blk.angle += blk.angVel * dt;
      blk.angVel *= Math.pow(0.15, dt);
      blk.angle *= Math.pow(0.3, dt);

      // Ground
      if (blk.y + blk.h >= GROUND_Y) {
        if (blk.vy > 260) {
          damageBlock(blk, (blk.vy - 200) * 0.14, 0, 0);
        }
        blk.y = GROUND_Y - blk.h;
        blk.vy = 0;
        blk.vx *= 0.65;
      }

      // Support from other blocks below
      for (var bj = 0; bj < blocks.length; bj++) {
        if (bi === bj) continue;
        var other = blocks[bj];
        if (!other.alive) continue;
        if (
          blk.x + blk.w - 3 > other.x &&
          blk.x + 3 < other.x + other.w &&
          blk.y + blk.h > other.y &&
          blk.y < other.y + other.h
        ) {
          var overlapY = blk.y + blk.h - other.y;
          if (overlapY > 0 && overlapY < 32 && blk.vy >= 0) {
            if (blk.vy > 220) {
              var crush = (blk.vy - 170) * 0.14 * blk.mass;
              damageBlock(other, crush, blk.vx * 0.3, 0);
              damageBlock(blk, crush * 0.5, 0, 0);
            }
            blk.y = other.y - blk.h;
            blk.vy = 0;
            blk.vx = blk.vx * 0.78 + other.vx * 0.22;
          } else {
            // Horizontal nudge
            var dir = (blk.x + blk.w * 0.5) < (other.x + other.w * 0.5) ? -1 : 1;
            if (Math.abs(blk.vx) > 90) {
              damageBlock(other, Math.abs(blk.vx) * 0.12, blk.vx * 0.5, -20);
            }
            blk.x += dir * 1.5;
            other.vx += -dir * Math.abs(blk.vx) * 0.25;
            blk.vx *= 0.6;
          }
        }
      }

      // Block crushing slimes
      for (var si = 0; si < slimes.length; si++) {
        var target = slimes[si];
        if (!target.alive) continue;
        var nx2 = Math.max(blk.x, Math.min(target.x, blk.x + blk.w));
        var ny2 = Math.max(blk.y, Math.min(target.y, blk.y + blk.h));
        if (Math.hypot(target.x - nx2, target.y - ny2) < target.r) {
          var relSpd = Math.hypot(blk.vx - target.vx, blk.vy - target.vy);
          if (relSpd > 75) {
            popSlime(target);
          }
        }
      }
    }

    // Slime gravity & settling
    for (var sk = 0; sk < slimes.length; sk++) {
      var sm = slimes[sk];
      if (!sm.alive) continue;
      sm.vy += GRAVITY * dt;
      sm.x += sm.vx * dt;
      sm.y += sm.vy * dt;
      if (sm.y + sm.r >= GROUND_Y) {
        if (sm.vy > 260) {
          popSlime(sm);
          continue;
        }
        sm.y = GROUND_Y - sm.r;
        sm.vy = 0;
        sm.vx *= 0.8;
      }
      for (var bl = 0; bl < blocks.length; bl++) {
        var sup = blocks[bl];
        if (!sup.alive) continue;
        if (sm.x > sup.x && sm.x < sup.x + sup.w && sm.y + sm.r >= sup.y && sm.y + sm.r <= sup.y + 22 && sm.vy >= 0) {
          sm.y = sup.y - sm.r;
          sm.vy = 0;
        }
      }
    }

    // Particles & Floating Popups
    for (var pi = particles.length - 1; pi >= 0; pi--) {
      var pt = particles[pi];
      pt.vy += 420 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.rot += pt.vrot * dt;
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(pi, 1);
    }
    for (var ui = popups.length - 1; ui >= 0; ui--) {
      var pop = popups[ui];
      pop.y += pop.vy * dt;
      pop.life -= dt;
      if (pop.life <= 0) popups.splice(ui, 1);
    }

    // Campaign Victory / Next Bird Check
    if (mode === 'campaign' && (phase === 'flying' || phase === 'settling')) {
      var aliveSlimes = 0;
      for (var a = 0; a < slimes.length; a++) {
        if (slimes[a].alive) aliveSlimes += 1;
      }
      if (aliveSlimes === 0) {
        phase = 'won';
        var bonus = Math.max(0, birdsLeft - 1) * 300;
        if (bonus > 0) {
          score += bonus;
          if (score > stats.bestScore) stats.bestScore = score;
        }
        if (stage + 1 > stats.bestStage) stats.bestStage = stage + 1;
        saveStats(stats);
        updateHud();
        sfxVictory();
        haptic('heavy');
        showOverlay(
          'Stage ' + stage + ' Cleared!',
          bonus > 0 ? 'All slimes popped! +' + bonus + ' spare bird bonus.' : 'Every target slime obliterated!',
          'Next Stage',
          true
        );
      } else if (phase === 'settling') {
        settleTimer -= dt;
        if (settleTimer <= 0) {
          birdsLeft -= 1;
          if (birdsLeft > 0) {
            resetBirdOnSling();
          } else {
            phase = 'lost';
            showOverlay(
              'Out of Birds!',
              aliveSlimes + ' sneaky slime' + (aliveSlimes > 1 ? 's' : '') + ' survived. Try a sharper flap arc!',
              'Retry Stage',
              false
            );
          }
        }
      }
    }

    // Smooth Camera Follow
    var s = getScale();
    var visibleWorldW = viewW / s;
    var targetCam = 0;
    if (mode === 'endless') {
      targetCam = Math.max(0, bird.x - visibleWorldW * 0.28);
    } else if (phase === 'flying' || phase === 'settling') {
      targetCam = Math.max(0, Math.min(stageWidth - visibleWorldW, bird.x - visibleWorldW * 0.35));
    } else {
      targetCam = 0;
    }
    camX += (targetCam - camX) * Math.min(1, dt * 6.5);
  }

  function endEndlessRun() {
    phase = 'lost';
    if (score > stats.endlessBest) {
      stats.endlessBest = score;
      saveStats(stats);
    }
    updateHud();
    showOverlay(
      'Bus Run Over!',
      'You cleared ' + endlessGatesCleared + ' sky gates and racked up ' + score + ' pts.',
      'Fly Again',
      false
    );
  }

  // Rendering
  function draw() {
    var pal = BOOT.palette;
    var isLight = pal.mode === 'light';

    // Sky Backdrop
    var grad = ctx.createLinearGradient(0, 0, 0, viewH);
    grad.addColorStop(0, pal.bg);
    grad.addColorStop(1, pal.surface);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);

    // Subtle Stars / Clouds Parallax
    ctx.save();
    ctx.fillStyle = isLight ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.14)';
    for (var st = 0; st < 28; st++) {
      var sx = ((st * 137 - camX * 0.12) % (viewW + 80) + (viewW + 80)) % (viewW + 80) - 40;
      var sy = 36 + ((st * 73) % Math.max(120, viewH * 0.55));
      ctx.beginPath();
      ctx.arc(sx, sy, (st % 3) + 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    var s = getScale();
    var yOffset = getYOffset(s);
    var shakeX = shakeMag > 0 ? (Math.random() - 0.5) * shakeMag * 2 : 0;
    var shakeY = shakeMag > 0 ? (Math.random() - 0.5) * shakeMag * 2 : 0;

    ctx.save();
    ctx.translate(shakeX, yOffset + shakeY);
    ctx.scale(s, s);
    ctx.translate(-camX, 0);

    // Parallax Distant Hills
    ctx.fillStyle = isLight ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.045)';
    var hillStart = Math.floor(camX / 260) * 260 - 260;
    for (var hx = hillStart; hx < camX + viewW / s + 360; hx += 260) {
      ctx.beginPath();
      ctx.arc(hx + 130, GROUND_Y + 30, 170, Math.PI, 0);
      ctx.fill();
    }

    // Ground Strip
    var groundLeft = camX - 100;
    var groundW = viewW / s + 220;
    ctx.fillStyle = isLight ? '#cbd5e1' : '#1e293b';
    ctx.fillRect(groundLeft, GROUND_Y, groundW, WORLD_H - GROUND_Y + 320);
    ctx.fillStyle = pal.primary;
    ctx.fillRect(groundLeft, GROUND_Y, groundW, 5);

    // Sky-Pillars
    for (var pi = 0; pi < pillars.length; pi++) {
      var pil = pillars[pi];
      var topH = pil.gapY - pil.gapH * 0.5;
      var botY = pil.gapY + pil.gapH * 0.5;
      var beamFill = isLight ? 'rgba(30,41,59,0.22)' : 'rgba(148,163,184,0.24)';
      ctx.fillStyle = beamFill;
      ctx.strokeStyle = pal.secondary;
      ctx.lineWidth = 2;

      // Top beam
      ctx.fillRect(pil.x, -800, pil.w, topH + 800);
      ctx.strokeRect(pil.x, -800, pil.w, topH + 800);
      ctx.fillStyle = pal.secondary;
      ctx.fillRect(pil.x - 4, topH - 10, pil.w + 8, 10);

      // Bottom beam
      ctx.fillStyle = beamFill;
      ctx.fillRect(pil.x, botY, pil.w, GROUND_Y - botY);
      ctx.strokeRect(pil.x, botY, pil.w, GROUND_Y - botY);
      ctx.fillStyle = pal.secondary;
      ctx.fillRect(pil.x - 4, botY, pil.w + 8, 10);
    }

    // Golden Rings in Endless Mode
    for (var ri = 0; ri < rings.length; ri++) {
      var rg = rings[ri];
      if (rg.collected) continue;
      ctx.save();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r + Math.sin(worldTime * 5 + ri) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Slingshot Back Fork
    ctx.save();
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(SLING_X, GROUND_Y);
    ctx.lineTo(SLING_X, SLING_Y + 26);
    ctx.lineTo(SLING_X - 15, SLING_Y - 6);
    ctx.stroke();
    ctx.restore();

    // Rubber Band Back Strand
    if (phase === 'aim' || phase === 'dragging') {
      var pullRatio = Math.min(1, Math.hypot(bird.x - SLING_X, bird.y - SLING_Y) / MAX_PULL);
      ctx.strokeStyle = pullRatio > 0.72 ? '#f43f5e' : pal.primary;
      ctx.lineWidth = 5 - pullRatio * 1.5;
      ctx.beginPath();
      ctx.moveTo(SLING_X - 15, SLING_Y - 4);
      ctx.lineTo(bird.x, bird.y);
      ctx.stroke();
    }

    // Live Trajectory Preview Arc while Dragging
    if (phase === 'dragging') {
      var ldx = SLING_X - bird.x;
      var ldy = SLING_Y - bird.y;
      if (Math.hypot(ldx, ldy) >= 16) {
        var pvx = Math.max(160, ldx * LAUNCH_POWER);
        var pvy = ldy * LAUNCH_POWER;
        for (var dot = 1; dot <= 14; dot++) {
          var t = dot * 0.055;
          var px = bird.x + pvx * t;
          var py = bird.y + pvy * t + 0.5 * GRAVITY * t * t;
          if (py > GROUND_Y) break;
          ctx.fillStyle = pal.primary;
          ctx.globalAlpha = Math.max(0.14, 1 - dot / 15);
          ctx.beginPath();
          ctx.arc(px, py, 4.2 - dot * 0.18, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }

    // Destructible Blocks
    for (var bi = 0; bi < blocks.length; bi++) {
      var b = blocks[bi];
      if (!b.alive) continue;
      var m = MAT[b.mat];
      var dmgRatio = 1 - b.hp / b.maxHp;
      ctx.save();
      ctx.translate(b.x + b.w * 0.5, b.y + b.h * 0.5);
      ctx.rotate(b.angle);
      ctx.globalAlpha = b.mat === 'glass' ? 0.78 : 1;
      ctx.fillStyle = m.fill;
      ctx.strokeStyle = m.stroke;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.rect(-b.w * 0.5, -b.h * 0.5, b.w, b.h);
      ctx.fill();
      ctx.stroke();

      // Material detail lines
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      if (b.mat === 'glass') {
        ctx.beginPath();
        ctx.moveTo(-b.w * 0.35, -b.h * 0.35);
        ctx.lineTo(b.w * 0.25, b.h * 0.25);
        ctx.stroke();
      } else if (b.mat === 'wood') {
        ctx.beginPath();
        ctx.moveTo(-b.w * 0.3, -b.h * 0.2);
        ctx.lineTo(b.w * 0.3, -b.h * 0.2);
        ctx.moveTo(-b.w * 0.3, b.h * 0.2);
        ctx.lineTo(b.w * 0.3, b.h * 0.2);
        ctx.stroke();
      }
      // Damage cracks
      if (dmgRatio > 0.25) {
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-b.w * 0.25, -b.h * 0.25);
        ctx.lineTo(0, 0);
        ctx.lineTo(b.w * 0.28, -b.h * 0.12);
        if (dmgRatio > 0.55) {
          ctx.moveTo(0, 0);
          ctx.lineTo(-b.w * 0.15, b.h * 0.3);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // Cheeky Target Slimes
    for (var si = 0; si < slimes.length; si++) {
      var sl = slimes[si];
      if (!sl.alive) continue;
      var sq = Math.sin(worldTime * 5 + sl.bobOffset) * 0.08;
      var panicked = phase === 'flying' && Math.hypot(bird.x - sl.x, bird.y - sl.y) < 160;
      ctx.save();
      ctx.translate(sl.x, sl.y);
      ctx.scale(1 + sq, 1 - sq);
      ctx.fillStyle = sl.hue;
      ctx.strokeStyle = '#064e3b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, sl.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Eyes
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-5, -3, panicked ? 5 : 4, 0, Math.PI * 2);
      ctx.arc(5, -3, panicked ? 5 : 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-5, -3, 2, 0, Math.PI * 2);
      ctx.arc(5, -3, 2, 0, Math.PI * 2);
      ctx.fill();

      // Mouth
      ctx.strokeStyle = '#064e3b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (panicked) {
        ctx.arc(0, 6, 3.5, 0, Math.PI * 2);
      } else {
        ctx.arc(0, 3, 5, 0.15 * Math.PI, 0.85 * Math.PI);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Bird Flight Trail
    for (var ti = 0; ti < bird.trail.length; ti++) {
      var tr = bird.trail[ti];
      ctx.fillStyle = pal.primary;
      ctx.globalAlpha = (ti / bird.trail.length) * 0.45;
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, 2 + (ti / bird.trail.length) * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Glowing Bird Projectile
    ctx.save();
    ctx.translate(bird.x, bird.y);
    ctx.rotate(phase === 'flying' ? Math.max(-0.8, Math.min(0.85, bird.angle)) : 0);

    // Glow halo
    ctx.shadowColor = pal.primary;
    ctx.shadowBlur = 16;
    ctx.fillStyle = pal.primary;
    ctx.beginPath();
    ctx.arc(0, 0, bird.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Belly highlight
    ctx.fillStyle = '#fff7ed';
    ctx.beginPath();
    ctx.arc(2, 5, bird.r * 0.55, 0, Math.PI * 2);
    ctx.fill();

    // Animated Wing
    ctx.save();
    ctx.translate(-3, 1);
    ctx.rotate(-0.35 - bird.wingPhase * 1.15);
    ctx.fillStyle = pal.secondary;
    ctx.beginPath();
    ctx.ellipse(-3, 0, 10, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Beak
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(bird.r - 2, -4);
    ctx.lineTo(bird.r + 10, 1);
    ctx.lineTo(bird.r - 2, 6);
    ctx.closePath();
    ctx.fill();

    // Eye & Fierce Brow
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(6, -5, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(7.5, -5, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(2, -10);
    ctx.lineTo(11, -8);
    ctx.stroke();
    ctx.restore();

    // Slingshot Front Fork & Front Elastic Strand
    if (phase === 'aim' || phase === 'dragging') {
      var pr2 = Math.min(1, Math.hypot(bird.x - SLING_X, bird.y - SLING_Y) / MAX_PULL);
      ctx.strokeStyle = pr2 > 0.72 ? '#f43f5e' : pal.secondary;
      ctx.lineWidth = 5 - pr2 * 1.5;
      ctx.beginPath();
      ctx.moveTo(SLING_X + 14, SLING_Y - 4);
      ctx.lineTo(bird.x, bird.y);
      ctx.stroke();
    }
    ctx.save();
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(SLING_X, SLING_Y + 26);
    ctx.lineTo(SLING_X + 14, SLING_Y - 6);
    ctx.stroke();
    ctx.restore();

    // Particles
    for (var k = 0; k < particles.length; k++) {
      var pa = particles[k];
      ctx.save();
      ctx.translate(pa.x, pa.y);
      ctx.rotate(pa.rot);
      ctx.globalAlpha = Math.max(0, pa.life / pa.maxLife);
      ctx.fillStyle = pa.color;
      if (pa.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, pa.size * 0.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (pa.shape === 'shard') {
        ctx.beginPath();
        ctx.moveTo(0, -pa.size);
        ctx.lineTo(pa.size * 0.8, pa.size * 0.7);
        ctx.lineTo(-pa.size * 0.8, pa.size * 0.5);
        ctx.closePath();
        ctx.fill();
      } else if (pa.shape === 'feather') {
        ctx.beginPath();
        ctx.ellipse(0, 0, pa.size * 1.2, pa.size * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-pa.size * 0.5, -pa.size * 0.5, pa.size, pa.size);
      }
      ctx.restore();
    }

    // Floating Combo Popups
    for (var fi = 0; fi < popups.length; fi++) {
      var fp = popups[fi];
      ctx.save();
      ctx.globalAlpha = Math.max(0, fp.life / fp.maxLife);
      ctx.font = '800 15px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.lineWidth = 4;
      ctx.strokeText(fp.text, fp.x, fp.y);
      ctx.fillStyle = fp.color;
      ctx.fillText(fp.text, fp.x, fp.y);
      ctx.restore();
    }

    ctx.restore();

    // Off-screen Target Indicator for narrow portrait screens
    if (mode === 'campaign' && phase === 'aim') {
      var rightEdgeWorld = camX + viewW / s;
      var hiddenTargets = 0;
      for (var ht = 0; ht < slimes.length; ht++) {
        if (slimes[ht].alive && slimes[ht].x > rightEdgeWorld) hiddenTargets += 1;
      }
      if (hiddenTargets > 0) {
        ctx.save();
        ctx.fillStyle = pal.surface;
        ctx.strokeStyle = pal.primary;
        ctx.lineWidth = 1.5;
        var bx = viewW - 114;
        var by = viewH * 0.5 - 16;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(bx, by, 102, 30, 15) : ctx.rect(bx, by, 102, 30);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = pal.text;
        ctx.font = '700 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(hiddenTargets + ' Slimes ->', bx + 51, by + 19);
        ctx.restore();
      }
    }
  }

  // Main 60fps Loop with Hit-Stop Micro-Freeze
  var lastTs = performance.now();
  function loop(now) {
    var dt = Math.min(0.033, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    if (hitStop > 0) {
      hitStop -= dt;
    } else {
      stepPhysics(dt);
    }
    draw();
    requestAnimationFrame(loop);
  }

  loadStats().then(function (loaded) {
    stats = loaded || stats;
    buildStage(1);
    requestAnimationFrame(loop);
  });
})();
</script>
</body>
</html>`;
}

export function createFlapSlingApp(): ToyApp {
  const now = Date.now();
  const palette = DEFAULT_PALETTE;
  const html = buildFlapSlingHtml({ palette, buttonLayout: 'bottom' });

  return {
    id: 'starter-flapsling',
    slug: 'flapsling',
    category: 'game',
    description:
      'Original Flappy x Angry Birds arcade mashup! Pull the rubber slingshot, flap mid-air through sky-pillars, and obliterate glass, wood, and stone fortresses.',
    isStarter: true,
    isDefaultGame: true,
    pinned: true,
    createdAt: now,
    updatedAt: now,
    currentVersion: 1,
    customization: {
      title: 'FlapSling',
      subtitle: 'Slingshot × Flappy Demolition',
      icon: 'flame',
      badgeColor: palette.primary,
      palette,
      buttonLayout: 'bottom',
      customModes: ['Campaign', 'Bus Run'],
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
        prompt: 'Flagship FlapSling arcade slingshot-flappy destruction game',
        changelog: 'Initial release with 5 handcrafted fortresses, procedural Stage 6+, Endless Bus Run, and WebAudio SFX.',
        skillsUsed: ['arcade-2d', 'physics-sandbox', 'audio-synth', 'mobile-os-ux', 'personal-customizer'],
        html,
        sizeBytes: byteLength(html),
        verificationScore: 100,
      },
    ],
  };
}
