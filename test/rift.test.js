'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const R = require('../src/ride');
const Cup = require('../src/cup');
const Locker = require('../src/locker');

test('the desert requires a title and Everest podium, with an open rail in every cavern', () => {
  assert.ok(!R.available(6, {everestPodium:true}));
  const best = {titles:{'jett:speed':1}};
  assert.ok(R.available(5,best));
  assert.ok(!R.available(6,best));
  best.everestPodium=true;
  assert.ok(R.available(6,best));
  R.setCourse(6);
  const c=R.courses[6];
  assert.equal(c.caverns.length,5);
  assert.equal(c.glaze.length,0);
  for (const [a,b] of c.caverns) {
    assert.ok(R.features.some(f=>f.type==='rail' && Math.min(f.end,b)-Math.max(f.z,a)>=40));
    for(let z=a;z<b;z+=4) {
      assert.equal(R.vaultPoint(-1,9,z)[1],R.vaultPoint(1,9,z)[1]);
      for(const side of [-1,1]) for(let i=1;i<=9;i++) {
        const [x,y]=R.vaultPoint(side,i,z);
        if (Math.abs(x)<11) assert.ok(y>32);
      }
    }
  }
  R.setCourse(0);
});
test('midpoint unlock takes a top-three standing and only applies to that rider', () => {
  for (let position=0;position<6;position++) {
    const key='nova:style', best={titles:{},seasons:{[key]:[]}};
    const order=[...Cup.rivals];
    order.splice(position,0,'nova');
    for(let round=0;round<2;round++) {
      const h=[...best.seasons[key],{order,mark:110000}];
      assert.ok(Cup.save(best,{series:'style',rider:'nova',round,mode:'style'},h));
      assert.equal(Locker.rewards('nova',best)[1].open,round===1 && position<=2);
      assert.ok(!Locker.rewards('rook',best)[1].open);
      assert.ok(!R.available(5,best));
    }
  }
  assert.equal(Locker.rewards('nova',{raceWins:{nova:3}})[1].open,true);
});
test('Dom can squeeze in a second spin on a short hop, equal tuning in online races', () => {
  function jump(rider,online) {
    const s=Object.assign(R.start('race',rider),{online});
    for(let i=0;i<150;i++) R.tick(s,{...R.empty(),...i<6?{jump:true}:i<102?{grab:true,x:1}:{}});
    assert.equal(s.landed,1);
    return s.notice;
  }
  assert.match(jump('jett',false),/720/);
  assert.match(jump('nova',false),/360/);
  for (const id of R.roster.ids) assert.match(jump(id,true),/360/);
});
test('radio waits for playback before crossing over, ignores stale end events and stops both decks',async()=>{
  const channels=[], timers=new Set(), gains=[];
  class Audio {
    constructor(){channels.push(this);this.paused=true;this.duration=60;this.currentTime=0;}
    getAttribute(){return this.src}
    play(){this.paused=false;return new Promise(resolve=>this.ready=resolve)}
    pause(){this.paused=true}
  }
  const connect=other=>other;
  const ctx={currentTime:1,createMediaElementSource:()=>({connect}),createGain(){
    const gain={cancelAndHoldAtTime(){},linearRampToValueAtTime(n){this.value=n},setTargetAtTime(n){this.value=n}};
    gains.push(gain);
    return {gain,connect};
  }};
  const deck=vm.runInNewContext(fs.readFileSync(require.resolve('../src/soundscape'),'utf8')+'\nradioDeck',{
    Ride:R,Audio,setTimeout(fn){timers.add(fn);return fn},clearTimeout(fn){timers.delete(fn)}
  });
  let skips=0;
  const player=deck(new Audio(),()=>{skips++;player.play('b',true)});
  player.attach(ctx,{});
  player.level(.7);
  player.play('a',true);
  const [b,a]=channels;
  a.ready();await Promise.resolve();
  assert.equal(gains[2].value,1);
  a.currentTime=59;a.ontimeupdate();a.onended();
  assert.equal(skips,1);
  assert.equal(gains[2].value,1);
  assert.equal(gains[1].value,0);
  b.ready();await Promise.resolve();
  assert.equal(gains[1].value,1);
  assert.equal(gains[2].value,0);
  for (const stop of timers) stop();
  assert.ok(a.paused && !b.paused);
  player.stop(true);
  assert.ok(a.paused && b.paused);
  assert.equal(gains[0].value,0);
});
