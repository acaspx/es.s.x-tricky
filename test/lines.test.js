'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Ride = require('../src/ride.js');
const Run = require('../src/run.js');
const Ghost = require('../src/ghost.js');
const Festival = require('../src/festival.js');
const Rhythm = require('../src/rhythm.js');

function rideUntil(s, condition, input = () => ({})) {
  for (let i = 0; i < Ride.length * 120 / 18 && !condition(s); i++) Ride.tick(s, { ...Ride.empty(), ...input(s) });
  assert.ok(condition(s), 'condition reached');
}
function single(s, control = {}) {
  Ride.tick(s, { ...Ride.empty(), ...control });
}
function approach(assisted = true) {
  const s = Ride.practice('switch', 'nova');
  s.assist = assisted;
  rideUntil(s, (s) => s.air);
  rideUntil(
    s,
    (s) => s.air > 0.23,
    () => ({ grab: true })
  );
  single(s);
  return s;
}

test('a grab switch remembers a slightly early tap, never scores before landing and pays once', () => {
  const s = approach();
  rideUntil(s, (s) => s.air / s.airLength > 0.29);
  assert.equal(Ride.switchOpen(s), false);
  single(s, { grab: true, x: 1 });
  assert.equal(s.swapFrom, '');
  rideUntil(s, (s) => s.swapFrom);
  assert.equal(s.swapFrom, 'INDY');
  assert.equal(s.grabType, 'NOSE');
  assert.equal(s.switches, 0);
  assert.equal(s.score, 0);
  rideUntil(
    s,
    (s) => !s.air,
    (s) => ({ grab: Math.round(s.time * 120) % 2 === 0 })
  );
  assert.equal(s.switches, 1);
  assert.equal(s.events.filter((x) => x === 'swap').length, 1);
  assert.match(s.bestLine[0], /INDY → NOSE/);
  assert.equal(s.bestLinePoints, s.score);
  assert.ok(s.applause > 0 && s.salute > 0);
});
test('flat jumps, held buttons and late taps cannot earn a grab switch', () => {
  const flat = Ride.start('style');
  flat.assist = true;
  single(flat, { jump: true });
  rideUntil(flat, (s) => s.air > 0.54);
  assert.equal(Ride.switchOpen(flat), false);
  single(flat, { grab: true });
  assert.equal(flat.switches, 0);
  assert.ok(!flat.swapFrom);
  const s = approach();
  rideUntil(s, (s) => s.air / s.airLength > 0.75);
  single(s, { grab: true });
  rideUntil(s, (s) => !s.air);
  assert.equal(s.switches, 0);
  const held = Ride.practice('switch');
  rideUntil(
    held,
    (s) => s.finish,
    () => ({ grab: true })
  );
  assert.equal(held.switches, 0);
});
test('a bailed manual rotation forfeits a pending switch and chain', () => {
  const s = approach(false);
  rideUntil(s, (s) => Ride.switchOpen(s));
  single(s, { grab: true });
  assert.ok(s.swapFrom);
  rideUntil(s, (s) => s.airLength - s.air < 0.32);
  single(s, { y: 1 });
  rideUntil(s, (s) => !s.air);
  assert.equal(s.bails, 1);
  assert.equal(s.switches + s.score + s.bestLinePoints + s.applause, 0);
  assert.equal(s.sequence.length, 0);
});
test('all signature animations must reattach the board before a second grip', () => {
  for (const rider of Ride.roster.ids) {
    const s = Ride.practice('switch', rider);
    s.assist = true;
    s.stylePower = 100;
    rideUntil(s, (s) => s.air);
    single(s, { special: true });
    assert.ok(s.signature);
    rideUntil(s, (s) => s.special > 0.78);
    assert.equal(Ride.switchOpen(s), false);
    rideUntil(s, (s) => Ride.switchOpen(s));
    single(s, { grab: true });
    rideUntil(s, (s) => !s.air);
    assert.equal(s.specials, 1);
    assert.equal(s.switches, 1);
    assert.match(s.bestLine[0], /→ MELON/);
  }
});
test('a short steer corrects balance without paying a press, entry glides onto the rail', () => {
  const s = Ride.practice('press');
  const f = Ride.features.find((f) => f.z === s.practice.start + 40 && f.type === 'rail');
  Object.assign(s, { z: f.z - 0.05, x: f.x + 1.63, v: 28 });
  const x = s.x;
  single(s);
  assert.ok(s.rail);
  assert.ok(Math.abs(s.x - x) < 0.1);
  let step = 0;
  while (s.railTime < 0.24) {
    const x = s.x;
    single(s, { x: -1 });
    step = Math.max(step, Math.abs(s.x - x));
  }
  assert.ok(step < 0.16);
  assert.equal(s.x, f.x);
  rideUntil(s, (s) => s.finish);
  assert.equal(s.presses, 0);
  assert.equal(s.railLinks, 0);
});
test('all practice starts, finishes, and immediate retries use the active terrain', () => {
  for (const [course] of Ride.courses.entries()) {
    Ride.setCourse(course);
    for (const line of Ride.lines()) {
      const s = Ride.practice(line.id, 'jett');
      s.assist = true;
      rideUntil(
        s,
        (s) => s.finish,
        (s) => {
          if (line.id === 'flight') return { special: !!s.air && s.air < 0.04, x: Ride.laneOpen(s) ? 1 : 0 };
          if (line.id === 'signature') return { special: !!s.air && s.air < 0.04 };
          if (line.id === 'switch') return { grab: !!s.air && (s.air < 0.05 || Ride.switchOpen(s)) };
          if (line.id === 'press' && s.rail) return { x: s.press ? 0 : -1, jump: !!s.press };
          if (line.id==='press' && s.air) return {grab:s.air<.04};
          if (line.stat === 'gapTricks') return { boost: s.time < 0.1, grab: !!s.air && s.air < 0.04 };
          if (line.id === 'sky') return { boost: s.time < 0.1, x: s.time < 0.21 ? -1 : 0 };
          return {};
        }
      );
      assert.equal(s[line.stat], 1, line.id + ' on ' + course);
      assert.equal(s.z, line.end);
      assert.equal(s.rivals.length, 0);
      assert.equal(s.bestLinePoints, s.score);
      if (line.id === 'press') assert.deepEqual(s.bestLine, ['TAIL PRESS', 'FS 360° + INDY']);
      assert.deepEqual(Run.goals(course, [], s).earned, []);
      const retry = Ride.practice(line.id, s.rider);
      assert.equal(retry.score + retry.presses + retry.switches + retry.railLinks + retry.time, 0);
      assert.equal(retry.z, line.start);
    }
  }
  Ride.setCourse(0);
});
test('practice does not award a stamp even when its target is reached', () => {
  const s = Ride.practice('switch');
  Object.assign(s, { finish: true, maxCombo: 4, rushes: 1 });
  assert.deepEqual(Run.goals(0, [], s).saved, []);
});
test('camera smoothing stays within the framing bounds, including a high launch', () => {
  const s = Ride.start('style');
  let max = 0;
  rideUntil(
    s,
    (s) => s.finish,
    (s) => {
      const lag = s.h - s.cameraH;
      assert.ok(lag <= 0.671 && lag >= -0.561);
      max = Math.max(max, lag);
      return { jump: s.z > 42 && s.z < 70 };
    }
  );
  assert.ok(max > 0.4);
});
test('grab poses have distinct board contact points and accessibility settings suppress celebration', () => {
  const hand = (grabType) =>
    Rhythm.arm(Rhythm.pose({ hand: 1, grabType }), ['NOSE', 'MELON'].includes(grabType) ? 1 : -1);
  assert.ok(hand('NOSE')[0] > 0.75 && hand('TAIL')[0] < -0.75);
  assert.ok(hand('INDY')[2] < 0 && hand('MELON')[2] > 0);
  assert.ok(Rhythm.pose({ salute: 0.37 }).dance > 0.95);
  assert.equal(Rhythm.pose({ salute: 0.37, reduced: true }).dance, 0);
});
test('old personal ghosts remain valid while new ghosts preserve presses and grips', () => {
  const s = Ride.start();
  Object.assign(s, { balance: -1, grindPose: 1, grabType: 'MELON', tuck: 0.5 });
  const track = Ghost.begin(s);
  s.time = 0.1;
  Ghost.record(track, s);
  const pose = Ghost.playback(track, 0.04);
  assert.equal(pose.grabType, 'MELON');
  assert.ok(pose.rail && pose.balance === -1);
  assert.ok(Math.abs(pose.tuck - 0.5) < 0.02);
  assert.equal(Ghost.valid({ ...track, expression: [] }), false);
  delete track.expression;
  assert.ok(Ghost.valid(track));
  assert.equal(Ghost.playback(track, 0.04).x, 0);
});
test('changing the graphics budget requires sustained frame delays', () => {
  let debt = Run.load(0, 0.16, true);
  assert.ok(debt < 9);
  for (let i = 0; i < 8; i++) debt = Run.load(debt, 1 / 60, true);
  assert.equal(debt, 0);
  for (let i = 0; i < 12; i++) debt = Run.load(debt, 1 / 26, true);
  assert.ok(debt >= 9);
  assert.equal(Run.load(0, 1 / 30, false), 0);
});
test('animated landmarks stay in budget, have depth and freeze with reduced motion', () => {
  const props = (course, z, time, reduced) => {
    const scene = [];
    Festival.visit(course, { z, time, applause: 1, reduced }, 176, (...p) => scene.push(p));
    return scene;
  };
  for (const [course, kind] of ['cabin', 'balloon', 'wheel', 'turbine'].entries()) {
    assert.ok(props(course, 0, 0).some(([k]) => k === kind));
    assert.notDeepEqual(props(course, 0, 0), props(course, 0, 2));
    assert.deepEqual(props(course, 0, 0, true), props(course, 0, 2, true));
    for (let z = 0; z <= Ride.length; z += 3) {
      const counts = {};
      for (const [kind, ...coords] of props(course, z, z / 28)) {
        counts[kind] = (counts[kind] || 0) + 1;
        assert.ok(counts[kind] <= (kind === 'wave' ? 96 : 32), kind);
        assert.ok(coords.every(Number.isFinite) && Festival.models[kind]);
      }
    }
    assert.equal(Festival.weather(course, 661), 0);
  }
  for (const faces of Object.values(Festival.models)) {
    const vertices = faces.flatMap((f) => f.points);
    assert.ok(vertices.every((v) => v.length === 3 && v.every(Number.isFinite)));
    assert.ok(new Set(vertices.map((v) => v[2])).size > 1);
  }
});

test('the whole Summit Tour can be cleared, goal bonuses count once, and each pass retains momentum', () => {
  let s = Ride.summit('nova');
  s.assist = true;
  let points = 0;
  for (let i = 0; i < Ride.tourLength; i++) {
    assert.equal(Ride.course, i);
    assert.equal(s.used.size, 0);
    assert.equal(s.time + s.z + s.score, 0);
    assert.equal(Ride.total(s), points);
    assert.throws(() => Ride.summit('nova', s), RangeError);
    rideUntil(
      s,
      (s) => s.finish,
      (s) => {
        if (i === 0) return { grab: !!s.air && (s.air < 0.04 || Ride.switchOpen(s)) };
        if (i === 1) {
          if (s.air) return {grab:s.air<.04};
          if (s.rail) return { x: s.press ? 0 : 1, jump: !!s.press };
          if (!s.air && s.z < 170) return { x: Ride.clamp((4.7 - s.x - s.vx * 0.08) / 1.5, -1, 1) };
        }
        if (i === 4) return {
          x: s.air ? 0 : Ride.clamp(-s.x, -1, 1),
          special: s.stylePower === 100 && !!s.air && s.air < .04,
          grab: s.stylePower < 100 && !!s.air && s.air < .04
        };
        if (i === 3) return { x: s.air ? 0 : Ride.clamp(-s.x, -1, 1), grab: !!s.air && s.air < 0.04 };
        if (i === 2 && s.z > 770 && s.z < 900)
          return { boost: s.z > 826, x: s.air || s.rail ? 0 : Ride.clamp((-5.2 - s.x - s.vx * 0.08) / 2, -1, 1) };
        return {};
      }
    );
    points += s.score + 5000;
    assert.ok(s.tour.legs[i].cleared, s.tour.goal);
    assert.equal(s.tour.legs.length, i + 1);
    assert.equal(Ride.total(s), points);
    assert.equal(Run.goals(i, [], s).earned.length, 0);
    if (i < Ride.tourLength - 1) {
      const last = s;
      s = Ride.summit('nova', last);
      assert.equal(s.v, last.v);
      assert.equal(s.charge, last.charge);
      assert.ok(s.assist);
    }
  }
  assert.throws(() => Ride.summit('nova', s), RangeError);
  const again = Ride.summit('jett');
  assert.equal(Ride.course, 0);
  assert.equal(Ride.total(again), 0);
  assert.deepEqual(again.tour.legs, []);
});

test('flight paths move above the trails and paired markers stay clear of tunnel and shelf entries', () => {
  for (const [course, kind] of ['kite', 'kite', 'airship'].entries()) {
    const flight = (time, reduced = false) => {
      const seen = [];
      Festival.visit(course, { z: 0, time, reduced, applause: 0 }, 176, (name, x, z, y, angle, size) => {
        if (name === kind) seen.push([x, z, y, angle, size]);
      });
      return seen;
    };
    assert.ok(flight(0).length > 0);
    assert.ok(flight(0).every(([, , y]) => y >= 10));
    assert.notDeepEqual(flight(0), flight(2));
    assert.deepEqual(flight(0, true), flight(2, true));
  }
  let count = 0;
  for (let z = 0; z < Ride.length; z++) {
    if (Festival.marker(z)) {
      count++;
      assert.equal(z % 8, 0);
      assert.ok(z < 576 || z > 752);
      assert.ok(z < 990 || z > 1160);
    }
    if (Festival.marker(z - 182)) count--;
    assert.ok(count * 2 <= 8);
  }
});
