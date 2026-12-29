'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Ride = require('../src/ride');
const Pad = require('../src/pad');
const Run = require('../src/run');
const Challenges = require('../src/challenges');
const Rhythm = require('../src/rhythm');
const Roster = require('../src/roster');
const Festival = require('../src/festival');

function player(z, x, v = 26) {
  return Object.assign(Ride.start('style', 'nova'), { z, x, v });
}
function ride(s, controls, seconds) {
  const k = Object.freeze({ ...Ride.empty(), ...controls });
  for (let i = 0; i < Math.round(seconds / Ride.dt); i++) Ride.tick(s, k);
}
test('a tuck gains speed on a straight without burning boost or winding an accidental flip', () => {
  Ride.setCourse(0);
  for (const assist of [true, false]) {
    const s = player(0, 0), coast = player(0, 0);
    s.assist = assist;
    ride(s, { y: 1 }, 1.7);
    ride(coast, {}, 1.7);
    assert.ok(s.tuck > .98 && s.v > coast.v + 3.5);
    assert.ok(Rhythm.pose(s).top < Rhythm.pose(coast).top);
    assert.equal(s.charge, coast.charge);
    ride(s, { y: 1 }, 1.05);
    assert.ok(s.air && !s.flip && !s.pitch && !s.flips);
    ride(s, {}, .06);
    ride(s, { y: 1 }, .18);
    assert.ok(s.pitch > 0);
  }
  const brake = player(0, 0), steer = player(0, 0);
  ride(brake, { y: -1 }, .24);
  ride(brake, { x: 1, y: -1 }, .08);
  ride(steer, { x: 1 }, .08);
  assert.ok(brake.v < steer.v && brake.vx > steer.vx);
});

test('a real landing buys two seconds of tail press once, never boost, score or infinite combo time', () => {
  Ride.setCourse(0);
  const s = player(55, -1.4);
  s.assist = true;
  for (let i = 0; !s.landed && i < 600; i++)
    Ride.tick(s, { ...Ride.empty(), grab: !!s.air && s.air < .04 });
  assert.equal(s.landed, 1);
  const { score, charge, stylePower, link, v } = s;
  ride(s, { butter: true }, .45);
  assert.ok(s.butter && s.v < v && s.balance < -.9);
  assert.equal(s.link, link);
  ride(s, {}, .15);
  ride(s, { butter: true }, 1.7);
  assert.equal(s.butterLeft, 0);
  assert.ok(!s.butter && Math.abs(s.link - (link - .3)) < 1e-6);
  assert.deepEqual([s.score, s.charge, s.stylePower], [score, charge, stylePower]);
  ride(s, {}, .12);
  ride(s, { butter: true }, .18);
  assert.ok(!s.butter && s.link < link - .59);
  const clock = Run.inputClock();
  clock.feed('KeyC', true, 1);
  clock.advance(1);
  assert.ok(clock.read({}, false).butter);
  const device = { mapping: 'standard', axes: [0,0], buttons: [] };
  device.buttons[4] = { pressed: true };
  assert.ok(Pad.read([device]).butter);
});

test('v6 ghosts keep their original forward input and v7 replays the press and tuck', () => {
  Ride.setCourse(0);
  for (const version of [6, 7]) {
    Ride.setCourse(0, true);
    const s = Ride.practice('sprint', 'nova');
    const log = Challenges.begin(s);
    log.bytes[0] = version;
    s.oldLayout = true;
    s.oldEdge = true;
    s.oldTuck = version === 6;
    let pressed = false;
    while (!s.finish && s.time < 22) {
      const k = { ...Ride.empty(), y: s.z < 55 ? 1 : 0, grab: !!s.air, butter: version === 7 && s.z > 134 };
      Challenges.input(log, k);
      Ride.tick(s, k);
      if (s.butter) pressed = true;
    }
    assert.equal(pressed, version === 7);
    if (version === 7) assert.ok(s.butterLeft < 2 && s.landed > 0);
    const replay = Challenges.resolve(Challenges.encode(log));
    assert.deepEqual([replay.time, replay.score], [s.time, s.score]);
  }
});
test('all seven lower goals pay only for contacts in their own descent', () => {
  const targets = [
    s => s.z < 1961 ? .9 : s.z < 1994 ? -1.1 : .3,
    s => s.z < 1950 ? 3.8 : s.z < 2003 ? -4.1 : 4.7,
    s => s.z < 2210 ? -5.3 : -4.9,
    () => 6.65,
    () => -5.7,
    s => s.z < 2245 ? -5 : 4.8,
    s => s.z < 1960 ? -5 : 5.2
  ];
  for (const [i, course] of Ride.courses.entries()) {
    Ride.setCourse(i);
    const s = player(course.bowl.start, targets[i]({z:1920}), 35);
    s.assist = true;
    s.charge = 100;
    const goal = Ride.objective(s);
    assert.equal(goal.name, course.bowl.name);
    for (let n = 0; n < 4000 && !s.finish && !s.lineMask; n++) {
      const steer = Ride.clamp((targets[i](s) - s.x - s.vx * .08) / 2, -1, 1);
      Ride.tick(s, {
        ...Ride.empty(), x: s.air ? 0 : s.rail ? -1 : steer,
        boost: (i === 1 || i === 6) && !n, grab: !!s.air && (s.air < .04 || Ride.switchOpen(s))
      });
    }
    assert.equal(s.lineMask, 8, goal.name);
    assert.equal(s.lineAward, goal);
    assert.ok(s.score >= 1800);
    const props = [];
    Festival.visit(i, { z: course.bowl.start, time: s.time }, 176, kind => props.push(kind));
    assert.ok(props.includes(['lookout','derrick','lantern','windsock','beacon','windsock','derrick'][i]));
  }
});

test('every new high route fits six riders, both signatures and a full boost landing', () => {
  for (const [i, course] of Ride.courses.entries()) {
    Ride.setCourse(i);
    const lip = Ride.features.find(f => f.sky && f.z > course.bowl.start);
    for (const rider of Roster.ids) for (const variation of [0,1]) {
      const s = Object.assign(player(lip.z - 6, lip.x, 39), {
        rider, gear: { variation }, stylePower: 100, charge: 100, assist: true
      });
      for (let n=0; n<780 && !s.landed; n++) {
        Ride.tick(s, { ...Ride.empty(), boost: !n, special: s.z >= lip.z + 2 && s.z < lip.z + 6 });
        assert.ok(s.h < 36 && Number.isFinite(Ride.sightline(s, .71)));
      }
      assert.ok(s.specials === 1 && s.bigLandings === 1 && !s.bails, course.name + ' ' + rider);
      assert.ok(s.landingZ < 2290 && s.mastered.includes(lip.x < 0 ? 4 : 5));
    }
  }
});

test('old distance records are archived once without clearing the roster and route progress', () => {
  const best = { course: 0, distance: 1920, records: {}, time: 64, score: 32340, splits: [14,36,52],
    mastered: { 0: [0,1,3] }, gear: { nova: { board: 5 } }, fourPeakBest: 76000, fivePeakBest: 98500 };
  Roster.forDistance(best, Ride.length);
  Roster.forDistance(best, Ride.length);
  assert.equal(best.archives[1920].records[0].time, 64);
  assert.equal(best.archives[1920].fourPeakBest, 76000);
  assert.equal(best.archives[1920].fivePeakBest, 98500);
  assert.equal(best.fivePeakBest, 0);
  assert.equal(best.gear.nova.board, 5);
  assert.deepEqual(best.mastered[0], [0,1,3]);
  assert.deepEqual([best.score, best.time, best.fourPeakBest], [0,0,0]);
});
