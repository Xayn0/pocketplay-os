/**
 * Timer engine: pomodoro / countdown ring and a weekly habit-streak tracker.
 *
 * Engine body: index.ts wraps it in an IIFE that binds `K = window.PPKit` and
 * reports any thrown error through `K.report`. ES2019, no modules.
 */
var C = K.cfg;
var subject = (C.timer && C.timer.subject) || 'pomodoro';
var CIRC = 2 * Math.PI * 112;
var presets = subject === 'countdown' ? [1, 3, 5, 10] : [5, 15, 25, 50];
var preset = subject === 'countdown' ? 5 : 25;
var phase = 'focus', running = false, endAt = 0, remaining = 0, total = 0, sessions = 0;
var stats = { days: {}, totalMin: 0 };
var habits = null;
var prog = document.getElementById('tm-prog'), timeEl = document.getElementById('tm-time'), labelEl = document.getElementById('tm-label');
var ring = document.getElementById('tm-ring-wrap'), presetsEl = document.getElementById('tm-presets'), statsEl = document.getElementById('tm-stats');
var list = document.getElementById('tm-list'), newInput = document.getElementById('tm-new'), addBtn = document.getElementById('tm-add-btn');

function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function daysAgo(n) { var d = new Date(); d.setDate(d.getDate() - n); return dayKey(d); }
function factor() { var m = K.mode(); return Math.max(0.2, m.difficulty / (m.speed * C.speed)); }
function phaseMinutes() { return phase === 'break' ? (sessions > 0 && sessions % 4 === 0 ? 15 : 5) : preset * factor(); }
function fmt(ms) { var s = Math.max(0, Math.ceil(ms / 1000)), m = Math.floor(s / 60); return String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }

function setPhase(p) {
  phase = p; running = false;
  total = Math.round(phaseMinutes() * 60000);
  remaining = total;
  K.setBtn('start', '▶', 'Start');
  render();
}
function render() {
  var left = running ? Math.max(0, endAt - Date.now()) : remaining;
  timeEl.textContent = fmt(left);
  var m = K.mode();
  labelEl.textContent = (phase === 'break' ? 'Break' : subject === 'countdown' ? 'Countdown' : 'Focus') + (m.name !== 'Classic' ? ' · ' + m.name : '');
  prog.style.strokeDashoffset = String(CIRC * (1 - (total ? left / total : 0)));
  ring.classList.toggle('breathe', running && m.visual === 'calm');
}
function renderPresets() {
  presetsEl.innerHTML = '';
  presets.forEach(function (p) {
    var b = document.createElement('button');
    b.className = 'pp-btn' + (p === preset ? ' on' : '');
    b.textContent = p + ' min';
    b.addEventListener('click', function () { preset = p; renderPresets(); setPhase('focus'); K.haptic('light'); });
    presetsEl.appendChild(b);
  });
}
function streakDays(dates) {
  var set = {}; (dates || []).forEach(function (d) { set[d] = true; });
  var n = 0, i = set[dayKey()] ? 0 : 1;
  while (set[daysAgo(i)]) { n++; i++; }
  return n;
}
function renderStats() {
  var today = stats.days[dayKey()] || 0;
  var streak = streakDays(Object.keys(stats.days));
  statsEl.textContent = '🍅 ' + today + ' today · ⏱ ' + Math.round(stats.totalMin) + ' min total · 🔥 ' + streak + '-day streak';
}
function complete() {
  running = false; remaining = 0;
  K.sfx.chime(); K.haptic('heavy');
  ring.classList.remove('done'); void ring.offsetWidth; ring.classList.add('done');
  if (phase === 'focus') {
    sessions++;
    var k = dayKey();
    stats.days[k] = (stats.days[k] || 0) + 1;
    stats.totalMin += total / 60000;
    K.store.set('focusStats', stats);
    renderStats();
    K.toast('Session complete! Take a break.');
    setPhase(subject === 'countdown' ? 'focus' : 'break');
  } else {
    K.toast('Break over — back to it!');
    setPhase('focus');
  }
}
function toggle() {
  K.audio();
  if (running) { remaining = Math.max(0, endAt - Date.now()); running = false; K.setBtn('start', '▶', 'Resume'); }
  else { if (remaining <= 0) setPhase(phase); endAt = Date.now() + remaining; running = true; K.setBtn('start', '⏸', 'Pause'); }
  render();
}

function emojiFor(name) {
  var n = name.toLowerCase(), map = [['water', '💧'], ['drink', '💧'], ['read', '📚'], ['book', '📚'], ['run', '🏃'], ['walk', '🚶'], ['move', '🏃'], ['gym', '💪'], ['workout', '💪'], ['sleep', '😴'], ['meditat', '🧘'], ['stretch', '🧘'], ['code', '💻'], ['study', '📖'], ['journal', '📝'], ['write', '📝'], ['fruit', '🍎'], ['veg', '🥦'], ['music', '🎵'], ['practice', '🎯']];
  var found = name.match(/\p{Extended_Pictographic}/u);
  if (found) return found[0];
  for (var i = 0; i < map.length; i++) if (n.indexOf(map[i][0]) >= 0) return map[i][1];
  return '✅';
}
function renderHabits() {
  list.innerHTML = '';
  if (!habits.length) { var li = document.createElement('li'); li.className = 'tm-stats'; li.textContent = 'Add your first habit above ✨'; list.appendChild(li); return; }
  habits.forEach(function (h) {
    var li = document.createElement('li'); li.className = 'tm-item';
    var em = document.createElement('span'); em.className = 'tm-emoji'; em.textContent = h.emoji;
    var info = document.createElement('div'); info.className = 'tm-info';
    var name = document.createElement('div'); name.className = 'tm-name'; name.textContent = h.name;
    var week = document.createElement('div'); week.className = 'tm-week';
    for (var i = 6; i >= 0; i--) { var dot = document.createElement('span'); dot.className = 'tm-dot' + (h.days.indexOf(daysAgo(i)) >= 0 ? ' on' : ''); week.appendChild(dot); }
    info.appendChild(name); info.appendChild(week);
    var streak = document.createElement('span'); streak.className = 'tm-streak';
    var s = streakDays(h.days); h.best = Math.max(h.best || 0, s);
    streak.textContent = '🔥 ' + s + (h.best > s ? ' · best ' + h.best : '');
    var done = document.createElement('button'); done.className = 'tm-done' + (h.days.indexOf(dayKey()) >= 0 ? ' on' : '');
    done.textContent = '✓'; done.setAttribute('aria-label', 'Mark ' + h.name + ' done today');
    done.addEventListener('click', function () {
      var k = dayKey(), idx = h.days.indexOf(k);
      if (idx >= 0) h.days.splice(idx, 1); else { h.days.push(k); K.sfx.tone(660, 0.12, 'triangle', 0.15, 990); K.haptic('medium'); }
      if (h.days.length > 400) h.days = h.days.slice(-400);
      saveHabits(); renderHabits();
    });
    var del = document.createElement('button'); del.className = 'tm-del'; del.textContent = '✕'; del.setAttribute('aria-label', 'Delete ' + h.name);
    del.addEventListener('click', function () { habits = habits.filter(function (x) { return x !== h; }); saveHabits(); renderHabits(); });
    li.appendChild(em); li.appendChild(info); li.appendChild(streak); li.appendChild(done); li.appendChild(del);
    list.appendChild(li);
  });
}
function saveHabits() { K.store.set('habits', habits); }
function addHabit() {
  var name = (newInput.value || '').trim();
  if (!name) return;
  habits.push({ id: Date.now().toString(36), name: name.replace(/\p{Extended_Pictographic}/gu, '').trim() || name, emoji: emojiFor(name), days: [], best: 0 });
  newInput.value = '';
  saveHabits(); renderHabits();
  K.haptic('light');
}
addBtn.addEventListener('click', addHabit);
newInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); addHabit(); } });

K.on('start', toggle);
K.on('reset', function () { setPhase(phase); });
K.on('skip', function () { setPhase(phase === 'focus' && subject !== 'countdown' ? 'break' : 'focus'); });
K.on('sound', function (b) { var m = !K.isMuted(); K.setMuted(m); b.classList.toggle('on', m); K.setBtn('sound', m ? '🔕' : '🔔', null); K.toast(m ? 'Chime off' : 'Chime on'); });
K.onMode(function () { if (!running) setPhase(phase); else render(); });
window.addEventListener('keydown', function (e) { if (e.key === ' ' && !(e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) { e.preventDefault(); toggle(); } });

K.tabs(document.querySelector('.tm'), (C.timer && C.timer.tab) || 'focus');
renderPresets();
setPhase('focus');
renderStats();
habits = [];
renderHabits();
K.store.get('focusStats').then(function (s) { if (s && s.days) { stats = s; renderStats(); } });
K.store.get('habits').then(function (h) {
  habits = Array.isArray(h) ? h.filter(function (x) { return x && x.name; }).map(function (x) { return { id: x.id, name: x.name, emoji: x.emoji || '✅', days: Array.isArray(x.days) ? x.days : [], best: x.best || 0 }; })
    : [{ id: 'water', name: 'Drink water', emoji: '💧', days: [], best: 0 }, { id: 'move', name: 'Move 15 min', emoji: '🏃', days: [], best: 0 }, { id: 'read', name: 'Read 10 pages', emoji: '📚', days: [], best: 0 }];
  renderHabits();
});
setInterval(function () {
  try {
    if (running && Date.now() >= endAt) complete(); else if (running) render();
  } catch (err) { K.report(err); }
}, 250);
