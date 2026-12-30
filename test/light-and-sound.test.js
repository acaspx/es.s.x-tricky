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
    const expected='assets/booth/storm.mp3'+(protocol==='file:'?'':'?v=51');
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

test('first across the line wins over a PB, a nine-star sweep or a late pass on all seven mountains',()=>{
  const calls=[], caption={}, prefs={announcer:true,captions:true,voiceLevel:60};
  class Voice {
    paused=true;
    pause(){this.paused=true;}
    play(){this.paused=false;calls.push(path.basename(this.src,'.mp3'));return Promise.resolve();}
  }
  const booth=read('booth','commentary',{Audio:Voice})(prefs,caption);
  for (const course of Ride.courses.keys()) {
    Ride.setCourse(course);
    const s=Ride.start('race');
    booth.begin(s);
    booth.stop();
    Object.assign(s,{time:92,z:Ride.length*.985,place:1,rivals:[],events:[]});
    booth.observe(s);
    const count=calls.length;
    booth.finish(true,true);
    assert.deepEqual(calls.slice(count),['win']);
    assert.equal(caption.textContent,'Congratulations on winning the race, get ready for the next Peak!');
    assert.ok(booth.winning());
    booth.stop();
    assert.equal(booth.winning(),false);
    booth.finish(false,true);
    assert.notEqual(calls.at(-1),'win');
    const result={index:2,stars:3,before:{stars:8},after:{stars:9}};
    booth.chapterResult(result,true);
    assert.equal(calls.at(-1),'win');
    booth.chapterResult({...result,index:1},false);
    assert.equal(calls.at(-1),'sweep');
  }
  const count=calls.length;
  prefs.mute=true;
  booth.finish(true,false);
  prefs.mute=false;
  prefs.announcer=false;
  booth.finish(true,false);
  assert.equal(calls.length,count);
  Ride.setCourse(0);
});

test('the music masters align to -17 LUFS, with extra overlap for decaying tails',()=>{
  const radio=require(path.join(src,'soundscape'));
  const tracks={switchback:-16.3, sundog:-15.8, cipher:-16.4, sugar:-15.2, lift:-16.7,
    neon:-16.9, kickflip:-16.4, run:-18.3, firstchair:-17.1, sunup:-17.8};
  for (const [id,lu] of Object.entries(tracks)) {
    if (id!=='sunup') assert.equal(radio.track(id,0,1),id);
    assert.ok(Math.abs(17+lu+20*Math.log10(radio.trim(id)))<.01);
    assert.ok(fs.statSync(path.join(src,'../assets',id+'.mp3')).size>800000);
  }
  assert.ok(radio.blend('sundog')>radio.blend('neon'));
});

test('a slow spare deck survives rapid track changes and a failed load without losing the outgoing song',async()=>{
  const tracks=[], gains=[], timers=new Set();
  class Audio {
    constructor(){tracks.push(this);}
    paused=true;
    currentTime=0;
    duration=72;
    getAttribute(){return this.src;}
    pause(){this.paused=true;}
    play(){this.paused=false;return new Promise((ok,no)=>Object.assign(this,{ok,no}));}
  }
  const connect=to=>to;
  const ctx={currentTime:0,createMediaElementSource:()=>({connect}),createGain(){
    const gain={cancelAndHoldAtTime(){},linearRampToValueAtTime(v){this.value=v;},setTargetAtTime(v){this.value=v;}};
    gains.push(gain);
    return {gain,connect};
  }};
  const make=read('soundscape','radioDeck',{Audio,
    setTimeout(fn){timers.add(fn);return fn;},clearTimeout(fn){timers.delete(fn);}});
  const url=id=>'assets/'+id+'.mp3';
  const deck=make(new Audio(),()=>deck.play(url('sugar'),true),()=>url('sugar'));
  const [b,a]=tracks;
  deck.attach(ctx,{});
  deck.level(.7);
  deck.play(url('cipher'),true);
  a.ok();await Promise.resolve();
  a.currentTime=63;a.ontimeupdate();
  assert.equal(b.src,url('sugar'));
  assert.ok(b.paused);
  a.currentTime=71;a.ontimeupdate();
  const stale=b.ok;
  deck.play(url('run'),false);
  assert.equal(a.src,url('cipher'));
  assert.ok(!a.paused && a.loop);
  stale();await Promise.resolve();
  b.no(new Error('offline'));await new Promise(resolve=>setImmediate(resolve));
  assert.ok(!a.paused && a.loop && gains[2].value>0);
  deck.stop(false,true);
  deck.play(url('cipher'),false);
  a.ok();await Promise.resolve();
  for (const fn of timers) fn();
  assert.ok(!a.paused && b.paused && gains[0].value>0);
  deck.stop(true);
  assert.ok(a.paused && b.paused && gains[0].value===0);
});

test('downloaded builds use a timed element-volume crossfade with immediate hard mute',async()=>{
  let now=1000;
  const timers=new Map(), tracks=[];
  const advance=ms=>{
    now+=ms;
    for (const [f,due] of [...timers]) if (due<=now) {timers.delete(f);f();}
  };
  class Audio {
    constructor(){tracks.push(this);}
    paused=true;
    currentTime=0;
    duration=70;
    getAttribute(){return this.src;}
    pause(){this.paused=true;}
    play(){this.paused=false;return Promise.resolve();}
  }
  const factory=read('soundscape','radioDeck',{Audio,performance:{now:()=>now},
    setTimeout(fn,ms){timers.set(fn,now+ms);return fn;},clearTimeout(fn){timers.delete(fn);}});
  const deck=factory(new Audio(),()=>{});
  const [b,a]=tracks;
  deck.level(.7);
  deck.play('assets/neon.mp3',false);
  await Promise.resolve();
  advance(900);
  assert.ok(a.volume>.65);
  a.currentTime=68;
  a.ontimeupdate();await Promise.resolve();
  advance(925);
  assert.ok(a.volume>.45 && b.volume>.45);
  advance(1100);
  assert.ok(a.paused && !b.paused && b.volume>.65);
  deck.stop(true);
  advance(3000);
  assert.ok(a.paused && b.paused);
});

test('the title host retries blocked playback once unlocked and ignores later visits', async()=>{
  const calls=[];
  class Mic {
    pause() {}
    play() {
      calls.push(this.src);
      return calls.length===1 ? Promise.reject({name:'NotAllowedError'}) : Promise.resolve();
    }
  }
  const prefs={announcer:true,voiceLevel:90,mute:true};
  const open=read('booth','commentary',{Audio:Mic});
  const booth=open(prefs,{});
  let greeted=0;
  const mark=()=>greeted++;
  booth.welcome(mark);
  assert.equal(calls.length,0);
  prefs.mute=false;
  booth.welcome(mark); booth.welcome(mark);
  await Promise.resolve();
  assert.equal(greeted,0);
  booth.welcome(mark);
  await Promise.resolve();
  booth.stop(); booth.welcome(mark);
  assert.deepEqual(calls,Array(2).fill('assets/booth/lobby.mp3'));
  assert.equal(greeted,1);
  open(prefs,{}).welcome(mark);
  await Promise.resolve();
  assert.equal(greeted,2);
});
