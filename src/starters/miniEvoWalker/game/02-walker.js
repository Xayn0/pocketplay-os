/**
 * Neural-network controller (8-6-4) and the walker body simulation.
 *
 * Fragment of the miniEvoWalker game; see ../index.ts for how fragments are joined.
 */
// Neuroevolution Architecture (8 inputs -> 6 hidden -> 4 outputs)
var POP_SIZE = 8;
var N_IN = 8;
var N_HID = 6;
var N_OUT = 4;
var GENOME_LEN = N_IN * N_HID + N_HID + N_HID * N_OUT + N_OUT + 1; // +1 for oscillator frequency
var GEN_DURATION = 10.0;
var PX_PER_METER = 34;

// Walker Morphology
var THIGH_LEN = 26;
var SHIN_LEN = 26;
var START_X = 0;

function randNorm() {
  var u = 0;
  var v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function randomGenome() {
  var g = new Array(GENOME_LEN);
  for (var i = 0; i < GENOME_LEN - 1; i++) {
    g[i] = randNorm() * 0.85;
  }
  g[GENOME_LEN - 1] = 2.6 + Math.random() * 3.0; // gait freq rad/s
  return g;
}

function cloneGenome(g) {
  return g.slice();
}

function crossoverMutate(parentA, parentB, mutRate, mutScale) {
  var child = new Array(GENOME_LEN);
  for (var i = 0; i < GENOME_LEN; i++) {
    var val = Math.random() < 0.5 ? parentA[i] : parentB[i];
    if (Math.random() < mutRate) {
      val += randNorm() * mutScale;
    }
    child[i] = val;
  }
  child[GENOME_LEN - 1] = Math.max(1.5, Math.min(8.5, child[GENOME_LEN - 1]));
  return child;
}

function forwardNet(genome, inputs) {
  var idx = 0;
  var hid = new Array(N_HID);
  for (var h = 0; h < N_HID; h++) {
    var sum = 0;
    for (var i = 0; i < N_IN; i++) {
      sum += inputs[i] * genome[idx++];
    }
    sum += genome[idx++];
    hid[h] = Math.tanh(sum);
  }
  var out = new Array(N_OUT);
  for (var o = 0; o < N_OUT; o++) {
    var s2 = 0;
    for (var h2 = 0; h2 < N_HID; h2++) {
      s2 += hid[h2] * genome[idx++];
    }
    s2 += genome[idx++];
    out[o] = Math.tanh(s2);
  }
  return out;
}

function createWalker(genome, index) {
  return {
    index: index,
    genome: genome,
    x: START_X,
    y: 54, // height above ground
    vx: 0,
    vy: 0,
    theta: 0,
    omega: 0,
    phase: 0,
    hL: -0.25,
    vhL: 0,
    kL: 0.35,
    vkL: 0,
    hR: 0.25,
    vhR: 0,
    kR: 0.35,
    vkR: 0,
    contactL: false,
    contactR: false,
    alive: true,
    aliveTime: 0,
    maxX: 0,
    energy: 0,
    fitness: 0,
    lastOut: [0, 0, 0, 0],
    sparks: []
  };
}

function getLegKinematics(w, hipAngle, kneeAngle) {
  var hipX = w.x;
  var hipY = w.y;
  var a1 = w.theta + hipAngle;
  var kneeX = hipX + Math.sin(a1) * THIGH_LEN;
  var kneeY = hipY - Math.cos(a1) * THIGH_LEN;
  var a2 = a1 - Math.abs(kneeAngle) * 0.9 - kneeAngle * 0.15;
  var footX = kneeX + Math.sin(a2) * SHIN_LEN;
  var footY = kneeY - Math.cos(a2) * SHIN_LEN;
  return { hipX: hipX, hipY: hipY, kneeX: kneeX, kneeY: kneeY, footX: footX, footY: footY, a1: a1, a2: a2 };
}

function stepWalker(w, dt) {
  if (!w.alive) return;

  var freq = w.genome[GENOME_LEN - 1];
  w.phase += freq * dt;

  var inputs = [
    Math.sin(w.phase),
    Math.cos(w.phase),
    Math.sin(w.phase * 2),
    Math.max(-1, Math.min(1, w.theta)),
    Math.max(-1, Math.min(1, w.omega * 0.25)),
    w.contactL ? 1 : -1,
    w.contactR ? 1 : -1,
    Math.max(-1, Math.min(1, (w.y - 44) / 28))
  ];
  var out = forwardNet(w.genome, inputs);
  w.lastOut = out;

  // Target joint angles
  var tHL = out[0] * 0.95;
  var tKL = (out[1] * 0.5 + 0.5) * 1.15;
  var tHR = out[2] * 0.95;
  var tKR = (out[3] * 0.5 + 0.5) * 1.15;

  // PD joint torque actuation
  var kp = 56;
  var kd = 8.5;
  var prevL = getLegKinematics(w, w.hL, w.kL);
  var prevR = getLegKinematics(w, w.hR, w.kR);

  var accHL = (tHL - w.hL) * kp - w.vhL * kd;
  var accKL = (tKL - w.kL) * kp - w.vkL * kd;
  var accHR = (tHR - w.hR) * kp - w.vhR * kd;
  var accKR = (tKR - w.kR) * kp - w.vkR * kd;

  w.vhL = Math.max(-11, Math.min(11, w.vhL + accHL * dt));
  w.vkL = Math.max(-12, Math.min(12, w.vkL + accKL * dt));
  w.vhR = Math.max(-11, Math.min(11, w.vhR + accHR * dt));
  w.vkR = Math.max(-12, Math.min(12, w.vkR + accKR * dt));

  w.hL = Math.max(-1.1, Math.min(1.1, w.hL + w.vhL * dt));
  w.kL = Math.max(0.05, Math.min(1.4, w.kL + w.vkL * dt));
  w.hR = Math.max(-1.1, Math.min(1.1, w.hR + w.vhR * dt));
  w.kR = Math.max(0.05, Math.min(1.4, w.kR + w.vkR * dt));

  w.energy += (Math.abs(accHL) + Math.abs(accHR) + Math.abs(accKL) + Math.abs(accKR)) * dt * 0.0005;

  // Gravity on torso
  var fx = 0;
  var fy = -380;
  var torque = -w.theta * 18 - w.omega * 3.8; // mild upright reflex

  // Ground Contact Spring-Damper + Directional Foot Traction
  var curL = getLegKinematics(w, w.hL, w.kL);
  var curR = getLegKinematics(w, w.hR, w.kR);

  function solveFoot(cur, prev) {
    if (cur.footY <= 0) {
      var pen = -cur.footY;
      var fvx = (cur.footX - prev.footX) / dt;
      var fvy = (cur.footY - prev.footY) / dt;
      var normal = Math.max(0, pen * 95 - fvy * 10);
      fy += normal;
      // Ground friction opposes foot slip -> propels torso opposite to foot backward push!
      var slipForce = -fvx * 22;
      var maxTraction = normal * 1.15;
      if (slipForce > maxTraction) slipForce = maxTraction;
      if (slipForce < -maxTraction) slipForce = -maxTraction;
      fx += slipForce;
      // Lever torque on torso
      var leverX = cur.footX - w.x;
      torque += (leverX * normal * 0.0022) - (w.y * slipForce * 0.0012);
      return true;
    }
    return false;
  }

  w.contactL = solveFoot(curL, prevL);
  w.contactR = solveFoot(curR, prevR);

  // Integrate torso
  w.vx = (w.vx + fx * dt) * Math.pow(0.75, dt);
  w.vy = (w.vy + fy * dt) * Math.pow(0.85, dt);
  w.omega = (w.omega + torque * dt) * Math.pow(0.45, dt);

  w.x += w.vx * dt;
  w.y += w.vy * dt;
  w.theta += w.omega * dt;

  // Floor hard clamp for torso & fall check
  if (w.y < 14 || Math.abs(w.theta) > 1.28) {
    w.y = Math.max(12, w.y);
    w.alive = false;
    w.vx = 0;
    w.vy = 0;
  } else {
    w.aliveTime += dt;
  }

  if (w.x > w.maxX) w.maxX = w.x;
  var distM = w.maxX / PX_PER_METER;
  w.fitness = Math.max(0, distM * 10 + w.aliveTime * 1.4 - w.energy * 0.5);
}
