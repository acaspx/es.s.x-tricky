'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname,fs.existsSync(path.join(__dirname,'../src/ride.js')) ? '..' : '../public');
const Ride = require(path.join(root,'src/ride'));
const Soundscape = require(path.join(root,'src/soundscape'));
const Challenges = require(path.join(root,'src/challenges'));
const Festival = require(path.join(root,'src/festival'));

test('a committed edge can cross stick neutral, but a delay, brake or repeat cancels the change',()=>{
  Ride.setCourse(0);
  function carve(gap,dir,oldTransfer=false,brake=false) {
    const s = Object.assign(Ride.start('style','nova'),{v:25,oldTransfer});
    for(let i=0;i<55+gap;i++) {
      const x = i<50 ? 1 : i<50+gap ? 0 : dir;
      Ride.tick(s,{...Ride.empty(),x,y:brake && i===50 ? -1 : 0});
    }
    return s;
  }
  for (const gap of [0,7,12]) {
    const now=carve(gap,-1), prev=carve(gap,-1,true);
    assert.equal(now.transitions,1);
    assert.equal(now.edgeReleases,1);
    assert.equal(now.drivePeak,prev.drivePeak+2);
    assert.equal(now.driveTime,prev.driveTime);
    assert.ok(now.vx < prev.vx);
    assert.equal(prev.transitions,0);
  }
  assert.equal(carve(18,-1).transitions,0);
  assert.equal(carve(4,1).transitions,0);
  assert.equal(carve(4,-1,false,true).transitions,0);
});

test('signature spin-outs require a new tap, clean catch and enough air for a full 360',()=>{
  Ride.setCourse(0);
  for(const rider of Ride.roster.ids) for(const variation of [0,1]) {
    function run(section,held) {
      const s=Ride.practice(section,rider);
      s.assist=true;
      s.gear={variation};
      if(section==='flight') s.superPower=100;
      let tapped=false, rotations=0;
      const dir=variation?-1:1;
      for(let j=0;j<2000&&!s.finish;j++) {
        const window=Ride.spinOutOpen(s);
        const x=held ? (s.air ? dir : 0) : window&&!tapped ? dir : 0;
        if(window) tapped=true;
        Ride.tick(s,{...Ride.empty(),x,special:!s.air && s.z>=(section==='flight'?789:60) && !s.specials});
        if (s.followSpin) {
          assert.equal(s.followSpin,dir);
          assert.equal(s.special,1);
          rotations=Math.max(rotations,s.spins);
        }
      }
      assert.ok(s.finish);
      assert.equal(s.bails,0);
      assert.equal(s.specials,1);
      assert.equal(rotations,s.spinOuts);
      assert.equal(s.followSpin,0);
      return s;
    }
    const fresh=run('signature',false), held=run('signature',true);
    assert.equal(held.spinOuts,0);
    assert.equal(fresh.spinOuts,1);
    assert.equal(fresh.score-held.score,1020);
    assert.equal(run('super',false).spinOuts,0);
    assert.equal(run('flight',false).spinOuts,1);
  }
});

function transfer(i,scheme,speed,phase,record=false) {
  Ride.setCourse(i);
  const c=Ride.courses[i];
  const s=Ride.practice('fork'+(c.park.side>0?11:10),'nova');
  s.assist=scheme==='assist';
  s.pro=scheme==='pro';
  const log=record && Challenges.begin(s);
  const f=Ride.features.find(f=>f.takeoff);
  const attempt=f.popStart+(f.popEnd-f.popStart)*phase;
  for(let j=0;j<2200&&!s.finish;j++) {
    const k=Ride.empty();
    k.y=!s.air && !s.rail ? speed===1 ? -1 : speed===3 ? 1 : 0 : 0;
    if(speed===2) k.boost=true;
    const before=s.x;
    if(s.rail?.takeoff){
      if(s.assist) k.grab=s.z>=attempt;
      else k.jump=(s.z>=5580 && s.z<attempt && phase<2);
    }
    if(record) Challenges.input(log,k);
    Ride.tick(s,k);
    assert.ok(Math.abs(s.x-before)<.27,'discontinuous rail contact');
  }
  assert.ok(s.finish);
  return {s,log};
}

test('gold transfers on seven mountains with three timing schemes and four approaches',()=>{
  for(let i=0;i<7;i++) for(const scheme of ['assist','manual','pro'])
    for(const speed of [0,1,2,3]) for(const phase of [.03,.15,.33,.5,.8,.95]) {
      const {s}=transfer(i,scheme,speed,phase);
      assert.equal(s.precisionTransfers,1,[i,scheme,speed,phase].join('/'));
      assert.equal(s.transfers,1);
      assert.equal(s.gates,2);
      assert.equal(s.routeCleared,true);
      assert.equal(s.bails,0);
    }
});
test('leave early, miss the mark or simply coast through without receiving the bonus',()=>{
  for(let i=0;i<7;i++) for(const scheme of ['assist','manual','pro'])
    for(const speed of [0,1,2,3]) for(const phase of [-1,1.2,5]) {
      const {s}=transfer(i,scheme,speed,phase);
      assert.equal(s.precisionTransfers,0);
    }
});
test('a recorded transfer replays exactly and cannot be confused with the previous 16-route format',()=>{
  for(let i=0;i<7;i++) {
    const {s,log}=transfer(i,'manual',0,.5,true);
    const replay=Challenges.resolve(Challenges.encode(log));
    assert.equal(replay.score,s.score);
    assert.equal(replay.time,s.time);
    log.bytes[0]=16;
    assert.throws(()=>Challenges.resolve(Challenges.encode(log)),/Unknown replay/);
  }
});
test('open and sheltered branches share the same roof, weather and surface mix in every climate',()=>{
  const beds=new Set();
  for(const [i,c] of Ride.courses.entries()) {
    Ride.setCourse(i);
    const key=Soundscape.ambient(i);
    beds.add(key);
    assert.ok(fs.statSync(path.join(root,'assets',key+'.mp3')).size>20000);
    assert.equal(c.galleries.length,4);
    for(const roof of c.galleries){
      const z=(roof.start+roof.end)/2;
      const low=roof.side*5;
      assert.equal(Ride.route(Ride.forkAt(z),roof.side).high,false);
      const scene=Object.assign(Ride.start(),{v:36,z,x:low,course:i});
      const inside=Soundscape.surface(scene), outside=Soundscape.surface({...scene,x:-low});
      assert.equal(inside.cover,1);
      assert.equal(outside.cover,0);
      assert.ok(inside.environment<outside.environment);
      assert.equal(Ride.gust(i,z,0,low),0);
      assert.ok(Ride.gust(i,z,0,-low)>0);
      Festival.visit(i,{z:roof.start,time:0},roof.end-roof.start,(kind,x,at)=>{
        if(at<roof.start || at>=roof.end) return;
        assert.ok(!['lift','cabin'].includes(kind));
        if(/^(?:fan|wave|beacon|windsock|lantern|windpost|lookout|derrick)/.test(kind))
          assert.ok(x*low<=0,kind+' in roof at '+at);
      });
    }
  }
  assert.equal(beds.size,7);
});

test('decoding after a course change or mute cannot start a stale ambience',async()=>{
  const pending=new Map(), voices=[];
  const param=()=>({cancelScheduledValues(){},setTargetAtTime(){}});
  const link={connect(target){return target;}};
  const ctx={currentTime:0,createGain:()=>({...link,gain:param()}),
    decodeAudioData:async path=>({path}),createBufferSource:()=>({...link,
      start(){this.live=true;voices.push(this);},stop(){this.live=false;}
    })};
  const fetch=async name=>({ok:true,arrayBuffer:()=>name.includes('weather/')
    ? new Promise(resolve=>pending.set(name,()=>resolve(name))) : Promise.resolve(name)});
  const source=fs.readFileSync(path.join(root,'src/slopeside.js'),'utf8');
  const audio=vm.runInNewContext(source+'\nslopeside',{fetch,Soundscape})(ctx,{});
  const turn=()=>new Promise(resolve=>setImmediate(resolve));
  const weather=()=>voices.filter(v=>v.live&&v.buffer.path.includes('weather/'));
  audio.prepare('nova',0);
  audio.prepare('nova',6);
  await turn();
  pending.get('assets/weather/fir.mp3')();
  await turn();
  assert.equal(weather().length,0);
  pending.get('assets/weather/dunes.mp3')();
  await turn();
  assert.equal(weather().length,1);
  audio.prepare('nova',5);
  audio.stop();
  await turn();
  pending.get('assets/weather/glacier.mp3')();
  await turn();
  assert.equal(weather().length,0);
});
