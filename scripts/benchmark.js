// Time CPU work for a full six-rider run. Submit the scene to a matrix-only
// driver to keep CI dependency-free. This deliberately does not estimate GPU FPS.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const Ride = require('../src/ride');
const Run = require('../src/run');
const Ghost = require('../src/ghost');
const THREE = require('../src/vendor/three.min.js');
const Festival = require('../src/festival');
const Rhythm = require('../src/rhythm');
const source = (name) => fs.readFileSync(path.join(__dirname, '../src', name + '.js'), 'utf8');
// Optional instrumentation uses the same array ranges Three will see.
// Measure dynamic, steady-state submissions separately from CPU timings.
// This is a requested payload comparison, not a driver or GPU measurement.
const uploads = process.argv.includes('--uploads');
const versions = new WeakMap();
let full = 0, submitted = 0;
function inspect(a) {
  if (!a || !a.version || versions.get(a) === a.version) return;
  const resident = versions.has(a);
  versions.set(a, a.version);
  if (!resident) return;
  full += a.array.byteLength;
  submitted += a.updateRanges.length
    ? a.updateRanges.reduce((sum, range) => sum + range.count * a.array.BYTES_PER_ELEMENT, 0)
    : a.array.byteLength;
}
function measure(mesh) {
  if (!mesh.geometry) return;
  inspect(mesh.geometry.index);
  inspect(mesh.instanceMatrix);
  inspect(mesh.instanceColor);
  for (const name in mesh.geometry.attributes) inspect(mesh.geometry.attributes[name]);
}
class MatrixDriver {
  shadowMap = {};
  capabilities = { getMaxAnisotropy: () => 4 };
  constructor({ canvas }) {
    this.canvas = canvas;
  }
  getPixelRatio() {
    return this.ratio || 1;
  }
  setDrawingBufferSize(w, h, ratio) {
    this.ratio = ratio;
    this.canvas.width = Math.floor(w * ratio);
    this.canvas.height = Math.floor(h * ratio);
  }
  render(scene, camera) {
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    if (uploads) scene.traverseVisible(measure);
  }
  dispose() {}
}
const ctx = new Proxy(
  { createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }) },
  { get: (o, k) => o[k] || (() => {}) }
);
const canvas = () => ({ style: {}, clientWidth: 1920, clientHeight: 1080, getContext: () => ctx });
const alpine = vm.runInNewContext(
  source('mesh-layout') + '\n' + source('crew') + '\n' + source('alpine') + '\nalpine',
  {
    Ride,
    FieldPrint: require('../src/print'),
    Rhythm,
    Festival,
    window: { devicePixelRatio: 1 },
    document: { createElement: canvas },
    THREE: { ...THREE, WebGLRenderer: MatrixDriver }
  }
);
function stats(marks) {
  marks.sort((a, b) => a - b);
  const p = (q) => marks[Math.ceil(marks.length * q) - 1].toFixed(3);
  return { p50: p(0.5), p95: p(0.95), p99: p(0.99), max: p(1), overBudget: marks.filter((v) => v > 1000 / 60).length };
}
console.log(
  uploads ? 'Requested dynamic updates per scene frame, excluding initial buffer creation.' :
  'CPU milliseconds per two physics ticks and one scene update at 1080p. Excludes GPU, DOM, audio and display.'
);
for (const [id, c] of Ride.courses.entries()) {
  full = submitted = 0;
  Ride.setCourse(id);
  const flight = process.argv.includes('--stress') && require('./stress.cjs')(Ride, id, process.argv.includes('--supers'));
  if (flight && process.argv.includes('--prizes')) {
    const Locker = require('../src/locker');
    for (const [i, seat] of flight.lineup.entries()) {
      seat.gear = Locker.remoteKit({ rider: seat.model, board: 6, coat: 6, variation: 1 });
      flight.riders[i].gear = seat.gear;
    }
  }
  const s = flight?.hero || Ride.start('race', 'nova');
  if (!flight) s.night = true;
  const track = Ghost.begin(s);
  const draw = alpine(canvas(), { isContextLost: () => true }, flight?.lineup || [
    { id: s.rider },
    ...s.rivals.map((a) => ({ id: a.name }))
  ]);
  const updates = [],
    sim = [],
    total = [],
    spikes = [];
  const pose = {},
    prior = {},
    k = Ride.empty();
  if (!flight || process.argv.includes('--grid')) {
    const racer = Ride.start('race', s.rider);
    const grid = Run.grid(racer);
    racer.startLanes = grid.startLanes;
    for (const count of [8.7, 7, 6.5, 5.2, 4.7, 3, 2, 1])
      draw(Run.stage(grid, count, .8, .1, c));
    draw(racer);
  }
  draw(s);
  while (!s.finish && (!flight || total.length < 324)) {
    if (s.time > 180) throw Error('Race timed out on ' + c.name);
    const start = performance.now();
    for (let i = 0; i < 2 && !s.finish; i++) {
      k.x = s.air ? 1 : Math.abs(s.x) > 3 ? -Math.sign(s.x) : 0;
      k.grab = k.boost = true;
      if (i) Run.capture(s, prior);
      if (flight) flight.tick();
      else Ride.tick(s, k);
      if (!flight) Ghost.record(track, s);
    }
    s.events.length = 0;
    const view = Run.present(prior, s, 0.5, pose);
    const render = performance.now();
    draw(view);
    const end = performance.now();
    sim.push(render - start);
    updates.push(end - render);
    total.push(end - start);
    if (!uploads && end - start > 1000 / 60) {
      spikes.push({
        sample: total.length, metres: Math.round(s.z),
        phase: s.signature ? 'signature' : s.air ? 'air' : s.squat ? 'landing' : 'ground',
        simulation: (render - start).toFixed(2), scene: (end - render).toFixed(2)
      });
    }
  }
  if (flight) flight.verify();
  draw.dispose();
  console.log(c.name, total.length, 'samples');
  if (uploads) {
    const kib = (bytes) => (bytes / 1024 / (total.length || 1)).toFixed(1);
    console.log(kib(submitted), 'KiB per frame vs', kib(full), 'KiB at full capacity,',
      (100 * (1 - submitted / full)).toFixed(1) + '% fewer bytes requested');
    continue;
  }
  if (spikes.length) console.table(spikes);
  console.table({ simulation: stats(sim), scene: stats(updates), combined: stats(total) });
}
