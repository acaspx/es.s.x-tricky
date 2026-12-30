'use strict';
// This layer reads the simulation. It never writes to physics or ghost samples.
const Run = (() => {
  const linear = [
    'x',
    'z',
    'h',
    'lean',
    'carveLean',
    'noseAngle',
    'wallLoad',
    'sidecut',
    'approach',
    'hand',
    'squat',
    'special',
    'cork',
    'tweak',
    'arch',
    'stunt',
    'windup',
    'coilX',
    'coilY',
    'time',
    'cameraH',
    'air',
    'v',
    'vx',
    'salute',
    'balance',
    'tuck',
    'edgeChange',
    'grade',
    'compression',
    'edgeLoad',
    'ice',
    'edgeAxis',
    'looseSnow',
    'braking',
    'grindEdge',
    'grindCross',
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
  function blend(old, current, phase, buffer, live) {
    // A buffered pose is read synchronously by the renderer. Borrow the
    // unchanged fields instead of copying the whole race state every frame.
    // Unbuffered callers still get independent snapshots.
    const out = live ? (buffer && Object.getPrototypeOf(buffer) === current ? buffer : Object.create(current))
      : { ...current };
    for (const key of linear)
      out[key] = old[key] === undefined ? current[key] : old[key] + (current[key] - old[key]) * phase;
    // A signature resets on touchdown. Blending backwards would replay
    // half an inversion for one frame on the snow.
    if (!current.air || !old.air) out.air = current.air;
    if (!current.special) out.special = current.special;
    // Salute is a countdown. Interpolating its reset from 0 to .74
    // flashes the peak of a gesture a frame before its windup.
    if (current.salute > old.salute) out.salute = current.salute;
    if (!current.cork) out.cork = current.cork;
    for (const key of turns) {
      const delta = current[key] - old[key];
      out[key] = old[key] + (Math.abs(delta) <= Math.PI ? delta :
        Math.atan2(Math.sin(delta), Math.cos(delta))) * phase;
    }
    return out;
  }
  function present(old, s, phase, buffer) {
    if (!old || s.finish || phase >= 1) return s;
    const out = blend(old, s, phase, buffer?.hero, !!buffer);
    if (buffer) buffer.hero = out;
    // Remote riders already interpolate against the room clock.
    if (!s.online) {
      const rivals = buffer ? (buffer.field ||= []) : [];
      rivals.length = s.rivals.length;
      for (let i = 0; i < rivals.length; i++) rivals[i] = blend(old.rivals[i], s.rivals[i], phase, rivals[i], !!buffer);
      out.rivals = rivals;
    } else if (buffer) out.rivals = s.rivals;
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
    ],
    [
      ['lights', 'Clear both rifts', 2, (s) => s.gaps],
      ['silk', 'Ride the hidden line', 1, (s) => s.secrets],
      ['showtime', 'Land a signature', 1, (s) => s.specials]
    ],
    [
      ['rifts', 'Clear all four crevasses', 4, s => s.gaps],
      ['needles', 'Grind an aerial rail', 1, s => s.airRails],
      ['clouds', 'Trick across two gaps', 2, s => s.gapTricks]
    ],
    [
      ['brass','Finish 4 grinds',4,s=>s.grinds],
      ['wind','Clear every gap',3,s=>s.gaps],
      ['sun','Land a super',1,s=>s.supers]
    ]
  ];
  function goals(course, completed = [], s) {
    const stamps = trails[course].map(([id, label, target, measure, mode]) => {
      const eligible = !mode || mode === s?.mode;
      const progress = s && eligible ? Math.min(target, measure(s)) : 0;
      const done = completed.includes(id);
      const earned = !!(
        s?.finish && s.activeRide !== false &&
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
  // Kestrel and Prism have denser chains and ring opportunities. Keep
  // Bronze and the associated rider unlock reachable on every course.
  const targets = [
    { gold: 45000, platinum: 120000 },
    { gold: 41000, platinum: 76000 },
    { gold: 55000, platinum: 132000 },
    { gold: 42000, platinum: 79000 },
    { gold: 47000, platinum: 88000 },
    { gold: 64000, platinum: 140000 },
    { gold: 68000, platinum: 148000 }
  ];
  function medal(score, course = 0) {
    const { gold, platinum } = targets[course];
    if (score < 6000) return { title: 'Run complete', target: 'Bronze 6K', gold: false };
    if (score < 12000) return { title: 'Bronze run', target: 'Silver 12K', gold: false };
    if (score < gold) return { title: 'Silver run', target: 'Gold ' + gold / 1000 + 'K', gold: false };
    if (score < platinum) return { title: 'Gold run', target: 'Platinum ' + platinum / 1000 + 'K', gold: true };
    return { title: 'Platinum run', target: 'Platinum', gold: true };
  }
  // Budget catch-up using measured cost per fixed tick, independently of
  // draw time. Two 500 ms frames used to leave a permanent steering queue
  // because 32 ticks could only advance the simulation by 267 ms.
  function tickCost(m, steps, ms) {
    if (steps < 4 || !Number.isFinite(ms) || ms < 0) return;
    const cost = ms / steps;
    m.msPerTick = m.msPerTick ? m.msPerTick * .4 + cost * .6 : cost;
  }
  function schedule(backlog, tick, out = {}, meter) {
    const seconds = Math.max(0, backlog);
    const total = Math.floor(seconds / tick + 1e-8);
    // Limit the first hitch to 12 steps. On repeated stalls (including
    // a long/short alternation), budget 6 ms using the last tick cost.
    // Allow up to 1.5 s to drain old debt even on a 1 Hz display.
    const recovering = meter && (meter.slowFrames >= 2 || out.deferred >= .095);
    const cap = recovering
      ? Math.max(12, Math.min(180, Math.floor(6 / (meter.msPerTick || .05))))
      : 12;
    out.steps = Math.min(cap, total);
    out.phase = Math.max(0, seconds - total * tick);
    out.deferred = (total - out.steps) * tick;
    return out;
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
      update: distribution(),
      draw: distribution(),
      between: distribution(),
      gpu: distribution(),
      msPerTick: 0,
      lastEnd: null,
      flight: distribution(),
      signature: distribution(),
      carving: distribution(),
      touchdown: distribution(),
      elapsed: 0,
      frames: 0,
      misses: 0,
      fps: 0,
      stable: 0,
      cooldown: 0,
      debt: 0,
      stallsInRow: 0,
      slowFrames: 0,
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
  // The time outside the measured update and draw includes presentation,
  // the display refresh interval and other tasks. It is not a GPU timer.
  function work(m, updateMs, drawMs, startMs) {
    if (Number.isFinite(startMs)) {
      if (m.lastEnd != null && startMs >= m.lastEnd) sample(m.between, (startMs - m.lastEnd) / 1000);
      m.lastEnd = startMs + updateMs + drawMs;
    }
    sample(m.update, updateMs / 1000);
    sample(m.draw, drawMs / 1000);
  }
  // Diagnostics only. Keep one timer per live context, poll on a later
  // frame, and never wait for a result. An unavailable extension leaves
  // the GPU row absent. CPU and presentation stats remain independent.
  function gpuTimer(gl) {
    const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if (!ext) return null;
    const query = gl.createQuery();
    if (!query) return null;
    let pending = null, skip = 0;
    return {
      begin(m) {
        if (skip > 0) { skip--; return false; }
        if (pending) {
          if (!gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)) {
            skip = 3;
            return false;
          }
          const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT);
          if (!disjoint && pending === m) {
            const ns = gl.getQueryParameter(query,gl.QUERY_RESULT);
            if (Number.isFinite(ns) && ns > 0) sample(m.gpu,ns/1e9);
          }
        } else gl.getParameter(ext.GPU_DISJOINT_EXT);
        pending = m;
        gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
        return true;
      },
      end() {
        gl.endQuery(ext.TIME_ELAPSED_EXT);
        skip = 11;
      },
      dispose() {
        gl.deleteQuery(query);
        pending = null;
      }
    };
  }
  // Three consecutive stalls during staging are enough to identify
  // software rendering. Ignore isolated shader compilation hitches.
  function stalled(m, seconds) {
    m.stallsInRow = seconds >= .16 ? m.stallsInRow + 1 : 0;
    return m.stallsInRow >= 3;
  }
  function frame(m, seconds, quality, locked = false, previous) {
    if (seconds <= 0) return quality;
    sample(m, seconds);
    m.slowFrames = seconds > .095 ? Math.min(6,m.slowFrames+1) : Math.max(0,m.slowFrames-1);
    // Attribute the interval to the pose which actually went to the
    // display. The next simulation step can land or start a new move.
    if (previous?.air && previous.sky) sample(m.flight, seconds);
    if (previous?.special > 0 && previous.special < 1) sample(m.signature, seconds);
    if (previous && !previous.air && !previous.rail && !previous.down && Math.abs(previous.carveLean) > .37)
      sample(m.carving, seconds);
    if (previous?.supers && previous.celebration > 0 && previous.time - previous.lastSuperAt <= .72)
      sample(m.touchdown, seconds);
    m.elapsed += seconds;
    m.frames++;
    if (seconds > 1 / 54) m.misses++;
    if (m.elapsed >= 1) {
      m.fps = Math.round(m.frames / m.elapsed);
      m.stable = m.fps >= 59 && m.misses <= 1 ? m.stable + 1 : 0;
      m.frames = m.elapsed = m.misses = 0;
    }
    if (locked) return 1;
    if (stalled(m, seconds)) {
      m.debt = 15;
      m.cooldown = 0;
      return 0;
    }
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
  function practicePath(lines, course, records, current) {
    const cleared = line => {
      const mark = records[course + '-' + line.id];
      return Number.isFinite(mark) && mark >= 0;
    };
    const remaining = lines.filter(line => !cleared(line));
    const index = lines.findIndex(line => line.id === current);
    return {
      lines, cleared, count: lines.length - remaining.length,
      next: lines.slice(index + 1).find(line => !cleared(line)) || remaining[0]
    };
  }
  function idleRound(s) {
    return !s.online && !s.activeRide && !!(s.chapter || s.round != null);
  }
  // Arrow keys, WASD and both Shift keys can address the same action.
  // Release only once its last physical key is up, even after a rebind.
  function keyHolds() {
    const physical = new Map();
    function has(action) {
      for (const held of physical.values()) if (held === action) return true;
      return false;
    }
    return {
      has,
      press(code, action) {
        const first = !has(action);
        physical.set(code, action);
        return first;
      },
      release(code) {
        const action = physical.get(code);
        physical.delete(code);
        return action && !has(action) ? action : null;
      },
      clear() { physical.clear(); }
    };
  }
  // Measure only on press. Capturing the pointer lets one thumb change edges
  // without lifting. The middle gap is flat and each button centre is full edge.
  function steeringPad(clock) {
    const fingers = new Map();
    let value = null;
    function sample(time, cancel) {
      let next = null;
      for (const finger of fingers.values()) next = finger.axis;
      if (value === next) return;
      value = next;
      clock.steer(value, time, cancel);
    }
    function move(id, x, time) {
      const finger = fingers.get(id);
      if (!finger) return;
      const d = x - finger.center;
      const edge = Math.min(1, Math.max(0, (Math.abs(d) - finger.dead) / finger.range));
      finger.axis = edge ? Math.sign(d) * edge : 0;
      sample(time);
    }
    function start(id, x, time, left, right) {
      const dead = Math.max(3, (right.left - left.right) / 2);
      fingers.set(id, { center: (left.right + right.left) / 2, dead,
        range: Math.max(1, Math.min(left.width, right.width) * .44) });
      move(id, x, time);
    }
    function stop(id, time, cancel = false) {
      if (fingers.delete(id)) sample(time, cancel);
    }
    function clear() {
      fingers.clear();
      value = null;
    }
    return { start, move, stop, clear, get axis() { return value; } };
  }
  // DOM events use the same time origin as animation frames. Replay transitions
  // at each physics boundary. Even a down/up pair within one tick reaches it once.
  function inputClock() {
    const queue = [],
      held = new Set(),
      pressed = new Set();
    // Gamepad button edges survive a 144 Hz frame containing zero
    // physics steps. Apply the sample at the last tick of its frame so
    // a newly polled stick cannot steer an entire stalled frame retroactively.
    const heldPad = { x: 0, y: 0, grab: false, jump: false, boost: false, special: false, butter: false, arch: false };
    const buttons = ['jump', 'boost', 'grab', 'special', 'butter', 'arch'];
    let cursor = 0, left = 0, right = 0, sequence = 0, padTime = 0;
    function poll(pad, time) {
      const at = Math.max(time, padTime);
      padTime = at;
      if (pad.x !== heldPad.x || pad.y !== heldPad.y)
        enqueue({ stick: true, x: pad.x, y: pad.y, time: at });
      heldPad.x = pad.x;
      heldPad.y = pad.y;
      for (const name of buttons) if (heldPad[name] !== pad[name]) {
        feed(name, pad[name], at);
        heldPad[name] = pad[name];
      }
    }
    let x = 0, y = 0, intent = 0, touch = null, tap = null;
    function steer(value, time, cancel = false) {
      enqueue({ steering: true, value, time, cancel });
    }
    function read(step, air) {
      const l = down('ArrowLeft'), r = down('ArrowRight');
      // Small analog corrections on snow should not become spins at
      // takeoff. Once engaged, keep a deliberate spin through stick noise.
      const axis = touch ?? tap ?? x;
      intent = air && Math.abs(axis) >= (intent * axis > 0 ? 0.27 : 0.35) ? Math.sign(axis) : 0;
      step.x = l || r ? (l && (!r || left > right) ? -1 : 1) : air && !intent ? 0 : axis;
      step.y = Number(down('ArrowUp')) - Number(down('ArrowDown')) || y;
      step.arch = down('KeyV') || down('arch');
      step.butter = down('KeyC') || down('butter');
      step.grab = down('KeyX') || down('grab');
      step.jump = down('Space') || down('jump');
      step.special = down('Signature') || down('special');
      step.boost = !step.special && (down('ShiftLeft') || down('boost'));
      return step;
    }
    function enqueue(event) {
      let i = queue.length;
      while (i > cursor && queue[i - 1].time > event.time) {
        queue[i] = queue[i - 1];
        i--;
      }
      queue[i] = event;
    }
    function feed(key, down, time) {
      enqueue({ key, down, time });
    }
    function advance(time) {
      pressed.clear();
      tap = null;
      while (cursor < queue.length && queue[cursor].time <= time + 0.001) {
        const event = queue[cursor++];
        if (event.steering) {
          // Preserve very short taps, never a cancelled touch or a stale turn.
          if (touch === null || event.cancel || event.value === 0) tap = event.value;
          touch = event.value;
        } else if (event.stick) {
          x = event.x;
          y = event.y;
        } else if (event.down) {
          if (event.key === 'ArrowLeft') left = ++sequence;
          if (event.key === 'ArrowRight') right = ++sequence;
          if (!held.has(event.key)) pressed.add(event.key);
          held.add(event.key);
        } else held.delete(event.key);
      }
      if (cursor === queue.length) cursor = queue.length = 0;
    }
    function clear() {
      held.clear();
      tap = touch = null;
      x = y = intent = heldPad.x = heldPad.y = padTime = left = right = sequence = 0;
      for (const name of buttons) heldPad[name] = false;
      pressed.clear();
      cursor = queue.length = 0;
    }
    const down = key => held.has(key) || pressed.has(key);
    return { feed, steer, advance, clear, down, poll, read };
  }
  // Keep the approaching hazard independent from the current trick. Defer
  // optional guidance rather than writing over a fork or a jump warning.
  function navigation({ warning, nextFork, focus, prize, secret, goal, guidance, taunt }) {
    if (warning) return warning;
    if (nextFork || focus) return '';
    return prize || secret || goal || guidance || taunt || '';
  }
  // A tail press holds the chain clock. The HUD switches to that shorter
  // clock until release. Edge bonuses may extend a link beyond a full bar.
  function comboLife(s, ride) {
    return ride.clamp(s.butter ? s.butterLeft / ride.pressDuration : s.link / ride.linkDuration, 0, 1);
  }
  function pointsPopup(note) {
    return /^\+[\d,]+(?:$|\s+[·/])/.test(note);
  }
  function landingDetail(note = '', focus) {
    if (!note.startsWith('+')) return note;
    const [points, detail] = note.split(/\s+\/\s+/);
    if (focus || !detail || detail.startsWith('×')) return points;
    return points + '  ·  ' + detail;
  }
  // Rendering the scout camera must never run a physics tick, touch the
  // race clock, warm up combos, or insert a sample in the player's ghost.
  const gateSeconds = 4.8, introSeconds = gateSeconds + 4;
  function grid(s) {
    const field = s.rivals.map(a => ({ ...a, v: 0 }));
    return {
      ...s, field, empty: [], ghost: null, v: 0, flyover: 0,
      startLanes: [s.x, ...field.map(a => a.x)], gateTime: introSeconds
    };
  }
  function stage(frame, count, axis, dt, course) {
    frame.gateTime = count;
    if (count > gateSeconds) {
      const time = Math.max(0, introSeconds - count);
      const second = time >= 2;
      const t = frame.reduced ? .48 : (time % 2) / 2;
      frame.flyover = second ? 2 : 1;
      frame.rivals = frame.empty;
      frame.z = second ? course.park.drops[0].start - 24 + 32*t : 12 + 43*t;
      frame.x = (second ? 1 : -1) * (3.8 - 4.5*t);
      frame.lookHeight = second ? 9 + 4*t : 6 + 3*t;
      return frame;
    }
    const home = frame.startLanes[0];
    if (frame.flyover) frame.x = home;
    frame.flyover = frame.z = 0;
    frame.rivals = frame.field;
    frame.x = home + Math.max(-.45, Math.min(.45, frame.x - home + axis * dt * 1.75));
    const t = gateSeconds - count;
    const sway = frame.reduced ? 0 : Math.sin(t * 4.2);
    frame.lean += (.57 * axis + .055 * sway - frame.lean) * (1 - Math.exp(-14 * dt));
    frame.coilX = frame.lean * .8;
    frame.windup = .18 + .16 * Math.abs(frame.lean) + .28 * Math.max(0, 1-count);
    frame.squat = .18 + .06*sway + .2 * Math.abs(axis);
    for (let i = 0; i < frame.field.length; i++) {
      const rival = frame.field[i];
      rival.lean = frame.reduced ? 0 : .21 * Math.sin(t * 3 + i*5);
      rival.squat = frame.squat * .6 + Math.abs(rival.lean);
    }
    return frame;
  }
  function progress(s, ride) {
    const line = s.practice;
    const fraction = s.tour ? (s.tour.stage + s.z / ride.length) / ride.tourLength :
      line ? (s.z - line.start) / Math.max(1, line.end - line.start) : s.z / ride.length;
    return Math.max(0, Math.min(1, fraction));
  }
  function signal(s, count) {
    if (s.practice || s.online && s.finish || s.tour && s.tour.stage > 0) return '';
    if (s.finish) return s.tour ? '' : 'Finish';
    if (!s.gate) return '';
    if (s.startLanes && count > 0) return count > 3 ? '' : String(Math.ceil(count));
    if (count > 0) return count > 1 ? 'Ready' : 'Set';
    return s.time < .72 ? 'Go' : '';
  }
  return {
    progress, signal, grid, stage, gateSeconds, introSeconds,
    capture,
    present,
    goals,
    medal,
    targets,
    schedule,
    tickCost,
    load,
    meter,
    gpuTimer,
    work,
    frame,
    stalled,
    timing,
    inputClock, steeringPad, practicePath, idleRound,
    keyHolds,
    navigation,
    comboLife, pointsPopup, landingDetail
  };
})();
if (typeof module !== 'undefined') module.exports = Run;
