/**
 * Soft pentatonic chimes via Web Audio.
 *
 * Fragment of the chaosPendulum game; see ../index.ts for how fragments are joined.
 */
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
