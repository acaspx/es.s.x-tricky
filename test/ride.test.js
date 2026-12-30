'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const Ride = require('../src/ride.js');

function advance(s, seconds, keys = {}) {
  const controls = { ...Ride.empty(), ...keys };
  for (let i = 0; i < Math.round(seconds / Ride.dt); i++) Ride.tick(s, controls);
}

function play(mode, choose, rider) {
  const s = Ride.start(mode, rider);
  while (!s.finish && s.time < Ride.length / 16) {
    Ride.tick(s, { ...Ride.empty(), ...choose(s) });
    assert.ok(Math.abs(s.x) <= Ride.edge);
    assert.ok(s.h >= 0 && s.v > 0 && s.charge >= 0 && s.charge <= 100);
  }
  assert.equal(s.z, Ride.length);
  assert.ok(s.finish);
  return s;
}

function skilled(s) {
  const recenter = Math.abs(s.x) > 3 ? -Math.sign(s.x) : 0;
  return { x: s.air ? 1 : recenter, grab: true, boost: true };
}

test('a charge increases airtime and releasing jump leaves the snow', () => {
  const tap = Ride.start();
  const held = Ride.start();
  advance(tap, 0.04, { jump: true });
  advance(held, 0.7, { jump: true });
  assert.equal(held.air, 0);
  advance(tap, 0.05);
  advance(held, 0.05);
  assert.ok(tap.h > 0);
  assert.ok(held.airLength > tap.airLength + 0.3);
});

test('a clean grab and spin score only on landing and replenish boost', () => {
  const s = Ride.start("race", "nova");
  advance(s, 0.05, { jump: true });
  advance(s, 0.8, { grab: true, x: 1 });
  assert.equal(s.score, 0);
  advance(s, 0.4);
  assert.ok(s.score >= 560);
  assert.ok(s.charge > 38);
  assert.equal(s.landed, 1);
  assert.ok(s.notice.includes('360'));
});

test('a rotation started too late wipes out and loses the chain', () => {
  const s = Ride.start();
  s.link = 4;
  s.chain = 2;
  advance(s, 0.02, { jump: true });
  advance(s, 0.82);
  advance(s, 0.35, { y: 1 });
  assert.ok(s.down > 0);
  assert.equal(s.bails, 1);
  assert.equal(s.chain, 0);
  assert.equal(s.score, 0);
  assert.ok(s.v < 16);
});

test('boost consumes stored energy and then stops', () => {
  const s = Ride.start();
  advance(s, 1.7, { boost: true });
  assert.equal(s.charge, 0);
  assert.equal(s.boost, false);
  assert.ok(s.v > 30);
});

test('a rail catches the board, lifts the rider, and pays out on exit', () => {
  const s = Ride.start('style');
  const rail = Ride.features.find((f) => f.type === 'rail' && f.end - f.z > 50);
  s.z = rail.z - 0.25;
  s.x = rail.x;
  s.v = 30;
  advance(s, 0.8);
  assert.equal(s.rail.id, rail.id);
  assert.ok(s.h > 3);
  advance(s, 0.1, { jump: true });
  advance(s, 0.1);
  assert.equal(s.rail, null);
  assert.ok(s.air && s.score && s.grinds === 1);
});

test('v1 replays keep the original full boost meter and fresh grab rules', () => {
  const s = Ride.start();
  s.legacy = true;
  s.charge = 100;
  advance(s, 0.45, { jump: true, grab: true });
  advance(s, 0.1, { grab: true });
  assert.equal(s.signature, false);
  advance(s, 0.05);
  advance(s, 0.05, { grab: true });
  assert.equal(s.signature, true);
  assert.equal(s.charge, 0);
  advance(s, 1.34);
  assert.ok(s.score >= 2200);
  assert.ok(s.events.includes('signature'));
  assert.equal(s.charge, 42);
});

test('race and solo use the same slope with different scoring opportunities', () => {
  const race = play('race', skilled);
  const solo = play('style', skilled);
  assert.equal(solo.rivals.length, 0);
  assert.equal(race.rivals.length, 5);
  assert.equal(race.stars, 0);
  assert.ok(solo.stars > 0 && solo.score > race.score);
  assert.ok(solo.score >= 20000);
  assert.equal(solo.maxCombo, 4);
  assert.ok(race.passes > 0 && race.time < solo.time);
  const withoutDraft = Ride.start();
  withoutDraft.rivals = [];
  while (!withoutDraft.finish) Ride.tick(withoutDraft, { ...Ride.empty(), ...skilled(withoutDraft) });
  assert.equal(solo.time, withoutDraft.time);
});

test('a mixed line beats passive strategies and the CPU field', () => {
  const coast = play('race', () => ({}));
  const grab = play('race', () => ({ grab: true }));
  // Target the next blue pad instead of recentering after every spin.
  const pads = Ride.features.filter(f => f.type === 'pad').sort((a,b) => a.z-b.z);
  const active = play('race', s => {
    const pad = pads.find(f => f.z >= s.z);
    const target = pad && pad.z - s.z < 80 ? pad.x : 0;
    return { ...skilled(s), x: s.air ? 1 : Ride.clamp((target-s.x-s.vx*.08)/2,-1,1),
      y: s.air && s.airLength - s.air > 1 ? 1 : 0 };
  });
  assert.equal(active.place, 1);
  assert.ok(grab.place > 1 && coast.place > 1);
  assert.ok(active.time < grab.time && grab.time < coast.time);
  assert.ok(!grab.events.includes('signature'));
});

test('finish freezes results and a repeated run gives identical results', () => {
  const s = play('race', skilled);
  const t = play('race', skilled);
  advance(s, 0.8, { jump: true });
  assert.deepEqual(s, t);
  assert.equal(Ride.clock(63.485), '01:03.48');
});

test('only Jump launches and a subsequent air trick banks without a held input', () => {
  const s = Ride.start('style', 'nova');
  s.assist = true;
  advance(s, Ride.dt, { grab: true });
  assert.equal(s.air,0);
  advance(s, Ride.dt, { jump:true });
  assert.ok(s.air);
  advance(s, Ride.dt, { grab:true });
  advance(s, 1.6);
  assert.equal(s.landed, 1);
  assert.ok(s.score >= 800 && s.bails === 0);
  assert.match(s.notice, /360/);
});

test('assisted boost toggles once per press and a late flip is ignored', () => {
  const s = Ride.start('style');
  s.assist = true;
  advance(s, 0.1, { boost: true });
  advance(s, 0.3);
  assert.ok(s.boost);
  advance(s, 0.1, { boost: true, jump: true });
  assert.ok(!s.boost && s.air);
  advance(s, 1);
  advance(s, 0.6, { y: 1 });
  assert.equal(s.bails, 0);
  assert.equal(s.flips, 0);
});

test('all signatures require power and finish with the same reward', () => {
  const totals = [];
  for (const rider of Ride.roster.ids) {
    const s = Ride.start('style', rider);
    s.stylePower = 100;
    s.assist = true;
    advance(s, 0.08, { jump: true, special: true });
    assert.equal(Ride.names(s), Ride.signatures[rider]);
    advance(s, 1.5);
    assert.equal(s.specials, 1);
    assert.equal(s.stylePower, 0);
    assert.equal(s.charge, 90);
    totals.push(s.score);
  }
  assert.equal(new Set(totals).size, 1);
});

test('a precise manual release extends the apex and lands at the predicted time', () => {
  const s = Ride.start('style');
  Object.assign(s, { z: 70, v: 26, windup: 1, prevJump: true });
  advance(s, Ride.dt);
  assert.ok(s.perfect);
  const duration = s.airLength;
  advance(s, duration * 0.36, { grab: true });
  const rise = s.launchHeight + s.launchSpeed * s.air - 8 * s.air ** 2;
  assert.ok(s.h > rise);
  advance(s, duration * 0.63, { grab: true });
  assert.ok(s.air > 0);
  advance(s, 0.04);
  assert.equal(s.air, 0);
  assert.match(s.notice, /PERFECT/);
  assert.ok(s.score > 800);
});

test('a missed Skyline gate keeps riders on snow, the express route rejoins faster', () => {
  function line(speed) {
    const s = Ride.start('style');
    Object.assign(s, { z: 881.9, x: -5.2, v: speed });
    advance(s, 0.06);
    if (speed === 26) assert.equal(s.rail, null);
    else assert.equal(s.rail, Ride.skyline);
    let high = 0,
      outside = 0;
    while (s.z < 992 && s.time < 6) {
      Ride.tick(s, Ride.empty());
      high = Math.max(high, s.h);
      outside = Math.min(outside, s.x);
    }
    assert.ok(s.z >= 992);
    return { s, high, outside };
  }
  const low = line(26),
    high = line(28);
  assert.equal(low.s.shortcuts, 0);
  assert.equal(high.s.shortcuts, 1);
  assert.ok(high.high > 8 && high.outside < -9.6);
  assert.ok(high.s.time + 0.7 < low.s.time);
});

test('drafting needs sustained proximity and each rival awards it once', () => {
  const s = Ride.start();
  const a = s.rivals[0];
  s.rivals = [a];
  s.time = 1.2;
  for (let i = 0; i < 90; i++) {
    s.x = a.x;
    s.z = a.z - 3;
    Ride.tick(s, Ride.empty());
    if (i === 35) assert.equal(s.draft, 0);
  }
  assert.ok(s.draft > 0);
  assert.equal(s.charge, 50);
  s.z = a.z + 1;
  Ride.tick(s, Ride.empty());
  assert.equal(s.passes, 1);
  assert.ok(a.challenge > 2.9);
});

test('three different moves earn Rush, repeating a move cannot refill it', () => {
  const s = Ride.start('style');
  s.trickSet.add('rail');
  s.trickSet.add('sky');
  s.chain = 2;
  s.link = 4;
  s.assist = true;
  advance(s, Ride.dt, { jump: true });
  advance(s, 0.05, { grab: true });
  advance(s, 1.52);
  assert.equal(s.rushes, 1);
  const charge = s.charge;
  advance(s, 0.35);
  assert.ok(s.boost && s.rush > 3);
  assert.equal(s.charge, charge);
  const repeat = play('style', () => ({ grab: true }));
  assert.equal(repeat.rushes, 0);
});

test('earlier finishers stay ahead even if the last simulation step overshoots them', () => {
  const s = Ride.start();
  s.z = Ride.length - 0.01;
  s.time = 77;
  s.v = 39;
  s.rivals[0].z = Ride.length + 0.01;
  s.rivals[0].done = 67;
  Ride.tick(s, Ride.empty());
  assert.ok(s.finish);
  assert.equal(s.place, 2);
});

test('assisted route timing beats button mashing, manual combinations have room to score higher', () => {
  const mash = play('style', (s) => {
    s.assist = true;
    const tap = Math.round(s.time / Ride.dt) % 40 === 0;
    // Mash flat hops and air grabs without requesting a scored rail combo.
    return { jump: tap && !s.air, grab: tap && !!s.air };
  });
  const timed = play('style', (s) => {
    s.assist = true;
    return { grab: !!s.air && s.air < 0.03 };
  });
  const mixed = play('style', (s) => ({ ...skilled(s), y: s.air && s.airLength - s.air > 1 ? 1 : 0 }));
  assert.ok(timed.score > mash.score && timed.time < mash.time);
  assert.ok(mixed.score > timed.score && mixed.time < timed.time);
  assert.deepEqual(
    mixed.splits,
    [...mixed.splits].sort((a, b) => a - b)
  );
  assert.equal(mixed.splits.length, 3);
});

const Ghost = require('../src/ghost.js');

test('best-run ghost follows the same line and does not alter race state', () => {
  const s = Ride.start('race', 'nova');
  const recorded = Ghost.begin(s);
  const samples = [];
  while (!s.finish) {
    Ride.tick(s, { ...Ride.empty(), ...skilled(s) });
    Ghost.record(recorded, s);
    if (samples.length < 50 && s.time > samples.length + 0.236) samples.push([s.time, s.z, s.h, s.x]);
  }
  const saved = JSON.parse(JSON.stringify(recorded));
  assert.ok(Ghost.valid(saved));
  assert.ok(JSON.stringify(saved).length < 90000);
  for (const [time, z, h, x] of samples) {
    const point = Ghost.playback(saved, time);
    assert.equal(point.rider, 'nova');
    assert.ok(Math.abs(point.z - z) < 0.15);
    assert.ok(Math.abs(point.h - h) < 0.6);
    assert.ok(Math.abs(point.x - x) < 0.25);
  }
  const replay = Ride.start('race', 'nova');
  while (!replay.finish) {
    replay.ghost = Ghost.playback(saved, replay.time);
    Ride.tick(replay, { ...Ride.empty(), ...skilled(replay) });
  }
  delete replay.ghost;
  assert.deepEqual(s, replay);
  assert.equal(Ghost.playback(saved, s.time + 1), null);
});

test('corrupt, incompatible or incomplete replay data is rejected', () => {
  for (const data of [
    null,
    {},
    { version: 1, rider: 'nova', frames: [1, 2] },
    { version: 10, rider: 'jett', frames: Array(18).fill(0) },
    { version: 1, rider: 'nova', frames: Array(18).fill('oops') }
  ])
    assert.ok(!Ghost.valid(data));
});

test('mountains change geometry and equipment, then restore Kestrel exactly', () => {
  const baseline = JSON.stringify(Ride.features);
  const paths = new Set();
  try {
    for (const [id] of Ride.courses.entries()) {
      Ride.setCourse(id);
      paths.add(Ride.bend(280));
      assert.ok(Ride.features.includes(Ride.skyline));
      assert.equal(Ride.rings.length, Ride.features.filter((f) => f.type === 'jump').length);
      assert.ok(Ride.rings.every((r) => Math.abs(r.x) < Ride.edge && r.z < Ride.length));
      for (const f of Ride.features) {
        assert.ok(f.end > f.z && f.end < Ride.length);
        assert.ok(
          Ride.features.every((b) => f === b || f.end <= b.z || b.end <= f.z || Math.abs(f.x - b.x) >= f.w + b.w),
          'overlap ' + f.id
        );
      }
      const race = play('race', skilled);
      assert.equal(new Set(race.rivals.map((r) => r.name)).size, 5);
      assert.equal(play('style', skilled).rivals.length, 0);
    }
    assert.equal(paths.size, Ride.courses.length);
  } finally {
    Ride.setCourse(0);
  }
  assert.equal(JSON.stringify(Ride.features), baseline);
});

test('locker unlocks boards at one, three and five badges and preserves rider colors', () => {
  const locker = require('../src/locker.js');
  for (const [i, need] of [0, 1, 3, 5].entries()) {
    for (const id of Ride.roster.ids) {
      assert.equal(locker.kit(id, { board: i }, need).board, i);
      if (i) assert.equal(locker.kit(id, { board: i }, need - 1).board, 0);
    }
  }
  assert.notEqual(locker.kit('nova').color, locker.kit('jett').color);
  assert.equal(locker.kit('nova', { coat: 1 }).color, locker.kit('jett', { coat: 1 }).color);
});

test('SOL targets a boost pad and REX starts a limited counterattack', () => {
  const s = Ride.start();
  s.time = 3;
  const sol = s.rivals.find((r) => r.name === 'SOL'),
    rex = s.rivals.find((r) => r.name === 'REX');
  sol.z = 64;
  sol.x = -7.9;
  s.z = 70;
  rex.z = 65;
  Ride.tick(s, Ride.empty());
  assert.ok(sol.surge > 0 && sol.boost);
  assert.ok(rex.challenge > 0 && rex.recover > rex.challenge);
});

test('assisted Jump pressed 120 ms before the lip waits for the ramp, including at low speed', () => {
  for (const speed of [14, 26, 39]) {
    const s = Ride.start('style');
    Object.assign(s, { assist: true, v: speed, z: 60 - speed * 0.12 });
    advance(s, Ride.dt, { jump: true });
    assert.equal(s.air, 0);
    for (let i = 0; i < 120 && !s.air; i++) Ride.tick(s, Ride.empty());
    advance(s,Ride.dt,{grab:true});
    assert.ok(s.air && s.launchHeight > 0.7 && s.launchSpeed >= 18);
    advance(s, 0.25);
    assert.ok(s.autoGrab && s.spin);
  }
  const s = Ride.start();
  Object.assign(s, { assist: true, z: 57, v: 26, x: 7 });
  advance(s, Ride.dt, { jump: true });
  assert.ok(s.air && !s.launchHeight);
});

test('landing on a rail transfers once, awards charge and respects line, rotation and Skyline gate', () => {
  function descend(x, z, roll = 0) {
    const s = Ride.start('style');
    Object.assign(s, {
      x,
      z,
      h: 0.7,
      air: 0.99,
      airLength: 1,
      launchHeight: 0,
      launchSpeed: 8,
      roll,
      spinDir: 1,
      v: 24
    });
    advance(s, Ride.dt);
    return s;
  }
  const s = descend(-4.7, 165);
  assert.ok(s.rail && s.transfer);
  assert.equal(s.transfers, 1);
  assert.equal(s.charge, 48);
  const free = structuredClone(s);
  advance(free, 1);
  assert.equal(free.freeSlides,1);
  assert.equal(free.score,0);
  advance(s, 1, { x: 1 });
  assert.equal(s.grinds, 1);
  assert.equal(s.transfers, 1);
  assert.ok(!s.transfer && s.score > 0);
  assert.equal(descend(-2, 165).rail, null);
  assert.equal(descend(-4.7, 165, 0.5).bails, 1);
  assert.equal(descend(Ride.skyline.x, 882).rail, null);
});

test('deliberate timing beats repeated flat hops in both time and points on every mountain', () => {
  try {
    for (let id = 0; id < Ride.courses.length; id++) {
      Ride.setCourse(id);
      for (const rider of Ride.roster.ids) {
        const mash = play('style', (s) => {
          s.assist = true;
          const tap = Math.round(s.time / Ride.dt) % 40 === 0;
          return { jump: tap && !s.air, grab: tap && !!s.air };
        }, rider);
        const timed = play('style', (s) => {
          s.assist = true;
          return { grab: !!s.air && s.air < 0.03 };
        }, rider);
        assert.ok(timed.score > mash.score && timed.time < mash.time, Ride.courses[id].name + ' ' + rider);
        assert.equal(timed.bails, 0);
      }
    }
  } finally {
    Ride.setCourse(0);
  }
});

test('assisted riders can win all courses with a pad line, takeoff taps and boost', () => {
  try {
    for (let id = 0; id < Ride.courses.length; id++) {
      Ride.setCourse(id);
      const race = play('race', (s) => {
        s.assist = true;
        const line = Ride.features
          .filter((f) => f.z >= s.z && (f.type === 'pad' || (f === Ride.skyline && s.z > 775)))
          .sort((a, b) => a.z - b.z)[0];
        const x = !line || line.z - s.z > 80 ? 0 : line.x;
        return {
          x: s.air ? 0 : Ride.clamp((x - s.x - s.vx * 0.08) / 2, -1, 1),
          boost: !s.boostLatch && s.charge > 1,
          grab: !!s.air && s.air < 0.03
        };
      });
      assert.equal(race.place, 1, Ride.courses[id].name);
      assert.ok(race.pads >= 8 && Ride.length / race.time > 1680 / 52);
    }
  } finally {
    Ride.setCourse(0);
  }
});
