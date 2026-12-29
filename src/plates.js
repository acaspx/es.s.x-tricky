// Plot the current mountain in plan view. Stretch the cross-track scale so
// both branches can be read even on a phone. Never switch the active course.
'use strict';
const Plates = (() => {
  function plot(ride, discovered) {
    const x = (z) => +(5 + (230 * z) / ride.length).toFixed(1);
    const y = (z, side = 0) => ride.courses[ride.course].sweep * ride.bend(z) + ride.offset(side, z);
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
      const scene = root.baseURI ? new URL(peak.art,root.baseURI).href : peak.art;
      art.style.setProperty('--scene', 'url("' + scene + '")');
      // A slow or missing large photo must leave a course-specific image.
      const backup='assets/peaks/'+id+'.webp';
      const url=root.baseURI ? new URL(backup,root.baseURI).href : backup;
      art.style.setProperty('--poster','url("'+url+'")');
      el('conditions').textContent = peak.conditions;
      el('temperature').textContent = peak.temperature + '°C';
      el('windSpeed').textContent = String(peak.wind);
      el('windSpeed').title = 'Wind ' + peak.wind + ' km/h';
      el('difficulty').textContent = peak.level;
      el('weatherIcon').setAttribute(
        'd',
        id === 1 || id === 6
          ? 'M3 10H16a4 4 0 1 0-4-4M2 15h20a3 3 0 1 0-3-3M5 20h10a3 3 0 1 1-3 3'
          : 'M14 1V27M10 4l4 4 4-4M10 24l4-4 4 4M3 8l22 12M3 20L25 8M4 13l5-2-1-6M20 23l-1-6 5-2M4 15l5 2-1 6M20 5l-1 6 5 2'
      );
      el('mountains').setAttribute(
        'aria-label',
        [
          'Choose course',
          peak.name,
          peak.conditions,
          peak.temperature + '°C',
          'Wind ' + peak.wind + ' km/h',
          peak.level
        ].join(' · ')
      );
      menu.style.setProperty('--paint', gear.deck);
      menu.dataset.light = best.light;
      menu.dataset.selected = best.rider;
      const profile = ride.roster.get(best.rider);
      const move = ride.roster.moveFor(best.rider, gear.variation);
      el('watchMove').title = move.move;
      el('moveGlyph').setAttribute('href', glyph(profile.id, gear.variation));
      el('watchMove').setAttribute('aria-description', move.move);
      menu.style.setProperty('--team', profile.color);
      menu.style.setProperty('--flash', profile.deck);
      el('pilotName').textContent = profile.name;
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
  // Snapshot the actual grip, deck, silhouette and suit rather than
  // maintaining a second pose catalogue. Only painted on locker changes.
  const samples = {
    nova:[.38,.42,.53], jett:[.36,.59,.42], mika:[.37,.65,.38],
    rook:[.48,.41,.54], vesper:[.58,.44,.62], riff:[.55,.36,.58],
    zen:[.48,.64,.46], cosmo:[.40,.61,.54]
  };
  function moveBadge(id, index) {
    const art = document.createElement('canvas');
    art.setAttribute('aria-hidden','true');
    art.className = 'pose';
    art.width = art.height = 360;
    const c = art.getContext('2d');
    const style = Roster.get(id);
    const special = samples[id][index], superMove = index === 2;
    const s = { rider:id, air:.9, airLength:1.8, time:1, special, bigAir:true,
      gear:Locker.kit(id,{variation:index%2}), signature:true, superMove };
    const p = Rhythm.pose(s);
    const tint = superMove ? '#ff62be' : style.deck;
    const ink = '#060e29';
    c.translate(180,180);
    const halo = c.createRadialGradient(0,-12,0,0,0,163);
    halo.addColorStop(0,style.color);
    halo.addColorStop(.81,ink);
    halo.addColorStop(1,'#08122e00');
    c.fillStyle = halo;
    c.fillRect(-175,-175,350,350);
    const metal = c.createLinearGradient(0,-148,0,148);
    [tint,'#fff',style.color,'#8aa4e4','#fff',tint].forEach((color,i)=>metal.addColorStop(i/5,color));
    const arc = (r,a,b,w,color) => {
      c.beginPath();
      c.arc(0,0,r,a,b);
      c.lineWidth=w; c.strokeStyle=color; c.stroke();
    };
    const turn = index===1 ? -.92 : .41;
    arc(137,0,Math.PI*2,6,ink);
    arc(137,0,Math.PI*2,2,metal);
    for (let j=0;j<2;j++) {
      const a=turn+j*Math.PI;
      arc(144,a,a+2.17,8,metal);
      arc(151,a,a+.94,2,'#fff');
      for(let k=0;k<4;k++) arc(144,a+2.23+.13*k,a+2.30+.13*k,6,tint);
    }
    c.save();
    c.rotate(index===1 ? .13 : -.16);
    c.shadowColor='#021026';
    c.shadowBlur=6;
    c.shadowOffsetY=4;
    s.spin = Math.PI + (index===0 ? -.34 : .17) - p.boardYaw;
    const size = id==='vesper' || id==='riff' ? 87 : superMove && id==='cosmo' ? 132 : 104;
    drawRider(c,s,0, size*(p.worm ? .29 : .76),size,style.color,true);
    c.restore();
    for(let i=0;i<(superMove?3:1);i++) {
      c.save();
      c.rotate(turn-.98+i*2.25);
      c.translate(143,0);
      c.rotate(.67);
      c.fillStyle='#fff';
      c.shadowColor=tint;
      c.shadowBlur=10;
      c.beginPath();
      for(let k=0;k<8;k++){
        const r=k%2 ? 6 : 24;
        c.lineTo(r*Math.cos(k*Math.PI/4),r*Math.sin(k*Math.PI/4));
      }
      c.fill();
      c.restore();
    }
    return art;
  }
  return { plot, bind, glyph, moveBadge };
})();
if (typeof module !== 'undefined') module.exports = Plates;
