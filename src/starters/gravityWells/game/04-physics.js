/**
 * Gravitational acceleration and the semi-implicit Euler step.
 *
 * Fragment of the gravityWells game; see ../index.ts for how fragments are joined.
 */
// Exact Symplectic Euler Acceleration Helper
function computeWellAccel(x, y) {
  var ax = 0;
  var ay = 0;
  var nearestDist = 99999;
  var nearestSign = 1;
  for (var w = 0; w < wells.length; w++) {
    var well = wells[w];
    var dx = well.x - x;
    var dy = well.y - y;
    var distSq = dx * dx + dy * dy;
    var dist = Math.sqrt(distSq);
    if (dist < nearestDist) {
      nearestDist = dist;
      nearestSign = well.sign;
    }
    var invDist = 1 / Math.sqrt(distSq + SOFTENING_SQ);
    var force = (G_CONST * well.mass * well.sign) * invDist * invDist * invDist;
    ax += dx * force;
    ay += dy * force;
  }
  return { ax: ax, ay: ay, nearestDist: nearestDist, nearestSign: nearestSign };
}

function stepSymplecticEuler(dt) {
  var n = comets.length;
  var useNBody = n > 1 && n <= 32;
  var trailLimit = activePreset === 'zerog' ? 240 : TRAIL_CAP;

  for (var i = 0; i < n; i++) {
    var c = comets[i];
    var field = computeWellAccel(c.x, c.y);
    var ax = field.ax;
    var ay = field.ay;

    // Subtle mutual N-body comet-comet gravity
    if (useNBody) {
      for (var j = 0; j < n; j++) {
        if (i === j) continue;
        var o = comets[j];
        var ddx = o.x - c.x;
        var ddy = o.y - c.y;
        var d2 = ddx * ddx + ddy * ddy + 520;
        var inv = 1 / Math.sqrt(d2);
        var f = COMET_G * inv * inv * inv;
        ax += ddx * f;
        ay += ddy * f;
      }
    }

    // Symplectic Euler: velocity update first, then position from updated velocity
    c.vx += ax * dt;
    c.vy += ay * dt;

    // Safety velocity clamp
    var spdSq = c.vx * c.vx + c.vy * c.vy;
    if (spdSq > 950 * 950) {
      var sc = 950 / Math.sqrt(spdSq);
      c.vx *= sc;
      c.vy *= sc;
    }

    c.x += c.vx * dt;
    c.y += c.vy * dt;

    // In Zero-G Paint wrap gently around viewport edges
    if (activePreset === 'zerog') {
      var wrapped = false;
      if (c.x < -12) { c.x = viewW + 12; wrapped = true; }
      else if (c.x > viewW + 12) { c.x = -12; wrapped = true; }
      if (c.y < -12) { c.y = viewH + 12; wrapped = true; }
      else if (c.y > viewH + 12) { c.y = -12; wrapped = true; }
      if (wrapped) c.trail = [];
    }

    // Close periapsis pass harmonic chime detection
    if (wells.length > 0) {
      var dNow = field.nearestDist;
      if (dNow < c.prevDist) {
        c.approaching = true;
      } else if (c.approaching && c.prevDist < 92) {
        c.approaching = false;
        var speedNorm = Math.min(1, Math.sqrt(spdSq) / 480);
        playPeriapsisChime(speedNorm, field.nearestSign);
        addPulse(c.x, c.y, c.color, 38);
      }
      c.prevDist = dNow;
    }

    c.trail.push({ x: c.x, y: c.y });
    if (c.trail.length > trailLimit) c.trail.shift();
  }

  // Prune comets that escaped very far outside the system
  var maxMargin = Math.max(viewW, viewH) * 1.35;
  for (var p = comets.length - 1; p >= 0; p--) {
    var cm = comets[p];
    if (
      cm.x < -maxMargin ||
      cm.x > viewW + maxMargin ||
      cm.y < -maxMargin ||
      cm.y > viewH + maxMargin
    ) {
      comets.splice(p, 1);
    }
  }
}

function predictTrajectory(sx, sy, vx, vy) {
  var pts = [{ x: sx, y: sy }];
  var x = sx;
  var y = sy;
  var pvx = vx;
  var pvy = vy;
  var stepDt = 0.022;
  for (var s = 0; s < 58; s++) {
    var field = computeWellAccel(x, y);
    pvx += field.ax * stepDt;
    pvy += field.ay * stepDt;
    x += pvx * stepDt;
    y += pvy * stepDt;
    if (s % 2 === 0) pts.push({ x: x, y: y });
  }
  return pts;
}
