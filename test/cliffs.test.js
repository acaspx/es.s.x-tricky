'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Ride = require('../src/ride');
const Festival = require('../src/festival');
const Rhythm = require('../src/rhythm');

function mountains(check) {
  for (const [i, course] of Ride.courses.entries()) {
    Ride.setCourse(i);
    check(course.park, i);
  }
  Ride.setCourse(0);
}

test('all seven riders can clear every roof at cruising and boost speeds', () => {
  let priorDrop = 0, priorWidth = Infinity;
  mountains((park) => {
    const [first, last] = park.drops;
    assert.ok(last.drop > first.drop && first.drop > priorDrop);
    assert.ok(last.w < first.w && first.w < priorWidth);
    priorDrop = first.drop;
    priorWidth = first.w;
    for (const d of park.drops) for (const id of Ride.roster.ids) for (const v of [26, 40]) {
      const s = Object.assign(Ride.start('style', id), { z:d.start-.15, x:d.x, v, charge:100 });
      const k = { ...Ride.empty(), boost:v === 40 };
      Ride.tick(s, k);
      assert.equal(s.cliff, d);
      let peak = 0;
      while (s.air && s.time < 6) {
        Ride.tick(s,k);
        assert.ok(s.h >= 0 && s.h <= 96 && s.v <= 49);
        peak = Math.max(peak, s.h);
      }
      assert.ok(s.time > 3 && s.time < 5 && peak >= d.drop);
      assert.deepEqual([s.bails,s.rooftops,s.dropLandings],[0,1,1]);
      if (d === last && v === 26) assert.equal(s.rail?.shape, 'helix');
    }
  });
});

test('suspended rails require a descent and the opening perch has a clear exit', () => {
  mountains(() => {
    const rails = Ride.features.filter(f => f.airOnly);
    assert.deepEqual(rails.map(f=>f.shape), ['perch','cable','helix']);
    for (const f of rails) {
      const s = Object.assign(Ride.start('style'), { x:f.x, z:f.z-.1, v:26 });
      while (s.z < f.z + 11 && s.time < 2) Ride.tick(s, Ride.empty());
      assert.equal(s.airRails,0);
      assert.notEqual(s.rail, f);
    }
    const s = Ride.start('style','nova');
    while (s.z < 141 && s.time < 15) {
      const x = s.air || s.rail ? 0 : Ride.clamp((-3.8-s.x-.08*s.vx)*.4,-1,1);
      Ride.tick(s, { ...Ride.empty(), x });
    }
    assert.deepEqual([s.airRails,s.treeHits,s.impacts.size],[1,0,0]);
  });
});

test('cliff practice requires the roof and awards points, wire practice catches on descent', () => {
  mountains((park) => {
    for (const id of ['drop','wire']) {
      const s = Ride.practice(id,'nova');
      while (!s.finish && s.time < 15) Ride.tick(s,{...Ride.empty(),x:s.rail ? 1 : 0});
      assert.ok(s.finish && s.score > 0);
      assert.equal(s[s.practice.stat],1);
      if (id === 'drop') assert.ok(s.rooftops && s.bestHeight >= park.drops[0].drop && s.bestAir > 3);
    }
    const miss = Ride.practice('drop','nova');
    const d = park.drops[0];
    Object.assign(miss,{ x:d.x - park.side * (d.w - .35), z:d.start-.15 });
    Ride.tick(miss,Ride.empty());
    assert.ok(miss.cliff);
    while (!miss.finish && miss.time < 15) Ride.tick(miss,Ride.empty());
    assert.equal(miss.rooftops,0);
    assert.equal(miss.dropLandings,0);
  });
});

test('breaks remove the model until restart, solid impacts deflect once, reduced motion skips debris', () => {
  mountains((park, i) => {
    for (const [kind,v,breaks] of [['crate',26,true],['sapling',38,true],['sapling',26,false],
      ['bumper',38,false],['roof',26,false]]) {
      const o = park.objects.find(obj=>obj.kind === kind);
      const approach = () => Object.assign(Ride.start('style'), {z:o.z-.08, x:o.x, v});
      function visible(s) {
        let seen = false;
        Festival.visit(i,s,30,(key,x,z)=>{ if (key === kind && x === o.x && z === (o.z+o.end)/2) seen = true; });
        return seen;
      }
      const s = approach();
      if (breaks) assert.ok(visible(s));
      Ride.tick(s,Ride.empty());
      assert.equal(s.broken.has(o.id),breaks);
      assert.equal(s.impacts.has(o.id),!breaks);
      if (breaks) {
        assert.ok(!visible(s) && visible(approach()));
        assert.equal(s.wreckage.length,1);
        const quiet = Object.assign(approach(),{reduced:true});
        Ride.tick(quiet,Ride.empty());
        assert.ok(quiet.broken.has(o.id) && quiet.wreckage.length === 0);
      } else assert.ok(Math.abs(s.x-o.x) > o.w);
      const after = s.v;
      assert.ok(after < v);
      Ride.tick(s,Ride.empty());
      assert.ok(s.v >= after - .4);
      assert.equal(s.wreckage.length, breaks ? 1 : 0);
    }
  });
});

test('the camera keeps looking downhill on a high cable and respects reduced motion', () => {
  const f = {}, s = { h:19, rail:{ airOnly:20 } };
  Rhythm.flight(s,f);
  assert.ok(Rhythm.plunge(s,f)>0 && f.dive>0);
  s.reduced = true;
  Rhythm.flight(s,f);
  assert.equal(Rhythm.plunge(s,f) + f.dive,0);
});

test('the racing field takes the opening roof or holds the bypass until clear', () => {
  mountains(() => {
    for (const cup of [false,true]) {
      const s = Ride.start('race','nova');
      if (cup) s.round = 0;
      const roof = Ride.courses[s.course].park.objects.find(o=>o.kind==='roof');
      const jumped = new Set();
      while (s.z < 112 && s.time < 12) {
        Ride.tick(s,Ride.empty());
        for (const a of s.rivals) {
          if (a.z >= roof.z && a.z < roof.end && a.h > roof.h) jumped.add(a.name);
          assert.ok(!a.impacts.has(roof.id), a.name + ' hit the first roof on ' + s.course);
        }
      }
      assert.ok(jumped.size);
    }
  });
});

test('the diagnostic clock separates update and draw time from display intervals', () => {
  const Run = require('../src/run');
  const m = Run.meter();
  Run.work(m,2,12.5);
  assert.equal(Run.timing(m.update).p95,2);
  assert.equal(Run.timing(m.draw).p95,12.5);
  assert.equal(m.samples + m.debt,0);
});
