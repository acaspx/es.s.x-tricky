'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Ride = require('../src/ride');
const Cup = require('../src/cup');
const Run = require('../src/run');
const Rhythm = require('../src/rhythm');

const steer = (s, x) => (s.air || s.rail ? 0 : Ride.clamp((x - s.x - s.vx * 0.08) / 2, -1, 1));
function trail(s, f, r) {
  s.assist = true;
  let previous = 0;
  for (let i = 0; i < Ride.length * 120 / 16 && !s.finish; i++) {
    const target = s.z < f.start - 130 ? 0 : r.high ? 5 * r.side : f.gates[s.z < f.gates[0].z ? 0 : 1].x;
    Ride.tick(s, { ...Ride.empty(), x: steer(s, target), grab: !!s.air && s.air < 0.04 });
    if (s.z >= f.start && s.z < f.end) {
      assert.equal(s.route.key, r.key);
      const world = Ride.spread(s.x,s.z) + Ride.offset(s.x, s.z);
      if (previous) assert.ok(Math.abs(world - previous) < 0.27, r.name + ' at ' + s.z + ' moved ' + (world-previous) + ' on ' + s.rail?.z);
      previous = world;
    }
  }
  assert.ok(s.finish);
  assert.equal(s.mastered.filter((k) => k === r.key).length, 1, r.name);
  if (!r.high && s.practice) assert.equal(s.gates, 2);
}

test('all 84 routes can be mastered from the starting gate and from trail map practice', () => {
  const names = new Set();
  for (let i = 0; i < Ride.courses.length; i++) {
    Ride.setCourse(i);
    for (const f of Ride.forks)
      for (const d of [-1, 1]) {
        const r = Ride.route(f, d);
        names.add(r.name);
        const full = Ride.start('style', 'nova');
        trail(full, f, r);
        assert.equal(full.routes.length, Ride.forks.length);
        assert.ok(full.routes.includes(r.key));
        const drill = Ride.practice(Ride.branchLine(r.key).id, 'jett');
        trail(drill, f, r);
        assert.ok(drill.routeCleared);
        assert.deepEqual(Run.goals(i, [], drill).earned, []);
      }
  }
  assert.equal(names.size, Ride.forks.length * 2 * Ride.courses.length);
  assert.throws(() => Ride.branchLine(12), RangeError);
});
test('fork surfaces separate vertically and horizontally then rejoin with continuous slopes', () => {
  for (let i = 0; i < Ride.courses.length; i++) {
    Ride.setCourse(i);
    for (const f of Ride.forks) {
      const z = (f.start + f.end) / 2,
        sign = Ride.route(f, 1).high ? 1 : -1;
      assert.ok(Ride.surface(sign * 4, z) > Ride.surface(-sign * 4, z) + 3);
      if (f.id===1) {
        const dx=Ride.spread(5,z)+Ride.offset(5,z)-Ride.spread(-5,z)-Ride.offset(-5,z);
        assert.ok(Math.abs(dx)<1, 'the roof is directly above the tunnel');
        assert.ok(Ride.surface(sign*5,z)-Ride.surface(-sign*5,z)>14);
      } else assert.ok(Ride.offset(4, z) - Ride.offset(-4, z) > 16);
      for (const edge of [f.start, f.end]) {
        assert.ok(Math.abs(Ride.tangent(4, edge)) < 0.004);
        assert.equal(Ride.offset(4, edge), 0);
        assert.ok(Math.abs(Ride.grade(-5, edge - 0.01) - Ride.grade(-5, edge + 0.01)) < 0.002);
      }
    }
  }
});
test('turning into the divider cannot change route, earn gates or jump to the opposite side', () => {
  Ride.setCourse(0);
  const s = Ride.start('style');
  Object.assign(s, { x: 2, z: 266, v: 34 });
  while (s.z < 457) {
    Ride.tick(s, { ...Ride.empty(), x: -1 });
    assert.ok(s.x > 0);
  }
  assert.equal(s.gates, 0);
  assert.deepEqual(s.mastered, []);
  while (s.z < 480) Ride.tick(s, { ...Ride.empty(), x: -1 });
  assert.ok(s.x < 0);
  assert.equal(s.route, null);
});
test('high line grants no mastery on an empty jump or after a wipeout', () => {
  Ride.setCourse(0);
  for (const late of [false, true]) {
    const s = Ride.practice('fork0', 'nova');
    while (s.z < 395)
      Ride.tick(s, { ...Ride.empty(), x: s.air ? (late && s.airLength - s.air < 0.21 ? 1 : 0) : steer(s, -5) });
    assert.equal(s.bails, Number(late));
    assert.deepEqual(s.mastered, []);
  }
});
test('Fir Crest jump clears the rollers and keeps the advertised landing time', () => {
  Ride.setCourse(0);
  const s = Ride.practice('fork0', 'nova');
  let ticks = 0,
    duration = 0,
    largestChange = 0;
  for (let i = 0; i < 1600 && s.z < 395; i++) {
    Ride.tick(s, { ...Ride.empty(), x: steer(s, -5) });
    if (!s.air) {
      if (ticks) break;
      continue;
    }
    if (!ticks) duration = s.airLength;
    ticks++;
    assert.ok(s.h > 0);
    const u = s.air / duration;
    const t = duration * (u + 3.8 * u * u * (1 - u) * (1 - u) * (0.46 - u));
    const flatHeight = s.launchHeight + s.launchSpeed * t - 8 * t * t;
    largestChange = Math.max(largestChange, Math.abs(s.h - flatHeight));
  }
  assert.ok(duration > 1.81 && Math.abs(ticks / 120 - duration) < 1 / 120);
  assert.ok(largestChange > 0.1 && largestChange <= 1.45 + 1e-6);
  assert.equal(s.air, 0);
  assert.equal(s.h, 0);
});
test('rollers affect speed, different riders share the same coasting speed and use different poses', () => {
  Ride.setCourse(1);
  const at = (z, id = 'nova') => {
    const s = Ride.start('style', id);
    Object.assign(s, { z, v: 26 });
    for (let i = 0; i < 24; i++) Ride.tick(s, Ride.empty());
    return s;
  };
  const paths = [182, 198, 534, 770, 853, 1023, 1413].map((z) => at(z).v);
  assert.ok(Math.max(...paths) - Math.min(...paths) > 0.3);
  assert.equal(at(182, 'jett').v, at(182).v);
  const a = Rhythm.pose({ rider: 'nova', tuck: 1, salute: 0.37 }),
    b = Rhythm.pose({ rider: 'jett', tuck: 1, salute: 0.37 });
  assert.ok(a.top > b.top);
  assert.notDeepEqual(Rhythm.arm(a, 1), Rhythm.arm(b, 1));
});
test('eight-event career can be won by each rider with regular play and survives serialization', () => {
  for (const rider of Ride.roster.ids) {
    let history = [];
    for (const [round, e] of Cup.events.entries()) {
      Ride.setCourse(e.course);
      const s = Ride.start(e.mode, rider);
      s.round = round;
      assert.throws(() => Cup.accept(history, s), RangeError);
      // The new field contests the boost lanes. Take a pad line in races
      // and a rotating grab line in score events.
      const pads = Ride.features.filter(f => f.type === 'pad').sort((a,b) => a.z-b.z);
      while (!s.finish) {
        const next = pads.find(p => p.z >= s.z);
        const line = next && next.z - s.z < 80 ? next.x : 0;
        Ride.tick(s, {
          ...Ride.empty(),
          x: s.air ? 1 : e.mode === 'race' ? steer(s,line) : Math.abs(s.x) > 3 ? -Math.sign(s.x) : 0,
          y: s.air && s.airLength - s.air > 1 ? 1 : 0,
          grab: true,
          boost: true
        });
      }
      const draft = Cup.accept(history, s);
      assert.equal(history.length, round);
      assert.deepEqual(Cup.accept(history, s), draft);
      assert.throws(() => Cup.accept(draft, s), RangeError);
      assert.deepEqual(Run.goals(e.course, [], s).earned, []);
      history = Cup.restore(JSON.parse(JSON.stringify(draft)), rider);
      assert.equal(history.length, round + 1);
      if (e.mode === 'race') assert.equal(history.at(-1).order.indexOf(rider) + 1, s.place);
    }
    const table = Cup.standings(history, rider);
    assert.equal(table[0].name, rider);
    assert.equal(
      table.reduce((sum, row) => sum + row.total, 0),
      296
    );
    assert.deepEqual(Cup.restore(history, rider === 'nova' ? 'jett' : 'nova'), []);
    assert.deepEqual(Cup.restore([...history.slice(0, 2), { order: [], mark: 0 }], rider), history.slice(0, 2));
  }
});
test('recent finish breaks a points tie and trick targets are stable across retries', () => {
  const rival = Cup.rivals.slice(1);
  const order = Cup.standings(
    [{ order: ['nova', 'AZUL', ...rival] }, { order: ['AZUL', 'nova', ...rival] }],
    'nova'
  );
  assert.equal(order[0].total, order[1].total);
  assert.equal(order[0].name, 'AZUL');
  Ride.setCourse(0);
  const s = Ride.start('style', 'nova');
  Object.assign(s, { finish: true, round: 1, score: Math.max(...Cup.events[1].scores) });
  assert.equal(Cup.classify(s).order[0], 'nova');
  s.score--;
  assert.equal(Cup.classify(s).order[1], 'nova');
  s.online = true;
  assert.throws(() => Cup.classify(s));
});
test('frame pacing uses real elapsed time and recovers cautiously after a slowdown', () => {
  const m = Run.meter();
  let q = 1;
  function run(hz, n) {
    for (let i = 0; i < n; i++) q = Run.frame(m, 1 / hz, q);
  }
  run(60, 120);
  assert.deepEqual(Run.timing(m), { fps: 60, p95: 16.5 });
  run(5, 1);
  run(60, 120);
  assert.equal(q, 1);
  run(48, 12);
  assert.equal(q, 0.5);
  run(40, 45);
  assert.equal(q, 0);
  run(60, 320);
  assert.equal(q, 0);
  run(60, 235);
  assert.equal(q, 0.5);
  assert.ok(Run.timing(m).p95 > 20);
  run(60, 540);
  assert.equal(q, 1);
});

test('full quality records slow frames without triggering adaptive changes', () => {
  const m = Run.meter();
  for (let i = 0; i < 150; i++) assert.equal(Run.frame(m, 1 / 24, 1, true), 1);
  assert.equal(m.stalls, 150);
  assert.equal(m.debt, 0);
  assert.equal(Run.timing(m).fps, 24);
});

test('frame pacing isolates air and signature hitches without changing the quality policy', () => {
  const m = Run.meter();
  const base = Run.meter();
  for (let i = 0; i < 100; i++) {
    const s = { air: i < 30, sky: i < 20 ? 'gorge' : '', special: i < 4 ? i / 3 : 0 };
    const dt = i === 2 ? 0.047 : 1 / 60;
    assert.equal(Run.frame(m, dt, 1, false, s), Run.frame(base, dt, 1));
  }
  assert.equal(m.flight.samples, 20);
  assert.equal(m.signature.samples, 2);
  assert.equal(m.signature.stalls, 1);
  assert.equal(Run.timing(m.signature).p95, 47);
  assert.deepEqual(Run.timing(m), Run.timing(base));
});

test('frame meter isolates edge changes and the first 720 ms after a super on all courses', () => {
  const pack = require('../scripts/stress.cjs');
  const saved = Ride.course;
  try {
    for (let i = 0; i < Ride.courses.length; i++) {
      const replay = pack(Ride, i, true, true);
      const m = Run.meter(), hero = replay.hero;
      for (let j = 0; j < 324; j++) {
        replay.tick();
        replay.tick();
        Run.frame(m, 1 / 60, 1, true, hero);
      }
      replay.verify();
      assert.ok(m.carving.samples > 20);
      assert.ok(m.signature.samples > 20);
      assert.ok(m.touchdown.samples >= 38 && m.touchdown.samples <= 44);
      const count = m.touchdown.samples;
      hero.celebration = .7;
      hero.time += 5;
      Run.frame(m, .05, 1, true, hero);
      assert.equal(m.touchdown.samples, count);
      assert.equal(m.touchdown.stalls, 0);
    }
  } finally {
    Ride.setCourse(saved);
  }
});
