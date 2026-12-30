// Distances and heights are metres in board space. The same profiles drive the
// route map, snow mesh, contact simulation, camera and Classic projection.
'use strict';
const Mountains = (() => {
  const { sin, cos } = Math;
  const runout = 1680, lower = runout + 240, valley = lower + 640, originalEnd = valley + 768, length = originalEnd + 19 * 128;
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
    },
    {
      name: 'Talgar Lights',
      sector: 'Shymbulak',
      line: 'Floodlit bowls · night transfers',
      conditions: 'Moonlit snow',
      temperature: -11,
      wind: 16,
      level: 'Expert',
      light: 'Blue hour',
      bend: (z) => 33 * sin(z / 74 + 0.6) + 14 * cos(z / 44) - 6 * sin(z / 30),
      rise: (z) => 3.2 * sin(z / 54) + 1.4 * cos(z / 28),
      routes: [
        ['Eagle Spur', 'Gondola Run'],
        ['Basin Line', 'Talgar Gate']
      ],
      shelf: { name: 'Silk Road', side: -1, start: 1018, end: 1154, lip: 1046, span: 10.2, drop: 3.6 },
      gaps: [gap('Star Bridge', 800, 0, 50, 8), gap('Moon Rift', 1448, 5, 58, 10)]
    },
    {
      name: 'Everest Icefall', sector: 'South Col', level: 'Extreme', light: 'First light',
      line: 'Blue ice · broken glacier', conditions: 'Spindrift', temperature: -29, wind: 72,
      bend: z => 32*sin(z/81+.82) - 14*cos(z/39) + 4*sin(z/21+.9),
      rise: z => 4.2*sin(z/62) + 1.35*cos(z/33) - .77*sin(z/22),
      routes: [['Spindrift', 'Lhotse Line'], ['Moraine', 'Hanging Valley']],
      shelf: { name:'Yellow Band', side:1, start:1016, end:1152, lip:1044, span:11.1, drop:4.8 },
      gaps: [gap('South Rift',800,0,56,9), gap('Ice Tower',1426,-5,58,10),
        gap('Split Ridge',1540,5,66,12), gap('Khumbu Cut',2392,4.8,64,11)],
      // Start, end and the centre of the narrow strip of grippier snow.
      ice: [[108,230,-4.6],[292,445,5],[458,575,-5],[645,769,4.6],[948,1152,5],
        [1208,1394,-5],[1489,1530,5],[1604,1830,-5],[1912,2070,5],
        [2120,2270,-5],[2280,2374,4.6],[2464,2610,-4],[2762,2842,-4.8],
        [2932,3020,5.6],[3186,3312,-4]]
    },
    {
      name:'Saffron Rift', sector:'Liwa', level:'Expert', light:'Golden hour',
      line:'Sand sea · cavern rails', conditions:'Dry wind', temperature:32, wind:39,
      bend:z=>36*sin(z/96-1.2)+13*cos(z/42+.4)-5*sin(z/26),
      rise:z=>(3.2*cos(z/69)+1.38*sin(z/34)+.76*cos(z/23)) * (1-ease(phase(z,2500,2610))),
      routes:[['Falcon Crest','Sun Gate'],['Wind Flute','Salt Flat']],
      shelf:{name:'Oasis',side:-1,start:1018,end:1154,lip:1046,span:10.7,drop:4.6},
      gaps:[gap('Wind Cut',800,0,56,9),gap('Dune Sea',1448,5,58,11)],
      caverns:[[560,768],[1680,1856],[2280,2448],[3704,3816],[4920,5040]]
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
    ],
    [
      [0, 266, 'Cable car', 'Land a ramp trick', 'air'],
      [266, 785, 'East traverse', 'Ride a rail', 'rail'],
      [785, length, 'Moon valley', 'Land a gap trick', 'gap']
    ],
    [
      [0,266,'Ridge lift','Land a ramp trick','air'],
      [266,785,'Blue mirror','Hold a rail press','press'],
      [785,length,'Broken glacier','Trick both middle rifts','double']
    ],
    [
      [0,266,'Slip face','Ride a rail','rail'],
      [266,785,'Amber caves','Hold a rail press','press'],
      [785,length,'Dune sea','Land a gap trick at 108 km/h','fastGap']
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
    ],
    [
      ['pad', 116, 5.9, 2.1], ['rail', 376, -5.4, 1.7, 36],
      ['jump', 554, 5.8, 2.85], ['rail', 1119, -4.7, 1.8, 35],
      ['pad', 1525, -5.4, 2.3]
    ],
    [
      ['pad',121,5.8,1.8], ['rail',375,5.1,1.5,36], ['pad',535,-5.2,1.7],
      ['jump',646,-5.1,3.1], ['rail',1117,-5.6,1.6,38], ['pad',1377,5,1.9]
    ],
    [
      ['rail',87,6.9,1.8,43],['pad',386,5.2,2],['rail',549,-6.5,1.85,50],
      ['pad',591,5.8,2.3],['rail',708,6.2,1.85,62],['jump',1115,-5.8,3.4],['pad',1414,5,2.1]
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
    ] },
    { name: 'Ice Stadium', turn: 17, drop: 23, features: [
      ['rail', 1686, -5.8, 1.82, 48], ['pad', 1703, 5, 2.52],
      ['jump', 1745, 4.9, 3.8], ['pad', 1804, -3, 2], ['rail', 1840, 5.2, 1.95, 49]
    ] },
    { name:'Glass Spine', turn:21, drop:27, features:[
      ['pad',1684,-5,1.8], ['rail',1690,5.1,1.6,51], ['jump',1747,-4.9,3.15],
      ['pad',1814,4.6,1.85], ['rail',1838,-5.4,1.64,51], ['pad',1870,5,2.1]
    ] },
    { name:'Sunken Arch',turn:-22,drop:30,features:[
      ['rail',1674,5.8,1.9,106],['pad',1695,-5.6,2.2],['jump',1745,-5,3.45],
      ['pad',1806,-4.6,2.2],['rail',1824,5.4,1.9,59]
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
      [1781, -1.8], [1807, 1.2], [1832, -3.1], [1860, 2.1], [1886, 5.2]],
    [[134, -3.2], [210, 2.6], [467, 1.2], [546, -2], [988, 0], [1187, 2.8],
      [1617, -3.2], [1648, 2], [1680, 0], [1773, 1], [1821, -2], [1876, -2]],
    [[132,3.85],[217,-2],[464,2.5],[542,2],[989,-.7],[1188,2.6],[1622,-1.1],
      [1649,2.7],[1673,0],[1778,3.1],[1822,-.3],[1850,2.4],[1880,-2.1]],
    [[138,3.8],[215,3.4],[465,-1.4],[529,-1.2],[982,-.1],[1180,2.4],[1613,2],
      [1644,-3.8],[1670,0],[1745,1.4],[1823,-1.6],[1868,2.1]]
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
    },
    {
      name: 'Medeu Bowl', goal: 'Land two air tricks', skill: 'twin',
      routes: ['Falcon Ridge', 'City View'], shade: [1930, 2060], turn: 21, fall: [2090, 2312, 36],
      trees: [[1940, -2], [1981, 1.4], [2020, -2.4], [2296, -3.2], [2347, -2.8],
        [2393, 2.2], [2431, -0.8], [2486, 3.2], [2515, -2]],
      features: [
        ['rail', 1934, 5.8, 1.9, 52], ['pad', 1968, -5.6, 2.4], ['pad', 2036, 5.7, 2.4],
        ['jump', 2114, -5.7, 3.8], ['pad', 2130, 5, 2.6], ['pad', 2229, 4.5, 2.3],
        ['rail', 2294, 5.8, 1.8, 55], ['jump', 2320, -5.7, 3.4],
        ['pad', 2412, 4.9, 2.4], ['rail', 2444, -5.9, 1.9, 52], ['pad', 2463, 3.8, 2.4], ['pad', 2508, 4.9, 2.5]
      ]
    },
    {
      name:'Western Cwm', goal:'Trick over Khumbu Cut', skill:'khumbu',
      routes:['Ice Cave','Knife Edge'], shade:[2260,2392], turn:-24, fall:[2085,2310,47],
      trees:[[1940,-1.2],[1978,1.8],[2024,-2.1],[2297,1.1],[2324,-1.9],[2363,1.7],[2490,-2.5],[2524,2.4]],
      features:[
        ['rail',1930,-5,1.75,64], ['pad',1970,5,1.8], ['pad',2040,-5,2],
        ['jump',2114,5.7,3.3], ['pad',2128,-5.1,2.2], ['rail',2294,-5.7,1.6,55],
        ['pad',2346,4.8,2], ['jump',2380,4.8,4.4], ['pad',2384,-5.1,2], ['pad',2494,-5.5,1.9]
      ]
    },
    {
      name:'Wadi Deep',goal:'Hit two pads at 108 km/h',skill:'rocket',
      routes:['Sandstorm','Lost City'],shade:[2280,2448],turn:28,fall:[2064,2334,51],
      trees:[[1943,-1.5],[1976,1.8],[2015,-1.8],[2298,1.2],[2344,-1.4],[2411,-.6],[2478,-2.8],[2515,2.6]],
      features:[
        ['pad',1934,-5,2.3],['rail',1946,5.6,1.85,70],['pad',2024,5.2,2.35],
        ['jump',2107,-5.6,3.95],['pad',2158,5.2,2.2],['rail',2276,-5.5,1.96,118],
        ['pad',2329,5.4,2.4],['jump',2405,5.3,3.6],['pad',2494,-5.5,2.15]
      ]
    }
  ];
  // Entry, exit, lateral sweep and compression in metres. The half cosine
  // has level tangents at both ends. Keep the common tutorial and gorge intact.
  const rollers = [
    [[290, 480, 10, 5], [486, 673, -10, 6], [1010, 1250, 12, 6], [1660, 1890, -9, 5], [2312, 2536, 13, 7]],
    [[254, 488, -21, 9], [492, 739, 16, 10], [1090, 1350, -21, 8], [1600, 1830, 12, 9], [2270, 2540, -17, 11]],
    [[178, 356, 12, 5], [389, 557, -11, 5], [568, 744, 12, 6], [1140, 1336, -13, 5], [1790, 2038, 16, 8], [2262, 2460, -12, 7]],
    [[210, 486, 20, 12], [517, 733, -15, 8], [986, 1246, -19, 10], [1656, 1886, 17, 9], [2264, 2540, 21, 12]],
    [[194, 430, -21, 11], [465, 744, 23, 12], [980, 1176, 13, 7], [1176, 1370, -15, 8], [1610, 1866, -18, 12], [1880, 2080, 16, 7], [2280, 2532, -20, 11]],
    [[183,461,22,12],[471,748,-25,13],[979,1180,14,8],[1190,1380,-19,9],
      [1620,1860,21,13],[1895,2070,-14,8],[2250,2530,17,10]],
    [[192,443,-24,14],[480,752,21,15],[986,1192,-16,8],[1192,1390,17,10],
      [1610,1860,-22,14],[1872,2050,14,8],[2263,2540,22,12]]
  ];
  function sample(fn, runs, axis) {
    const table = new Float64Array(length + 385);
    for (let n = 0; n < table.length; n++) {
      const z = n - 64;
      let value = fn(z);
      for (const run of runs) {
        const [a, b] = run;
        if (z > a && z < b)
          value += (axis === 2 ? run[2] : -run[3]) * sin(Math.PI * (z - a) / (b - a)) ** 2;
      }
      table[n] = value;
    }
    return (z) => {
      if (z <= 282 && runs[0][0] > 282) return fn(z);
      const k = Math.floor(z), j = k + 64;
      if (j < 0 || j + 1 >= table.length) return fn(z);
      return table[j] + (z - k) * (table[j + 1] - table[j]);
    };
  }
  const phase = (z, a, b) => Math.max(0, Math.min(1, (z - a) / (b - a)));
  const ease = (u) => u * u * (3 - 2 * u);
  // End each bowl with a pair of headwalls. Control points describe
  // lateral displacement between the two lips, the wire and the finish.
  const districts = [
    ['Timberline', 'Saw Mill', 'Cedar Bluff', 1, 28, 34, 0, [18, -22, 26, -24, 17]],
    ['Copper Works', 'Ore Chute', 'Mesa Dive', -1, 33, 39, 16, [-32, 24, -18, 36, -15]],
    ['Neon Junction', 'Sky Station', 'Metro Drop', 1, 38, 45, -12, [30, -37, 18, 39, -30]],
    ['Ice Observatory', 'Ice Shelf', 'Polar Rift', -1, 42, 50, 10, [-34, -16, 41, -42, 25]],
    ['Alatau Basin', 'Gold Tram', 'Talgar Dive', 1, 46, 56, -6, [45, -39, 36, -47, 48]],
    ['Base Camp', 'Ice Serac', 'Summit Dive', -1, 49, 60, 2, [-39,42,-40,45,-45]],
    ['Sun Temple','Dune Wall','Wadi Plunge',1,51,55,-4,[42,24,-46,37,-41]]
  ];
  // The long runout alternates technical lines and fast shoulders.
  // Each arc is a lateral control point at 128 m intervals.
  const traverses = [
    ['Glacier Gardens','Eagle Nest','Aspen Alley','Blue Pool','Fir Lodge','Bell Tower',
      [16,32,-12,-28,21,27,-24,8,30,-19,-28,12,21,-18,15,34,-16,8]],
    ['Sundown Mesa','Kiln Run','Raven Spur','Lava Cut','Foundry','Red Canyon',
      [-28,21,31,-24,17,-37,-24,32,-14,-35,25,33,-32,23,-33,-16,28,-19]],
    ['Afterglow','Laser Loop','Light Rail','Night Market','Orbital','Tower District',
      [29,-28,-37,32,-35,24,41,-26,31,-39,19,32,-33,-28,34,-19,-37,21]],
    ['Crystal Sound','Eastern Cirque','Frost Line','Fjord','White Needle','Polar Base',
      [-38,31,-36,38,17,-38,34,-39,28,43,-32,-41,34,-33,36,-39,41,-24]],
    ['Midnight Bowl','Starlight','Blue Tram','Black Lake','Crown Hotel','Lunar Leap',
      [43,-38,37,-44,41,-37,-45,38,-39,35,44,-42,36,-46,39,24,-44,42]],
    ['Khumbu Cascade','Ice Bridge','High Col','Serac Field','South Face','Last Pinnacle',
      [-44,45,-42,44,-45,43,-41,47,-39,46,-44,41,-48,43,-45,42,-46,44]],
    ['Empty Quarter','High Mirage','Silk Cut','Dry River','Sand Falls','Eclipse',
      [44,31,-45,39,46,-40,31,-42,-36,48,-38,29,-46,-23,45,-43,39,18]]
  ];
  function district(i) {
    const [name, first, last, side, upper, lower, shift, arcs] = districts[i];
    const [sector, left, right, cut, crown, final, bends] = traverses[i];
    const extension = { name:sector, start:originalEnd, routes:[left,right],
      gap:gap(cut,4440 + shift,5 * side,44 + 4*i,7+i), arcs:[0,...bends,0], shift };
    const drops = [
      { name:first, start:2640 + shift, span:96, drop:upper, x:side * (1 + i * .5), w:5.7 - .34 * i },
      { name:last, start:3036 - shift, span:104, drop:lower, x:-side * (2 + i * .72), w:5.3 - .34 * i },
      { name:crown, start:3880 + shift, span:108, drop:35 + 4*Math.min(i,5), x:-side * (2 + .6*i), w:5 - i*.28 },
      { name:final, start:5360 - shift, span:112, drop:40 + 4*Math.min(i,5), x:side * (3 + .5*i), w:4.7 - i*.27 }
    ];
    const wire = { x:side * 5, start:2860 + shift };
    const objects = [];
    function place(kind, z, x, w, h, depth) {
      objects.push({ id:objects.length, kind, z, x, w, h, end:z + depth });
    }
    place('roof', 90, 0, 2.15, 4.1, 8);
    for (const d of drops) {
      // Keep the facade below the short-launch envelope. Both shoulders
      // stay open for riders deliberately choosing the steep snow bypass.
      place('roof', d.start + 29, d.x, d.w - 1.2, 12 + i * .88, 12);
      place('crate', d.start - 41, d === drops[0] ? -side * 4 : -side * 6, 1, 1.35, 1.7);
    }
    // Put targets on the outside of earlier turns, clear of the main
    // teaching line, gap nets and fork gates.
    for (const [z,x] of [[186, i === 2 ? -8.3 : side * 8.25], [565, i === 1 || i === 4 ? -8 : 8], [1148, i === 2 ? -6 : 7.7], [1918, -7.5], [2536, 6.8]]) {
      place('crate', z, side*x, 1, 1.35, 1.7);
    }
    for (const [z,x] of [[253, -7.6], [532, i===3 ? 2.8 : 8.35], [952, side*7], [1382, -8.35], [2010, i===2 ? -7.5 : 8.35], [2278,-7.25]])
      place('sapling', z, side*x, .78, 3.4, .8);
    const props = [
      ['sapling', 2776, -5], ['bumper', 2804, 1], ['crate', 2830, -6],
      ['sapling', 2900, -.55], ['sapling', 2950, -7], ['bumper', 2980, 8],
      ['crate', 3238, -1.8], ['sapling', 3264, -3], ['bumper', 3294, 3]
    ];
    if (i >= 1) props.push(['crate', 2776, -7.3], ['sapling', 3216, 7]);
    if (i >= 2) props.push(['bumper', 2918, 1], ['crate', 3264, -.6]);
    if (i >= 3) props.push(['sapling', 2814, -1.8], ['bumper', 3280, -6.5]);
    if (i === 4) props.push(['crate', 2950, -4.7], ['sapling', 3251, 1]);
    props.push(['sapling',3428,6],['bumper',3530,-7],['crate',3692,-4],
      ['sapling',3814,6],['crate',4092,7],['bumper',4212,-7.5],['sapling',4388,6],
      ['crate',4564,-4],['bumper',4624,7],['sapling',4922,-6],['crate',5060,8.8],
      ['bumper',5212,-8.65],['crate',5292,7.5],['sapling',5554,-9.2],['bumper',5680,9.1]);
    if (i >= 2) props.push(['bumper',3494,-3],['crate',4150,-2],['sapling',5240,1.5]);
    if (i >= 4) props.push(['crate',3792,1.5],['bumper',4602,1],['crate',5522,-1]);
    for (const [kind, z, x] of props) {
      const size = kind === 'sapling' ? [.78, 3.4, .8] : kind === 'crate' ? [1, 1.35, 1.7] : [.84, 2.5, 1.3];
      place(kind, z + shift * .5, side * x, ...size);
    }
    return { name, extension, start:valley, arcs:[0,...arcs,0], side, drops, wire, objects,
      shade:[2780 + shift, 2990 - shift] };
  }
  function slalom(park, z) {
    const segment = z <= originalEnd ? park : park.extension;
    const arcs = segment.arcs;
    const t = phase(z, segment.start, segment === park ? originalEnd : length) * (arcs.length - 1);
    const k = Math.min(arcs.length - 2, Math.floor(t));
    return arcs[k] + (arcs[k + 1] - arcs[k]) * ease(t - k);
  }
  // The final split is a sheltered technical line beside an exposed lip.
  // Each pair is ordered from the rider's left to right.
  const finalLines = [
    ['Frost Hollow','Pine Crown'], ['Sunset Rim','Ochre Arch'],
    ['Subway','Glass Promenade'], ['North Face','Blue Grotto'],
    ['Moon Tunnel','Lantern Ridge'], ['Snow Saddle','Crystal Vein'],
    ['Falaj','Dune Star']
  ];
  // Full-width passages are aligned to the shared 8 m shell mesh. Keep
  // cliffs, gaps and split galleries clear of these roofs.
  const passages = [
    [[576,752],[2304,2416]],
    [[576,752],[1776,1880],[3688,3816]],
    [[576,752],[1904,2032],[2280,2464]],
    [[576,752],[1664,1784],[2304,2424],[3704,3824]],
    [[576,752],[2272,2376],[3680,3808]],
    [[576,752],[1656,1888],[2280,2376],[3704,3824],[4192,4320]]
  ];
  // Approach lengths are measured back from each takeoff. The signed
  // offsets set the hand and radius of the turns in each sector.
  //                 gorge / four headwalls        short arch    deep cut    turns
  const routes = [
    [[134,142, 91,105, 84], [472,520], [3200,3328], [ 16,-18, 20,-17, 18,-19, 15,-17]], // Kestrel
    [[150,164,108,122, 92], [464,528], [3184,3312], [-22, 17,-25, 20,-21, 16,-24, 19]], // Ember
    [[122,128, 97, 96, 82], [480,528], [3208,3320], [ 20, 24,-18,-22, 17, 23,-18,-25]], // Prism
    [[148,154,103,117, 96], [472,536], [3192,3328], [-24,-18, 24,-19, 26,-22, 19, 20]], // Whiteout
    [[140,130,115,102, 88], [480,520], [3200,3336], [ 23,-24, 19, 25,-20, 24,-23, 21]], // Talgar
    [[158,162,109,112, 92], [464,536], [3200,3320], [-26, 23,-26, 22, 24,-25, 20,-24]], // Everest
    [[144,148,114,104, 86], [472,520], [3200,3328], [ 24, 26,-23, 25,-22,-26, 24,-20]]  // Liwa
  ];
  // The view and the mixer sample the same moving fronts. Fall is m/s,
  // tilt is in radians and echo is the first tunnel reflection in seconds.
  const climates = [
    { tint:0xf3fcff, fall:1.65, tilt:.32, size:1.12, stretch:.25, front:87, base:.18, peak:.92, grain:.62, steel:1380, echo:.074 },
    { tint:0xffc57b, fall:.58, tilt:1.27, size:.85, stretch:1.5, front:38, base:.16, peak:.71, grain:.55, steel:1080, echo:.132 },
    { tint:0xf2dbff, fall:2.6, tilt:.52, size:.89, stretch:.76, front:63, base:.09, peak:.54, grain:.67, steel:1720, echo:.061 },
    { tint:0xe6f6ff, fall:5.2, tilt:.96, size:1.06, stretch:1.2, front:73, base:.62, peak:1, grain:.58, steel:1190, echo:.109 },
    { tint:0xc3ddff, fall:1.26, tilt:.28, size:1.18, stretch:.34, front:115, base:.21, peak:.81, grain:.64, steel:1540, echo:.089 },
    { tint:0xd4f5ff, fall:6.7, tilt:1.25, size:.87, stretch:2.2, front:52, base:.41, peak:.98, grain:.71, steel:1920, echo:.147 },
    { tint:0xffdf90, fall:.38, tilt:1.52, size:.81, stretch:2.7, front:27, base:.29, peak:.96, grain:.47, steel:940, echo:.166 }
  ];
  // Keep the order of the saved routes stable. The last decision mirrors
  // the previous fork, so the direct descent and the transfer swap sides.
  const runouts = [
    ['Fir Flight', 'Cold Snap'], ['Copper Line', 'Condor Rim'],
    ['Sky Deck', 'Night Train'], ['Ice Needle', 'Beacon Bluff'],
    ['Sunrise Lip', 'Blue Hour'], ['Serac Run', 'Dawn Ridge'],
    ['Sun Crest', 'Palm Vault']
  ];
  // Approach distance and entry offset vary with the surrounding park.
  // The destination is one of the existing rail / kicker pairs. Keep the
  // saved fork keys and the opposite jump lane available on every course.
  const cutbacks = [
    ['Fir Switch',    3564, 78, 3.0],
    ['Copper Hook',   3726, 84, 3.8],
    ['Neon Cross',    4224, 72, 3.5],
    ['Frost Hook',    3354, 55, 1.8],
    ['Blue Traverse', 3564, 73, 4.6],
    ['Serac Switch',  3726, 68, 4.4],
    ['Dune Slalom',   4224, 70, 4.7]
  ];
  const gallery = {start:5080, end:5192};
  const finishPhase = (z) => phase(z, runout, lower);
  for (const [i, course] of courses.entries()) {
    const park = course.park = district(i);
    const [lineName, at, lead, offset] = cutbacks[i];
    const railZ = at + park.extension.shift;
    const side = (at === 3726 ? 1 : -1) * park.side;
    course.cutback = { name:lineName, railZ, gates: [
      {z:railZ-lead, x:-side*offset},
      {z:railZ-14, x:side*5.5}
    ] };
    // Leave room to set the first edge after the preceding kicker.
    if (i===5) course.cutback.legacyEntry={...course.cutback.gates[0],z:railZ-76};
    const bowl = bowls[i];
    course.bowl = bowl;
    bowl.start = lower;
    course.routes.push(bowl.routes, park.extension.routes, finalLines[i], runouts[i]);
    // Shelters only cover one side of the spine. Positions align with the
    // eight-metre geometry in both renderers. Keep the jump side roofless.
    course.galleries = [
      { start:304, end:392, side:i === 1 ? -1 : 1 },
      { start:2088, end:2216, side:i%2 ? -1 : 1 },
      { ...gallery, side:-park.side },
      { start:5552, end:5704, side:park.side }
    ];
    // At the second fork the gold deck folds back over the gate line.
    // Metres along the fall line, rise of the deck, drop of the cut, lip
    // height and colour of the recessed tunnel ribs.
    const [roofStart,roofEnd,roofRise,cutDepth,lipH,trim] = [
      [1244,1280,7.6, 9.5,3.25,0x69faff],
      [1252,1284,8.8,11.8,4.25,0xffac54],
      [1240,1284,8.4,10.6,3.65,0xff79ec],
      [1248,1288,7.8,10.5,3.90,0x87faff],
      [1244,1284,8.6,10.9,4.00,0x928aff],
      [1244,1288,9.4,11.2,4.60,0x9eeaff],
      [1240,1280,8.1,10.8,4.35,0xffce62]
    ][i];
    course.overpass={start:roofStart,end:roofEnd,rise:roofRise,depth:cutDepth,lip:lipH,trim,side:i===0?-1:1};
    course.art = 'assets/peaks/' + (i === 6 ? 'liwa' : 'view-'+i) + '.webp';
    course.climate = climates[i];
    const [approaches, arch, cut, turnsBySector] = routes[i];
    course.linePlan = { approaches, arch, cut, turns:turnsBySector };
    course.passages = [...(course.caverns || passages[i]), arch, cut].sort((a,b)=>a[0]-b[0]);
    course.sweep = [.94, 1.04, .98, 1.05, 1.03, 1.08, 1.09][i];
    course.gaps.push(park.extension.gap);
    if (course.ice) course.ice.push([3362,3518,5],[3582,3740,-4],[3820,3850,4],
      [4084,4232,-4],[4280,4416,5],[4552,4690,-4],[4760,4900,4],[5012,5140,-5],
      [5204,5318,4],[5508,5692,-5]);
    const [lip, exit, depth] = bowl.fall;
    course.trees = glades[i].concat(bowl.trees).map(([z, x], j) => ({ z, x, h: 4.4 + (j * 7 % 5) * 0.42, radius: 0.8 }));
    course.shadow = [[1588, 1693], [410, 567], [1690, 1864], [969, 1132], [1320, 1464], [1034,1174],[1680,1856]][i];
    // A second band of valley shadow, distinct from the shared tunnel.
    course.valley = [[330, 479], [1165, 1346], [275, 436], [1508, 1660], [310, 497], [378,510],[485,568]][i];
    const { bend, rise } = course;
    const { name, drop, turn, features } = finales[i];
    course.finale = { name, start: runout, features };
    course.bend = (z) => {
      if (z <= lower) return bend(z) + turn * sin(Math.PI * finishPhase(z)) ** 2;
      if (z > valley) return bend(z) * (1 - ease(phase(z, valley, valley + 100))) + slalom(park, z);
      const a = Math.PI * phase(z, lower, valley);
      return bend(z) + bowl.turn * sin(a) ** 2 * sin(2 * a + i);
    };
    course.rise = (z) => {
      const u = finishPhase(z);
      return rise(z) - drop * u * u * (3 - 2 * u) - depth * ease(phase(z, lip, exit))
        - descent(park.drops[0], z, true) - descent(park.drops[1], z, true)
        - descent(park.drops[2], z, true) - descent(park.drops[3], z, true);
    };
    course.classicBend = course.bend;
    course.classicRise = course.rise;
    course.v13Bend = sample(course.bend, rollers[i], 2);
    course.v13Rise = sample(course.rise, rollers[i], 3);
    // Carve a second, banked line into the runout. Give fast transitions
    // more breathing room than the long bends on a beginner course.
    const turns=[];
    const arcs=park.extension.arcs;
    for(let k=1;k<arcs.length-1;k++){
      const delta=2*arcs[k]-arcs[k-1]-arcs[k+1];
      if (Math.abs(delta)<42) continue;
      const edge=Math.max(Math.abs(arcs[k]-arcs[k-1]),Math.abs(arcs[k]-arcs[k+1]));
      const extra=Math.min(12+1.8*i, (94-edge)*.42);
      if(extra>0) turns.push([originalEnd+(k-1)*128,originalEnd+(k+1)*128,Math.sign(delta)*extra,0]);
    }
    course.bend=sample(course.v13Bend,turns,2);
    // Add the lower shelf after peak pitch. The full vertical delta is
    // shared by the trajectory, the collision surface and the route readout.
    for(const [j,d] of park.drops.entries()){
      d.v13Drop=d.drop;
      d.drop+=[8,6,10,9][j];
    }
    course.rise=z=>{
      let y=course.v13Rise(z);
      if(z>park.start) for(const d of park.drops)
        y-=shelfFall(d,z);
      return y;
    };
    // Mark light positions once. The road, Classic projection and live
    // riders must see the same falloff. Leave a clean gap under the tunnel.
    course.lamps = new Set();
    for (let z = 20; z < length; z += 40) {
      const inside = ([a, b]) => z > a && z < b;
      if (vault(i,z)) continue;
      if (i === 4 || inside(course.valley) || inside(course.shadow) || inside(bowl.shade) || inside(park.shade) || inside([3720,3960]) || inside([4910,5180]))
        course.lamps.add(z);
    }
    course.extras = extras[i];
    lines[i].at(-1)[1] = lower;
    lines[i].push([lower, valley, bowl.name, bowl.goal, bowl.skill],
      [valley, originalEnd, park.name, 'Land a cliff jump', 'drop'],
      [originalEnd, length, park.extension.name, 'Land a super', 'super']);
    course.lines = lines[i].map(([start, end, name, goal, skill], index) => ({
      start,
      end,
      name,
      goal,
      skill,
      index,
      points: [350, 700, 1400, 1800, 2300, 3200][index]
    }));
  }
  function gap(name, start, x, span, drop) {
    return { name, start, end: start + span, span, drop, x, w: x ? 4 : 3, bonus: span * 25 };
  }
  // Give the bypass zero gradient at the lip and the runout. A permanent
  // step preserves the vertical gain without an artificial climb afterwards.
  function shelfFall(g,z){
    return (g.drop-g.v13Drop)*ease(phase(z,g.start+g.span*.56,g.start+g.span));
  }
  function descent(g, z, historic=false) {
    const t = Math.max(0, Math.min(1, (z - g.start) / (g.span * 0.78)));
    const base=(g.v13Drop ?? g.drop) * t * t * (3 - 2 * t);
    return historic || !g.v13Drop ? base : base+shelfFall(g,z);
  }
  function sky(course, night) {
    if (course === 6) return "assets/peaks/sky-6.webp";
    if (course === 5) return 'assets/peaks/sky-5.webp';
    if (course === 4) return 'assets/peaks/sky-4.webp';
    if (night && course !== 3) return 'assets/aurora.png';
    return course ? 'assets/peaks/sky-' + course + '.webp' : 'assets/ridge.png';
  }
  function lighting(course, night) {
    if (course === 6 && night) return 'Desert dusk';
    if (course === 5 && night) return 'Blue hour';
    if (course === 4 && night) return 'Midnight';
    return night ? (course === 3 ? 'Polar night' : 'Aurora') : courses[course].light;
  }
  const bonus = 5;
  // Course and cup indices are persistent. Keep the original Tour independent.
  function available(id, best) {
    if (!courses[id]) return false;
    if (id < bonus) return true;
    const champion = Object.values(best.titles || {}).some(n => Number.isSafeInteger(n) && n > 0);
    return champion && (id === bonus || best.everestPodium === true);
  }
  // The same lookup drives snow shading and grip. The feathered edge lets a
  // player recover by crossing onto the matte snow alongside the blue ice.
  function vault(id, z) {
    const spans = courses[id].passages;
    for (let i=0;i<spans.length;i++) {
      if (z < spans[i][0]) break;
      if (z < spans[i][1]) return true;
    }
    return false;
  }
  // One smooth, distance-based envelope for fog, weather and acoustics.
  function cover(id,z,fade=16) {
    const spans=courses[id].passages;
    for(let i=0;i<spans.length;i++) {
      const span=spans[i];
      if (z < span[0]-fade) break;
      if (z < span[1]+fade)
        return ease(phase(Math.min(z-span[0],span[1]-z),-fade,0));
    }
    return 0;
  }
  function galleryAt(id,z,fade=0) {
    const spans = courses[id].galleries;
    for (let i=0; i<spans.length; i++) {
      const span = spans[i];
      if (z < span.start-fade) break;
      if (z < span.end+fade) return span;
    }
    return null;
  }
  function shelter(id,x,z,levelled=true) {
    const span=courses[id].overpass;
    if (levelled && z>=span.start-12 && z<=span.end+12 && x*span.side<0)
      return ease(phase(Math.min(z-span.start,span.end-z),-12,0));
    const roof = galleryAt(id,z,18);
    if (!roof || x*roof.side <= 0) return cover(id,z);
    return ease(phase(Math.min(z-roof.start,roof.end-z),-18,0));
  }
  function gust(id, z, outing=0, x=0) {
    const c = climates[id];
    const phase = z / c.front + 1.3 + id * .83 + outing * 1.6;
    const front = .5 + .32 * sin(phase) + .18 * sin(phase * 3.37 - outing);
    return (c.base + (c.peak - c.base) * front) * (1 - shelter(id,x,z));
  }
  const iceTable = new Array(length);
  for (const band of courses[bonus].ice) iceTable.fill(band, band[0], band[1]);
  // Freeze part of a bend, keeping a dry racing line on the opposite
  // shoulder. Sample the actual turn instead of placing ice on a timer.
  const bends=courses.map((course,i)=>{
    const table=new Array(length);
    course.glaze=[];
    if (i===6) return table;
    const f=course.bend;
    for(const seed of [380,862,1140,1400,1730,1970,2310,2510,2830,3240,3500,3730,4110,4320,4680,4950,5210,5600]){
      let apex=0,curve=0;
      for(let z=seed-78;z<=seed+78;z+=2){
        const turn=f(z-21)-2*f(z)+f(z+21);
        if(Math.abs(turn)<=Math.abs(curve) || (z>510 && z<805) ||
          course.gaps.some(g=>z>g.start-54 && z<g.end+58) ||
          course.park.drops.some(d=>z>d.start-32 && z<d.start+d.span+42) ||
          (i===bonus && course.ice.some(([a,b])=>z>a-34 && z<b+34))) continue;
        apex=z;curve=turn;
      }
      if(Math.abs(curve)<.95) continue;
      const span=19+2*i+Math.floor(Math.min(6,Math.abs(curve)));
      const band={start:apex-span,end:apex+span,apex,side:Math.sign(curve),width:2.4+.23*i};
      course.glaze.push(band);
      table.fill(band,band.start,band.end);
    }
    return table;
  });
  function iceAt(id, x, z, historic=false) {
    if (id === 6) return 0;
    const patch=!historic && bends[id]?.[Math.floor(z)];
    if(patch){
      const u=(z-patch.apex)/(patch.end-patch.apex);
      const distance=Math.abs(x-patch.side*(4.35+1.92*u*u));
      return (1-ease(phase(Math.abs(u),.64,1))) *
        (1-ease(phase(distance,patch.width*.42,patch.width)));
    }
    if (id !== bonus) return 0;
    const band = iceTable[Math.floor(z)];
    if (!band) return 0;
    const fade = Math.min(1, (z - band[0]) / 6, (band[1] - z) / 6);
    return ease(fade) * ease(phase(Math.abs(x - band[2]), 1.2, 3.3)) * (1 - ease(phase(Math.abs(x), 8, 10)));
  }
  return { bonus, vault, cover, gallery, galleryAt, shelter, gust, available, iceAt, length, courses, descent, sky, lighting };
})();
if (typeof module !== 'undefined') module.exports = Mountains;
