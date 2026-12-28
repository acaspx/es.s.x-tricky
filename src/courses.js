// Distances and heights are metres in board space. The same profiles drive the
// route map, snow mesh, contact simulation, camera and Classic projection.
'use strict';
const Mountains = (() => {
  const { sin, cos } = Math;
  const courses = [
    {
      name: 'Kestrel Ridge', sector: 'High pass', line: 'Pine forests · balanced lines',
      conditions: 'Flurries', temperature: -4, wind: 12, level: 'Easy', light: 'Daylight',
      bend: z => 25 * sin(z / 94) + 16 * sin(z / 51 + 0.4) + 7 * cos(z / 36 + 2),
      rise: z => 1.8 * sin(z / 53) + 0.88 * sin(z / 27),
      routes: [['Fir Crest', 'Otter Run'], ['Cloud Nine', 'Creek Bed']],
      shelf: { name: 'Foxglove', side: 1, start: 1018, end: 1154, lip: 1046, span: 8.6, drop: 2.1 },
      gaps: [gap('Pine Falls', 800, 0, 36, 5), gap('Mill Creek', 1448, 5, 44, 6)]
    },
    {
      name: 'Ember Canyon', sector: 'Red gorge', line: 'Red cliffs · sweeping turns',
      conditions: 'Dry gusts', temperature: -1, wind: 26, level: 'Medium', light: 'Sunset',
      bend: z => 47 * sin(z / 108 + 0.8) - 14 * cos(z / 46),
      rise: z => 3.3 * sin(z / 63) + 1.4 * cos(z / 32),
      routes: [['Flint Wash', 'Red Hawk'], ['Switchback', 'Eagle Bluff']],
      shelf: { name: 'Copper Vein', side: -1, start: 1024, end: 1158, lip: 1054, span: 9.6, drop: 3.7 },
      gaps: [gap('Sun Chasm', 800, 0, 44, 7), gap('Outlaw Gulch', 1428, -5, 52, 9)]
    },
    {
      name: 'Prism Heights', sector: 'Sky plaza', line: 'City rooftops · rail park',
      conditions: 'Light snow', temperature: -6, wind: 8, level: 'Hard', light: 'Twilight',
      bend: z => 13 * cos(z / 35) + 19 * sin(z / 58) + 4 * sin(z / 22),
      rise: z => 0.85 * cos(z / 23) + 1.5 * sin(z / 40),
      routes: [['Sky Garden', 'Metro Cut'], ['Underpass', 'Moon Deck']],
      shelf: { name: 'Afterglow', side: -1, start: 1016, end: 1152, lip: 1042, span: 10.4, drop: 2.8 },
      gaps: [gap('Skywell', 800, 0, 48, 6), gap('Neon Divide', 1448, 5, 56, 8)]
    },
    {
      name: 'Whiteout Pass', sector: 'Storm ridge', line: 'Ice spires · low visibility',
      conditions: 'Blizzard', temperature: -19, wind: 64, level: 'Expert', light: 'Overcast',
      bend: z => 34 * sin(z / 79 + 1.4) - 20 * cos(z / 42) + 5 * sin(z / 24),
      rise: z => 3.7 * cos(z / 67) + 1.65 * sin(z / 33) + 0.6 * cos(z / 21),
      routes: [['Rime Wall', 'Wind Gap'], ['Ice Channel', 'Summit Lab']],
      shelf: { name: 'Blue Ice', side: 1, start: 1014, end: 1156, lip: 1044, span: 10.8, drop: 4.6 },
      gaps: [gap('Cold Front', 800, 0, 52, 8), gap('Icefall', 1426, -5, 56, 10),
        gap('Last Light', 1540, 5, 68, 12)]
    }
  ];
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
  return { courses, descent, sky, lighting };
})();
if (typeof module !== 'undefined') module.exports = Mountains;
