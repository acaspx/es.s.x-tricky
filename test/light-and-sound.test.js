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
