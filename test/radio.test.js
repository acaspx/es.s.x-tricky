'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const Ride = require('../src/ride');
const Soundscape = require('../src/soundscape');
const asset = file => assert.ok(fs.statSync(__dirname + '/../' + file).size > 2000, file);

test('reversing the edge softens the kick, crosses neutral promptly and still reaches full speed', () => {
  Ride.setCourse(0);
  function trace(side, oldCarve) {
    const s = Object.assign(Ride.start('style','nova'), { oldCarve, v:28 });
    const values = [];
    for (let i=0; i<70; i++) {
      Ride.tick(s, { ...Ride.empty(), x: side*(i<40 ? 1 : -1) });
      values.push(s.vx*side);
    }
    return values;
  }
  for (const side of [-1,1]) {
    const a = trace(side, false), b = trace(side, true);
    assert.ok(a[0] > 0 && a[0] < b[0]);
    assert.ok(a[39] > 14 && a[39]-a[40] < b[39]-b[40]);
    assert.ok(a[48] < 0 && a[69] < -13);
    for (let i=40; i<70; i++) assert.ok(a[i] < a[i-1]);
  }
});

test('surface textures follow contact, speed, material, pressure and turn direction', () => {
  const s = Object.assign(Ride.start(), { v:27 });
  const get = patch => Soundscape.surface({ ...s, ...patch });
  const flat = get({}), fast = get({v:38}), powder = get({looseSnow:1});
  assert.ok(flat.pack > 0 && fast.rate > flat.rate && fast.pack > flat.pack);
  assert.ok(powder.powder > 0 && powder.pack === 0 && powder.rate < flat.rate);
  const hard = get({ edgeAxis:-1, vx:13, lean:-.8, edgeLoad:.9, edgeChange:-.8 });
  assert.ok(hard.pan > 0 && hard.pack > flat.pack && hard.bite > .38);
  assert.ok(get({lean:.8}).pan < 0);
  const ice = get({ice:1, edgeLoad:1, looseSnow:1});
  assert.ok(ice.ice > 0 && !ice.pack && !ice.powder);
  const rail = get({rail:{},balance:.6});
  assert.ok(rail.steel > 0 && !rail.pack && !rail.powder && !rail.ice);
  for (const patch of [{air:1},{down:1},{v:0}]) {
    const m = get({ ice:.7, looseSnow:.9, edgeLoad:.9, edgeChange:.9, ...patch });
    assert.equal(m.pack+m.steel+m.powder+m.ice+m.bite,0);
  }
});

test('each station cycles through all four tracks while pinned and classic selections stay fixed', () => {
  for (const course of Ride.courses.keys()) {
    const rotation = [0,1,2,3,4].map(i => Soundscape.track('mountain', course, i));
    assert.equal(rotation[0], rotation[4]);
    assert.equal(new Set(rotation).size, 4);
    for (const song of rotation) {
      asset('assets/' + song + '.mp3');
      assert.equal(Soundscape.track(song, course, 2), song);
    }
    assert.equal(Soundscape.track('classic',course,1),course>=2?'neon':'lift');
  }
  for (const id of Ride.roster.ids) {
    asset('assets/lines/' + id + '0.mp3');
    asset('assets/stings/' + id + '.mp3');
  }
  assert.equal(Ride.roster.get('zen').superMove.line, 'Pura chill!');
});

test('radio follows the actual race, gives the rider space, then calls the highlight and finish', () => {
  class Mic {
    paused = true;
    pause() { this.paused = true; }
    play() {
      asset(this.src);
      calls.push(this.src.split('/').pop().slice(0,-4));
      this.paused = false;
      this.onplaying();
      return Promise.resolve();
    }
  }
  const calls = [], prefs = {announcer:true, captions:true, voiceLevel:45};
  const radio = vm.runInNewContext(fs.readFileSync(require.resolve('../src/booth'),'utf8')+'\ncommentary',
    {Audio:Mic, Ride, setTimeout, clearTimeout})(prefs, {});
  for (const i of Ride.courses.keys()) radio.preview(i);
  assert.deepEqual(calls, ['ridge','canyon','city','storm','lights','high','dunes']);
  for (const [mode,place,mid] of [['race',1,'ahead'],['race',4,'chase'],['style',1,'freestyle']]) {
    const s = Ride.start(mode);
    radio.begin(s);
    radio.stop();
    const old = calls.length;
    function listen(time, progress, events=[], allow=true) {
      Object.assign(s,{z:Ride.length*progress, time, place, events, rivals:[]});
      radio.observe(s,allow);
      radio.stop();
    }
    listen(70,.5);
    listen(80,.6,['superLand'],false);
    listen(80.12,.61);
    assert.deepEqual(calls.slice(old),[mid]);
    listen(81,.63);
    assert.deepEqual(calls.slice(old),[mid,'wall']);
    listen(128,.90);
    const win = mode==='race' && place===1;
    radio.finish(win);
    radio.stop();
    assert.deepEqual(calls.slice(old), [mid,'wall','crowded',win?'upset':'finishLine']);
  }
  const s = Ride.start('style','cosmo');
  s.gear = { variation: 1 };
  radio.begin(s);
  radio.stop();
  const old = calls.length;
  for (const time of [30,60]) {
    s.time = time;
    s.specials++;
    s.events = ['bank','apex'];
    if (time === 60) s.events.push('superLand');
    radio.observe(s,false);
    s.events = [];
    s.time += 1;
    radio.observe(s,false);
    assert.equal(calls.length,old+time/30-1);
    s.time += .5;
    radio.observe(s);
    radio.stop();
  }
  assert.deepEqual(calls.slice(old), ['disco','worm']);
});

test('the sampler reuses decoded loops, ducks for a super and releases all voices on stop', async () => {
  const requests = [], nodes = [];
  let writes = 0;
  const param = () => ({value:0, setTargetAtTime(v) { writes++; assert.ok(Number.isFinite(v)); this.value=v; }, cancelScheduledValues() {}});
  const link = {connect(target) { this.output = target; return target; }};
  const ctx = {
    currentTime:1, destination:{}, createGain:()=>({...link,gain:param()}),
    createStereoPanner:()=>({...link,pan:param()}),
    createBufferSource() {
      const node = {...link, playbackRate:param(), start(){this.playing=true;}, stop(){this.playing=false;}};
      nodes.push(node);
      return node;
    },
    decodeAudioData:async path => ({duration:3,path})
  };
  const fetch = async path => {
    asset(path);
    requests.push(path);
    return {ok:true,arrayBuffer:async()=>path};
  };
  const sampler = vm.runInNewContext(fs.readFileSync(require.resolve('../src/slopeside'),'utf8')+'\nslopeside',
    {Soundscape,fetch})(ctx,{});
  sampler.prepare('zen');
  sampler.prepare('zen');
  await new Promise(r=>setImmediate(r));
  assert.equal(requests.length,11);
  for (const cue of ['shard','surge','stomp']) assert.ok(requests.includes('assets/snow/'+cue+'.mp3'));
  assert.ok(requests.includes("assets/ovate.mp3"));
  assert.equal(nodes.length,4);
  assert.ok(sampler.ready());
  const s = Object.assign(Ride.start(),{v:26,lean:1,edgeLoad:.8});
  sampler.update(s,1);
  const first = writes;
  for (let i = 0; i < 120; i++) sampler.update(s,1);
  assert.equal(writes,first);
  sampler.update({...s,air:.1},1);
  assert.ok(writes>first);
  sampler.update(s,1);
  assert.ok(nodes.find(n=>n.buffer.path.endsWith('pack.mp3')).output.gain.value>0);
  sampler.music('zen',true,0);
  assert.equal(sampler.duck(),1);
  sampler.music('zen',true,70);
  assert.ok(sampler.duck()<.3 && nodes.at(-1).playing);
  sampler.release();
  assert.ok(!nodes.at(-1).playing && sampler.duck()===1);
  sampler.reward('stomp',.4,.88);
  const cue = nodes.at(-1);
  sampler.impact('hit',.25,.83);
  assert.ok(cue.playing && nodes.at(-1).playing);
  sampler.stop();
  for (const node of nodes) assert.equal(node.output.gain.value,0);
  const before = nodes.length;
  const pending = sampler.preview(1,assert.fail);
  sampler.stop();
  await pending;
  assert.equal(nodes.length,before);
  await sampler.preview(1,assert.fail);
  assert.ok(nodes.at(-1).buffer.path.endsWith('snow/cut.mp3'));
  assert.equal(requests.length,11);
  for (const cue of ['shard','surge','stomp']) assert.ok(requests.includes('assets/snow/'+cue+'.mp3'));
  assert.ok(requests.includes("assets/ovate.mp3"));
});
