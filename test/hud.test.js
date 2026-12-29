'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Ride = require('../src/ride');
const Run = require('../src/run');

test('combo strip follows gameplay, including edge bonuses and paused links during a press', () => {
  const rider = { link: Ride.linkDuration + .42, butter: false, butterLeft: Ride.pressDuration };
  assert.equal(Run.comboLife(rider, Ride), 1);
  rider.link = Ride.linkDuration / 4;
  assert.equal(Run.comboLife(rider, Ride), .25);
  rider.butter = true;
  rider.butterLeft /= 2;
  assert.equal(Run.comboLife(rider, Ride), .5);
  rider.butter = false;
  assert.equal(Run.comboLife(rider, Ride), .25);
  rider.link = 0;
  assert.equal(Run.comboLife(rider, Ride), 0);
});

test('switching off point pop-ups preserves boost, hazards and timing feedback', () => {
  for (const text of ['+2,750  /  ×2 chain  /  Boost earned', '+40  /  Repeat', '+9,200', '+4000  ·  Apex'])
    assert.equal(Run.pointsPopup(text), true, text);
  for (const text of ['+8 boost', 'Go earlier or find a pink lip', 'Boost onto the orange jump', 'Speed lost', ''])
    assert.equal(Run.pointsPopup(text), false, text);
});

test('new HUD preferences persist and legacy profiles retain compact defaults', () => {
  const settings = { showSpeed: true, showCombo: true, touchOpacity: 50, hudLayout: 'standard' };
  const loaded = { ...settings };
  assert.ok(Ride.roster.restoreProfile(loaded, { hudLayout: 'focus' }));
  assert.deepEqual(loaded, { ...settings, hudLayout: 'focus' });
  const custom = { ...settings, touchOpacity: 30, showCombo: false, showSpeed: false };
  assert.ok(Ride.roster.restoreProfile(loaded, JSON.parse(JSON.stringify(custom))));
  assert.deepEqual(loaded, custom);
});
