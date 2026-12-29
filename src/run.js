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
    'cork',
    'tweak',
    'windup',
    'time',
    'cameraH',
    'salute',
    'balance',
    'tuck',
    'edgeChange',
    'grade',
    'compression',
    'edgeLoad',
    'looseSnow',
    'braking',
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
  function blend(old, current, phase, buffer) {
    const out = buffer ? Object.assign(buffer, current) : { ...current };
    for (const key of linear)
      if (old[key] !== undefined) out[key] = old[key] + (current[key] - old[key]) * phase;
    // A signature resets on touchdown. Blending backwards would replay
    // half an inversion for one frame on the snow.
    if (!current.special) out.special = current.special;
    if (!current.cork) out.cork = current.cork;
    for (const key of turns) {
      const delta = current[key] - old[key];
      out[key] = old[key] + Math.atan2(Math.sin(delta), Math.cos(delta)) * phase;
    }
    return out;
  }
  function present(old, s, phase, buffer) {
    if (!old || s.finish || phase >= 1) return s;
    const out = blend(old, s, phase, buffer?.hero);
    if (buffer) buffer.hero = out;
    // Remote riders already interpolate against the room clock.
    if (!s.online) {
      const rivals = buffer ? (buffer.field ||= []) : [];
      rivals.length = s.rivals.length;
      for (let i = 0; i < rivals.length; i++) rivals[i] = blend(old.rivals[i], s.rivals[i], phase, rivals[i]);
      out.rivals = rivals;
    }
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
    ],
    [
      ['crossings', 'Clear 2 gaps', 2, (s) => s.gaps],
      ['storm', 'Trick across a gap', 1, (s) => s.gapTricks],
      ['signal', 'Take the hidden line', 1, (s) => s.secrets]
    ]
  ];
  function goals(course, completed = [], s) {
    const stamps = trails[course].map(([id, label, target, measure, mode]) => {
      const eligible = !mode || mode === s?.mode;
      const progress = s && eligible ? Math.min(target, measure(s)) : 0;
      const done = completed.includes(id);
      const earned = !!(
        s?.finish &&
        !s.online &&
        !s.practice &&
        s.round == null &&
        !s.tour &&
        !done &&
        progress >= target
      );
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
    const limit = quality ? 1 / 54 : 0.063;
    const delta = dt > limit ? Math.min(3, dt / limit) : quality ? -0.48 : -1.5;
    return Math.min(15, Math.max(0, previous + delta));
  }
  // Track real presentation intervals, separate from simulation speed or
  // catch-up caps. Only probe a higher quality after sustained headroom.
  function distribution() {
    return { samples: 0, duration: 0, hist: new Uint32Array(4001), stalls: 0 };
  }
  function meter() {
    return {
      ...distribution(),
      flight: distribution(),
      signature: distribution(),
      elapsed: 0,
      frames: 0,
      misses: 0,
      fps: 0,
      stable: 0,
      cooldown: 0,
      debt: 0,
      retries: 0
    };
  }
  function sample(m, seconds) {
    // A fixed-size histogram keeps the full run's 0.5 ms frame-time
    // distribution without allocating an array or sorting on each frame.
    m.hist[Math.min(m.hist.length - 1, Math.round(seconds * 2000))]++;
    m.duration += seconds;
    m.samples++;
    if (seconds > 0.025) m.stalls++;
  }
  function frame(m, seconds, quality, locked = false, previous) {
    if (seconds <= 0) return quality;
    sample(m, seconds);
    // Attribute the interval to the pose which actually went to the
    // display. The next simulation step can land or start a new move.
    if (previous?.air && previous.sky) sample(m.flight, seconds);
    if (previous?.special > 0 && previous.special < 1) sample(m.signature, seconds);
    m.elapsed += seconds;
    m.frames++;
    if (seconds > 1 / 54) m.misses++;
    if (m.elapsed >= 1) {
      m.fps = Math.round(m.frames / m.elapsed);
      m.stable = m.fps >= 59 && m.misses <= 1 ? m.stable + 1 : 0;
      m.frames = m.elapsed = m.misses = 0;
    }
    if (locked) return 1;
    m.cooldown = Math.max(0, m.cooldown - seconds);
    if (m.cooldown > 0) return quality;
    m.debt = load(m.debt, seconds, quality);
    const lower = quality > 0 && m.debt >= 10;
    const recover = quality < 1 && m.stable >= 8 && m.retries < 2;
    if (!lower && !recover) return quality;
    if (recover) m.retries++;
    m.stable = m.debt = 0;
    m.cooldown = 0.65;
    return Math.max(0, Math.min(1, quality + (lower ? -0.5 : 0.5)));
  }
  function timing(m) {
    if (!m.samples) return { fps: 0, p95: 0 };
    let target = Math.ceil(m.samples * 0.95),
      bin = 0;
    while (target > m.hist[bin] && bin < m.hist.length - 1) target -= m.hist[bin++];
    return { fps: Math.round(m.samples / m.duration), p95: bin * 0.5 };
  }
  // DOM events use the same time origin as animation frames. Replay transitions
  // at each physics boundary. Even a down/up pair within one tick reaches it once.
  function inputClock() {
    const queue = [],
      held = new Set(),
      pressed = new Set();
    let cursor = 0;
    function feed(key, down, time) {
      queue.push({ key, down, time });
    }
    function advance(time) {
      pressed.clear();
      while (cursor < queue.length && queue[cursor].time <= time + 0.001) {
        const event = queue[cursor++];
        if (event.down) {
          if (!held.has(event.key)) pressed.add(event.key);
          held.add(event.key);
        } else held.delete(event.key);
      }
      if (cursor === queue.length) cursor = queue.length = 0;
    }
    function clear() {
      held.clear();
      pressed.clear();
      cursor = queue.length = 0;
    }
    return { feed, advance, clear, down: (key) => held.has(key) || pressed.has(key) };
  }
  // Keep the approaching hazard independent from the current trick. Defer
  // optional guidance rather than writing over a fork or a jump warning.
  function navigation({ warning, nextFork, focus, prize, secret, goal, guidance, taunt }) {
    if (warning) return warning;
    if (nextFork || focus) return '';
    return prize || secret || goal || guidance || taunt || '';
  }
  function landingDetail(note = '', focus) {
    if (!note.startsWith('+')) return note;
    const [points, detail] = note.split(/\s+\/\s+/);
    if (focus || !detail || detail.startsWith('×')) return points;
    return points + '  ·  ' + detail;
  }
  return {
    capture,
    present,
    goals,
    medal,
    load,
    meter,
    frame,
    timing,
    inputClock,
    navigation,
    landingDetail
  };
})();
if (typeof module !== 'undefined') module.exports = Run;
