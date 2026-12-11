import {
  PRESET_PALETTES,
  type ButtonLayout,
  type ThemePalette,
  type ToyApp,
} from '../types/os';
import type { StarterBuildOptions } from './index';

const DEFAULT_PALETTE: ThemePalette = PRESET_PALETTES[3]; // Vapor Orchid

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

export function buildPocketSynthHtml(options: StarterBuildOptions = {}): string {
  const palette: ThemePalette = options.palette ?? DEFAULT_PALETTE;
  const buttonLayout: ButtonLayout = options.buttonLayout ?? 'bottom';
  const creatorName = (options.creatorName ?? '').trim();
  const customModes = options.customModes ?? [];
  const title = (options.title ?? 'BeatBox 16').trim() || 'BeatBox 16';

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
    --shadow: rgba(0, 0, 0, 0.4);
  }
  [data-theme-mode="light"] {
    --border: rgba(15, 23, 42, 0.14);
    --shadow: rgba(15, 23, 42, 0.14);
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
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    padding: calc(10px + env(safe-area-inset-top, 0px)) 10px calc(10px + env(safe-area-inset-bottom, 0px));
    gap: 8px;
    overflow: hidden;
  }
  [data-button-layout="top"] .controls-bar {
    order: -2;
  }
  [data-button-layout="floating-right"] .controls-bar {
    position: fixed;
    right: 10px;
    top: 50%;
    transform: translateY(-50%);
    flex-direction: column;
    width: 118px;
    z-index: 30;
    box-shadow: 0 12px 28px var(--shadow);
  }
  [data-button-layout="minimal"] .controls-bar {
    padding: 5px 8px;
    gap: 5px;
    opacity: 0.9;
  }
  .top-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-shrink: 0;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .brand h1 {
    margin: 0;
    font-size: 16px;
    font-weight: 800;
    letter-spacing: 0.02em;
    color: var(--primary);
  }
  .creator-badge {
    font-size: 10px;
    opacity: 0.78;
    padding: 3px 8px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: var(--surface);
  }
  .presets-row {
    display: flex;
    gap: 5px;
    flex-wrap: wrap;
    justify-content: flex-end;
  }
  .scope-card {
    position: relative;
    height: 76px;
    min-height: 62px;
    flex-shrink: 0;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 14px;
    overflow: hidden;
    box-shadow: inset 0 2px 10px var(--shadow);
  }
  .scope-card canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
  .scope-tag {
    position: absolute;
    top: 6px;
    left: 10px;
    font-size: 10px;
    font-weight: 700;
    opacity: 0.65;
    letter-spacing: 0.06em;
    pointer-events: none;
  }
  .scope-bpm {
    position: absolute;
    top: 6px;
    right: 10px;
    font-size: 11px;
    font-weight: 800;
    color: var(--primary);
    font-variant-numeric: tabular-nums;
    pointer-events: none;
  }
  .seq-card {
    flex: 1;
    min-height: 0;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 8px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 5px;
    overflow: hidden;
  }
  .step-nums {
    display: grid;
    grid-template-columns: 44px repeat(16, minmax(0, 1fr));
    gap: 3px;
    align-items: center;
    font-size: 9px;
    font-weight: 700;
    opacity: 0.6;
    text-align: center;
    flex-shrink: 0;
  }
  .step-num.now {
    color: var(--primary);
    opacity: 1;
    transform: scale(1.15);
  }
  .track-row {
    flex: 1;
    min-height: 24px;
    display: grid;
    grid-template-columns: 44px repeat(16, minmax(0, 1fr));
    gap: 3px;
    align-items: stretch;
  }
  .track-label {
    font-size: 10px;
    font-weight: 800;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 8px;
    background: color-mix(in srgb, var(--bg) 60%, var(--surface));
    border: 1px solid var(--border);
    cursor: pointer;
    user-select: none;
    padding: 0 2px;
    text-align: center;
  }
  .track-label.muted {
    opacity: 0.35;
    text-decoration: line-through;
  }
  .step-cell {
    border: 1px solid var(--border);
    border-radius: 6px;
    background: color-mix(in srgb, var(--bg) 72%, var(--surface));
    cursor: pointer;
    padding: 0;
    position: relative;
    transition: transform 0.08s ease, background 0.1s ease, box-shadow 0.1s ease;
  }
  .step-cell.beat-group {
    background: color-mix(in srgb, var(--bg) 52%, var(--surface));
  }
  .step-cell.on {
    background: var(--track-color, var(--primary));
    border-color: transparent;
    box-shadow: 0 0 10px color-mix(in srgb, var(--track-color, var(--primary)) 55%, transparent);
  }
  .step-cell.playhead {
    box-shadow: inset 0 0 0 2px #ffffff, 0 0 12px var(--primary);
  }
  .step-cell.on.playhead {
    transform: scale(1.06);
    filter: brightness(1.25);
  }
  .controls-bar {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 8px 10px;
  }
  .ctrl-group {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }
  .bpm-wrap {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    font-weight: 700;
  }
  .bpm-wrap input[type="range"] {
    width: 96px;
    accent-color: var(--primary);
    margin: 0;
  }
  .btn {
    appearance: none;
    border: 1px solid var(--border);
    background: color-mix(in srgb, var(--bg) 58%, var(--surface));
    color: var(--text);
    font-family: inherit;
    font-size: 11px;
    font-weight: 700;
    padding: 6px 10px;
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
    color: #0b0f1a;
    border-color: transparent;
  }
  .btn.secondary.active {
    background: var(--secondary);
    color: #0b0f1a;
    border-color: transparent;
  }
  .pads-wrap {
    flex-shrink: 0;
    display: grid;
    grid-template-columns: repeat(8, minmax(0, 1fr));
    gap: 6px;
    height: 76px;
  }
  .pad {
    appearance: none;
    border: 1px solid var(--border);
    border-radius: 12px;
    background: linear-gradient(180deg, color-mix(in srgb, var(--surface) 88%, var(--primary) 12%), var(--surface));
    color: var(--text);
    font-family: inherit;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    cursor: pointer;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    transition: transform 0.06s ease, background 0.08s ease, box-shadow 0.08s ease;
  }
  .pad .note {
    font-size: 13px;
    font-weight: 800;
    color: var(--primary);
  }
  .pad .key {
    font-size: 9px;
    opacity: 0.58;
    font-weight: 700;
  }
  .pad.lit {
    background: linear-gradient(135deg, var(--primary), var(--secondary));
    border-color: transparent;
    transform: scale(0.95);
    box-shadow: 0 0 16px color-mix(in srgb, var(--primary) 70%, transparent);
  }
  .pad.lit .note, .pad.lit .key {
    color: #0b0f1a;
    opacity: 1;
  }
  @media (max-width: 460px) {
    .scope-card { height: 58px; min-height: 52px; }
    .pads-wrap { height: 64px; gap: 4px; }
    .track-row, .step-nums { grid-template-columns: 36px repeat(16, minmax(0, 1fr)); gap: 2px; }
    .track-label { font-size: 9px; }
    .btn { padding: 5px 8px; font-size: 10px; }
    .bpm-wrap input[type="range"] { width: 76px; }
  }
</style>
</head>
<body>
<div class="app">
  <div class="top-header">
    <div class="brand">
      <h1>${safeTitle}</h1>
      ${creatorName ? `<span class="creator-badge" id="creatorBadge">by ${safeCreator}</span>` : '<span class="creator-badge" id="creatorBadge" style="display:none"></span>'}
    </div>
    <div class="presets-row" id="presetsRow">
      <button class="btn active" data-preset="cyberFunk" type="button">Cyber Funk</button>
      <button class="btn" data-preset="lofiStudy" type="button">Lo-Fi Study</button>
      <button class="btn" data-preset="arcadeRush" type="button">Arcade Rush</button>
      <button class="btn" data-preset="ambientDrift" type="button">Ambient Drift</button>
    </div>
  </div>

  <div class="scope-card" id="scopeWrap">
    <canvas id="scopeCanvas"></canvas>
    <div class="scope-tag">LIVE OSCILLOSCOPE</div>
    <div class="scope-bpm" id="bpmReadout">118 BPM</div>
  </div>

  <div class="seq-card" id="seqCard">
    <div class="step-nums" id="stepNums"></div>
    <div id="tracksHost" style="display:flex;flex-direction:column;flex:1;gap:5px;min-height:0;"></div>
  </div>

  <div class="controls-bar" id="controlsBar" data-button-layout="${escapeHtml(buttonLayout)}">
    <div class="ctrl-group">
      <button class="btn active" id="btnPlay" type="button">Play</button>
      <button class="btn secondary" id="btnSwing" type="button">Swing Off</button>
      <button class="btn" id="btnRand" type="button">Groove</button>
      <button class="btn" id="btnClear" type="button">Clear</button>
    </div>
    <label class="bpm-wrap">
      <span>BPM</span>
      <input id="slBpm" type="range" min="70" max="170" step="1" value="118" />
    </label>
  </div>

  <div class="pads-wrap" id="padsWrap"></div>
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

  async function loadBeatState() {
    try {
      if (PP && PP.storage && typeof PP.storage.get === 'function') {
        var s = await PP.storage.get('beatBox16State');
        if (s && typeof s === 'object') return s;
      }
    } catch (e) {
      reportErr(e);
    }
    return memStore.beatBox16State || null;
  }

  async function saveBeatState(st) {
    memStore.beatBox16State = st;
    try {
      if (PP && PP.storage && typeof PP.storage.set === 'function') {
        await PP.storage.set('beatBox16State', st);
      }
    } catch (e) {
      reportErr(e);
    }
  }

  applyRuntimeOverrides();

  var TRACKS = [
    { id: 'kick', label: 'KICK', color: '#f43f5e' },
    { id: 'snare', label: 'SNARE', color: '#fb923c' },
    { id: 'hat', label: 'HAT', color: '#facc15' },
    { id: 'bass', label: 'BASS', color: '#38bdf8' },
    { id: 'lead', label: 'LEAD', color: '#c084fc' }
  ];

  // C Minor / Pentatonic Bass & Lead step melodies
  var BASS_NOTES = [65.41, 65.41, 77.78, 65.41, 87.31, 87.31, 77.78, 98.0, 65.41, 65.41, 116.54, 98.0, 87.31, 77.78, 98.0, 77.78];
  var LEAD_NOTES = [261.63, 311.13, 392.0, 466.16, 523.25, 466.16, 392.0, 349.23, 261.63, 392.0, 523.25, 587.33, 466.16, 392.0, 311.13, 392.0];

  var PRESETS = {
    cyberFunk: {
      name: 'Cyber Funk',
      bpm: 118,
      swing: true,
      grid: [
        [1,0,0,0, 1,0,0,1, 0,0,1,0, 1,0,0,0],
        [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1],
        [1,0,1,1, 1,0,1,0, 1,0,1,1, 1,0,1,1],
        [1,0,0,1, 0,0,1,0, 1,0,0,0, 0,1,0,1],
        [0,0,1,0, 0,1,0,0, 0,0,1,0, 0,0,1,0]
      ]
    },
    lofiStudy: {
      name: 'Lo-Fi Study',
      bpm: 84,
      swing: true,
      grid: [
        [1,0,0,0, 0,0,0,1, 0,0,1,0, 0,0,0,0],
        [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
        [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,1],
        [1,0,0,0, 0,0,1,0, 0,0,1,0, 0,0,0,1],
        [1,0,0,1, 0,0,0,0, 0,1,0,0, 0,0,1,0]
      ]
    },
    arcadeRush: {
      name: 'Arcade Rush',
      bpm: 148,
      swing: false,
      grid: [
        [1,0,0,0, 1,0,0,0, 1,0,0,0, 1,0,1,0],
        [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
        [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1],
        [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
        [1,0,1,1, 0,1,1,0, 1,0,1,1, 0,1,0,1]
      ]
    },
    ambientDrift: {
      name: 'Ambient Drift',
      bpm: 96,
      swing: false,
      grid: [
        [1,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0],
        [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
        [0,0,1,0, 0,0,0,0, 0,0,1,0, 0,0,1,0],
        [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
        [1,0,0,0, 0,1,0,0, 0,0,0,1, 0,0,1,0]
      ]
    }
  };

  var PADS = [
    { note: 'C4', key: 'A', freq: 261.63 },
    { note: 'D4', key: 'S', freq: 293.66 },
    { note: 'Eb4', key: 'D', freq: 311.13 },
    { note: 'F4', key: 'F', freq: 349.23 },
    { note: 'G4', key: 'G', freq: 392.00 },
    { note: 'Ab4', key: 'H', freq: 415.30 },
    { note: 'Bb4', key: 'J', freq: 466.16 },
    { note: 'C5', key: 'K', freq: 523.25 }
  ];

  // State
  var grid = cloneGrid(PRESETS.cyberFunk.grid);
  var mutedTracks = [false, false, false, false, false];
  var activePreset = 'cyberFunk';
  var bpm = 118;
  var swing = true;
  var isPlaying = false;
  var currentStep = 0;
  var visualStep = -1;
  var nextNoteTime = 0;
  var schedTimer = null;

  function cloneGrid(g) {
    return g.map(function (row) { return row.slice(); });
  }

  // WebAudio Engine + AnalyserNode
  var audioCtx = null;
  var masterGain = null;
  var analyser = null;
  var noiseBuf = null;
  var waveData = null;

  function ensureAudio() {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtx) {
        audioCtx = new Ctx();
        masterGain = audioCtx.createGain();
        masterGain.gain.value = 0.72;
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 512;
        waveData = new Uint8Array(analyser.frequencyBinCount);
        masterGain.connect(analyser);
        analyser.connect(audioCtx.destination);

        // Pre-build 0.5s white noise buffer for snare & hi-hat
        var len = Math.floor(audioCtx.sampleRate * 0.5);
        noiseBuf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
        var ch = noiseBuf.getChannelData(0);
        for (var i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return audioCtx;
    } catch (e) {
      reportErr(e);
      return null;
    }
  }

  function trigKick(t) {
    var osc = audioCtx.createOscillator();
    var gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(155, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    gain.gain.setValueAtTime(0.95, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  function trigSnare(t) {
    var src = audioCtx.createBufferSource();
    src.buffer = noiseBuf;
    var filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1700, t);
    var ng = audioCtx.createGain();
    ng.gain.setValueAtTime(0.42, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    src.connect(filter);
    filter.connect(ng);
    ng.connect(masterGain);
    src.start(t);
    src.stop(t + 0.15);

    var osc = audioCtx.createOscillator();
    var bg = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(195, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.08);
    bg.gain.setValueAtTime(0.32, t);
    bg.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(bg);
    bg.connect(masterGain);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  function trigHat(t) {
    var src = audioCtx.createBufferSource();
    src.buffer = noiseBuf;
    var filter = audioCtx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(7200, t);
    var gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.24, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    src.start(t);
    src.stop(t + 0.06);
  }

  function trigBass(t, step) {
    var osc = audioCtx.createOscillator();
    var filter = audioCtx.createBiquadFilter();
    var gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(BASS_NOTES[step % 16], t);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, t);
    filter.frequency.exponentialRampToValueAtTime(110, t + 0.22);
    gain.gain.setValueAtTime(0.46, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    osc.start(t);
    osc.stop(t + 0.28);
  }

  function trigSynthNote(t, freq, dur) {
    var osc1 = audioCtx.createOscillator();
    var osc2 = audioCtx.createOscillator();
    var filter = audioCtx.createBiquadFilter();
    var gain = audioCtx.createGain();
    osc1.type = 'sawtooth';
    osc2.type = 'square';
    osc1.frequency.setValueAtTime(freq, t);
    osc2.frequency.setValueAtTime(freq * 1.005, t);
    filter.type = 'lowpass';
    filter.Q.value = 3.2;
    filter.frequency.setValueAtTime(2400, t);
    filter.frequency.exponentialRampToValueAtTime(480, t + dur);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.22, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + dur + 0.02);
    osc2.stop(t + dur + 0.02);
  }

  function scheduleStep(step, t) {
    if (!audioCtx) return;
    if (!mutedTracks[0] && grid[0][step]) trigKick(t);
    if (!mutedTracks[1] && grid[1][step]) trigSnare(t);
    if (!mutedTracks[2] && grid[2][step]) trigHat(t);
    if (!mutedTracks[3] && grid[3][step]) trigBass(t, step);
    if (!mutedTracks[4] && grid[4][step]) trigSynthNote(t, LEAD_NOTES[step % 16], 0.22);

    var delayMs = Math.max(0, (t - audioCtx.currentTime) * 1000);
    setTimeout(function () {
      if (isPlaying) highlightPlayhead(step);
    }, delayMs);
  }

  function schedulerTick() {
    if (!isPlaying || !audioCtx) return;
    var lookahead = 0.11;
    var base16 = 60 / bpm / 4;
    while (nextNoteTime < audioCtx.currentTime + lookahead) {
      var swingOffset = swing && currentStep % 2 === 1 ? base16 * 0.2 : 0;
      scheduleStep(currentStep, nextNoteTime + swingOffset);
      nextNoteTime += base16;
      currentStep = (currentStep + 1) % 16;
    }
  }

  function startPlayback() {
    var ctx = ensureAudio();
    if (!ctx) return;
    isPlaying = true;
    currentStep = 0;
    nextNoteTime = ctx.currentTime + 0.04;
    if (schedTimer) clearInterval(schedTimer);
    schedTimer = setInterval(schedulerTick, 25);
    btnPlay.textContent = 'Stop';
    btnPlay.classList.add('active');
    haptic('medium');
  }

  function stopPlayback() {
    isPlaying = false;
    if (schedTimer) {
      clearInterval(schedTimer);
      schedTimer = null;
    }
    highlightPlayhead(-1);
    btnPlay.textContent = 'Play';
    btnPlay.classList.remove('active');
  }

  // Build Sequencer Grid DOM
  var elStepNums = document.getElementById('stepNums');
  var elTracksHost = document.getElementById('tracksHost');
  var elPadsWrap = document.getElementById('padsWrap');
  var elBpmReadout = document.getElementById('bpmReadout');
  var elPresetsRow = document.getElementById('presetsRow');
  var slBpm = document.getElementById('slBpm');
  var btnPlay = document.getElementById('btnPlay');
  var btnSwing = document.getElementById('btnSwing');
  var btnRand = document.getElementById('btnRand');
  var btnClear = document.getElementById('btnClear');

  var cellEls = [];
  var numEls = [];

  function buildGridUi() {
    elStepNums.innerHTML = '';
    var spacer = document.createElement('div');
    spacer.textContent = 'STEP';
    elStepNums.appendChild(spacer);
    numEls = [];
    for (var s = 0; s < 16; s++) {
      var nd = document.createElement('div');
      nd.className = 'step-num';
      nd.textContent = String(s + 1);
      elStepNums.appendChild(nd);
      numEls.push(nd);
    }

    elTracksHost.innerHTML = '';
    cellEls = [];
    for (var r = 0; r < TRACKS.length; r++) {
      var tr = TRACKS[r];
      var rowEl = document.createElement('div');
      rowEl.className = 'track-row';
      var lbl = document.createElement('div');
      lbl.className = 'track-label';
      lbl.textContent = tr.label;
      lbl.style.color = tr.color;
      lbl.dataset.row = String(r);
      lbl.addEventListener('click', (function (rowIndex, labelEl) {
        return function () {
          mutedTracks[rowIndex] = !mutedTracks[rowIndex];
          labelEl.classList.toggle('muted', mutedTracks[rowIndex]);
          haptic('light');
        };
      })(r, lbl));
      rowEl.appendChild(lbl);

      var rowCells = [];
      for (var c = 0; c < 16; c++) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'step-cell' + (Math.floor(c / 4) % 2 === 1 ? ' beat-group' : '');
        btn.style.setProperty('--track-color', tr.color);
        btn.setAttribute('aria-label', tr.label + ' step ' + (c + 1));
        btn.addEventListener('click', (function (rowIndex, colIndex) {
          return function () {
            ensureAudio();
            grid[rowIndex][colIndex] = grid[rowIndex][colIndex] ? 0 : 1;
            refreshGridUi();
            persist();
            haptic('light');
          };
        })(r, c));
        rowEl.appendChild(btn);
        rowCells.push(btn);
      }
      cellEls.push(rowCells);
      elTracksHost.appendChild(rowEl);
    }
  }

  function refreshGridUi() {
    for (var r = 0; r < TRACKS.length; r++) {
      for (var c = 0; c < 16; c++) {
        cellEls[r][c].classList.toggle('on', Boolean(grid[r][c]));
      }
    }
    elBpmReadout.textContent = bpm + ' BPM' + (swing ? ' • SWING' : '');
    slBpm.value = String(bpm);
    btnSwing.textContent = swing ? 'Swing On' : 'Swing Off';
    btnSwing.classList.toggle('active', swing);
    var pBtns = elPresetsRow.querySelectorAll('button[data-preset]');
    for (var i = 0; i < pBtns.length; i++) {
      pBtns[i].classList.toggle('active', pBtns[i].getAttribute('data-preset') === activePreset);
    }
  }

  function highlightPlayhead(step) {
    if (visualStep >= 0 && visualStep < 16) {
      numEls[visualStep].classList.remove('now');
      for (var r = 0; r < TRACKS.length; r++) {
        cellEls[r][visualStep].classList.remove('playhead');
      }
    }
    visualStep = step;
    if (step >= 0 && step < 16) {
      numEls[step].classList.add('now');
      for (var r2 = 0; r2 < TRACKS.length; r2++) {
        cellEls[r2][step].classList.add('playhead');
      }
    }
  }

  function persist() {
    saveBeatState({
      grid: grid,
      bpm: bpm,
      swing: swing,
      activePreset: activePreset
    });
  }

  // Playable Bottom Octave Touch Pads
  var padEls = [];
  function triggerPad(idx) {
    var p = PADS[idx];
    if (!p) return;
    var ctx = ensureAudio();
    if (ctx) {
      trigSynthNote(ctx.currentTime, p.freq, 0.34);
    }
    haptic('light');
    var el = padEls[idx];
    if (el) {
      el.classList.add('lit');
      setTimeout(function () { el.classList.remove('lit'); }, 150);
    }
  }

  function buildPadsUi() {
    elPadsWrap.innerHTML = '';
    padEls = [];
    for (var i = 0; i < PADS.length; i++) {
      var p = PADS[i];
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pad';
      btn.innerHTML = '<span class="note">' + p.note + '</span><span class="key">' + p.key + '</span>';
      btn.addEventListener('pointerdown', (function (idx) {
        return function (ev) {
          ev.preventDefault();
          triggerPad(idx);
        };
      })(i));
      elPadsWrap.appendChild(btn);
      padEls.push(btn);
    }
  }

  window.addEventListener('keydown', function (ev) {
    if (ev.repeat) return;
    var k = ev.key.toUpperCase();
    for (var i = 0; i < PADS.length; i++) {
      if (PADS[i].key === k) {
        triggerPad(i);
        return;
      }
    }
    if (ev.code === 'Space') {
      ev.preventDefault();
      if (isPlaying) stopPlayback();
      else startPlayback();
    }
  });

  // Control Listeners
  btnPlay.addEventListener('click', function () {
    if (isPlaying) stopPlayback();
    else startPlayback();
  });

  btnSwing.addEventListener('click', function () {
    swing = !swing;
    refreshGridUi();
    persist();
    haptic('light');
  });

  btnClear.addEventListener('click', function () {
    for (var r = 0; r < TRACKS.length; r++) {
      for (var c = 0; c < 16; c++) grid[r][c] = 0;
    }
    activePreset = '';
    refreshGridUi();
    persist();
    haptic('light');
  });

  btnRand.addEventListener('click', function () {
    ensureAudio();
    for (var c = 0; c < 16; c++) {
      grid[0][c] = c % 4 === 0 || (c % 2 === 1 && Math.random() < 0.22) ? 1 : 0;
      grid[1][c] = c === 4 || c === 12 || Math.random() < 0.12 ? 1 : 0;
      grid[2][c] = c % 2 === 0 || Math.random() < 0.35 ? 1 : 0;
      grid[3][c] = c % 4 === 0 || Math.random() < 0.25 ? 1 : 0;
      grid[4][c] = Math.random() < 0.28 ? 1 : 0;
    }
    activePreset = '';
    refreshGridUi();
    persist();
    haptic('medium');
  });

  slBpm.addEventListener('input', function () {
    bpm = Math.max(70, Math.min(170, parseInt(slBpm.value, 10) || 118));
    refreshGridUi();
    persist();
  });

  elPresetsRow.addEventListener('click', function (ev) {
    var t = ev.target;
    if (!t || !t.getAttribute) return;
    var key = t.getAttribute('data-preset');
    if (!key || !PRESETS[key]) return;
    ensureAudio();
    var pr = PRESETS[key];
    activePreset = key;
    grid = cloneGrid(pr.grid);
    bpm = pr.bpm;
    swing = pr.swing;
    refreshGridUi();
    persist();
    haptic('medium');
  });

  // Real-Time AnalyserNode Oscilloscope Canvas
  var scopeCanvas = document.getElementById('scopeCanvas');
  var scopeWrap = document.getElementById('scopeWrap');
  var sctx = scopeCanvas.getContext('2d');
  var sW = 400;
  var sH = 76;
  var idlePhase = 0;

  function resizeScope() {
    var rect = scopeWrap.getBoundingClientRect();
    sW = Math.max(200, Math.floor(rect.width));
    sH = Math.max(48, Math.floor(rect.height));
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    scopeCanvas.width = Math.floor(sW * dpr);
    scopeCanvas.height = Math.floor(sH * dpr);
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(resizeScope).observe(scopeWrap);
  }
  window.addEventListener('resize', resizeScope);
  resizeScope();

  function drawScope() {
    var pal = BOOT.palette;
    sctx.clearRect(0, 0, sW, sH);
    sctx.fillStyle = pal.surface;
    sctx.fillRect(0, 0, sW, sH);

    // Center reference line
    sctx.strokeStyle = pal.mode === 'light' ? 'rgba(15,23,42,0.1)' : 'rgba(255,255,255,0.08)';
    sctx.lineWidth = 1;
    sctx.beginPath();
    sctx.moveTo(0, sH * 0.5);
    sctx.lineTo(sW, sH * 0.5);
    sctx.stroke();

    var grad = sctx.createLinearGradient(0, 0, sW, 0);
    grad.addColorStop(0, pal.primary);
    grad.addColorStop(1, pal.secondary);
    sctx.strokeStyle = grad;
    sctx.lineWidth = 2.4;
    sctx.shadowColor = pal.primary;
    sctx.shadowBlur = 10;
    sctx.beginPath();

    if (analyser && waveData) {
      analyser.getByteTimeDomainData(waveData);
      var slice = sW / waveData.length;
      for (var i = 0; i < waveData.length; i++) {
        var v = (waveData[i] - 128) / 128;
        var y = sH * 0.5 + v * (sH * 0.42);
        if (i === 0) sctx.moveTo(0, y);
        else sctx.lineTo(i * slice, y);
      }
    } else {
      idlePhase += 0.04;
      for (var x = 0; x <= sW; x += 4) {
        var y2 = sH * 0.5 + Math.sin(x * 0.03 + idlePhase) * 6 * Math.sin(x * 0.008);
        if (x === 0) sctx.moveTo(x, y2);
        else sctx.lineTo(x, y2);
      }
    }
    sctx.stroke();
    sctx.shadowBlur = 0;
    requestAnimationFrame(drawScope);
  }

  buildGridUi();
  buildPadsUi();

  loadBeatState().then(function (saved) {
    if (saved) {
      if (Array.isArray(saved.grid) && saved.grid.length === 5) grid = cloneGrid(saved.grid);
      if (typeof saved.bpm === 'number') bpm = Math.max(70, Math.min(170, saved.bpm));
      if (typeof saved.swing === 'boolean') swing = saved.swing;
      if (typeof saved.activePreset === 'string') activePreset = saved.activePreset;
    }
    refreshGridUi();
    btnPlay.classList.remove('active');
    requestAnimationFrame(drawScope);
  });
})();
</script>
</body>
</html>`;
}

export function createPocketSynthApp(): ToyApp {
  const now = Date.now();
  const palette = DEFAULT_PALETTE;
  const html = buildPocketSynthHtml({ palette, buttonLayout: 'bottom' });

  return {
    id: 'starter-beatbox-16',
    slug: 'beatbox-16',
    category: 'music',
    description:
      '16-step pocket WebAudio groovebox with Kick, Snare, Hi-Hat, Sub Bass, Synth Lead, live oscilloscope, 4 instant groove presets, and playable octave touch pads.',
    isStarter: true,
    isDefaultGame: false,
    pinned: true,
    createdAt: now,
    updatedAt: now,
    currentVersion: 1,
    customization: {
      title: 'BeatBox 16',
      subtitle: '16-Step Synth & Groovebox',
      icon: 'music',
      badgeColor: palette.primary,
      palette,
      buttonLayout: 'bottom',
      customModes: ['Cyber Funk', 'Lo-Fi Study', 'Arcade Rush', 'Ambient Drift'],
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
        prompt: 'BeatBox 16 WebAudio sequencer with 5 synthesized voices, 4 groove presets, BPM/Swing, oscilloscope, and playable octave pads',
        changelog: 'Initial release with pure WebAudio synthesis, AnalyserNode oscilloscope, and persistent patterns.',
        skillsUsed: ['audio-synth', 'mobile-os-ux', 'personal-customizer', 'offline-vault'],
        html,
        sizeBytes: byteLength(html),
        verificationScore: 100,
      },
    ],
  };
}
