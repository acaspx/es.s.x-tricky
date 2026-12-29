// Scenery in metres. +Z faces the camera and +Y points up.
// Front faces also form the cached silhouettes for Classic.
'use strict';
const Festival = (() => {
  const { sin, cos, PI } = Math,
    tau = PI * 2;
  const snow = 0xfafcff,
    ink = 0x112847,
    teal = 0x27e6ff,
    red = 0xf44824,
    amber = 0xffba3d,
    pink = 0xff539d;
  const models = {};
  function model(name, build) {
    const facets = [];
    const face = (color, ...points) => facets.push({ color, points });
    function side(color, gain) {
      return [16, 8, 0].reduce((c, n) => c + (Math.round(((color >> n) & 255) * gain) << n), 0);
    }
    function solid(outline, z, depth, c) {
      const front = outline.map(([x, y]) => [x, y, z + depth / 2]);
      const back = outline.map(([x, y]) => [x, y, z - depth / 2]);
      face(side(c, 0.72), ...back);
      for (let i = 0; i < front.length; i++) {
        const j = (i + 1) % front.length;
        face(side(c, [0.62, 0.74, 0.98, 0.83][i % 4]), front[i], front[j], back[j], back[i]);
      }
      face(c, ...front);
    }
    function box(x, y, z, w, h, d, c, angle = 0) {
      const u = cos(angle),
        v = sin(angle);
      solid(
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1]
        ].map(([a, b]) => [x + (a * w * u - b * h * v) / 2, y + (a * w * v + b * h * u) / 2]),
        z,
        d,
        c
      );
    }
    function bar(x, y, X, Y, z, width, c) {
      box(
        (x + X) / 2,
        (y + Y) / 2,
        z,
        Math.hypot(X - x, Y - y) + width * 0.4,
        width,
        width,
        c,
        Math.atan2(Y - y, X - x)
      );
    }
    build(box, bar, solid, face);
    models[name] = facets;
  }
  model('lift', (box, bar) => {
    box(0, 18, 0, 104, 0.13, 0.14, ink);
    for (const d of [-1, 1]) {
      const x = d * 16;
      box(x, 7.9, -1.8, 0.49, 20.2, 0.62, ink);
      box(x, 17.81, -0.85, 3.4, 0.42, 2.45, ink);
      for (const j of [-1, 1]) bar(x, 15, x + j * 1.36, 17.77, -1.79, 0.28, ink);
      box(x, 18.09, -0.88, 3.54, 0.17, 2.49, snow);
      box(x, 1.2, -1.8, 1.1, 5.1, 1.31, 0xd14129);
    }
  });
  model('cabin', (box, bar, solid, face) => {
    box(0, -0.66, 0, 0.15, 1.51, 0.23, ink);
    box(0, 0, 0, 0.78, 0.26, 0.34, ink);
    solid(
      [
        [-1.48, -4.2],
        [1.48, -4.2],
        [1.93, -3.5],
        [1.77, -1.71],
        [1.3, -1.22],
        [-1.3, -1.22],
        [-1.77, -1.71],
        [-1.93, -3.5]
      ],
      0,
      2.44,
      red
    );
    box(0, -2.52, 0, 3.7, 1.52, 2.53, ink);
    for (const d of [-1, 1]) {
      box(d * 0.86, -2.52, 1.29, 1.42, 1.21, 0.06, 0x246085);
      bar(d * 0.87 - 0.42, -2.89, d * 0.87 + 0.23, -2.12, 1.33, 0.065, teal);
    }
    box(0, -1.24, 0, 3.13, 0.17, 2.36, snow);
    box(0, -3.53, 1.25, 3.33, 0.11, 0.08, amber);
    for (let j = 0; j < 13; j++) {
      const x = j * 0.24 - 1.46,
        y = j % 3 ? -3.78 : -4.06;
      face(snow, [x, -3.61, 1.26], [x + 0.085, -3.61, 1.26], [x + 0.085, y, 1.26], [x, y, 1.26]);
    }
  });
  model('stone', (box, bar, solid) => {
    // Separate, irregular strata wrapping the opening, with a shelf of snow.
    const rows = [
      [-22, -15.7, -12.9, -8, -4, 0, 5, 8.7, 13.3, 16.2, 22],
      [-3, 9, 13, 15, 16.6, 16.9, 16.1, 15.2, 12.6, 9, -3]
    ];
    const rock = [0x843835, 0xb44734, 0xd76a3b, 0xf38c50, 0xbb5539, 0xeb7943, snow];
    const coords = (i, j) => {
      const x = rows[0][i],
        edge = Math.abs(x) / 22;
      return [
        x * (1 + j * 0.086 * edge),
        rows[1][i] + [0, 1.2, 2.5, 3.1, 4.9, 6, 6.6, 7][j] * (1 + 2 * edge ** 4) + 0.44 * sin(i * 2.4 + j * 0.7)
      ];
    };
    for (let j = 0; j < rock.length; j++)
      for (let i = 0; i < 10; i++)
        solid(
          [coords(i, j), coords(i + 1, j), coords(i + 1, j + 1), coords(i, j + 1)],
          0,
          7 + 1.2 * cos(j * 1.4) + 0.36 * sin(i),
          rock[j]
        );
  });
  model('balloon', (box, bar, solid, face) => {
    box(0, 0.58, 0, 1.5, 1.18, 1.36, 0x873824);
    box(0, 1.09, 0, 1.63, 0.23, 1.48, amber);
    for (const d of [-1, 1]) bar(d * 0.65, 1.09, d * 1.38, 3.57, 0.3, 0.092, ink);
    box(0, 2.77, 0, 0.48, 1.04, 0.47, amber);
    const rings = [
      [3.4, 1.42],
      [5.8, 3.1],
      [8.7, 4.55],
      [11, 4.86],
      [13, 4.15],
      [14.45, 2.65],
      [15.1, 0.48],
      [15.11, 0]
    ];
    const p = (i, j) => [sin((i * tau) / 20) * rings[j][1], rings[j][0], cos((i * tau) / 20) * rings[j][1]];
    for (let j = 0; j < rings.length - 1; j++)
      for (let i = -10; i < 10; i++)
        face(
          j === 0
            ? 0xcf5221
            : [0xfd6427, 0xf94925, 0xffdfad, 0xfff7db, 0xce292c, 0xf13729, amber, 0xffca59][(i + 80) % 8],
          p(i, j),
          p(i + 1, j),
          p(i + 1, j + 1),
          p(i, j + 1)
        );
  });
  model('bridge', (box) => {
    box(0, 13.2, 0, 112, 1.1, 3, ink);
    box(0, 13.39, 1.51, 112, 0.21, 0.1, teal);
    for (const d of [-1, 1]) {
      box(d * 15, 6.1, 0, 1.35, 14, 2, ink);
      box(d * 15, 7, 1, 0.27, 11, 0.11, pink);
    }
  });
  model('metro', (box, bar, solid) => {
    solid(
      [
        [-5.5, 0],
        [5.5, 0],
        [5.85, 0.46],
        [5.23, 2.75],
        [4.54, 3.03],
        [-4.54, 3.03],
        [-5.23, 2.75],
        [-5.85, 0.46]
      ],
      0,
      2.77,
      snow
    );
    box(0, 1.63, 0, 11.13, 1.46, 2.84, ink);
    for (let i = -4; i <= 4; i++) box(i * 1.18, 1.65, 1.44, 1, 0.96, 0.08, i % 3 ? teal : 0x4d8efa);
    box(0, 0.53, 1.39, 11.27, 0.29, 0.1, pink);
    for (let j = -3; j <= 3; j++) box(j * 0.35, 0.53, 1.47, 0.17, 0.32 + 0.09 * (3 - Math.abs(j)), 0.08, ink);
    box(5.42, 0.52, 1.47, 0.51, 0.27, 0.1, teal);
  });
  model('frame', (box, bar) => {
    for (const d of [-1, 1]) {
      bar(0, 0, d * 8, -19, -1, 0.8, ink);
      bar(0, 0, d * 8, -19, -0.52, 0.29, pink);
    }
  });
  model('wheel', (box, bar) => {
    for (let i = 0; i < 32; i++) {
      const a = (tau * i) / 32,
        b = a + tau / 32;
      for (const r of [11, 12.5])
        bar(r * cos(a), r * sin(a), r * cos(b), r * sin(b), 0, 0.21, r === 11 ? snow : pink);
      bar(0, 0, 12.5 * cos(a), 12.5 * sin(a), -0.07, 0.108, i % 2 ? teal : snow);
    }
    box(0, 0, 0.12, 2.65, 2.65, 0.54, pink, PI / 4);
    box(0, 0, 0.41, 1.62, 1.62, 0.14, snow, PI / 4);
  });
  model('pod', (box) => {
    box(0, -0.88, 0, 1.69, 1.97, 1.94, pink);
    box(0, -0.74, 0, 1.71, 1.04, 1.98, ink);
    box(0, -0.74, 1, 0.98, 0.68, 0.1, amber);
    box(0, 0.16, 0, 2.02, 0.26, 2.4, snow);
  });
  // Long wings and a forked tail read against the snow even at a distance.
  model('kite', (box, bar, solid, face) => {
    for (const d of [-1, 1]) {
      face(
        ink,
        [0, 0, 0.6],
        [0.89 * d, 0.38, 0.22],
        [1.78 * d, 0.23, -0.36],
        [0.81 * d, 0.17, -0.19],
        [0, -0.14, -0.42]
      );
      face(ink, [0, 0, 0.32], [0.36 * d, -0.08, -0.94], [0, -0.14, -0.42]);
      face(snow, [0.15 * d, 0.05, 0.46], [0.83 * d, 0.34, 0.23], [0.71 * d, 0.23, 0.13]);
    }
  });
  model('airship', (box, bar, solid, face) => {
    // Rings of elliptical ribs. The nose travels towards positive X.
    const p = (i, j) => {
      const t = (j * PI) / 12,
        a = (i * tau) / 16;
      return [-8 * cos(t), 3.1 * sin(t) * sin(a), 3.1 * sin(t) * cos(a)];
    };
    for (let i = -8; i < 8; i++)
      for (let j = 0; j < 12; j++) {
        const col = j === 2 || j === 9 ? pink : j === 3 ? teal : i >= 2 ? snow : i < -1 ? 0x095bea : ink;
        face(col, p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1));
      }
    for (const d of [-1, 1])
      solid(
        [
          [-8, 0],
          [-8.8, d * 3.64],
          [-7, d * 3.64],
          [-4, 0]
        ],
        0,
        0.48,
        teal
      );
    box(0.47, -3, 0, 4.1, 1.2, 1.92, ink);
    box(0.47, -3.1, 0.98, 3.47, 0.38, 0.14, pink);
    for (let i = 0; i < 11; i++) {
      const x = -3.3 + i * 0.65;
      box(x, 0.1, 3.13 - 0.021 * x * x, 0.27, 0.39 + 1.3 * Math.abs(cos(1.75 * i)), 0.09, teal);
    }
  });
  for (const [i, coat] of [red, teal, amber, pink].entries()) {
    model('fan' + i, (box, bar, solid, face) => {
      box(0, 0.55, 0, 0.53, 1.1, 0.41, ink);
      box(0, 1.09, 0, 0.73, 0.94, 0.54, coat);
      box(0, 1.66, 0, 0.5, 0.51, 0.48, i % 2 ? 0xffb380 : 0x995340);
      box(0, 1.87, 0, 0.56, 0.28, 0.56, ink);
      box(0, 1.7, 0.24, 0.55, 0.14, 0.12, ink);
      box(0, 2.06, 0, 0.18, 0.21, 0.19, coat);
      box(0, 1.47, 0.08, 0.64, 0.18, 0.59, snow);
      face(ink, [-0.25, 0.88, 0.28], [0.25, 0.88, 0.28], [0.25, 1.32, 0.28], [-0.25, 1.32, 0.28]);
      for (let j = -1; j <= 1; j++) {
        const x = j * 0.14;
        face(
          snow,
          [x - 0.04, 0.94, 0.29],
          [x + 0.04, 0.94, 0.29],
          [x + 0.04, j ? 1.11 : 1.26, 0.29],
          [x - 0.04, j ? 1.11 : 1.26, 0.29]
        );
      }
      bar(-0.32, 1.3, -0.6, 1.84, 0, 0.19, coat);
      box(-0.65, 1.93, 0, 0.24, 0.29, 0.26, ink);
    });
  }
  model('wave', (box) => {
    box(0, 0.39, 0, 0.18, 0.82, 0.2, snow);
    box(0, 0.82, 0, 0.27, 0.24, 0.26, ink);
  });
  // The weather station, rotating anemometer and ridged ice share the same
  // facets in 3D and the rasterized fallback. Each kind uses one draw batch.
  model('station', (box, bar, solid, face) => {
    box(0, 2.4, 0, 12, 8.8, 7, 0x1b3451);
    box(0, 7, 0, 13, 0.63, 7.5, snow);
    box(0, 7.8, 0, 8, 1.25, 6.3, 0x466e86);
    for (const side of [-1, 1]) {
      box(5.9 * side, 4.5, 0, 0.4, 4.1, 7.4, red);
      box(5.2 * side, 11.1, 0, 0.13, 7.6, 0.13, ink);
      box(5.2 * side, 14.97, 0, 0.34, 0.48, 0.34, 0xff3b1f);
      for (let j = 0; j < 4; j++) {
        box(6.04 * side, 4.97, -2.5 + j * 1.61, 0.11, 1.1, 1.22, amber);
        box((0.68 + 1.34 * j) * side, 5, 3.52, 1.02, 1.24, 0.07, j % 3 ? amber : 0xffefb3);
      }
      bar(1.2 * side, 0, 4.7 * side, 3.8, 3.56, .31, 0x6086ae);
    }
    const point = (j, i) => {
      const a = (i + j * 0.5) * tau / 12, b = j * PI / 8;
      return [4.7 * cos(a) * cos(b), 8.45 + 4.7 * sin(b), 4.7 * sin(a) * cos(b)];
    };
    for (let j = 0; j < 4; j++) for (let i = 0; i < 12; i++) {
      const c = [0xa6bfd5, 0xc5dced, 0xe6f7ff, snow][Math.min(3, j + (i % 2))];
      face(c, point(j,i), point(j,i+1), point(j+1,i));
      if (j < 3) face(sideShade(j), point(j,i+1), point(j+1,i+1), point(j+1,i));
    }
    function sideShade(j) { return [0x79a3c7, 0xa3c6e1, 0xc7e0ed][j]; }
  });
  model('turbine', (box, bar, solid) => {
    for (let i = 0; i < 3; i++) {
      const a = i * tau / 3;
      const blade = (r, d) => [r * cos(a) - d * sin(a), r * sin(a) + d * cos(a)];
      solid([blade(.42, -.4), blade(6, -.15), blade(6, .08), blade(1.6, .54)], 0, .25, snow);
      solid([blade(5, -.2), blade(5.6, -.17), blade(5.6, .13), blade(5, .18)], .15, .05, red);
    }
    box(0,0,0,1,1,1,amber);
  });
  model('mast', (box) => {
    box(0, 5.4, 0, .44, 12.4, .44, 0x4b7494);
    for(let i = 0; i < 3; i++) box(0, 9.6 + i * .68, 0, .48, .34, .48, red);
  });
  const stations = [65, 481, 882, 1172, 1420, 1638, 1858];
  const lifts = [78, 459, 778, 1402, 1610, 1820],
    arches = [98, 459, 1167, 1616],
    wheels = [72, 493, 1140, 1602];
  const stands = [18, 136, 316, 525, 809, 1101, 1372, 1638, 1662, 1876, 1902];
  function clear(course, z) {
    return (course === 3 ? stations : course === 2 ? wheels : course === 1 ? arches : lifts).some((at) => z > at - 62 && z < at + 14);
  }
  // Double-sided wayfinding at open edges, clear of fork signs and the hidden shelf.
  const stakes = [40, 128, 224, 368, 488, 768, 912, 984, 1280, 1392, 1496, 1592, 1656, 1704, 1792, 1864];
  function marker(z) {
    return stakes.includes(z);
  }
  const flight = [74, 214, 387, 508, 837, 983, 1120, 1303, 1453, 1633, 1769];
  function visit(course, s, range, add) {
    const t = s.reduced ? 0 : s.time;
    const near = (z) => z > s.z - 12 && z < s.z + range;
    if (course === 3) {
      for (let i = 0; i < stations.length; i++) {
        const z = stations[i], d = i % 2 ? -1 : 1;
        if (near(z)) add('station', d * 22, z, 0, 0, 1.22);
        for (let j = 0; j < 2; j++) {
          const at = z + 18 * j + 3;
          if (!near(at)) continue;
          const x = -d * (22 + 7 * j);
          add('mast', x, at, 0);
          add('turbine', x, at - .45, 11.6, z + j * 1.3 + t * 1.25);
        }
      }
    } else for (const z of flight) {
      if (z < s.z - 33 || z > s.z + range + 33) continue;
      if (course === 2) {
        if (z !== 74 && z !== 387 && z !== 983 && z !== 1453) continue;
        const x = ((t * 4.5 + z * 0.38 + 31) % 142) - 71;
        add('airship', x, z + 12, 19 + 1.6 * cos(z + t * 0.57), 0.05 * cos(t * 0.52), 1.18);
      } else {
        // Loose formations in the pines. Ember birds bank in a rising thermal.
        const phase = t * (course ? 0.46 : 0.32) + z;
        for (let i = 0; i < (course ? 3 : 5); i++) {
          const d = i % 2 ? 1 : -1,
            a = phase + (course ? i * 1.91 : 0.04 * i);
          const x = course ? 18 * sin(a) : 23 * sin(a) + d * i * 2.4;
          const lift = s.reduced
            ? 0
            : Math.max(0, 1 - Math.abs(z - s.z - 6) / 42) * Math.max(0, 1 - Math.abs(x - (s.x || 0)) / 17);
          const at = z + (course ? 13 : 6) * cos(a) + i * 2.3;
          if (near(at))
            add(
              'kite',
              x,
              at,
              13 + 4.2 * lift + 1.75 * cos(t * 0.76 + i) + i * 1.39,
              -0.36 * sin(a) + d * 0.48 * lift + 0.11 * sin(3 * t + i),
              course ? 1.42 : 0.88
            );
        }
      }
    }
    if (course === 0)
      for (const z of lifts) {
        if (!near(z)) continue;
        add('lift', 0, z, 0);
        for (let i = 0; i < 5; i++)
          add('cabin', ((i * 20 + t * 3.85 + z) % 100) - 50, z, 18, 0.037 * sin(t * 2 + i));
      }
    if (course === 1)
      for (const z of arches) {
        if (near(z)) add('stone', 0, z, 0);
        for (let i = 0; i < 3; i++) {
          const at = z - 44 + i * 34;
          if (near(at))
            add(
              'balloon',
              [-14, 11, 24][i] + 2 * sin(t * 0.25 + i),
              at,
              12 + i * 5 + 1.5 * sin(t * 0.64 + i),
              0.042 * cos(t * 0.58 + i),
              [0.79, 1, 0.61][i]
            );
        }
      }
    if (course === 2)
      for (const z of wheels) {
        if (near(z)) {
          const x = z === 493 ? -28 : 28,
            turn = t * 0.18;
          add('frame', x, z, 17);
          add('wheel', x, z, 17, turn);
          for (let i = 0; i < 16; i++) {
            const a = turn + (i * tau) / 16;
            add('pod', x + 12.5 * cos(a), z - 0.89, 17 + 12.5 * sin(a));
          }
        }
        const at = z + 41;
        if (near(at)) {
          add('bridge', 0, at, 0);
          for (let i = 0; i < 4; i++) {
            const x = ((t * 14 + at + 8) % 155) - 77.5 + 12 * (i - 1.5);
            if (Math.abs(x) < 52) add('metro', x, at, 13.76);
          }
        }
      }
    for (const base of stands) {
      if (course === 3 && base > 30 && base < 1600) continue;
      if (base < s.z - 30 || base > s.z + Math.min(range, 78)) continue;
      for (const side of [-1, 1])
        for (let i = 0; i < 12; i++) {
          const z = base + i * 1.46;
          if (!near(z)) continue;
          const x = side * (12.12 + 0.41 * sin(i * 3)),
            phase = t * 5 - i * 0.72 + side * 0.68 + 0.42 * sin(i * 12),
            cheer = s.reduced
              ? 0
              : Math.max(
                  s.applause || 0,
                  s.signature ? 1.35 : 0,
                  (0.45 * Math.max(0, side * (s.x || 0) - 7)) / 3
                ) * Math.max(0, 1 - Math.abs(z - s.z - 9) / 31);
          const y = 0.26 + (s.reduced ? 0 : Math.max(0, sin(phase)) * (0.094 + 0.43 * cheer));
          add('fan' + ((i + side + base) % 4), x, z, y);
          add('wave', x + 0.31, z - 0.03, y + 1.36, -0.87 + 0.42 * cheer + 0.61 * sin(phase));
        }
    }
  }
  // Sample weather by distance. Rendering quality and reduced motion may
  // change density but never alter the course, challenge replay or handling.
  function weather(course, z) {
    const shelter = Math.max(0, Math.min(1, Math.max(577 - z, z - 751) / 28));
    const front = 0.5 + 0.32 * sin(z / 78 + 1.3) + 0.18 * sin(z / 23);
    if (course === 3) return shelter * (0.62 + 0.38 * front);
    if (course === 1) return 0;
    return (0.16 + 0.84 * front) * shelter * (course === 2 ? 0.52 : 1);
  }
  function gust(course, z) {
    if (course !== 1) return weather(course, z);
    return Math.max(0, Math.min(1, Math.max(577 - z, z - 751) / 28)) * (0.45 + 0.22 * sin(z / 26));
  }
  return { models, visit, clear, weather, gust, marker };
})();
if (typeof module !== 'undefined') module.exports = Festival;
