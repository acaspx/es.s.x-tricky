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
  const mountains = typeof module !== 'undefined' ? require('./courses') : Mountains;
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
  // The lower slopes have a beacon line of their own. Build each silhouette
  // once so the WebGL instance pool and Classic sprite cache stay in sync.
  model('lookout', (box, bar, solid) => {
    const cedar = 0x834336;
    for (const d of [-1, 1]) {
      box(2.1*d, 2.8, 0, .46, 8.6, 3.8, cedar);
      bar(2*d, .1, -2*d, 4.6, 1.95, .28, ink);
      box(2.6*d, 6.2, 0, .26, 3.1, 4.2, cedar);
    }
    box(0, 4.8, 0, 6.4, .58, 5, ink);
    box(0, 6.35, 0, 5.2, 2.6, 4, cedar);
    for (let i=-2; i<=2; i++) {
      box(i, 6.5, 2.03, .83, 1.4, .12, amber);
      box(i, 6.94, 2.12, .75, .38, .08, 0xffefb0);
    }
    solid([[-3.5,7.5],[3.5,7.5],[1,9.6],[-1,9.6]],0,5.3,ink);
    solid([[-3.7,7.9],[3.7,7.9],[1,10],[-1,10]],0,5.4,snow);
    box(.5,10.8,0,.15,3,.17,ink);
    box(1.33,11.75,0,1.66,.91,.1,red);
  });
  model('derrick', (box, bar) => {
    const iron = 0x6c342e;
    for (const d of [-1,1]) {
      bar(d*3,-2,d*1.5,13,0,.56,iron);
      for (let i=0;i<4;i++) bar(d*(2.8-i*.31),i*3,-d*(2.5-i*.31),i*3+3,0,.29,ink);
      box(0,12+d*.75,0,6,.27,3.6,iron);
    }
    for (let i=-2;i<=2;i++) box(i,12,1.6,.14,1.63,.17,ink);
    box(0,14,0,3.8,2,3.5,iron);
    box(0,14,1.76,3.5,.94,.1,amber);
    box(0,15.2,0,5,.5,4.8,snow);
  });
  model('lantern', (box, bar, solid) => {
    box(0,3.6,0,.38,9,.38,ink);
    for (let j=0;j<3;j++) {
      const y=2.9+j*2;
      solid([[-.72,y-.52],[0,y-.97],[.72,y-.52],[.72,y+.52],[0,y+.97],[-.72,y+.52]],0,1.38,j===1?teal:pink);
      box(-.36,y+.13,.71,.1,.55,.05,snow);
      box(0,y-.83,0,1.25,.12,1.45,ink);
      box(0,y+.88,0,1.5,.13,1.5,ink);
    }
    for (const d of [-1,1]) bar(0,7.9,d*1.3,8.5,0,.16,teal);
  });
  model('windpost', (box) => {
    box(0,2,0,.18,6,.18,ink);
    for (let j=0;j<3;j++) box(0,1+j,0,.22,.44,.22,red);
    box(0,4.65,0,.53,.52,.55,amber);
  });
  model('windsock', (box, bar, solid) => {
    for (let i=0;i<5;i++) {
      const x=i*.72, h=.62-.071*i;
      solid([[x,-h],[x+.72,-h+.071],[x+.72,h-.071],[x,h]],0,h*1.45,i%2?snow:red);
    }
  });
  // Paired gold forks flank the last chutes above Almaty.
  model('beacon', (box) => {
    box(0, 2.7, 0, .26, 6.4, .26, ink);
    box(0, .74, 0, .62, 1.61, .62, teal);
    for (const d of [-1, 1]) {
      box(d * .48, 5.78, 0, .17, 1.74, .31, amber, -d * .58);
      box(d * .87, 6.64, 0, .48, .7, .4, ink);
      box(d * .87, 6.64, .24, .39, .52, .12, snow);
    }
    box(0, 5.65, .17, .12, 1.36, .1, teal);
  });
  // Shared collision silhouettes. Amber-and-black pads deflect, timber
  // crates splinter, and trees with blue ribbons yield at speed.
  model('bumper', (box, bar) => {
    box(0, 1.23, 0, 1.56, 2.46, 1.28, ink);
    box(0, 1.22, .02, 1.66, 1.95, 1.32, amber);
    for (const y of [.62, 1.23, 1.84]) for (const d of [-1,1])
      bar(d*.64, y-.19, 0, y+.19, .71, .24, ink);
    box(0, 2.43, 0, 1.65, .14, 1.34, snow);
  });
  model('crate', (box, bar) => {
    box(0,.64,0,1.94,1.28,1.66,0x713031);
    for (let j=-2;j<=2;j++) box(j*.38,.65,.86,.35,1.08,.08,j%2 ? 0xcd653a : 0xdf803e);
    for (const d of [-1,1]) {
      box(0,.65+d*.55,.94,2,.12,.08,0xffc36d);
      bar(-.8,.65+d*.5,.8,.65-d*.5,1,.16,0xffcf82);
      box(.89*d,.65,0,.13,1.34,1.97,ink);
    }
    box(0,1.29,0,2,.1,1.75,snow);
  });
  model('sapling', (box, bar, solid) => {
    box(0, .72, 0, .28, 1.44, .28, 0x692738);
    for (let j=0;j<3;j++) {
      const w = .88-.16*j, h = .83+.64*j;
      solid([[-w,h],[w,h],[0,h+1.33]],0,w,0x0b5969);
      solid([[-w*.72,h+.39],[w*.72,h+.39],[0,h+1.33]],.12,w,snow);
      for (const d of [-1,1]) bar(0,h+.41,d*w*.88,h+.13,w*.54,.13,0x137985);
    }
    box(0,1.1,0,1.6,.2,1,teal);
    box(0,.35,0,.36,.4,.36,teal);
  });
  model('shard', (box) => {
    box(0,0,0,.18,.78,.19,0xcd713d);
    box(0,.35,0,.22,.26,.22,snow);
  });

  // Bake the architecture once per mountain for both projections. Coordinates
  // are measured from the front sill. The back piles extend into the slope.
  const districts = [
    [0x60352f,0xe28a4d,0xffdb87], [0x4c2742,0xeb5035,0xffba34],
    [0x210d53,0xff1677,0x50ffff], [0x154474,0x269aff,0xa1fffb],
    [0x102651,0xffb326,0xffefa4], [0x17578d,0xf24723,0x86ffff], [0x903f32,0x12cfd1,0xffd470]
  ];
  function facade(course, o, emit) {
    const [wall, accent, light] = districts[course];
    const { x, z, w, h, end } = o;
    function face(left, right, low, high, at, color) {
      emit(color, [x+left,at,low], [x+right,at,low], [x+right,at,high], [x+left,at,high]);
    }
    function top(a,b,left,right,y,color) {
      emit(color,[x+left,a,y],[x+right,a,y],[x+right,b,y],[x+left,b,y]);
    }
    for (const dir of [-1,1]) {
      const at = x + w * dir;
      for (let j=z;j<end;j+=2) {
        const k = Math.min(end,j+2);
        emit(dir<0 ? ink : wall,[at,j,-18],[at,k,-18],[at,k,h],[at,j,h]);
        emit(accent,[at+.02*dir,j,h-.5],[at+.02*dir,k,h-.5],[at+.02*dir,k,h-.15],[at+.02*dir,j,h-.15]);
      }
    }
    face(-w,w,-2,h,z,wall);
    const floors = Math.max(1,Math.floor(h/3.1));
    const windows = Math.floor(w*1.8);
    for (let j=0;j<floors;j++) {
      const base = h - 2.58 - j*3.05;
      face(-w,w,base-.25,base+1.44,z-.03,ink);
      for (let i=0;i<windows;i++) {
        const p = (2*w-.32)/windows;
        const left = -w+.22+p*i;
        face(left,left+p-.12,base,base+1.21,z-.06,(i+j*3)%4 ? light : 0x255588);
        face(left,left+p-.12,base+1.03,base+1.21,z-.09,snow);
      }
      face(-w,w,base-.5,base-.26,z-.06,accent);
    }
    face(-w,w,h-.9,h-.21,z-.12,accent);
    face(-w,w,h-.21,h,z-.14,snow);
    top(z,end,-w,w,h,0xc3ddfa);
    for (const dir of [-1,1]) {
      top(z,end,dir*(w-.42),dir*w,h+.025,accent);
      for (let j=z+.65;j<end-1.8;j+=2.45)
        emit(ink,[x,j+1.1,h+.05],[x+dir*w*.68,j,h+.05],
          [x+dir*w*.68,j+.59,h+.05],[x,j+1.69,h+.05]);
    }
  }
  // A silhouette per mountain. One instanced model doubles as the source
  // for Classic's cached sprite. All structures stand beyond the fence.
  const skylineProps=['belfry','trestle','halo','radar','pavilion','chorten','oasis'];
  model('belfry',(box,bar,solid)=>{
    box(0,5,0,4.6,14,4.6,0xa36742);
    for(const d of [-1,1]){
      box(d*2.13,5,2.29,.34,14,.34,0x532b32);
      for(let j=0;j<4;j++){
        const y=1+j*2.4;
        box(d*.9,y,2.32,.96,1.6,.18,ink);
        box(d*.9,y,2.43,.66,1.26,.09,0xffc46b);
        box(d*.9,y,2.52,.085,1.32,.08,0x6c4430);
        box(d*.9,y-.74,2.53,1.15,.14,.28,snow);
      }
      bar(d*2.9,11.7,0,17.8,2.42,.48,snow);
    }
    solid([[-3,11.65],[0,17.9],[3,11.65]],0,5.1,0x193157);
    for(const [r,c,z] of [[1.5,ink,2.54],[1.27,0xffe798,2.68]]){
      solid(Array.from({length:20},(_,i)=>[r*cos(i*PI/10),10.56+r*sin(i*PI/10)]),z,.13,c);
    }
    for(let i=0;i<12;i++) box(1.09*sin(i*PI/6),10.56+1.09*cos(i*PI/6),2.8,.09,.23,.09,ink,-i*PI/6);
    bar(0,10.56,-.56,11.05,2.9,.12,ink);
    bar(0,10.56,.88,10.85,2.9,.11,ink);
    box(0,17.9,0,.12,2.6,.12,ink);
    solid([[0,19.2],[2.24,18.68],[0,18.2]],0,.12,red);
  });
  model('trestle',(box,bar,solid)=>{
    for(const z of [-3,2]) {
      for(const x of [-6,0,6]){
        for(const d of [-1,1]) bar(x+d*2.65,-3,x+d*1.76,12,z,.46,0x683330);
        for(let j=0;j<3;j++){
          const y=j*4;
          for(const d of [-1,1]) bar(x+2*d,y,x-2*d,y+4,z+.18,.24,0xcf7042);
          box(x,y,z+.21,6,.36,.44,0x713232);
        }
      }
      box(0,12,z,19,.91,1.2,ink);
      box(0,12.55,z,19,.2,1.3,snow);
    }
    for (const x of [-6,0,6]){
      solid([[x-1.5,13],[x-2.65,15.8],[x+2.65,15.8],[x+1.5,13]],0,4.8,0xc94b22);
      for(const d of [-1,1]) box(x+1.3*d,12.86,2.42,.8,.8,.2,ink,.78);
      box(x,15.84,0,5.5,.31,5,amber);
      box(x,16.14,0,4.72,.34,4.4,snow);
    }
  });
  model('halo',(box,bar)=>{
    for(const d of [-1,1]) {
      bar(d*3,-11,d*4.8,0,-.6,.89,ink);
      bar(d*3,-11,d*4.8,0,-.12,.14,teal);
    }
    for(let i=0;i<32;i++){
      const a=i*PI/16, x=cos(a), y=sin(a);
      box(5*x,5*y,0,1.07,1.1,1.12,ink,a);
      box(5*x,5*y,.6,.46,.86,.15,i<16 ? pink : teal,a);
      box(4.39*x,4.39*y,.4,.12,.93,.14,snow,a);
    }
    for(const x of [-1.8,0,1.8]) for(const d of [-1,1])
      bar(x-.63,d*1.56,x+.62,0,0,.51,x ? teal : snow);
  });
  model('radar',(box,bar,solid)=>{
    for(const d of [-1,1]) bar(4.2*d,-3,d,10,0,.85,0x254472);
    for(let i=0;i<5;i++){
      const w=3.2-i*.48;
      bar(-w,i*2,w,i*2,0,.27,0x97cdeb);
      bar(w*(i%2?1:-1),i*2,-(w-.48)*(i%2?1:-1),i*2+2,0,.25,0x6c93b1);
    }
    box(0,10,0,3,2,3,red);
    for(let j=0;j<12;j++){
      const u=j*PI/12, v=u+PI/12;
      const rim=t=>[6.7*cos(t)-1,15-1.84*cos(t)-4.77*sin(t)];
      const a=rim(u),b=rim(v);
      solid([a,b,[-1,15]],0,2.44,j%2 ? 0x84b2ce : 0xc4e6ff);
      bar(...a,...b,1.29,.18,snow);
    }
    bar(-1,15,1,20,1.4,.19,ink);
    for(const d of [-1,1]) bar(-1+5*d,15-1.36*d,1,20,1.4,.13,ink);
    box(1,20,1.4,.83,.83,.83,0xff5538,.31);
  });
  model('pavilion',(box,bar,solid)=>{
    box(0,3,0,8.4,11,7,0x112b63);
    for(let j=-3;j<=3;j++){
      box(j*1.1,4,3.57,.71,5,.19,0xff9e43);
      box(j*1.1,5,3.68,.47,2.97,.13,0xffed99);
      box(j*1.1,7.4,3.65,.68,.68,.19,teal,PI/4);
    }
    for(const y of [1.1,6.83,8.14]){
      box(0,y,0,9.6,.31,8,amber);
      box(0,y+.23,0,9.68,.22,8.14,snow);
    }
    for(let j=0;j<10;j++) {
      const w=4.97*cos(j*.154);
      box(0,8.7+j*.53,0,2*w,.56,1.8*w,j%3===2 ? 0x51f5ee : 0x147b9b);
    }
    box(0,14.4,0,.18,3.2,.18,amber);
    for(const d of [-1,1]) bar(0,15.75,d*.46,14.6,0,.21,0xfff5b1);
    for(const d of [-1,1]) for(let j=0;j<6;j++){
      const x=d*(4+j*1.3), y=8.6-.17*j*(5-j);
      bar(x,y,x+1.3*d,8.6-.17*(j+1)*(4-j),.35,.069,ink);
      box(x,y-.56,.39,.68,.92,.68,0xff6023);
      box(x,y-.56,.76,.41,.75,.09,0xffdf77);
    }
  });
  model('chorten',(box,bar,solid)=>{
    for(let i=0;i<5;i++) box(0,i-1,0,8-i*.7,1.12,8-i*.7,i===3?0x962f24:snow);
    for(let i=0;i<8;i++){
      const w=5.36*cos(i*.18);
      box(0,3.82+.36*i,0,w,.38,w,i%2?0xd8edff:snow);
    }
    box(0,6.84,0,2.76,1.76,2.76,amber);
    for(let i=0;i<11;i++) box(0,7.87+.29*i,0,3.32-i*.28,.31,3.32-i*.28,i%2?0xf58d30:0xffd34c);
    for(const d of [-1,1]) for(let j=0;j<11;j++){
      const x=d*j*.86,y=9.8-.51*j+.034*(j-5)**2;
      const end=y-.51+.034*(2*j-9);
      bar(x,y,x+.86*d,end,1.5,.059,ink);
      const tint=[0x275feb,snow,red,0x00b594,amber][j%5];
      solid([[x,y],[x+.77*d,end],[x+.67*d,end-.77],[x+.07*d,y-.93]],1.5,.065,tint);
    }
  });
  // Windcatcher with recessed vents, stepped parapets and a fan of date palms.
  model('oasis', (box, bar, solid, face) => {
    const clay=0xc96c44, sand=0xffbe76, shade=0x72333a;
    box(0,3,0,10,10,8,clay);
    box(0,8,0,10.7,.5,8.7,sand);
    box(-1,12,0,5.6,11,5.6,0xe39456);
    for(const y of [10.9,16.9,17.7]) box(-1,y,0,6.2,.32,6.2,sand);
    for(let i=0; i<3; i++) {
      const x=-2.64+i*1.64;
      box(x,13.9,2.83,1.23,4.8,.09,shade);
      box(1.83,13.9,x+1,.09,4.8,1.23,shade);
      box(x,13.9,2.9,.1,4.8,.14,sand);
    }
    for(let j=-2;j<=2;j++) {
      box(j*2,4.7,4.08,1.26,2.4,.17,shade);
      box(j*2,6,4.21,1.42,.25,.44,sand);
      box(j*2,8.63,3.8,.88,1,.68,clay);
    }
    box(0,2,4.18,10.2,.52,.3,teal);
    for(const d of [-1,1]){
      const h=d===1?10:6.5, x=6.3*d;
      bar(x,-1,x+d,h,4,.44,0x714334);
      for(let i=0;i<10;i++){
        const a=i*tau/10, length=3.3+(i%3)*.35;
        const at=(r,v,w)=>[x+d+r*cos(a)-w*sin(a),h+v,4+r*sin(a)+w*cos(a)];
        const l=at(length*.55,.7,-.6),r=at(length*.55,.7,.6);
        const tip=at(length,-.65+i%2,0),base=at(0,0,0);
        face(i%2?0x276953:0x124957,base,l,tip);
        face(i%2?0x50a858:0x34947c,base,tip,r);
      }
    }
  });
  // Date gardens sit in repeated rows on the pale floor of the basin.
  // One mesh is shared by both renderers and the stands of palms.
  model('datePalm',(box,bar,solid,face)=>{
    bar(0,-2,.45,5.5,0,.47,0x713931);
    bar(.45,5.5,1.05,8.7,0,.36,0x955033);
    for(let j=0;j<8;j++) bar(.06+j*.05,j*.66,.37+j*.05,.12+j*.66,.23,.089,0xe39d5a);
    for(let i=0;i<14;i++){
      const a=i*2.4, crown=i%3===0, r=crown ? 2.4 : 3.8+(i%4)*.22;
      const at=(u,v,w)=>[1.05+r*u*cos(a)-w*sin(a),8.7+v,r*u*sin(a)+w*cos(a)];
      const tip=at(1,crown?2.14:-1.65+(i%3)*.88,0);
      const ridge=at(.53,crown?2.1:1.18,0);
      for(const d of [-1,1]) {
        const edge=at(.5,crown?1.78:.92,d*.55);
        face(d<0?0x1e6055:0x398249,at(0,0,0),edge,ridge);
        face(d<0?0x488940:0x88ac46,ridge,edge,tip);
      }
    }
    for(const d of [-1,1]) box(1.04+d*.4,8.04,.33,.37,.81,.38,0xff9d24,d*.14);
  });
  const gardens=[134,1130,2450,4270,5456];
  function saltFlat(z) {
    // Predictable, distance-locked bands stay put when resetting the camera.
    let k=0;
    for(const at of gardens) k=Math.max(k,1-Math.abs(z-at)/108);
    return k*k*(3-2*k);
  }
  const landmarks=[
    [112,541,1095,1875,2510,3246,3630,4126,4582,5018,5622],
    [145,514,926,1570,2030,2558,2940,3566,3786,4266,4560,5136,5570],
    [125,145,165,531,805,825,845,1484,1504,1524,1986,2400,2420,2440,3210,3580,4014,4302,4322,4342,4950,5530,5550,5570],
    [126,502,976,1351,1724,2005,2370,2894,3630,4214,4566,5164,5662],
    [98,213,535,917,1080,1428,1690,1996,2280,2422,3208,3555,3725,4060,4328,4552,5118,5510,5666],
    [113,503,820,1150,1437,1882,2360,2590,2982,3232,3566,4027,4230,4608,4974,5309,5616],
    [119,475,816,1135,1602,2011,2548,3103,3615,4104,4567,5118,5567]
  ];
  const sentries = ['lookout', 'derrick', 'lantern', 'windpost', 'beacon', 'windpost', 'derrick'];
  const banks = [
    [1964, 2294, 2370, 2496],
    [1944, 2031, 2328, 2484],
    [1950, 1974, 1998, 2022, 2280, 2304, 2328, 2352, 2376, 2400, 2424, 2448, 2472],
    [1932, 1980, 2028, 2284, 2332, 2380, 2428, 2476, 2524],
    [1940, 1980, 2020, 2300, 2340, 2380, 2420, 2460, 2500, 2540],
    [126,226,462,539,980,1188,1598,1690,1820,1936,1996,2040,2296,2360,2468,2520],
    [219,539,1000,1408,1672,1940,2020,2260,2480]
  ];
  for (let i=0;i<banks.length;i++) {
    const step = [88,76,24,48,40,52,92][i];
    for (let z=2580; z<mountains.length-20; z+=step) banks[i].push(z);
  }
  const stations = [65, 481, 882, 1172, 1420, 1638, 1858, 2004, 2320, 2506, 2658, 2886, 3080, 3268];
  const lifts = [78, 459, 778, 1402, 1610, 1820, 2016, 2355, 2516, 2610, 2810, 3002, 3272],
    arches = [98, 459, 1167, 1616, 1996, 2304, 2516, 2782, 2996, 3268],
    wheels = [72, 493, 1140, 1602, 2000, 2468, 2690, 2928, 3160];
  const stands = [18, 136, 316, 525, 809, 1101, 1372, 1638, 1662, 1876, 1902, 1974, 2298, 2446, 2522, 2546, 2600, 2800, 3000, 3252, 3290, 3314];
  function clear(course, z) {
    return (course === 3 ? stations : course === 2 ? wheels : course === 1 ? arches : lifts).some((at) => z > at - 62 && z < at + 14);
  }
  // Double-sided wayfinding at open edges, clear of fork signs and the hidden shelf.
  const stakes = [40, 128, 224, 368, 488, 768, 912, 984, 1280, 1392, 1496, 1592, 1656, 1704, 1792, 1864, 1952, 2032, 2128, 2224, 2320, 2416, 2496, 2592, 2688, 2784, 2880, 2976, 3072, 3168, 3264];
  function marker(z) {
    return stakes.includes(z);
  }
  const flight = [74, 214, 387, 508, 837, 983, 1120, 1303, 1453, 1633, 1769, 1967, 2214, 2420, 2634, 2846, 3058, 3236];
  stations.push(3440,3710,3912,4284,4530,4950,5150,5392,5664);
  lifts.push(3438,3694,3812,4090,4392,4560,4928,5310,5736);
  arches.push(3432,3704,3832,4084,4396,4620,4920,5320,5726);
  wheels.push(3388,3660,3892,4188,4430,4640,5016,5180,5444);
  stands.push(3348,3544,3856,4052,4200,4412,4532,4634,4920,5068,5316,5536,5660,5690,5720,5744);
  flight.push(3380,3570,3884,4096,4280,4444,4664,4900,5092,5296,5384,5604,5712);
  for (let z=3360; z<mountains.length; z+=96) stakes.push(z);
  // Windward grandstands. The same three-dimensional panels are baked into
  // the mountain strips in WebGL and projected from the side in Classic.
  // Heights describe the two masts and the low point of the canopy.
  const venues = [
    {name:'Spinnaker', cloth:0xf5fcff, fold:0x91c8ea, stripe:0x2067f3, lamp:0xcaefff, roof:[10,5,7]},
    {name:'Switchback',cloth:0xffc87e, fold:0xc54b28, stripe:0x963744, lamp:0xffe8b2, roof:[5,6,9]},
    {name:'Laser',     cloth:0x4345c9, fold:0x24246a, stripe:0xff56c7, lamp:0x7defff, roof:[8,5,8]},
    {name:'Stormbreak',cloth:0x117997, fold:0x174358, stripe:0xff763a, lamp:0xd5ffff, roof:[7,4.8,5]},
    {name:'Lantern',   cloth:0x1789bb, fold:0x153566, stripe:0xffb347, lamp:0xffe0a4, roof:[7,8,7]},
    {name:'Ice fin',   cloth:0xc8f3ff, fold:0x3184ca, stripe:0x172e89, lamp:0xe1ffff, roof:[6,5,12]},
    {name:'Sirocco',   cloth:0xffedca, fold:0xf7903a, stripe:0x008794, lamp:0xffd488, roof:[9,5,9]}
  ];
  const terraces = venues.map((v,id) => stands.filter(z =>
    (z===18 || z===136 || z===525 || z===1638 || z===1974 || z===2446 ||
     z===3252 || z===3856 || z===4532 || z===5316 || z>=5690) &&
    !(id===3 && z>30 && z<1600) && !mountains.galleryAt(id,z+8,24) &&
    !mountains.cover(id,z+8,24)));
  function grandstand(course, face) {
    const {cloth,fold,stripe,lamp,roof} = venues[course];
    // Local x points away from the line, z follows the course. Build
    // from the back forward so Classic can paint without a depth buffer.
    const strip=(color,x,y,X,Y,z=0,Z=16) =>
      face(color,[x,y,z],[X,Y,z],[X,Y,Z],[x,y,Z]);
    strip(ink,13.6,-2,18.4,3.7);
    for (let j=0;j<3;j++) {
      const h=.38+.94*j, x=13.7+1.34*j;
      strip(j===2?stripe:ink,x,h-.57,x,h+.32);
      strip(j===1?fold:cloth,x,h+.32,x+1.34,h+.6);
      strip(lamp,x-.04,h+.24,x-.04,h+.34);
      for(let k=0;k<11;k++) {
        const z=.4+1.39*k;
        const high=h+.83+.16*sin(k*3+j*13);
        const jersey=[stripe,0x172853,fold,0xf38538,0xedfafc,0x2965bb][(k*5+j+course)%6];
        face(jersey,[x+.36,h+.4,z],[x+.36,h+.4,z+1],[x+.45,high,z+.76],[x+.45,high,z+.18]);
      }
    }
    for (const z of [0,16]) {
      const h=roof[z/8]+.85;
      face(ink,[17,-2,z],[17.53,-2,z],[14.5,h,z],[14.26,h,z]);
      strip(ink,14.26,h,17,-2,z-.11,z+.11);
      strip(lamp,14.26,h,14.5,h,z-.14,z+.14);
    }
    // Alternating triangular facets give the fabric a tension ridge.
    // Night venues pick up recessed light bars under the leading edge.
    for (let j=0;j<8;j++) {
      const z=j*2;
      const point=(i,setback=0,dy=0) => {
        const f=i/4, a=i<4?0:1, t=f-a;
        const y=roof[a]+(roof[a+1]-roof[a])*t - (course===4 ? 1.9 : .88)*t*(1-t);
        return [13.4+setback+.65*sin(PI*f/2),y+dy,i*2];
      };
      const a=point(j), b=point(j+1);
      const l=[19,4.1+.16*(j%2),z], r=[19,4.1+.16*((j+1)%2),z+2];
      face(j===1||j===6?stripe:cloth,a,l,b);
      face(fold,l,r,b);
      face(ink,a,b,point(j+1,0,-.38),point(j,0,-.38));
      face(j%3===1?stripe:lamp,point(j,-.035,-.08),point(j+1,-.035,-.08),
        point(j+1,-.035,-.24),point(j,-.035,-.24));
    }
  }

  function visit(course, s, range, add) {
    const t = s.reduced ? 0 : s.time;
    const near = (z) => z > s.z - 12 && z < s.z + range;
    if(course===6) for(const at of gardens) {
      if(at<s.z-48 || at>s.z+range+36) continue;
      for(let j=0;j<9;j++){
        const z=at+8*(j-4);
        if(!near(z)) continue;
        const side=(j%3===0 ? -1 : 1)*(at%4===0?1:-1);
        add('datePalm',side*(15.4+j%2*3),z,0,.04*sin(j+z),.78+.34*(.5+.5*sin(j*4+at)));
      }
    }
    for (let j=0;j<landmarks[course].length;j++){
      const z=landmarks[course][j];
      if(!near(z)) continue;
      const roof = mountains.galleryAt(course,z,14);
      const dir=roof ? -roof.side : j%2 ? 1 : -1;
      if(course===2){
        for(const sign of [-1,1]) if(roof?.side!==sign) add('halo',sign*16.9,z,9.4,0,.91);
      }else add(skylineProps[course],dir*[16,22,17,19,21,22,19][course],z,0,0,1+.11*(j%3));
    }
    if (!s.oldSummit) for (const o of mountains.courses[course].park.objects) {
      if (o.kind === 'roof' || !near(o.z) || s.broken?.has(o.id)) continue;
      add(o.kind, o.x, (o.z + o.end) * .5, 0);
    }
    if (!s.reduced && s.wreckage) for (const hit of s.wreckage) {
      const o = hit.object, age = s.time - hit.time;
      if (age < 0 || age >= .72) continue;
      for (let j=0;j<7;j++) {
        const d = hit.side * (j%2 ? -1 : 1);
        add('shard', o.x + d * (3+j*.75)*age, o.z + age*(14+j*2.1),
          .74 + age*(6+j*.8-15*age), d*age*(8+j), 1-age/.72);
      }
    }
    // Reuse one instanced model rather than one dynamic light per tower.
    for (let z = Math.max(20, 40 * Math.floor((s.z - 12) / 40) + 20); z < s.z + range; z += 40) {
      if (!near(z) || !mountains.courses[course].lamps.has(z)) continue;
      if (course === 4 && banks[4].includes(z)) continue;
      for (const side of [-1, 1]) if(mountains.galleryAt(course,z,4)?.side!==side) add('beacon', side * 12.35, z, 0, 0, course === 4 ? 1.18 : .82);
    }
    for (const z of banks[course]) {
      if (!near(z)) continue;
      const roof = mountains.galleryAt(course,z,8);
      const d = roof ? -roof.side : z % 5 < 2 ? -1 : 1;
      if (course < 2) add(sentries[course], d * 14.8, z, 0);
      else for (const side of [-1, 1]) {
        if (roof?.side===side) continue;
        const x = side * 11.96;
        // A rolling wave of lanterns leads through the rail park. Wind
        // direction is shared by both socks and locks in reduced motion.
        const wake = s.reduced ? 0 : Math.max(0, 1 - Math.abs(z - s.z - 6) / 24);
        const sway = course === 2 && !s.reduced ? .06 * sin(t * 2 + z) + .15 * wake : 0;
        add(sentries[course], x, z, 0, -side * sway);
        if (course === 3 || course === 5)
          add('windsock', x, z, 5, .09 * sin(t * 9 + z) + .14 * cos(t * 3 + z) - .16, .94 + wake * .19);
      }
    }
    if (course === 3) {
      for (let i = 0; i < stations.length; i++) {
        const z = stations[i], d = i % 2 ? -1 : 1;
        if(mountains.galleryAt(course,z,24)) continue;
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
      if (mountains.vault(course,z) || mountains.galleryAt(course,z,22)) continue;
      if (course === 2) {
        if (z !== 74 && z !== 387 && z !== 983 && z !== 1453 && z !== 2214 && z !== 3058 && z !== 3884 && z !== 4444 && z !== 5384) continue;
        const x = ((t * 4.5 + z * 0.38 + 31) % 142) - 71;
        add('airship', x, z + 12, (z > mountains.courses[course].park.start ? 80 : 19) + 1.6 * cos(z + t * 0.57), 0.05 * cos(t * 0.52), 1.18);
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
    if (course === 0 || course === 4)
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
              (z > mountains.courses[course].park.start ? [-22, 21, 32] : [-14, 11, 24])[i] + 2 * sin(t * 0.25 + i),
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
        // Cross below the runout, clear of every possible cliff flight.
        const at = z > mountains.courses[course].park.start ? z + 111 : z + 41;
        if (near(at) && (z <= mountains.courses[course].park.start || z === 2690 || z === 3160)) {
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
          if (!near(z) || mountains.galleryAt(course,z,5)?.side === side) continue;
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
  // A band of indirect light from the surrounding skyline. Both renderers
  // use the same world coordinates, so the light remains still on the snow.
  function skyline(course, x, z) {
    const skew = x * (course === 1 ? -.83 : .54);
    const along = z + skew;
    const reach = Math.min(1,Math.abs(x)/12);
    const band = sin(along*.059) + .46*cos(along*.18 + .7*sin(z*.07));
    const shade = Math.min(1,Math.max(0,(band-.11)*1.48));
    if (course === 2) return shade*(.13+.24*reach); // tower shadows
    if (course === 1) return shade*(.18+.25*reach);
    if (course === 3) return shade*(.08+.22*reach);
    return shade*(.085+.29*reach)*(.72+.28*sin(along*.54));
  }
  const gust = mountains.gust;
  function weather(course, z, outing, x) {
    return course === 1 || course === 6 ? 0 : gust(course, z, outing, x);
  }
  // One layout for the batched 3D gate and its projected Classic faces.
  // The illuminated drop panel clears the lane before the board reaches it.
  function startingGate(s, box) {
    if (!s.startLanes || s.flyover || s.z > 4) return;
    const count = s.gateTime || 0;
    const lamp = !count ? 0x52ff84 : count > 3 ? teal : count > 1 ? 0xff324e : 0xffc21c;
    const drop = count ? 0 : Math.min(1, s.time * 7) ** 2;
    for (let i = 0; i < s.startLanes.length; i++) {
      const x = s.startLanes[i];
      for (let d = -1; d <= 1; d += 2) {
        const side = x + d * .97;
        box(side, 1.9, .61, .17, 1.22, .45, ink);
        box(side, 1.9, 1.18, .19, .17, .47, lamp);
        box(side, 1.9, .18, .2, .36, .5, 0x1559d8);
        box(side, 1.66, .69, .06, .57, .02, 0xa4c9ff);
      }
      if (drop >= 1) continue;
      const y = .81 - drop * 1.13;
      box(x, 1.9, y, 1.8, .46, .11, 0x0a193a);
      box(x, 1.9, y+.23, 1.8, .082, .13, lamp);
      box(x, 1.83, y-.18, 1.78, .032, .02, i ? teal : 0xe6ff26);
      for (let j=-2; j<=2; j++)
        box(x+j*.105, 1.83, y+.07-.052*Math.abs(j), .108, .084, .025, snow);
    }
  }
  // Enumerate at load time so a new section cannot trigger a mesh build
  // or a large canvas rasterization in the middle of a race.
  const catalogs = [];
  function prepare(course, build, seat) {
    if (!catalogs[course]) {
      const kinds = new Set(['shard', 'beacon']);
      const scan = { z: 0, time: 0, reduced: true };
      const spots = [new Map(),new Map()];
      function collect(kind, x, z) {
        kinds.add(kind);
        if (kind === 'wave' || kind.startsWith('fan')) spots[+(x > 0)].set(z,x);
      }
      for (; scan.z <= mountains.length; scan.z += 64) visit(course, scan, 176, collect);
      catalogs[course] = { kinds: [...kinds], spots };
    }
    const { kinds, spots } = catalogs[course];
    for (const kind of kinds) build(kind);
    if (seat) for (const side of spots) side.forEach(seat);
  }
  // Shared art direction for the two projections. Keep functional trim
  // colours (cyan switch, gold pop, pink Super) independent of the light.
  const lighting = [
    //                       skylight   shade      reflected light  powder
    { name:'timber',    sky:0xc9edff, shade:0x3967aa, bounce:0xffefd5, dust:0xb4e2ff },
    { name:'alpenglow', sky:0xffdfd8, shade:0x725593, bounce:0xffbd79, dust:0xffcaad },
    { name:'neon',      sky:0xd7cffd, shade:0x403f95, bounce:0xf895ff, dust:0xe4c2ff },
    { name:'squall',    sky:0xbbe6ef, shade:0x346783, bounce:0x94fff4, dust:0xb1eceb },
    { name:'moon',      sky:0xa3c7ff, shade:0x1f3377, bounce:0xffd18a, dust:0x9acaff },
    { name:'icefall',   sky:0xe3f4ff, shade:0x354e99, bounce:0x67eaff, dust:0xa6caff },
    { name:'sirocco',   sky:0xffcea0, shade:0x853344, bounce:0xffae52, dust:0xe78643 }
  ];
  // A long, soft pool of shade follows the topography. No time or random
  // input, so the crew, snow and Classic bands cross the same light breaks.
  function shelter(id,x,z) {
    const wave = .5 + .34*sin(.039*z + .094*x + 1.42*id) + .16*cos(.077*z - .23*x);
    const t = Math.max(0,Math.min(1,(wave-.45)*2.22));
    return t*t*(3-2*t);
  }
  return { lighting, venues, terraces, grandstand, shelter, saltFlat, startingGate, facade, models, prepare, visit, clear, skyline, weather, gust, marker };
})();
if (typeof module !== 'undefined') module.exports = Festival;
