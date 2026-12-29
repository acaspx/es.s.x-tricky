'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Ride = require('../src/ride.js');
const Plates = require('../src/plates.js');
const Locker = require('../src/locker.js');

test('course plates follow the selected mountain, show all three forks and hide undiscovered shortcuts', () => {
  const tracks = new Set();
  for (let id = 0; id < Ride.courses.length; id++) {
    Ride.setCourse(id);
    const map = Plates.plot(Ride, false);
    assert.equal(map.extra, '');
    assert.ok(map.main.startsWith('M5 ' + map.start + 'L'));
    assert.ok(map.main.endsWith('L235 ' + map.end));
    assert.equal(map.forks.split('M').length - 1, Ride.forks.length);
    const revealed = Plates.plot(Ride, true);
    assert.ok(revealed.extra.startsWith('M'));
    for (const path of [map.main, map.forks, revealed.extra]) {
      for (const pair of path.split(/[ML]/).slice(1)) {
        const [x, y] = pair.split(' ').map(Number);
        assert.ok(x >= 5 && x <= 235 && y >= 11 && y <= 77);
      }
    }
    assert.equal(Ride.course, id);
    tracks.add(map.main);
  }
  assert.equal(tracks.size, Ride.courses.length);
  Ride.setCourse(0);
});

test('home panels respect selected gear and keep the saved map during a borrowed course', (t) => {
  const nodes = {};
  const document = {
    getElementById(id) {
      return (nodes[id] ??= {
        style: {
          setProperty(k, v) {
            this[k] = v;
          }
        },
        dataset: {},
        setAttribute(k, v) {
          this[k] = v;
        }
      });
    }
  };
  t.after(() => Ride.setCourse(0));
  const update = Plates.bind(Ride, Locker, document);
  const best = { rider: 'nova', course: 0, light: 'day', routes: {}, discoveries: {} };
  Ride.setCourse(0);
  update(best, Locker.kit('nova'));
  const path = nodes.trackLine.d;
  assert.equal(nodes.moveName.textContent, Ride.signatures.nova);
  assert.equal(nodes.boardSpin, undefined);
  assert.equal(nodes.windSpeed.textContent, '12');
  assert.match(nodes.mountains['aria-label'], /Wind 12 km\/h/);
  assert.equal(nodes.courseLength, undefined);
  Ride.setCourse(2);
  best.rider = 'jett';
  best.discoveries[0] = true;
  const kit = Locker.kit('jett', { board: 2 }, 5);
  update(best, kit);
  assert.equal(nodes.moveName.textContent, Ride.signatures.jett);
  assert.equal(nodes.conditions.textContent, Ride.courses[0].conditions);
  assert.equal(nodes.courseNo, undefined);
  assert.equal(nodes.riderNo, undefined);
  assert.equal(nodes.pilotName.textContent, 'Jett');
  assert.equal(nodes.pilotRole, undefined);
  assert.equal(nodes.boardSpin, undefined);
  assert.equal(nodes.menu.dataset.selected, 'jett');
  assert.equal(nodes.menu.dataset.rider, undefined);
  assert.equal(nodes.mountainIndex.textContent, '01 / 05');
  assert.equal(nodes.raceNumber, undefined);
  assert.equal(nodes.menu.style['--team'], Ride.roster.get('jett').color);
  assert.equal(nodes.menu.style['--flash'], Ride.roster.get('jett').deck);
  assert.equal(nodes.deckName.textContent, 'Glacier');
  assert.equal(nodes.menu.style['--paint'], kit.deck);
  assert.equal(nodes.trackLine.d, path);
  assert.equal(nodes.trackShelf.d, '');
  assert.equal(Ride.course, 2);
  Ride.setCourse(0);
  update(best, kit);
  assert.ok(nodes.trackShelf.d.length > 0);

  for (const id of Ride.roster.ids) {
    best.rider = id;
    update(best, Locker.kit(id));
    assert.equal(nodes.pilotName.textContent, Ride.roster.get(id).name);
    assert.equal(nodes.pilotRole, undefined);
  }
});

const Atlas = require('../src/atlas');
test('mountain previews preserve the active run and chart every real branch, gap and discovered shelf', () => {
  Ride.setCourse(0);
  const seen = new Set();
  for (const [id, course] of Ride.courses.entries()) {
    const { paths, pins } = Atlas.plot(Ride, id);
    seen.add(Atlas.faces[id][0]);
    assert.deepEqual(pins.filter(p => p.kind === 'drop').map(p => p.label), course.park.drops.map(d => d.name));
    assert.equal(pins.filter(p => p.kind === 'wire').length, 1);
    assert.equal(pins.filter((p) => p.kind === 'gap').length, course.gaps.length);
    for (const gap of course.gaps)
      assert.ok(pins.some((p) => p.label === gap.name + ' · ' + gap.span + ' m'));
    for (const fork of Ride.forks)
      for (const side of [-1, 1]) {
        const r = Ride.route(fork, side, id);
        assert.ok(
          pins.some((p) => p.label === r.name && p.side === side && p.kind === (r.high ? 'high' : 'low'))
        );
      }
    assert.ok(!pins.some((p) => p.kind === 'secret'));
    assert.ok(Atlas.plot(Ride, id, true).pins.some((p) => p.label === course.shelf.name));
    for (const path of paths)
      for (const [x, y] of path.points) assert.ok(x >= 0 && x <= 400 && y >= 0 && y <= 500);
    assert.equal(Ride.course, 0);
  }
  assert.equal(seen.size, Ride.courses.length);
});
