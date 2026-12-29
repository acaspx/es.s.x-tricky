// A course guide, not a real trail map. Read the preview's profile directly.
// Switching cards must never load terrain, move a ghost or replace a record.
'use strict';
const Atlas = (() => {
  const faces = [
    ['Bec des Rosses', 'Verbier, Switzerland', 'Carve between the firs. Set a landing edge over Pine Falls.'],
    ['Santa Teresa', 'El Colorado, Chile', 'Ride the low gates. Carry speed across the red-rock chasms.'],
    ['Nordkette', 'Innsbruck, Austria', 'Hold a press over the city. Pop off a rail into an air trick.'],
    ['The Venue', 'Haines, Alaska', 'Save boost for the storm. Link Icefall and Last Light.'],
    ['Shymbulak', 'Almaty, Kazakhstan', 'Follow the floodlights. Land two air tricks in Medeu Bowl.']
  ];
  // Distances stay in order. Expand forks and compress the cross-track
  // scale to leave a clear band for names on either side of the mountain.
  function plot(ride, id, discovered = false) {
    const mountain = ride.courses[id];
    const y0 = [36, 57, 30, 36, 25][id];
    const y = (z) => y0 + ((468 - y0) * z) / ride.length;
    const bend = mountain.bend;
    const startX = [201, 185, 200, 200, 200][id];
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
      pins.push({ kind: 'gap', label: gap.name + ' · ' + gap.span + ' m', pos, side: pos[0] < 200 ? 1 : -1 });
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
  function illustration(ride, id, unlocked) {
    const { paths, pins } = plot(ride, id, unlocked);
    const chart = svg('svg', {
      class: 'descent',
      viewBox: '0 0 400 500',
      role: 'img',
      'aria-label': ride.courses[id].name + ' · ' + pins.map((p) => p.label).join(', ')
    });
    const casing = svg('g', { class: 'casing' }),
      lines = svg('g', { class: 'linesDown' });
    chart.append(casing, lines);
    for (const { kind, points } of paths) {
      const route = svg('polyline', { class: kind, points: points.map((p) => p.join(',')).join(' ') });
      casing.append(route.cloneNode());
      lines.append(route);
    }
    for (const {
      label,
      pos: [x, y],
      kind,
      side
    } of pins) {
      const group = svg('g', { class: kind });
      let dir = side;
      if (kind === 'finish' && x < 150) dir = 1;
      const boxWidth = Math.ceil(measure(label)) + 16;
      const offset = dir < 0 ? Math.min(x - 13 - boxWidth, 120 - boxWidth) : Math.max(x + 13, 280);
      const at = Math.max(5, Math.min(offset, 395 - boxWidth));
      const anchor = dir === 1 ? at : at + boxWidth;
      if (Math.abs(anchor - x) > 12)
        group.append(svg('path', { class: 'leader', d: 'M' + x + ' ' + y + 'H' + anchor }));
      const marker = svg('path', {
        class: 'point',
        transform: 'translate(' + x + ' ' + y + ')',
        d: kind === 'gap' || kind === 'secret' ? 'M0 -8 8 0 0 8 -8 0Z' : 'M-4 -7H4L8 0 4 7H-4L-8 0Z'
      });
      const text = svg('text', { x: at + boxWidth / 2, y: y + 5, 'text-anchor': 'middle' });
      text.textContent = label;
      group.append(marker, svg('rect', { x: at, y: y - 12, width: boxWidth, height: 24, rx: 5 }), text);
      chart.append(group);
    }
    return chart;
  }
  let pen;
  function measure(text) {
    pen ||= document.createElement('canvas').getContext('2d');
    pen.font = '700 16px Barlow, sans-serif';
    return pen.measureText(text.toUpperCase()).width;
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
      map.replaceChildren(gust, snow, illustration(ride, id, best.discoveries[id]));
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
        node('b', 'Next stamp'),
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
      const tourButton = node('button', null, 'tourTicket');
      tourButton.append(
        node('b', 'Summit Tour  ↗'),
        node('span', best.fivePeakBest ? 'Best ' + format(best.fivePeakBest) : 'All five mountains')
      );
      tourButton.onclick = tour;
      card.replaceChildren(meta, weather, node('p', advice), key, details, tourButton);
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
      tile.setAttribute('aria-label', 'Preview ' + course.name + ' · ' + faces[id][0] + ' · ' + course.level);
      tile.append(node('b', course.name), node('span', faces[id][0]));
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
    return { root, current, step };
  }
  return { faces, plot, create };
})();
if (typeof module !== 'undefined') module.exports = Atlas;
