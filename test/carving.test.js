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
  assert.equal(log.bytes[0],25);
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

test('partial pressure engages earlier without changing the full cut or snapping through neutral', () => {
  let trims = 0, reversals = 0;
  for (const id of Ride.courses.keys()) {
    Ride.setCourse(id);
    for (const v of [25,35,44]) for (const side of [-1,1]) for (const x of [.25,.55,1]) {
      function probe(oldResponse) {
        const s = rider({v,x:0,z:10,oldResponse});
        for (let i=0; i<6; i++) tick(s,{x:x*side});
        const first = side*s.vx;
        for (let i=6; i<30; i++) tick(s,{x:x*side});
        const peak = side*s.vx;
        let zero = 0, max = 0;
        for (let i=1; i<=24; i++) {
          const previous = s.vx;
          tick(s,{x:-x*side});
          max = Math.max(max,Math.abs(s.vx-previous));
          if (!zero && s.vx*side<0) zero=i;
        }
        return {first,peak,zero,max};
      }
      const a=probe(true), b=probe(false);
      assert.ok(b.zero>1 && b.zero<=a.zero);
      assert.ok(Math.abs(a.peak-b.peak)<.12 && b.peak<=15.2);
      if (x<1) {
        assert.ok(b.first>a.first);
        trims++;
      } else {
        assert.equal(b.first,a.first);
        assert.ok(b.max<a.max);
        reversals++;
      }
    }
  }
  assert.equal(trims,84);
  assert.equal(reversals,42);
});

test('holding the stick in the hysteresis band never creates a second landing command', () => {
  Ride.setCourse(3);
  const s=Ride.practice('carve','nova');
  s.assist=true;
  while (!s.air && !s.finish) tick(s);
  while (s.air && !Ride.canCarve(s)) tick(s,{x:.4,grab:true});
  assert.ok(Ride.canCarve(s));
  for (const x of [.31,.38,.28,.36]) {
    tick(s,{x,grab:true});
    assert.equal(s.lastAxis,1);
    assert.equal(s.edgeIntent,0);
  }
  tick(s,{x:0,grab:true});
  tick(s,{x:-.38,grab:true});
  assert.equal(s.edgeIntent,-1);
});

test('a late manual release survives recovery once, an early one expires', () => {
  for (const id of Ride.courses.keys()) {
    Ride.setCourse(id);
    for (const pro of [false,true]) for (const lead of [.125,.17]) {
      const s=rider({assist:false,pro,z:6,x:0,v:20});
      for (let i=0;i<16;i++) tick(s,{jump:true});
      tick(s);
      assert.ok(s.air);
      while (s.air && s.airLength-s.air>lead+Ride.dt) tick(s);
      tick(s,{jump:true});
      tick(s);
      while (s.air) tick(s);
      for(let i=0;i<21;i++) tick(s);
      assert.equal(!!s.air,lead<.14);
      assert.equal(s.buffer,0);
      assert.equal(s.bails,0);
    }
  }
});

test('a recorded v21 Whiteout line keeps its original lateral samples', () => {
  Ride.setCourse(3);
  const replay=Challenges.resolve('FQMAAb8JKkcJIX8J_38J_38J_38JPw');
  assert.equal(Math.round(replay.time/Ride.dt),903);
  assert.equal(require(path.join(src,'ghost')).playback(replay.track,.41).x,1.8);
});

test('opt-in GPU timing never waits, credits a different run or reports disjoint results', () => {
  const Run=require(path.join(src,'run'));
  assert.equal(Run.gpuTimer({getExtension:()=>null}),null);
  const m=Run.meter(), retry=Run.meter();
  let ready=false, disjoint=false, open=false, deleted=0, reads=0;
  const query={};
  const timer=Run.gpuTimer({
    QUERY_RESULT_AVAILABLE:1, QUERY_RESULT:2,
    getExtension:()=>({TIME_ELAPSED_EXT:3,GPU_DISJOINT_EXT:4}),
    createQuery:()=>query,
    getParameter:()=>disjoint,
    getQueryParameter(q,k){
      assert.equal(q,query);
      if(k===1) return ready;
      assert.ok(ready&&!disjoint);
      reads++;
      return 4250000;
    },
    beginQuery(){ assert.ok(!open); open=true; },
    endQuery(){ assert.ok(open); open=false; },
    deleteQuery(){ deleted++; }
  });
  function draw(m,n){for(let i=0;i<n;i++) if(timer.begin(m)) timer.end();}
  draw(m,13);
  assert.equal(reads,0);
  ready=true;
  draw(m,4);
  assert.equal(m.gpu.samples,1);
  assert.equal(m.gpu.duration,.00425);
  disjoint=true;
  draw(m,12);
  disjoint=false;
  draw(retry,12);
  assert.equal(retry.gpu.samples,0);
  assert.equal(reads,1);
  draw(retry,12);
  assert.equal(retry.gpu.samples,1);
  timer.dispose();
  assert.equal(deleted,1);
});

test('a buffered assisted jump stays on all 63 ordinary flight ramps up to the lip', () => {
  let total=0;
  for (const course of Ride.courses.keys()) {
    Ride.setCourse(course);
    for (const f of Ride.features) {
      if (f.type!=='jump'||f.shape!=='flight'||f.gap||f.drop||f.wire) continue;
      const s=rider({v:32,x:f.x,z:f.z-1});
      for (let i=0;i<90 && !s.air;i++) tick(s,{jump:i===0});
      assert.equal(s.launchFrom,'ramp');
      assert.ok(f.end-s.z>1.7 && f.end-s.z<=2.5);
      assert.ok(!s.perfect);
      total++;
    }
  }
  assert.equal(total,63);
});


test('every mountain has a bypassable soft line, clear of ice and tunnel floors',()=>{
  for(const id of Ride.courses.keys()){
    Ride.setCourse(id);
    let deepest=0, sample;
    for(let z=100;z<Ride.length;z+=3) for(let x=-8;x<=8;x+=2){
      const d=Ride.driftAt(x,z);
      assert.ok(d>=0 && d<=1);
      if(Ride.iceAt(x,z)===1 || Ride.shelter(x,z)===1) assert.equal(d,0);
      if (d>deepest) {deepest=d;sample={x,z};}
    }
    assert.ok(deepest>.8,'Missing drift on '+Ride.courses[id].name);
    assert.ok(Ride.driftAt(-sample.x,sample.z)<.1);
    const current=rider({...sample,v:30}), previous=rider({...sample,v:30,oldGlide:true});
    let peak=0;
    for(let i=0;i<26;i++){
      tick(current);tick(previous);
      peak=Math.max(peak,current.looseSnow);
    }
    assert.ok(current.v<previous.v-.4 && peak>.35,Ride.courses[id].name);
  }
  Ride.setCourse(0);
});
