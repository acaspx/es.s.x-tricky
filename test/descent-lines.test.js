'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = path.resolve(__dirname,fs.existsSync(path.join(__dirname,'../src/ride.js')) ? '../src' : '../public/src');
const Ride = require(path.join(src,'ride'));
const Soundscape = require(path.join(src,'soundscape'));

function measure() {
  let sweep=0, wall=0, heading=Math.atan(Ride.heading(155));
  for (let z=160; z<Ride.length; z+=5) {
    const a=Math.atan(Ride.heading(z));
    sweep+=Math.abs(a-heading);
    heading=a;
    wall=Math.max(wall,Ride.wallAt(z));
  }
  return {sweep,wall};
}

test('all seven mountains gain sweeping turns, taller banks and two sheltered passages',()=>{
  for (const [id,course] of Ride.courses.entries()) {
    Ride.setCourse(id,'v20');
    const old=measure();
    assert.ok(!Ride.features.some(f=>f.run));
    assert.equal(Ride.glaze(0,755),0);
    Ride.setCourse(id);
    const now=measure();
    assert.ok(now.sweep>old.sweep*1.05 && now.wall>old.wall*1.4,course.name);
    const {arch,cut}=course.linePlan;
    assert.ok(arch[1]-arch[0]>=40 && cut[1]-cut[0]>=112);
    for (const [start,end] of [arch,cut]) {
      const mid=(start+end)/2;
      assert.ok(Ride.vault(mid));
      assert.equal(Ride.cavernLight(mid),1);
      for (let z=start; z<=end; z+=4) {
        const [left,roof]=Ride.vaultPoint(-1,9,z);
        const [right,top]=Ride.vaultPoint(1,9,z);
        assert.ok(Math.abs(left-right)<1e-6 && roof===top && roof>22);
        assert.ok(Ride.vaultPoint(1,1,z)[0]>Ride.edge+1);
      }
    }
  }
});

// The same inputs until the final seven metres isolate the release bonus
// from the effects of extra speed, upgrades or a different takeoff line.
function jump(f,release) {
  const s=Object.assign(Ride.start('style','nova'),{
    x:Ride.fastLineX(f.run,f.run.start),z:f.run.start+1,v:31,charge:100,assist:false
  });
  let takeoff=null, peak=0;
  for (let i=0; i<1200 && !s.finish; i++) {
    const flying=!!s.air;
    Ride.tick(s,{
      ...Ride.empty(),boost:true,
      x:flying?0:Ride.clamp((Ride.fastLineX(f.run,s.z+5)-s.x-.08*s.vx)*.45,-1,1),
      jump:!flying && s.z>f.end-23 && s.z<f.end-release
    });
    if (!flying && s.air) {
      assert.equal(s.launchFrom,'ramp');
      takeoff={remaining:f.end-s.z,perfect:s.perfect,energy:s.cleanTakeoff,seconds:s.airLength};
    }
    peak=Math.max(peak,s.h);
    if (flying && !s.air) {
      assert.equal(s.bails,0);
      assert.ok(peak<96 && takeoff.seconds<6);
      return {...takeoff,peak};
    }
  }
  assert.fail('Missed landing at '+f.end);
}

test('35 polished runs have a downhill approach and a real, timing-sensitive lip',()=>{
  for (const [id,c] of Ride.courses.entries()) {
    Ride.setCourse(id);
    const runs=Ride.features.filter(f=>f.run);
    assert.equal(runs.length,5);
    for (const f of runs) {
      const {start,foot,end}=f.run;
      const label=c.name+' at '+end;
      assert.ok(end-start>=82 && Ride.rise(start)-Ride.rise(foot)>9,label);
      assert.ok(Ride.glaze(f.x,foot)>.9 && Ride.glaze(f.x+f.w*1.3,foot)===0,label);
      const state={z:(start+foot)/2,v:35,h:0};
      assert.ok(Ride.chuteView(state)>.6,label);
      assert.equal(Ride.chuteView({...state,reduced:true}),0);
      assert.equal(Ride.chuteView({...state,z:end}),0);
      const early=jump(f,7), timed=jump(f,1.3);
      assert.ok(early.remaining<=2.5 && timed.remaining<=1.31,label);
      assert.ok(!early.perfect && timed.perfect && timed.energy>early.energy,label);
      assert.ok(timed.seconds>early.seconds && timed.peak>early.peak,label);
    }
  }
});

test('flight mix stays continuous from takeoff through landing, including shade',()=>{
  for (const [id] of Ride.courses.entries()) {
    Ride.setCourse(id);
    const s=Object.assign(Ride.start('style','nova'),{v:42,launchFrom:'ramp',z:801});
    for (const shade of [0,1]) for (const length of [1,2.15,4.8]) {
      s.air=0;
      s.airLength=length;
      const base=Soundscape.mix(s,false,{},shade);
      let previous=base.music;
      for (let i=1; i<=Math.round(length/Ride.dt); i++) {
        s.air=i*Ride.dt;
        const m=Soundscape.mix(s,false,{},shade);
        assert.ok(Math.abs(previous-m.music)<.005);
        assert.ok(m.music>=.90*base.music && m.music>m.air && m.air>0);
        previous=m.music;
      }
      assert.ok(Math.abs(previous-base.music)<1e-6);
    }
  }
});

test('a saved 0.37.1 sprint replays on the older descent and restores the new mountain',()=>{
  const Challenges=require(path.join(src,'challenges'));
  Ride.setCourse(0);
  const replay=Challenges.resolve('FAAAAQACEf4CJn8CuH8SBX8C_38C_38Can8SBX8CUg');
  assert.equal(replay.score,2860);
  assert.equal(Math.round(replay.time/Ride.dt),947);
  assert.ok(Ride.lineAt(735));
  assert.equal(Challenges.begin(Ride.practice('sprint','nova')).bytes[0],22);
});
