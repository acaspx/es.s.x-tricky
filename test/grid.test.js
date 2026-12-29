'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Ride = require('../src/ride');
const Run = require('../src/run');
const Festival = require('../src/festival');
const Rhythm = require('../src/rhythm');
const Ghost = require('../src/ghost');
const pack = require('../scripts/stress.cjs');
const ids = Ride.roster.ids;
const tick = (s, k) => Ride.tick(s, { ...Ride.empty(), ...k });
function until(s, condition) {
  for (let i = 0; i < 1500 && !condition(s); i++) tick(s);
  assert.ok(condition(s));
}

test('scouting both shots never moves the field or clock, and the launch position stays in the lane', () => {
  for (const [i, course] of Ride.courses.entries()) {
    Ride.setCourse(i);
    const s = Ride.start('race', 'nova');
    const before = JSON.stringify(s), frame = Run.grid(s);
    for (const count of [Run.introSeconds, 7, 6, 5]) {
      Run.stage(frame, count, -1, .1, course);
      assert.equal(frame.flyover, count >= 7 ? 1 : 2);
      assert.equal(frame.rivals.length, 0);
      if (frame.flyover === 2) assert.ok(Math.abs(frame.z - course.park.drops[0].start) <= 24);
      else assert.ok(frame.z > 0 && frame.z < 60);
      Festival.startingGate(frame, () => assert.fail('gate in flyover'));
    }
    for (const dir of [-1, 1]) {
      for (let n = 0; n < 12; n++) Run.stage(frame, 4 - n / 10, dir, .1, course);
      assert.ok(Math.abs(frame.x - dir * .45) < .001);
      assert.ok(dir * frame.lean > .5);
      assert.equal(frame.z, 0);
      assert.equal(frame.rivals.length, 5);
    }
    assert.equal(JSON.stringify(s), before);
    s.gate = true;
    s.startLanes = frame.startLanes;
    assert.deepEqual([8, 4, 3, 2, 1, 0].map(t => Run.signal(s,t)), ['', '', '3', '2', '1', 'Go']);
    const countBoxes = pose => {
      let n = 0;
      Festival.startingGate(pose, (...args) => { n++; assert.ok(args.every(Number.isFinite)); });
      return n;
    };
    assert.equal(countBoxes(frame), 96);
    s.time = .16;
    assert.equal(countBoxes(s), 48);
    s.z = 4.1;
    assert.equal(countBoxes(s), 0);
  }
  Ride.setCourse(0);
});

test('saving a charge rewards varied scored moves, respects old rules, and spending early uses the equipped signature', () => {
  const landing = (lastTrick = '', singleMeter = false, roll = 0) => {
    const s = Object.assign(Ride.start('style', 'jett'), {
      air: .999, airLength: 1, launchHeight: 0, launchSpeed: 8, h: .1,
      spinDir: 1, spins: 1, chain: 1, stylePower: 100, link: 2, lastTrick, singleMeter, roll
    });
    tick(s);
    return s;
  };
  const banked = landing();
  assert.ok(banked.superPower > 0);
  assert.equal(landing(banked.lastTrick).superPower, 0);
  assert.equal(landing('', true).superPower, 0);
  assert.equal(landing('', false, .3).superPower, 0);
  const s = Ride.practice('signature', 'rook');
  s.gear = { variation: 1 };
  s.superPower = 68;
  until(s, a => a.z >= 56);
  tick(s, { special: true });
  until(s, a => a.signature);
  assert.equal(Ride.names(s), 'AVALANCHE');
  assert.equal(s.superPower + s.stylePower, 0);
  assert.equal(s.superMove, false);
});

test('an early flat command or a late jump command saves both bars', () => {
  const s = Ride.practice('super', 'vesper');
  tick(s, { special: true });
  assert.equal(s.signatureQueue, 0);
  until(s, a => a.air > .96);
  tick(s, { special: true });
  assert.equal(s.superPower + s.stylePower, 200);
  assert.equal(s.signature, false);
  assert.ok(!s.events.includes('super'));
});

test('all 35 rider and course combinations spend once and land clean in both control modes', () => {
  for (const i of Ride.courses.keys()) {
    Ride.setCourse(i);
    for (const id of ids) for (const assist of [false, true]) {
      const s = Ride.practice('super', id);
      s.assist = assist;
      until(s, a => a.z >= 56);
      tick(s, { special: true });
      until(s, a => a.special >= .35);
      assert.ok(s.superMove && s.bigAir && s.signature);
      assert.equal(s.stylePower + s.superPower, 0);
      assert.equal(s.supers + s.score, 0);
      assert.equal(Ride.names(s), Ride.roster.get(id).superMove.name.toUpperCase());
      until(s, a => !a.air);
      assert.equal(s.events.filter(e => e === 'super').length, 1);
      assert.ok(s.score >= 9600 && s.surge >= 4.99);
      assert.equal(s.supers, 1);
      assert.equal(s.specials, 1);
      assert.ok(!s.superMove && !s.signature && !s.bails);
    }
  }
  Ride.setCourse(0);
});

test('emotes, board paths and cues are distinct, finite and return to neutral', () => {
  const hands = new Set(), decks = new Set(), sounds = new Set();
  for (const id of ids) {
    const sample = [];
    for (let i = 0; i <= 100; i++) {
      const special = i / 100;
      const p = Rhythm.pose({ rider:id, special, superMove:true, air:1, bigAir:true });
      const arms = [...Rhythm.arm(p, -1), ...Rhythm.arm(p, 1)];
      assert.ok(arms.every(Number.isFinite));
      assert.ok(Object.values(p.move).every(Number.isFinite));
      if (i === 15) hands.add(arms.map(n => n.toFixed(2)).join(','));
      sample.push(p.move);
    }
    assert.deepEqual(sample[0], sample.at(-1));
    decks.add(JSON.stringify(sample));
    const cue = fs.readFileSync(require.resolve('../assets/supers/' + id + '.mp3'));
    assert.ok(cue.length > 3000);
    sounds.add(cue.toString('base64'));
  }
  assert.deepEqual([hands.size, decks.size, sounds.size], [7,7,7]);
});

test('ghost super flag does not alias jump duration, direction or a regular signature', () => {
  for (const superMove of [true, false]) {
    const s = Object.assign(Ride.start('race', 'riff'), {
      air: .8, special: .42, airLength: 3.78, bigAir: true, superMove, corkDir: -1, tweak: 1
    });
    const track = Ghost.begin(s);
    s.time = 1/12;
    Ghost.record(track, s);
    assert.ok(Ghost.valid(track) && track.expression.every(Number.isSafeInteger));
    const frame = Ghost.playback(track, .06);
    assert.equal(frame.superMove, superMove);
    assert.equal(frame.airLength, 3.78);
    assert.equal(frame.corkDir, -1);
    assert.equal(frame.tweak, 1);
  }
});

test('six simultaneous supers followed by lane, grab switch, tweak and cork on every first gap', () => {
  for (const i of Ride.courses.keys()) {
    const flight = pack(Ride, i, true);
    for (let n = 0; n < 648; n++) flight.tick();
    assert.equal(flight.verify(), 6);
  }
  Ride.setCourse(0);
});

test('Zen counts distinct finishes across archived and current records, and Marea has its own profile', () => {
  const Locker = require('../src/locker'), Print = require('../src/print');
  const records = Array.from({length:4}, () => ({time:60}));
  const best = {records, archives:{1680:{records}}};
  assert.ok(!Ride.roster.progress('zen', best).open);
  best.archives[1680].records = {4:{time:75}};
  assert.ok(Ride.roster.progress('zen', best).open);
  assert.equal(Locker.catalogue('zen',best)[0].name, 'Marea');
  assert.equal(Locker.kit('zen').boardName, 'Marea');
  assert.equal(Print.shape('zen', 0),7);
  assert.equal(Print.shape('nova', 0),0);
  assert.ok(Rhythm.pose({rider:'zen',special:.5,superMove:true,air:1}).lotus > .95);
});

test('course progress follows the active event and stays inside the gauge on overshoot', () => {
  Ride.setCourse(0);
  const s = Ride.start('race','nova');
  assert.equal(Run.progress({...s,z:-1},Ride),0);
  assert.equal(Run.progress({...s,z:Ride.length/4},Ride),.25);
  assert.equal(Run.progress({...s,z:Ride.length+3},Ride),1);
  const line = Ride.practice('signature','nova');
  assert.equal(Run.progress(line,Ride),0);
  line.z = (line.practice.end+line.practice.start)/2;
  assert.equal(Run.progress(line,Ride),.5);
  const tour = {...s,tour:{stage:2},z:Ride.length/2};
  assert.equal(Run.progress(tour,Ride),.5);
  assert.equal(Run.progress({...tour,tour:{stage:4},z:Ride.length+1},Ride),1);
});

test('carve camera coasts into the turn without changing contact, timing or reduced motion', () => {
  const angles = new Set();
  for (const rider of ids) {
    const s = Object.freeze({rider, h:0, v:38, lean:.85, carveLean:.8, edgeChange:.1, edgeLoad:.94});
    const carve = Rhythm.pose(s);
    const quiet = Rhythm.pose({...s,reduced:true});
    assert.ok(carve.top < quiet.top);
    assert.equal(carve.boardYaw,quiet.boardYaw);
    assert.equal(carve.bank,quiet.bank);
    assert.ok(Rhythm.arm(carve,1).every(Number.isFinite));
    assert.ok(Rhythm.arm(carve,-1).every(Number.isFinite));
    assert.ok(Rhythm.lookAhead(s)>0 && Rhythm.lookAhead(s)<.06);
    assert.equal(Rhythm.lookAhead({...s,carveLean:-.8}),-Rhythm.lookAhead(s));
    for(const opt of [{v:0},{reduced:true},{flyover:1}])
      assert.equal(Rhythm.lookAhead({...s,...opt}),0);
    angles.add(carve.reachBias);
  }
  assert.equal(angles.size,ids.length);
});

test('terrain shadow bands are stationary and stay below half strength on all five runs', () => {
  const totals = new Set();
  for (let course=0;course<Ride.courses.length;course++) {
    let total = 0;
    for(let z=0;z<Ride.length;z+=2) for(const x of [-11,0,11]){
      const v = Festival.skyline(course,x,z);
      assert.equal(Festival.skyline(course,x,z),v);
      assert.ok(v>=0 && v<.5);
      total += v;
    }
    totals.add(total);
  }
  assert.ok(totals.size>=4);
});
