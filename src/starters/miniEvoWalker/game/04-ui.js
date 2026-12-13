/**
 * DOM references and control bindings.
 *
 * Fragment of the miniEvoWalker game; see ../index.ts for how fragments are joined.
 */
// DOM References
var elGen = document.getElementById('valGen');
var elLive = document.getElementById('valLive');
var elBest = document.getElementById('valBest');
var elFit = document.getElementById('valFit');
var elAlive = document.getElementById('valAlive');
var elProg = document.getElementById('genProgress');
var controlsBar = document.getElementById('controlsBar');
var btnNextGen = document.getElementById('btnNextGen');
var btnReset = document.getElementById('btnReset');

function getLeader() {
  var best = walkers[0];
  for (var i = 1; i < walkers.length; i++) {
    if (walkers[i].fitness > best.fitness) best = walkers[i];
  }
  return best;
}

function updateHud() {
  var aliveCount = 0;
  var leader = walkers[0];
  for (var i = 0; i < walkers.length; i++) {
    if (walkers[i].alive) aliveCount += 1;
    if (walkers[i].fitness > leader.fitness) leader = walkers[i];
  }
  var liveDist = leader ? leader.maxX / PX_PER_METER : 0;
  var displayBest = Math.max(bestEverDist, liveDist);
  elGen.textContent = String(generation);
  elLive.textContent = liveDist.toFixed(1) + 'm';
  elBest.textContent = displayBest.toFixed(1) + 'm';
  elFit.textContent = String(Math.round(leader ? leader.fitness : 0));
  elAlive.textContent = aliveCount + '/' + POP_SIZE;
  elProg.style.width = Math.min(100, (genTimer / GEN_DURATION) * 100).toFixed(1) + '%';
}

controlsBar.addEventListener('click', function (ev) {
  var t = ev.target;
  if (!t || !t.getAttribute) return;
  var spd = t.getAttribute('data-speed');
  if (spd) {
    simSpeed = parseInt(spd, 10) || 1;
    var btns = controlsBar.querySelectorAll('button[data-speed]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('active', btns[i].getAttribute('data-speed') === spd);
    }
    haptic('light');
  }
});

btnNextGen.addEventListener('click', function () {
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  evolveNextGen();
  haptic('medium');
});

btnReset.addEventListener('click', function () {
  generation = 1;
  bestEverDist = 0;
  bestEverFit = 0;
  bestHistory = [];
  saveEvoRecord({ generation: 1, bestEverDist: 0, bestEverFit: 0, champGenome: null });
  initPopulation(null);
  haptic('medium');
  toast('Fresh EvoBot population seeded');
});
