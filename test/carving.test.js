'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = path.resolve(__dirname, fs.existsSync(path.join(__dirname, '../src/ride.js')) ? '../src' : '../public/src');
const Ride = require(path.join(src,'ride'));
const Challenges = require(path.join(src,'challenges'));

const rider = options => Object.assign(Ride.start('style','nova'), {v:30,assist:true}, options);
const tick = (s, keys={}) => Ride.tick(s,{...Ride.empty(),...keys});

test('the first carve engages smoothly, carries momentum and releases through neutral', () => {
  Ride.setCourse(0);
  const s = rider({x:0,z:12});
  tick(s,{x:1});
  assert.ok(s.vx>0 && s.vx<2 && s.lean>0 && s.lean<.1);
  for (let i=1;i<36;i++) tick(s,{x:1});
  const peak=s.vx;
  assert.ok(peak>12);
  tick(s,{x:0});
  assert.ok(s.vx>peak*.7 && s.vx<peak);
  let zero=0, last=s.vx;
  for (let i=1;i<=36;i++) {
    tick(s,{x:-1});
    if (s.vx<=0 && !zero) zero=i;
    assert.ok(Math.abs(last-s.vx)<4);
    last=s.vx;
  }
  assert.ok(zero>1 && zero<18 && s.vx<-12);
});

test('both walls on every course launch inward and pay out a landed grab, braking keeps contact', () => {
  for (const id of Ride.courses.keys()) {
    Ride.setCourse(id,'v17');
    const original=Ride.width(2545);
    assert.equal(Ride.wallAt(2545),0);
    Ride.setCourse(id);
    assert.ok(Ride.width(2545)>original+3);
    assert.ok(Ride.wallAt(2545)>3.1);
    for (const side of [-1,1]) {
      const s = rider({x:6*side,z:2545});
      let peak=0;
      for (let j=0;j<260 && !s.wallLands;j++) {
        tick(s,{x:s.wallAirs ? 0 : side,grab:s.air>0 && s.air<.03});
        peak=Math.max(peak,s.h);
        assert.ok(Number.isFinite(s.h) && Math.abs(s.x)<=Ride.edge);
      }
      assert.equal(s.wallAirs,1);
      assert.equal(s.wallLands,1);
      assert.equal(s.bails,0);
      assert.ok(peak>5 && Math.abs(s.x)<6 && s.score>0);
      const braked=rider({x:6*side,z:2545});
      for(let j=0;j<120;j++) tick(braked,{x:side,y:-1});
      assert.equal(braked.wallAirs,0);
      assert.equal(braked.h,0);
    }
  }
});

test('a descending board lands on each ramp face and launches at the lip, including both shoulders', t => {
  let n=0;
  for (const id of Ride.courses.keys()) {
    Ride.setCourse(id);
    for (const f of Ride.features.filter(f=>f.type==='jump')) {
      for (const side of [-1,0,1]) {
        const s=rider({x:Ride.clamp(f.x+side*(f.w-.22),-10.15,10.15),z:f.end-.72,v:26,
          air:.99,airLength:1,launchHeight:.2,launchSpeed:0,h:.32,onShelf:!!f.secret});
        tick(s);
        const key=id+' / '+f.z+' / '+side;
        assert.equal(s.deck?.id,f.id,key);
        const y=Ride.rampHeight(f,s.z,s.x);
        assert.ok(Math.abs(s.h-y)<1e-6,key);
        assert.ok(Ride.boardHeight({...s,h:0})>=y,key);
        for (let i=0;i<5 && !s.air;i++) tick(s);
        assert.equal(s.launchFrom,'ramp',key);
        assert.ok(s.used.has(f.id) && s.h>=Ride.rampHeight(f,f.end,s.x)-.01,key);
        n++;
      }
    }
  }
  t.diagnostic(n+' takeoffs');
  assert.ok(n>=750);
});

test('a side exit falls from deck height, and the swept edge still catches a glancing takeoff', () => {
  Ride.setCourse(0);
  const f=Ride.features[0];
  const s=rider({x:f.w-.28,z:f.end-4,v:28,vx:13});
  let height=0;
  for(let i=0;i<9&&!s.air;i++){height=s.h; tick(s,{x:1});}
  assert.equal(s.launchFrom,'shoulder');
  assert.ok(s.h>1 && s.h>=height-.01);
  for (let i=0;i<90 && s.air;i++) tick(s,{grab:true});
  assert.equal(s.h,0);
  assert.equal(s.score,0);
  const lip=rider({x:f.w+.06,z:f.end-.015,v:40,vx:15});
  tick(lip,{x:1});
  assert.ok(lip.x>f.w+.12 && lip.launchFrom==='ramp');
});

test('a v17 challenge plays on its recorded terrain and restores the widened course', () => {
  Ride.setCourse(0,'v17');
  const s=Ride.practice('sprint','jett');
  const log=Challenges.begin(s);
  assert.equal(log.bytes[0],21);
  log.bytes[0]=17;
  while (!s.finish && s.time<30) {
    const k={...Ride.empty(),x:s.time<.32?-.8:0,boost:s.time<.65};
    Challenges.input(log,k);
    Ride.tick(s,k);
  }
  Ride.setCourse(0);
  const open=Ride.width(2450);
  const replay=Challenges.resolve(Challenges.encode(log));
  assert.equal(replay.time,s.time);
  assert.equal(replay.score,s.score);
  assert.equal(Ride.width(2450),open);
  assert.ok(Ride.wallAt(2545)>3);
});

test('a late carve changes the landing line independently from the grab', () => {
  Ride.setCourse(0);
  function landing(side) {
    const s=rider({x:6,z:2545});
    for (let i=0;i<300 && !s.wallLands;i++)
      tick(s,{x:!s.wallAirs ? 1 : Ride.canCarve(s) && !s.edgeIntent ? side : 0,grab:s.air>0 && s.air<.03});
    assert.equal(s.wallLands,1);
    assert.equal(s.carves,Number(side!==0));
    return s;
  }
  const left=landing(-1), middle=landing(0), right=landing(1);
  assert.ok(left.x<middle.x-.5 && right.x>middle.x+.5);
  assert.ok(left.vx<0 && right.vx>0);
});

test('slow displays catch up without dropping fixed ticks or building permanent steering lag', () => {
  const Run=require(path.join(src,'run'));
  const m=Run.meter(), out={};
  assert.equal(Run.schedule(.5,Ride.dt,out,m).steps,12);
  let debt=0, ticks=0;
  for(let i=0;i<24;i++) {
    Run.frame(m,1/6,1);
    const frame=Run.schedule(debt+1/6,Ride.dt,out,m);
    ticks+=frame.steps;
    debt=frame.phase+frame.deferred;
    if (i>4) assert.ok(debt<Ride.dt);
  }
  assert.equal(ticks,4/Ride.dt);
});

test('time-stamped carves match at 1, 2, 30, 60 and 144 Hz on all seven mountains', () => {
  const Run = require(path.join(src, 'run'));
  function simulate(intervals) {
    const s = rider({x:0, z:20}), k = Ride.empty();
    const clock = Run.inputClock(), m = Run.meter(), budget = {};
    const edges = [
      [150, 'ArrowRight', true], [470, 'ArrowRight', false],
      [490, 'ArrowLeft', true], [860, 'ArrowLeft', false],
      [970, 'ArrowRight', true], [1160, 'ArrowRight', false],
      [1620, 'ArrowLeft', true], [1870, 'ArrowLeft', false]
    ];
    for (const [time, key, on] of edges) clock.feed(key, on, time);
    let backlog = 0, ticks = 0, elapsed = 0;
    for (const dt of intervals) {
      elapsed += dt;
      Run.frame(m, dt, 1, true, s);
      const { steps, phase, deferred } = Run.schedule(Math.min(2, backlog + dt), Ride.dt, budget, m);
      backlog = phase + deferred;
      for (let left = steps; left; left--) {
        clock.advance(1000 * (elapsed - backlog - (left - 1) * Ride.dt));
        Ride.tick(s, clock.read(k, s.air));
        ticks++;
      }
      Run.tickCost(m, steps, .02 * steps);
    }
    assert.equal(ticks, 360);
    assert.ok(backlog < Ride.dt);
    return [s.x, s.vx, s.z, s.v, s.carveLean, s.score, s.time];
  }
  for (const [i, mountain] of Ride.courses.entries()) {
    Ride.setCourse(i);
    const uniform = hz => Array(3 * hz).fill(1 / hz);
    const expected = simulate(uniform(60));
    for (const hz of [1, 2, 30, 144]) assert.deepEqual(simulate(uniform(hz)), expected, mountain.name + ' ' + hz);
    assert.deepEqual(simulate([1.016, .016, 1.016, .016, .920, .016]), expected, mountain.name + ' mixed stalls');
  }
});

test('catch-up follows tick cost, excludes paused gaps and keeps the FPS counter honest', () => {
  const Run = require(path.join(src, 'run')), m = Run.meter();
  Run.frame(m, .5, 1, true);
  Run.work(m, 1, 3, 0);
  assert.equal(Run.schedule(.5, Ride.dt, {}, m).steps, 12);
  Run.tickCost(m, 12, 3);
  Run.frame(m, .5, 1, true);
  Run.work(m, 2, 4, 500);
  assert.equal(Run.schedule(.5, Ride.dt, {}, m).steps, 24);
  assert.equal(Run.timing(m).fps, 2);
  assert.equal(Run.timing(m.between).p95, 496);
  m.lastEnd = null;
  Run.work(m, 1, 3, 6000);
  assert.equal(m.between.samples, 1);
  Run.tickCost(m, 4, 0);
  Run.tickCost(m, 4, 0);
  Run.tickCost(m, 4, .04);
  assert.equal(Run.schedule(4, Ride.dt, {}, m).steps, 180);
});
