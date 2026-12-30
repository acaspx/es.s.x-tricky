'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const src = path.resolve(__dirname,fs.existsSync(path.join(__dirname,'../src/ride.js')) ? '../src' : '../public/src');
const Ride = require(path.join(src,'ride'));
const Rhythm = require(path.join(src,'rhythm'));
const Festival = require(path.join(src,'festival'));
function read(module, name, env) {
  return vm.runInNewContext(fs.readFileSync(path.join(src,module+'.js'),'utf8')+';'+name, {
    Ride, clearTimeout(){}, setTimeout(){}, ...env
  });
}

test('seven lighting schemes stay bounded across banks and entrances',()=>{
  assert.equal(new Set(Festival.lighting.map(l=>l.shade)).size,7);
  for(let c=0;c<7;c++) for(let z=0;z<Ride.length;z+=9) for(const x of [-16,0,16]) {
    const strength=Festival.shelter(c,x,z);
    assert.ok(strength>=0 && strength<=1);
    assert.ok(Math.abs(strength-Festival.shelter(c,x,z+.4))<.05);
  }
});

test('medium-air framing opens before landing and respects reduced motion',()=>{
  const frame = (air,reduced=false)=>{
    const camera={};
    Rhythm.flight({air,airLength:1.75,h:3,reduced},camera);
    return camera.frame;
  };
  assert.equal(frame(0),0);
  assert.ok(frame(.74)>.8);
  assert.ok(frame(1.7)<.025);
  assert.equal(frame(1.75),0);
  assert.equal(frame(.74,true),0);
});

test('all local voice cues resolve to a safe offset, short caption and playable gain',()=>{
  const calls=[], caption={};
  class Audio {
    pause(){}
    play(){ calls.push([this.src,this.currentTime,this.volume]); return Promise.resolve(); }
  }
  const booth=read('booth','commentary',{Audio})({announcer:true,captions:true,voiceLevel:100},caption);
  for (const dir of ['booth','lines']) {
    for (const file of fs.readdirSync(path.join(src,'../assets',dir)).filter(s=>s.endsWith('.mp3'))) {
      const key=file.slice(0,-4);
      if(dir==='booth') {
        booth.call(key);
        const [url,start,volume]=calls.at(-1);
        assert.equal(url,'assets/booth/'+file);
        assert.ok(caption.textContent && start>=0 && start<.5 && volume>0 && volume<=1);
      } else {
        const [start,body,gain]=booth.riderTiming(key);
        assert.ok(start>=0 && start<500 && body>300 && body<4000 && gain>0 && gain<1.2);
      }
    }
  }
});

test('late decode stays silent, an interrupted clip cannot clear the next rank',async()=>{
  const sources=[], caption={};
  class Audio { pause(){this.paused=true;} }
  const ctx={state:'running',currentTime:2,destination:{},
    decodeAudioData:async data=>data,
    createGain:()=>({connect(){}, disconnect(){},gain:{cancelScheduledValues(){},setTargetAtTime(){}}}),
    createBufferSource(){
      const source={connect(){},disconnect(){},start(t,offset){sources.push(this);this.offset=offset;},stop(t){this.end=t;}};
      return source;
    }};
  const booth=read('booth','commentary',{Audio, fetch:async url=>({arrayBuffer:async()=>url})})
    ({announcer:true,captions:true,voiceLevel:80},caption);
  booth.warmRanks(ctx,0);
  booth.stop();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(sources.length,0);
  const s={iceStamp:1,time:14};
  booth.rank(s);
  s.iceStamp=3;
  booth.rank(s);
  assert.equal(sources.length,2);
  assert.ok(sources[0].offset>0 && sources[0].end<=2.03);
  sources[0].onended();
  assert.ok(booth.active());
  assert.match(caption.textContent,/PEAK/);
  booth.stop();
  assert.ok(!booth.active());
});

test('two music decks keep power through the middle, duck quickly and return gradually',async()=>{
  const ramps=[],taus=[];
  class Audio {
    constructor(){this.paused=true;this.duration=100;}
    pause(){this.paused=true;}
    play(){this.paused=false;return Promise.resolve();}
    getAttribute(){return this.src;}
  }
  const connect=other=>other;
  const ctx={currentTime:1,createMediaElementSource:()=>({connect}),createGain(){
    const values=[];
    ramps.push(values);
    return {connect,gain:{cancelAndHoldAtTime(){values.length=0;},
      linearRampToValueAtTime(v){values.push(v);this.value=v;},
      setTargetAtTime(v,t,tau){taus.push(tau);}}};
  }};
  const deck=read('soundscape','radioDeck',{Audio})(new Audio(),()=>{});
  deck.attach(ctx,{});
  deck.play('a',true);
  await Promise.resolve();
  deck.play('b',true);
  await Promise.resolve();
  assert.equal(ramps[1].length,12);
  for(let i=0;i<12;i++) assert.ok(Math.abs(ramps[1][i]**2+ramps[2][i]**2-1)<1e-6);
  deck.level(.2,true);
  deck.level(.6,false);
  assert.ok(taus.at(-2)<taus.at(-1));
});

test('World Tour calls the current goal, duel pass, outcome and first nine-star sweep',()=>{
  const calls=[], caption={};
  class Mic {
    paused=true;
    pause() {this.paused=true;}
    play() {calls.push(path.basename(this.src,'.mp3'));return Promise.resolve();}
  }
  const booth=read('booth','commentary',{Audio:Mic})({announcer:true,voiceLevel:65,captions:true},caption);
  const s=Ride.start('race','nova');
  for (let index=0;index<3;index++) {
    s.chapter={index};
    booth.begin(s);
    booth.chapterResult({index,stars:0,before:{stars:0},after:{stars:0}});
    booth.chapterResult({index,stars:2,before:{stars:2},after:{stars:4}});
  }
  assert.deepEqual(calls,['qualifier','missQual','qualified','jam','missJam','jamClear','duel','duelLoss','duelClear']);
  s.place=2;
  booth.begin(s);
  s.place=1;
  s.time=9;
  booth.observe(s);
  assert.equal(calls.at(-1),'catchKai');
  booth.chapterResult({index:2,stars:3,before:{stars:7},after:{stars:9}});
  assert.equal(calls.at(-1),'sweep');
  assert.match(caption.textContent,/nine stars/i);
});

test('each default signature gets its own call, never after a new jump or an expired reaction',()=>{
  const calls=[];
  class Mic {
    paused=true;
    pause() {this.paused=true;}
    play() {calls.push(path.basename(this.src,'.mp3'));return Promise.resolve();}
  }
  const booth=read('booth','commentary',{Audio:Mic})({announcer:true,voiceLevel:55},{});
  for (const id of Ride.roster.ids) {
    for (const style of ['base','alternate','late','jump','bail']) {
      const s=Ride.start('style',id);
      s.gear={variation:Number(style==='alternate')};
      booth.begin(s);
      const n=calls.length;
      Object.assign(s,{time:10,specials:1,down:style==='bail',events:['bank','apex','signature']});
      booth.observe(s,false);
      Object.assign(s,{time: style==='late' ? 13 : 11, air: style==='jump' ? .1 : 0, down: false, events:[]});
      booth.observe(s);
      if (style==='base') assert.equal(calls.at(-1),id+'Move');
      else if (style==='bail') assert.deepEqual(calls.slice(n),['scrub']);
      else if (style==='alternate') assert.ok(!calls.slice(n).includes(id+'Move'));
      else assert.equal(calls.length,n);
    }
  }
});

test('boost fades across seven mountains, free speed preserves charge and reduced motion suppresses trails',()=>{
  const wake={};
  for (let c=0;c<7;c++) {
    Ride.setCourse(c);
    for (const id of Ride.roster.ids) {
      const s=Ride.start('style',id), keys=Ride.empty();
      Object.assign(s,{v:30,charge:84,assist:false});
      assert.ok(!Rhythm.boostTrail(s,wake));
      keys.boost=true;
      for(let i=0;i<21;i++) Ride.tick(s,keys);
      assert.ok(s.boostFlow>.93 && s.charge<84 && Rhythm.boostTrail(s,wake));
      assert.ok(wake.length<3.4 && wake.length>1 && wake.width>0 && wake.opacity<=.55);
      const paid=wake.tint, power=Rhythm.pose(s);
      assert.ok(power.sprint>0);
      assert.ok(Rhythm.arm(power,1).every(Number.isFinite));
      for (const flag of ['reduced','down','finish','flyover'])
        assert.ok(!Rhythm.boostTrail({...s,[flag]:true},wake));
      const reserve=s.charge;
      keys.boost=false;
      s.rush=.2;
      Ride.tick(s,keys);
      assert.ok(Rhythm.boostTrail(s,wake) && wake.tint!==paid && s.charge===reserve);
      s.rush=0;
      Ride.tick(s,keys);
      assert.ok(!s.boost && s.boostFlow>.5);
      for(let i=0;i<32;i++) Ride.tick(s,keys);
      assert.ok(!Rhythm.boostTrail(s,wake));
    }
  }
});

test('returning players fetch matching voice takes for decoded and streaming audio',()=>{
  for (const protocol of ['https:', 'file:']) {
    const requested=[];
    class Voice {
      pause() {}
      play() {requested.push(this.src);return Promise.resolve();}
    }
    const booth=read('booth','commentary',{Audio: Voice, location: {protocol},
      fetch: async url=>{requested.push(url);return {arrayBuffer:async()=>url};}
    })({announcer:true,voiceLevel:45},{});
    booth.warmRanks({createBufferSource(){},decodeAudioData:async bytes=>bytes},3);
    booth.preview(3);
    const expected='assets/booth/storm.mp3'+(protocol==='file:'?'':'?v=41');
    assert.equal(requested.at(-1), expected);
    assert.equal(requested.filter(url=>url===expected).length,2);
    for (const key of ['icy','frosty','peak']) {
      const take='assets/booth/'+key+'.mp3'+(protocol==='file:'?'':'?v=45');
      booth.call(key);
      assert.equal(requested.at(-1),take);
      assert.equal(requested.filter(url=>url===take).length,2);
    }
  }
});

test('replay rivals never trigger a Kai introduction, overtake or result',()=>{
  const calls=[], caption={};
  class Mic {
    paused=true;
    pause(){this.paused=true;}
    play(){calls.push(path.basename(this.src,'.mp3'));return Promise.resolve();}
  }
  const booth=read('booth','commentary',{Audio:Mic})({announcer:true,voiceLevel:65,captions:false},caption);
  const s=Ride.start('race','nova');
  s.chapter={index:2,name:'Sol'};
  s.place=2;
  booth.begin(s);
  assert.equal(calls.at(-1),'start');
  s.time=9;
  s.place=1;
  booth.observe(s);
  const result={...s.chapter,stars:2,before:{stars:6},after:{stars:8}};
  booth.chapterResult(result);
  booth.chapterResult({...result,stars:0});
  booth.chapterResult({...result,index:1});
  assert.deepEqual(calls.slice(-3),['win','finish','crowd']);
  assert.ok(!calls.some(c=>/kai|duel/i.test(c)));
  assert.ok(!caption.textContent);
});
