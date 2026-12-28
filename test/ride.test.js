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
  const rail = Ride.features.find(f => f.type === 'rail' && f.end - f.z > 50);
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
