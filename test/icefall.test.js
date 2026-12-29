'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Ride = require('../src/ride');
const Cup = require('../src/cup');
const Rhythm = require('../src/rhythm');
const Roster = require('../src/roster');

test('Everest requires a saved championship and does not change the original tour or rider unlocks',()=>{
  assert.equal(Ride.tourLength,5);
  assert.equal(Ride.available(5,{titles:{nova:0,jett:'4',mika:-1}}),false);
  assert.equal(Ride.available(6,{titles:{nova:1}}),false);
  for(const [series,{events}] of Object.entries(Cup.series)) {
    const rider='nova', key=Cup.key(rider,series);
    for(const win of [false,true]) {
      const best={titles:{},seasons:{[key]:[]},raceWins:{}};
      for(const [round,event] of events.entries()){
        const s={...event,rider,series,round,finish:true,time:113,score:win?200000:0,place:win?1:6,
          rivals:Cup.rivals.map((name,i)=>({name,z:2900+i}))};
        const history=Cup.accept(best.seasons[key],s);
        assert.equal(Ride.available(5,best),false);
        assert.ok(Cup.save(best,s,history));
        assert.equal(Cup.save(best,s,history),false);
      }
      assert.equal(Ride.available(5,best),win);
    }
  }
  assert.equal(Roster.get('zen').name,'Kenneth');
  assert.equal(Roster.progress('zen',{records:{0:{time:100},1:{time:90},2:{time:80},3:{time:88},5:{time:93}}}).open,false);
});
test('podium uses the same finish order as the cup and keeps the live field intact',()=>{
  const s={place:2,rider:'zen',rivals:[{name:'SOL',z:178},{name:'REX',z:390},{name:'KAI',z:100,done:32}]};
  assert.deepEqual(Cup.raceOrder(s),['KAI','zen','REX','SOL']);
  assert.equal(s.rivals[0].name,'SOL');
  for(const name of Cup.rivals)assert.ok(Roster.ids.includes(Rhythm.rivalId(name)));
});
function run(rider,x,z,ticks,axis,driveTime=0) {
  const s=Object.assign(Ride.start('style',rider),{v:26,x,z,charge:0,driveTime});
  const input={...Ride.empty(),x:axis};
  for(let i=0;i<ticks;i++)Ride.tick(s,input);
  return s;
}
test('carve charges in two stages, pays once on release and cannot be farmed by a tap',()=>{
  Ride.setCourse(0);
  const states=[14,48,84].map(n=>run('nova',-5,0,n,1));
  assert.deepEqual(states.map(s=>s.edgeTier),[0,1,2]);
  for(const s of states) for(let i=0;i<10;i++)Ride.tick(s,Ride.empty());
  assert.deepEqual(states.map(s=>s.edgeReleases),[0,1,1]);
  assert.ok(states[2].driveTime>states[1].driveTime && states[2].drivePeak>states[1].drivePeak);
  assert.ok(run('mika',-5,0,34,1).edgeTime>run('nova',-5,0,34,1).edgeTime);
});
test('pad accuracy, rider specialty and chains change speed and meter independently',()=>{
  Ride.setCourse(0);
  const pad=Ride.features.find(f=>f.type==='pad');
  const hit=(rider,offset,t=0)=>run(rider,pad.x+offset,pad.z-.3,24,0,t);
  const a=hit('nova',1.4), b=hit('nova',0), c=hit('jett',0), d=hit('nova',0,.1);
  assert.deepEqual([a,b,c,d].map(s=>s.charge),[15,19,19,23]);
  assert.ok(a.v<b.v && b.v<c.v && c.v<d.v);
  assert.deepEqual([a,b,d].map(s=>s.driveLabel),['Slipstream','Bullseye','Pad chain']);
});
test('blue ice changes grip and Kenneth can carve it more sharply',()=>{
  Ride.setCourse(5);
  const ice=run('nova',0,174,15,1), snow=run('nova',-4.6,174,15,1), surf=run('zen',0,174,15,1);
  assert.equal(ice.ice,1);
  assert.equal(snow.ice,0);
  assert.ok(snow.vx>surf.vx && surf.vx>ice.vx);
  Ride.setCourse(0);
  assert.equal(Ride.iceAt(0,174),0);
});
test('every super returns both boots to stance after its extended silhouette',()=>{
  const poses=new Set();
  for(const rider of Roster.ids){
    const pose=u=>Rhythm.pose({rider,air:.9,airLength:2,superMove:true,special:u});
    for(const d of [-1,1])assert.deepEqual(Rhythm.foot(pose(1),d),Rhythm.foot(pose(0),d));
    poses.add(JSON.stringify([Rhythm.foot(pose(.48),1),Rhythm.arm(pose(.48),-1)]));
  }
  assert.equal(poses.size,Roster.ids.length);
});
