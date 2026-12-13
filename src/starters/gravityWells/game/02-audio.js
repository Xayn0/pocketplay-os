/**
 * Harmonic chimes when comets pass close to a well.
 *
 * Fragment of the gravityWells game; see ../index.ts for how fragments are joined.
 */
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
