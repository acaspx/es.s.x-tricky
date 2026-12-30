'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const R = require('../src/ride');
const Rhythm = require('../src/rhythm');
const Run = require('../src/run');
const C = require('../src/challenges');
const Ghost = require('../src/ghost');
const Pad = require('../src/pad');
const { get, ids, progress } = R.roster;
const tick = (s, k = {}) => R.tick(s, { ...R.empty(), ...k });
function until(s, predicate, controls = {}) {
  for (let i = 0; i < 1200 && !predicate(s); i++) tick(s, controls);
  assert.ok(predicate(s));
}
test('the eight profiles have equal stat budgets, different gear, shouts, signature trajectories and unlocks', () => {
  const opened = (records) => ids.filter((id) => progress(id, { records }).open);
  assert.deepEqual(opened({}), ['nova', 'jett', 'cosmo']);
  assert.deepEqual(opened({ 2: { time: 70, score: 5999 } }), ['nova', 'jett', 'mika', 'cosmo']);
  assert.deepEqual(opened({ 1: { score: 6000 } }), ['nova', 'jett', 'rook', 'cosmo']);
  assert.deepEqual(opened({ 0: { time: 70, score: 5700 }, 1: { time: 57, score: 5100 }, 2: { time: 68 } }), [
    'nova',
    'jett',
    'mika',
    'vesper', 'cosmo'
  ]);
  assert.deepEqual(
    opened(JSON.parse(JSON.stringify([{ time: 72 }, { time: 64 }, { time: 60, score: 6500 }]))),
    ids.slice(0, 5).concat('cosmo')
  );
  assert.equal(progress('unknown', {}).open, false);
  for (const stat of ['role', 'signature', 'deck', 'color', 'calls', 'number', 'stats'])
    assert.equal(new Set(ids.map((id) => JSON.stringify(get(id)[stat]))).size, ids.length);
  const paths = new Set();
  for (const id of ids) {
    assert.equal(
      Object.values(get(id).stats).reduce((a, b) => a + b),
      22
    );
    assert.deepEqual(Rhythm.signature(id, 0), Rhythm.signature(id, 1));
    const path = Array.from({ length: 121 }, (_, i) => Rhythm.signature(id, i / 120));
    assert.ok(path.every((p) => Object.values(p).every(Number.isFinite)));
    paths.add(JSON.stringify(path));
  }
  assert.equal(paths.size, ids.length);
});
test('speed, edge response and airtime follow ratings in solo runs and normalize for practice and online', () => {
  for (const mode of ['solo', 'practice', 'online']) {
    const sample = (id, action) => {
      const s = mode === 'practice' ? R.practice('carve', id) : R.start('style', id);
      if (mode === 'online') s.online = true;
      if (action === 'air') {
        until(s, (s) => s.air);
        return s.airLength;
      }
      for (let i = 0; i < 12; i++) tick(s, { boost: action === 'boost', x: Number(action === 'turn') });
      return action === 'turn' ? s.vx : s.v;
    };
    for (const stat of ['boost', 'turn', 'air']) {
      const order = [...ids].sort((a, b) => get(a).stats[stat] - get(b).stats[stat]);
      const runs = order.map((id) => sample(id, stat));
      assert.deepEqual(
        runs,
        [...runs].sort((a, b) => a - b)
      );
      assert.equal(new Set(runs).size, mode === 'solo' ? new Set(ids.map((id) => get(id).stats[stat])).size : 1);
    }
  }
});
test('earning the signature through real landings, spending on a separate input and reattaching on touchdown', () => {
  for (const id of ids) {
    const s = R.start('style', id);
    s.assist = true;
    tick(s, { special: true });
    assert.equal(s.air, 0);
    assert.equal(s.stylePower, 0);
    assert.ok(s.styleTipTime > 0);
    for (let i = 0; i < 12000 && s.stylePower < 100 && !s.finish; i++) {
      const before = s.stylePower;
      tick(s, { grab: !!s.air && s.air < 0.04 });
      if (s.stylePower > before) assert.ok(s.score > 0 && s.styleGain > 0 && !s.air);
    }
    assert.equal(s.stylePower, 100);
    assert.ok(s.landed + s.grinds >= 2);
    tick(s, { boost: true });
    for (let n = 0; n < 26; n++) tick(s);
    assert.equal(s.stylePower, 100);
    assert.ok(s.boost);
    tick(s, { boost: true });
    const points = s.score;
    tick(s, { jump: true, special: true });
    until(s, (s) => s.signature, { special: true });
    assert.equal(s.stylePower, 0);
    assert.equal(s.score, points);
    assert.ok(!s.boostLatch);
    until(s, (s) => s.special === 1, { special: true });
    const before = Run.capture(s);
    until(s, (s) => !s.air, { special: true });
    assert.equal(s.specials, 1);
    assert.equal(s.events.filter((e) => e === 'orbit').length, 1);
    assert.ok(s.score >= points + 2200);
    assert.equal(s.stylePower, 0);
    assert.equal(Run.present(before, s, 0.5).special, 0);
  }
});
test('a late command, stale flat hop, ordinary trick or boost never spends signature power', () => {
  const s = R.practice('signature', 'rook');
  s.assist = true;
  until(s, (s) => s.air);
  tick(s, { grab: true });
  assert.ok(!s.signature);
  until(s, (s) => s.airLength - s.air < 0.9);
  tick(s, { special: true });
  assert.ok(s.styleTipTime > 0);
  until(s, (s) => !s.air);
  assert.equal(s.specials, 0);
  assert.equal(s.stylePower, 100);
  const f = R.start('style', 'mika');
  f.assist = true;
  tick(f, { jump: true });
  until(f, (f) => !f.air);
  f.stylePower = 100;
  tick(f, { special: true });
  assert.ok(f.styleTipTime > 0 && !f.signatureQueue);
  assert.equal(f.stylePower, 100);
});
test('wipeouts and empty jumps pay no signature progress, fresh tricks earn more than repeats', () => {
  function land(lastTrick = '', roll = 0, spins = 1) {
    const s = R.start('style', 'jett');
    Object.assign(s, {
      air: 0.999,
      airLength: 1,
      launchHeight: 0,
      launchSpeed: 8,
      h: 0.1,
      roll,
      spins,
      spinDir: 1,
      link: 2,
      chain: 1,
      lastTrick
    });
    tick(s);
    return s;
  }
  const fresh = land(),
    repeat = land(fresh.lastTrick),
    bail = land('', 0.3),
    empty = land('', 0, 0);
  assert.ok(fresh.stylePower > repeat.stylePower && repeat.stylePower > 0);
  assert.ok(bail.bails && !bail.stylePower && !empty.stylePower);
  assert.equal(bail.score + empty.score, 0);
});
test('signature practice handles a pre-lip press in both input schemes on all mountains', (t) => {
  t.after(() => R.setCourse(0));
  for (const [i] of R.courses.entries())
    for (const id of ids)
      for (const assist of [true, false]) {
        R.setCourse(i);
        const s = R.practice('signature', id);
        s.assist = assist;
        until(s, (s) => s.z > 56);
        tick(s, { special: true, boost: true });
        until(s, (s) => s.finish);
        assert.equal(s.specials, 1);
        assert.equal(s.launchFrom, 'ramp');
        assert.equal(s.stylePower, 0);
        assert.ok(!s.boostLatch && !s.bails);
        assert.equal(R.practice('signature', id).stylePower, 100);
      }
  const device = { mapping: 'standard', axes: [0, 0], buttons: [] };
  device.buttons[5] = { pressed: true };
  assert.equal(Pad.read([device]).special, true);
});
test('all seven riders survive replay round trips and v1 links stay valid', () => {
  for (const rider of ids) {
    const s = R.practice('sprint', rider);
    s.assist = true;
    const log = C.begin(s);
    while (!s.finish) {
      const k = { ...R.empty(), special: s.time < 0.03 };
      C.input(log, k);
      R.tick(s, k);
    }
    assert.ok(log.bytes[5] & 32);
    const target = C.resolve(C.encode(log));
    assert.equal(target.time, s.time);
    assert.equal(target.track.rider, rider);
    assert.ok(Ghost.valid(target.track));
    if (['nova', 'jett'].includes(rider)) {
      // Record the v1 controls on their original physics and terrain.
      R.setCourse(0, true);
      const prior = Object.assign(R.practice('sprint', rider), { assist:true, legacy:true, oldEdge:true, oldSummit:true,
        oldControls:true, oldTuck:true, oldAir:true, oldPark:true, classicRoute:true, singleMeter:true });
      const old = C.begin(prior);
      old.bytes[0] = 1;
      while (!prior.finish && prior.time < 30) {
        const k = R.empty();
        C.input(old, k);
        R.tick(prior, k);
      }
      R.setCourse(0);
      assert.equal(C.resolve(C.encode(old)).time, prior.time);
    }
  }
});
test('ribbon history expires quickly, resets between attempts and holds no stale points', () => {
  const record = Rhythm.ribbons();
  const visited = [];
  const step = (time, active = true) =>
    record(time, active, { x: time }, { x: -time }, (a, b, fade) => visited.push([a.a.x, b.a.x, fade]));
  step(0.1);
  step(0.15);
  step(0.2);
  assert.equal(visited.length, 3);
  assert.ok(visited.every(([a, b, fade]) => a > b && fade > 0 && fade < 1));
  step(0.22, false);
  step(0.23);
  step(0);
  step(0.41);
  assert.equal(visited.length, 3);
});
