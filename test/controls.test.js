'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Ride = require('../src/ride');
const Run = require('../src/run');
const Pad = require('../src/pad');
const Rhythm = require('../src/rhythm');
const Challenges = require('../src/challenges');
const Ghost = require('../src/ghost');
const Locker = require('../src/locker');
const step = (s, keys = {}) => Ride.tick(s, { ...Ride.empty(), ...keys });

test('switching between WASD and arrows or Shift keys never drops a held action', () => {
  const keys = Run.keyHolds();
  for (const [action, alias] of [['ArrowLeft', 'KeyA'], ['ShiftLeft', 'ShiftRight']]) {
    assert.ok(keys.press(action, action));
    assert.ok(!keys.press(alias, action));
    assert.equal(keys.release(action), null);
    assert.ok(keys.has(action));
    assert.equal(keys.release(alias), action);
    assert.ok(!keys.has(action));
  }
  keys.press('Space', 'Space');
  keys.clear();
  assert.equal(keys.release('Space'), null);
});

test('a wavering stick cannot retrigger a flip or brake and a new pad starts neutral', () => {
  const device = { index: 0, id: 'pad', mapping: 'standard', axes: [0, 0], buttons: [] };
  let last;
  for (const [axis, command] of [[0.43, 0], [0.56, -1], [0.45, -1], [-0.45, 0], [-0.55, 1], [-0.44, 1]]) {
    device.axes[1] = axis;
    last = Pad.read([device], last);
    assert.equal(last.vertical, command);
  }
  assert.equal(Pad.read([{ ...device, id: 'other' }], last).vertical, 0);
});

test('keyboard overlap takes the latest edge and falls back on release', () => {
  const c = Run.inputClock();
  const tick = ms => { c.advance(ms); return c.read({}, false); };
  c.feed('ArrowLeft', true, 1);
  c.feed('ArrowRight', true, 12);
  c.feed('ArrowRight', false, 28);
  c.feed('ArrowLeft', false, 36);
  c.feed('Signature', true, 19);
  c.feed('Signature', false, 19);
  assert.equal(tick(8).x, -1);
  assert.equal(tick(16).x, 1);
  const overlap = tick(25);
  assert.ok(overlap.special && overlap.x === 1);
  const fallback = tick(33);
  assert.ok(!fallback.special && fallback.x === -1);
  assert.equal(tick(42).x, 0);
});

test('a sampled gamepad tap survives a no-tick frame without steering earlier simulation debt', () => {
  const c = Run.inputClock();
  const sample = (t, k) => c.poll({ ...Ride.empty(), ...k }, t);
  sample(100, { grab: true, x: 0.28 });
  sample(100, { x: 0.28 });
  c.advance(92);
  assert.deepEqual(c.read({}, false), Ride.empty());
  c.advance(100);
  assert.deepEqual(c.read({}, false), { ...Ride.empty(), grab: true, x: 0.28 });
  c.advance(109);
  assert.deepEqual(c.read({}, true), Ride.empty());
  for (const [x, output] of [[0.38, 0.38], [0.31, 0.31], [-0.31, 0], [-0.6, -0.6], [-0.26, 0]]) {
    sample(117, { x });
    c.advance(117);
    assert.equal(c.read({}, true).x, output);
  }
  sample(200, { jump: true, special: true, x: 1 });
  c.clear();
  c.advance(201);
  assert.deepEqual(c.read({}, false), Ride.empty());
});

test('trigger noise cannot repeatedly toggle boost, and reconnects start neutral', () => {
  const device = { index: 1, id: 'pad', mapping: 'standard', buttons: [], axes: [0, 0] };
  let last;
  for (const [value, boost] of [[0.28,false],[0.35,true],[0.29,true],[0.23,false],[0.3,false],[0.7,true]]) {
    device.buttons[7] = { value };
    last = Pad.read([device], last);
    assert.equal(last.boost, boost);
  }
  device.buttons[7].value = 0.30;
  assert.equal(Pad.read([{ ...device, index: 2 }], last).boost, false);
});

test('the same Pro line survives 60–240 Hz presentation and a 500 ms hitch', () => {
  function ride(hz, hitch) {
    const c = Run.inputClock();
    const s = Object.assign(Ride.start('style', 'nova'), { pro: true, z: 50, v: 26 });
    for (const [key, from, to] of [['Space', 1, 754], ['ArrowRight', 24, 708],
      ['ArrowDown', 214, 708], ['KeyX', 810, 1050], ['ArrowLeft', 3510, 3647]]) {
      c.feed(key, true, from);
      c.feed(key, false, to);
    }
    let prev = 0, remaining = 0, ticks = 0;
    const line = [];
    for (let i = 1; i <= 4 * hz; i++) {
      const ms = i * 1000 / hz;
      if (hitch && ms > 500 && ms < 1000) continue;
      const { steps, phase, deferred } = Run.schedule((ms - prev) / 1000 + remaining, Ride.dt);
      assert.ok(steps <= 12);
      prev = ms;
      remaining = phase + deferred;
      for (let j = steps - 1; j >= 0; j--) {
        c.advance(ms - 1000 * (remaining + j * Ride.dt));
        Ride.tick(s, c.read({}, s.air));
        ticks++;
        line.push([s.x, s.z, s.v, s.h, s.pitch, s.roll, s.score]);
      }
    }
    assert.equal(ticks, 480);
    assert.equal(s.bails, 0);
    assert.ok(s.score > 1500 && s.bestLayers >= 1);
    return line;
  }
  const expected = ride(60, false);
  for (const hz of [60, 90, 120, 144, 240])
    for (const hitch of [false, true]) assert.deepEqual(ride(hz, hitch), expected);
});

test('every rider changes edge and sheds lateral drift faster without raising top turn speed', () => {
  function response(id, oldControls, x) {
    const s = Object.assign(Ride.start('style', id), { oldControls, vx: 15.2 });
    let frames = 0;
    while (s.vx > (x ? 0 : 1.52) && frames++ < 45) step(s, { x });
    assert.ok(frames < 45);
    return frames;
  }
  for (const id of Ride.roster.ids) for (const x of [-1, 0])
    assert.ok(response(id, false, x) < response(id, true, x), id);
  for (const oldControls of [false, true]) {
    const s = Object.assign(Ride.start('style', 'nova'), { vx: -15.2, oldControls });
    step(s, { x: -1 });
    assert.equal(s.vx, -15.2);
  }
});

test('Pro separates winding from steering and braking, remembers a neutral release and accepts a live override', () => {
  for (const x of [-1, 1]) for (const y of [-1, 1]) {
    const s = Object.assign(Ride.start('style', 'nova'), { pro: true, z: 50, v: 26 });
    const straight = structuredClone(s);
    for (let i = 0; i < 90; i++) {
      step(s, { jump: true, x: i < 84 ? x : 0, y: i < 84 ? y : 0 });
      step(straight, { jump: true });
    }
    assert.equal(s.x, straight.x);
    assert.equal(s.v, straight.v);
    assert.equal(s.braking, 0);
    assert.ok(s.coilX * x > 0.9 && s.coilY * y > 0.9);
    assert.notEqual(Rhythm.pose(s).twist, Rhythm.pose(straight).twist);
    step(s);
    assert.ok(s.perfect && s.air);
    const override = structuredClone(s);
    step(override, { x: -x });
    assert.equal(override.spinDir, -x);
    assert.equal(override.pitch, 0);
    step(s);
    assert.equal(s.spinDir, x);
    assert.equal(s.flipDir, y);
    for (let i = 0; i < 120; i++) step(s);
    assert.deepEqual([s.spins, s.flips], [1, 1]);
  }
  const manual = Ride.start('style', 'nova');
  step(manual, { jump: true, x: 1, y: -1 });
  assert.ok(manual.vx > 0 && manual.braking > 0 && !manual.windY);
});

test('early Manual pop stays on the ramp and retains the intended turn through deferred takeoff', () => {
  for (const oldControls of [true, false]) {
    const s = Object.assign(Ride.start('style', 'nova'), { z: 57, v: 26, oldControls, windup: 1, prevJump: true });
    step(s, { x: -1 });
    for (let i = 0; i < 50; i++) step(s);
    assert.equal(s.launchFrom, oldControls ? 'flat' : 'ramp');
    assert.equal(s.spinDir, oldControls ? 0 : -1);
  }
});

test('Pro and alternate signatures round-trip in challenges, including the recorded pose', () => {
  for (const id of Ride.roster.ids) {
    const s = Object.assign(Ride.practice('sprint', id), { pro: true, gear: Locker.kit(id, { variation: 1 }) });
    const log = Challenges.begin(s);
    while (!s.finish && s.time < 20) {
      const k = { ...Ride.empty(), special: s.time < 0.03, jump: s.time > 3 && s.time < 3.65, x: s.time > 3.1 && s.time < 3.62 ? 1 : 0 };
      Challenges.input(log, k);
      Ride.tick(s, k);
    }
    const code = Challenges.encode(log);
    const header = Challenges.inspect(code);
    assert.ok(header.pro && !header.assist && header.variation === 1 && header.rider === id);
    const result = Challenges.resolve(code);
    assert.equal(result.score, s.score);
    assert.equal(result.time, s.time);
    assert.equal(Ghost.playback(result.track, 0.5).variation, 1);
    assert.notDeepEqual(Rhythm.signature(id, 0.4), Rhythm.signature(id, 0.4, 1));
    assert.deepEqual(Rhythm.signature(id, 1), Rhythm.signature(id, 1, 1));
    log.bytes[0] = 4;
    assert.throws(() => Challenges.inspect(Challenges.encode(log)));
  }
});

test('a second tap near the end of a turn can reverse the next rotation without a held repeat', () => {
  for (const axis of ['x', 'y']) for (const oldControls of [false, true]) {
    const s = Object.assign(Ride.start('style', 'nova'), { z: 70, v: 26, prevJump: true, windup: 1, oldControls });
    step(s);
    const next = axis === 'x' ? 70 : 96;
    for (let i = 0; i < 212; i++) step(s, { [axis]: i === 0 ? 1 : i === next ? -1 : 0 });
    assert.equal(s.spins + s.flips, oldControls ? 1 : 2);
    assert.equal(s.spinDir + s.flipDir, oldControls ? 1 : -1);
    assert.equal(s.bails, 0);
  }
});

test('catch animation levels the board without forgiving a late flip', () => {
  for (const late of [false, true]) {
    const s = Object.assign(Ride.start('style', 'nova'), { z: 70, v: 26, prevJump: true, windup: 1 });
    step(s);
    while (s.air && s.airLength - s.air > (late ? 0.6 : 0.76)) step(s);
    step(s, { y: 1 });
    let last;
    while (s.air && s.time < 4) {
      last = s.flip;
      step(s);
    }
    assert.equal(s.bails, Number(late));
    assert.equal(s.score === 0, late);
    if (!late) assert.ok(Math.abs(2 * Math.PI - last) < 0.08);
  }
});

test('a jump tapped just before touchdown waits through compression and fires once', () => {
  for (const assist of [false, true]) {
    const s = Object.assign(Ride.start('style', 'nova'), { assist, z: 69, v: 26 });
    while (!s.air && s.time < 1) step(s);
    while (s.air && s.airLength - s.air > 0.09) step(s);
    s.events.length = 0;
    step(s, { jump: true });
    for (let i = 0; i < 55; i++) step(s);
    assert.equal(s.events.filter(x => x === 'pop').length, 1);
    assert.ok(s.air && s.air < 0.3);
  }
});

test('six-rider combo payout and board reattachment are identical for alternate moves on all peaks', () => {
  const pack = require('../scripts/stress.cjs');
  for (const i of Ride.courses.keys()) {
    const run = variation => {
      const replay = pack(Ride, i);
      for (const s of replay.riders) s.gear = Locker.kit(s.rider, { variation });
      for (let j = 0; j < 648; j++) replay.tick();
      replay.verify();
      return replay.riders.map(s => {
        assert.ok(s.bestLayers >= 4 && s.comboBonus >= 4000 && s.linkedApex);
        return [s.score, s.comboBonus, s.time, s.x, s.z, s.v, s.surge, s.special];
      });
    };
    assert.deepEqual(run(0), run(1));
  }
  Ride.setCourse(0);
});

test('deliberate switches beat a steady tap rhythm and automatic grabs across every course', () => {
  for (const course of Ride.courses.keys()) {
    Ride.setCourse(course);
    const run = (interval, swap = false) => {
      const s = Ride.start('style', 'nova');
      s.assist = true;
      for (let i = 0; !s.finish && i < Ride.length * 120 / 18; i++)
        step(s, { grab: interval ? i % interval === 0 : !!s.air && (s.air < 0.03 || (swap && Ride.switchOpen(s))) });
      assert.ok(s.finish);
      return s;
    };
    const basic = run(0), switched = run(0, true);
    assert.ok(switched.score > basic.score && switched.time < basic.time);
    assert.equal(basic.rushes, 0);
    for (const ticks of [40, 70, 90, 120]) {
      const blind = run(ticks);
      assert.ok(blind.score < Run.targets[course].gold && blind.score < switched.score);
    }
  }
  Ride.setCourse(0);
});

test('a slow or lost room response preserves send cadence, pending start and stale-seat limits', async () => {
  const vm = require('node:vm'), fs = require('node:fs');
  let now = 0, delay, next, s, lastStatus;
  const events = [], replies = [true, false, false, true, true, true];
  const riders = [1, 2].map(id => ({ id, rider: 'nova', board: 6, variation: 1,
    x: 0, z: 30, v: 25, time: 1, spin: 0, flip: 0, h: 6, vy: 5, air: true, airTime: 0.6,
    airLength: 2.6, special: 0.32, moveDuration: 1.38 }));
  const create = vm.runInNewContext(fs.readFileSync(require.resolve('../src/online'), 'utf8') + '\nprivateRace', {
    Ride, Locker, performance: { now: () => now }, AbortSignal,
    async fetch(url, request) {
      events.push(JSON.parse(request.body).action);
      now += 100;
      if (!replies.shift()) throw Error('Lost reply');
      return { ok: true, json: async () => ({ course: 0, me: 1, players: structuredClone(riders), now,
        startAt: events.length > 1 ? 2000 : 0 }) };
    },
    setTimeout(cb, ms) { next = cb; delay = ms; },
    clearTimeout() {}
  });
  const room = create({ onLobby() {}, onStart(state) { s = state; }, onError: assert.fail, onConnection(msg) { lastStatus = msg; } });
  await room.enter('create', {});
  room.begin();
  await next();
  assert.match(lastStatus, /Reconnecting/);
  assert.equal(delay, 200);
  await next();
  assert.equal(delay, 400);
  await next();
  assert.equal(lastStatus, '');
  assert.equal(delay, 45);
  assert.deepEqual(events, ['create', 'start', 'start', 'start']);
  const peer = s.rivals[0];
  assert.deepEqual([peer.gear.variation, peer.gear.board], [1, 6]);
  s.time = 1.12;
  room.interpolate(1 / 60);
  assert.ok(peer.special > 0.32 && peer.h > 6 && peer.fresh);
  now += 650;
  s.time += 0.65;
  for (let i = 0; i < 60; i++) room.interpolate(1 / 60);
  assert.ok(!peer.fresh && peer.z <= 40 && peer.special < 1);
  Object.assign(riders[1], { time: 1.77, z: 47, h: 0, air: false, special: 0 });
  await next();
  room.interpolate(1 / 60);
  assert.ok(peer.fresh && peer.z > 40 && peer.z < 47);
  assert.equal(peer.h + peer.special, 0);
  riders[1].out = true;
  await next();
  assert.equal(s.field, 1);
  assert.equal(s.rivals.length, 0);
});
