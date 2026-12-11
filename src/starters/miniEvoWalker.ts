import {
  PRESET_PALETTES,
  type ButtonLayout,
  type ThemePalette,
  type ToyApp,
} from '../types/os';
import type { StarterBuildOptions } from './index';

const DEFAULT_PALETTE: ThemePalette = PRESET_PALETTES[2]; // Emerald Pulse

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

export function buildMiniEvoWalkerHtml(options: StarterBuildOptions = {}): string {
  const palette: ThemePalette = options.palette ?? DEFAULT_PALETTE;
  const buttonLayout: ButtonLayout = options.buttonLayout ?? 'bottom';
  const creatorName = (options.creatorName ?? '').trim();
  const customModes = options.customModes ?? [];
  const title = (options.title ?? 'Mini EvoBot').trim() || 'Mini EvoBot';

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
    --shadow: rgba(15, 23, 42, 0.15);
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
    opacity: 0.82;
    padding: 4px 9px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: color-mix(in srgb, var(--surface) 76%, transparent);
  }
  .progress-bar-wrap {
    position: absolute;
    left: 14px;
    right: 14px;
    bottom: calc(68px + env(safe-area-inset-bottom, 0px));
    height: 6px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--surface) 82%, transparent);
    border: 1px solid var(--border);
    overflow: hidden;
    pointer-events: none;
    z-index: 11;
  }
  [data-button-layout="top"] .progress-bar-wrap,
  [data-button-layout="floating-right"] .progress-bar-wrap,
  [data-button-layout="minimal"] .progress-bar-wrap {
    bottom: calc(16px + env(safe-area-inset-bottom, 0px));
  }
  .progress-fill {
    height: 100%;
    width: 0%;
    background: linear-gradient(90deg, var(--primary), var(--secondary));
    transition: width 0.08s linear;
  }
  .controls {
    position: absolute;
    z-index: 20;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 6px;
    padding: 7px 10px;
    background: color-mix(in srgb, var(--surface) 88%, transparent);
    border: 1px solid var(--border);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    box-shadow: 0 8px 24px var(--shadow);
    border-radius: 16px;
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
  }
  [data-button-layout="minimal"] .controls {
    right: 10px;
    bottom: calc(28px + env(safe-area-inset-bottom, 0px));
    padding: 5px 7px;
    gap: 4px;
    opacity: 0.88;
    border-radius: 999px;
  }
  .btn {
    appearance: none;
    border: 1px solid var(--border);
    background: color-mix(in srgb, var(--bg) 55%, var(--surface));
    color: var(--text);
    font-family: inherit;
    font-size: 11px;
    font-weight: 700;
    padding: 7px 10px;
    border-radius: 10px;
    cursor: pointer;
    white-space: nowrap;
    transition: transform 0.08s ease, background 0.15s ease;
  }
  .btn:active {
    transform: scale(0.94);
  }
  .btn.active {
    background: var(--primary);
    color: #061512;
    border-color: transparent;
  }
  .btn.accent {
    background: linear-gradient(135deg, var(--primary), var(--secondary));
    color: #061512;
    border-color: transparent;
  }
</style>
</head>
<body>
<div class="app">
  <div class="stage-wrap" id="stageWrap">
    <canvas id="evoCanvas"></canvas>

    <div class="hud-top">
      <div class="hud-group">
        <div class="pill"><span class="label">GEN</span><span class="val" id="valGen">1</span></div>
        <div class="pill"><span class="label">LIVE</span><span class="val" id="valLive">0.0m</span></div>
        <div class="pill"><span class="label">BEST</span><span class="val sec" id="valBest">0.0m</span></div>
        <div class="pill"><span class="label">FIT</span><span class="val" id="valFit">0</span></div>
      </div>
      <div class="hud-group">
        <div class="pill"><span class="label">POP</span><span class="val" id="valAlive">8/8</span></div>
        ${creatorName ? `<div class="creator-badge" id="creatorBadge">by ${safeCreator}</div>` : '<div class="creator-badge" id="creatorBadge" style="display:none"></div>'}
      </div>
    </div>

    <div class="progress-bar-wrap">
      <div class="progress-fill" id="genProgress"></div>
    </div>

    <div class="controls" id="controlsBar" data-button-layout="${escapeHtml(buttonLayout)}">
      <button class="btn active" data-speed="1" type="button">1x</button>
      <button class="btn" data-speed="3" type="button">3x</button>
      <button class="btn" data-speed="6" type="button">6x</button>
      <button class="btn accent" id="btnNextGen" type="button">Next Gen</button>
      <button class="btn" id="btnReset" type="button">Reset</button>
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

  function toast(msg) {
    try {
      if (PP && typeof PP.toast === 'function') PP.toast(msg);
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

  async function loadEvoRecord() {
    try {
      if (PP && PP.storage && typeof PP.storage.get === 'function') {
        var s = await PP.storage.get('miniEvoBotState');
        if (s && typeof s === 'object') return s;
      }
    } catch (e) {
      reportErr(e);
    }
    return memStore.miniEvoBotState || null;
  }

  async function saveEvoRecord(rec) {
    memStore.miniEvoBotState = rec;
    try {
      if (PP && PP.storage && typeof PP.storage.set === 'function') {
        await PP.storage.set('miniEvoBotState', rec);
      }
    } catch (e) {
      reportErr(e);
    }
  }

  applyRuntimeOverrides();

  // Optional Subtle Record Chime
  var audioCtx = null;
  function chimeRecord() {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') return;
      var now = audioCtx.currentTime;
      var notes = [523.25, 659.25, 783.99];
      for (var i = 0; i < notes.length; i++) {
        var osc = audioCtx.createOscillator();
        var g = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(notes[i], now + i * 0.06);
        g.gain.setValueAtTime(0.04, now + i * 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.18);
        osc.connect(g);
        g.connect(audioCtx.destination);
        osc.start(now + i * 0.06);
        osc.stop(now + i * 0.06 + 0.2);
      }
    } catch (_) {}
  }

  // Canvas & ResizeObserver
  var canvas = document.getElementById('evoCanvas');
  var wrap = document.getElementById('stageWrap');
  var ctx = canvas.getContext('2d');
  var viewW = 800;
  var viewH = 500;

  function resize() {
    var rect = wrap.getBoundingClientRect();
    viewW = Math.max(260, Math.floor(rect.width));
    viewH = Math.max(240, Math.floor(rect.height));
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(resize).observe(wrap);
  }
  window.addEventListener('resize', resize);
  resize();

  // Neuroevolution Architecture (8 inputs -> 6 hidden -> 4 outputs)
  var POP_SIZE = 8;
  var N_IN = 8;
  var N_HID = 6;
  var N_OUT = 4;
  var GENOME_LEN = N_IN * N_HID + N_HID + N_HID * N_OUT + N_OUT + 1; // +1 for oscillator frequency
  var GEN_DURATION = 10.0;
  var PX_PER_METER = 34;

  // Walker Morphology
  var THIGH_LEN = 26;
  var SHIN_LEN = 26;
  var START_X = 0;

  function randNorm() {
    var u = 0;
    var v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  }

  function randomGenome() {
    var g = new Array(GENOME_LEN);
    for (var i = 0; i < GENOME_LEN - 1; i++) {
      g[i] = randNorm() * 0.85;
    }
    g[GENOME_LEN - 1] = 2.6 + Math.random() * 3.0; // gait freq rad/s
    return g;
  }

  function cloneGenome(g) {
    return g.slice();
  }

  function crossoverMutate(parentA, parentB, mutRate, mutScale) {
    var child = new Array(GENOME_LEN);
    for (var i = 0; i < GENOME_LEN; i++) {
      var val = Math.random() < 0.5 ? parentA[i] : parentB[i];
      if (Math.random() < mutRate) {
        val += randNorm() * mutScale;
      }
      child[i] = val;
    }
    child[GENOME_LEN - 1] = Math.max(1.5, Math.min(8.5, child[GENOME_LEN - 1]));
    return child;
  }

  function forwardNet(genome, inputs) {
    var idx = 0;
    var hid = new Array(N_HID);
    for (var h = 0; h < N_HID; h++) {
      var sum = 0;
      for (var i = 0; i < N_IN; i++) {
        sum += inputs[i] * genome[idx++];
      }
      sum += genome[idx++];
      hid[h] = Math.tanh(sum);
    }
    var out = new Array(N_OUT);
    for (var o = 0; o < N_OUT; o++) {
      var s2 = 0;
      for (var h2 = 0; h2 < N_HID; h2++) {
        s2 += hid[h2] * genome[idx++];
      }
      s2 += genome[idx++];
      out[o] = Math.tanh(s2);
    }
    return out;
  }

  function createWalker(genome, index) {
    return {
      index: index,
      genome: genome,
      x: START_X,
      y: 54, // height above ground
      vx: 0,
      vy: 0,
      theta: 0,
      omega: 0,
      phase: 0,
      hL: -0.25,
      vhL: 0,
      kL: 0.35,
      vkL: 0,
      hR: 0.25,
      vhR: 0,
      kR: 0.35,
      vkR: 0,
      contactL: false,
      contactR: false,
      alive: true,
      aliveTime: 0,
      maxX: 0,
      energy: 0,
      fitness: 0,
      lastOut: [0, 0, 0, 0],
      sparks: []
    };
  }

  function getLegKinematics(w, hipAngle, kneeAngle) {
    var hipX = w.x;
    var hipY = w.y;
    var a1 = w.theta + hipAngle;
    var kneeX = hipX + Math.sin(a1) * THIGH_LEN;
    var kneeY = hipY - Math.cos(a1) * THIGH_LEN;
    var a2 = a1 - Math.abs(kneeAngle) * 0.9 - kneeAngle * 0.15;
    var footX = kneeX + Math.sin(a2) * SHIN_LEN;
    var footY = kneeY - Math.cos(a2) * SHIN_LEN;
    return { hipX: hipX, hipY: hipY, kneeX: kneeX, kneeY: kneeY, footX: footX, footY: footY, a1: a1, a2: a2 };
  }

  function stepWalker(w, dt) {
    if (!w.alive) return;

    var freq = w.genome[GENOME_LEN - 1];
    w.phase += freq * dt;

    var inputs = [
      Math.sin(w.phase),
      Math.cos(w.phase),
      Math.sin(w.phase * 2),
      Math.max(-1, Math.min(1, w.theta)),
      Math.max(-1, Math.min(1, w.omega * 0.25)),
      w.contactL ? 1 : -1,
      w.contactR ? 1 : -1,
      Math.max(-1, Math.min(1, (w.y - 44) / 28))
    ];
    var out = forwardNet(w.genome, inputs);
    w.lastOut = out;

    // Target joint angles
    var tHL = out[0] * 0.95;
    var tKL = (out[1] * 0.5 + 0.5) * 1.15;
    var tHR = out[2] * 0.95;
    var tKR = (out[3] * 0.5 + 0.5) * 1.15;

    // PD joint torque actuation
    var kp = 56;
    var kd = 8.5;
    var prevL = getLegKinematics(w, w.hL, w.kL);
    var prevR = getLegKinematics(w, w.hR, w.kR);

    var accHL = (tHL - w.hL) * kp - w.vhL * kd;
    var accKL = (tKL - w.kL) * kp - w.vkL * kd;
    var accHR = (tHR - w.hR) * kp - w.vhR * kd;
    var accKR = (tKR - w.kR) * kp - w.vkR * kd;

    w.vhL = Math.max(-11, Math.min(11, w.vhL + accHL * dt));
    w.vkL = Math.max(-12, Math.min(12, w.vkL + accKL * dt));
    w.vhR = Math.max(-11, Math.min(11, w.vhR + accHR * dt));
    w.vkR = Math.max(-12, Math.min(12, w.vkR + accKR * dt));

    w.hL = Math.max(-1.1, Math.min(1.1, w.hL + w.vhL * dt));
    w.kL = Math.max(0.05, Math.min(1.4, w.kL + w.vkL * dt));
    w.hR = Math.max(-1.1, Math.min(1.1, w.hR + w.vhR * dt));
    w.kR = Math.max(0.05, Math.min(1.4, w.kR + w.vkR * dt));

    w.energy += (Math.abs(accHL) + Math.abs(accHR) + Math.abs(accKL) + Math.abs(accKR)) * dt * 0.0005;

    // Gravity on torso
    var fx = 0;
    var fy = -380;
    var torque = -w.theta * 18 - w.omega * 3.8; // mild upright reflex

    // Ground Contact Spring-Damper + Directional Foot Traction
    var curL = getLegKinematics(w, w.hL, w.kL);
    var curR = getLegKinematics(w, w.hR, w.kR);

    function solveFoot(cur, prev) {
      if (cur.footY <= 0) {
        var pen = -cur.footY;
        var fvx = (cur.footX - prev.footX) / dt;
        var fvy = (cur.footY - prev.footY) / dt;
        var normal = Math.max(0, pen * 95 - fvy * 10);
        fy += normal;
        // Ground friction opposes foot slip -> propels torso opposite to foot backward push!
        var slipForce = -fvx * 22;
        var maxTraction = normal * 1.15;
        if (slipForce > maxTraction) slipForce = maxTraction;
        if (slipForce < -maxTraction) slipForce = -maxTraction;
        fx += slipForce;
        // Lever torque on torso
        var leverX = cur.footX - w.x;
        torque += (leverX * normal * 0.0022) - (w.y * slipForce * 0.0012);
        return true;
      }
      return false;
    }

    w.contactL = solveFoot(curL, prevL);
    w.contactR = solveFoot(curR, prevR);

    // Integrate torso
    w.vx = (w.vx + fx * dt) * Math.pow(0.75, dt);
    w.vy = (w.vy + fy * dt) * Math.pow(0.85, dt);
    w.omega = (w.omega + torque * dt) * Math.pow(0.45, dt);

    w.x += w.vx * dt;
    w.y += w.vy * dt;
    w.theta += w.omega * dt;

    // Floor hard clamp for torso & fall check
    if (w.y < 14 || Math.abs(w.theta) > 1.28) {
      w.y = Math.max(12, w.y);
      w.alive = false;
      w.vx = 0;
      w.vy = 0;
    } else {
      w.aliveTime += dt;
    }

    if (w.x > w.maxX) w.maxX = w.x;
    var distM = w.maxX / PX_PER_METER;
    w.fitness = Math.max(0, distM * 10 + w.aliveTime * 1.4 - w.energy * 0.5);
  }

  // Simulation & Evolution State
  var generation = 1;
  var simSpeed = 1;
  var genTimer = 0;
  var bestEverDist = 0;
  var bestEverFit = 0;
  var bestHistory = [];
  var walkers = [];
  var camX = 0;

  function initPopulation(seedGenome) {
    walkers = [];
    for (var i = 0; i < POP_SIZE; i++) {
      var g = seedGenome && i === 0 ? cloneGenome(seedGenome) : seedGenome ? crossoverMutate(seedGenome, seedGenome, 0.35, 0.3) : randomGenome();
      walkers.push(createWalker(g, i));
    }
    genTimer = 0;
    camX = 0;
    updateHud();
  }

  function evolveNextGen() {
    walkers.sort(function (a, b) { return b.fitness - a.fitness; });
    var champ = walkers[0];
    var runnerUp = walkers[1] || champ;
    var champDist = champ.maxX / PX_PER_METER;

    bestHistory.push(champDist);
    if (bestHistory.length > 24) bestHistory.shift();

    var brokeRecord = false;
    if (champDist > bestEverDist) {
      bestEverDist = champDist;
      brokeRecord = true;
    }
    if (champ.fitness > bestEverFit) {
      bestEverFit = champ.fitness;
    }

    if (brokeRecord && bestEverDist > 1.5) {
      chimeRecord();
      haptic('medium');
      saveEvoRecord({
        generation: generation,
        bestEverDist: bestEverDist,
        bestEverFit: bestEverFit,
        champGenome: champ.genome
      });
    }

    // Build next 8 walkers: 2 elites + 5 mutated offspring + 1 wild explorer
    var nextGenomes = [
      cloneGenome(champ.genome),
      cloneGenome(runnerUp.genome)
    ];
    for (var i = 2; i < POP_SIZE - 1; i++) {
      var pA = walkers[i % 3].genome;
      var pB = walkers[(i + 1) % 4].genome;
      var scale = i < 5 ? 0.28 : 0.55;
      nextGenomes.push(crossoverMutate(pA, pB, 0.34, scale));
    }
    nextGenomes.push(randomGenome());

    generation += 1;
    walkers = [];
    for (var k = 0; k < POP_SIZE; k++) {
      walkers.push(createWalker(nextGenomes[k], k));
    }
    genTimer = 0;
    updateHud();
  }

  // DOM References
  var elGen = document.getElementById('valGen');
  var elLive = document.getElementById('valLive');
  var elBest = document.getElementById('valBest');
  var elFit = document.getElementById('valFit');
  var elAlive = document.getElementById('valAlive');
  var elProg = document.getElementById('genProgress');
  var controlsBar = document.getElementById('controlsBar');
  var btnNextGen = document.getElementById('btnNextGen');
  var btnReset = document.getElementById('btnReset');

  function getLeader() {
    var best = walkers[0];
    for (var i = 1; i < walkers.length; i++) {
      if (walkers[i].fitness > best.fitness) best = walkers[i];
    }
    return best;
  }

  function updateHud() {
    var aliveCount = 0;
    var leader = walkers[0];
    for (var i = 0; i < walkers.length; i++) {
      if (walkers[i].alive) aliveCount += 1;
      if (walkers[i].fitness > leader.fitness) leader = walkers[i];
    }
    var liveDist = leader ? leader.maxX / PX_PER_METER : 0;
    var displayBest = Math.max(bestEverDist, liveDist);
    elGen.textContent = String(generation);
    elLive.textContent = liveDist.toFixed(1) + 'm';
    elBest.textContent = displayBest.toFixed(1) + 'm';
    elFit.textContent = String(Math.round(leader ? leader.fitness : 0));
    elAlive.textContent = aliveCount + '/' + POP_SIZE;
    elProg.style.width = Math.min(100, (genTimer / GEN_DURATION) * 100).toFixed(1) + '%';
  }

  controlsBar.addEventListener('click', function (ev) {
    var t = ev.target;
    if (!t || !t.getAttribute) return;
    var spd = t.getAttribute('data-speed');
    if (spd) {
      simSpeed = parseInt(spd, 10) || 1;
      var btns = controlsBar.querySelectorAll('button[data-speed]');
      for (var i = 0; i < btns.length; i++) {
        btns[i].classList.toggle('active', btns[i].getAttribute('data-speed') === spd);
      }
      haptic('light');
    }
  });

  btnNextGen.addEventListener('click', function () {
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    evolveNextGen();
    haptic('medium');
  });

  btnReset.addEventListener('click', function () {
    generation = 1;
    bestEverDist = 0;
    bestEverFit = 0;
    bestHistory = [];
    saveEvoRecord({ generation: 1, bestEverDist: 0, bestEverFit: 0, champGenome: null });
    initPopulation(null);
    haptic('medium');
    toast('Fresh EvoBot population seeded');
  });

  // Rendering
  function drawWalker(w, groundY, isLeader, pal) {
    var lLeg = getLegKinematics(w, w.hL, w.kL);
    var rLeg = getLegKinematics(w, w.hR, w.kR);
    var ox = viewW * 0.34 - camX;

    function sx(wx) { return ox + wx; }
    function sy(wy) { return groundY - wy; }

    ctx.save();
    ctx.globalAlpha = isLeader ? 1.0 : (w.alive ? 0.24 : 0.1);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Back leg (Right)
    ctx.strokeStyle = isLeader ? pal.secondary : pal.text;
    ctx.lineWidth = isLeader ? 6 : 4;
    ctx.beginPath();
    ctx.moveTo(sx(rLeg.hipX), sy(rLeg.hipY));
    ctx.lineTo(sx(rLeg.kneeX), sy(rLeg.kneeY));
    ctx.lineTo(sx(rLeg.footX), sy(rLeg.footY));
    ctx.stroke();

    // Front leg (Left)
    ctx.strokeStyle = isLeader ? pal.primary : pal.text;
    ctx.lineWidth = isLeader ? 6 : 4;
    ctx.beginPath();
    ctx.moveTo(sx(lLeg.hipX), sy(lLeg.hipY));
    ctx.lineTo(sx(lLeg.kneeX), sy(lLeg.kneeY));
    ctx.lineTo(sx(lLeg.footX), sy(lLeg.footY));
    ctx.stroke();

    // Joints & Feet on Leader
    if (isLeader) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx(lLeg.kneeX), sy(lLeg.kneeY), 3.6, 0, Math.PI * 2);
      ctx.arc(sx(rLeg.kneeX), sy(rLeg.kneeY), 3.6, 0, Math.PI * 2);
      ctx.fill();

      if (w.contactL) {
        ctx.fillStyle = pal.primary;
        ctx.beginPath();
        ctx.arc(sx(lLeg.footX), groundY, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (w.contactR) {
        ctx.fillStyle = pal.secondary;
        ctx.beginPath();
        ctx.arc(sx(rLeg.footX), groundY, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Articulated Torso Capsule
    ctx.save();
    ctx.translate(sx(w.x), sy(w.y));
    ctx.rotate(w.theta);
    if (isLeader) {
      ctx.shadowColor = pal.primary;
      ctx.shadowBlur = 16;
    }
    ctx.fillStyle = isLeader ? pal.primary : pal.text;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(-13, -18, 26, 22, 9) : ctx.rect(-13, -18, 26, 22);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Robot Visor Eye
    if (isLeader) {
      ctx.fillStyle = pal.bg;
      ctx.fillRect(2, -13, 9, 6);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(6, -12, 4, 4);
    }
    ctx.restore();
    ctx.restore();
  }

  function drawSparkline(pal) {
    if (bestHistory.length < 2) return;
    var boxW = Math.min(132, viewW * 0.34);
    var boxH = 44;
    var x0 = viewW - boxW - 12;
    var y0 = 64;
    if (document.documentElement.getAttribute('data-button-layout') === 'top') {
      y0 = 114;
    }

    ctx.save();
    ctx.fillStyle = pal.surface;
    ctx.globalAlpha = 0.82;
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x0, y0, boxW, boxH, 10) : ctx.rect(x0, y0, boxW, boxH);
    ctx.fill();
    ctx.stroke();

    ctx.globalAlpha = 1;
    var maxV = Math.max(2, bestEverDist);
    ctx.strokeStyle = pal.primary;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (var i = 0; i < bestHistory.length; i++) {
      var px = x0 + 8 + (i / (bestHistory.length - 1)) * (boxW - 16);
      var py = y0 + boxH - 8 - (bestHistory[i] / maxV) * (boxH - 18);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.fillStyle = pal.text;
    ctx.globalAlpha = 0.65;
    ctx.font = '700 9px sans-serif';
    ctx.fillText('EVOLUTION', x0 + 8, y0 + 12);
    ctx.restore();
  }

  function draw() {
    var pal = BOOT.palette;
    var isLight = pal.mode === 'light';
    var groundY = Math.floor(viewH * 0.7);

    // Sky & subtle lab grid
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, viewW, viewH);

    var ox = viewW * 0.34 - camX;
    var gridStep = PX_PER_METER;
    var startMeter = Math.floor((camX - viewW * 0.4) / gridStep);
    var endMeter = Math.ceil((camX + viewW * 0.9) / gridStep);

    ctx.save();
    ctx.strokeStyle = isLight ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (var m = startMeter; m <= endMeter; m++) {
      var gx = ox + m * gridStep;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, groundY);
      ctx.stroke();
    }
    ctx.restore();

    // Ground Track
    ctx.fillStyle = pal.surface;
    ctx.fillRect(0, groundY, viewW, viewH - groundY);
    ctx.fillStyle = pal.primary;
    ctx.fillRect(0, groundY, viewW, 3);

    // Distance Ruler Markers (0m, 5m, 10m...)
    ctx.save();
    ctx.font = '700 11px monospace';
    ctx.textAlign = 'center';
    for (var dm = startMeter; dm <= endMeter; dm++) {
      if (dm % 2 !== 0) continue;
      var mx = ox + dm * gridStep;
      ctx.fillStyle = isLight ? 'rgba(15,23,42,0.45)' : 'rgba(255,255,255,0.45)';
      ctx.fillRect(mx - 1, groundY + 3, 2, dm % 5 === 0 ? 12 : 6);
      if (dm % 5 === 0 || dm === 0) {
        ctx.fillText(dm + 'm', mx, groundY + 26);
      }
    }

    // All-Time Record Flag
    if (bestEverDist > 0.5) {
      var flagX = ox + bestEverDist * PX_PER_METER;
      ctx.strokeStyle = pal.secondary;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(flagX, groundY);
      ctx.lineTo(flagX, groundY - 68);
      ctx.stroke();
      ctx.fillStyle = pal.secondary;
      ctx.beginPath();
      ctx.moveTo(flagX, groundY - 68);
      ctx.lineTo(flagX + 44, groundY - 58);
      ctx.lineTo(flagX, groundY - 48);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = pal.text;
      ctx.font = '800 10px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('BEST ' + bestEverDist.toFixed(1) + 'm', flagX + 6, groundY - 72);
    }
    ctx.restore();

    // Draw Population Ghosts first, then Highlighted Leader on top
    var leader = getLeader();
    for (var i = 0; i < walkers.length; i++) {
      if (walkers[i] !== leader) {
        drawWalker(walkers[i], groundY, false, pal);
      }
    }
    if (leader) {
      drawWalker(leader, groundY, true, pal);
    }

    drawSparkline(pal);
  }

  // Main Loop with 1x / 3x / 6x Training Speed
  var lastTs = performance.now();
  function loop(now) {
    var realDt = Math.min(0.032, Math.max(0.002, (now - lastTs) / 1000));
    lastTs = now;

    var subDt = 1 / 120;
    var steps = Math.max(1, Math.round((realDt * simSpeed) / subDt));
    for (var s = 0; s < steps; s++) {
      genTimer += subDt;
      var anyAlive = false;
      for (var i = 0; i < walkers.length; i++) {
        stepWalker(walkers[i], subDt);
        if (walkers[i].alive) anyAlive = true;
      }
      if (genTimer >= GEN_DURATION || !anyAlive) {
        evolveNextGen();
        break;
      }
    }

    var leader = getLeader();
    if (leader) {
      camX += (leader.x - camX) * Math.min(1, realDt * 6);
    }
    updateHud();
    draw();
    requestAnimationFrame(loop);
  }

  loadEvoRecord().then(function (saved) {
    if (saved) {
      if (typeof saved.generation === 'number' && saved.generation >= 1) generation = saved.generation;
      if (typeof saved.bestEverDist === 'number') bestEverDist = saved.bestEverDist;
      if (typeof saved.bestEverFit === 'number') bestEverFit = saved.bestEverFit;
      initPopulation(Array.isArray(saved.champGenome) && saved.champGenome.length === GENOME_LEN ? saved.champGenome : null);
    } else {
      initPopulation(null);
    }
    requestAnimationFrame(loop);
  });
})();
</script>
</body>
</html>`;
}

export function createMiniEvoWalkerApp(): ToyApp {
  const now = Date.now();
  const palette = DEFAULT_PALETTE;
  const html = buildMiniEvoWalkerHtml({ palette, buttonLayout: 'bottom' });

  return {
    id: 'starter-mini-evobot',
    slug: 'mini-evobot',
    category: 'ai-sim',
    description:
      'Pocket 2D neuroevolution robotics lab! Watch 8 articulated stick-walkers learn to walk via tiny neural nets with live fitness graphs and 1x / 3x / 6x training speeds.',
    isStarter: true,
    isDefaultGame: false,
    pinned: true,
    createdAt: now,
    updatedAt: now,
    currentVersion: 1,
    customization: {
      title: 'Mini EvoBot',
      subtitle: '2D Neuroevolution Walker',
      icon: 'bot',
      badgeColor: palette.primary,
      palette,
      buttonLayout: 'bottom',
      customModes: ['1x', '3x', '6x'],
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
        prompt: 'Mini EvoBot 2D articulated stick-walker neuroevolution simulator with 8 parallel walkers, neural nets, speed toggle, and live fitness',
        changelog: 'Initial release with 8-walker population, neural PD joint torque actuators, sparkline graph, and speed controls.',
        skillsUsed: ['physics-sandbox', 'mobile-os-ux', 'personal-customizer', 'offline-vault'],
        html,
        sizeBytes: byteLength(html),
        verificationScore: 100,
      },
    ],
  };
}
