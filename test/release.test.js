'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, fs.existsSync(path.join(__dirname, '../src')) ? '..' : '../public');
const source = name => fs.readFileSync(path.join(root, 'src', name), 'utf8');
const Ride = require(path.join(root, 'src/ride'));
const Run = require(path.join(root, 'src/run'));

test('menu handlers have unique names and the Locker uses its own stats panel', () => {
  const js = source('game.js');
  const names = Array.from(js.matchAll(/^  (?:async )?function (\w+)\(/gm), m => m[1]);
  assert.ok(names.length > 50);
  assert.deepEqual(names, [...new Set(names)]);
  assert.ok(js.includes("renderGearStats($('lockerStats'), id, demo)"));
  assert.match(source('plates.css'), /champion::after\s*\{[^}]+background: transparent/);
});

test('app icons and the shared eight-rider atlas ship with the game', () => {
  const dir = path.join(root, 'assets');
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'game.webmanifest')));
  assert.equal(manifest.display, 'standalone');
  for (const size of [192, 512]) {
    const icon = manifest.icons.find(i => i.sizes === size + 'x' + size);
    const bytes = fs.readFileSync(path.join(dir, icon.src));
    assert.equal(bytes.readUInt32BE(16), size);
    assert.equal(bytes.readUInt32BE(20), size);
  }
  assert.ok(fs.statSync(path.join(dir, 'team-grid.webp')).size < 160000);
});

function controls() {
  const clock = Run.inputClock(), pad = Run.steeringPad(clock);
  const start = (id, x, t) => pad.start(id, x, t, {right: 56, width: 56}, {left: 64, width: 56});
  const tick = (t, air=false) => { clock.advance(t); return clock.read({}, air); };
  return { clock, pad, start, tick };
}
test('edge slide passes through neutral, fine steering never initiates a spin, grab survives', () => {
  const { clock, pad, start, tick } = controls();
  start(1, 28, 1);
  clock.feed('KeyX', true, 2);
  pad.move(1, 60, 15);
  pad.move(1, 70, 23);
  pad.move(1, 92, 38);
  assert.equal(tick(0).x, 0);
  assert.equal(tick(9).x, -1);
  assert.equal(tick(19).x, 0);
  assert.ok(Math.abs(tick(26).x - .24) < .01);
  assert.equal(tick(33,true).x, 0);
  assert.equal(tick(40,true).x, 1);
  pad.stop(1, 41, true);
  const step = tick(44);
  assert.equal(step.x, 0);
  assert.ok(step.grab);
});

test('newest thumb wins, short taps survive, cancellations and page hide clear steering', () => {
  const { clock, pad, start, tick } = controls();
  start(1,28,1); start(2,92,3);
  assert.equal(tick(8).x, 1);
  pad.stop(2,9); pad.stop(2,10,true);
  assert.equal(tick(16).x,-1);
  pad.stop(1,18);
  assert.equal(tick(24).x,0);
  start(1,28,25); pad.stop(1,28);
  assert.equal(tick(32).x,-1);
  assert.equal(tick(40).x,0);
  start(1,92,43); pad.stop(1,45,true);
  assert.equal(tick(48).x,0);
  start(1,28,49); clock.feed('Space',true,50);
  clock.clear(); pad.clear(); pad.move(1,92,52);
  const step = tick(60);
  assert.equal(step.x,0);
  assert.equal(step.jump,false);
});

test('practice recommendations visit every line once on all seven courses, including zero-point clears', () => {
  const initial = Ride.course;
  try {
    const records = {};
    for (let i = 0; i < 7; i++) {
      Ride.setCourse(i);
      const lines = Ride.practiceLines();
      assert.equal(lines[0].id,'flight');
      assert.ok(lines.some(line => line.id === 'super'));
      assert.equal(lines.at(-1).id,'cutback');
      let path = Run.practicePath(lines,i,records);
      for (const [j, line] of lines.entries()) {
        assert.equal(path.count,j);
        assert.equal(path.next,line);
        const state = Ride.practice(line.id,'nova');
        assert.deepEqual(state.practice,line);
        assert.equal(state.z,line.start);
        records[i + '-' + line.id] = 0;
        path = Run.practicePath(lines,i,records,line.id);
      }
      assert.equal(path.next,undefined);
      delete records[i + '-switch'];
      assert.equal(Run.practicePath(lines,i,records,'cutback').next.id,'switch');
    }
  } finally { Ride.setCourse(initial); }
});

test('only an active ride can submit a World Tour or Cup round, including round zero', () => {
  for (const s of [{ chapter: {index:0} }, {round:0}, {round:7}]) {
    assert.equal(Run.idleRound(s),true);
    assert.equal(Run.idleRound({...s, activeRide:true}),false);
  }
  assert.equal(Run.idleRound({practice:{}}),false);
});

test('a course record can never change the active rider, graphics or controls', () => {
  const { courseRecord } = Ride.roster;
  const record = { time:160.1, score:99, splits:[45,80,120] };
  const clean = courseRecord({...record, rider:'cosmo', graphics:null, keys:1, course:80});
  assert.deepEqual(clean,record);
  assert.notEqual(clean.splits,record.splits);
  assert.deepEqual(courseRecord({time: -1, score:'300',splits:4}), {time:0,score:0,splits:[]});
  assert.deepEqual(courseRecord({...record,splits:[47,21,150]}).splits, []);
});
