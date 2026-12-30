'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Ride = require('../src/ride');
const Rhythm = require('../src/rhythm');
const Soundscape = require('../src/soundscape');

test('all mountains leave the park entrances clear and return rails to snow level', () => {
  const shapes = new Set();
  for (const [i, course] of Ride.courses.entries()) {
    Ride.setCourse(i);
    let previous = 0;
    for (const t of course.trees) {
      assert.ok(t.z > previous && t.z < Ride.length);
      previous = t.z;
      for (const f of Ride.features) {
        if (t.z > f.z - 3 && t.z < f.end + 3)
          assert.ok(Math.abs(t.x - f.x) >= f.w + 1.2, course.name + ' ' + t.z);
      }
    }
    for (const f of Ride.features.filter((f) => f.type === 'rail')) {
      shapes.add(f.shape);
      if (f.airOnly) {
        assert.equal(Ride.railX(f, f.z), f.x);
        assert.ok(Ride.railHeight(f, f.z) >= 5);
        assert.ok(Math.abs(Ride.railHeight(f, f.end) - .65) < 1e-6);
        assert.ok(Math.abs(Ride.railX(f, f.end)) < Ride.edge);
      } else for (const z of [f.z, f.end]) {
        assert.ok(Math.abs(Ride.railX(f, z) - f.x) < 1e-6);
        assert.ok(Math.abs(Ride.railHeight(f, z) - .65 - (f.kicker && z===f.end ? f.kicker.height : 0)) < 1e-6);
      }
      const z = f.z + (f.end - f.z) / 4;
      if (['twin', 'snake'].includes(f.shape)) assert.notEqual(Ride.railX(f, z), f.x);
      if (['rainbow', 'kink'].includes(f.shape)) assert.ok(Ride.railHeight(f, z) > 2);
    }
  }
  assert.deepEqual([...shapes].sort(), ['box', 'cable', 'express', 'helix', 'kink', 'launch', 'perch', 'rainbow', 'snake', 'twin']);
});

test('pine sweep charges a close cut once, penalizes clips and respects older replays', () => {
  for (const [i, course] of Ride.courses.entries()) {
    Ride.setCourse(i);
    const t = course.trees[0];
    function pass(offset, oldPark = false) {
      const s = Object.assign(Ride.start('style', 'nova'), {
        v: 30, x: t.x + offset, z: t.z - 0.06, charge: 20, oldPark
      });
      for (let j = 0; j < 3; j++) Ride.tick(s, Ride.empty());
      return s;
    }
    const clip = pass(0);
    assert.equal(clip.treeHits, 1);
    assert.ok(clip.v < 24);
    for (const sign of [-1, 1]) {
      const clean = pass(sign * 1.3);
      assert.equal(clean.skims, 1);
      assert.equal(clean.charge, 28);
      assert.equal(pass(sign * 2.5).skims, 0);
    }
    assert.equal(pass(0, true).treeHits, 0);
  }
});

test('fine steering and digital movement ease onto the edge on the first tick', () => {
  Ride.setCourse(0);
  function turn(x, oldPark = false) {
    const s = Object.assign(Ride.start('style', 'nova'), { vx: 0, oldPark });
    Ride.tick(s, { ...Ride.empty(), x });
    return s.vx;
  }
  for (const sign of [-1, 1]) {
    assert.ok(turn(sign) * sign > 0 && turn(sign) * sign < turn(sign, true) * sign);
    assert.ok(turn(sign * 0.25) * sign < turn(sign * 0.25, true) * sign);
  }
});

test('each rider has a distinct trail that grows with charge and respects reduced motion', () => {
  const palettes = new Set();
  for (const rider of Ride.roster.ids) {
    const s = { rider, air: 0.3, spin: 0.2, stylePower: 10 };
    const low = {}, full = {}, rival = {};
    assert.ok(Rhythm.riderTrail(s, low));
    s.stylePower = 100;
    assert.ok(Rhythm.riderTrail(s, full));
    palettes.add(full.colors[0]);
    assert.ok(full.duration > low.duration && full.width > low.width);
    assert.ok(Rhythm.riderTrail(s, rival, true));
    assert.ok(rival.length < full.length && rival.width < full.width);
    s.reduced = true;
    assert.equal(Rhythm.riderTrail(s, full), false);
  }
  assert.equal(palettes.size, Ride.roster.ids.length);
});

test('the music follows the same shadow curve as the mountain', () => {
  for (const [i, course] of Ride.courses.entries()) {
    Ride.setCourse(i);
    const s = Ride.start('style', 'nova');
    const [a, b] = course.shadow;
    assert.equal(Ride.shade(0), 0);
    assert.equal(Ride.shade((a + b) / 2), 1);
    const sun = Soundscape.mix(s, false);
    const shade = Soundscape.mix(s, false, {}, 1);
    assert.ok(shade.cutoff < sun.cutoff && shade.music < sun.music);
    assert.equal(Soundscape.track('mountain', i), ['switchback', 'sundog', 'cipher', 'switchback', 'cipher', 'sundog', 'sugar'][i]);
    assert.equal(Soundscape.track('kickflip', i), 'kickflip');
  }
});

test('every rider can land a signature with background wind and uninterrupted music through the apex', () => {
  Ride.setCourse(0);
  for (const rider of Ride.roster.ids) {
    const s = Ride.practice('flight', rider), k = Ride.empty();
    let quiet = 0, played = false;
    while (!s.finish && s.time < 14) {
      k.special = !!s.air && !played;
      if (k.special) played = true;
      Ride.tick(s, k);
      const m = Soundscape.mix(s, false);
      assert.ok(Object.values(m).every((x) => typeof x === 'boolean' || Number.isFinite(x)));
      if (m.solo === 1) {
        quiet += Ride.dt;
        assert.ok(m.air > 0 && !m.voice);
        assert.equal(m.effects + m.edge, 0);
        assert.ok(m.music > .6 && m.music > m.air && m.bass < 60 && m.cutoff > 12000);
      }
    }
    assert.ok(quiet > 1.5, rider);
    assert.equal(s.specials, 1);
    assert.ok(Soundscape.mix(s, false).music > 0);
  }
});

test('every settled grind follows the physical rail in world space, including beside shelves', (t) => {
  t.after(() => Ride.setCourse(0));
  let samples = 0, rails = 0;
  for (const i of Ride.courses.keys()) {
    Ride.setCourse(i);
    for (const f of Ride.features.filter(f => f.type === 'rail')) {
      const s = Object.assign(Ride.start('style','nova'), { x:f.x, z:f.z-.04, v:35 });
      if (f.airOnly) {
        const ramp = Ride.features.find(a => a.type === 'jump' && (f.shape === 'perch' ? a.z === 60 :
          f.shape === 'cable' ? a.wire : a.drop === Ride.courses[i].park.drops[1]));
        Object.assign(s, { z:ramp.end - .2, v:26 });
      }
      const feeder = f.receiver && Ride.features.find(a => a.targetId === f.id);
      if (feeder) Object.assign(s,{z:feeder.z-.1,x:feeder.x,assist:true});
      const input = Ride.empty();
      let settled = 0;
      for (let j=0; j<1250 && s.z<f.end-.5; j++) {
        if (feeder) input.jump = s.rail === feeder && s.z >= feeder.popStart;
        Ride.tick(s,input);
        if (s.rail !== f || s.railTime <= .2) continue;
        const x = Ride.railX(f,s.z);
        const error = x + Ride.offset(x,s.z) - s.x - Ride.offset(s.x,s.z);
        assert.ok(Math.abs(error) < 1e-6, Ride.courses[i].name + ' ' + s.z);
        assert.ok(Math.abs(s.h - Ride.railHeight(f,s.z)) < 1e-6);
        settled++;
      }
      assert.ok(settled, f.shape + ' at ' + f.z);
      samples += settled;
      rails++;
    }
  }
  t.diagnostic(rails + ' rails, ' + samples + ' contact samples');
});

test('ramp cross sections match the takeoff surface all the way to the shoulders', t => {
  t.after(() => Ride.setCourse(0));
  let jumps = 0;
  for (const i of Ride.courses.keys()) {
    Ride.setCourse(i);
    for (const f of Ride.features.filter(f => f.type === 'jump')) {
      const stops = f.stops.map(u => f.x + f.w * u);
      const height = x => Ride.rampHeight(f,f.end,x);
      assert.equal(stops[0], f.x - f.w);
      assert.equal(stops.at(-1), f.x + f.w);
      for (let j=1; j<stops.length; j++) {
        const a = stops[j-1], b = stops[j];
        assert.ok(a < b);
        for (let k=1;k<10;k++) {
          const u = k/10, x = a + u*(b-a);
          assert.ok(Math.abs(height(x) - (height(a)*(1-u) + height(b)*u)) < 1e-6);
          assert.ok(Number.isFinite(Ride.lipBank({ x, z:f.end }, f)));
        }
      }
      const slope = f.shape === 'bank' ? .65 * Math.sign(f.x) / f.w : 0;
      assert.ok(Math.abs(Ride.lipBank({ x:f.x, z:f.end },f) - slope) < 1e-6);
      jumps++;
    }
  }
  t.diagnostic(jumps + ' lips');
});
