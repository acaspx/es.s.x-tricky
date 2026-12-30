'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = path.resolve(__dirname,fs.existsSync(path.join(__dirname,'../src/ride.js')) ? '../src' : '../public/src');
const R = require(path.join(src,'ride'));
const W = require(path.join(src,'world-tour'));
const Cup = require(path.join(src,'cup'));
const Run = require(path.join(src,'run'));
const Challenges = require(path.join(src,'challenges'));
const step = (s,keys={}) => R.tick(s,{...R.empty(),...keys});

test('neutral settles sooner, countersteering eases in and small inputs preserve fine control',()=>{
  R.setCourse(0);
  function trace(oldLine,reverse,axis=1) {
    const s=Object.assign(R.start('style','nova'),{v:28,oldLine});
    for(let i=0;i<40;i++) step(s,{x:axis});
    const peak=s.vx;
    const trace=[];
    for(let i=0;i<32;i++) {
      step(s,{x:reverse});
      trace.push(s.vx);
    }
    return {trace, peak, first:peak-trace[0], ticks:trace.findIndex(v=>v<(reverse?0:1.52))+1};
  }
  for(const target of [0,-1]) {
    const old=trace(true,target), now=trace(false,target);
    assert.ok(now.ticks>1 && now.ticks<old.ticks);
    if(target) assert.ok(now.first<old.first);
    assert.ok(now.peak>=old.peak && now.peak<15.3);
  }
  assert.ok(trace(false,0,.35).peak < trace(false,0,.75).peak);
  assert.ok(trace(false,0,.75).peak < trace(false,0).peak);
});

test('the gold stripe needs two centered crossings and steering, and braking cancels the carry',()=>{
  R.setCourse(0);
  function cross(dx,aim) {
    const s=R.start('race','nova');
    for(const g of R.forks[0].gates) {
      Object.assign(s,{z:g.z-.1,x:g.x+dx,v:36,vx:0});
      step(s,{x:aim});
    }
    return s;
  }
  const clean=cross(1.55,1), apex=cross(.2,1);
  assert.equal(clean.gates,2);
  assert.equal(clean.lineCarry,0);
  assert.equal(cross(0,0).racingLines,0);
  assert.equal(apex.racingLines,1);
  assert.ok(apex.lineCarry>3);
  step(apex,{y:-1});
  assert.equal(apex.lineCarry,0);
});

test('drifting through a grind earns no points, chain, stamps or meter, while a press still pays',()=>{
  R.setCourse(0);
  const f=R.features.find(f=>f.cutback);
  function slide(tilt) {
    const s=Object.assign(R.start('style','nova'),{x:f.x,z:f.z-.1,v:31});
    step(s);
    assert.equal(s.rail,f);
    while(s.rail && s.time<5) step(s,{x:tilt});
    return s;
  }
  const coast=slide(0);
  assert.equal(coast.freeSlides,1);
  assert.equal(coast.score+coast.grinds+coast.chain+coast.stylePower+coast.lineMask,0);
  assert.equal(slide(.05).score,0);
  assert.ok(slide(1).score>0);
  Object.assign(coast,{finish:true,maxCombo:10,rushes:1});
  assert.deepEqual(Run.goals(0,[],coast).earned,[]);
});

function cutback(i,scheme,variation='clean') {
  R.setCourse(i);
  const s=R.practice('cutback','nova'), f=R.features.find(f=>f.cutback);
  const [entry,exit]=R.courses[i].cutback.gates;
  assert.equal(f.z,R.courses[i].cutback.railZ);
  assert.equal(exit.x,f.x);
  assert.ok(entry.x*exit.x<0);
  s.assist=scheme==='assist';
  s.pro=scheme==='pro';
  if(variation==='miss') s.x=exit.x;
  while(!s.finish && s.time<20) {
    const target=s.z<entry.z && variation!=='miss' ? entry.x : exit.x;
    const steer=R.clamp((target-s.x-s.vx*.08)/2,-1,1);
    const press=s.z>=f.switchAt && variation!=='hold' ? -1 : 1;
    const pop=f.popStart+(variation==='early' ? -2 : 2);
    step(s,{
      x:s.rail ? press : s.air ? 0 : steer,
      grab:!!s.rail && s.assist && s.z>=pop && variation!=='late',
      jump:!!s.rail && !s.assist && s.z>=f.z+9 && s.z<pop
    });
  }
  assert.ok(s.finish);
  return s;
}

test('every violet cutback is rideable in all controls, and missed gates, missing switches or bad timing give no bonus',()=>{
  for(let i=0;i<R.courses.length;i++) {
    for(const scheme of ['assist','manual','pro']) {
      const s=cutback(i,scheme);
      assert.deepEqual([s.cutGates,s.railSwaps,s.cutbacks,s.bails],[2,1,1,0],i+' '+scheme);
    }
    for(const variation of ['miss','hold','early','late'])
      assert.equal(cutback(i,'assist',variation).cutbacks,0,i+' '+variation);
  }
});

test('the sixth fork pays for a switched transfer only after landing on the second rail',()=>{
  for(let i=0;i<R.courses.length;i++) for(const pop of [true,false]) {
    R.setCourse(i);
    const s=R.practice('fork'+(R.courses[i].park.side>0?11:10),'nova');
    const f=R.features.find(f=>f.takeoff);
    s.assist=true;
    while(!s.finish && s.time<30) {
      if(!s.precisionTransfers) assert.equal(s.switchTransfers,0);
      step(s,{x:s.rail===f ? s.z>f.switchAt ? -1 : 1 : 0,grab:pop && s.rail===f && s.z>=f.popStart+2});
    }
    assert.ok(s.finish);
    assert.equal(s.railSwaps,1);
    assert.equal(s.switchTransfers,Number(pop));
  }
});

function duel(player,kai) {
  R.setCourse(0);
  const data=W.restore({events:[{stars:1,attempts:1,best:173},{stars:1,attempts:1,best:18000}]},'nova');
  const s=R.start('race','nova');
  W.setup(s,data,2);
  const rival=s.chapter.rival;
  Object.assign(s,{time:172,v:35,z:R.length-player});
  Object.assign(rival,{v:30,z:R.length-kai});
  step(s);
  W.observe(s,R.length);
  return {s,data,rival};
}
test('photo finishes use fractional times in both orders and agree across Cup and World Tour',()=>{
  for(const win of [true,false]) {
    const {s,data,rival}=win ? duel(.01,.2) : duel(.18,.03);
    assert.ok(s.finish && rival.done>172 && s.time>172 && Math.max(s.time,rival.done)<172+1/120);
    assert.equal(s.time<rival.done,win);
    assert.equal(s.place,win?1:2);
    assert.equal(Cup.raceOrder(s)[0],win?'nova':'KAI');
    assert.ok(s.chapter.photo && Math.abs(s.chapter.margin)<.3);
    assert.equal(s.chapter.margin>0,win);
    assert.equal(W.award(data,s).won,win);
    assert.equal(W.restore(data,'nova').events[2].last,Math.abs(s.chapter.margin));
    assert.equal(W.award(data,s),null);
  }
});
test('an exact tie goes to the rider and a 29.99 m lead cannot round up to two stars',()=>{
  const {s,data,rival}=duel(.01,.2);
  s.chapter.margin=null;
  rival.done=s.time;
  W.observe(s,R.length);
  assert.equal(s.chapter.tie,true);
  assert.equal(s.chapter.margin,0);
  assert.equal(W.award(data,s).stars,1);
  const close=duel(.01,29.99);
  assert.equal(W.award(close.data,close.s).stars,1);
  const clear=duel(.01,30.05);
  assert.equal(W.award(clear.data,clear.s).stars,2);
});

test('race classification respects an exact tie and multiple riders finishing on the same tick',()=>{
  R.setCourse(0);
  const run=()=>Object.assign(R.start('race','nova'),{z:R.length-.14,v:33,time:172});
  const reference=run();
  step(reference);
  const s=run();
  const [behind,tied,ahead]=s.rivals;
  Object.assign(behind,{z:R.length-.18,v:29});
  Object.assign(tied,{z:R.length,done:reference.time});
  Object.assign(ahead,{z:R.length-.03,v:31});
  step(s);
  assert.ok(behind.done>s.time && ahead.done<s.time && tied.done===s.time);
  assert.equal(s.place,2);
  assert.deepEqual(Cup.raceOrder(s).slice(0,4),[ahead.name,'nova',tied.name,behind.name]);
});

test('a frozen 0.34 sprint still finishes at its recorded tick',()=>{
  R.setCourse(0);
  const replay=Challenges.resolve('EgAAAhkJJ38JJ38B_38B_38B_38B1A');
  assert.equal(Math.round(replay.time*120),1055);
  assert.equal(replay.score,0);
});
