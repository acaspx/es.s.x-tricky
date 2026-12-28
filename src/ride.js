/* Driftline | Simulation in metres and seconds. The renderer and input layer are separate. */
'use strict';
const Ride = (() => {
  const length = 1680,
    dt = 1 / 120,
    edge = 10.25,
    gravity = 16,
    spinTime = 0.64,
    flipTime = 0.84;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const bend = (z) => 25 * Math.sin(z / 94) + 16 * Math.sin(z / 51 + 0.4) + 7 * Math.cos(z / 36 + 2);
  const heading = (z) => (bend(z + 3) - bend(z - 3)) / 6;
  const rise = (z) => 1.8 * Math.sin(z / 53) + 0.88 * Math.sin(z / 27);
  const features = [];

  function add(type, z, x, w, d = 0) {
    const end = z + (d || { jump: 12, pad: 8, rail: 39 }[type]);
    features.push({ type, z, x, w, end, id: features.length });
  }

  // The first and last jumps cover the center. In between, blue and yellow lines compete.
  add('jump', 60, 0, 5.7);
  add('pad', 64, -7.9, 1.95);
  add('pad', 64, 7.9, 1.95);
  add('rail', 149, -4.7, 1.8);
  add('pad', 163, 4.5, 2.65);
  add('jump', 226, 5.3, 4);
  add('pad', 230, -3.9, 3);
  add('jump', 318, -4, 4.4);
  add('rail', 318, 5.6, 1.9, 50);
  add('pad', 419, 0, 2.7);
  add('jump', 418, 7, 3);
  add('rail', 478, -5, 2, 50);
  add('jump', 491, 3.4, 4.25);
  add('jump', 602, -3.6, 4.6);
  add('pad', 606, 5.4, 3.1);
  add('pad', 688, -6.5, 2.65);
  add('rail', 686, 2, 2.2, 54);
  add('jump', 785, 0, 5.4);
  add('pad', 790, 7.9, 2.1);
  add('pad', 897, 3, 3);
  add('rail', 882, -5.2, 2.35, 84);
  const skyline = features[features.length - 1];
  const railX = (f, z) =>
    f.x - (f === skyline ? 4.6 * Math.sin(Math.PI * clamp((z - f.z) / (f.end - f.z), 0, 1)) ** 2 : 0);
  add('jump', 972, 5.2, 4.05);
  add('pad', 977, -4.6, 3);
  add('jump', 1061, -5, 4.4);
  add('rail', 1067, 5.6, 1.85, 47);
  add('pad', 1167, 0, 2.8);
  add('jump', 1160, 6.7, 3.2);
  add('jump', 1245, -3.4, 4);
  add('pad', 1247, 5.3, 3.5);
  add('rail', 1349, 4.7, 2.2, 56);
  add('pad', 1350, -5.9, 2.8);
  add('jump', 1435, 5.1, 4.5);
  add('pad', 1440, -5, 3);
  add('jump', 1540, -0.6, 5.6);
  add('pad', 1544, 7.6, 2.35);

  function railHeight(f, z) {
    const t = clamp((z - f.z) / (f.end - f.z), 0, 1);
    return 0.65 + (f === skyline ? 8 : f.end - f.z >= 50 ? 3.6 : 0) * Math.sin(Math.PI * t) ** 2;
  }
  const ramps = features.filter((f) => f.type === 'jump');

  // Rings are visible only in Trick Run. The value is at risk until the next landing.
  const rings = ramps.map((f, i) => ({ id: i, x: f.x + (i % 2 ? -1 : 1) * f.w * 0.47, z: f.end + 26, y: 7.3 }));
  const empty = () => ({ x: 0, y: 0, jump: false, boost: false, grab: false });
  const aiData = [
    ['AZUL', -5.5, 32, 0],
    ['KAI', 4.6, 29.5, 1.7],
    ['BEA', -2.2, 26.1, 3.8]
  ];

  function racer([name, lane, pace, seed]) {
    return {
      name,
      lane,
      pace,
      seed,
      z: 0,
      x: lane,
      v: 8,
      h: 0,
      lean: 0,
      spin: 0,
      flip: 0,
      hand: 0,
      done: 0,
      challenge: 0
    };
  }

  const signatures = { nova: 'COMET KICK', jett: 'ORBIT BREAK' };
  function start(mode = 'race', rider = 'jett') {
    return {
      mode,
      rider,
      assist: false,
      reduced: false,
      boostLatch: false,
      prevBoost: false,
      autoGrab: false,
      queueTrick: 0,
      trickSet: new Set(),
      rush: 0,
      z: 0,
      x: 0,
      h: 0,
      vy: 0,
      v: 8,
      vx: 0,
      lean: 0,
      time: 0,
      score: 0,
      chain: 0,
      link: 0,
      lastTrick: '',
      maxCombo: 0,
      charge: 38,
      windup: 0,
      load: 0,
      lockJump: false,
      special: 0,
      shortcuts: 0,
      specials: 0,
      rushes: 0,
      draft: 0,
      passes: 0,
      signature: false,
      stars: 0,
      ring: false,
      taunt: '',
      talk: 0,
      cooldown: 0,
      burst: 0,
      boost: false,
      used: new Set(),
      rail: null,
      railTime: 0,
      air: 0,
      airLength: 0,
      spin: 0,
      flip: 0,
      roll: 0,
      pitch: 0,
      spins: 0,
      flips: 0,
      spinDir: 0,
      flipDir: 0,
      held: 0,
      hand: 0,
      down: 0,
      squat: 0,
      buffer: 0,
      reload: 0,
      prevGrab: false,
      prevJump: false,
      points: 0,
      landed: 0,
      flatCooldown: 0,
      stale: false,
      perfect: false,
      grabType: 'INDY',
      splits: [],
      bails: 0,
      grinds: 0,
      notice: '',
      note: '',
      flash: 0,
      lastEvent: '',
      events: [],
      finish: false,
      place: 1,
      rivals: mode === 'race' ? aiData.map(racer) : []
    };
  }

  function announce(s, title, sub, t = 1.14) {
    s.notice = title;
    s.note = sub;
    s.flash = t;
  }

  function sound(s, name) {
    s.events.push(name);
    s.lastEvent = name;
  }

  function impact(s) {
    s.signature = false;
    s.special = 0;
    s.ring = false;
    s.down = 0.82;
    s.v = Math.max(10, s.v * 0.46);
    s.bails++;
    s.chain = s.link = s.rush = 0;
    s.trickSet.clear();
    s.burst = 0;
    s.charge = Math.max(0, s.charge - 17);
    s.squat = 1;
    announce(s, 'WIPEOUT', 'Start your trick sooner', 1.15);
    sound(s, 'bail');
  }

  function bank(s, title, base, key) {
    if (!base) return;
    if (s.stale && key !== 'sky' && key !== 'rail') {
      const small = Math.max(10, Math.round(base * 0.012) * 10);
      s.points = small;
      s.score += small;
      announce(s, title, '+' + small + '  /  Try a ramp or rail for full points');
      sound(s, 'land');
      return;
    }
    if (s.perfect) {
      title = 'PERFECT · ' + title;
      base *= 1.35;
    }
    const repeat = s.lastTrick === key && s.link > 0;
    s.chain = s.link > 0 ? Math.min(4, s.chain + (repeat ? 0 : 1)) : 1;
    s.lastTrick = key;
    s.link = 5.4;
    s.maxCombo = Math.max(s.chain, s.maxCombo);
    const pts = Math.round((base * (s.ring ? 2 : 1) * s.chain * (repeat ? 0.65 : 1)) / 10) * 10;
    if (s.ring) {
      s.stars++;
      title = '2× ' + title;
    }
    s.score += pts;
    s.points = pts;
    s.charge = clamp(s.charge + Math.min(52, base / 36 + 11) * (repeat ? 0.7 : 1), 0, 100);
    if (!repeat) s.burst = Math.max(s.burst, 0.5);
    // A landing on the fall line gives a short, audible edge to a clean run.
    if (!repeat && base >= 600 && Math.abs(s.lean) < 0.3 && !s.rail) {
      s.v = Math.max(s.v, Math.min(40, s.v + 2.8));
      sound(s, 'snap');
    }
    announce(
      s,
      title,
      '+' +
        pts.toLocaleString('en-US') +
        '  /  ' +
        (repeat ? 'Repeat' : '×' + s.chain + ' chain') +
        '  /  Boost earned'
    );
    sound(s, 'bank');
    // Keep a set of different moves in this chain. Repeats cannot farm rush.
    if (!s.rush) {
      s.trickSet.add(key);
      if (s.trickSet.size === 3) {
        s.trickSet.clear();
        s.rush = 4;
        s.rushes++;
        s.note = '+' + pts.toLocaleString('en-US') + '  /  Rush · free boost for 4 s';
        sound(s, 'rush');
      }
    }
  }

  function offRail(s) {
    if (!s.rail) return;
    const high = s.rail.end - s.rail.z >= 50;
    const sky = s.rail === skyline && s.z >= skyline.end - 1;
    if (sky) s.shortcuts++;
    s.rail = null;
    s.grinds++;
    bank(
      s,
      sky ? 'SKYLINE EXPRESS' : high ? 'SKY GRIND' : 'BOARDSLIDE',
      Math.floor(s.railTime * (high ? 680 : 500)),
      high ? 'sky' : 'rail'
    );
    if (sky) {
      s.burst = 2.4;
      sound(s, 'signature');
    }
    s.railTime = 0;
  }

  function launch(s, force, source = 'flat', perfect = false) {
    s.stale = source === 'flat' && s.flatCooldown > 0;
    // A deliberate gap or a terrain takeoff restores full payout.
    s.flatCooldown = source === 'flat' ? 4.8 : 0;
    s.perfect = perfect;
    s.grabType = 'INDY';
    s.windup = 0;
    s.load = 0;
    s.lockJump = s.prevJump;
    s.launchHeight = s.h;
    s.launchSpeed = force;
    s.vy = force;
    s.air = 0.0001;
    s.autoGrab = false;
    s.buffer = 0;
    s.airLength = (force + Math.sqrt(force * force + 2 * gravity * s.h)) / gravity;
    s.spins = s.flips = s.spin = s.flip = s.roll = s.pitch = s.held = s.hand = 0;
    s.signature = false;
    s.special = 0;
    s.ring = false;
    s.squat = 0;
    s.flash = 0;
    s.reload = 0.22;
    s.spinDir = s.flipDir = 0;
    sound(s, 'pop');
  }

  function names(s) {
    if (s.signature) return signatures[s.rider];
    return [
      s.flips ? (s.flipDir > 0 ? 'FRONT' : 'BACK') + 'FLIP' + (s.flips > 1 ? ' ×' + s.flips : '') : '',
      s.spins ? (s.spinDir === 1 ? 'FS ' : 'BS ') + 360 * s.spins + '°' : '',
      s.held > 0.12 ? s.grabType : ''
    ]
      .filter(Boolean)
      .join(' + ');
  }

  function land(s) {
    const bail = (s.roll > 0 && s.roll < 0.83) || (s.pitch > 0 && s.pitch < 0.87);
    s.vy = s.h = s.air = 0;
    s.squat = 1;
    s.reload = 0.16;
    if (bail) impact(s);
    else {
      if (s.roll >= 0.83) s.spins++;
      if (s.pitch >= 0.87) s.flips++;
      const title = names(s);
      if (title) {
        const pts =
          s.spins * 420 +
          s.flips * 680 +
          (s.held > 0.12 ? 140 + Math.floor(s.held * 210) : 0) +
          (s.flips && s.spins ? 430 : 0);
        const key = [s.spins * s.spinDir, s.flips * s.flipDir, s.held > 0.12 ? s.grabType : 0].join(',');
        s.landed++;
        bank(s, title, s.signature ? pts + 2200 : pts, s.signature ? 'special' : key);
        if (s.signature) {
          s.specials++;
          s.burst = 2.6;
          s.charge = 42;
          sound(s, 'signature');
        }
      } else sound(s, 'land');
    }
    s.stale = s.perfect = false;
    s.signature = false;
    s.special = 0;
    s.ring = false;
    s.roll = s.pitch = s.spin = s.flip = s.hand = s.held = 0;
  }

  function aerial(s, k, t) {
    s.air += t;
    // Stretch the apex of big jumps, then accelerate the descent. The mapping
    // is monotone and preserves takeoff speed, total airtime and touchdown.
    const u = clamp(s.air / s.airLength, 0, 1);
    const weight = clamp((s.airLength - 1.26) / 0.55, 0, 1);
    const tau = s.airLength * (u + weight * 3.8 * u * u * (1 - u) * (1 - u) * (0.46 - u));
    const lastHeight = s.h;
    s.h = Math.max(0, s.launchHeight + s.launchSpeed * tau - 0.5 * gravity * tau * tau);
    s.vy = (s.h - lastHeight) / t;
    const left = s.airLength - s.air;
    if (s.mode === 'style' && !s.ring) {
      for (const r of rings) {
        if (Math.abs(r.z - s.z) < 0.85 && Math.hypot(s.x - r.x, s.h + 0.76 - r.y) < 2.35) {
          s.ring = true;
          sound(s, 'ring');
          break;
        }
      }
    }

    // A trick tap at the lip carries into the air. Choose a rotation that can finish.
    const trickTap = s.assist && s.queueTrick > 0;
    if (trickTap) {
      s.queueTrick = 0;
      s.autoGrab = true;
    }
    const grab = k.grab || (s.assist && s.autoGrab && left > 0.1);
    const spin = k.x || (trickTap && !k.y && s.landed % 2 === 0 ? (s.landed % 4 === 0 ? 1 : -1) : 0);
    const flip = k.y || (trickTap && !k.x && s.landed % 2 === 1 ? (s.landed % 4 === 1 ? -1 : 1) : 0);

    // A full meter is an explicit choice between speed and one board-off move.
    if (!s.stale && !s.signature && s.charge >= 100 && ((k.grab && !s.prevGrab) || trickTap) && left > 1.04) {
      s.charge = 0;
      s.signature = true;
      s.special = 0.001;
      sound(s, 'orbit');
    }
    if (s.signature) s.special = Math.min(1, s.special + t / 1.01);

    // Each input commits a single rotation. Holding repeats, with a late auto-repeat guard.
    if (!s.signature && !s.roll && spin && (s.assist ? left >= spinTime : !s.spins || left > spinTime * 0.87)) {
      s.spinDir = Math.sign(spin);
      s.roll = 0.0001;
    }
    if (!s.signature && !s.pitch && flip && (s.assist ? left >= flipTime : !s.flips || left > flipTime * 0.9)) {
      s.flipDir = Math.sign(flip);
      s.pitch = 0.0001;
    }
    if (s.roll) {
      s.roll += t / spinTime;
      if (s.roll >= 1) {
        s.roll = 0;
        s.spins++;
      }
    }
    if (s.pitch) {
      s.pitch += t / flipTime;
      if (s.pitch >= 1) {
        s.pitch = 0;
        s.flips++;
      }
    }
    s.spin = s.roll * Math.PI * 2 * s.spinDir;
    s.flip = s.pitch * Math.PI * 2 * s.flipDir;
    if (grab && !s.signature) {
      if (!s.held) s.grabType = flip ? 'NOSE' : spin < 0 ? 'TAIL' : 'INDY';
      s.held += t;
    }
    s.hand += ((grab && !s.signature ? 1 : 0) - s.hand) * Math.min(1, 18 * t);
    if (left <= 0) land(s);
  }

  function runAI(s, t) {
    let inWake = false;
    for (const a of s.rivals) {
      if (a.done) continue;
      const phase = a.seed + s.time * 0.47;
      const gap = s.z - a.z;
      if (gap < 0 && gap > -8 && Math.abs(a.x - s.x) < 1.8 && !s.air && !s.down && !s.rail) {
        if (!a.drafted) inWake = true;
        if (!a.drafted && s.time > 1) {
          a.wake = (a.wake || 0) + t;
          if (a.wake > 0.43) {
            a.drafted = true;
            a.draftUntil = s.time + 2.2;
            s.draft = 2.2;
            s.burst = Math.max(s.burst, 1.65);
            s.charge = Math.min(100, s.charge + 12);
            s.talk = 1.6;
            s.taunt =
              a.name +
              '  /  ' +
              { AZUL: 'Hey, get your own line!', KAI: 'Think you can pass me?', BEA: 'I see you back there!' }[
                a.name
              ];
            sound(s, 'pad');
          }
        }
      } else a.wake = 0;
      if (a.drafted && s.time < a.draftUntil && gap > 0 && !a.passed) {
        a.passed = true;
        s.passes++;
        a.challenge = 3;
        s.talk = 1.6;
        s.cooldown = 5;
        s.taunt =
          a.name +
          '  /  ' +
          { AZUL: 'Alright. Rematch at the next turn.', KAI: 'Clean pass. Respect.', BEA: 'You took my wind!' }[
            a.name
          ];
      }
      if (s.time > 2 && Math.abs(gap) < 0.48 && Math.abs(a.x - s.x) < 3 && !s.cooldown) {
        s.talk = 1.7;
        s.cooldown = 8;
        const passing = s.v > a.v;
        const banter = {
          AZUL: ['Catch my line!', 'Nice pass. My turn.'],
          BEA: ['Mind the spray!', 'Wait for the next jump!'],
          KAI: ['Still warming up?', 'I saw that!']
        };
        s.taunt = a.name + '  /  ' + banter[a.name][passing ? 1 : 0];
        if (passing) a.challenge = 2.6;
      }
      a.challenge = Math.max(0, a.challenge - t);
      const target = clamp(a.lane * 0.65 + 4.25 * Math.sin(phase * 1.8) + 1.4 * Math.cos(phase * 2.9), -8, 8);
      a.lean = clamp((target - a.x) / 3, -1, 1);
      a.x += clamp(target - a.x, -4, 4) * 2.6 * t;
      a.v +=
        (a.pace +
          (a.challenge ? 3.2 : 0) +
          clamp(gap * 0.046, -2, 3) +
          Math.sin(phase) * 2.5 +
          Math.sin(phase * 2.6) * 1.8 -
          a.v) *
        1.15 *
        t;
      a.z += a.v * t;
      a.h = 0;
      a.spin = 0;
      for (const f of ramps)
        if (a.z > f.z && a.z < f.end + 42 && Math.abs(a.x - f.x) < f.w + 1) {
          const p = clamp((a.z - f.end) / 42, 0, 1);
          a.h = a.z < f.end ? (1.55 * (a.z - f.z)) / 12 : 1.55 * (1 - p) + 14 * p * (1 - p);
          a.spin = p * Math.PI * 2;
          break;
        }
      if (a.z >= length) a.done = s.time;
    }
    s.inWake = inWake;
    s.place = 1 + s.rivals.filter((r) => r.done || r.z > s.z).length;
  }

  function tick(s, k, t = dt) {
    if (s.finish) return;
    s.time += t;
    for (const key of [
      'flatCooldown',
      'draft',
      'rush',
      'queueTrick',
      'talk',
      'cooldown',
      'down',
      'link',
      'flash',
      'burst',
      'squat',
      'buffer',
      'reload'
    ])
      s[key] = Math.max(0, s[key] - t * (key === 'squat' ? 3.8 : 1));
    if (!s.link) {
      s.chain = 0;
      s.trickSet.clear();
    }
    if (s.assist) {
      if (k.boost && !s.prevBoost) s.boostLatch = !s.boostLatch && s.charge > 0;
      const trick = k.grab && !s.prevGrab;
      if (trick) s.queueTrick = 0.65;
      if ((!s.air || s.airLength - s.air < 0.14) && ((k.jump && !s.prevJump) || (trick && !s.air))) {
        s.buffer = 0.42;
        s.load = 1;
      }
    } else if (!k.jump) {
      if (s.prevJump && !s.lockJump) {
        s.buffer = 0.17;
        s.load = s.windup;
      }
      s.lockJump = false;
      s.windup = 0;
    } else if (!s.lockJump && !s.air && !s.down) {
      s.windup = Math.min(1, s.windup + t * 1.75);
    }
    if (!s.buffer) s.load = 0;
    s.prevBoost = k.boost;
    s.prevJump = k.jump;
    const input = s.down ? 0 : k.x;
    const steer = s.air || s.rail ? 0 : input;
    s.lean += (steer - s.lean) * Math.min(1, 10 * t);
    s.boost = !s.down && (s.rush > 0 || ((s.assist ? s.boostLatch : k.boost) && s.charge > 0));
    if (s.boost && !s.rush) s.charge = Math.max(0, s.charge - 24 * t);
    if (!s.charge || s.down) s.boostLatch = false;
    let target = s.down ? 10 : s.boost ? 39.5 : s.burst ? 37 : 26 - 1.4 * Math.abs(steer);
    if (!s.air && !s.rail && k.y < 0 && !s.down) target = 14;
    if (s.rail) target = Math.max(s.rail === skyline ? 48 : 31, target);
    s.v += (target - s.v) * t * (target > s.v ? 1.7 : 1.08);
    s.z += s.v * t;
    if (s.rail) {
      s.x = railX(s.rail, s.z);
      s.vx = 0;
      s.railTime += t;
      s.h = railHeight(s.rail, s.z);
      if (s.z >= s.rail.end || s.buffer) {
        offRail(s);
        launch(s, s.buffer ? 10 + s.load * 2 : 5.7, 'rail');
      }
    } else {
      s.vx += (steer * 15.2 - s.vx) * Math.min(1, (s.air ? 5.2 : 10.4) * t);

      // A small outward pull in corners keeps straight-line runs steerable.
      const force = (heading(s.z + 6) - heading(s.z - 6)) * 17;
      s.x += (s.vx - force) * t;
      if (Math.abs(s.x) > edge) {
        s.x = Math.sign(s.x) * edge;
        s.vx *= -0.2;
        s.v = Math.max(9, s.v - 23 * t);
        s.x *= 0.998;
      }
    }
    if (s.air) aerial(s, k, t);
    else if (!s.rail && !s.down) {
      s.h = 0;
      let onRamp = false;
      for (const f of features) {
        if (f.z > s.z || f.end + 1 < s.z || s.used.has(f.id) || Math.abs(s.x - f.x) > f.w) continue;
        if (f.type === 'jump') {
          onRamp = true;
          s.h = 1.6 * clamp((s.z - f.z) / 12, 0, 1);
          if (s.z >= f.end || (s.buffer && s.z > f.z + 6)) {
            s.used.add(f.id);
            const perfect = !s.assist && s.buffer > 0 && s.load > 0.58 && s.z >= f.end - 2.7;
            launch(
              s,
              14.5 + Math.max(s.windup, s.load) * 3 + (s.buffer ? 1 : 0) + Math.max(0, s.v - 26) * 0.07,
              'ramp',
              perfect
            );
            if (perfect) sound(s, 'ready');
          }
        } else if (f.type === 'pad') {
          s.used.add(f.id);
          s.burst = 1.48;
          s.charge = Math.min(100, s.charge + 15);
          sound(s, 'pad');
          announce(s, 'SLIPSTREAM', '+15 boost', 0.83);
        } else if (s.z < f.z + 9) {
          s.used.add(f.id);
          if (f === skyline && s.v * 3.6 < 98) {
            announce(s, 'Skyline missed', 'Boost onto the gold rail at 98 km/h');
            break;
          }
          s.rail = f;
          s.railTime = 0;
          s.h = railHeight(f, s.z);
          s.x = f.x;
          sound(s, 'rail');
          s.flash = 0;
        }
        break;
      }
      if (s.buffer && !s.reload && !s.air && !s.rail && !onRamp) launch(s, 8.5 + 3.4 * s.load);
    }
    s.prevGrab = k.grab;
    runAI(s, t);
    if (s.z >= (s.splits.length + 1) * 420 && s.splits.length < 3) s.splits.push(s.time);
    if (s.z >= length) {
      s.z = length;
      s.finish = true;
      sound(s, 'finish');
    }
  }

  function clock(sec) {
    const h = Math.floor(sec * 100 + 0.00001),
      two = (n) => String(n).padStart(2, '0');
    return two(Math.floor(h / 6000)) + ':' + two(Math.floor(h / 100) % 60) + '.' + two(h % 100);
  }
  return {
    skyline,
    railX,
    signatures,
    railHeight,
    rings,
    length,
    dt,
    edge,
    features,
    bend,
    heading,
    rise,
    clamp,
    empty,
    start,
    tick,
    names,
    clock
  };
})();
if (typeof module !== 'undefined') module.exports = Ride;
