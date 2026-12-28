// A small articulated 3D rig. Coordinates start in board space and are projected after rotation.
'use strict';

function drawRider(c, rider, x, y, scale, color = '#ff5017', hero = false) {
  const { spin = 0, flip = 0, lean = 0, hand = 0, down = 0, air = 0, squat = 0, rail = null, boost = false, special = 0, windup = 0 } = rider;
  const pi = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs;
  const orbit = sin(special * pi);
  const flying = air > 0 ? 1 : 0, crash = down > 0 ? sin(pi * down / 0.82) : 0;
  const crouch = 0.16 * windup + 0.14 * squat + 0.19 * hand + 0.07 * flying + 0.1 * (boost ? 1 : 0) + 0.18 * crash;
  const yaw = spin + 0.68 + lean * 0.4 + (rail ? -0.74 : 0);
  const pitch = flip * (1) + crash * 2 * pi;
  const tilt = -lean * 0.26 + (rail ? 0.1 : 0) + sin(Math.min(1, air * 5) * pi) * 0.16 - 0.43 * hand + 0.22 * orbit + crash * 0.72;
  const cy = cos(yaw), sy = sin(yaw), cp = cos(pitch), sp = sin(pitch), ct = cos(tilt), st = sin(tilt);
  const nova = hero && rider.rider === 'nova';
  if (nova) color = '#fa087e';
  if (rider.gear) color = rider.gear.color;
  const ink = '#091634', dark = '#15254a', mid = '#284477', light = '#3e5e91', neon = nova ? '#00faff' : '#e2fe12';
  const shadow = rider.gear?.trim || (nova ? '#890048' : hero ? '#ad2817' : '#162855'), bright = rider.gear?.coat ? '#eeffff' : nova ? '#ff77ae' : hero ? '#ff942c' : '#f4ffff';
  const origin = 0.78 - crouch * 0.6;
  const transform = ([a, b, d]) => {
    const u = cy * a - sy * d, v = sy * a + cy * d;
    b -= origin;
    const X = u * ct - b * st, Y = u * st + b * ct, Z = Y * sp + v * cp;
    return [X, -(Y * cp - v * sp + origin) + 0.245 * Z, Z];
  };
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const poly = (arr, fill, edge, w = 0.012) => {
    c.beginPath();
    arr.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b));
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = w;
      c.stroke();
    }
  };
  const seg = (a, b, col, w) => {
    c.beginPath();
    c.moveTo(...a.slice(0, 2));
    c.lineTo(...b.slice(0, 2));
    c.lineWidth = w;
    c.strokeStyle = col;
    c.stroke();
  };
  const dot = (a, rx, ry, col, edge, angle = 0) => {
    c.beginPath();
    c.ellipse(a[0], a[1], rx, ry, angle, 0, pi * 2);
    c.fillStyle = col;
    c.fill();
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = 0.016;
      c.stroke();
    }
  };
  const mix = (a, b, t) => a.map((n, i) => n * (1 - t) + b[i] * t);
  const push = (a, dx, dy) => [a[0] + dx, a[1] + dy, a[2]];
  const queue = [];
  const layer = (z, fn) => queue.push({ z, fn });
  const part = (a, b, w1, w2, base, hi, shade, offset = 0, band = false) => {
    a = transform(a);
    b = transform(b);
    layer((a[2] + b[2]) * 0.5 + offset, () => {
      const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const p = (t, n) => {
        const w = (w1 * (1 - t) + w2 * t) * n;
        return push(mix(a, b, t), -sin(angle) * w, cos(angle) * w);
      };
      const outline = [p(0, 0.78), p(-0.09, 0), p(0, -0.8), p(0.22, -1), p(0.89, -1.04), p(1, -0.8), p(1.07, 0), p(1, 0.9), p(0.7, 1.03), p(0.35, 0.94)];
      poly(outline, base, ink, 0.018);
      poly([p(0, -0.77), p(0.25, -1), p(0.89, -0.98), p(1, -0.74), p(1, 0.62), p(0.83, -0.4), p(0.72, -0.02), p(0.52, -0.55), p(0.3, -0.38)], shade);
      poly([p(0.02, 0.72), p(0.28, 0.87), p(0.68, 0.99), p(0.48, 0.58), p(0.61, 0.22), p(0.23, 0.56)], hi);
      if (band) {
        poly([p(0.62, -1), p(0.79, -1), p(0.86, 1), p(0.71, 1)], ink);
        poly([p(0.55, -1), p(0.60, -1), p(0.69, 1), p(0.64, 1)], '#f9f1e4');
      }
    });
  };

  // Nose and tail, sidewall, die-cut deck graphic
  const rim = [
    [-1, 0.13, -0.05],
    [-0.96, 0.075, -0.155],
    [-0.8, 0.058, -0.18],
    [0.81, 0.058, -0.18],
    [0.96, 0.075, -0.155],
    [1, 0.085, -0.065],
    [1, 0.085, 0.065],
    [0.96, 0.075, 0.155],
    [0.8, 0.058, 0.18],
    [-0.81, 0.058, 0.18],
    [-0.96, 0.075, 0.155],
    [-1, 0.13, 0.05]
  ];
  const board = ([u, v, w]) => {
    if(nova) return transform([u + orbit*.3,v-orbit*.36-w*sin(special*pi*2),w*cos(special*pi*2)]);
    const a = special * pi * 4;
    return transform([u * cos(a) - w * sin(a), v - orbit * 0.35, u * sin(a) + w * cos(a)]);
  };
  const deck = rim.map(board);
  layer(cp * 0.79 + 0.12 * st, () => {
    const wall = deck.map(a => push(a, 0, 0.034));
    poly(wall, ink, ink);
    for (let i = 0; i < deck.length; i++) {
      const j = (i + 1) % deck.length;
      poly([deck[i], deck[j], wall[j], wall[i]], ink);
    }
    poly(deck, rider.gear?.deck || neon, ink, 0.014);
    poly([
      [-0.91, 0.095, -0.08],
      [-0.24, 0.07, 0.09],
      [-0.16, 0.07, 0.01],
      [0.46, 0.07, 0.14],
      [0.13, 0.07, -0.02],
      [0.84, 0.1, 0.05],
      [0.27, 0.07, -0.13],
      [-0.01, 0.07, -0.11],
      [-0.1, 0.07, -0.04]
    ].map(board), ink);
    if(rider.gear?.board) for(const u of [-.15,0,.15]) seg(board([u-.065,.058,-.14]),board([u+.065,.058,.14]),'white',.05);
    seg(deck[2], deck[3], '#f5ff87', 0.015);
  });
  const top = 0.88 - crouch, shoulder = top + 0.38;
  for (const sign of[-1, 1]) {
    const foot = [sign * (0.37 + orbit * 0.16), 0.17 + orbit * 0.22, -0.01], knee = [sign * 0.41, 0.48 - 0.45 * crouch, 0.12 + crouch * 0.76], hip = [sign * 0.14, top - 0.03, -0.05 - crouch * 0.23];
    part(foot, knee, 0.135, 0.136, dark, light, ink, 0.01);
    part(knee, hip, 0.165, 0.175, mid, light, dark, 0.02);
    part([foot[0], foot[1] - 0.008, -0.13], [foot[0], foot[1] - 0.008, 0.146], 0.11, 0.092, ink, mid, '#02091c', -0.04);
    const boot = transform(foot);
    layer(boot[2] - 0.13, () => {
      seg(push(boot, -0.055, -0.045), push(boot, 0.045, -0.027), '#f0f3f6', 0.028);
      seg(push(boot, -0.072, 0.036), push(boot, 0.07, 0.043), mid, 0.04);
    });
    const arm = [sign * 0.238, shoulder, -sign * 0.078 + 0.07];
    let elbow = [sign * (0.55 + flying * 0.06), shoulder - 0.16 + sign * 0.115 + lean * 0.22 * sign, 0.03 + sign * 0.06];
    let glove = [sign * (0.86 + flying * 0.1), shoulder - 0.31 + sign * 0.18 + lean * 0.38 * sign + 0.12 * flying, -0.03 + sign * 0.1];
    if (sign === (rider.grabType==='NOSE'?1:-1)) {
      elbow = mix(elbow, [sign*.51, 0.59, 0.1], hand);
      glove = mix(glove, [sign*(rider.grabType==='INDY'?.56:.78), 0.126, 0.1], hand);
    } else {
      elbow[1] += hand * 0.16;
      glove[1] += hand * 0.32;
    }
    part(arm, elbow, 0.125, 0.108, color, bright, shadow, 0, true);
    part(elbow, glove, 0.113, 0.085, color, bright, shadow, -0.012);
    const g = transform(glove);
    layer(g[2] - 0.055, () => {
      dot(g, 0.093, 0.106, ink);
      seg(push(g, -0.058, -0.046), push(g, 0.023, -0.067), mid, 0.027);
      dot(push(g, -sign * 0.068, 0.012), 0.042, 0.045, dark);
    });
  }
  const waist = [-0.03, top - 0.1, -0.055], neck = [0.06, shoulder + 0.03, 0.082 + crouch * 0.22];
  part(waist, neck, 0.278, 0.255, color, bright, shadow, 0.026);
  const emblem = transform([-0.085, top + 0.174, -0.18]);
  if (cy > 0.12 && cp > -0.65) {
    layer(emblem[2] - 0.021, () => {
      c.save();
      c.translate(emblem[0], emblem[1]);
      c.rotate(-tilt + pi * (1 - cp) / 2);
      c.scale(0.42 + 0.48 * cy, 0.88);
      poly([[-0.119, 0.086], [0.002, -0.093], [0.055, -0.008], [0.097, -0.07], [0.17, 0.085], [0.075, 0.085], [0.034, 0.015], [-0.006, 0.085]], '#fff6d5');
      seg([-0.124, 0.122], [0.139, 0.122], ink, 0.023);
      c.restore();
    });
  }
  const hood = transform([0.05, shoulder + 0.005, 0.009]);
  layer(hood[2] - 0.076, () => {
    dot(hood, 0.245, 0.134, shadow, ink, -tilt);
    seg(push(hood, -0.145, -0.015), push(hood, 0.115, 0.008), color, 0.13);
    seg(push(hood, -0.134, -0.055), push(hood, 0.035, -0.051), bright, 0.021);
  });
  const hd = transform([0.093, shoulder + 0.225, 0.12 + crouch * 0.23]);
  layer(hd[2] - 0.116, () => {
    c.save();
    c.translate(hd[0], hd[1]);
    c.rotate(-tilt + pitch);
    dot([0, 0], 0.195, 0.211, ink, ink);
    dot([-0.013, -0.028], 0.176, 0.169, nova ? '#f1fdff' : dark);
    if (nova) {
      dot([-0.056,-0.211],0.069,0.068,'#fff',ink);
      for (const d of [-1,1]) {
        for (let i=0;i<9;i++) dot([d*(0.13+i*0.025)-i*0.023,0.09+0.032*i+0.04*sin(i*0.7+air*7)],0.038,0.036,i===7?neon:ink);
      }
    }
    poly([[-0.169, -0.074], [-0.125, -0.146], [-0.03, -0.19], [0.038, -0.182], [-0.061, -0.15], [-0.116, -0.066]], light);
    seg([-0.18, 0.014], [0.18, 0.014], '#030d25', 0.065);
    seg([-0.18, 0.005], [0.17, 0.005], '#446298', 0.021);
    const turn = sin(yaw - 0.79), face = cos(yaw - 0.79);
    if (face < 0.52) {
      const pos = turn * 0.158;
      dot([pos, 0.025], 0.035 + 0.143 * (1 - face) / 2, 0.081, nova ? neon : '#ff7e09', ink);
      seg([pos - 0.027, 0.004], [pos + 0.031, -0.004], '#ffdd4d', 0.041);
      dot([pos + 0.02, -0.01], 0.012, 0.012, 'white');
    } else {
      seg([0.01, -0.011], [0.01, 0.041], '#effaff', 0.05);
      seg([0.009, -0.012], [0.01, 0.025], mid, 0.017);
    }
    c.restore();
  });
  queue.sort((a, b) => b.z - a.z).forEach(entry => entry.fn());
  c.restore();
}
