'use strict';
const assert = require('node:assert/strict');
const {test}=require('node:test');
const path=require('node:path');
const fs=require('node:fs');
const base=path.resolve(__dirname,fs.existsSync(path.join(__dirname,'../src'))?'../src':'../public/src');
const Ride=require(path.join(base,'ride'));
const W=require(path.join(base,'world-tour'));
const Cup=require(path.join(base,'cup'));
const Roster=require(path.join(base,'roster'));
const Locker=require(path.join(base,'locker'));

function event(data,i,values={},distance=1,series=false) {
  Ride.setCourse(0);
  const s=Ride.start(W.events[i].mode,data.rider);
  W.setup(s,data,i,series);
  Object.assign(s,{finish:true,time:170,z:Ride.length},values);
  if(s.chapter.rival) s.chapter.margin=distance;
  return s;
}
function simulate(data,i,active) {
  const s=event(data,i,{time:0,z:0,finish:false,assist:true});
  s.chapter.margin=null;
  const keys=Ride.empty();
  while(!s.finish && s.time<350) {
    if(active) {
      keys.grab=!!s.air && (s.air<.03 || Ride.switchOpen(s));
      keys.y=s.air ? 0 : 1;
      keys.boost=true;
      const f=Ride.forks.find(line=>line.end>s.z);
      const target=!f || s.z<f.start-130 ? 0 : f.gates[s.z<f.gates[0].z ? 0 : 1].x;
      keys.x=s.air || s.rail ? 0 : Ride.clamp((target-s.x-s.vx*.08)/2,-1,1);
    }
    Ride.tick(s,keys);
    W.observe(s,Ride.length);
  }
  return s;
}
test('all riders have separate World Tour state, gear, gates and rank after reload',()=>{
  const best={worldTour:{},medals:{},titles:{},gear:{}};
  for (const id of Roster.ids) {
    let data=best.worldTour[id]=W.restore(null,id);
    assert.equal(W.status(data).rank,'Rookie');
    assert.equal(Locker.catalogue(id,best)[8].open,false);
    assert.equal(Locker.jackets(id,best)[9].open,false);
    assert.throws(()=>event(data,2));
    assert.match(W.quote(data,0),new RegExp(Roster.get(id).name));
    const bronze=event(data,0,{place:3});
    assert.equal(W.award(data,bronze).earned,100);
    assert.equal(W.award(data,bronze),null);
    assert.equal(W.award(data,event(data,0,{place:4},-20)).earned,0);
    assert.equal(W.award(data,event(data,0)).earned,200);
    assert.equal(W.award(data,event(data,1,{score:17999})).stars,0);
    assert.throws(()=>event(data,2));
    assert.equal(W.award(data,event(data,1,{score:18000})).stars,1);
    assert.equal(W.award(data,event(data,1,{score:45000})).stars,3);
    assert.equal(W.award(data,event(data,2,{place:2},-23)).stars,0);
    assert.equal(W.status(data).complete,false);
    const duel=event(data,2,{},75);
    assert.deepEqual(duel.rivals.map(r=>r.name),['KAI']);
    assert.equal(W.award(data,duel).earned,300);
    data=best.worldTour[id]=W.restore(JSON.parse(JSON.stringify(data)),id);
    assert.equal(W.status(data).rank,'Ridge ace');
    assert.equal(W.status(data).xp,900);
    assert.equal(W.award(data,event(data,2,{},30)).earned,0);
    assert.equal(W.status(data).xp,900);
    assert.equal(Locker.catalogue(id,best)[8].kit.boardName,'Goldwing');
    assert.equal(Locker.jackets(id,best)[9].open,true);
    assert.equal(Locker.kit(id,{coat:9,board:7},0,Locker.rewards(id,best)).coatName,'Polar flare');
  }
});
test('incomplete runs and corrupt or out-of-order saves cannot grant tour rewards',()=>{
  const data=W.restore({events:[{attempts:1,stars:-1},{attempts:1,stars:2},{attempts:1,stars:100}]});
  assert.equal(W.status(data).xp,0);
  for (const wrong of [{finish:false},{online:true},{practice:{}},{challenge:{}},{round:0},{rider:'jett'},{course:1}])
    assert.equal(W.award(data,event(data,0,wrong)),null);
  assert.equal(data.events[0].attempts,0);
  assert.equal(Locker.kit('nova',{board:8,coat:9},0,Locker.rewards('nova',{})).board,0);
});
test('Kai remembers the player’s lines, a close loss and late passes',()=>{
  const data=W.restore();
  W.award(data,event(data,0));
  W.award(data,event(data,1,{score:25000}));
  const run=event(data,2,{routes:[0,2,4]},79);
  run.chapter.high=2;
  W.award(data,run);
  assert.equal(event(data,2).chapter.rival.cover,1);
  const last=event(data,2,{finish:false,z:Ride.length-110});
  last.chapter.margin=null;
  last.chapter.rival.z=last.z-20;
  W.observe(last,Ride.length);
  last.chapter.rival.z=Ride.length;
  last.chapter.rival.done=170;
  last.z=Ride.length-4;
  W.observe(last,Ride.length);
  last.z=Ride.length;
  last.finish=true;
  W.observe(last,Ride.length);
  assert.equal(last.chapter.margin,-4);
  assert.equal(last.chapter.late,true);
  assert.equal(W.award(data,last).stars,0);
  assert.match(W.quote(data,2),/close/);
  assert.equal(data.events[2].stars,3);
});
test('accepted Cup records open eligible riders without overwriting solo records or ghosts',()=>{
  const best={titles:{},records:{},raceWins:{},seasons:{nova:[]}};
  for(const [round,e] of Cup.events.entries()) {
    Ride.setCourse(e.course);
    const run=Object.assign(Ride.start(e.mode,'nova'),{finish:true,score:110000,round,time:160,place:1});
    const h=Cup.accept(best.seasons.nova,run);
    if(!round) assert.equal(Roster.progress('mika',best).open,false);
    assert.ok(Cup.save(best,run,h));
    assert.equal(Cup.save(best,run,h),false);
  }
  for(const rider of ['mika','rook','vesper']) assert.equal(Roster.progress(rider,best).open,true);
  assert.deepEqual(best.records,{});
  const expected=best.career;
  delete best.career;
  Cup.backfill(best,'nova','peak');
  assert.deepEqual(best.career,expected);
  best.seasons.nova=[];
  assert.equal(Roster.progress('vesper',best).open,true);
});
for(const id of ['nova','jett']) test('scripted '+id+' chapter, including a missed target and a real duel',()=>{
  const data=W.restore(null,id);
  for(let i=0;i<3;i++) {
    const idle=simulate(data,i,false);
    assert.equal(W.award(data,idle).stars,0);
    const s=simulate(data,i,true);
    assert.ok(s.finish);
    const result=W.award(data,s);
    assert.ok(result.unlocked);
    assert.ok(result.stars>0);
  }
  assert.ok(W.status(data).complete);
});

test('Kai sets a bounded duel pace at the grid and all riders have their own opening lines',()=>{
  const voices=new Set();
  for (const id of Roster.ids) {
    const d=W.restore(null,id);
    for(let i=0;i<3;i++) voices.add(W.reply(d,i));
    W.award(d,event(d,0,{time:183}));
    W.award(d,event(d,1,{score:19000}));
    const slow=event(d,2).chapter.rival;
    W.award(d,event(d,0,{time:154}));
    assert.equal(slow.pace,31.65);
    assert.equal(event(d,2).chapter.rival.pace,33.55);
  }
  assert.equal(voices.size,24);
});

test('Platinum needs one qualifying run, survives slower reruns and never adds XP beyond nine stars',()=>{
  const d=W.restore();
  assert.equal(W.startReplay(d),false);
  const settle=(i,values,margin)=>W.award(d,event(d,i,values,margin));
  assert.equal(settle(0,{place:1,time:165.01}).level,3);
  assert.equal(settle(0,{place:2,time:164}).level,2);
  assert.equal(W.grade(d.events[0]),3);
  const win=settle(0,{place:1,time:165});
  assert.equal(win.level,4);
  assert.equal(win.promoted,true);
  assert.equal(win.change,1);
  assert.equal(win.earned,0);
  assert.equal(settle(1,{score:119999}).level,3);
  assert.equal(settle(1,{score:120000}).change,1);
  assert.equal(settle(2,{time:161},74).completed,true);
  assert.equal(settle(2,{time:163.01},89).level,3);
  assert.equal(W.status(d).platinums,2);
  assert.equal(settle(2,{time:163},75).level,4);
  assert.equal(settle(2,{time:179},-12).level,0);
  const restored=W.restore(JSON.parse(JSON.stringify(d)));
  assert.equal(W.status(restored).xp,900);
  assert.equal(W.status(restored).rank,'Platinum ace');
  assert.equal(restored.clears,1);
  assert.equal(restored.events[2].best,161);
});

test('legacy champions retain progress, Kai records and verifiable medals only',()=>{
  const d=W.restore({wins:4,kai:2,events:[162,120000,162].map(best=>({best,attempts:2,stars:3}))});
  assert.deepEqual(W.record(d),{wins:4,losses:2});
  assert.equal(W.status(d).platinums,1);
  assert.equal(d.clears,1);
  assert.equal(W.opponent(d,true).name,'Sol');
  assert.equal(W.restore({...d,replay:[{mark:150,grade:6}]}).replay,null);
  assert.equal(W.restore({...d,replay:[{mark:150,grade:1},{mark:100,grade:4}]}).replay,null);
});

test('each rider can resume a full replay through the entire rival rotation, alongside independent retries',()=>{
  for(const id of Roster.ids) {
    let d=W.restore(null,id);
    for(const [n,name] of ['Kai','Sol','Bea','Rex','Azul','Kai'].entries()) {
      if(n) {
        assert.equal(W.opponent(d,true).name,name);
        assert.equal(W.startReplay(d),true);
        assert.equal(W.startReplay(d),false);
        assert.throws(()=>event(d,1,{},1,true),RangeError);
        W.award(d,event(d,2,{time:178},80));
        assert.equal(d.replay.length,0);
      }
      for(const i of [0,1,2]) {
        d=W.restore(JSON.parse(JSON.stringify(d)),id);
        assert.equal(W.opponent(d).name,name);
        if(n && i===1) {
          const fail=W.award(d,event(d,i,{score:200},0,true));
          assert.equal(fail.stars,0);
          assert.equal(d.replay.length,1);
          W.award(d,event(d,1,{score:55000}));
          assert.equal(d.replay.length,1);
        }
        const s=event(d,i,{place:1,time:164+n,score:53000+n,splits:[41,81,120]},85,!!n);
        if(i===2) assert.deepEqual(s.rivals.map(r=>r.name),[name.toUpperCase()]);
        const r=W.award(d,s);
        assert.equal(W.award(d,s),null);
        assert.equal(r.completed,i===2);
        assert.equal(r.unlocked,!n);
        if(n) assert.equal(r.earned,0);
      }
      assert.equal(d.clears,n+1);
      assert.equal(d.replay,null);
      assert.equal(d.events[0].best,164);
      assert.deepEqual(d.events[0].splits,[41,81,120]);
      assert.equal(W.record(d).wins,n===0?2:n===5?5:3);
      if(n) assert.deepEqual(d.lastTour.map(r=>r.mark),[164+n,53000+n,164+n]);
    }
  }
});

test('race splits follow the fastest event run and jam targets track the rider’s next best',()=>{
  const d=W.restore();
  W.award(d,event(d,0,{place:2,time:172,splits:[44,85,120]}));
  W.award(d,event(d,0,{place:1,time:173,splits:[41,86,125]}));
  const profile=W.restore(d);
  const s=event(profile,0);
  assert.deepEqual(s.chapter.splits,[44,85,120]);
  assert.equal(s.chapter.rival.tourColor,'#53e531');
  W.award(profile,event(profile,1,{score:70000}));
  const jam=event(profile,1,{score:64000});
  assert.match(W.live(jam),/6,001 to beat best/);
  jam.score=88000;
  assert.match(W.live(jam),/32,000 to 120K/);
  jam.score=121000;
  assert.match(W.live(jam),/129,000 to 250K/);
});

test('Diamond requires a complete winning run and preserves the nine-star XP ceiling',()=>{
  const d=W.restore();
  const attempt=(i,values,margin)=>W.award(d,event(d,i,values,margin)).level;
  assert.equal(attempt(0,{place:2,time:159}),2);
  assert.equal(attempt(0,{place:1,time:162.01}),4);
  assert.equal(W.grade(W.restore(d).events[0]),4);
  assert.equal(attempt(0,{place:1,time:162}),5);
  assert.equal(attempt(1,{score:249999}),4);
  assert.equal(attempt(1,{score:250000}),5);
  assert.equal(attempt(2,{time:162.01},90),4);
  assert.equal(attempt(2,{time:160},84),4);
  assert.equal(W.grade(W.restore(d).events[2]),4);
  assert.equal(attempt(2,{time:162},85),5);
  assert.equal(attempt(2,{time:155},-1),0);
  const saved=W.restore(JSON.parse(JSON.stringify(d)));
  assert.deepEqual(saved.events.map(W.grade),[5,5,5]);
  assert.equal(W.status(saved).rank,'Diamond ace');
  assert.equal(W.status(saved).xp,900);
  assert.equal(W.startReplay(saved),true);
  assert.equal(W.award(saved,event(saved,0,{place:1,time:161},1,true)).level,5);
  assert.equal(W.restore(saved).replay[0].grade,5);
});
