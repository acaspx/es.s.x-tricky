// Mix against simulation time. The music transport keeps running even in the
// quietest part of a flight, so the landing never restarts the track.
'use strict';
const Soundscape = (() => {
  const ride = typeof module !== 'undefined' ? require('./ride') : Ride;
  const playlist = ['switchback', 'sundog', 'cipher'];
  const lead = [0, 1, 2, 0, 2, 1];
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
    out.bass = flying ? 65 + 640 * solo : 24 + shade * 68;
    out.voice = !long;
    out.music = (talking ? 0.4 : 1) * (s.down ? 0.21 : flying ? 0.52 * (1 - solo) :
      drive * (1 - 0.17 * shade));
    out.cutoff = s.down ? 620 : flying ? 6300 - 5400 * solo : 18500 - 14400 * shade;
    // Keep the early float subdued. Let the wind surge on re-entry.
    const freefall = s.cliff ? solo * smooth((-s.vy - 8) / 35) : 0;
    out.air = (.15 + .16 * freefall + (flying ? 0 : .07 * pitch) + solo * .73 + (flying ? 0.24 : 0) + (s.course === 3 ? 0.12 : 0)) * speed;
    out.edge = flying ? 0.016 * (1 - solo) : (s.rail ? 0.038 :
      0.035 + .046 * pressure + .11 * pressureHit + .018 * (s.compression || 0)) * speed;
    out.brightness = 320 + 18 * s.v + 710 * s.edgeLoad + 800 * pressureHit + 210 * pitch + 950 * s.braking -
      250 * s.looseSnow + (s.rail ? 2400 : 0) + (s.boost ? 460 : 0) + (s.ice || 0)*870 + (s.driveTime ? 315 : 0);
    out.effects = 1 - solo;
    return out;
  }
  // Moving contact patches. Blend before changing pitch so crossing a seam
  // doesn't retrigger a loop or produce a jump in loudness.
  function surface(s, out = {}) {
    const speed = Math.min(1.45, s.v / 31);
    const contact = !s.down && !s.air && !s.rail;
    const ice = s.ice || 0, powder = (1 - ice) * s.looseSnow;
    const load = s.edgeLoad + .8 * s.braking;
    const bite = Math.min(1, Math.abs(s.edgeChange) * .94 + .23 * Math.abs(s.edgeAxis - s.vx / 15.2));
    const flow = contact ? Math.min(1.25, speed) : 0;
    out.pack = flow * (1 - powder - ice) * (.11 + .18 * load);
    out.powder = flow * (.44 * powder + (1 - ice) * (.19 * load + .15 * bite));
    out.ice = flow * ice * (.21 + .37 * load);
    out.steel = s.rail && !s.down ? speed * (.33 + .1 * Math.abs(s.balance)) : 0;
    out.bite = flow * bite * (1 - powder * .76);
    out.pan = Math.max(-.55, Math.min(.55, -.32 * s.lean - .16 * s.edgeChange));
    out.rate = .62 + .37 * speed + .11 * load + .1 * ice - .08 * powder;
    return out;
  }
  return { track, mix, surface };
})();
if (typeof module !== 'undefined') module.exports = Soundscape;
