'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Ride = require('../src/ride');
const Rhythm = require('../src/rhythm');
const Challenges = require('../src/challenges');
const Ghost = require('../src/ghost');

test('Arch requires full extension and pays once on a clean landing', () => {
  for (const [hold, fail, earned] of [[4,false,360],[.17,false,0],[4,true,0]]) {
    const s = Ride.practice('signature','cosmo'), k = Ride.empty();
    s.assist = false;
    let airborne = false;
    for (let i=0; i<750; i++) {
      k.arch = !!s.air && s.air < hold;
      if (fail && s.air && s.airLength-s.air < .14) k.y = 1;
      Ride.tick(s,k);
      if (s.air) {
        airborne = true;
        assert.equal(s.score,0);
      } else if (airborne) break;
    }
    assert.ok(airborne);
    assert.equal(s.arch,0);
    assert.equal(s.score,earned);
    assert.equal(s.arches,Number(!!earned));
    assert.equal(s.bails,Number(fail));
    if (earned) assert.match(s.note,/Arch/);
  }
});

test('the Arch input survives a challenge and a ghost without widening legacy frames', () => {
  const s = Ride.practice('carve','cosmo'), k = Ride.empty();
  s.assist = false;
  const log = Challenges.begin(s);
  assert.equal(log.bytes[0],25);
  let sample;
  while (!s.finish && log.ticks < Challenges.maxTicks) {
    k.arch = !!s.air;
    k.x = Ride.canCarve(s) ? 1 : 0;
    Challenges.input(log,k);
    Ride.tick(s,k);
    if (s.arch === 1) sample = s.time-.1;
  }
  assert.equal(log.bytes[0],25);
  const replay = Challenges.resolve(Challenges.encode(log));
  assert.equal(replay.time,s.time);
  assert.equal(replay.score,s.score);
  const pose = Ghost.playback(replay.track,sample);
  assert.equal(pose.arch,1);
  assert.equal(pose.hand,0);
  log.bytes[0] = 14;
  assert.throws(()=>Challenges.resolve(Challenges.encode(log)),/Invalid input/);
});

test('prior challenge links retain their finish time and new ones retain the chosen stance', () => {
  Ride.setCourse(1);
  // A sprint recorded directly by the 0.45.0 build.
  const old = Challenges.resolve('FgEAAhkJJ38JJ38B_38B_38B_38B9Q');
  assert.equal(Math.round(old.time * 120), 1088);
  assert.equal(Ghost.playback(old.track, 0).stance, 'goofy');
  for (const stance of ['regular','goofy']) {
    const s = Ride.practice('sprint','jett'), k = Ride.empty();
    s.stance = stance;
    const log = Challenges.begin(s);
    while (!s.finish && log.ticks < Challenges.maxTicks) {
      k.x = s.time < .32 ? -.8 : 0;
      k.boost = s.time < .65;
      Challenges.input(log,k);
      Ride.tick(s,k);
    }
    const replay = Challenges.resolve(Challenges.encode(log));
    assert.equal(replay.time,s.time);
    assert.equal(Ghost.playback(replay.track, 0).stance,stance);
  }
  Ride.setCourse(0);
});

test('Prism Funk keeps palms on the deck while the wave reaches the ankles', () => {
  const base = {rider:'cosmo',air:1,airLength:2.7,superMove:true,bigAir:true};
  const peaks = [];
  for (let i=24;i<73;i++) {
    const p = Rhythm.pose({...base,special:i/100});
    assert.equal(p.worm,1);
    assert.equal(p.move.rx,0);
    for (const d of [-1,1]) {
      const hand = Rhythm.arm(p,d);
      assert.ok(Math.abs(hand[1]-.108) < 1e-6 && Math.abs(hand[2]-.136*d) < 1e-6);
    }
    peaks.push(Rhythm.foot(p,1)[1]);
  }
  assert.ok(Math.max(...peaks)-Math.min(...peaks) > .38);
  assert.equal(Rhythm.pose({...base,special:1}).worm,0);
});

test('Disco Dip points twice and Arch keeps both boots fixed to the moving bindings', () => {
  const base = {rider:'cosmo',air:1,airLength:2.7,variation:1};
  for (const u of [.25,.43,.61]) {
    const p = Rhythm.pose({...base,special:u});
    assert.equal(p.disco,1);
    assert.equal(Rhythm.arm(p,1)[1] > 1.5,u !== .43);
    assert.equal(p.move.lift,0);
  }
  for (const rider of Ride.roster.ids) {
    const p = Rhythm.pose({...base,rider,arch:1});
    for (const d of [-1,1]) {
      const [,y,z] = Rhythm.foot(p,d);
      assert.ok(z > .5 && Math.abs(Math.hypot(y-p.move.y,z-p.move.z)-.138) < 1e-6);
    }
  }
});

test('full charge pulses in each rider’s colours and respects reduced motion', () => {
  const colors = new Set();
  for (const rider of Ride.roster.ids) {
    const s = {rider,superPower:100,time:0}, trail = {};
    assert.ok(Rhythm.riderTrail(s,trail));
    colors.add(trail.colors.join());
    const width = trail.width;
    s.time = .2;
    Rhythm.riderTrail(s,trail);
    assert.ok(trail.width > width);
    s.reduced = true;
    assert.equal(Rhythm.riderTrail(s,trail),false);
  }
  assert.equal(colors.size,8);
});

test('Cosmo leads a six-person super, switch and landing on every course', () => {
  const pack = require('../scripts/stress.cjs');
  for (const id of Ride.courses.keys()) {
    const flight = pack(Ride,id,true,true,'cosmo');
    assert.equal(flight.hero.rider,'cosmo');
    for (let i=0;i<648;i++) flight.tick();
    assert.equal(flight.verify(),6);
  }
});
