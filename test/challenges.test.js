'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const R = require('../src/ride');
const C = require('../src/challenges');
const Ghost = require('../src/ghost');

function step(s, keys = {}) {
  R.tick(s, { ...R.empty(), ...keys });
}
function setup(assist, turn, held = false) {
  const s = R.practice('carve', 'nova');
  s.assist = assist;
  while (!s.air && !s.finish) step(s);
  assert.ok(s.air);
  while (s.air) step(s, { grab: true, x: held || R.canCarve(s) ? turn : 0 });
  return s;
}
test('a fresh edge after a ramp trick carries momentum in either scheme and yields to brake or opposite input', () => {
  for (const assisted of [true, false])
    for (const d of [-1, 1]) {
      const plain = setup(assisted, 0);
      const carve = setup(assisted, d);
      assert.equal(carve.carves, 1);
      assert.equal(carve.carveSide, d);
      assert.equal(carve.score, plain.score);
      assert.ok(carve.link > plain.link);
      assert.equal(plain.carves, 0);
      assert.equal(setup(assisted, d, true).carves, 0);
      const brake = structuredClone(carve);
      step(brake, { y: -1 });
      assert.equal(brake.carry, 0);
      for (let i = 0; i < 27; i++) {
        step(carve);
        step(plain);
      }
      assert.ok(carve.v > plain.v + 1);
      assert.ok((carve.x - plain.x) * d > 0.55);
      step(carve, { x: -d });
      assert.equal(carve.carry, 0);
      assert.equal(carve.bails, 0);
    }
});
test('an incomplete manual flip, stale hop and rail transfer cannot bank a landing carve', () => {
  const s = R.practice('carve');
  while (!s.air) step(s);
  while (!R.canCarve(s)) step(s, { grab: true });
  step(s, { x: 1 });
  assert.equal(s.edgeIntent, 1);
  while (s.air) step(s, { y: 1 });
  assert.equal(s.bails, 1);
  assert.equal(s.carves, 0);
  const flat = R.start('style');
  Object.assign(flat, { air: 1, airLength: 1.1, spins: 1, launchFrom: 'flat' });
  assert.equal(R.canCarve(flat), false);
  const rail = R.features.find((f) => f.type === 'rail');
  Object.assign(flat, {
    z: rail.z + 10,
    x: rail.x,
    h: 0.72,
    air: 0.999,
    airLength: 1.001,
    launchHeight: 0,
    launchSpeed: 8,
    edgeIntent: -1,
    launchFrom: 'ramp'
  });
  step(flat);
  assert.equal(flat.transfers, 1);
  assert.equal(flat.carves, 0);
});
test('all hidden paths have continuous entry and exit and a distinct trick reward', () => {
  const names = new Set();
  for (let i = 0; i < R.courses.length; i++) {
    R.setCourse(i);
    const r = R.shelf;
    names.add(r.name);
    for (const z of [r.start, r.end]) {
      assert.equal(R.offset(9 * r.side, z), 0);
      assert.ok(Math.abs(R.tangent(9 * r.side, z)) < 0.004);
    }
    assert.ok(Math.abs(R.offset(9 * r.side, (r.start + r.end) / 2)) > 8);
    for (const take of [false, true]) {
      const s = R.practice('hidden', 'jett');
      s.assist = true;
      while (!s.finish) {
        const before = s.x + R.offset(s.x, s.z);
        const x =
          s.z < r.start
            ? R.clamp((r.side * (take ? 9.3 : 5) - s.x - s.vx * 0.09) / 2, -1, 1)
            : s.air
              ? 0
              : take
                ? -r.side
                : r.side;
        step(s, { x, grab: s.air > 0 && s.air < 0.05 });
        if (s.z > r.start && s.z < r.end) assert.equal(s.onShelf, take);
        assert.ok(Math.abs(s.x + R.offset(s.x, s.z) - before) < 0.36);
      }
      assert.equal(s.secrets, Number(take));
      assert.equal(s.secretTricks, Number(take));
      if (take) assert.ok(s.score >= 1200);
      assert.equal(s.onShelf, false);
    }
  }
  assert.equal(names.size, R.courses.length);
  R.setCourse(0);
});
test('daily objectives stay stable for a UTC day and visit all eighteen sections per mountain', () => {
  const t = Date.UTC(2026, 11, 28);
  for (let day = 0; day < 18; day++) {
    const now = t + day * 86400000;
    assert.equal(new Set(R.courses.map((_, i) => C.daily(i, now).id)).size, R.courses.length);
    assert.deepEqual(C.daily(0, now), C.daily(0, now + 86399999));
  }
  assert.equal(new Set(Array.from({ length: 18 }, (_, d) => C.daily(2, t + d * 86400000).id)).size, 18);
});
test('all 126 ghost challenges can be completed and their input links rebuild the original time, score and pose', () => {
  for (let course = 0; course < R.courses.length; course++) {
    R.setCourse(course);
    for (const id of C.ids) {
      const s = R.practice(id, 'nova');
      s.assist = true;
      const log = C.begin(s),
        track = Ghost.begin(s);
      while (!s.finish && log.ticks < 3600) {
        const k = R.empty();
        const aim = (x) => (s.air || s.rail ? 0 : R.clamp((x - s.x - s.vx * 0.08) / 2, -1, 1));
        k.grab = !!s.air && s.air < 0.04;
        if (id === 'sprint') {
          k.boost = s.time < 0.05;
          k.x = aim(1.4);
        }
        if (id === 'carve' && R.canCarve(s)) k.x = -1;
        if (id === 'switch') k.grab ||= R.switchOpen(s);
        if (id === 'press' && s.rail) {
          k.x = s.press ? 0 : -1;
          k.jump = !!s.press;
        }
        if (id === 'sky') {
          k.boost = s.time < 0.1;
          k.x = s.time < 0.21 ? -1 : 0;
        }
        if (id === 'hidden') k.x = aim(R.shelf.side * 9.2);
        if (id.startsWith('fork')) {
          const key = s.practice.key,
            side = key % 2 ? 1 : -1,
            f = R.forks[key >> 1];
          k.x = aim(R.route(f, side).high ? 5 * side : f.gates[s.z < f.gates[0].z ? 0 : 1].x);
        }
        C.input(log, k);
        R.tick(s, k);
        Ghost.record(track, s);
      }
      assert.ok(s.finish && s[s.practice.stat], course + ' ' + id);
      const code = C.encode(log);
      const replay = C.resolve(code);
      assert.equal(replay.time, s.time);
      assert.equal(replay.score, s.score);
      assert.deepEqual(replay.track, track);
      assert.equal(replay.id, id);
      assert.equal(C.inspect(code).course, course);
    }
  }
  R.setCourse(0);
});
test('invalid, incomplete, overlong and wrong-course ghosts never change the active course', () => {
  R.setCourse(0);
  const rival = C.pacer();
  assert.ok(Ghost.valid(rival.track));
  assert.throws(() => C.resolve(rival.code.slice(0, -4)));
  assert.throws(() => C.resolve('x'.repeat(14407)));
  assert.throws(() => C.inspect(''));
  assert.throws(() => C.resolve(C.encode({ ticks: 1, bytes: [1, 0, 1, 1, 127, 31, 1] })));
  assert.throws(() => C.resolve(C.encode({ ticks: 1, bytes: [1, 0, 0, 1, 127, 1, 0] })));
  R.setCourse(2);
  assert.throws(() => C.resolve(rival.code));
  assert.equal(R.course, 2);
  R.setCourse(0);
});
