// Mix against simulation time. The music transport keeps running even in the
// quietest part of a flight, so the landing never restarts the track.
'use strict';
const Soundscape = (() => {
  const ride = typeof module !== 'undefined' ? require('./ride') : Ride;
  const playlist = ['switchback', 'sundog', 'cipher', 'sugar'];
  const beds = ['fir','canyon','metro','storm','cable','glacier','dunes'];
  const ambient = id => 'weather/' + beds[id];
  const lead = [0, 1, 2, 0, 2, 1, 3];
  function track(selection, course, slot = 0) {
    if (selection === 'mountain') return playlist[((lead[course] || 0) + slot) % playlist.length];
    if (playlist.includes(selection)) return selection;
    if (['lift', 'neon', 'kickflip', 'run'].includes(selection)) return selection;
    return course >= 2 ? 'neon' : 'lift';
  }
  function smooth(n) {
    const t = Math.max(0, Math.min(1, n));
    return t * t * (3 - 2 * t);
  }
  function mix(s, talking, out = {}, shade = 0) {
    const flying = !!s.air;
    const long = flying && s.airLength >= 2.15 && s.launchFrom === 'ramp';
    const rise = long ? smooth((s.air - 0.12) / 0.52) : 0;
    const fall = long ? smooth((s.airLength - s.air - 0.055) / 0.32) : 0;
    const solo = rise * fall;
    const speed = Math.min(1.4, s.v / 30);
    const pressure = s.edgeLoad + s.braking + s.looseSnow * 0.7;
    const pressureHit = ride.landingPulse(s);
    const pitch = smooth(-(s.grade || 0) * 5);
    const power = smooth((s.stylePower || 0) / 100);
    const drive = s.rush || s.burst > 1.55 ? .96 :
      (s.mode === 'race' && s.place === 1 ? .81 : .71) + .055 * pitch + .06 * power;
    out.solo = solo;
    // The camera can isolate a trick without isolating the wind channel.
    // Ease from the actual ground mix at both ends, even on short hops.
    const float = flying ? smooth(s.air/.36) * smooth((s.airLength-s.air)/.42) : 0;
    out.float = float;
    out.bass = 24 + shade * 68 + 12 * float;
    out.voice = !long;
    out.music = (talking ? 0.4 : 1) * (s.down ? 0.21 :
      drive * (1 - .17 * shade) * (1 - .04 * float - .055 * solo));
    out.cutoff = s.down ? 620 : (18500 - 14400 * shade) * (1 - .16 * float - .09 * solo);
    const freefall = s.cliff ? solo * smooth((-s.vy - 8) / 35) : 0;
    out.air = (.15 + .065 * freefall + .07 * pitch * (1-float) +
      .13 * float + .16 * solo + (s.course === 3 ? .12 : 0)) * speed;
    // Cap sustained hiss and let a passing gust fill the gaps between
    // speech and music. Keep speed and freefall legible under shelter.
    const id = s.course || 0;
    const c = ride.courses[id].climate;
    const gust = ride.gust(id,s.z || 0,s.outing,s.x);
    const breeze = .73 + .32*gust + .045*Math.sin((s.time || 0)*1.34 + id);
    out.railHz = c.steel + s.v * 24 + 340 * (s.balance || 0);
    out.air *= .42 * breeze * (1-.74*shade) * (talking ? .63 : 1);
    // Shape the existing wind filter with the same attack/release as the
    // wake. A soft low rush leaves the announcer's consonants clear.
    const boost = s.down ? 0 : (s.boostFlow || 0);
    out.air += boost * speed * (talking ? .018 : .044) * (1 - .65*shade);
    out.edge = flying ? 0.016 * (1 - solo) : (s.rail ? 0.038 :
      0.035 + .046 * pressure + .11 * pressureHit + .018 * (s.compression || 0)) * speed;
    out.brightness = 120 + 320*c.grain + 85*gust + 18 * s.v + 710 * s.edgeLoad + 800 * pressureHit + 210 * pitch + 950 * s.braking -
      250 * s.looseSnow + (s.rail ? 2400 : 0) + boost*540 + (s.ice || 0)*870 + (s.driveTime ? 315 : 0);
    out.effects = 1 - solo;
    return out;
  }
  // Moving contact patches. Blend before changing pitch so crossing a seam
  // doesn't retrigger a loop or produce a jump in loudness.
  function surface(s, out = {}) {
    const speed = Math.min(1.45, s.v / 31);
    const id = s.course || 0;
    const c = ride.courses[id].climate;
    const contact = !s.down && !s.air && !s.rail;
    const ice = id === 6 ? 0 : (s.ice || 0);
    const powder = id === 6 ? .4 + .56*s.looseSnow : (1 - ice) * s.looseSnow;
    const load = s.edgeLoad + .8 * s.braking;
    const bite = Math.min(1, Math.abs(s.edgeChange) * .94 + .23 * Math.abs(s.edgeAxis - s.vx / 15.2));
    const flow = contact ? Math.min(1.25, speed) : 0;
    out.pack = flow * (1 - powder - ice) * (.11 + .18 * load);
    out.powder = flow * (.44 * powder + (1 - ice) * (.19 * load + .15 * bite));
    out.ice = flow * ice * (.21 + .37 * load);
    out.steel = s.rail && !s.down ? speed * (.33 + .1 * Math.abs(s.balance)) : 0;
    out.bite = flow * bite * (1 - powder * .76);
    out.pan = Math.max(-.55, Math.min(.55, -.32 * s.lean - .16 * s.edgeChange));
    out.cover = ride.cover(id,s.x || 0,s.z || 0);
    out.echo = c.echo;
    const gust = ride.gust(id,s.z || 0,s.outing,s.x);
    // A glacier still creaks below the roof. Open-air sources recede
    // behind the wall, leaving space for the rail and its reflection.
    const interior = id===5 ? .76 : id===2 ? .29 : .09;
    const depth = 1 - (1-interior)*out.cover;
    out.environment = depth * (.115 + .18*gust) * (s.down ? .46 : 1);
    out.windRate = .94 + .08*gust + .035*speed;
    out.wallHz = 1750 + 2350*c.grain - 510*out.cover;
    if (s.rail) {
      // The wheel-like pulse on welds follows metres, including in boost.
      const joint = ((s.z || 0) - (s.rail.z || 0)) % 4;
      if (joint >= 0 && joint < .68) out.steel *= 1 + .34 * (1-joint/.68);
    }
    out.steelRate = .82 + c.steel/8000;
    out.rate = c.grain + .37 * speed + .11 * load + .1 * ice - .08 * powder;
    return out;
  }
  return { track, mix, surface, ambient };
})();
if (typeof module !== 'undefined') module.exports = Soundscape;

// Two streamed songs, crossfaded on the audio clock. Keep the previous
// deck audible until the next one actually starts, even on a slow link.
function radioDeck(primary, advance) {
  const decks = [primary, new Audio()], gains = [];
  let ctx, bus, index=0, active=false, radio=true, goal=0, revision=0, pending=false, timer;
  function attach(context, destination) {
    ctx=context;
    bus=ctx.createGain();
    bus.gain.value=0;
    bus.connect(destination);
    for (const el of decks) {
      const gain=ctx.createGain();
      gain.gain.value=0;
      el.volume=1;
      ctx.createMediaElementSource(el).connect(gain).connect(bus);
      gains.push(gain.gain);
    }
  }
  function ramp(param, target, seconds, overlap=false) {
    const initial = param.value;
    const now=ctx.currentTime;
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(now);
    else {
      const start=param.value;
      param.cancelScheduledValues(now);
      param.setValueAtTime(start,now);
    }
    // Equal power across two unrelated tracks. Short linear segments can
    // be interrupted cleanly by a retry or mute partway through the fade.
    if (overlap) for (let i=1;i<12;i++) {
      const t=i/12;
      const weight=target ? Math.sin(t*Math.PI/2) : 1-Math.cos(t*Math.PI/2);
      param.linearRampToValueAtTime(initial+(target-initial)*weight,now+seconds*t);
    }
    param.linearRampToValueAtTime(target,now+seconds);
  }
  let returnUntil = -1;
  function level(value, talking=false) {
    const next=Math.min(1,Math.max(0,value));
    const now = ctx?.currentTime ?? 0;
    if (talking) returnUntil = now+.24;
    const tau = talking ? .012 : now<returnUntil && next>goal ? .11 : .032;
    if (goal===next) return;
    goal=next;
    if (!active) return;
    if (ctx) bus.gain.setTargetAtTime(goal,ctx.currentTime,tau);
    else decks[index].volume=goal;
  }
  function play(url, rotate, reset=false) {
    radio=rotate;
    const changed=decks[index].getAttribute('src')!==url || reset;
    if (!changed && active && !decks[index].paused) return;
    clearTimeout(timer);
    if (changed) index=1-index;
    const next=decks[index], prev=decks[1-index];
    if (next.getAttribute('src')!==url) next.src=url;
    if (changed) next.currentTime=0;
    if (ctx && changed) ramp(gains[index],0,.008);
    next.loop=!radio && !ctx;
    const token=++revision;
    active=pending=true;
    if (!ctx) next.volume=goal;
    next.play().then(()=>{
      if (token!==revision) return;
      pending=false;
      if (!ctx) return prev.pause();
      const overlap=!prev.paused && !prev.ended;
      const duration=overlap ? Math.min(1.25,Math.max(.08,prev.duration-prev.currentTime || .5)) : .38;
      // Trim the brighter masters to within half a LU of the lead track.
      const trim = url.endsWith('/sugar.mp3') ? .89 : url.endsWith('/sundog.mp3') ? .95 : 1;
      ramp(gains[index],trim,duration,overlap);
      ramp(gains[1-index],0,duration,overlap);
      bus.gain.setTargetAtTime(goal,ctx.currentTime,.05);
      timer=setTimeout(()=>prev.pause(),duration*1000+40);
    }).catch(()=>{
      if (token!==revision) return;
      pending=false;
      if (prev.paused || prev.ended) {active=false;return;}
      // Keep the last stream if a new request fails mid-song.
      index=1-index;
      if (ctx) ramp(gains[index],1,.12);
      else prev.volume=goal;
      prev.loop=true;
      radio=false;
    });
  }
  function stop(hard) {
    revision++;
    pending=active=false;
    clearTimeout(timer);
    const pause=()=>decks.forEach(d=>d.pause());
    if (!ctx || hard) {
      if (ctx) ramp(bus.gain,0,.008);
      pause();
    } else {
      ramp(bus.gain,0,.28);
      timer=setTimeout(pause,300);
    }
  }
  function end(el) {
    if (!active || pending || el!==decks[index]) return;
    if (radio) advance();
    else play(el.getAttribute('src'),false,true);
  }
  for (const el of decks) {
    el.onended=()=>end(el);
    el.ontimeupdate=()=>{
      if (ctx && el.duration>8 && el.duration-el.currentTime<1.6) end(el);
    };
  }
  return {attach,play,stop,level};
}
