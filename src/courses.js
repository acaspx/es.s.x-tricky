// Distances and heights are metres in board space. The same profiles drive the
// route map, snow mesh, contact simulation, camera and Classic projection.
'use strict';
const Mountains = (() => {
  const { sin, cos } = Math;
  const runout = 1680, lower = runout + 240, length = lower + 640;
  const courses = [
    {
      name: 'Kestrel Ridge',
      sector: 'High pass',
      line: 'Pine forests · balanced lines',
      conditions: 'Flurries',
      temperature: -4,
      wind: 12,
      level: 'Beginner',
      light: 'Daylight',
      bend: (z) => 25 * sin(z / 94) + 16 * sin(z / 51 + 0.4) + 7 * cos(z / 36 + 2),
      rise: (z) => 1.8 * sin(z / 53) + 0.88 * sin(z / 27),
      routes: [
        ['Fir Crest', 'Otter Run'],
        ['Cloud Nine', 'Creek Bed']
      ],
      shelf: { name: 'Foxglove', side: 1, start: 1018, end: 1154, lip: 1046, span: 8.6, drop: 2.1 },
      gaps: [gap('Pine Falls', 800, 0, 36, 5), gap('Mill Creek', 1448, 5, 44, 6)]
    },
    {
      name: 'Ember Canyon',
      sector: 'Red gorge',
      line: 'Red cliffs · sweeping turns',
      conditions: 'Dry gusts',
      temperature: -1,
      wind: 26,
      level: 'Intermediate',
      light: 'Sunset',
      bend: (z) => 47 * sin(z / 108 + 0.8) - 14 * cos(z / 46),
      rise: (z) => 3.3 * sin(z / 63) + 1.4 * cos(z / 32),
      routes: [
        ['Flint Wash', 'Red Hawk'],
        ['Switchback', 'Eagle Bluff']
      ],
      shelf: { name: 'Copper Vein', side: -1, start: 1024, end: 1158, lip: 1054, span: 9.6, drop: 3.7 },
      gaps: [gap('Sun Chasm', 800, 0, 44, 7), gap('Outlaw Gulch', 1428, -5, 52, 9)]
    },
    {
      name: 'Prism Heights',
      sector: 'Sky plaza',
      line: 'City rooftops · rail park',
      conditions: 'Light snow',
      temperature: -6,
      wind: 8,
      level: 'Advanced',
      light: 'Twilight',
      bend: (z) => 13 * cos(z / 35) + 19 * sin(z / 58) + 4 * sin(z / 22),
      rise: (z) => 0.85 * cos(z / 23) + 1.5 * sin(z / 40),
      routes: [
        ['Sky Garden', 'Metro Cut'],
        ['Underpass', 'Moon Deck']
      ],
      shelf: { name: 'Afterglow', side: -1, start: 1016, end: 1152, lip: 1042, span: 10.4, drop: 2.8 },
      gaps: [gap('Skywell', 800, 0, 48, 6), gap('Neon Divide', 1448, 5, 56, 8)]
    },
    {
      name: 'Whiteout Pass',
      sector: 'Storm ridge',
      line: 'Ice spires · low visibility',
      conditions: 'Blizzard',
      temperature: -19,
      wind: 64,
      level: 'Expert',
      light: 'Overcast',
      bend: (z) => 34 * sin(z / 79 + 1.4) - 20 * cos(z / 42) + 5 * sin(z / 24),
      rise: (z) => 3.7 * cos(z / 67) + 1.65 * sin(z / 33) + 0.6 * cos(z / 21),
      routes: [
        ['Rime Wall', 'Wind Gap'],
        ['Ice Channel', 'Summit Lab']
      ],
      shelf: { name: 'Blue Ice', side: 1, start: 1014, end: 1156, lip: 1044, span: 10.8, drop: 4.6 },
      gaps: [
        gap('Cold Front', 800, 0, 52, 8),
        gap('Icefall', 1426, -5, 56, 10),
        gap('Last Light', 1540, 5, 68, 12)
      ]
    }
  ];
  // Each mountain teaches one skill, then asks for a harder version later.
  // The optional objectives never move a rider or change a practice replay.
  const lines = [
    [
      [0, 266, 'First tracks', 'Land a ramp trick', 'air'],
      [266, 785, 'Fir turns', 'Carve out of a trick', 'carve'],
      [785, length, 'Pine sweep', 'Carve out of a gap trick', 'gapCarve']
    ],
    [
      [0, 266, 'Red rock', 'Cross a blue pad', 'pad'],
      [266, 785, 'Flint wash', 'Thread both low gates', 'gates'],
      [785, length, 'Gulch run', 'Land a gap trick at 108 km/h', 'fastGap']
    ],
    [
      [0, 266, 'Metro', 'Ride a rail', 'rail'],
      [266, 785, 'High wire', 'Hold a rail press', 'press'],
      [785, length, 'Skyline jam', 'Press, pop and land a trick', 'link']
    ],
    [
      [0, 785, 'Snow shelf', 'Land a grab switch', 'switch'],
      [785, 1380, 'Cold front', 'Land a gap trick', 'gap'],
      [1380, length, 'Storm double', 'Trick both final gaps', 'double']
    ]
  ];
  // Early, middle and finishing alternatives to the shared tutorial and
  // shortcuts. Keep them in course data so Classic, 3D, AI and contacts agree.
  const extras = [
    [
      ['jump', 195, -5.3, 2.7],
      ['jump', 553, -5.8, 3.15],
      ['jump', 1121, -5.2, 2.35]
    ],
    [
      ['pad', 125, 5.2, 2.6],
      ['pad', 549, -6.4, 2.35],
      ['pad', 1122, 5.8, 2.1],
      ['pad', 1500, -6.5, 1.85]
    ],
    [
      ['rail', 388, 5.75, 1.95, 30],
      ['rail', 557, -6, 1.75, 39],
      ['rail', 1122, 4.95, 1.65, 34]
    ],
    [
      ['pad', 528, -6.4, 2.65],
      ['jump', 648, 6.1, 2.45],
      ['pad', 1117, -5.2, 2.25]
    ]
  ];
  // Preserve the approach to the last gap. Ease into a steeper pitch and a
  // sweeping S before the finish. The second line always stays on snow.
  const finales = [
    { name: 'Timber Bowl', turn: 9, drop: 8, features: [
      ['rail', 1688, -5.7, 2.1, 40], ['pad', 1695, 5.8, 2.7],
      ['jump', 1743, -5.1, 3.7], ['pad', 1802, 4, 2.6], ['pad', 1872, -5, 2.7]
    ] },
    { name: 'Redline Falls', turn: -15, drop: 19, features: [
      ['pad', 1683, -5.4, 2.1], ['jump', 1694, 5.5, 3.3],
      ['pad', 1758, -5.3, 2.4], ['rail', 1810, 5.4, 2, 56], ['pad', 1856, -5, 2.2]
    ] },
    { name: 'Neon Transfer', turn: 13, drop: 12, features: [
      ['rail', 1684, -5.1, 2, 61], ['pad', 1701, 5.8, 2.2],
      ['jump', 1756, -5.5, 3.5], ['rail', 1790, 5.2, 1.9, 52], ['pad', 1880, -5, 2.3]
    ] },
    { name: 'Wind Shear', turn: -12, drop: 21, features: [
      ['pad', 1685, -6.2, 2.2], ['rail', 1692, 7.55, 1.65, 47],
      ['jump', 1726, -6.55, 2.75], ['pad', 1782, 5, 2.2], ['pad', 1860, -3, 2]
    ] }
  ];
  // Slalom gates in metres along the fall line. Leave space on the
  // approaches to transfers, drop landings and both lines through forks.
  const glades = [
    [[134, 3.7], [215, -2.4], [468, -2.7], [545, 3.6], [994, -1.6],
      [1188, 3.9], [1624, -3.3], [1657, 1.2], [1786, 0.1], [1830, -3.5], [1871, 1.9]],
    [[130, -2.9], [214, 1.8], [460, 3.5], [546, -1.2], [1003, 2.5],
      [1170, -2.1], [1620, 1.5], [1643, -3], [1668, 0], [1790, -2.5], [1824, 0.6], [1860, -0.9], [1894, 3.6]],
    [[133, 2.4], [222, -1.5], [464, 1.3], [550, -2.8], [988, 0],
      [1187, 2.7], [1614, -0.7], [1639, 5.5], [1664, -3.2], [1785, -2.2], [1823, 0.8], [1853, -3.2], [1881, 1.3]],
    [[130, -2.3], [211, 0.9], [463, -2.2], [542, 3.1], [990, -1.4],
      [1185, 1.4], [1621, -1], [1645, 6.7], [1666, -3.4], [1754, 1.7],
      [1781, -1.8], [1807, 1.2], [1832, -3.1], [1860, 2.1], [1886, 5.2]]
  ];
  // Lower mountain. The short routes above this point keep their original
  // terrain for shared ghosts. Each new descent has a separate pitch, fall
  // line, light transition and optional objective on the way to the finish.
  const bowls = [
    {
      name: 'Cedar Hollow', goal: 'Skim two pines', skill: 'weave',
      routes: ['Osprey Rock', 'Cedar Creek'], shade: [2280, 2465], turn: 14, fall: [2080, 2320, 16],
      trees: [[1946, -0.4], [1977, -2.4], [2011, 1.6], [2293, -1.8], [2325, 2.1],
        [2363, -2], [2406, 1.2], [2441, -2.4], [2481, 2.6]],
      features: [
        ['rail', 1938, -6.6, 2.1, 54], ['pad', 2018, 4.4, 2.6],
        ['jump', 2106, -5.3, 3.9], ['pad', 2156, 5.4, 2.4],
        ['rail', 2316, -6.5, 2, 59], ['jump', 2393, -5.5, 3.6], ['pad', 2482, -3.6, 2.8]
      ]
    },
    {
      name: 'Sunstrike', goal: 'Hit two pads at 108 km/h', skill: 'rocket',
      routes: ['Cinder Wash', 'Condor Leap'], shade: [1940, 2058], turn: -24, fall: [2096, 2312, 39],
      trees: [[1959, -3.6], [2018, 2.1], [2296, 4.1], [2332, -2.1], [2442, 2.1], [2488, -2.7]],
      features: [
        ['pad', 1941, 3.8, 2.6], ['pad', 1994, -4.1, 2.6], ['pad', 2041, 4.7, 2.4],
        ['jump', 2118, 5.7, 3.4], ['pad', 2134, -5.1, 2.4],
        ['pad', 2288, -3.6, 2.6], ['rail', 2312, 5.6, 1.9, 53],
        ['jump', 2350, -4.3, 3.6], ['pad', 2447, -3.1, 2.5], ['pad', 2500, 4.5, 2.5]
      ]
    },
    {
      name: 'Night Market', goal: 'Press two different rails', skill: 'duet',
      routes: ['Rooftop', 'Lantern Alley'], shade: [2276, 2378], turn: 17, fall: [2350, 2510, 17],
      trees: [[1942, 1.6], [2008, -1.2], [2315, 1.5], [2418, -2.9], [2500, 2.8]],
      features: [
        ['rail', 1934, -5.3, 2, 66], ['rail', 1958, 5.5, 1.9, 58],
        ['pad', 2042, 5.7, 2.3], ['pad', 2117, 5.5, 2.3], ['jump', 2124, -5.7, 3.25],
        ['rail', 2296, -4.9, 2.1, 54], ['jump', 2340, 5.6, 3.4],
        ['rail', 2394, 5.4, 2, 65], ['rail', 2396, -6, 1.9, 51], ['pad', 2491, -3.3, 2.4]
      ]
    },
    {
      name: 'Glacier Run', goal: 'Switch grabs off a ramp', skill: 'frost',
      routes: ['Refuge', 'Cornice Drop'], shade: [2024, 2190], turn: -19, fall: [2120, 2320, 43],
      trees: [[1941, 1.4], [1974, -1.6], [2008, 2.1], [2298, -1.3], [2330, 1.9],
        [2366, -2.6], [2402, 2.7], [2443, -2.1], [2480, 1.4], [2514, -1.7]],
      features: [
        ['rail', 1939, -7.9, 1.6, 52], ['pad', 2040, -5.8, 1.9],
        ['jump', 2110, 6.65, 2.75], ['pad', 2119, -5.4, 2.1],
        ['pad', 2309, 5.5, 2.2], ['rail', 2337, -7.8, 1.7, 67],
        ['jump', 2377, 7.2, 2.55], ['pad', 2472, -5.5, 2.1]
      ]
    }
  ];
  const phase = (z, a, b) => Math.max(0, Math.min(1, (z - a) / (b - a)));
  const ease = (u) => u * u * (3 - 2 * u);
  const finishPhase = (z) => phase(z, runout, lower);
  for (const [i, course] of courses.entries()) {
    const bowl = bowls[i];
    course.bowl = bowl;
    bowl.start = lower;
    course.routes.push(bowl.routes);
    const [lip, exit, depth] = bowl.fall;
    course.trees = glades[i].concat(bowl.trees).map(([z, x], j) => ({ z, x, h: 4.4 + (j * 7 % 5) * 0.42, radius: 0.8 }));
    course.shadow = [[1588, 1693], [410, 567], [1690, 1864], [969, 1132]][i];
    const { bend, rise } = course;
    const { name, drop, turn, features } = finales[i];
    course.finale = { name, start: runout, features };
    course.bend = (z) => {
      if (z <= lower) return bend(z) + turn * sin(Math.PI * finishPhase(z)) ** 2;
      const a = Math.PI * phase(z, lower, length);
      return bend(z) + bowl.turn * sin(a) ** 2 * sin(2 * a + i);
    };
    course.rise = (z) => {
      const u = finishPhase(z);
      return rise(z) - drop * u * u * (3 - 2 * u) - depth * ease(phase(z, lip, exit));
    };
    course.extras = extras[i];
    lines[i].at(-1)[1] = lower;
    lines[i].push([lower, length, bowl.name, bowl.goal, bowl.skill]);
    course.lines = lines[i].map(([start, end, name, goal, skill], index) => ({
      start,
      end,
      name,
      goal,
      skill,
      index,
      points: [350, 700, 1400, 1800][index]
    }));
  }
  function gap(name, start, x, span, drop) {
    return { name, start, end: start + span, span, drop, x, w: x ? 4 : 3, bonus: span * 25 };
  }
  // Give the bypass zero gradient at the lip and the runout. A permanent
  // step preserves the vertical gain without an artificial climb afterwards.
  function descent(g, z) {
    const t = Math.max(0, Math.min(1, (z - g.start) / (g.span * 0.78)));
    return g.drop * t * t * (3 - 2 * t);
  }
  function sky(course, night) {
    if (night && course !== 3) return 'assets/aurora.png';
    return course ? 'assets/peaks/sky-' + course + '.webp' : 'assets/ridge.png';
  }
  function lighting(course, night) {
    return night ? (course === 3 ? 'Polar night' : 'Aurora') : courses[course].light;
  }
  return { length, courses, descent, sky, lighting };
})();
if (typeof module !== 'undefined') module.exports = Mountains;
