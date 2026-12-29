'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Podium = require('../src/podium');
const Ride = require('../src/ride');
const Run = require('../src/run');
const Rhythm = require('../src/rhythm');

test('the ceremony names the winner and awards only the local finish', () => {
  for (const cup of [false, true]) {
    for (const n of [2, 3, 6]) {
      for (let player = 0; player < n; player++) {
        const entrants = Ride.roster.ids.slice(0, n).map((id, i) => ({
          me: i === player, name: Ride.roster.get(id).name
        }));
        assert.deepEqual(Podium.outcome(entrants.slice(0,3), cup), {
          title: entrants[0].name + (cup ? ' wins the Cup' : ' wins'),
          place: player < 3 ? player + 1 : 0,
          medal: ['Gold', 'Silver', 'Bronze'][player] || null
        });
      }
    }
  }
});

test('all eight podium gestures are distinct with finite wrist targets', () => {
  const poses = new Set();
  for (const rider of Ride.roster.ids) {
    const p = Rhythm.pose({ rider, celebrate: .93, finish: true }, 1.2);
    const hands = [-1, 1].flatMap(side => Rhythm.arm(p, side));
    assert.ok(hands.every(Number.isFinite));
    poses.add(JSON.stringify(hands));
  }
  assert.equal(poses.size, 8);
});

test('every new icy apex has a dry line, historic races keep their surface and elevation', () => {
  for (const [id, course] of Ride.courses.entries()) {
    Ride.setCourse(id);
    if (course.caverns) assert.equal(course.glaze.length,0);
    else assert.ok(course.glaze.length >= 6);
    for (const {side,apex} of course.glaze) {
      assert.equal(Ride.iceAt(side*4.35,apex), 1);
      assert.equal(Ride.iceAt(-side*4.35,apex), 0);
    }
    assert.equal(Math.round(course.v13Rise(Ride.length)-course.rise(Ride.length)),33);
    Ride.setCourse(id,'v13');
    for (const {side,apex} of course.glaze)
      assert.equal(Ride.iceAt(side*4.35,apex), 0);
  }
  Ride.setCourse(0);
});

test('packed rivals keep separate labels and reset for the next frame', () => {
  const boxes = [];
  for (let i = 0; i < 5; i++) {
    Rhythm.placeLabel(boxes,i,0,100,25+i,8+i);
    for (let j = 0; j < i; j++)
      assert.ok(Math.abs(boxes[j].y - boxes[i].y) >= boxes[j].h + boxes[i].h);
  }
  assert.equal(Rhythm.placeLabel(boxes,0,0,100,25,8),100);
  assert.equal(Rhythm.placeLabel(boxes,1,120,100,25,8),100);
});

test('repeated stalls accelerate Auto recovery without changing Full or isolated hitches', () => {
  const m = Run.meter();
  for (const dt of [.3, .016, .2, .2]) assert.equal(Run.frame(m,dt,1),1);
  assert.equal(Run.frame(m,.25,1),0);
  assert.equal(m.debt,15);
  assert.equal(Run.frame(m,.5,1,true),1);
});
