// Pose in board space for both renderers. Positive X is the nose, negative Z
// is the toe edge. The hands target a real point on the board during a grab.
'use strict';
const Rhythm = (() => {
  const clamp = (n) => Math.max(0, Math.min(n, 1));
  const mix = (a, b, t) => a + (b - a) * t;
  const { sin, PI } = Math;
  // Board-local translation and XYZ rotation, plus a whole-rider inversion
  // about the centre of mass. The two renderers share the same timing.
  const rest = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, flip: 0, bank: 0, spread: 0, lift: 0 };
  function signature(id, phase) {
    if (!phase || phase >= 1) return rest;
    const k = sin(PI * phase),
      angle = 2 * PI * phase * phase * (3 - 2 * phase);
    switch (id) {
      case 'nova':
        return { ...rest, x: 0.32 * k, y: -0.32 * k, rx: angle, rz: -0.42 * k, spread: 0.22 * k, lift: 0.29 * k };
      case 'jett':
        return { ...rest, y: -0.28 * k, ry: 2 * angle, spread: -0.11 * k, lift: 0.23 * k };
      case 'mika':
        return { ...rest, bank: -angle };
      case 'rook':
        return { ...rest, flip: -angle };
      case 'vesper':
        return {
          ...rest,
          x: 1.14 * sin(angle),
          y: 1.1 * (1 - Math.cos(angle)),
          z: -0.72 * k,
          rz: angle,
          rx: 1.22 * k,
          spread: 0.38 * k,
          lift: 0.39 * k
        };
      default:
        return rest;
    }
  }
  function pose(s, t = s.time || 0, nova = s.rider === 'nova', id = s.rider) {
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
    const move = signature(id, s.special);
    // Ease into the rider's extended apex pose, then return to the bindings
    // before the stick can start another grab. Never mutate the rest pose.
    if (s.bigAir && move !== rest) {
      const peak = kick * kick;
      if (id === 'nova') { move.y -= 0.17 * peak; move.spread += 0.16 * peak; move.rz -= 0.32 * peak; }
      if (id === 'jett') { move.y -= 0.21 * peak; move.rx = peak * 0.86; move.x = 0.26 * peak; }
      if (id === 'mika') { move.spread = 0.21 * peak; move.lift = 0.18 * peak; move.bank -= 0.31 * Math.sin(2 * PI * s.special) * peak; }
      if (id === 'rook') { move.lift = 0.34 * peak; move.spread = -0.14 * peak; move.flip -= 0.38 * peak; }
      if (id === 'vesper') { move.x *= 1.18; move.rx += 0.68 * peak; move.z -= 0.26 * peak; }
    }
    const attack =
      id === 'rook'
        ? 0.085 + 0.22 * kick
        : id === 'jett'
          ? 0.05 + 0.12 * kick
          : id === 'mika'
            ? 0.04 + 0.08 * kick
            : 0;
    const edge = s.edgeLoad || 0,
      brake = s.braking || 0;
    const dip =
      0.087 * edge +
      0.125 * brake +
      0.046 * (s.looseSnow || 0) +
      attack +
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
    const hips = (0.14 + 0.075 * edge) * lean + 0.21 * tilt + 0.06 * side * reach + 0.04 * turn;
    const pitch =
      0.22 * brake - 0.15 - 0.83 * (0.88 - top) - 0.43 * reach - 0.28 * speed - 0.12 * folded + 0.15 * dance;
    const twist =
      (id === 'vesper' ? 0.38 : id === 'mika' ? -0.21 : 0) +
      (id === 'jett' ? 0.65 * kick : 0) +
      -0.22 +
      (nova ? 0.37 : -0.18) * dance +
      (nova ? 0.15 : -0.17) * floating +
      0.29 * lean +
      0.2 * turn +
      0.42 * folded -
      0.32 * rail +
      0.47 * side * reach;
    const roll =
      (id === 'mika' ? -0.22 * kick - 0.18 * lean : 0) +
      (nova ? -0.41 : -0.28) * lean -
      0.27 * tilt -
      0.33 * side * reach -
      0.1 * turn;
    const shift = 0.043 + 0.08 * speed + 0.085 * folded;
    const boardYaw =
      0.76 -
      0.47 * brake -
      (0.31 + 0.095 * edge) * lean -
      0.72 * rail -
      0.15 * turn +
      0.25 * floating * (nova ? 1 : -1) +
      0.19 * folded;
    const bank =
      -(0.24 + 0.09 * edge) * lean -
      0.24 * tilt -
      0.51 * side * reach +
      0.29 * kick +
      0.14 * floating * (nova ? 1 : -1) +
      0.8 * crash;
    const head = -0.74 - 0.28 * lean - 0.35 * turn + 0.38 * side * reach + 0.3 * dance;
    return {
      id,
      move,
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
    if (kick > 0) {
      let target;
      switch (p.id) {
        case 'nova':
          target = [d * 0.92, top + 0.82, -0.16];
          break;
        case 'jett':
          target = [d * 0.26, top + 0.33, -d * 0.68];
          break;
        case 'mika':
          target = [d * 0.52, top + (d > 0 ? 1.15 : -0.29), d * 0.19];
          break;
        case 'rook':
          target = [d * 0.33, top + 0.65 - 1.12 * clamp((-p.move.flip / (2 * PI) - 0.45) * 3), -0.42];
          break;
        case 'vesper':
          target = [d * 0.92, top + 0.28 + d * 0.63 * Math.cos(p.move.rz), 0.13];
          break;
      }
      if (target) hand = hand.map((value, i) => mix(value, target[i], kick));
    }
    return hand;
  }
  // Frame-rate independent history. Two tip samples per entry, reused
  // by both the screen-space and world-space ribbon renderers.
  function ribbons() {
    const points = Array.from({ length: 24 }, () => ({ a: {}, b: {} }));
    let count = 0,
      cursor = 0,
      previous = -Infinity;
    function record(time, active, a, b, draw) {
      if (!active || time < previous || time - previous > 0.15) count = 0;
      if (!active) return;
      if (!count || time - previous >= 1 / 145) {
        cursor = (cursor + 1) % points.length;
        const p = points[cursor];
        p.time = previous = time;
        Object.assign(p.a, a);
        Object.assign(p.b, b);
        count = Math.min(points.length, count + 1);
      }
      let last = points[cursor];
      for (let i = 1; i < count; i++) {
        const next = points[(cursor + points.length - i) % points.length];
        const fade = 1 - (time - next.time) / 0.2;
        if (fade <= 0) break;
        draw(last, next, fade);
        last = next;
      }
    }
    return record;
  }
  return { pose, arm, signature, ribbons };
})();
if (typeof module !== 'undefined') module.exports = Rhythm;
