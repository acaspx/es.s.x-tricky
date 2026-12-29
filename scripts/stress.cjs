// Deterministic six-seat replay. Also used in the standalone desktop test
// page. No benchmark hooks, debug URLs or scripted inputs ship to players.
'use strict';

function pack(Ride, course, supers = false, carve = false, leader = 'nova') {
  Ride.setCourse(course);
  // Model a tight online pack, including the more expensive printed gear,
  // articulated opponents and shared handling. All six take the actual lip.
  const riders = [leader, 'jett', 'mika', 'rook', 'vesper', supers && course % 2 === 0 ? 'zen' : 'riff'].map((rider, i) => {
    const s = Ride.start('race', rider);
    s.online = true;
    s.rivals = [];
    s.time = 26;
    s.z = 766 + [0, 3, 4, 6, 7, 9][i];
    s.x = [0, -1.1, 1.1, -0.75, 0.75, 0][i];
    s.v = 30;
    s.assist = true;
    s.stylePower = 100;
    if (supers) s.superPower = 100;
    s.night = course === 2;
    if (i) s.name = 'P' + (i + 1);
    return s;
  });
  const hero = riders[0];
  hero.rivals = riders.slice(1);
  const lineup = riders.map((s) => ({ id: s.name || s.rider, model: s.rider }));
  const k = Ride.empty();
  let simultaneous = 0;
  let ticks = 0;
  function tick() {
    ticks++;
    let active = 0;
    for (let i = 0; i < riders.length; i++) {
      const s = riders[i];
      k.special = s.z >= 786 && s.z < 791;
      k.x = Ride.laneOpen(s) ? (i % 2 ? -1 : 1) : 0;
      // Change edges before the takeoff and dig back in on touchdown.
      if (carve && !i) {
        if (ticks < 50) k.x = ticks <= 24 ? 0.75 : -0.75;
        else if (s.supers && ticks < 640) k.x = s.x > 0 ? -1 : 1;
      }
      k.grab = Ride.switchOpen(s) || (!!s.swapFrom && (s.swapAge < 0.42 ||
        (s.swapAge > 0.51 && Ride.corkOpen(s))));
      Ride.tick(s, k);
      if (s.special > 0 && s.special < 1) active++;
      if (i) s.events.length = 0;
    }
    simultaneous = Math.max(active, simultaneous);
  }
  function verify() {
    if (simultaneous !== 6 || !riders.every(s =>
      (!supers || s.supers === 1) && s.bigLandings === 1 && s.specials === 1 && s.laneLandings === 1 && s.tweaks === 1 && s.corks === 1 && !s.bails
    ))
      throw Error('Incomplete six-rider flight on ' + Ride.courses[course].name);
    return simultaneous;
  }
  return { hero, riders, lineup, tick, verify };
}

module.exports = pack;
