'use strict';
// Audio follows presentation time. No fetch, decode or audio clock writes
// to the 120 Hz simulation. Long music streams stay on the media element.
function slopeside(ctx, destination) {
  const buffers = new Map(), loops = new Map(), pending = new Map();
  const surface = ctx.createGain();
  const pan = ctx.createStereoPanner?.();
  if (pan) surface.connect(pan).connect(destination);
  else surface.connect(destination);
  const smoothing = (p, n, tau) => glide(p, n, ctx.currentTime, tau);
  // One filtered early reflection, shared by cuts, impacts and grinding.
  // Keep the score, radio and voice dry, even in a deep cavern.
  let reflection, wet, wall, atmosphere, weatherKey;
  if (ctx.createDelay && ctx.createBiquadFilter) {
    reflection = ctx.createDelay(.25);
    wall = ctx.createBiquadFilter();
    wall.type = 'lowpass';
    wall.frequency.value = 3300;
    wet = ctx.createGain();
    wet.gain.value = 0;
    surface.connect(reflection).connect(wall).connect(wet).connect(destination);
  }
  const snow = ['pack','powder','ice','steel'];
  let flourish, transient, accent, cutAfter = 0, generation = 0;
  function load(key, loop = false) {
    if (buffers.has(key)) return Promise.resolve();
    if (pending.has(key)) return pending.get(key);
    const task = fetch('assets/' + key + '.mp3')
      .then(r => r.ok ? r.arrayBuffer() : Promise.reject())
      .then(data => ctx.decodeAudioData(data))
      .then(buffer => {
        buffers.set(key, buffer);
        if (!loop) return;
        const node = source(key, surface, true);
        node.source.start();
        loops.set(key.slice(5), node);
      })
      .catch(() => {}) // Keep the filtered noise layer on unsupported decoders.
      .finally(() => pending.delete(key));
    pending.set(key, task);
    return task;
  }
  function source(key, output, loop = false) {
    const source = ctx.createBufferSource(), level = ctx.createGain();
    source.buffer = buffers.get(key);
    source.loop = loop;
    level.gain.value = 0;
    source.connect(level).connect(output);
    return {source, gain:level.gain};
  }
  function fade(node, tau = .025) {
    if (!node) return;
    node.gain.cancelScheduledValues(ctx.currentTime);
    node.gain.setTargetAtTime(0, ctx.currentTime, tau);
    node.source.stop(ctx.currentTime + tau * 5);
  }
  // Rider cues are separate music masters. Level them before the fade so
  // a change of rider doesn't change the balance with Mountain Radio.
  const accents = {vesper:.794, riff:.902, zen:1.035, cosmo:.955,
    jett:.966, nova:.955, mika:.933, rook:.977};
  function music(id, full, volume) {
    const key = 'stings/' + id;
    if (!buffers.has(key) || !volume) return;
    fade(flourish);
    const node = flourish = source(key, ctx.destination);
    const length = full ? node.source.buffer.duration : 1.35;
    node.until = ctx.currentTime + length;
    const peak = volume * (full ? .0078 : .0056) * (accents[id] || 1);
    node.gain.value = 0;
    node.gain.setTargetAtTime(peak,ctx.currentTime,.01);
    node.gain.setTargetAtTime(0,node.until - (full ? .34 : .27),.06);
    node.source.start(0, 0, length);
    node.source.onended = () => { if (flourish === node) flourish = null; };
  }
  function impact(kind, level, rate) {
    const key = 'snow/' + kind;
    if (!buffers.has(key) || !level) return;
    fade(transient);
    transient = source(key, surface);
    transient.gain.value = level;
    transient.source.playbackRate.value = rate;
    const current = transient;
    current.source.onended = () => { if (transient === current) transient = null; };
    current.source.start(0,kind==='cut' ? .034 : 0);
  }
  // Score accents have a separate voice. A carve or the simultaneous
  // landing sample must not steal the attack or truncate its tail.
  function reward(kind, level, rate=1) {
    const key = 'snow/' + kind;
    if (!level || !buffers.has(key)) return;
    fade(accent);
    const node = accent = source(key, destination);
    node.gain.value = level;
    node.source.playbackRate.value = rate;
    node.source.onended = () => { if (accent === node) accent = null; };
    node.source.start(0,kind==='shard' ? .01 : 0);
  }
  // Only the active mountain needs a decoded ambience and a live voice.
  // A late fetch after a restart, mute or course change must stay silent.
  function prepareAtmosphere(course) {
    const key = Soundscape.ambient(course);
    if (weatherKey === key) return;
    fade(atmosphere,.06);
    atmosphere = null;
    weatherKey = key;
    load(key).then(() => {
      if (weatherKey !== key) {
        buffers.delete(key);
        return;
      }
      if (atmosphere || !buffers.has(key)) return;
      atmosphere = source(key,destination,true);
      atmosphere.source.start();
      buffers.delete(key);
    });
  }
  function prepare(id, course) {
    if (Number.isInteger(course)) prepareAtmosphere(course);
    load('stings/' + id);
    snow.forEach(k => load('snow/' + k, true));
    load('snow/cut');
    load('snow/hit');
    for (const name of ['shard','surge','stomp']) load('snow/'+name);
    load('ovate');
  }
  const texture = {};
  function update(s, level) {
    Soundscape.surface(s, texture);
    if (atmosphere) {
      smoothing(atmosphere.gain,level*texture.environment,.095);
      smoothing(atmosphere.source.playbackRate,texture.windRate,.15);
    }
    if (wet) {
      smoothing(wall.frequency,texture.wallHz,.06);
      smoothing(reflection.delayTime, texture.echo, .04);
      smoothing(wet.gain, .23*texture.cover, .045);
    }
    if (pan) smoothing(pan.pan, texture.pan, .055);
    for (const [key, node] of loops) {
      smoothing(node.gain, texture[key] * level, s.air || s.down ? .012 : key === 'steel' ? .009 : .026);
      smoothing(node.source.playbackRate, key === 'steel' ? texture.rate * texture.steelRate + s.balance * .06 : texture.rate, .06);
    }
    if (texture.bite > .38 && ctx.currentTime > cutAfter && loops.size) {
      cutAfter = ctx.currentTime + .48;
      impact('cut', level * texture.bite * .28, texture.rate);
    }
  }
  async function preview(level, fallback) {
    const current = ++generation;
    await load('snow/cut');
    if (generation !== current) return;
    if (buffers.has('snow/cut')) impact('cut', .58 * level, 1);
    else fallback();
  }
  function release() {
    fade(flourish, .06);
    flourish = null;
  }
  let cheers;
  function ovation(level) {
    if (!buffers.has('ovate') || !level) return;
    fade(cheers);
    cheers = source('ovate',destination);
    cheers.gain.value = level;
    cheers.source.start(ctx.currentTime+.075);
  }
  function stop() {
    weatherKey = null;
    fade(atmosphere,.012);
    atmosphere = null;
    fade(cheers);
    cheers = null;
    if (wet) smoothing(wet.gain, 0, .012);
    generation++;
    release();
    for (const node of loops.values()) smoothing(node.gain, 0, .012);
    fade(transient);
    transient = null;
    fade(accent);
    accent = null;
  }
  return { prepare, music, update, reflection, stop, release, impact, reward, ovation, preview,
    ready: () => loops.size === snow.length,
    duck: () => flourish ? 1 - .8 * Math.min(1, Math.max(0, (flourish.until - ctx.currentTime) * 2)) : 1
  };
}
if (typeof module !== 'undefined') module.exports = slopeside;


// Continuous voices already move toward the previous target on the audio
// clock. Repeating it at display rate only adds automation to the queue.
// One-shot sounds and envelopes with explicit cancellations stay separate.
const audioTargets = new WeakMap();
function glide(param, value, now, tau) {
  let last = audioTargets.get(param);
  if (!last) {
    last = {};
    audioTargets.set(param, last);
  } else if (last.value === value && last.tau === tau) return;
  param.setTargetAtTime(value, now, tau);
  last.value = value;
  last.tau = tau;
}
