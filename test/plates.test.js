'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Ride = require('../src/ride.js');
const Plates = require('../src/plates.js');
const Locker = require('../src/locker.js');

test('course plates follow the selected mountain, show both forks and hide undiscovered shortcuts', () => {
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
  assert.equal(nodes.boardSpin.textContent, '360°');
  assert.equal(nodes.courseLength.textContent, '1.68');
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
  assert.equal(nodes.pilotRole.textContent, 'Downhill');
  assert.equal(nodes.boardSpin.textContent, '720°');
  assert.equal(nodes.menu.dataset.selected, 'jett');
  assert.equal(nodes.menu.dataset.rider, undefined);
  assert.equal(nodes.deckName.textContent, 'Glacier');
  assert.equal(nodes.menu.style['--paint'], kit.deck);
  assert.equal(nodes.trackLine.d, path);
  assert.equal(nodes.trackShelf.d, '');
  assert.equal(Ride.course, 2);
  Ride.setCourse(0);
  update(best, kit);
  assert.ok(nodes.trackShelf.d.length > 0);
});
