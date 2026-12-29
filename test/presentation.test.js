'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Ride = require('../src/ride.js');
const Run = require('../src/run.js');
const RidePad = require('../src/pad.js');

test('empty slots, detached devices and unsupported layouts are skipped, Y points up and triggers remain distinct', () => {
  const device = { connected: true, mapping: 'standard', axes: [0.18, -0.6], buttons: [] };
  const pads = [null, { ...device, connected: false }, { ...device, mapping: '' }, device];
  assert.equal(RidePad.read(pads.slice(0, 3)), null);
  const pad = RidePad.read(pads);
  assert.equal(pad.x, 0);
  assert.ok(Math.abs(pad.y - 0.5) < 1e-6);
  device.buttons[6] = { value: 1 };
  device.buttons[14] = { pressed: true };
  assert.equal(RidePad.read(pads).boost, false);
  assert.equal(RidePad.read(pads).nav, 'previous');
  device.buttons[7] = { value: 0.4 };
  device.buttons[3] = { pressed: true };
  assert.ok(RidePad.read(pads).boost);
  assert.equal(RidePad.read(pads).nav, 'retry');
  device.connected = false;
  assert.equal(RidePad.read(pads), null);
});

test('one rumble effect per frame with a graceful fallback when no actuator exists', () => {
  const calls = [],
    pad = { device: { vibrationActuator: { playEffect: (...args) => calls.push(args) } } };
  RidePad.feedback(null, ['bank']);
  RidePad.feedback({ device: {} }, ['land']);
  RidePad.feedback(pad, ['bank', 'snap', 'rush']);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], 'dual-rumble');
  assert.equal(calls[0][1].duration, 160);
  pad.device.vibrationActuator.playEffect = () => {
    throw new Error('Device unavailable');
  };
  RidePad.feedback(pad, ['bail']);
});

test('rendering crosses the spin seam by the short arc without modifying physics or rival state', () => {
  const s = Ride.start();
  s.spin = 2 * Math.PI - 0.1;
  const previous = Run.capture(s);
  Ride.tick(s, Ride.empty());
  s.spin = 0.1;
  const current = structuredClone(s);
  const pose = Run.present(previous, s, 0.5);
  assert.ok(Math.abs(pose.spin - 2 * Math.PI) < 1e-7);
  assert.equal(pose.z, s.z / 2);
  assert.equal(pose.rivals[0].z, s.rivals[0].z / 2);
  assert.deepEqual(s, current);
  s.online = true;
  assert.equal(Run.present(previous, s, 0.5).rivals, s.rivals);
});

test('60, 90 and 144 Hz frame schedules agree after 1200 fixed ticks', () => {
  const results = [60, 90, 144].map((hz) => {
    const s = Ride.start();
    let prior,
      tick = 0;
    for (let i = 1; i <= hz * 10; i++) {
      const target = (i * 120) / hz;
      while (tick < Math.floor(target)) {
        prior = Run.capture(s, prior);
        Ride.tick(s, { ...Ride.empty(), x: s.air ? 1 : 0, grab: true });
        tick++;
      }
      const view = Run.present(prior, s, target - tick);
      assert.ok(view.z >= (prior?.z ?? 0) && view.z <= s.z);
    }
    return s;
  });
  assert.deepEqual(results[0], results[1]);
  assert.deepEqual(results[1], results[2]);
});
test('mountain stamps bank once on a local finish and respect game mode', () => {
  const s = Ride.start('style');
  s.activeRide = true;
  s.maxCombo = 3;
  s.rushes = 1;
  assert.deepEqual(Run.goals(0, [], s).saved, []);
  s.finish = true;
  const first = Run.goals(0, [], s);
  assert.deepEqual(first.saved, ['chain', 'rush']);
  assert.match(first.hint, /Race/);
  assert.equal(Run.goals(0, first.saved, s).earned.length, 0);
  s.mode = 'race';
  assert.equal(Run.goals(0, first.saved, s).saved.length, 3);
  s.online = true;
  assert.deepEqual(Run.goals(0, [], s).saved, []);
  s.online = false;
  s.pads = 2;
  assert.match(Run.goals(1, [], s).hint, /2\/3/);
  assert.equal(new Set([0, 1, 2].map((i) => Run.goals(i).hint)).size, 3);
});

test('platinum leaves gold career progress intact and the HUD points to the next award', () => {
  assert.equal(Run.medal(5999).target, 'Bronze 6K');
  assert.equal(Run.medal(6000).title, 'Bronze run');
  assert.equal(Run.medal(12000).title, 'Silver run');
  assert.equal(Run.medal(44999).gold, false);
  assert.deepEqual(Run.medal(45000), { gold: true, target: 'Platinum 120K', title: 'Gold run' });
  assert.deepEqual(Run.medal(120000), { gold: true, target: 'Platinum', title: 'Platinum run' });
});

test('reused display poses follow fresh physics, changing seats and online riders', () => {
  const buffer = {};
  for (const rider of ['nova', 'rook']) {
    const s = Ride.start('race', rider);
    let last;
    for (let i = 0; i < 240; i++) {
      const prior = Run.capture(s);
      Ride.tick(s, {...Ride.empty(), x: i%60 < 30 ? 1 : -1});
      if (i === 40) s.ghost = { rider: 'jett' };
      if (i === 50) delete s.ghost;
      if (i === 120) s.online = true;
      const snapshot = Run.present(prior,s,.5);
      const view = Run.present(prior,s,.5,buffer);
      if (last) assert.equal(last,view);
      last = view;
      assert.equal(view.ghost,s.ghost);
      if (s.online) assert.equal(view.rivals,s.rivals);
      for (const key of Object.keys(snapshot)) if (key !== 'rivals') assert.equal(view[key],snapshot[key]);
      snapshot.rivals.forEach((r,index) => {
        for (const key of Object.keys(r)) assert.equal(view.rivals[index][key],r[key]);
      });
    }
  }
});
