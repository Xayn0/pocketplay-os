/**
 * Population, fitness evaluation and generation turnover.
 *
 * Fragment of the miniEvoWalker game; see ../index.ts for how fragments are joined.
 */
// Simulation & Evolution State
var generation = 1;
var simSpeed = 1;
var genTimer = 0;
var bestEverDist = 0;
var bestEverFit = 0;
var bestHistory = [];
var walkers = [];
var camX = 0;

function initPopulation(seedGenome) {
  walkers = [];
  for (var i = 0; i < POP_SIZE; i++) {
    var g = seedGenome && i === 0 ? cloneGenome(seedGenome) : seedGenome ? crossoverMutate(seedGenome, seedGenome, 0.35, 0.3) : randomGenome();
    walkers.push(createWalker(g, i));
  }
  genTimer = 0;
  camX = 0;
  updateHud();
}

function evolveNextGen() {
  walkers.sort(function (a, b) { return b.fitness - a.fitness; });
  var champ = walkers[0];
  var runnerUp = walkers[1] || champ;
  var champDist = champ.maxX / PX_PER_METER;

  bestHistory.push(champDist);
  if (bestHistory.length > 24) bestHistory.shift();

  var brokeRecord = false;
  if (champDist > bestEverDist) {
    bestEverDist = champDist;
    brokeRecord = true;
  }
  if (champ.fitness > bestEverFit) {
    bestEverFit = champ.fitness;
  }

  if (brokeRecord && bestEverDist > 1.5) {
    chimeRecord();
    haptic('medium');
    saveEvoRecord({
      generation: generation,
      bestEverDist: bestEverDist,
      bestEverFit: bestEverFit,
      champGenome: champ.genome
    });
  }

  // Build next 8 walkers: 2 elites + 5 mutated offspring + 1 wild explorer
  var nextGenomes = [
    cloneGenome(champ.genome),
    cloneGenome(runnerUp.genome)
  ];
  for (var i = 2; i < POP_SIZE - 1; i++) {
    var pA = walkers[i % 3].genome;
    var pB = walkers[(i + 1) % 4].genome;
    var scale = i < 5 ? 0.28 : 0.55;
    nextGenomes.push(crossoverMutate(pA, pB, 0.34, scale));
  }
  nextGenomes.push(randomGenome());

  generation += 1;
  walkers = [];
  for (var k = 0; k < POP_SIZE; k++) {
    walkers.push(createWalker(nextGenomes[k], k));
  }
  genTimer = 0;
  updateHud();
}
