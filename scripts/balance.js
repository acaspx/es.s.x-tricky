// Print the reproducible comparisons used in the design study.
'use strict';
const Ride = require('../src/ride.js');
const strategies = [
  ['Coast', false, () => ({})],
  ['Hold grab', false, () => ({ grab: true })],
  ['Tap every third of a second', true, (_, tick) => ({ grab: tick % 40 === 0 })],
  ['Tap on automatic takeoff', true, (s) => ({ grab: s.air > 0 && s.air < 0.03 })],
  ['Takeoff and timed grab switch', true, (s) => ({ grab: !!s.air && (s.air < 0.03 || Ride.switchOpen(s)) })],
  ['Center line, signature and cork', true, (s) => {
    const special = !!s.sky && s.stylePower === 100 && s.air < 0.03;
    return {
      x: s.air ? 0 : Ride.clamp((-s.x - s.vx * 0.08) / 2, -1, 1),
      special,
      grab: !!s.air && !special && (s.air < 0.03 || Ride.switchOpen(s) ||
        (!!s.swapFrom && (s.swapAge < 0.42 || (s.swapAge > 0.51 && Ride.corkOpen(s)))))
    };
  }],
  [
    'Recenter, spin, flip, grab, boost',
    false,
    (s) => ({
      x: s.air ? 1 : Math.abs(s.x) > 3 ? -Math.sign(s.x) : 0,
      y: s.air && s.airLength - s.air > 1 ? 1 : 0,
      grab: true,
      boost: true
    })
  ]
];
function simulate(mode, assist, input) {
  const s = Ride.start(mode, 'nova');
  s.assist = assist;
  for (let tick = 0; !s.finish; tick++) {
    if (s.time > 360) throw Error('Run did not finish');
    Ride.tick(s, { ...Ride.empty(), ...input(s, tick) });
  }
  return s;
}
for (const [id, course] of Ride.courses.entries()) {
  Ride.setCourse(id);
  console.log(course.name);
  console.table(
    strategies.map(([strategy, assist, input]) => {
      const race = simulate('race', assist, input),
        tricks = simulate('style', assist, input);
      return { strategy, time: Ride.clock(race.time), place: race.place, solo: tricks.score };
    })
  );
}
