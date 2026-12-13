/**
 * Study engine: flip-card deck with mastery tracking, timed review and a multiple-choice quiz.
 *
 * Engine body: index.ts wraps it in an IIFE that binds `K = window.PPKit` and
 * reports any thrown error through `K.report`. ES2019, no modules.
 */
var C = K.cfg;
var topic = (C.study && C.study.topic) || 'General';
var KEY = 'deck:' + topic;
var deck = ((C.study && C.study.deck) || []).map(function (p, i) { return { id: 'c' + i, q: p[0], a: p[1], box: 0 }; });
var current = null, lastId = null, flipped = false, autoTimer = 0, autoStart = 0, quizScore = 0, quizTotal = 0, quizCard = null, tab = 'cards';
var $ = function (id) { return document.getElementById(id); };
var card = $('st-card'), front = $('st-front'), back = $('st-back'), modal = $('st-modal');

function save() { K.store.set(KEY, deck); }
function mastered() { return deck.filter(function (c) { return c.box >= 2; }).length; }
function renderProgress() {
  var m = mastered();
  $('st-bar').style.width = (deck.length ? m / deck.length * 100 : 0) + '%';
  $('st-meta').textContent = m + ' / ' + deck.length + ' mastered';
}
function pickNext() {
  if (!deck.length) return null;
  var minBox = Math.min.apply(null, deck.map(function (c) { return c.box; }));
  var pool = deck.filter(function (c) { return c.box <= minBox + 1 && c.id !== lastId; });
  if (!pool.length) pool = deck;
  pool.sort(function (a, b) { return a.box - b.box || Math.random() - 0.5; });
  return pool[Math.floor(Math.random() * Math.min(pool.length, 3))];
}
function showCard() {
  current = pickNext();
  flipped = false;
  card.classList.remove('flipped');
  if (!current) { front.textContent = 'Add a card to start 📚'; back.textContent = ''; return; }
  lastId = current.id;
  setTimeout(function () { front.textContent = current.q; back.textContent = current.a; }, 120);
  startAuto();
  renderProgress();
}
function flip() {
  if (!current) return;
  flipped = !flipped;
  card.classList.toggle('flipped', flipped);
  K.haptic('light');
  K.sfx.tone(flipped ? 520 : 440, 0.06, 'sine', 0.06);
  stopAuto();
}
function startAuto() {
  stopAuto();
  var sp = K.mode().speed * C.speed;
  if (sp < 1.3 || tab !== 'cards') { $('st-timer-bar').style.width = '0'; return; }
  var dur = 6000 / sp;
  autoStart = Date.now();
  autoTimer = setInterval(function () {
    var f = Math.min(1, (Date.now() - autoStart) / dur);
    $('st-timer-bar').style.width = (f * 100) + '%';
    if (f >= 1) { stopAuto(); if (!flipped) flip(); }
  }, 50);
}
function stopAuto() { clearInterval(autoTimer); autoTimer = 0; }
function grade(ok) {
  if (!current) return;
  if (!flipped) { flip(); return; }
  if (ok) { current.box = Math.min(4, current.box + 1); K.sfx.tone(784, 0.12, 'triangle', 0.14, 1046); K.haptic('medium'); card.classList.add('got'); setTimeout(function () { card.classList.remove('got'); }, 400); }
  else { current.box = 0; K.sfx.tone(300, 0.15, 'sine', 0.12, 220); K.haptic('light'); }
  save();
  if (deck.length && mastered() === deck.length) { K.toast('Deck mastered! 🎉'); K.sfx.chime(); }
  showCard();
}

function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function nextQuiz() {
  var opts = $('st-opts');
  opts.innerHTML = '';
  if (deck.length < 2) { $('st-q').textContent = 'Add at least 2 cards for quiz mode'; return; }
  quizCard = pickNext();
  lastId = quizCard.id;
  var n = Math.min(deck.length, K.mode().difficulty > 1.3 ? 6 : 4);
  var wrong = shuffle(deck.filter(function (c) { return c.a !== quizCard.a; }).map(function (c) { return c.a; }))
    .filter(function (a, i, arr) { return arr.indexOf(a) === i; }).slice(0, n - 1);
  $('st-q').textContent = quizCard.q;
  shuffle(wrong.concat([quizCard.a])).forEach(function (a) {
    var b = document.createElement('button');
    b.className = 'st-opt'; b.textContent = a; b.type = 'button';
    b.addEventListener('click', function () {
      if (opts.getAttribute('data-done')) return;
      opts.setAttribute('data-done', '1');
      quizTotal++;
      var ok = a === quizCard.a;
      if (ok) { quizScore++; quizCard.box = Math.min(4, quizCard.box + 1); b.classList.add('right'); K.sfx.tone(784, 0.12, 'triangle', 0.14, 1046); K.haptic('medium'); }
      else {
        quizCard.box = 0; b.classList.add('wrong'); K.sfx.tone(300, 0.15, 'sine', 0.12, 220); K.haptic('heavy');
        Array.prototype.forEach.call(opts.children, function (x) { if (x.textContent === quizCard.a) x.classList.add('right'); });
      }
      $('st-qscore').textContent = 'Score ' + quizScore + ' / ' + quizTotal;
      save(); renderProgress();
      setTimeout(function () { opts.removeAttribute('data-done'); nextQuiz(); }, ok ? 650 : 1300);
    });
    opts.appendChild(b);
  });
}

card.addEventListener('click', flip);
card.addEventListener('keydown', function (e) { if (e.key === 'Enter') flip(); });
window.addEventListener('keydown', function (e) {
  if (modal.classList.contains('show') || (e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) return;
  if (e.key === ' ') { e.preventDefault(); flip(); }
  if (e.key === 'ArrowRight') grade(true);
  if (e.key === 'ArrowLeft') grade(false);
});
K.on('got', function () { if (tab === 'cards') grade(true); else nextQuiz(); });
K.on('again', function () { if (tab === 'cards') grade(false); else nextQuiz(); });
K.on('add', function () { modal.classList.add('show'); setTimeout(function () { $('st-in-q').focus(); }, 50); });
K.on('cancelcard', function () { modal.classList.remove('show'); });
K.on('savecard', function () {
  var q = $('st-in-q').value.trim(), a = $('st-in-a').value.trim();
  if (!q || !a) { K.toast('Fill in both sides'); return; }
  deck.push({ id: 'u' + Date.now().toString(36), q: q, a: a, box: 0 });
  $('st-in-q').value = ''; $('st-in-a').value = '';
  modal.classList.remove('show');
  save(); renderProgress();
  K.toast('Card added ✨');
  if (!current) showCard();
});
K.on('shuffle', function () { shuffle(deck); lastId = null; showCard(); K.toast('Shuffled'); });
K.on('resetdeck', function () { deck.forEach(function (c) { c.box = 0; }); quizScore = 0; quizTotal = 0; $('st-qscore').textContent = ''; save(); showCard(); K.toast('Progress reset'); });
K.onMode(function () { if (tab === 'cards') startAuto(); else nextQuiz(); });
$('st-in-a').addEventListener('keydown', function (e) { if (e.key === 'Enter') { var b = document.querySelector('[data-act="savecard"]'); if (b) b.click(); } });

K.tabs(document.querySelector('.st'), 'cards', function (name) {
  tab = name;
  K.setBtn('got', name === 'cards' ? '✓' : '⏭', name === 'cards' ? 'Got It' : 'Next');
  K.setBtn('again', name === 'cards' ? '✗' : '⏭', name === 'cards' ? 'Practice Again' : 'Skip');
  if (name === 'quiz') { stopAuto(); nextQuiz(); } else showCard();
});
K.store.get(KEY).then(function (saved) {
  if (Array.isArray(saved) && saved.length) {
    deck = saved.filter(function (c) { return c && c.q && c.a; }).map(function (c, i) { return { id: c.id || 's' + i, q: String(c.q), a: String(c.a), box: Number(c.box) || 0 }; });
    showCard();
  }
});
