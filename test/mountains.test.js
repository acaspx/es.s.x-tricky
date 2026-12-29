'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Ride = require('../src/ride');
const Festival = require('../src/festival');

function approach(ramp, rider, assist, speed = 26) {
  return Object.assign(Ride.start('style', rider), {
    z: ramp.z - 20, x: ramp.x, v: speed, assist
  });
}
function jump(s, ramp, boosted = false) {
  const label = [ramp.gap.name, s.rider, s.assist].join(' ');
  for (let i = 0; i < 700 && !s.finish; i++) {
    const airborne = !!s.air;
    Ride.tick(s, {
      ...Ride.empty(),
      boost: boosted,
      jump: s.assist ? s.z > ramp.end - 4 && s.z < ramp.end - 2 : s.z < ramp.end - 1,
      grab: airborne && (!s.assist || s.air < 0.05)
    });
    assert.ok(s.h >= 0 && s.h < 36, label);
    if (airborne && !s.air) break;
    assert.equal(s.gaps + s.gapTricks + s.score + s.stylePower, 0, label);
  }
  assert.ok(s.landingZ >= ramp.gap.end && s.landingZ < Ride.length, label);
  assert.equal(s.gaps, 1, label);
  assert.equal(s.gapTricks, 1, label);
  assert.equal(s.bails, 0, label);
  assert.ok(s.score >= ramp.gap.bonus && s.stylePower > 0, label);
}

test('all 24 crossings score on landing with every rider in both control modes', (t) => {
  t.after(() => Ride.setCourse(0));
  let total = 0;
  for (const [id, course] of Ride.courses.entries()) {
    Ride.setCourse(id);
    const ramps = Ride.features.filter((f) => f.gap);
    assert.deepEqual(ramps.map((r) => r.gap), course.gaps);
    for (const ramp of ramps) {
      for (const rider of Ride.roster.ids) {
        for (const assist of [true, false]) {
          jump(approach(ramp, rider, assist), ramp);
          total++;
        }
      }
    }
  }
  assert.equal(total, 24 * 2 * Ride.roster.ids.length);
});

test('a fully boosted Last Light lands before the finish, even with a charged jump', (t) => {
  t.after(() => Ride.setCourse(0));
  Ride.setCourse(3);
  const final = Ride.features.filter((f) => f.gap && f.z < Ride.courses[3].bowl.start).at(-1);
  for (const rider of Ride.roster.ids) {
    for (const assist of [true, false]) {
      const s = approach(final, rider, assist, 48);
      s.charge = 100;
      s.rush = 4;
      jump(s, final, true);
    }
  }
});

test('Whiteout leaves enough turning room to link Icefall into Last Light', (t) => {
  t.after(() => Ride.setCourse(0));
  Ride.setCourse(3);
  const [, ice, last] = Ride.courses[3].gaps;
  for (const rider of Ride.roster.ids) {
    const s = Object.assign(Ride.start('style', rider), { z: ice.start - 20, x: ice.x, v: 26, assist: true });
    for (let i = 0; i < 1800 + 120 * (Ride.length - 1680) / 10 && !s.finish; i++) {
      Ride.tick(s, {
        ...Ride.empty(),
        x: s.gaps && !s.air && s.x < last.x - 0.6 ? 1 : 0,
        jump: s.z > last.start - 4 && s.z < last.start - 2,
        grab: !!s.air && s.air < 0.05
      });
    }
    assert.ok(s.finish);
    assert.equal(s.gapTricks, 2, rider);
    assert.equal(s.bails, 0);
  }
});

test('a short landing costs one fall, the net recovers the rider, and the bypass stays clear', (t) => {
  t.after(() => Ride.setCourse(0));
  Ride.setCourse(3);
  const final = Ride.features.filter((f) => f.gap && f.z < Ride.courses[3].bowl.start).at(-1);
  for (const bypass of [false, true]) {
    const s = approach(final, 'jett', true, 14);
    if (bypass) s.x = -3;
    // Isolate the net and its recovery. Beyond the old finish both
    // lines can now legitimately bank points on a new ramp or rail.
    const exit = Ride.courses[3].bowl.start;
    for (let i = 0; i < 5000 && s.z < exit; i++) {
      Ride.tick(s, { ...Ride.empty(), y: s.air ? 0 : -1, grab: !!s.air && s.air < 0.04 });
    }
    assert.ok(s.z >= exit && !s.down);
    assert.equal(s.gaps + s.score + s.stylePower, 0);
    assert.equal(s.bails, bypass ? 0 : 1);
    for (let i = 0; i < Ride.length * 120 / 16 && !s.finish; i++) Ride.tick(s, Ride.empty());
    assert.ok(s.finish && !s.down);
  }
});

test('the storm waxes and wanes on the open ridge and stops in the tunnel', () => {
  const storm = [];
  for (let z = 0; z <= Ride.length; z += 4) {
    const value = Festival.weather(3, z);
    if (!Ride.courses[3].passages.some(([a,b])=>z>=a-16 && z<=b+16)) {
      assert.ok(value >= 0.62 && value <= 1);
      storm.push(value);
    }
    if (Ride.courses[3].passages.some(([a,b])=>z>=a && z<=b)) assert.equal(value, 0);
    assert.equal(Festival.weather(1, z), 0);
  }
  assert.ok(Math.max(...storm) - Math.min(...storm) > 0.3);
  assert.ok(Festival.gust(1, 330) > 0);
});
