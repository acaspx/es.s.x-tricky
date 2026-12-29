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
      main.push(
        ...samples(last, fork.start, 0).slice(0, -1),
        ...samples(fork.start, fork.end, -1).slice(0, -1)
      );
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
      drops: ride.courses[ride.course].gaps
        .map((g) => {
          const z = (g.start + g.end) * 0.5;
          return 'M' + x(z) + ' ' + (scale(y(z)) - 5) + 'l5 5 -5 5 -5 -5Z';
        })
        .join(''),
      forks: branches.map(path).join(''),
      extra: path(extra),
      start: scale(main[0][1]),
      end: scale(main.at(-1)[1])
    };
  }

  function bind(ride, locker, root = document) {
    const el = (id) => root.getElementById(id);
    let previous = '';
    return (best, gear) => {
      const menu = el('menu');
      const id = best.course;
      const discovered = !!best.discoveries[id];
      const peak = ride.courses[id];
      const art = el('peakArt');
      art.dataset.peak = id;
      art.style.setProperty('--scene', 'url(../assets/peaks/' + id + '.webp)');
      el('conditions').textContent = peak.conditions;
      el('temperature').textContent = peak.temperature + '°C';
      el('windSpeed').textContent = String(peak.wind);
      el('windSpeed').title = 'Wind ' + peak.wind + ' km/h';
      el('difficulty').textContent = peak.level;
      el('gapCount').textContent = peak.gaps.length + ' gaps';
      el('weatherIcon').setAttribute(
        'd',
        id === 1
          ? 'M3 10H16a4 4 0 1 0-4-4M2 15h20a3 3 0 1 0-3-3M5 20h10a3 3 0 1 1-3 3'
          : 'M14 1V27M10 4l4 4 4-4M10 24l4-4 4 4M3 8l22 12M3 20L25 8M4 13l5-2-1-6M20 23l-1-6 5-2M4 15l5 2-1 6M20 5l-1 6 5 2'
      );
      el('mountains').setAttribute(
        'aria-label',
        [
          'Change mountain',
          peak.name,
          peak.conditions,
          peak.temperature + '°C',
          'Wind ' + peak.wind + ' km/h',
          peak.level,
          peak.gaps.length + ' gaps'
        ].join(' · ')
      );
      el('mountainIndex').textContent = String(id + 1).padStart(2, '0') + ' / ' + String(ride.courses.length).padStart(2, '0');
      menu.style.setProperty('--paint', gear.deck);
      menu.dataset.light = best.light;
      menu.dataset.selected = best.rider;
      const profile = ride.roster.get(best.rider);
      const move = ride.roster.moveFor(best.rider, gear.variation);
      el('watchMove').title = move.move;
      el('moveGlyph').setAttribute('href', glyph(profile.id, gear.variation));
      el('watchMove').setAttribute('aria-description', move.move);
      el('raceNumber').textContent = profile.number;
      menu.style.setProperty('--team', profile.color);
      menu.style.setProperty('--flash', profile.deck);
      el('pilotName').textContent = profile.name;
      el('pilotRole').textContent = profile.role;
      el('pilotArt').dataset.pilot = profile.id;
      el('watchMove').setAttribute('aria-label', 'Preview ' + move.signature + ' in the rider locker');
      el('routeCount').textContent =
        (best.routes[id]?.length || 0) + ' / ' + ride.forks.length * 2 + ' routes';
      el('moveName').textContent = move.signature.toUpperCase();
      el('deckName').textContent = gear.boardName || locker.decks[gear.board][0];
      // Tours, ghost invitations and multiplayer can temporarily borrow a
      // different mountain. Refresh the map on returning to the home course.
      const key = id + '-' + discovered;
      if (ride.course !== id || previous === key) return;
      const map = plot(ride, discovered);
      el('trackDrops').setAttribute('d', map.drops);
      el('trackLine').setAttribute('d', map.main);
      el('trackForks').setAttribute('d', map.forks);
      el('trackShelf').setAttribute('d', map.extra);
      el('startPin').setAttribute('cy', map.start);
      el('endPin').setAttribute('cy', map.end);
      previous = key;
    };
  }
  function glyph(id, variation) {
    return '#pose-' + id + (variation === 1 ? '-alt' : '');
  }
  return { plot, bind, glyph };
})();
if (typeof module !== 'undefined') module.exports = Plates;
