'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const Ride = require('../src/ride.js');

function advance(s, seconds, keys = {}) {
  const controls = { ...Ride.empty(), ...keys };
  for (let i = 0; i < Math.round(seconds / Ride.dt); i++) Ride.tick(s, controls);
}

function play(mode, choose) {
  const s = Ride.start(mode);
  while (!s.finish && s.time < 140) {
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
  const s = Ride.start();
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

test('the full meter special requires a fresh grab in the air', () => {
  const s = Ride.start();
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
  assert.equal(race.rivals.length, 3);
  assert.equal(race.stars, 0);
  assert.ok(solo.stars > 0 && solo.score > race.score);
  assert.ok(solo.score >= 20000);
  assert.equal(solo.maxCombo, 4);
  assert.equal(solo.time, race.time);
});

test('a mixed line beats passive strategies and the CPU field', () => {
  const coast = play('race', () => ({}));
  const grab = play('race', () => ({ grab: true }));
  const active = play('race', skilled);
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

test('one assisted tap launches and banks a move without a held input', () => {
  const s = Ride.start('style', 'nova');
  s.assist = true;
  advance(s, Ride.dt, { grab: true });
  assert.ok(s.air);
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

test('both signatures require charge and finish with the same reward', () => {
  const totals = [];
  for (const rider of ['jett', 'nova']) {
    const s = Ride.start('style', rider);
    s.charge = 100;
    s.assist = true;
    advance(s, 0.08, { grab: true });
    assert.equal(Ride.names(s), Ride.signatures[rider]);
    advance(s, 1.5);
    assert.equal(s.specials, 1);
    assert.equal(s.charge, 42);
    totals.push(s.score);
  }
  assert.equal(totals[0], totals[1]);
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
    return { grab: Math.round(s.time / Ride.dt) % 40 === 0 };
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
  assert.ok(JSON.stringify(saved).length < 50000);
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
