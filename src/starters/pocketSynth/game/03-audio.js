/**
 * Web Audio voices, master chain, scheduler and analyser.
 *
 * Fragment of the pocketSynth game; see ../index.ts for how fragments are joined.
 */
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
