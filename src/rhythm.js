// Pose in board space for both renderers. Positive X is the nose, negative Z
// is the toe edge. The hands target a real point on the board during a grab.
'use strict';
const Rhythm = (() => {
  const clamp = (n) => Math.max(0, Math.min(n, 1));
  const mix = (a, b, t) => a + (b - a) * t;
  const { sin, PI } = Math;
  function pose(s, t = s.time || 0, nova = s.rider === 'nova') {
    const lean = s.lean || 0,
      reach = s.hand || 0,
      tilt = s.balance || 0;
    const air = s.air ? 1 : 0,
      rail = s.grindPose ?? Number(!!s.rail);
    const phase = s.airLength ? clamp((s.air || 0) / s.airLength) : 0.5;
    const floating = air * sin(PI * phase);
    const open = air * clamp((phase - 0.7) / 0.23);
    const folded = s.windup || 0,
      kick = sin((s.special || 0) * PI);
    const turn = s.edgeChange || 0,
      speed = s.tuck ?? Number(!!s.boost);
    const crash = s.down ? sin((PI * s.down) / 0.82) : 0;
    const bend = (s.squat || 0) * (0.7 + 0.46 * (s.powder || 0));
    const dance = s.reduced ? 0 : sin(PI * clamp((s.salute || 0) / 0.74)) ** 2;
    const side = s.grabType === 'NOSE' || s.grabType === 'MELON' ? 1 : -1;
    const grip = s.swapFrom && s.swapAge < 0.06 ? s.swapFrom : s.grabType;
    const wave = s.reduced ? 0 : sin(t * 6.6);
    const dip =
      (s.compression || 0) * 0.084 +
      0.21 * folded +
      0.22 * bend +
      0.26 * reach +
      0.07 * floating +
      (nova ? 0.092 : 0.189) * speed +
      0.07 * rail +
      0.15 * crash +
      0.05 * open;
    const top = Math.max(0.46, 0.88 - dip + 0.014 * wave);
    const hips = 0.14 * lean + 0.21 * tilt + 0.06 * side * reach + 0.04 * turn;
    const pitch = -0.15 - 0.83 * (0.88 - top) - 0.43 * reach - 0.28 * speed - 0.12 * folded + 0.15 * dance;
    const twist =
      -0.22 +
      (nova ? 0.37 : -0.18) * dance +
      (nova ? 0.15 : -0.17) * floating +
      0.29 * lean +
      0.2 * turn +
      0.42 * folded -
      0.32 * rail +
      0.47 * side * reach;
    const roll = (nova ? -0.41 : -0.28) * lean - 0.27 * tilt - 0.33 * side * reach - 0.1 * turn;
    const shift = 0.043 + 0.08 * speed + 0.085 * folded;
    const boardYaw =
      0.76 - 0.31 * lean - 0.72 * rail - 0.15 * turn + 0.25 * floating * (nova ? 1 : -1) + 0.19 * folded;
    const bank =
      -0.24 * lean -
      0.24 * tilt -
      0.51 * side * reach +
      0.29 * kick +
      0.14 * floating * (nova ? 1 : -1) +
      0.8 * crash;
    const head = -0.74 - 0.28 * lean - 0.35 * turn + 0.38 * side * reach + 0.3 * dance;
    return {
      top,
      hips,
      pitch,
      twist,
      roll,
      shift,
      boardYaw,
      bank,
      head,
      grip,
      lean,
      rail,
      speed,
      kick,
      tilt,
      air,
      crash,
      turn,
      reach,
      folded,
      wave,
      floating,
      open,
      dance,
      bend,
      nova
    };
  }
  function arm(p, d) {
    const {
      top,
      hips,
      lean,
      tilt,
      turn,
      folded,
      reach,
      grip,
      nova,
      speed,
      rail,
      dance,
      open,
      floating,
      kick,
      wave
    } = p;
    const lead = d === (nova ? 1 : -1);
    // Nova opens into a two-arm salute. Jett punches twice from a low tuck.
    const pump = nova
      ? dance * (lead ? 1 : 0.88)
      : lead
        ? dance * (0.55 + 0.45 * Math.cos(dance * 2 * Math.PI))
        : 0;
    const swing = lead ? 1 : -1;
    const flare = rail * (0.06 * wave - 0.28 * tilt) - 0.34 * lean - 0.15 * turn;
    const x =
      hips + d * (0.79 + 0.09 * rail + 0.12 * open - 0.18 * speed - 0.16 * folded - 0.16 * pump - 0.1 * kick);
    let hand = [
      x,
      top +
        0.09 +
        d * flare +
        0.17 * swing +
        (nova ? 0.32 : 0.055) * floating +
        0.19 * open +
        0.44 * kick +
        0.71 * pump -
        0.13 * speed -
        0.18 * folded -
        0.16 * p.bend,
      0.09 + d * 0.14 + 0.41 * speed + 0.24 * folded - 0.23 * turn + 0.24 * swing * floating
    ];
    const grabber = d === (grip === 'NOSE' || grip === 'MELON' ? 1 : -1);
    if (grabber) {
      const tip = grip === 'NOSE' || grip === 'TAIL';
      const goal = [d * (tip ? 0.82 : 0.49), 0.108, grip === 'MELON' ? 0.165 : -0.135];
      hand = hand.map((n, i) => mix(n, goal[i], reach));
    } else {
      hand[1] += (nova ? 0.68 : 0.41) * reach;
      hand[2] += 0.22 * reach;
    }
    return hand;
  }
  return { pose, arm };
})();
if (typeof module !== 'undefined') module.exports = Rhythm;
