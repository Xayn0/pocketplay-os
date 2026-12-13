/**
 * Procedural Web Audio sound effects (no audio files).
 *
 * Fragment of the flapSling game; see ../index.ts for how fragments are joined.
 */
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
