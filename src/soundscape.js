// Mix against simulation time. The music transport keeps running even in the
// quietest part of a flight, so the landing never restarts the track.
'use strict';
const Soundscape = (() => {
  const ride = typeof module !== 'undefined' ? require('./ride') : Ride;
  function track(selection, course) {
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
    out.music = (talking ? 0.74 : 1) * (s.down ? 0.21 : flying ? 0.52 * (1 - solo) :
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
  return { track, mix };
})();
if (typeof module !== 'undefined') module.exports = Soundscape;
