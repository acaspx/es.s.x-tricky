'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const src = path.resolve(__dirname,fs.existsSync(path.join(__dirname,'../src/ride.js')) ? '../src' : '../public/src');
const Ride = require(path.join(src,'ride'));
const Rhythm = require(path.join(src,'rhythm'));
const Ghost = require(path.join(src,'ghost'));
const Challenges = require(path.join(src,'challenges'));

function perform(path, rider='nova', scheme='assist', failure=false) {
  const s = Ride.practice(path==='super'?'super':'airpair',rider);
  s.assist = scheme==='assist';
  s.pro = scheme==='pro';
  const k=Ride.empty();
  let charge, pose, recovered=false;
  for (let i=0;i<1050 && !s.finish;i++) {
    const a=s.air;
    if (a && charge===undefined) charge=s.charge;
    const button = a<.1 ? '' : a<.56 ? path[0] : a<1.06 ? path[1] : path[2] || path[1];
    k.special=path==='super' && !a && s.z>=60;
    k.jump=button==='1' || button==='2';
    k.grab=button==='1' || button==='x';
    k.boost=button==='2';
    if (failure && a && s.airLength-a<.14) k.y=1;
    Ride.tick(s,k);
    if (a && !s.air) {
      assert.equal(s.stunt,0);
      assert.equal(s.buffer,0);
      assert.equal(s.boostLatch,false);
      if (s.airPairs) assert.ok(recovered);
      return {s,pose};
    }
    if (s.air) {
      assert.equal(s.score,0);
      assert.equal(s.iceStamp,0);
      if (s.chord) { assert.ok(s.charge>=charge); assert.equal(s.boost,false); }
      charge=s.charge;
      if (s.airLength-s.air<.07 && !s.stunt) recovered=true;
      if (s.air>.45 && !pose) pose={...s};
    }
  }
  assert.fail('Missed practice landing');
}

test('all courses, riders, control schemes and link orders reach both poses and land',()=>{
  for (let i=0;i<7;i++) {
    Ride.setCourse(i);
    for (const rider of Ride.roster.ids) for (const scheme of ['assist','manual','pro']) {
      for (const order of ['12','21']) {
        const {s,pose}=perform(order,rider,scheme);
        const label=[i,rider,scheme,order].join('/');
        assert.equal(pose.stunt,order==='12'?1:-1,label);
        assert.deepEqual([s.airPairs,s.backdrafts,s.kickouts,s.bails],[1,1,1,0],label);
        assert.equal(s.iceStamp,2,label);
        assert.equal(s.events.filter(x=>x==='iceRank').length,1,label);
        assert.equal(s.score,s.stars?6040:3620,label);
        assert.equal(s.icePoints,s.score,label);
      }
    }
  }
});

test('only landed work pays. A third switch cannot farm the pair, a missed flip loses it',()=>{
  Ride.setCourse(0);
  for (const [path,score,tier] of [['1',1180,1],['2',1380,1],['11',1180,1],['121',3620,2],['super',9600,3],['',0,0]]) {
    const {s}=perform(path);
    assert.equal(s.score,score);
    assert.equal(s.iceStamp,tier);
  }
  const {s}=perform('12','nova','manual',true);
  assert.deepEqual([s.bails,s.airPairs,s.score,s.iceStamp],[1,0,0,0]);
});

test('X respects a sustained release and an assisted tap. Short and late chords never bank',()=>{
  Ride.setCourse(0);
  for (const kind of ['tap','hold','short','late','old']) {
    const s=Ride.practice('airpair','jett');
    s.assist=true;
    s.oldGrips=kind==='old';
    const k=Ride.empty();
    let read=false;
    for(let i=0;i<1000;i++) {
      const a=s.air;
      k.jump=['short','late','old'].includes(kind) && !!a;
      k.grab=!!a && (kind==='late' ? s.airLength-a<.24 : a<({hold:.46,short:.14,old:1,tap:.025})[kind]);
      Ride.tick(s,k);
      if(s.air>.77 && !read) {
        read=true;
        if(kind==='tap') assert.ok(s.hand>.95);
        if(kind==='hold') assert.ok(s.hand<.01);
      }
      if(a && !s.air) break;
    }
    assert.ok(read);
    assert.equal(s.backdrafts,0);
    assert.equal(s.iceStamp,0);
  }
});

test('both graphics paths use the same binding and edge positions. The podium releases both boots',()=>{
  const distance=(a,b)=>Math.hypot(...a.map((n,i)=>n-b[i]));
  for(const rider of Ride.roster.ids) {
    const reuse={};
    for(const stunt of [1,-1,.7,-.4,0]) {
      const p=Rhythm.pose({rider,air:.55,airLength:1.8,stunt},.55,rider==='nova',rider,reuse);
      for(const d of [-1,1]) {
        const pin=Rhythm.deckPoint(p.move,d*p.fit.stance,.138,0,[]);
        const gap=distance(pin,Rhythm.foot(p,d));
        if(stunt>=0 || d>0) assert.ok(gap<1e-7);
        else assert.ok(gap>.01);
        if(stunt===1 || (stunt===-1 && d<0)) {
          const grip=Rhythm.deckPoint(p.move,stunt===1?.53*d:-.72,.055,-.154,[]);
          assert.ok(distance(grip,Rhythm.arm(p,d))<1e-7);
        }
      }
    }
    const p=Rhythm.pose({rider,showBoard:true,deckSpan:1.08},.5,rider==='nova',rider,reuse);
    assert.ok(Math.abs(Rhythm.deckPoint(p.move,-1.08,0,0,[])[1])<1e-6);
    assert.equal(Rhythm.foot(p,1)[1],.138);
    assert.ok(distance(Rhythm.arm(p,-1),Rhythm.deckPoint(p.move,.16,.01,.156,[]))<1e-7);
    const neutral=Rhythm.pose({rider},0,rider==='nova',rider,reuse);
    assert.equal(neutral.contact,false);
    assert.equal(neutral.move.rz,0);
  }
});

test('challenge v21 plays both signed grips. v19 interprets the original keys',()=>{
  Ride.setCourse(0);
  const s=Ride.practice('sprint','cosmo'), log=Challenges.begin(s);
  const k=Ride.empty();
  while(!s.finish && log.ticks<Challenges.maxTicks) {
    k.jump=s.air>.08;
    k.grab=k.jump && s.air<.65;
    k.boost=k.jump && !k.grab;
    Challenges.input(log,k);
    Ride.tick(s,k);
  }
  const {score,time,track}=Challenges.resolve(Challenges.encode(log));
  assert.equal(score,s.score);
  assert.equal(time,s.time);
  assert.ok(Ghost.valid(track));
  for(const sign of [1,-1]) {
    const i=track.grips.indexOf(sign*100);
    assert.ok(i>=0);
    assert.equal(Ghost.playback(track,i/12).stunt,sign);
  }
  assert.equal(Ghost.valid({...track,grips:track.grips.slice(1)}),false);
  assert.equal(Ghost.valid({...track,grips:track.grips.map(()=>101)}),false);
  Ride.setCourse(0,'v20');
  const legacy=Ride.practice('sprint','cosmo');
  legacy.oldGrips=true;
  const old=Challenges.begin(legacy);
  old.bytes[0]=19;
  while(!legacy.finish && old.ticks<Challenges.maxTicks) {
    k.jump=k.grab=!!legacy.air;
    k.boost=false;
    Challenges.input(old,k);
    Ride.tick(legacy,k);
  }
  const replay=Challenges.resolve(Challenges.encode(old));
  assert.equal(replay.track.grips,undefined);
  assert.equal(replay.score,legacy.score);
});

test('rank clips honor mute, captions, cooldown, a higher rank and fresh attempts',()=>{
  const played=[];
  const prefs={announcer:true,captions:true,mute:false,voiceLevel:80}, caption={};
  class Audio {
    constructor(src){this.src=src;}
    play(){played.push(this.src);return Promise.resolve();}
    pause(){}
  }
  const booth=vm.runInNewContext(fs.readFileSync(path.join(src,'booth.js'),'utf8')+'; commentary',
    {Audio,clearTimeout(){},setTimeout(){}})(prefs,caption);
  booth.warmRanks();
  const s={time:2,iceStamp:1};
  booth.rank(s);booth.rank(s);
  s.iceStamp=2;booth.rank(s);
  s.iceStamp=3;booth.rank(s);
  assert.match(caption.textContent,/PEAK/);
  booth.rank({...s,iceStamp:1});
  prefs.mute=true;booth.rank({...s});
  assert.equal(played.length,4);
  prefs.announcer=false;booth.rank({...s});
  assert.equal(played.length,4);
  for(const [i,id] of ['icy','frosty','peak'].entries()) {
    assert.equal(played[i],'assets/booth/'+id+'.mp3');
    assert.ok(fs.statSync(path.join(src,'..',played[i])).size>12000);
  }
});

test('Kestrel Trick Run reaches PEAK by variety alone and resets skill after a long gap',()=>{
  Ride.setCourse(0);
  const s=Ride.start('style','nova'), k=Ride.empty();
  const order=['1','12','2','21','12'];
  const ranks=[];
  for(let i=0;i<4400 && s.landed<5;i++){
    const a=s.air, button=order[s.landed]?.[Number(a>.54)];
    k.jump=a>.1 && !!button;
    k.grab=k.jump && button==='1';
    k.boost=k.jump && !k.grab;
    Ride.tick(s,k);
    if(a && !s.air) ranks.push(s.iceRank);
  }
  assert.deepEqual(ranks,[1,2,1,2,3]);
  assert.equal(s.supers,0);
  assert.equal(s.chain,3);
  assert.ok(s.icePoints>=9000 && s.iceSkill>=4);
  const line={};
  assert.ok(Rhythm.riderTrail(s,line));
  assert.equal(line.burst,1);
  s.reduced=true;
  assert.equal(Rhythm.riderTrail(s,line),false);
});

test('a chord does not turn into boost or a second jump when its buttons release separately',()=>{
  Ride.setCourse(0);
  for (const assist of [true,false]) for (const releaseFirst of ['boost','jump']) {
    const s=Ride.practice('airpair','nova'), k=Ride.empty();
    s.assist=assist;
    let landed=false;
    for(let i=0;i<800;i++) {
      const a=s.air;
      if (a>.1) k.jump=k.boost=true;
      if (a && s.airLength-a<.075) k[releaseFirst]=false;
      Ride.tick(s,k);
      if(a && !s.air) landed=true;
      if (landed) {
        assert.equal(s.buffer,0);
        assert.equal(s.boostLatch,false);
        assert.equal(s.boost,false);
        assert.equal(s.air,0);
        if(s.time-s.landingTime>.23) break;
      }
    }
    assert.ok(landed);
    assert.equal(s.kickouts,1);
  }
});

test('signature contact follows the moving deck through the held beat', () => {
  const pose = (rider,special,variation=0,superMove=false) =>
    Rhythm.pose({rider,air:1,airLength:2.5,bigAir:true,special,variation,superMove});
  const near = (a,b) => assert.ok(a.every((x,i) => Math.abs(x-b[i]) < 1e-7));
  for (let i=35; i<=65; i++) {
    const u = i/100, dom = pose('jett',u), yuna = pose('mika',u,1);
    assert.ok(dom.move.y > 2 && dom.rotor === 1);
    near(Rhythm.arm(dom,1), Rhythm.deckPoint(dom.move,0,-.063,0,[]));
    near(Rhythm.foot(yuna,1), [yuna.fit.stance,.378,-.08]);
    near(Rhythm.foot(yuna,1),Rhythm.deckPoint(yuna.move,yuna.fit.stance,.138,0,[]));
    assert.ok(Rhythm.foot(yuna,-1)[1] > .6);
    if (i>=39 && i<=56) {
      const monk = pose('rook',u,0,true);
      for (const d of [-1,1]) {
        near(Rhythm.arm(monk,d),Rhythm.deckPoint(monk.move,.48*d,.046,-.17,[]));
        near(Rhythm.foot(monk,d),Rhythm.deckPoint(monk.move,d*monk.fit.stance,.138,0,[]));
      }
    }
  }
  assert.ok(pose('cosmo',.56).move.ry < pose('cosmo',.44).move.ry);
  assert.ok(pose('nova',.33,0,true).fan * pose('nova',.67,0,true).fan < 0);
});

test('all 24 move paths are distinct, seekable and return to both bindings', () => {
  const paths = new Set(), scratch = {};
  for (const rider of Ride.roster.ids) for (const style of [0,1,2]) {
    const clip = [];
    for (let i=0;i<=120;i++) {
      const state = {rider,air:1,airLength:2.5,bigAir:true,special:i/120,
        gear:{variation:style%2},superMove:style===2};
      const p = Rhythm.pose(state,1,false,rider,scratch);
      const frame = [p.move.x,p.move.y,p.move.z,p.move.ry,p.move.rx,p.move.rz,
        p.move.bank,p.move.flip,...Rhythm.arm(p,1),...Rhythm.arm(p,-1),
        ...Rhythm.foot(p,1),...Rhythm.foot(p,-1)];
      assert.ok(frame.every(Number.isFinite));
      if (i===0 || i===120) {
        for (const d of [-1,1]) assert.ok(Rhythm.foot(p,d).every((x,i) => x === [d*p.fit.stance,.138,0][i]));
        assert.equal(p.rotor+p.pivot+p.clutch+Math.abs(p.fan),0);
      }
      if (i%15===0) {
        const fresh = Rhythm.pose(state,1,false,rider);
        assert.deepEqual(Rhythm.arm(p,1),Rhythm.arm(fresh,1));
        assert.deepEqual(Rhythm.foot(p,-1),Rhythm.foot(fresh,-1));
        clip.push(frame);
      }
    }
    paths.add(JSON.stringify(clip));
  }
  assert.equal(paths.size,24);
});


test('lead foot mirrors the rig, never the control axis, grip or steering cost',()=>{
  Ride.setCourse(0);
  const runs=['regular','goofy'].map(stance=>Object.assign(Ride.start('race','jett'),{stance,v:29,z:15}));
  const k=Ride.empty();
  let prev=0;
  for(let i=0;i<130;i++){
    k.x=i<36?1:i<72?-1:0;
    for (const s of runs) Ride.tick(s,k);
    const [a,b]=runs, left=Rhythm.pose(a), right=Rhythm.pose(b);
    assert.deepEqual([a.v,a.x,a.z],[b.v,b.x,b.z]);
    assert.equal(left.lead,-1);
    assert.equal(right.lead,1);
    assert.equal(a.noseAngle,b.noseAngle);
    assert.ok(Math.abs(a.noseAngle-prev)<.17);
    prev=a.noseAngle;
    for(const p of [left,right]){
      assert.ok(p.lead*Math.sin(p.boardYaw)>0);
      if (i===30) assert.ok(p.lead*Math.cos(p.boardYaw)>.2);
      if (i===68) assert.ok(p.lead*Math.cos(p.boardYaw)<-.2);
    }
    if(i===30) assert.ok(a.noseAngle>.5);
    if(i===68) assert.ok(a.noseAngle<-.5);
  }
  assert.ok(Math.abs(prev)<.025);
  const track=Ghost.begin(runs[0]);
  assert.equal(Ghost.playback(track,0).stance,'regular');
  const s=Ride.practice('sprint','jett');
  s.stance='regular';
  const log=Challenges.begin(s);
  assert.equal(log.bytes[3]&64,64);
});

test('Dom tucks at the hip without a split or a crossing boot through the overhead spin',()=>{
  for(const bigAir of [true,false]) for(const stance of ['regular','goofy']){
    let last;
    for(let i=0;i<=180;i++){
      const p=Rhythm.pose({rider:'jett',stance,special:i/180,bigAir,air:1,airLength:2.4});
      const lead=Rhythm.foot(p,1),trail=Rhythm.foot(p,-1);
      assert.ok(lead[0]>.24 && trail[0]<-.24 && lead[0]-trail[0]<.83);
      if(p.move.y>p.top+.33 && p.move.y<p.top+.94)
        assert.ok(p.move.z < -.53, 'deck clears the visor on release and catch');
      if(p.rotor===1){
        assert.ok(lead[1]<p.top-.48 && lead[1]>trail[1]+.1);
        assert.ok(Math.abs(lead[2])<.1 && trail[2]>.16);
      }
      if(last) assert.ok(Math.hypot(...lead.map((n,j)=>n-last[j]))<.045);
      last=lead;
    }
  }
});
