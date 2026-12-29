'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Ride = require('../src/ride');
const Cup = require('../src/cup');
const Locker = require('../src/locker');
const { neighbor } = require('../src/pad');
const { ids, get, progress, champions, loadout } = Ride.roster;

test('Riley needs Elise and three distinct saved Peak Cup winners, including previous careers', () => {
  const best = { titles: {}, seasons: {}, raceWins: {}, records: [{ time: 60 }] };
  const unlocked = () => progress('riff', best).open;
  function win(rider, series = 'peak') {
    const name = Cup.key(rider, series);
    best.seasons[name] = [];
    for (const [round, event] of Cup.series[series].events.entries()) {
      Ride.setCourse(event.course);
      const s = Object.assign(Ride.start(event.mode, rider), {
        series, round, finish: true, score: 200000, place: 1, time: 55
      });
      const history = Cup.accept(best.seasons[name], s);
      assert.equal(Cup.save(best, s, history), true);
      assert.equal(Cup.save(best, s, history), false);
    }
  }
  win('nova');
  win('nova');
  win('jett', 'speed');
  win('mika', 'style');
  assert.deepEqual(champions(best), ['nova']);
  win('mika');
  assert.match(progress('riff', best).hint, /2\/3/);
  win('jett');
  assert.ok(progress('vesper', best).open && unlocked());
  // A profile from before Cup finishes counted towards the mountain requirement.
  delete best.career;
  assert.equal(unlocked(), false);
  assert.match(progress('riff', best).hint, /Elise/);
  best.archives = { 1680: { records: [{ time: 59 }, { time: 58 }, { time: 57 }] } };
  assert.ok(progress('vesper', best).open && unlocked());
  assert.ok(progress('riff', JSON.parse(JSON.stringify(best))).open);
  best.titles = { nova: 10, 'jett:style': 4, 'mika:speed': 5, rook: -1, vesper: '3', riff: 2, other: 6 };
  assert.deepEqual(champions(best), ['nova']);
  assert.equal(unlocked(), false);
  Ride.setCourse(0);
});

test('both final unlocks improve only the original lowest stat and reflect earned gear', () => {
  for (const rider of ids) {
    const { stats, weakest } = get(rider);
    assert.equal(stats[weakest], Math.min(...Object.values(stats)));
    const choices = { coat: 6, board: 6 };
    const best = { titles: {}, gear: { [rider]: choices } };
    const worn = () => Locker.kit(rider, choices, 5, Locker.rewards(rider, best));
    const read = () => loadout(rider, worn()).stats;
    const expected = n => ({ ...stats, [weakest]: stats[weakest] + n });
    assert.equal(Locker.catalogue(rider, best).at(-1).open, false);
    assert.deepEqual(read(), expected(0));
    best.titles[rider] = 1;
    assert.deepEqual(read(), expected(1));
    Locker.recordMastery(best, { finish: true, rider, course: 3, mastered: [4, 4], bestLayers: 3, linkedApex: 1 });
    assert.equal(worn().board, 0);
    Locker.recordMastery(best, { finish: true, rider, course: 3, mastered: [5] });
    assert.equal(worn().board, 6);
    assert.deepEqual(read(), expected(2));
    choices.coat = 0;
    assert.deepEqual(read(), expected(1));
    choices.board = 0;
    assert.deepEqual(read(), expected(0));
    assert.equal(Object.values(stats).reduce((a,b) => a+b), 22);
  }
});

test('the seven upgrade paths change actual solo and Cup handling, never online or practice', () => {
  for (const id of ids) {
    const action = get(id).weakest;
    function sample(mode, gear) {
      const s = mode === 'practice' ? Ride.practice('carve', id) : Ride.start('race', id);
      if (mode === 'online') s.online = true;
      if (mode === 'cup') { s.series = 'peak'; s.round = 0; }
      s.gear = gear;
      const keys = { ...Ride.empty(), boost: action === 'boost', x: Number(action === 'turn') };
      if (action === 'air') {
        for (let i = 0; i < 1200 && !s.air; i++) Ride.tick(s, keys);
        assert.ok(s.air);
        return s.airLength;
      }
      for (let i = 0; i < 12; i++) Ride.tick(s, keys);
      return action === 'turn' ? s.vx : s.v;
    }
    for (const mode of ['solo', 'cup', 'practice', 'online']) {
      const base = sample(mode, {});
      const single = sample(mode, { board: 6 });
      const both = sample(mode, { board: 6, coat: 6 });
      if (mode === 'solo' || mode === 'cup') assert.ok(base < single && single < both, id + ' ' + mode);
      else assert.ok(base === single && base === both);
    }
  }
});

test('directional navigation follows a shelf, its wide final item and the next action', () => {
  const boxes = Array.from({ length: 6 }, (_, i) => ({
    left: (i % 3) * 132, top: i < 3 ? 0 : 98, width: 120, height: 90
  }));
  boxes.push({ left: 0, top: 196, width: 384, height: 90 });
  boxes.push({ left: 260, top: 300, width: 124, height: 50 });
  assert.equal(neighbor(boxes, 1, 1, 0), 2);
  assert.equal(neighbor(boxes, 2, 0, 1), 5);
  assert.equal(neighbor(boxes, 5, 0, 1), 6);
  assert.equal(neighbor(boxes, 6, 0, 1), 7);
  assert.equal(neighbor(boxes, 6, 0, -1), 4);
  assert.equal(neighbor(boxes, 2, 1, 0), 2);
});

test('adjacent tabs win over a nearby portrait in a staggered row', () => {
  const tabs = [
    { left: 456, top: 42, width: 169, height: 60 },
    { left: 644, top: 42, width: 169, height: 60 },
    { left: 491, top: 115, width: 180, height: 42 },
    { left: 677, top: 115, width: 180, height: 42 }
  ];
  assert.equal(neighbor(tabs, 2, 1, 0), 3);
  assert.equal(neighbor(tabs, 3, -1, 0), 2);
  assert.equal(neighbor(tabs, 2, 0, -1), 0);
});

test('all sixteen movement icons resolve to distinct symbols in the game', () => {
  const html = require('node:fs').readFileSync(require.resolve('../index.html'), 'utf8');
  const { glyph } = require('../src/plates');
  const icons = new Set();
  for (const id of ids) for (const variant of [0, 1]) {
    const symbol = glyph(id, variant).slice(1);
    assert.ok(html.includes('<symbol id="' + symbol + '"'), symbol);
    icons.add(symbol);
  }
  assert.equal(icons.size, 2 * ids.length);
});

test('Power Chord holds the neck steady for a complete strum before the catch', () => {
  const Rhythm = require('../src/rhythm');
  const strum = [];
  for (const special of [.45, .5, .55]) {
    const p = Rhythm.pose({ rider: 'riff', special, air: 1, bigAir: true });
    const [x, y, z] = Rhythm.arm(p, 1);
    assert.ok(Math.abs(y - (p.move.y + x * Math.tan(p.move.rz))) < .025);
    assert.ok(Math.abs(z - p.move.z) < .025);
    strum.push(Rhythm.arm(p, -1)[1] - p.move.y);
  }
  assert.ok(Math.max(...strum) - Math.min(...strum) > .22);
  assert.deepEqual(Rhythm.signature('riff', 1), Rhythm.signature('riff', 0));
});
