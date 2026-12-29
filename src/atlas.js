// A course guide, not a real trail map. Read the preview's profile directly.
// Switching cards must never load terrain, move a ghost or replace a record.
'use strict';
const Atlas = (() => {
  const faces = [
    ['Bec des Rosses', 'Verbier, Switzerland', 'Carve between the firs. Set a landing edge over Pine Falls.'],
    ['Santa Teresa', 'El Colorado, Chile', 'Ride the low gates. Carry speed across the red-rock chasms.'],
    ['Nordkette', 'Innsbruck, Austria', 'Hold a press over the city. Pop off a rail into an air trick.'],
    ['The Venue', 'Haines, Alaska', 'Save boost for the storm. Link Icefall and Last Light.'],
    ['Shymbulak', 'Almaty, Kazakhstan', 'Follow the floodlights. Land two air tricks in Medeu Bowl.'],
    ['Mount Everest', 'Khumbu, Nepal', 'Carry speed across blue ice. Brake early or switch to white snow for grip.'],
    ['Liwa','Abu Dhabi, UAE','Follow the salt flats between the dunes. Take Palm Vault for the last rail transfer.']
  ];
  // Distances stay in order. Expand forks and compress the cross-track
  // scale to leave a clear band for names on either side of the mountain.
  function plot(ride, id, discovered = false) {
    const mountain = ride.courses[id];
    const y0 = [36, 57, 30, 36, 25, 77, 47][id];
    const y = (z) => y0 + ((468 - y0) * z) / ride.length;
    const bend = mountain.bend;
    const startX = [201, 185, 200, 200, 200, 200, 200][id];
    const x = (z) => 200 + 1.55 * bend(z) + (startX - 200 - 1.55 * bend(0)) * Math.max(0, 1 - z / 230);
    const paths = [],
      pins = [];
    function point(z, side = 0, branch) {
      const fraction = branch ? (z - branch.start) / (branch.end - branch.start) : 0;
      const width = branch?.id === undefined ? 33 : 41;
      return [Math.round(x(z) + side * width * Math.sin(Math.PI * fraction)), Math.round(y(z))];
    }
    function trace(from, to, kind = 'main', side = 0, branch) {
      const points = [];
      for (let z = from; z < to; z += 9) points.push(point(z, side, branch));
      points.push(point(to, side, branch));
      paths.push({ kind, points });
    }
    pins.push({ kind: 'start', label: 'Start', pos: point(0), side: 1 });
    let from = 0;
    for (const fork of ride.forks) {
      trace(from, fork.start);
      for (const side of [-1, 1]) {
        const route = ride.route(fork, side, id);
        const kind = route.high ? 'high' : 'low';
        trace(fork.start, fork.end, kind, side, fork);
        pins.push({ kind, label: route.name, side, pos: point((fork.start + fork.end) / 2, side, fork) });
      }
      from = fork.end;
    }
    trace(from, ride.length);
    if (discovered) {
      const shelf = mountain.shelf;
      trace(shelf.start, shelf.end, 'secret', shelf.side, shelf);
      pins.push({
        kind: 'secret',
        label: shelf.name,
        side: shelf.side,
        pos: point((shelf.start + shelf.end) / 2, shelf.side, shelf)
      });
    }
    for (const gap of mountain.gaps) {
      const pos = point(gap.start + gap.span / 2);
      pins.push({ kind: 'gap', label: gap.name, pos, side: pos[0] < 200 ? 1 : -1 });
    }
    for (const drop of mountain.park.drops) {
      const pos = point(drop.start);
      pins.push({ kind:'drop', label:drop.name, pos, side:pos[0] < 200 ? 1 : -1 });
    }
    const wire = mountain.park.wire;
    pins.push({ kind:'wire', label:'High wire', pos:point(wire.start), side:-mountain.park.side });
    pins.push({ kind: 'finish', label: 'Finish', side: -1, pos: point(ride.length) });
    return { paths, pins };
  }

  const svg = (name, attrs) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [key, val] of Object.entries(attrs)) el.setAttribute(key, val);
    return el;
  };
  // Keep each split visible on the portrait chart. The paired markers
  // and the line colours use the same sides as the playable branches.
  function illustration(ride, id, unlocked, map, tip) {
    const { pins } = plot(ride, id, unlocked);
    const begin = pins[0].pos[1], end = pins.at(-1).pos[1];
    const chart = svg('svg', {
      class: 'descent', viewBox: '0 0 400 500', role: 'img',
      'aria-label': ride.courses[id].name + ' · ' + pins.map(p => p.label).join(', ')
    });
    const bend = ride.courses[id].bend;
    const pathX = y => {
      const z = ride.length * (y - begin) / (end - begin);
      let n = 0;
      for (let d = -120; d <= 120; d += 30) n += bend(Math.max(0, Math.min(ride.length, z+d))) * (5 - Math.abs(d)/30);
      // Keep actual bend direction, soften close hairpins and spread the
      // major traverses across the face. The pin sampler shares this curve.
      const u = (y-begin)/(end-begin);
      const sweep = Math.sin(6*Math.PI*u + id*1.32) * 72 + Math.sin(3*Math.PI*u-id)*30;
      const reach = Math.min(1,u*12,(1-u)*12);
      return 200 + reach * 157 * Math.tanh((sweep+n/13)/133);
    };
    const forks = pins.filter(p => p.kind === 'high');
    // Hold the centreline steady through a fork, so both paths remain
    // readable even when a hairpin crosses the width of the chart.
    for (const pin of pins)
      if (pin.kind === 'high' || pin.kind === 'low') pin.pos[1] = Math.min(end-18,pin.pos[1]);
    const anchors = forks.map(({pos:[,y]}) => ({y,x:pathX(y)}));
    const spine = y => {
      const raw = pathX(y);
      const fork = anchors.find(p => Math.abs(y-p.y) < 15);
      if (!fork) return raw;
      const t = Math.max(0,(Math.abs(y-fork.y)-4)/11);
      return fork.x + (raw-fork.x)*t*t*(3-2*t);
    };
    const spread = 13;
    let cursor = begin;
    function trace(from,to,side=0,kind='') {
      const points = [];
      for (let y=from; y<=to; y++) {
        const weight = side ? Math.sin(Math.PI*(y-from)/(to-from)) : 0;
        points.push((spine(y)+side*spread*weight).toFixed(1)+','+y);
      }
      for (const cls of ['casing', kind || 'linesDown']) chart.append(svg('polyline', {
        class: cls, points: points.join(' '), fill: 'none',
        'stroke-linejoin':'round', 'stroke-linecap':'round'
      }));
    }
    for (const pin of forks) {
      const y = pin.pos[1];
      trace(cursor,y-7);
      trace(y-7,y+7,pin.side,'branch high');
      trace(y-7,y+7,-pin.side,'branch low');
      cursor=y+7;
    }
    trace(cursor,end);
    const stops = [];
    for (const pin of pins.sort((a,b) => a.pos[1]-b.pos[1])) {
      const {kind, label, pos:[, y]} = pin;
      const x = spine(y), prev = stops.at(-1);
      if (prev && y === prev.y && (kind === 'low' || kind === 'high')) {
        prev.label += '  /  ' + label;
        continue;
      }
      const group = svg('g', {class:kind, transform:'translate('+x+' '+y+')'});
      const fork = kind === 'high' || kind === 'low';
      if (fork) {
        for (const side of [-1,1]) {
          const half = svg('g',{class:side === pin.side ? kind : kind === 'high' ? 'low' : 'high'});
          half.append(svg('circle',{cx:side*spread,cy:0,r:5,class:'point'}));
          group.append(half);
        }
      } else if (kind === 'gap' || kind === 'secret') {
        group.append(svg('path', {class:'point', d:'M0 -7 7 0 0 7 -7 0Z'}));
      } else if (kind === 'start' || kind === 'finish') {
        group.append(svg('circle', {r:8,class:'point'}), svg('circle',{r:3.3,fill:'#061230'}));
        if (kind === 'finish') group.append(svg('path',{class:'point',d:'M0 7V25L16 17L0 12'}));
      } else group.append(svg('circle',{class:'point',r:3.4}));
      stops.push({y,label,group});
      chart.append(group);
    }
    let selected;
    const highlight = i => {
      selected?.group.classList.remove('here');
      selected = stops[i];
      if (selected) {
        selected.group.classList.add('here');
        tip.textContent = selected.label;
        tip.style.top = selected.y < 240 ? 'auto' : '3%';
        tip.style.bottom = selected.y < 240 ? '3%' : 'auto';
      }
      tip.hidden = !selected;
    };
    map.tabIndex = 0;
    map.setAttribute('aria-label', 'Explore the descent with up and down arrows');
    map.onkeydown = e => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      e.stopPropagation();
      const i = selected ? stops.indexOf(selected) : e.key === 'ArrowDown' ? -1 : 0;
      highlight((i + (e.key === 'ArrowDown' ? 1 : -1) + stops.length) % stops.length);
    };
    map.onpointermove = map.onclick = e => {
      const r = map.getBoundingClientRect();
      const u = (e.clientX-r.left)/r.width, v = (e.clientY-r.top)/r.height;
      map.style.setProperty('--pan', (0.5-u)*12 + 'px');
      map.style.setProperty('--lift', (0.5-v)*9 + 'px');
      const nearest = stops.reduce((a,b) => Math.abs(a.y-v*500) < Math.abs(b.y-v*500) ? a : b);
      highlight(stops.indexOf(nearest));
    };
    map.onpointerleave = map.onblur = e => {
      if (e.pointerType !== 'touch') highlight(-1);
      map.style.removeProperty('--pan');
      map.style.removeProperty('--lift');
    };
    return chart;
  }

  function create(ride, best, run, tour, format, node) {
    const root = node('section', null, 'atlas');
    const map = node('div', null, 'faceMap');
    const card = node('div', null, 'brief');
    card.setAttribute('aria-live', 'polite');
    const strip = node('div', null, 'postcards');
    strip.setAttribute('role', 'group');
    strip.setAttribute('aria-label', 'Preview a mountain');
    const current = () => Number(root.dataset.preview);
    function show(id) {
      const course = ride.courses[id],
        [face, place, advice] = faces[id];
      root.dataset.preview = id;
      map.dataset.mountain = id;
      const gust = node('i', null, 'gust'),
        snow = node('i', null, 'flakes');
      const tip = node('span', null, 'mapTip');
      tip.hidden = true;
      tip.setAttribute('aria-live','polite');
      // Use a high-priority image for the aerial view. It remains visible
      // under the SVG independently of pseudo-element stacking order.
      const terrain = node('img',null,'atlasTerrain');
      terrain.alt = '';
      terrain.draggable = false;
      terrain.fetchPriority = 'high';
      if (id === 6) terrain.src = course.art;
      else terrain.hidden = true;
      map.replaceChildren(terrain, gust, snow, illustration(ride, id, best.discoveries[id], map, tip), tip);
      const meta = node('header');
      meta.append(
        node('span', face + ' · ' + place),
        node('strong', course.name),
        node(
          'b',
          course.level +
            '   /   ' +
            course.gaps.length +
            ' gaps'
        )
      );
      const weather = node(
        'div',
        course.conditions + '  ·  ' + course.temperature + '°C  ·  ' + course.wind + ' km/h',
        'mapWeather'
      );
      const key = node('div', null, 'mapKey');
      for (const [kind, name] of [
        ['high', 'High · Trick'],
        ['low', 'Low · Boost'],
        ['gap', 'Gap']
      ])
        key.append(node('span', name, kind));
      const details = node('div', null, 'trailProgress');
      const stamps = run.goals(id, best.stamps[id]);
      const cleared = course.lines.filter((l) => best.lineRecords[id] & (1 << l.index)).length;
      details.append(
        node('b', 'Next goal'),
        node('span', stamps.hint),
        node(
          'small',
          (best.routes[id]?.length || 0) +
            '/' + ride.forks.length * 2 + ' routes  ·  ' +
            cleared +
            '/' + course.lines.length + ' lines  ·  ' +
            stamps.saved.length +
            '/3 stamps'
        )
      );
      if (!stamps.next) details.firstChild.textContent = 'Stamps';
      if (!ride.available(id, best)) details.replaceChildren(
        node('b', 'Bonus course'), node('span', id === 6 ? 'Win a Cup, then place top 3 in an Everest Race.' : 'Win any Cup.')
      );
      const tourButton = node('button', null, 'tourTicket');
      tourButton.append(
        node('b', 'Summit Tour  ↗'),
        node('span', best.fivePeakBest ? 'Best ' + format(best.fivePeakBest) : 'Five mountains')
      );
      tourButton.onclick = tour;
      card.replaceChildren(meta, weather, node('p', advice), key, details, tourButton);
      root.dispatchEvent(new Event('preview'));
      Array.from(strip.children).forEach((el, i) => el.setAttribute('aria-pressed', i === id));
    }
    function step(dir) {
      const i = (current() + dir + faces.length) % faces.length;
      show(i);
      strip.children[i].focus({ preventScroll: true });
    }
    for (const [id, course] of ride.courses.entries()) {
      const tile = node('button');
      tile.dataset.mountain = id;
      tile.style.setProperty('--art', 'url("' + new URL(course.art,document.baseURI).href + '")');
      tile.setAttribute('aria-label', 'Preview ' + course.name + ' · ' + faces[id][0] + ' · ' + course.level);
      const locked = !ride.available(id, best);
      tile.classList.toggle('lockedPeak', locked);
      if (locked) tile.setAttribute('aria-label', 'Preview ' + course.name + (id === 6 ? ' · Podium on Everest to unlock' : ' · Win a Cup to unlock'));
      tile.append(node('b', course.name), node('span', locked ? id === 6 ? 'Top 3 · Everest' : 'Win Cup' : course.level));
      tile.onclick = () => show(id);
      strip.append(tile);
    }
    let down;
    map.onpointerdown = (e) => {
      down = e.clientX;
      map.setPointerCapture(e.pointerId);
    };
    map.onpointerup = (e) => {
      if (down !== undefined && Math.abs(e.clientX - down) > 46) step(e.clientX < down ? 1 : -1);
      down = undefined;
    };
    map.onpointercancel = () => {
      down = undefined;
    };
    root.append(map, card, strip);
    show(best.course);
    return { root, current, step, show };
  }
  return { faces, plot, create };
})();
if (typeof module !== 'undefined') module.exports = Atlas;
