/**
 * Double-pendulum equations of motion and the RK4 integrator.
 *
 * Fragment of the chaosPendulum game; see ../index.ts for how fragments are joined.
 */
// Exact Double-Pendulum Derivatives for RK4
function derivatives(s) {
  var a1 = s[0];
  var w1 = s[1];
  var a2 = s[2];
  var w2 = s[3];
  var delta = a1 - a2;
  var sinD = Math.sin(delta);
  var cosD = Math.cos(delta);
  var denom = 2 * M1 + M2 - M2 * Math.cos(2 * delta);

  var num1 =
    -gVal * (2 * M1 + M2) * Math.sin(a1) -
    M2 * gVal * Math.sin(a1 - 2 * a2) -
    2 * sinD * M2 * (w2 * w2 * L2 + w1 * w1 * L1 * cosD);
  var alpha1 = num1 / (L1 * denom) - damping * w1;

  var num2 =
    2 *
    sinD *
    (w1 * w1 * L1 * (M1 + M2) +
      gVal * (M1 + M2) * Math.cos(a1) +
      w2 * w2 * L2 * M2 * cosD);
  var alpha2 = num2 / (L2 * denom) - damping * w2;

  return [w1, alpha1, w2, alpha2];
}

function stepRK4(p, dt) {
  var y = [p.a1, p.w1, p.a2, p.w2];
  var k1 = derivatives(y);
  var y2 = [
    y[0] + 0.5 * dt * k1[0],
    y[1] + 0.5 * dt * k1[1],
    y[2] + 0.5 * dt * k1[2],
    y[3] + 0.5 * dt * k1[3]
  ];
  var k2 = derivatives(y2);
  var y3 = [
    y[0] + 0.5 * dt * k2[0],
    y[1] + 0.5 * dt * k2[1],
    y[2] + 0.5 * dt * k2[2],
    y[3] + 0.5 * dt * k2[3]
  ];
  var k3 = derivatives(y3);
  var y4 = [
    y[0] + dt * k3[0],
    y[1] + dt * k3[1],
    y[2] + dt * k3[2],
    y[3] + dt * k3[3]
  ];
  var k4 = derivatives(y4);

  p.a1 += (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
  p.w1 += (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
  p.a2 += (dt / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]);
  p.w2 += (dt / 6) * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3]);

  // Safety clamp on extreme drag throws
  if (p.w1 > 28) p.w1 = 28;
  if (p.w1 < -28) p.w1 = -28;
  if (p.w2 > 28) p.w2 = 28;
  if (p.w2 < -28) p.w2 = -28;
}

function bobPositions(p) {
  var x1 = pivotX + armPx * Math.sin(p.a1);
  var y1 = pivotY + armPx * Math.cos(p.a1);
  var x2 = x1 + armPx * Math.sin(p.a2);
  var y2 = y1 + armPx * Math.cos(p.a2);
  return { x1: x1, y1: y1, x2: x2, y2: y2 };
}
