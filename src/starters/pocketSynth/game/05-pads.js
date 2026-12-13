/**
 * Playable bottom-octave touch pads.
 *
 * Fragment of the pocketSynth game; see ../index.ts for how fragments are joined.
 */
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
