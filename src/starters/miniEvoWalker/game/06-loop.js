/**
 * Main loop with 1x / 3x / 6x training speed.
 *
 * Fragment of the miniEvoWalker game; see ../index.ts for how fragments are joined.
 */
// Main Loop with 1x / 3x / 6x Training Speed
var lastTs = performance.now();
function loop(now) {
  var realDt = Math.min(0.032, Math.max(0.002, (now - lastTs) / 1000));
  lastTs = now;

  var subDt = 1 / 120;
  var steps = Math.max(1, Math.round((realDt * simSpeed) / subDt));
  for (var s = 0; s < steps; s++) {
    genTimer += subDt;
    var anyAlive = false;
    for (var i = 0; i < walkers.length; i++) {
      stepWalker(walkers[i], subDt);
      if (walkers[i].alive) anyAlive = true;
    }
    if (genTimer >= GEN_DURATION || !anyAlive) {
      evolveNextGen();
      break;
    }
  }

  var leader = getLeader();
  if (leader) {
    camX += (leader.x - camX) * Math.min(1, realDt * 6);
  }
  updateHud();
  draw();
  requestAnimationFrame(loop);
}

loadEvoRecord().then(function (saved) {
  if (saved) {
    if (typeof saved.generation === 'number' && saved.generation >= 1) generation = saved.generation;
    if (typeof saved.bestEverDist === 'number') bestEverDist = saved.bestEverDist;
    if (typeof saved.bestEverFit === 'number') bestEverFit = saved.bestEverFit;
    initPopulation(Array.isArray(saved.champGenome) && saved.champGenome.length === GENOME_LEN ? saved.champGenome : null);
  } else {
    initPopulation(null);
  }
  requestAnimationFrame(loop);
});
