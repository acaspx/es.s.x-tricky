// Plot the current mountain in plan view. Stretch the cross-track scale so
// both branches can be read even on a phone. Never switch the active course.
'use strict';
const Plates = (() => {
  function plot(ride, discovered) {
    const x = (z) => +(5 + (230 * z) / ride.length).toFixed(1);
    const y = (z, side = 0) => 0.71 * ride.bend(z) + ride.offset(side, z);
    function samples(from, to, side) {
      const result = [];
      for (let z = from; z < to; z += 10) result.push([x(z), y(z, side)]);
      result.push([x(to), y(to, side)]);
      return result;
    }
    const main = [],
      branches = [];
    let last = 0;
    for (const fork of ride.forks) {
      main.push(...samples(last, fork.start, 0).slice(0, -1), ...samples(fork.start, fork.end, -1).slice(0, -1));
      branches.push(samples(fork.start, fork.end, 1));
      last = fork.end;
    }
    main.push(...samples(last, ride.length, 0));
    const shelf = ride.shelf;
    const extra = discovered ? samples(shelf.start, shelf.end, 9 * shelf.side) : [];
    const heights = [...main, ...branches.flat(), ...extra].map((p) => p[1]);
    const low = Math.min(...heights),
      high = Math.max(...heights);
    const scale = (h) => +(77 - (66 * (h - low)) / Math.max(1, high - low)).toFixed(1);
    const path = (points) => points.map(([u, v], i) => (i ? 'L' : 'M') + u + ' ' + scale(v)).join('');
    return {
      main: path(main),
      forks: branches.map(path).join(''),
      extra: path(extra),
      start: scale(main[0][1]),
      end: scale(main.at(-1)[1])
    };
  }

  function bind(ride, locker, root = document) {
    const el = (id) => root.getElementById(id);
    const index = (i, total) => String(i + 1).padStart(2, '0') + ' / ' + String(total).padStart(2, '0');
    let previous = '';
    return (best, gear) => {
      const menu = el('menu');
      const id = best.course;
      const discovered = !!best.discoveries[id];
      menu.style.setProperty('--scene', id * 50 + '%');
      menu.style.setProperty('--paint', gear.deck);
      menu.dataset.light = best.light;
      menu.dataset.selected = best.rider;
      const profile = ride.roster.get(best.rider);
      el('boardSpin').textContent = profile.rotation;
      el('pilotName').textContent = profile.name;
      el('pilotRole').textContent = profile.role;
      el('pilotArt').dataset.pilot = profile.id;
      el('watchMove').setAttribute('aria-label', 'Preview ' + profile.signature + ' in the rider locker');
      el('courseNo').textContent = index(id, ride.courses.length);
      el('courseLength').textContent = (ride.length / 1000).toFixed(2);
      el('routeCount').textContent = (best.routes[id]?.length || 0) + ' / ' + ride.forks.length * 2 + ' routes';
      el('riderNo').textContent = index(ride.roster.ids.indexOf(best.rider), ride.roster.ids.length);
      el('moveName').textContent = ride.signatures[best.rider];
      el('deckName').textContent = locker.decks[gear.board][0];
      // Tours, ghost invitations and multiplayer can temporarily borrow a
      // different mountain. Refresh the map on returning to the home course.
      const key = id + '-' + discovered;
      if (ride.course !== id || previous === key) return;
      const map = plot(ride, discovered);
      el('trackLine').setAttribute('d', map.main);
      el('trackForks').setAttribute('d', map.forks);
      el('trackShelf').setAttribute('d', map.extra);
      el('startPin').setAttribute('cy', map.start);
      el('endPin').setAttribute('cy', map.end);
      previous = key;
    };
  }
  return { plot, bind };
})();
if (typeof module !== 'undefined') module.exports = Plates;
