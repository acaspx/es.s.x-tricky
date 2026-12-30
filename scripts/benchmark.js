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
const thread = process.argv.includes('--thread');
if (thread && !process.threadCpuUsage) throw Error('--thread requires Node with process.threadCpuUsage()');
const carve = process.argv.includes('--carve');
const leader = process.argv.includes('--cosmo') ? 'cosmo' : 'nova';
const uploads = process.argv.includes('--uploads');
const geometry = process.argv.includes('--geometry');
const view = new THREE.Frustum(), projection = new THREE.Matrix4();
let triangles, calls, frames;
function countGeometry(mesh) {
  const g = mesh.geometry;
  if (!mesh.isMesh || (mesh.frustumCulled && !view.intersectsObject(mesh))) return;
  const { start, count } = g.drawRange;
  const n = Math.min(count, (g.index?.count ?? g.attributes.position.count) - start);
  if (n <= 0) return;
  triangles += n * (mesh.count ?? g.instanceCount ?? 1) / 3;
  calls++;
}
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
const traceCamera = process.argv.includes('--camera');
let projectionCamera;
// Measure angular discontinuities and project a point on the rider. The
// camera positions alone cannot verify occlusion or GPU frame pacing.
function trackView(course) {
  const mark = new THREE.Vector3(), changes = [[],[],[],[]];
  let previous, outside = 0;
  return {
    sample({x,z,h}) {
      const camera = projectionCamera, {rotation} = camera;
      const angles = [rotation.x,rotation.y,rotation.z].map(a=>a*180/Math.PI);
      angles.push(camera.fov);
      if (!angles.every(Number.isFinite)) throw Error('Nonfinite camera axis');
      if (previous) angles.forEach((a,i)=>changes[i].push(Math.abs(a-previous[i])));
      previous = angles;
      const lateral = course.sweep*Ride.bend(z)+Ride.spread(x,z)+Ride.offset(x,z);
      const height = Ride.rise(z)-.072*z+Ride.surface(x,z)+h+.8;
      mark.set(lateral,height,-z).project(camera);
      if (!(Math.max(Math.abs(mark.x),Math.abs(mark.y),Math.abs(mark.z))<=1)) outside++;
    },
    report() {
      console.log(outside, 'rider centre samples outside the frustum');
      console.table(['pitch','yaw','roll','FOV'].map((axis,i)=>{
        const {p99,max} = stats(changes[i]);
        return {axis,p99,max};
      }));
    }
  };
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
    if (traceCamera) projectionCamera = camera;
    if (geometry) {
      view.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      scene.traverseVisible(countGeometry);
      frames++;
    }
    if (uploads) scene.traverseVisible(measure);
  }
  dispose() {}
}
const ctx = new Proxy(
  { createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }) },
  { get: (o, k) => o[k] || (() => {}) }
);
const mobile = process.argv.includes('--mobile');
const canvas = () => ({ style: {}, clientWidth: mobile ? 390 : 1920, clientHeight: mobile ? 844 : 1080, getContext: () => ctx });
// The default isolated context matches historical reports. Also allow a
// shared realm like a game page, without cross-context Three.js calls.
function loadRenderer(code, bindings) {
  if (!process.argv.includes('--shared')) return vm.runInNewContext(code, bindings);
  const init = vm.compileFunction(code + '; return alpine;', Object.keys(bindings));
  return init(...Object.values(bindings));
}
const alpine = loadRenderer(
  source('mesh-layout') + '\n' + source('crew') + '\n' + source('alpine') + '\nalpine',
  {
    Ride,
    FieldPrint: require('../src/print'),
    Rhythm,
    Festival,
    window: { devicePixelRatio: mobile ? 2 : 1 },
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
  geometry ? 'Mean colour pass mesh workload at 13 m intervals. Excludes shadow pass, GPU and display timing.' :
  uploads ? 'Requested dynamic updates per scene frame, excluding initial buffer creation.' :
  traceCamera ? 'Absolute change in degrees per consecutive simulated 60 Hz frame. No GPU timing.' :
  'CPU milliseconds per two physics ticks and one scene update at ' + (mobile ? '390x844 DPR 2' : '1080p') + '. Excludes GPU, DOM, audio and display.'
);
for (const [id, c] of Ride.courses.entries()) {
  full = submitted = 0;
  Ride.setCourse(id);
  const flight = !geometry && (carve || process.argv.includes('--stress')) && require('./stress.cjs')(Ride, id, carve || process.argv.includes('--supers'), carve, leader);
  if (flight && process.argv.includes('--prizes')) {
    const Locker = require('../src/locker');
    for (const [i, seat] of flight.lineup.entries()) {
      seat.gear = Locker.remoteKit({ rider: seat.model, board: 6, coat: 6, variation: 1 });
      flight.riders[i].gear = seat.gear;
    }
  }
  const s = flight?.hero || Ride.start('race', leader);
  if (!flight && !geometry) s.night = true;
  const track = Ghost.begin(s);
  const draw = alpine(canvas(), { isContextLost: () => true }, flight?.lineup || [
    { id: s.rider },
    ...s.rivals.map((a) => ({ id: a.name }))
  ], geometry || carve || process.argv.includes('--full'));
  if (geometry) {
    triangles = calls = frames = 0;
    const keys = Ride.empty();
    for (let z = 0; !s.finish; z += 13) {
      while (!s.finish && s.z < z) {
        Ride.tick(s, keys);
        s.events.length = 0;
        if (s.time > 360) throw Error('Race timed out on ' + c.name);
      }
      draw(s);
    }
    console.log(c.name, frames, 'positions', Math.round(triangles / frames), 'triangles', (calls / frames).toFixed(2), 'draws');
    draw.dispose();
    continue;
  }
  const trace = traceCamera && trackView(c);
  const edges = [], landings = [], active = [];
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
    if (s.time > 360) throw Error('Race timed out on ' + c.name);
    const used = thread && process.threadCpuUsage();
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
    if (thread) {
      // Wall time includes work on the JS thread, pauses and scheduling.
      // Per-thread CPU helps identify which spikes warrant a JS profile.
      const delta = process.threadCpuUsage(used);
      active.push((delta.user + delta.system) / 1000);
    }
    if (trace) trace.sample(view);
    sim.push(render - start);
    updates.push(end - render);
    total.push(end - start);
    if (!s.air && !s.rail && Math.abs(s.carveLean) > .37) edges.push(end - start);
    if (s.supers && s.celebration > 0) landings.push(end - start);
    if (!uploads && end - start > 1000 / 60) {
      spikes.push({
        sample: total.length, metres: Math.round(s.z),
        ...(thread && { thread: active.at(-1).toFixed(2) }),
        phase: s.signature ? 'signature' : s.air ? 'air' : s.squat ? 'landing' : 'ground',
        simulation: (render - start).toFixed(2), scene: (end - render).toFixed(2)
      });
    }
  }
  if (flight) flight.verify();
  if (carve && (!edges.length || !landings.length)) throw Error('Missing events on ' + c.name);
  draw.dispose();
  console.log(c.name, total.length, 'samples');
  if (uploads) {
    const kib = (bytes) => (bytes / 1024 / (total.length || 1)).toFixed(1);
    console.log(kib(submitted), 'KiB per frame vs', kib(full), 'KiB at full capacity,',
      (100 * (1 - submitted / full)).toFixed(1) + '% fewer bytes requested');
    continue;
  }
  if (trace) trace.report();
  if (spikes.length) console.table(spikes);
  console.table({ simulation: stats(sim), scene: stats(updates), combined: stats(total),
    ...(thread && { thread: stats(active) }),
    ...(carve && { carving: stats(edges), superLanding: stats(landings) }) });
}
