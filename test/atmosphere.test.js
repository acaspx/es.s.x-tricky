'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const Ride = require('../src/ride');
const Run = require('../src/run');
const Rhythm = require('../src/rhythm');
const Soundscape = require('../src/soundscape');
const Festival = require('../src/festival');

test('race lights have unambiguous boundaries and leave retries, practice and online results alone', () => {
  const s = Ride.start();
  s.gate = true;
  assert.deepEqual([2, 1.01, 1, .01, 0].map(t => Run.signal(s, t)), ['Ready', 'Ready', 'Set', 'Set', 'Go']);
  assert.equal(Run.signal({ ...s, time: .72 }, 0), '');
  assert.equal(Run.signal({ ...s, gate: false }, 0), '');
  assert.equal(Run.signal({ ...s, practice: {} }, 1), '');
  assert.equal(Run.signal({ ...s, tour: { stage: 1 } }, 0), '');
  s.finish = true;
  assert.equal(Run.signal(s, 0), 'Finish');
  assert.equal(Run.signal({ ...s, online: true }, 0), '');
});

test('all seven mountains keep continuous rollers and changing weather off the physics clock', () => {
  assert.equal(Ride.courses.length, 7);
  for (const [i, c] of Ride.courses.entries()) {
    Ride.setCourse(i);
    let maxTurn = 0, maxDip = 0;
    for (let n = 0; n < Ride.length * 4; n++) {
      const z = n / 4;
      assert.ok(Math.abs(Ride.bend(z + .25) - Ride.bend(z)) < .28, c.name);
      const headwall = c.park.drops.some(d => z >= d.start && z < d.start + d.span);
      assert.ok(Math.abs(Ride.rise(z + .25) - Ride.rise(z)) < (headwall ? .26 : .10), c.name);
      maxTurn = Math.max(maxTurn, Math.abs(c.classicBend(z) - Ride.bend(z)));
      maxDip = Math.max(maxDip, c.classicRise(z) - Ride.rise(z));
    }
    assert.ok(maxDip >= 5 && maxTurn >= 9);
    const baseline = [Ride.bend(382.4), Ride.grade(2, 404.5), Ride.rise(1159.9)];
    assert.notEqual(Festival.gust(i, 110, 0), Festival.gust(i, 110, 1));
    assert.equal(Festival.gust(i, 610, 1), 0);
    Ride.setCourse(i, true);
    assert.equal(Ride.rise(1159.9), c.classicRise(1159.9));
    Ride.setCourse(i);
    assert.deepEqual([Ride.bend(382.4), Ride.grade(2, 404.5), Ride.rise(1159.9)], baseline);
  }
});

test('floodlit snow fades at the edges, and the tunnel has its own light', () => {
  for (const [i, c] of Ride.courses.entries()) {
    Ride.setCourse(i);
    assert.equal(Ride.shade((c.valley[0] + c.valley[1]) / 2), 1);
    assert.ok(c.lamps.size >= 5);
    for (const z of c.lamps) {
      assert.ok(z <= 558 || z >= 770);
      assert.equal(Ride.flood(-5.3, z), 1);
      assert.equal(Ride.flood(5.3, z + 10), .5625);
      assert.equal(Ride.flood(5.3, z + 20), 0);
      assert.equal(Ride.flood(30, z), 0);
    }
    assert.equal(Ride.flood(5.3, 620), 0);
  }
});

test('signature landing triggers one impact, music return and a distinct gesture for every rider', () => {
  const gestures = new Set();
  Ride.setCourse(4);
  for (const rider of Ride.roster.ids) {
    const s = Ride.practice('flight', rider), k = Ride.empty();
    let fired = false, prior;
    for (let i = 0; i < 1400 && !s.landed; i++) {
      prior = Run.capture(s, prior);
      s.events.length = 0;
      k.special = !!s.air && !fired;
      fired ||= k.special;
      Ride.tick(s, k);
    }
    assert.equal(s.specials, 1);
    assert.equal(s.events.filter(name => name === 'land').length, 1);
    assert.equal(Run.present(prior, s, .5).salute, .74);
    assert.ok(Ride.landingPulse(s) > .5);
    const hit = Soundscape.mix(s, false);
    assert.ok(hit.music > 0);
    const pose = Rhythm.pose({ ...s, salute: .37 });
    assert.ok(pose.dance > .99);
    assert.equal(Rhythm.pose({ ...s, salute: .37, reduced: true }).dance, 0);
    gestures.add(JSON.stringify([Rhythm.arm(pose, 1), Rhythm.arm(pose, -1)]));
    s.time += .39;
    assert.equal(Ride.landingPulse(s), 0);
    const quiet = Soundscape.mix(s, false);
    assert.ok(quiet.edge < hit.edge && quiet.brightness < hit.brightness);
  }
  assert.equal(gestures.size, Ride.roster.ids.length);
});

test('rivals keep their build through takeoff and suppress gestures in reduced motion', () => {
  const pack = Ride.start().rivals;
  assert.equal(new Set(pack.map(a => Rhythm.build(a.name))).size, pack.length);
  for (const a of pack) {
    const fit = Rhythm.pose(a).fit;
    assert.equal(Rhythm.build(a.name), fit);
    assert.equal(Rhythm.pose({ ...a, bigAir: true, air: 1, special: .5 }).fit, fit);
    assert.equal(Rhythm.pose({ ...a, reduced: true, salute: .37 }).dance, 0);
  }
});

test('commentator respects silence, real events, captions, cooldowns and a new attempt', () => {
  const calls = [], caption = {};
  class Microphone {
    paused = true;
    pause() { this.paused = true; }
    play() {
      assert.ok(fs.existsSync(__dirname + '/../' + this.src));
      calls.push(this.src.split('/').pop());
      this.paused = false;
      this.onplaying();
      return Promise.resolve();
    }
  }
  const source = fs.readFileSync(require.resolve('../src/booth'), 'utf8');
  const prefs = { announcer: true, captions: true, voiceLevel: 45, mute: false };
  const booth = vm.runInNewContext(source + '\ncommentary',
    { Audio: Microphone, Ride, setTimeout, clearTimeout })(prefs, caption);
  Ride.setCourse(4);
  const s = Ride.start('style');
  booth.begin(s);
  assert.ok(booth.active());
  assert.match(caption.textContent, /Almaty/);
  booth.stop();
  function observe(time, data, allow = true) {
    Object.assign(s, { time, events: [] }, data);
    booth.observe(s, allow);
    booth.stop();
  }
  observe(2, { gaps: 1 });
  observe(8, {});
  observe(9, { railLinks: 1 }, false);
  observe(10, {});
  assert.deepEqual(calls, ['lights.mp3']);
  observe(11, { railLinks: 2, events: ['bank'] });
  observe(19, { railLinks: 3 });
  observe(20, { stylePower: 100 });
  observe(28, { specials: 1, events: ['bank', 'signature'] });
  observe(35, { skims: 1, events: ['bank', 'signature'] });
  assert.deepEqual(calls.slice(1), ['linked.mp3', 'surge.mp3', 'signature2.mp3', 'tight.mp3']);
  prefs.mute = true;
  booth.begin(s);
  assert.equal(calls.length, 5);
  assert.match(caption.textContent, /Almaty/);
  booth.stop();
  assert.equal(caption.textContent, '');
});
