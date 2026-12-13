/**
 * Boot config, PocketPlay bridge helpers, record chime and canvas sizing.
 *
 * Fragment of the miniEvoWalker game; see ../index.ts for how fragments are joined.
 */
var BOOT = __BOOT__;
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
