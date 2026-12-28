// Exercise the real scene, matrices, cameras and instancing without requiring
// a WebGL context on CI. Browser smoke tests still cover shaders and pixels.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm'),
  fs = require('node:fs'),
  path = require('node:path');
const Ride = require('../src/ride.js'),
  Festival = require('../src/festival.js'),
  Rhythm = require('../src/rhythm.js');
const source = (name) => fs.readFileSync(path.join(__dirname, '../src', name + '.js'), 'utf8');
const THREE = require('../src/vendor/three.min.js');
const gradient = { addColorStop() {} };
function canvas() {
  const context = new Proxy(
    { createLinearGradient: () => gradient, createRadialGradient: () => gradient },
    {
      get: (obj, key) => obj[key] || (() => {})
    }
  );
  return { style: {}, clientWidth: 1280, clientHeight: 720, getContext: () => context };
}
const env = {
  MeshLayout: vm.runInNewContext(source('mesh-layout') + '\nMeshLayout'),
  Ride,
  Festival,
  Rhythm,
  document: { createElement: canvas },
  window: { devicePixelRatio: 1 },
  Image: class {}
};
const { riderFactory, batchRiders, mountain } = vm.runInNewContext(
  [source('crew'), source('rider'), source('world'), '({riderFactory,batchRiders,mountain})'].join('\n'),
  env
);
test('the six-rider start batches matching opaque parts without losing joints or changing colours', (t) => {
  const scene = new THREE.Scene();
  const make = riderFactory(THREE, scene);
  const s = Ride.start('race', 'nova');
  const riders = [s, ...s.rivals].map((a) => make(a.name || a.rider));
  const update = batchRiders(THREE, scene, riders);
  riders.forEach((model, i) => model.pose(i ? s.rivals[i - 1] : s, 0));
  update();
  const parts = riders.flatMap((r) => r.parts);
  assert.equal(
    scene.children.reduce((n, m) => n + m.count, 0),
    parts.length
  );
  assert.ok(scene.children.filter((m) => m.visible).length <= 10);
  t.diagnostic(
    parts.length +
      ' individual parts rendered by ' +
      scene.children.filter((m) => m.visible).length +
      ' visible instanced meshes'
  );
  const cursor = new Map(),
    matrix = new THREE.Matrix4(),
    color = new THREE.Color();
  for (const {
    node,
    batch: { mesh }
  } of parts) {
    const i = cursor.get(mesh) || 0;
    mesh.getMatrixAt(i, matrix);
    mesh.getColorAt(i, color);
    assert.ok(matrix.elements.every((v, j) => Math.abs(v - node.matrixWorld.elements[j]) < 1e-5));
    assert.ok(color.toArray().every((v, j) => Math.abs(v - node.material.color.toArray()[j]) < 1e-5));
    cursor.set(mesh, i + 1);
  }
  const rev = scene.children.map((m) => m.instanceColor?.version);
  update();
  assert.deepEqual(
    scene.children.map((m) => m.instanceColor?.version),
    rev
  );
  riders.slice(1).forEach((m) => (m.root.visible = false));
  update();
  assert.equal(
    scene.children.reduce((n, m) => n + m.count, 0),
    riders[0].parts.length
  );
});
test('both render paths build all three mountains and draw day, night, tunnels, crowds and landings', () => {
  let frames = 0;
  class Driver {
    shadowMap = {};
    capabilities = { getMaxAnisotropy: () => 1 };
    getPixelRatio() {
      return 1;
    }
    setDrawingBufferSize() {}
    dispose() {}
    render(scene, camera) {
      scene.updateMatrixWorld();
      assert.ok(camera.position.toArray().every(Number.isFinite));
      scene.traverseVisible((o) => {
        if (o.material?.map?.wrapS === THREE.RepeatWrapping) {
          assert.ok(o.geometry.index);
          assert.ok(o.geometry.attributes.position.count <= 957);
          assert.equal(o.geometry.index.count, (o.geometry.attributes.position.count / 29 - 1) * 28 * 6);
        }
        if (o.material?.isShadowMaterial) {
          const { start, count } = o.geometry.drawRange;
          assert.ok(count > 0 && start >= 0 && start + count <= o.geometry.index.count);
        }
        if (!o.isInstancedMesh) return;
        assert.ok(o.count <= o.instanceMatrix.count);
        assert.ok(o.instanceMatrix.array.every(Number.isFinite));
      });
      frames++;
    }
  }
  const alpine = vm.runInNewContext(source('alpine') + '\nalpine', {
    ...env,
    riderFactory,
    batchRiders,
    THREE: { ...THREE, WebGLRenderer: Driver }
  });
  for (const [i] of Ride.courses.entries()) {
    Ride.setCourse(i);
    const s = Ride.start('style', 'nova');
    const draw = alpine(canvas(), { isContextLost: () => true }, [{ id: 'nova' }]);
    const classic = mountain(canvas());
    for (const z of [
      0, 64, 110, 265, 301, 362, 431, 590, 728, 828, 1014, 1046, 1090, 1148, 1210, 1264, 1290, 1511, 1654
    ]) {
      s.time = z / 26;
      s.z = z;
      s.night = z > 400;
      s.x = z % 2 ? -5 : 5;
      s.ghost = z === 362 || z === 1290 ? { ...Ride.start('race', 'jett'), x: -s.x, z: z + 10 } : null;
      if (z === 301) {
        draw.setQuality(0.5);
        classic.setQuality(0.5);
      }
      s.squat = 0.65;
      s.powder = 0.7;
      if (z === 728) {
        draw.setQuality(0);
        classic.setQuality(0);
      }
      draw(s);
      classic(s);
    }
    draw.dispose();
  }
  assert.equal(frames, 57);
});

test('tiny rival details switch batches without swapping colours or simplifying the player', () => {
  const scene = new THREE.Scene(),
    make = riderFactory(THREE, scene);
  const s = Ride.start('race', 'nova');
  const crew = [make(s.rider), ...s.rivals.slice(0, 2).map((a) => make(a.name))];
  const update = batchRiders(THREE, scene, crew),
    camera = new THREE.PerspectiveCamera(57, 16 / 9, 0.13, 220);
  camera.updateMatrixWorld();
  crew.forEach((model, i) => model.pose(i ? s.rivals[i - 1] : s, 0));
  const color = new THREE.Color();
  for (const z of [-2, -90, -2]) {
    crew.forEach((model, i) => (model.root.position.z = i === 2 ? -2 : z));
    update(camera, 720);
    assert.ok(crew[0].parts.every((p) => p.active === p.batch));
    assert.equal(
      crew[1].parts.some((p) => p.active !== p.batch),
      z === -90
    );
    const cursor = new Map();
    for (const r of crew)
      for (const {
        node,
        active: { mesh }
      } of r.parts) {
        const i = cursor.get(mesh) || 0;
        mesh.getColorAt(i, color);
        assert.ok(color.toArray().every((v, j) => Math.abs(v - node.material.color.toArray()[j]) < 1e-5));
        cursor.set(mesh, i + 1);
      }
  }
});
