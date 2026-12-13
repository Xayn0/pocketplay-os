/**
 * Shared puzzle DOM handles, helpers, result banner and sound toggle.
 *
 * Fragment of the puzzle engine. index.ts concatenates the fragments in order
 * inside one guarded IIFE, so they share a single closure (state, helpers and
 * `K = window.PPKit`). ES2019, no modules.
 */
var C = K.cfg;
var subject = (C.puzzle && C.puzzle.subject) || 'sudoku';
var $ = function (id) { return document.getElementById(id); };
var boardEl = $('pz-board'), padEl = $('pz-pad'), subbarEl = $('pz-subbar');
var leftEl = $('pz-left'), midEl = $('pz-mid'), rightEl = $('pz-right');
var bannerEl = $('pz-banner'), bTitleEl = $('pz-btitle'), bSubEl = $('pz-bsub'), bActEl = $('pz-bact');
if (!boardEl || !padEl) return;

function shuffle(arr) {
  for (var i = arr.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1)), t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
  return arr;
}
function fmtTime(sec) {
  var s = Math.max(0, Math.floor(sec));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
function showBanner(title, sub, actLabel, onAct) {
  if (!bannerEl) return;
  if (bTitleEl) bTitleEl.textContent = title;
  if (bSubEl) bSubEl.textContent = sub;
  if (bActEl) {
    bActEl.textContent = actLabel || 'Play Again';
    bActEl.onclick = onAct;
  }
  bannerEl.hidden = false;
}
function hideBanner() { if (bannerEl) bannerEl.hidden = true; }

K.on('sound', function (b) {
  var m = !K.isMuted(); K.setMuted(m);
  if (b) b.classList.toggle('on', m);
  K.setBtn('sound', m ? '🔇' : '🔊', null);
  K.toast(m ? 'Sound muted' : 'Sound on');
});
