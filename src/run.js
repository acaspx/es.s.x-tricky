'use strict';
// This layer reads the simulation. It never writes to physics or ghost samples.
const Run = (() => {
  const linear = [
    'x',
    'z',
    'h',
    'lean',
    'hand',
    'squat',
    'special',
    'windup',
    'time',
    'cameraH',
    'salute',
    'balance',
    'tuck',
    'edgeChange',
    'grindPose'
  ];
  const turns = ['spin', 'flip'];
  function savePose(s, out = {}) {
    for (const key of linear) out[key] = s[key];
    for (const key of turns) out[key] = s[key];
    return out;
  }
  function capture(s, buffer = {}) {
    savePose(s, buffer);
    if (!s.online) {
      buffer.rivals ||= [];
      for (let i = 0; i < s.rivals.length; i++) buffer.rivals[i] = savePose(s.rivals[i], buffer.rivals[i]);
    }
    return buffer;
  }
  function blend(old, current, phase) {
    const out = { ...current };
    for (const key of linear) if (old[key] !== undefined) out[key] = old[key] + (current[key] - old[key]) * phase;
    for (const key of turns) {
      const delta = current[key] - old[key];
      out[key] = old[key] + Math.atan2(Math.sin(delta), Math.cos(delta)) * phase;
    }
    return out;
  }
  function present(old, s, phase) {
    if (!old || s.finish || phase >= 1) return s;
    const out = blend(old, s, phase);
    // Remote riders already interpolate against the room clock.
    if (!s.online) out.rivals = s.rivals.map((r, i) => blend(old.rivals[i], r, phase));
    return out;
  }

  // Keep stable keys independent of translation, list order or the chosen rider.
  const trails = [
    [
      ['chain', 'Link a 3× chain', 3, (s) => s.maxCombo],
      ['podium', 'Finish in the top three', 1, (s) => Number(s.place <= 3), 'race'],
      ['rush', 'Trigger Rush', 1, (s) => s.rushes]
    ],
    [
      ['pads', 'Hit 3 blue pads', 3, (s) => s.pads],
      ['rings', 'Bank 3 gold rings', 3, (s) => s.stars, 'style'],
      ['sky', 'Ride Skyline Express', 1, (s) => s.shortcuts]
    ],
    [
      ['grinds', 'Finish 3 grinds', 3, (s) => s.grinds],
      ['signature', 'Land a signature', 1, (s) => s.specials],
      ['link', 'Link a 4× chain', 4, (s) => s.maxCombo]
    ]
  ];
  function goals(course, completed = [], s) {
    const stamps = trails[course].map(([id, label, target, measure, mode]) => {
      const eligible = !mode || mode === s?.mode;
      const progress = s && eligible ? Math.min(target, measure(s)) : 0;
      const done = completed.includes(id);
      const earned = !!(s?.finish && !s.online && !s.practice && !s.tour && !done && progress >= target);
      return { id, label, target, mode, progress, done, earned, eligible };
    });
    const saved = stamps.filter((g) => g.done || g.earned).map((g) => g.id);
    const remaining = stamps.filter((g) => !g.done && !g.earned);
    const next = remaining.find((g) => g.eligible) || remaining[0];
    const hint = next
      ? (next.mode && !next.eligible ? (next.mode === 'race' ? 'Race · ' : 'Trick Run · ') : '') +
        next.label +
        (next.progress ? ' (' + next.progress + '/' + next.target + ')' : '')
      : 'All stamps earned';
    return { saved, next, hint, earned: stamps.filter((g) => g.earned) };
  }
  // A stretch target only. Gold still unlocks the original career badge.
  const medals = [
    ['Bronze', 6000],
    ['Silver', 12000],
    ['Gold', 20000],
    ['Platinum', 45000]
  ];
  function medal(score) {
    const current = medals.findLast(([, points]) => score >= points);
    const next = medals.find(([, points]) => score < points);
    return {
      title: current ? current[0] + ' run' : 'Run complete',
      target: next ? next[0] + ' ' + next[1] / 1000 + 'K' : 'Platinum',
      gold: score >= medals[2][1]
    };
  }
  function load(previous, dt, quality) {
    const limit = quality ? 0.029 : 0.063;
    const delta = dt > limit ? Math.min(3, dt / limit) : -1.5;
    return Math.min(15, Math.max(0, previous + delta));
  }
  return { capture, present, goals, medal, load };
})();
if (typeof module !== 'undefined') module.exports = Run;
