// Repeatable balance probes, run with node scripts/qa/line-review.cjs
// Each policy starts with fresh local settings and no saved equipment.
// Timing policies are idealized controls, not human replays or estimates of ability.
'use strict';
const R=require('../../src/ride');
const W=require('../../src/world-tour');
const assert=require('node:assert/strict');
const shots=[];
const diamond=process.argv.includes('--diamond');
function run(course,id,mode,policy,data,index,scheme='assist') {
  R.setCourse(course);
  const s=R.start(mode,id), keys=R.empty();
  s.assist=scheme==='assist';
  s.pro=scheme==='pro';
  if(data) W.setup(s,data,index,!!data.replay);
  const drive=['drive','guide','gates','high','cutback'].includes(policy);
  const [entry,exit]=R.courses[course].cutback.gates;
  const rail=R.features.find(f=>f.cutback);
  let lastScore=0, first=0, t=0, rails=0, turns=0;
  while(!s.finish && s.time<360){
    const strike=!!s.air&&(s.air<.03 || R.switchOpen(s));
    keys.jump=false;
    keys.grab=policy==='timed'||drive?strike:
      policy==='mash' ? t%40===0 : false;
    keys.y=(drive||policy==='tuck')&&!s.air ? 1 : 0;
    keys.boost=drive;
    keys.x=policy==='guide'&&!s.air&&!s.rail ?
      R.clamp(((s.z<190?0:4.5*Math.sign(Math.sin((s.z-40)/94)))-s.x-s.vx*.08)/2,-1,1) : 0;
    if((policy==='gates'||policy==='high'||policy==='cutback')&&!s.air&&!s.rail){
      const f=R.forks.find(f=>f.end>s.z);
      let x= !f || s.z<f.start-130 ? 0 : policy==='high' ? 5*f.high : f.gates[s.z<f.gates[0].z?0:1].x;
      if(policy==='cutback' && s.z>entry.z-75 && s.z<rail.z+2) x=s.z<entry.z ? entry.x : exit.x;
      keys.x=R.clamp((x-s.x-s.vx*.08)/2,-1,1);
    }
    if(policy==='cutback' && s.rail===rail) {
      keys.x=s.z>rail.switchAt ? -1 : 1;
      keys.jump=s.assist ? s.z>rail.popStart+2 : s.z<rail.popStart+2;
    }
    if (diamond && index>0 && s.air) {
      keys.special=s.stylePower===100;
      keys.x=1;
    } else keys.special=false;
    const grinding=!!s.rail;
    R.tick(s,keys);
    if (data) W.observe(s,R.length);
    if (s.rail&&!grinding) rails++;
    if(keys.x) turns++;
    if (!lastScore&&s.score) first=s.time;
    lastScore=s.score;
    t++;
  }
  assert.ok(s.finish);
  const reward=data?W.award(data,s):null;
  const out={scheme,course,id,mode,policy,time:+s.time.toFixed(2),place:s.place,first:+first.toFixed(1),score:s.score,
    stars:reward?.stars,margin:s.chapter?.margin,bails:s.bails,lastForkGates:s.gates,rails,turns,landed:s.landed,switches:s.switches,pads:s.pads,grinds:s.grinds,wall:s.wallAirs,gaps:s.gaps,mastery:s.mastered.length,
    apexLines:s.racingLines,cutbacks:s.cutbacks,freeSlides:s.freeSlides,pressTransfers:s.switchTransfers};
  if (data && (diamond || process.argv.includes('--ratings'))) {
    out.rival=reward.name;
    out.grade=W.rating[reward.level];
    assert.ok(reward.level>=(diamond?5:4),id+' vs '+reward.name+' in '+W.events[index].title);
  }
  shots.push(out);
  return out;
}
// Optional mastery suite. Keep the default 136-run comparison unchanged.
if (diamond || process.argv.includes('--ratings')) {
  for (const id of R.roster.ids) {
    let data=W.restore(null,id);
    for (let n=0;n<5;n++) {
      if (n) assert.ok(W.startReplay(data));
      for (const [i,policy] of [diamond?'cutback':'gates',diamond?'high':'guide','cutback'].entries()) {
        run(0,id,W.events[i].mode,policy,data,i);
        data=W.restore(JSON.parse(JSON.stringify(data)),id);
      }
      assert.equal(data.clears,n+1);
    }
  }
  console.log(JSON.stringify(shots,null,2));
  return;
}
for (const id of R.roster.ids) {
  const profile=W.restore(null,id);
  for(const i of [0,1,2]) {
    if(W.status(profile).next<i)break;
    run(0,id,W.events[i].mode,'drive',profile,i);
  }
}
for(let i=0;i<R.courses.length;i++) {
  for(const policy of ['coast','drive','guide']) run(i,'nova','race',policy);
  for(const policy of ['coast','mash','timed','drive','guide']) run(i,'nova','style',policy);
}
for(let i=0;i<R.courses.length;i++){
  for(const policy of ['gates','high','tuck']) run(i,'nova','race',policy);
  for(const scheme of ['manual','pro']){
    run(i,'nova','style','coast',null,null,scheme);
    run(i,'nova','race','drive',null,null,scheme);
  }
}
// Keep the historical 129 comparisons first and add one technical run per mountain.
for(let i=0;i<R.courses.length;i++) {
  const cut=run(i,'nova','race','cutback');
  const solo=shots.filter(s=>s.course===i && s.stars==null);
  const time=policy=>solo.find(s=>s.scheme==='assist' && s.mode==='race' && s.policy===policy).time;
  assert.equal(cut.cutbacks,1, R.courses[i].name);
  assert.ok(time('gates')<time('drive'), 'Gates must reward steering on '+R.courses[i].name);
  assert.ok(cut.time<time('gates'), 'Cutback must improve on the gate route on '+R.courses[i].name);
  for(const s of solo.filter(s=>s.policy==='coast' && s.mode==='style')) assert.equal(s.score,0);
}
console.log(JSON.stringify(shots,null,2));
