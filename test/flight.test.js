'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Ride = require('../src/ride');
const Rhythm = require('../src/rhythm');
const Challenges = require('../src/challenges');
const Ghost = require('../src/ghost');

function flight(rider, assist, controls) {
  const s = Ride.practice('flight', rider);
  s.assist = assist;
  let airborne = false;
  while (!s.finish && s.time < 12) {
    const x = s.x;
    Ride.tick(s, { ...Ride.empty(), ...controls(s) });
    assert.ok(Math.abs(s.x - x) < 0.15, 'smooth lateral movement');
    assert.ok(s.h >= 0 && s.h <= 36, 'within the room protocol');
    if (s.air) {
      airborne = true;
      assert.equal(s.laneLandings + s.corks + s.score, 0, 'no credit before landing');
    } else if (airborne) return s;
  }
  assert.fail('no touchdown before section end');
}

function apex(side, cork = true) {
  return (s) => ({
    special: s.z >= 786 && s.z < 791,
    x: Ride.laneOpen(s) ? side : 0,
    grab: Ride.switchOpen(s) || (cork && Ride.corkOpen(s))
  });
}

test('all riders can link Apex, a second grip and a cork into either lane on every mountain', () => {
  for (const [i] of Ride.courses.entries()) {
    Ride.setCourse(i);
    assert.equal(Ride.features.filter(f => f.sky).length, 14);
    for (const rider of Ride.roster.ids) for (const assist of [true, false]) {
      const speed = flight(rider, assist, apex(-1));
      const style = flight(rider, assist, apex(1));
      for (const s of [speed, style]) {
        assert.ok(s.bestHeight > 27 && s.bestAir > 3.4);
        assert.deepEqual([s.gapTricks, s.switches, s.corks, s.bigLandings, s.laneLandings], [1,1,1,1,1]);
        assert.equal(s.bails, 0);
        assert.match(s.bestLine[0], /CORK/);
        assert.equal(s.sky, '');
        assert.equal(s.lane + s.cork, 0);
        assert.ok(s.surge > 3);
      }
      assert.ok(speed.x < -3 && style.x > 3);
      assert.equal(style.score - speed.score, assist ? 1200 : 1620);
      assert.ok(speed.charge > style.charge);
      assert.equal(style.score - flight(rider, assist, apex(1, false)).score, assist ? 950 : 1280);
    }
  }
});

test('a held spin, an empty hop, a late direction and a missed landing cannot claim a lane', () => {
  Ride.setCourse(0);
  const held = flight('nova', true, s => ({ x: s.air ? 1 : 0, grab: true }));
  assert.equal(held.corks + held.laneLandings + held.switches, 0);
  const empty = flight('nova', true, s => ({ x: Ride.laneOpen(s) ? 1 : 0 }));
  assert.equal(empty.score + empty.laneLandings, 0);
  const late = flight('nova', true, s => ({
    x: Ride.canCarve(s) ? 1 : 0, grab: s.air > 0 && s.air < 0.04
  }));
  assert.equal(late.carves, 1);
  assert.equal(late.laneLandings, 0);
  const crash = flight('jett', false, s => ({
    grab: s.air > 0 && s.air < 0.28,
    x: Ride.laneOpen(s) ? -1 : 0,
    y: s.air && s.airLength - s.air < 0.35 ? 1 : 0
  }));
  assert.equal(crash.bails, 1);
  assert.equal(crash.score + crash.laneLandings + crash.corks + crash.bestHeight, 0);
});

test('the shared flight camera follows the arc continuously and respects reduced motion', () => {
  Ride.setCourse(3);
  const frame = {}, previous = {};
  let close = 0, dive = 0;
  const ride = flight('mika', true, (s) => {
    Rhythm.flight(s, frame);
    for (const [key,value] of Object.entries(frame)) {
      assert.ok(value >= 0 && value <= 1);
      assert.ok(Math.abs(value - (previous[key] || 0)) < 0.05);
      previous[key] = value;
    }
    close = Math.max(close, frame.close);
    dive = Math.max(dive, frame.dive);
    Rhythm.flight({ ...s, reduced: true }, frame);
    assert.ok(Object.values(frame).every(v => !v));
    return apex(1)(s);
  });
  Rhythm.flight(ride, frame);
  assert.equal(frame.high, 0);
  assert.ok(close > 0.95 && dive > 0.9);
});

test('chase filters the view independently of steering and drops old history on resets', () => {
  Ride.setCourse(3);
  const s = Object.assign(Ride.start('style','nova'),{z:460,v:30,grade:-.31,time:4});
  const camera = (rig,s,bearing) => {
    const phase = {};
    Rhythm.flight(s,phase);
    return Rhythm.chase(rig,Ride,s,phase,Ride.courses[3].sweep,bearing,0);
  };
  const start = camera({}, s, 0);
  const target = Object.freeze({...s, time:4+1/60, carveLean:1, noseAngle:.6, grade:-.95});
  const next = camera({...start},target,.6);
  assert.ok(next.yaw>start.yaw && next.yaw-start.yaw<=2.35/60+1e-8);
  assert.ok(next.bank>0 && next.lens>start.lens && next.lens-start.lens<=29/60+1e-8);
  const half = camera({...start},{...target,time:4+1/120},.6);
  const stepped = camera(half,target,.6);
  // Pitch and FOV follow the filtered plunge. Allow a tenth of one
  // degree between one 60 Hz frame and two 120 Hz frames on a cliff.
  assert.ok(Math.abs(stepped.pitch-next.pitch) < Math.PI/1800);
  assert.ok(Math.abs(stepped.lens-next.lens) < .1);
  for (const key of ['yaw','bank','lead','plunge'])
    assert.ok(Math.abs(stepped[key]-next[key])<1e-8,key);
  for (const cut of [{time:0,z:0},{time:6},{z:890},{course:1},{reduced:true}]) {
    const s = {...target,...cut};
    assert.deepEqual(camera({...next},s,.18),camera({},s,.18));
  }
  const idle = camera(next,{...target,reduced:true},.17);
  assert.equal(idle.yaw,.17);
  for (const key of ['bank','pitch','lens','lead','plunge']) assert.equal(idle[key],0);
});

test('old challenge links retain their original launch and scoring, new ghost frames carry cork phase', () => {
  Ride.setCourse(0);
  // v0.10.0, Nova on Fir Crest with one grab on the launch.
  const archived = Challenges.resolve('AwAGAX8B_38B_X8RBX8B_38B_38BPQ');
  assert.equal(archived.score, 1680);
  assert.equal(Math.round(archived.time / Ride.dt), 1084);
  const s = Ride.start('race', 'nova');
  const track = Ghost.begin(s);
  Object.assign(s, { time: 1 / 12, cork: 0.65, hand: 0.9, air: 1, salute: 0.5 });
  Ghost.record(track, s);
  assert.ok(Ghost.valid(track));
  const played = Ghost.playback(track, s.time);
  assert.ok(Math.abs(played.cork - s.cork) < 0.02 && Math.abs(played.salute - s.salute) < 0.02);
});

test('holding a second grip rewards extension only once and leaves time to cork', () => {
  Ride.setCourse(1);
  for (const id of Ride.roster.ids) {
    const tap = flight(id, true, apex(1));
    let reached = false;
    const held = flight(id, true, (s) => {
      if (s.tweaked) {
        assert.equal(s.tweaks, 0);
        reached = true;
      }
      const k = apex(1, false)(s);
      k.grab ||= !!s.swapFrom && (s.swapAge < 0.43 || (s.swapAge > 0.52 && Ride.corkOpen(s)));
      return k;
    });
    assert.ok(reached);
    assert.equal(held.tweaks, 1);
    assert.equal(held.corks, 1);
    assert.equal(held.tweak, 0);
    assert.equal(held.score - tap.score, 400);
  }
});

test('the new finishing pitches have distinct lines and safe landing space at race speed', () => {
  assert.equal(Ride.length, 5760);
  const names = new Set();
  for (const [i, course] of Ride.courses.entries()) {
    Ride.setCourse(i);
    names.add(course.finale.name);
    const final = Ride.features.filter(f => f.z >= course.finale.start);
    assert.deepEqual(new Set(final.map(f => f.type)), new Set(['jump', 'rail', 'pad']));
    const lip = final.find(f => f.sky);
    for (const rider of Ride.roster.ids) {
      const s = Object.assign(Ride.start('style', rider), {
        z: lip.z - 2, x: lip.x, v: 39, assist: true, charge: 100, stylePower: 100
      });
      for (let tick = 0; tick < 1200 && !s.finish && !s.landed; tick++)
        Ride.tick(s, { ...Ride.empty(), special: s.z > lip.z + 6 && s.z < lip.end, boost: true });
      assert.ok(s.bigLandings === 1 && !s.bails && !s.finish, course.name + ' / ' + rider);
      assert.ok(s.landingZ < Ride.length - 10);
    }
  }
  assert.equal(names.size, Ride.courses.length);
});

test('an online tow needs sustained, fresh, same-line contact and pays once per rival', () => {
  Ride.setCourse(0);
  const peer = { name: 'P2', fresh: true, x: 0 };
  const s = Object.assign(Ride.start(), { time: 2, online: true, rivals: [peer], z: 111, x: 0 });
  function ride(frames, gap, fresh = true) {
    for (let i = 0; i < frames; i++) {
      Object.assign(peer, { x: s.x, z: s.z + gap, fresh });
      Ride.tick(s, Ride.empty());
    }
  }
  ride(40, 4);
  ride(18, 4, false);
  ride(35, 4);
  assert.equal(s.draft, 0);
  ride(25, 4);
  assert.ok(peer.drafted && s.draft > 2 && s.burst > 1);
  ride(5, -1);
  assert.equal(s.passes, 1);
  const prior = s.draft;
  ride(63, 4);
  ride(5, -1);
  assert.equal(s.passes, 1);
  assert.ok(s.draft < prior);
});

test('short-course saves keep rider unlocks while full-length records start fresh', () => {
  const saved = {
    time: 57, score: 7200, splits: [10, 20, 40], fourPeakBest: 43000, course: 0,
    records: { 1: { time: 54 }, 3: { time: 55 } }, gear: { rook: { coat: 3 } }
  };
  Ride.roster.forDistance(saved, Ride.length);
  assert.deepEqual(saved.records, {});
  assert.equal(saved.time + saved.score + saved.fourPeakBest, 0);
  assert.equal(saved.archives[1680].records[0].score, 7200);
  assert.ok(Ride.roster.ids.slice(0, 5).every(id => Ride.roster.progress(id, saved).open));
  assert.equal(Ride.roster.progress('riff', saved).open, false);
  assert.equal(saved.gear.rook.coat, 3);
  saved.time = 63;
  Ride.roster.forDistance(saved, Ride.length);
  assert.equal(saved.time, 63);
});

test('a ghost preserves the rider’s timed extension, cork direction and airtime', () => {
  const s = Object.assign(Ride.start('race', 'mika'), {
    cork: 0.45, corkDir: -1, bigAir: true, tweak: 0.75, air: 2, airLength: 3.6
  });
  const track = Ghost.begin(s);
  s.time = 1 / 12;
  Ghost.record(track, s);
  const frame = Ghost.playback(track, 0);
  assert.ok(frame.bigAir && Math.abs(frame.tweak - s.tweak) < 0.02);
  assert.equal(frame.corkDir, -1);
  assert.equal(frame.airLength, 3.6);
  assert.ok(Math.abs(frame.cork - s.cork) < 0.02);
});
