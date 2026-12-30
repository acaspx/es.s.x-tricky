'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Ride = require('../src/ride');
const Cup = require('../src/cup');
const Run = require('../src/run');
const Locker = require('../src/locker');
const Challenges = require('../src/challenges');

function step(s, keys = {}) {
  Ride.tick(s, { ...Ride.empty(), ...keys });
}
function until(s, done, keys = () => ({})) {
  for (let i = 0; i < 3000 && !done(s) && !s.finish; i++) step(s, keys(s, i));
  assert.ok(done(s), [s.course, s.z, s.notice, s.note, s.lineMask].join(' / '));
}
const early = (s) => s.air > 0 && s.air < 0.04;
test('Apex needs height and a clean landing, boosts for free and yields to braking', () => {
  Ride.setCourse(0);
  for (const rider of Ride.roster.ids)
    for (const assist of [true, false]) {
      const s = Ride.practice('signature', rider);
      s.assist = assist;
      until(s, (s) => s.air);
      step(s, { special: true });
      assert.ok(s.bigAir && s.signature);
      assert.equal(s.stylePower, 0);
      until(s, (s) => s.special === 1);
      assert.equal(s.surge + s.score + s.bigLandings, 0);
      until(s, (s) => !s.air);
      assert.equal(s.bigLandings, 1);
      assert.equal(s.surge, 3.2);
      assert.ok(s.v >= 40 && s.score >= 4000);
      const charge = s.charge;
      step(s);
      assert.ok(s.boost && s.v > 40);
      assert.equal(s.charge, charge);
      step(s, { y: -1 });
      assert.equal(s.surge, 0);
    }
});
test('a later request still lands the normal signature and a bail forfeits Apex', () => {
  Ride.setCourse(0);
  const standard = Ride.practice('signature', 'nova');
  standard.assist = false;
  until(standard, (s) => s.air && s.airLength - s.air < 1.5);
  step(standard, { special: true });
  assert.ok(standard.signature && !standard.bigAir);
  until(standard, (s) => !s.air);
  assert.equal(standard.specials, 1);
  assert.ok(standard.score > 0 && !standard.surge);
  Ride.setCourse(3);
  const s = Object.assign(Ride.start('style', 'nova'), {
    z: 1508,
    x: 5,
    v: 14,
    stylePower: 100,
    assist: false
  });
  until(
    s,
    (s) => s.bigAir,
    (s) => ({ y: s.air ? 0 : -1, special: !!s.air })
  );
  until(s, (s) => s.bails);
  assert.equal(s.specials + s.score + s.surge + s.bigLandings, 0);
});
test('career gear is rider-specific and each saved result counts exactly once', () => {
  const best = { titles: {}, seasons: {}, raceWins: {} };
  const names = new Set();
  for (const rider of Ride.roster.ids) {
    assert.ok(Locker.rewards(rider, best).every((item) => !item.open));
    assert.equal(Locker.kit(rider, { coat: 6, board: 5 }, 5).coat, 0);
    for (const series of ['style', 'speed', 'peak']) {
      const key = Cup.key(rider, series);
      best.seasons[key] = [];
      for (const [round, e] of Cup.series[series].events.entries()) {
        Ride.setCourse(e.course);
        const s = Object.assign(Ride.start(e.mode, rider), {
          series,
          round,
          finish: true,
          score: 100000,
          place: 1,
          time: 55
        });
        const saved = Cup.accept(best.seasons[key], s);
        assert.ok(Cup.save(best, s, saved));
        assert.equal(Cup.save(best, s, saved), false);
        assert.equal(Cup.restore(best.seasons[key], rider, series).length, round + 1);
        const prizes = Locker.rewards(rider, best);
        if (series === 'speed') {
          assert.equal(prizes[0].open, true);
          assert.equal(prizes[1].open, true); // earned at the Freestyle halfway mark
        }
      }
      assert.equal(best.titles[key], 1);
    }
    assert.equal(best.raceWins[rider], 8);
    assert.equal(Locker.rewards(rider, best)[5].open, false);
    Locker.recordMastery(best, { finish: true, rider, course: 1, mastered: [1, 3], bestLayers: 3, linkedApex: 1 });
    const items = Locker.rewards(rider, best);
    assert.deepEqual(items.slice(6).map(item => [item.name,item.open]),[
      ['Northstar',false],['Polar flare',false],['Goldwing',false]
    ]);
    for (const item of items.slice(0,6)) {
      assert.ok(item.open);
      names.add(item.name);
      const choices = { [item.slot]: item.value };
      const kit = Locker.kit(rider, choices, 0, items);
      assert.equal(kit[item.slot + 'Name'], item.name);
      assert.deepEqual(Locker.remoteKit({ rider, ...choices }), kit);
    }
  }
  assert.equal(names.size, 48);
});
test('the same 40 ms steering tap moves the board equally through a 100 ms stall', () => {
  Ride.setCourse(0);
  const ride = (stall) => {
    const clock = Run.inputClock(),
      s = Ride.start('style', 'nova');
    clock.feed('ArrowRight', true, 20);
    clock.feed('ArrowRight', false, 60);
    let tick = 0;
    for (let frame = stall ? 6 : 1; frame <= 30; frame++) {
      const ms = (frame * 1000) / 60;
      while (tick < frame * 2) {
        clock.advance(ms - ((frame * 2 - ++tick) * 1000) / 120);
        step(s, { x: Number(clock.down('ArrowRight')) });
      }
    }
    return s.x;
  };
  assert.equal(ride(true), ride(false));
  assert.ok(ride(true) > 0);
  const clock = Run.inputClock();
  clock.feed('Space', true, 1);
  clock.feed('Space', false, 2);
  clock.advance(8);
  assert.ok(clock.down('Space'));
  clock.advance(16);
  assert.ok(!clock.down('Space'));
});
test('the Pine Falls bypass earns no crossing and a boosted Whiteout cue survives a scoring jump', () => {
  Ride.setCourse(0);
  const s = Ride.practice('gap', 'nova');
  s.assist = true;
  until(
    s,
    (s) => s.finish,
    (s, i) => ({ x: i < 33 ? 1 : 0, grab: early(s) })
  );
  assert.equal(s.gaps + s.gapTricks, 0);
  Ride.setCourse(3);
  const w = Object.assign(Ride.start('style', 'nova'), { z: 1460, v: 43, air: 1.2, flash: 0.8 });
  assert.equal(Ride.warning(w).name, 'Last Light');
});
test('all fifteen upper objectives can be earned with actual board contacts and controls', () => {
  function approach(z, x = 0, v = 26) {
    return Object.assign(Ride.start('style', 'nova'), { z, x, v, assist: true, charge: 80 });
  }
  function earn(s, n, keys) {
    const line = Ride.courses[s.course].lines[n];
    until(s, (s) => s.lineMask & (1 << n), keys);
    assert.equal(s.lineAward, line);
  }
  Ride.setCourse(0);
  const carve = (s) => ({ grab: early(s), x: Ride.canCarve(s) ? 1 : 0 });
  earn(approach(18), 0, carve);
  earn(approach(533, -5.8), 1, carve);
  earn(approach(765), 2, carve);
  Ride.setCourse(1);
  earn(approach(110, 5.2), 0, s => ({x:s.time < .1 ? .35 : 0}));
  const [a, b] = Ride.forks[0].gates;
  earn(approach(243, a.x), 1, (s) => ({
    x: Ride.clamp(((s.z < a.z ? a : b).x - s.x - s.vx * 0.08) / 2, -1, 1)
  }));
  earn(approach(765), 2, (s) => ({ boost: true, grab: early(s) }));
  Ride.setCourse(2);
  for (const [i, z] of [149, 388, 1122].entries()) {
    const rail = Ride.features.find((f) => f.type === 'rail' && f.z === z);
    earn(approach(z - 14, rail.x), i, (s) =>
      s.rail ? { x: s.press ? 0 : -1, jump: !!s.press } : { grab: early(s) }
    );
  }
  Ride.setCourse(3);
  earn(approach(18), 0, (s) => ({ grab: early(s) || Ride.switchOpen(s) }));
  earn(approach(765), 1, (s) => ({ grab: early(s) }));
  const [, ice, last] = Ride.courses[3].gaps;
  earn(approach(ice.start - 20, ice.x), 2, (s) => ({
    x: s.gaps && !s.air && s.x < last.x - 0.6 ? 1 : 0,
    jump: s.z > last.start - 4 && s.z < last.start - 2,
    grab: early(s)
  }));
  Ride.setCourse(4);
  earn(approach(18), 0, carve);
  earn(approach(461, 5), 1, s => ({x:s.rail ? 1 : 0}));
  earn(approach(765), 2, (s) => ({ grab: early(s) }));
});
test('legacy Prism Skyline replay still completes', () => {
  Ride.setCourse(2);
  const c = Challenges.resolve('AgIFAQAJDQABDX8B_38Bd38RBH8B8Q');
  assert.equal(c.id, 'sky');
});

test('each reel lands the selected signature and inspecting all six styles never equips a locked board', () => {
  const film = require('../src/showcase');
  const best = {
    medals: { nova: ['Rush'] },
    gear: { nova: { coat: 1, board: 1 } },
    raceWins: {},
    titles: {}
  };
  const original = structuredClone(best);
  for (const [i] of Ride.courses.entries()) {
    Ride.setCourse(i);
    let trajectory;
    for (const id of Ride.roster.ids) {
      const list = Locker.catalogue(id, best);
      assert.equal(list.length, 9);
      assert.equal(list.filter((b) => b.open).length, id === 'nova' ? 2 : 1);
      assert.equal(list.find((b) => b.equipped).value, id === 'nova' ? 1 : 0);
      assert.deepEqual(
        list.map((b) => b.kit.board),
        [0, 1, 2, 3, 4, 5, 6, 7, 8]
      );
      const superClip = film.clip(Ride, id, true);
      assert.ok(superClip.some(f => f.superMove && f.special >= .99));
      assert.equal(superClip.at(-1).apex, 1);
      const clip = film.clip(Ride, id);
      assert.ok(clip.some((f) => f.bigAir && f.special > 0.4 && f.special < 0.6));
      assert.equal(clip.at(-1).apex, 1);
      for (const tree of Ride.courses[i].trees) {
        if (tree.z > clip.at(-1).z + 5) break;
        for (const f of clip) if (Math.abs(tree.z - f.z) <= 5)
          assert.ok(Math.abs(tree.x - f.x) > 2.5, id + ' clears the runout camera ' + [i, f.x, f.z, tree.x]);
      }
      // The menu can share practice state only while the selected rig
      // and its chosen move are the sole differences between riders.
      const path = clip.map(({rider, ...pose}) => pose);
      if (trajectory) assert.deepEqual(path, trajectory);
      else trajectory = path;
      assert.equal(Ride.course, i);
    }
  }
  assert.deepEqual(best, original);
});
test('a guest entering from Whiteout uses the host terrain, warnings and remote prize board', async () => {
  const vm = require('node:vm'),
    fs = require('node:fs');
  Ride.setCourse(3);
  const info = {
    me: 2,
    course: 0,
    startAt: 5000,
    now: 0,
    players: [
      { id: 1, rider: 'nova', board: 5, coat: 6 },
      { id: 2, rider: 'jett' }
    ]
  };
  const make = vm.runInNewContext(
    fs.readFileSync(require.resolve('../src/online'), 'utf8') + '\nprivateRace',
    {
      Ride,
      Locker,
      performance,
      AbortSignal,
      fetch: async () => ({ ok: true, json: async () => info }),
      setTimeout: () => 0,
      clearTimeout() {}
    }
  );
  let guest;
  const room = make({
    onStart: (s) => {
      guest = s;
    },
    onError: assert.fail
  });
  await room.enter('join', {});
  assert.equal(guest.course, 0);
  assert.equal(Ride.course, 0);
  assert.equal(guest.rivals[0].gear.boardName, 'Pulsar');
  guest.z = 741;
  assert.equal(Ride.warning(guest).name, 'Pine Falls');
  room.close();
});

test('route prompts never lose to rewards, coaching, rivals or Focus mode', () => {
  const cues = { goal: 'Take the rail', prize: 'Summit +350', guidance: 'Two gates', taunt: 'Catch me!' };
  assert.equal(Run.navigation(cues), cues.prize);
  assert.equal(Run.navigation({ ...cues, nextFork: {} }), '');
  assert.equal(Run.navigation({ ...cues, focus: true }), '');
  assert.equal(Run.navigation({ ...cues, warning: 'Boost!', focus: true, nextFork: {} }), 'Boost!');
});
test('landing display keeps points and important bail messages in every layout', () => {
  assert.equal(Run.landingDetail('+4000 / Apex / ×4', false), '+4000  ·  Apex');
  assert.equal(Run.landingDetail('+4000 / Apex / ×4', true), '+4000');
  assert.equal(Run.landingDetail('Release sooner', true), 'Release sooner');
  assert.equal(Run.landingDetail('+1300 / ×2', false), '+1300');
  assert.equal(Run.landingDetail(undefined, false), '');
});

test('all six riders can share the gorge and see the lane and Apex rewards together', () => {
  const pack = require('../scripts/stress.cjs');
  const initial = Ride.course;
  try {
    for (const [i] of Ride.courses.entries()) {
      const replay = pack(Ride, i);
      assert.throws(replay.verify, /Incomplete/);
      let peak = 0;
      const landed = new Set();
      for (let tick = 0; tick < 648; tick++) {
        replay.tick();
        for (const s of replay.riders) {
          peak = Math.max(peak, s.h);
          if (s.bigLandings && !landed.has(s)) {
            landed.add(s);
            assert.match(s.notice, /APEX/);
            assert.match(Run.landingDetail(s.note, false), /3.2 s free boost · (Speed|Style)/);
            assert.equal(s.surge, 3.2);
            assert.ok(s.v >= 40);
          }
        }
      }
      assert.ok(peak > 25);
      assert.equal(landed.size, 6);
      assert.equal(replay.verify(), 6);
    }
  } finally {
    Ride.setCourse(initial);
  }
});

test('loading a broken profile cannot partially replace an existing career', () => {
  const saved = { records: { 0: { time: 54 } }, rider: 'mika', gear: {}, medals: {}, stamps: {} };
  for (const invalid of [null, [], { gear: null }, { medals: { nova: 2 } }, { stamps: { 0: {} } }, { pace: 0 }]) {
    const profile = structuredClone(saved);
    assert.equal(Ride.roster.restoreProfile(profile, invalid), false);
    assert.deepEqual(profile, saved);
  }
  const restored = { records: {}, medals: {}, gear: {}, stamps: {} };
  assert.equal(Ride.roster.restoreProfile(restored, saved), true);
  assert.deepEqual(restored, saved);
});

test('seat changes retain the remaining opponent and stop stale draft effects', async () => {
  const vm = require('node:vm'), fs = require('node:fs');
  let now = 1000, poll, guest;
  const seat = (id, rider) => ({
    id, rider, z: 20 + id, time: 1, x: 0, h: 4, v: 24,
    spin: 0, flip: 0, air: true, airTime: 0.5, airLength: 2, special: 0.35
  });
  const info = {
    me: 1, course: 0, startAt: 5000, now,
    players: [seat(1, 'nova'), seat(2, 'mika'), seat(3, 'rook')]
  };
  const make = vm.runInNewContext(
    fs.readFileSync(require.resolve('../src/online'), 'utf8') + '\nprivateRace',
    {
      Ride, Locker, performance: { now: () => now }, AbortSignal,
      fetch: async () => ({ ok: true, json: async () => structuredClone(info) }),
      setTimeout(cb) { poll = cb; return 1; },
      clearTimeout() {}
    }
  );
  const room = make({ onStart(s) { guest = s; }, onError: assert.fail, onConnection() {} });
  await room.enter('join', {});
  const field = guest.rivals, remaining = field[1];
  guest.time = 1;
  room.interpolate(1 / 60);
  assert.equal(guest.rivals, field);
  assert.equal(remaining.fresh, true);
  now += 600;
  room.interpolate(1 / 60);
  assert.equal(remaining.fresh, false);
  info.players[1].out = true;
  await poll();
  room.interpolate(1 / 60);
  assert.equal(guest.rivals.length, 1);
  assert.equal(guest.rivals[0], remaining);
  assert.equal(remaining.fresh, true);
  room.close();
});
