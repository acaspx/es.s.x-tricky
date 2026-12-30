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
  FieldPrint: require('../src/print'),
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
  const clasp = parts.find(p => p.node.geometry.type === 'BoxGeometry').node.geometry;
  assert.equal(clasp.index.count, 324);
  assert.equal(new Set(clasp.index.array).size, 56);
  for (const name of ['position','normal']) {
    const attr = clasp.attributes[name];
    const original = new THREE.BoxGeometry(1,1,1,3,3,3).index;
    for (let i = 0; i < original.count; i++) {
      const a = new THREE.Vector3().fromBufferAttribute(attr, original.getX(i));
      const b = new THREE.Vector3().fromBufferAttribute(attr, clasp.index.getX(i));
      assert.ok(a.equals(b));
    }
  }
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
    if (node.geometry.type === 'BoxGeometry') {
      const finish = mesh.geometry.attributes.metal;
      assert.ok(finish.isInstancedBufferAttribute && finish.normalized);
      assert.equal(finish.array[i],node.material.shininess > 10 ? 255 : 0);
    }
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
test('both render paths build all seven courses and draw day, night, tunnels, crowds and landings', () => {
  let frames = 0;
  const snow = new Map();
  const view = new THREE.Frustum(), matrix = new THREE.Matrix4();
  const box = new THREE.Box3(), pt = new THREE.Vector3();
  let omitted = 0;
  class Driver {
    shadowMap = {};
    capabilities = { getMaxAnisotropy: () => 1 };
    getPixelRatio() {
      return 1;
    }
    setDrawingBufferSize() {}
    dispose() {}
    compile(scene) {
      this.compiles = (this.compiles || 0) + 1;
      this.maps = new Set();
      const snow = scene.getObjectByName('Weather');
      const shader = { uniforms:{}, vertexShader:THREE.ShaderLib.basic.vertexShader,
        fragmentShader:THREE.ShaderLib.basic.fragmentShader };
      snow.material.onBeforeCompile(shader);
      assert.equal(snow.geometry.attributes.flakeOrigin,undefined);
      assert.match(shader.vertexShader,/weatherPath\[j\+1\]/);
      this.weather = shader.uniforms;
      const strips = [];
      scene.traverse(o => {
        if (o.geometry?.attributes.frost) strips.push(o);
      });
      assert.ok(strips.length > 2);
      strips.sort((a,b) => b.geometry.attributes.position.getZ(0)-a.geometry.attributes.position.getZ(0));
      const ground = { ...THREE.ShaderLib.basic };
      strips[0].material.onBeforeCompile(ground);
      assert.match(ground.vertexShader,/attribute vec4 frost/);
      assert.match(ground.fragmentShader,/normalize\(vSnowNormal\)/);
      let previous;
      for (const strip of strips) {
        const {frost,color,position} = strip.geometry.attributes;
        assert.equal(frost.itemSize,4);
        assert.equal(frost.count,position.count);
        assert.ok(frost.normalized);
        assert.ok(color.array.every(Number.isFinite));
        // The lighting and grip fields on shared edges must agree exactly.
        for (const field of [frost,color]) {
          const length = 29*field.itemSize;
          if (previous) assert.deepEqual(field.array.subarray(0,length),
            previous[field===frost?'frost':'color'].array.subarray(-length));
        }
        previous = strip.geometry.attributes;
      }
      for (const name of ['Snow spray', 'Snow plume', 'Edge light'])
        assert.ok(scene.getObjectByName(name).instanceColor);
    }
    initTexture(map) {
      assert.ok(!this.maps.has(map));
      this.maps.add(map);
    }
    render(scene, camera) {
      scene.updateMatrixWorld();
      assert.equal(this.compiles, 1);
      const field = scene.getObjectByName('Weather');
      if (field.visible) {
        const path = this.weather.weatherPath.value;
        assert.equal(path.byteLength,288);
        const z = this.weather.weatherClock.value.w;
        const start = Math.floor(z)-3;
        for (let j=0;j<36;j++) {
          const at=start+j;
          assert.equal(path[j*2],Math.fround(Ride.courses[Ride.course].sweep*Ride.bend(at)));
          assert.equal(path[j*2+1],Math.fround(Ride.rise(at)-.072*at));
        }
        assert.ok(field.geometry.instanceCount <= field.geometry.attributes.flakeSize.count);
      }
      view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const sun = scene.children.find(o => o.isDirectionalLight);
      assert.equal(sun.shadow.mapSize.x, 256);
      assert.equal(sun.shadow.mapSize.y, 256);
      assert.equal(sun.shadow.camera.right - sun.shadow.camera.left, 8);
      assert.ok(Math.abs(sun.shadow.camera.top * 32 - Math.round(sun.shadow.camera.top * 32)) < 1e-7);
      for (const strip of scene.children) {
        if (!strip.isGroup || !strip.visible) continue;
        for (const obj of strip.children) {
          if (obj.material?.map?.wrapS !== THREE.RepeatWrapping) continue;
          const g = obj.geometry, { start, count } = g.drawRange;
          if (obj.visible) assert.ok(start >= 0 && count > 0 && start + count <= g.index.count);
          for (let i = 0; i < g.index.count; i += 3) {
            if (obj.visible && i >= start && i < start + count) continue;
            box.makeEmpty();
            for (let j = i; j < i+3; j++)
              box.expandByPoint(pt.fromBufferAttribute(g.attributes.position, g.index.array[j]));
            if (view.intersectsBox(box)) assert.fail('trimmed a possible visible snow triangle');
            omitted++;
          }
        }
      }
      if (!this.checked) {
        scene.traverse((o) => {
          if (o.material?.map) assert.ok(this.maps.has(o.material.map));
        });
        this.checked = true;
      }
      assert.ok(camera.position.toArray().every(Number.isFinite));
      scene.traverseVisible((o) => {
        if (o.name === 'Mountain scenery' || o.name === 'Course markings') {
          const {color,position} = o.geometry.attributes;
          assert.equal(color.count, position.count);
          const { start, count } = o.geometry.drawRange;
          assert.ok(start >= 0 && count > 0 && start + count <= o.geometry.index.count);
          assert.equal(o.geometry.index.version, 0);
          assert.equal(color.array.BYTES_PER_ELEMENT, 2);
          assert.equal(color.normalized, true);
          assert.ok(color.getX(0) >= 0 && color.getX(0) <= 1);
        }
        if (o.material?.map?.wrapS === THREE.RepeatWrapping) {
          for (const item of [o.geometry, o.material, o.material.map]) {
            if (snow.has(item)) continue;
            snow.set(item, 0);
            item.addEventListener('dispose', () => snow.set(item, snow.get(item) + 1));
          }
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
      0, 64, 110, 265, 301, 362, 431, 480, 512, 590, 702, 728, 784, 816, 828, 1014, 1046, 1090, 1148, 1210, 1264, 1290, 1511,
      1654, 1752, 1944, 2010, 2050, 2116, 2162, 2248, 2316, 2390, 2478, 2594, 2640, 2673, 2802, 2858, 2924, 3030, 3118, 3192, 3224, 3264, 3312,
      3340, 3540, 3832, 3888, 4090, 4412, 4442, 4610, 4710, 4800, 4900, 5079, 5120, 5121, 5192, 5350, 5500, 5560, 5688, Ride.length - 16,
      5101, 1760, 81, 81.99, 82.1, 83, 94, 128.7, 128.1, 127.9
    ]) {
      s.time = z / 26;
      s.z = z;
      s.night = z > 400;
      s.boost = z >= 301 && z < 5350;
      s.boostFlow = Number(s.boost);
      s.v = s.boost ? 39 : 22;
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
    // Exercise both projections above the rooftops and at cable height
    // with real physics poses, including dynamic bounds and shadow passes.
    for (const id of ['drop','wire']) {
      const run = Ride.practice(id,'nova');
      const ready = () => id === 'drop' ? run.h >= 32 : !!run.rail;
      while (!ready() && run.time < 6) Ride.tick(run, Ride.empty());
      assert.ok(ready());
      draw(run);
      classic(run);
    }
    draw.dispose();
    assert.ok(snow.size > 2);
    for (const count of snow.values()) assert.equal(count, 1);
    snow.clear();
  }
  assert.equal(frames, 78 * Ride.courses.length);
  assert.ok(omitted > 1000);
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

test('printed boards keep both faces, team colours and distinct kit maps in a mixed room', () => {
  const Locker = require('../src/locker');
  const scene = new THREE.Scene();
  const make = riderFactory(THREE, scene);
  const roster = ['mika', 'rook', 'vesper', 'jett', 'SOL', 'KAI'];
  const group = roster.map((id, board) => make(id, board < 4 ? Locker.kit(id, { board }, 5) : undefined));
  const update = batchRiders(THREE, scene, group);
  group.forEach((m, i) =>
    m.pose({ ...Ride.start('style', roster[i]), air: 0.4, spin: 1.8, special: 0.64 }, 0.4)
  );
  update();
  const boards = group.map((r) => r.parts.find((p) => p.node.material.map?.image.height === 416));
  const { uv, normal } = boards[0].batch.geometry.attributes;
  for (let i = 0; i < uv.count; i += 8) {
    assert.ok(uv.getY(i) < 0.54 && uv.getY(i) > 0.07);
    assert.ok(uv.getY(i + 2) > 0.54);
    assert.ok(uv.getY(i + 4) < 0.07);
    assert.ok(normal.getY(i) < 0 && normal.getY(i + 2) > 0);
  }
  assert.equal(new Set(boards.map((p) => p.batch)).size, 5);
  assert.equal(boards[4].batch, boards[5].batch);
  for (const { node, batch } of boards) assert.equal(batch.mesh.material.map, node.material.map);
  for (const r of group.slice(0, 4)) {
    const patches = r.parts.filter((p) => p.node.geometry.type === 'PlaneGeometry');
    assert.equal(patches.length,0);
    const shells = r.parts.filter(p => p.node.name==='Race shell');
    assert.equal(shells.length,1);
    assert.equal(shells[0].batch.mesh.material.map,shells[0].node.material.map);
    const resources = new Set(r.parts.map((p) => p.node.material.map).filter(Boolean));
    assert.equal(resources.size, 2);
    for (const map of resources) map.addEventListener('dispose', () => resources.delete(map));
    r.releasePrints();
    assert.equal(resources.size, 0);
  }
});

test('six riders share contact and name buffers, tracks stop at takeoff and reset on retry', () => {
  let scene;
  class Driver {
    shadowMap = {};
    capabilities = { getMaxAnisotropy: () => 4 };
    setDrawingBufferSize() {}
    getPixelRatio() {
      return 1;
    }
    render(s) {
      scene = s;
    }
    dispose() {}
  }
  const alpine = vm.runInNewContext(source('alpine') + '\nalpine', {
    ...env,
    riderFactory,
    batchRiders,
    THREE: { ...THREE, WebGLRenderer: Driver }
  });
  Ride.setCourse(0);
  const s = Ride.start('race', 'jett');
  const draw = alpine(canvas(), { isContextLost: () => true }, [
    { id: s.rider },
    ...s.rivals.map((a) => ({ id: a.name }))
  ]);
  const at = (z, time) => {
    s.z = z;
    s.time = time;
    s.rivals.forEach((r, i) => {
      r.z = z + i * 2 + 4;
      r.h = i === 1 ? 3 : 0;
    });
    draw(s);
    for (const name of ['Mountain scenery', 'Course markings', 'Contact shadows', 'Rider names']) {
      const obj = scene.getObjectByName(name);
      const { start, count } = obj.geometry.drawRange;
      assert.ok(obj.visible && count > 0 && start >= 0 && start + count <= obj.geometry.index.count, name);
    }
  };
  at(13, 1);
  const contacts = scene.getObjectByName('Contact shadows'),
    names = scene.getObjectByName('Rider names');
  assert.equal(contacts.geometry.drawRange.count, 36);
  assert.equal(names.geometry.drawRange.count, 30);
  assert.equal(contacts.geometry.attributes.color.getW(0), 1);
  assert.ok(Math.abs(contacts.geometry.attributes.color.getW(8) - 0.42) < 1e-5);
  const tracks = scene.getObjectByName('Board tracks');
  assert.equal(tracks.visible, false);
  at(14, 1.05);
  assert.ok(tracks.visible);
  assert.ok(tracks.geometry.attributes.position.array.every(Number.isFinite));
  assert.equal(scene.getObjectByName('Rider names'), names);
  const cloth = scene.getObjectByName('Course markers').geometry.attributes.position;
  const version = cloth.version;
  at(15, 1.1);
  const run = tracks.geometry;
  const active = run.attributes.position.updateRanges[0].count / 3;
  assert.ok(run.index.array.subarray(0, run.drawRange.count).every(i => i < active));
  assert.ok(active < run.drawRange.count * 2 / 3);
  assert.ok(cloth.version > version);
  s.reduced = true;
  at(15, 1.2);
  const still = cloth.version;
  at(15, 2);
  assert.equal(still, cloth.version);
  assert.equal(tracks.visible, false);
  s.reduced = false;
  const rivals = s.rivals.splice(0);
  s.air = 0.45;
  s.h = 4;
  draw(s);
  s.z += 2;
  s.time += 0.1;
  draw(s);
  assert.equal(names.visible, false);
  assert.equal(tracks.visible, false);
  assert.equal(contacts.geometry.drawRange.count, 6);
  s.h = s.air = 0;
  draw(s);
  s.z += 1;
  s.time += 0.04;
  draw(s);
  assert.equal(tracks.geometry.drawRange.count, 30); // two lips, their inside faces and the floor
  s.time = s.z = 0;
  draw(s);
  assert.equal(tracks.visible, false);
  const smoke = scene.getObjectByName('Snow plume'),
    ribbon = scene.getObjectByName('Signature trails');
  Object.assign(s, {
    time: 1,
    z: 25,
    landingTime: 0.94,
    landingX: 0.2,
    landingZ: 23,
    edgeLoad: 1,
    braking: 1,
    powder: 1
  });
  draw(s);
  assert.ok(smoke.visible && smoke.count > 0 && smoke.count <= smoke.instanceMatrix.count);
  assert.ok(smoke.instanceMatrix.array.every(Number.isFinite));
  Object.assign(s,{ boost:true, boostFlow:1, v:40, charge:78 });
  draw(s);
  assert.ok(ribbon.visible);
  assert.equal(ribbon.geometry.drawRange.count,96);
  const rgba=ribbon.geometry.attributes.color;
  for (let i=0; i<64; i++) {
    assert.ok(rgba.getW(i)>=0 && rgba.getW(i)<=.56);
    const z=ribbon.geometry.attributes.position.getZ(i);
    assert.ok(Math.abs(z+s.z)<4);
  }
  assert.ok(rgba.getW(1)>.3 && rgba.getW(15)===0);
  Object.assign(s, { signature: true, h: 3, air: 0.4, special: 0.35 });
  for (let i = 0; i < 30; i++) {
    s.time += 1 / 60;
    s.z += 0.5;
    s.special += 1 / 60;
    draw(s);
  }
  const aura = scene.getObjectByName('Edge light');
  assert.equal(aura.count,6);
  assert.ok(aura.instanceMatrix.array.every(Number.isFinite));
  s.superMove = true;
  draw(s);
  assert.equal(aura.count,9);
  s.superMove = false;
  assert.ok(ribbon.visible);
  const pos = ribbon.geometry.attributes.position;
  assert.ok(ribbon.geometry.drawRange.count > 0 && ribbon.geometry.drawRange.count <= ribbon.geometry.index.count);
  assert.ok(ribbon.geometry.index.array.subarray(0, ribbon.geometry.drawRange.count).every(i => i < pos.count));
  assert.ok(pos.array.every(Number.isFinite));
  // Let the player's samples expire, leaving just the five rivals in the buffer.
  s.rivals.push(...rivals);
  s.rivals.forEach((a, i) => Object.assign(a, { z: s.z + i + 3, air: 0.4, special: 0.43, spin: 0.42 }));
  Object.assign(s, { signature: false, special: 0, air: 0, celebration: 0, carveLean: 0 });
  for (let i = 0; i < 24; i++) {
    s.time += 1 / 60;
    for (const a of s.rivals) a.z += 0.4;
    draw(s);
  }
  assert.ok(ribbon.visible && ribbon.geometry.drawRange.count > 0);
  assert.ok(ribbon.geometry.drawRange.count <= ribbon.geometry.index.count);
  assert.ok(ribbon.geometry.index.array.subarray(0, ribbon.geometry.drawRange.count).every(i => i < pos.count));
  assert.ok(pos.array.every(Number.isFinite));
  s.reduced = true;
  draw(s);
  assert.ok(!ribbon.visible && !smoke.visible && !aura.visible);
  draw.dispose();
});

test('all prize boards and jackets render through the 3D race rig for every rider', () => {
  const Locker = require('../src/locker');
  const scene = new THREE.Scene();
  const make = riderFactory(THREE, scene);
  for (const rider of Ride.roster.ids)
    for (const board of [4, 5, 6])
      for (const coat of [4, 5, 6]) {
        const kit = Locker.remoteKit({ rider, board, coat });
        const rig = make(rider, kit);
        for (const special of [0, 0.25, 0.5, 0.75, 1]) {
          rig.pose({ ...Ride.start('style', rider), gear: kit, air: 0.8, bigAir: true, special }, 0.5);
          rig.root.updateMatrixWorld(true);
          rig.root.traverse((node) => assert.ok(node.matrixWorld.elements.every(Number.isFinite)));
        }
        rig.releasePrints();
        scene.remove(rig.root);
      }
});

test('dynamic upload ranges track live instances including regrowth after a hidden frame', () => {
  const attr = new THREE.InstancedBufferAttribute(new Float32Array(16 * 8), 16);
  batchRiders.upload(attr, 3);
  const record = attr.updateRanges[0];
  assert.equal(attr.updateRanges.length, 1);
  assert.deepEqual({ ...record }, { start: 0, count: 48 });
  const version = attr.version;
  batchRiders.upload(attr, 0);
  assert.equal(attr.version, version);
  batchRiders.upload(attr, 7);
  assert.equal(attr.updateRanges.length, 1);
  assert.equal(attr.updateRanges[0], record);
  assert.equal(record.count, 112);
  batchRiders.upload(attr, 8);
  assert.equal(attr.updateRanges.length, 0, 'full capacity uses standard whole-buffer upload');
  assert.equal(attr.version, version + 2);
});

test('visible shadow tiles retain the exact snow triangles and resume after big air', () => {
  const pack = require('../scripts/stress.cjs');
  let received = 0, skipped = 0, clipped = 0, rejected = 0;
  const view = new THREE.Frustum(), matrix = new THREE.Matrix4(), pt = new THREE.Vector3();
  class Driver {
    shadowMap = {};
    info = {render: {frame: 0}};
    lastShadow = -1;
    capabilities = { getMaxAnisotropy: () => 4 };
    getPixelRatio() { return 1; }
    setDrawingBufferSize() {}
    dispose() {}
    render(scene, camera) {
      // Simulate the r160 upload cache. The shadow list is traversed
      // after the frame increment, and must never mask a fresh pose.
      assert.notEqual(this.info.render.frame, this.lastShadow);
      this.info.render.frame++;
      if (this.shadowMap.autoUpdate) this.lastShadow = this.info.render.frame;
      const sun = scene.children.find(n => n.isDirectionalLight);
      if (this.info.render.frame===1) {
        const rock = scene.getObjectByName('Mountain scenery');
        const {position,stone} = rock.geometry.attributes;
        assert.equal(stone.count,position.count);
        assert.ok(stone.array.includes(0) && stone.array.includes(1));
        const shader = {...THREE.ShaderLib.lambert};
        rock.material.onBeforeCompile(shader);
        assert.match(shader.vertexShader,/vStone=stone/);
        assert.match(shader.fragmentShader,/vCliff-.22/);
      }
      assert.equal(sun.shadow.mapSize.x, 1536);
      assert.equal(sun.shadow.camera.right - sun.shadow.camera.left, 16);
      const light = sun.shadow.getFrustum();
      view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      // Independent zero-loss check. Project the actual casting vertices
      // with Three's light matrix. Include the PCF kernel and normal bias.
      const bounds = [], instance = new THREE.Matrix4();
      scene.traverseVisible(o => {
        if (!o.isMesh || !o.castShadow) return;
        const original = o.count;
        o.onBeforeShadow();
        const end = o.count;
        o.onAfterShadow();
        assert.equal(o.count, original);
        rejected += original - end;
        for (let k = 0; k < original; k++) {
          const box = new THREE.Box3();
          const pos = o.geometry.attributes.cloth ? projectSuit(o).position : o.geometry.attributes.position;
          o.getMatrixAt(k, instance);
          instance.premultiply(sun.shadow.matrix);
          for (let j = 0; j < pos.count; j++)
            box.expandByPoint(pt.fromBufferAttribute(pos, j).applyMatrix4(instance));
          if (box.intersectsBox(new THREE.Box3(new THREE.Vector3(), new THREE.Vector3(1,1,1)))) {
            assert.ok(k < end, 'shadow prefix retains every caster');
            bounds.push(box.expandByScalar(0.1 / 16));
          }
        }
      });
      let total = 0;
      scene.traverseVisible(o => {
        if (o.material?.map?.wrapS !== THREE.RepeatWrapping) return;
        const snow = o.geometry, pos = snow.attributes.position;
        const shade = o.parent.children.find(n => n.material?.isShadowMaterial);
        assert.equal(shade.geometry.attributes.position, pos);
        const count = shade.visible ? shade.geometry.drawRange.count : 0;
        total += count;
        const live = new Set();
        const index = shade.geometry.index.array;
        for (let i = 0; i < count; i += 6) {
          const v = index[i];
          if (index[i + 1] === v) continue;
          const original = (Math.floor(v / 29) * 28 + v % 29) * 6;
          for (let j = 0; j < 6; j++) assert.equal(index[i + j], snow.index.array[original + j]);
          live.add(v);
        }
        // Check whole quads, including those with no vertex inside a shadow.
        const face = new THREE.Box3();
        for (let i = 0; i < snow.index.count; i += 6) {
          const v = snow.index.array[i];
          if (snow.index.array[i + 1] === v || live.has(v)) continue;
          face.makeEmpty();
          for (const j of [v, v + 1, v + 29, v + 30]) face.expandByPoint(pt.fromBufferAttribute(pos, j));
          if (!view.intersectsBox(face) || !light.intersectsBox(face)) continue;
          clipped++;
          face.makeEmpty();
          for (const j of [v, v + 1, v + 29, v + 30])
            face.expandByPoint(pt.fromBufferAttribute(pos, j).applyMatrix4(sun.shadow.matrix));
          assert.ok(!bounds.some(b => b.max.x >= face.min.x && b.min.x <= face.max.x &&
            b.max.y >= face.min.y && b.min.y <= face.max.y), 'no missing receiving quad');
        }
      });
      assert.equal(this.shadowMap.autoUpdate, total > 0);
      if (total) received++;
      else skipped++;
    }
  }
  const alpine = vm.runInNewContext(source('alpine') + '\nalpine', {
    ...env, riderFactory, batchRiders, THREE: { ...THREE, WebGLRenderer: Driver }
  });
  const initial = Ride.course;
  try {
    const replay = pack(Ride, 3);
    const draw = alpine(canvas(), { isContextLost: () => true }, replay.lineup, true);
    for (let i = 0; i < 648; i++) {
      replay.tick();
      if (i % 36 === 0 || i === 647) draw(replay.hero);
    }
    // The actual gondola-side ridge can still be within the light box at
    // 31 m. Force an empty light volume as a separate boundary case.
    assert.ok(received && clipped && rejected);
    const empty = skipped;
    draw({ ...replay.hero, h: 180, cameraH: 180, air: 2 });
    assert.equal(skipped, empty + 1);
    const before = received;
    draw(replay.hero);
    assert.equal(received, before + 1);
    draw.dispose();
  } finally {
    Ride.setCourse(initial);
  }
});

test('all eight riders, sixteen signatures and eight supers fit both tall and wide rider cards', () => {
  const Locker = require('../src/locker');
  const extent = new THREE.Box3(), point = new THREE.Vector3(), matrix = new THREE.Matrix4();
  let frames = 0, viewportWidth;
  const layers = new Set();
  class Driver {
    shadowMap = {};
    capabilities = { getMaxAnisotropy: () => 4 };
    constructor({canvas}) { this.canvas = canvas; }
    getPixelRatio() { return 1; }
    setDrawingBufferSize(w, h, r) {
      this.canvas.width = Math.floor(w * r);
      this.canvas.height = Math.floor(h * r);
    }
    dispose() {}
    forceContextLoss() {}
    render(scene, camera) {
      camera.updateMatrixWorld();
      const vp = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      for (const mesh of scene.children) {
        if (!mesh.visible) continue;
        if (mesh.name && (mesh.count ?? mesh.geometry?.drawRange.count) > 0) layers.add(mesh.name);
        if (mesh.name === 'Snow spray' && mesh.count)
          assert.ok(Number.isFinite(mesh.instanceMatrix.array[0]), 'spray has a valid transform');
        if (mesh.name !== 'Rider parts') continue;
        const vertices = mesh.geometry.attributes.position;
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, matrix);
          matrix.premultiply(vp);
          for (let v = 0; v < vertices.count; v++)
            extent.expandByPoint(point.fromBufferAttribute(vertices, v).applyMatrix4(matrix));
        }
      }
      frames++;
    }
  }
  const film = vm.runInNewContext(source('alpine') + '\n' + source('showcase') + '\nShowcase.film', {
    ...env, console, Run: require('../src/run'), THREE: { ...THREE, WebGLRenderer: Driver },
    riderFactory, batchRiders, Roster: Ride.roster, drawRider() {},
    window: { THREE: { ...THREE, WebGLRenderer: Driver }, devicePixelRatio: 1 },
    performance: { now: () => 0 },
    ResizeObserver: class { observe() {} disconnect() {} },
    document: { createElement: () => ({
      ...canvas(), clientWidth: viewportWidth, clientHeight: 440, setAttribute() {}, remove() {},
      getContext: (type) => type === 'webgl2' ? { isContextLost: () => false } : canvas().getContext()
    }) }
  });
  // Substitute only the display driver. Project all actual vertices at the
  // authored times, including the windup and landing rather than a poster.
  for (const width of [340, 800]) {
    viewportWidth = width;
    const target = { ...canvas(), clientWidth: width, clientHeight: 440, after() {} };
    const reel = film(target, { graphics: 'full' });
    for (const id of Ride.roster.ids) for (const variation of [0, 1, 2]) {
      extent.makeEmpty();
      const start = frames;
      reel.select(id, Locker.kit(id, { variation: variation % 2 }), 0, false, variation === 2);
      for (let ms = 0; ms < 6600; ms += 30) reel.draw(ms);
      assert.ok(frames > start + 100, id);
      assert.ok(Math.max(...extent.max.toArray().slice(0, 2), -extent.min.x, -extent.min.y) < 1,
        id + ' variation ' + variation + ' at ' + width + ' ' + JSON.stringify(extent));
      const completed = frames;
      reel.draw(6700, false, true);
      assert.equal(frames, completed, 'paused card submits no new frames');
      reel.restart();
      reel.draw(6800, true);
      reel.draw(6900, true);
      assert.equal(frames, completed + 1, 'reduced motion submits a single poster');
    }
    for (const layer of ['Rider parts', 'Mountain scenery', 'Signature trails', 'Snow plume', 'Snow spray', 'Contact shadows'])
      assert.ok(layers.has(layer), layer);
    layers.clear();
    reel.dispose();
  }
});

test('all prize outfits batch in the locker and release on each change', (t) => {
  const Locker = require('../src/locker');
  const scene = new THREE.Scene(), make = riderFactory(THREE, scene);
  let min = Infinity, max = 0, draws = 0;
  for (const id of Ride.roster.ids) {
    const gear = Locker.remoteKit({ rider: id, coat: 6, board: 6 });
    const model = make(id, gear);
    const submit = batchRiders(THREE, scene, [model]);
    model.pose({ rider: id, gear, spin: 2.4, time: 2 }, 2);
    submit();
    const objects = scene.children.filter(m => m.visible);
    assert.equal(objects.reduce((n, m) => n + m.count, 0), model.parts.length);
    min = Math.min(min, model.parts.length);
    max = Math.max(max, model.parts.length);
    draws = Math.max(draws, objects.length);
    assert.ok(objects.length <= 8);
    submit.dispose();
    model.releasePrints();
    assert.equal(scene.children.length, 0);
  }
  t.diagnostic(min + '–' + max + ' locker parts in up to ' + draws + ' batches');
});

// Each edge must be used exactly twice, in opposite directions. UV seams
// deliberately duplicate deck vertices, so join those by position first.
function checkClosed(g, weld = false) {
  const p = g.attributes.position, keys = new Map(), edges = new Map();
  const id = Array.from({ length:p.count }, (_,i) => {
    if (!weld) return i;
    const key = [p.getX(i),p.getY(i),p.getZ(i)].join(',');
    if (!keys.has(key)) keys.set(key,keys.size);
    return keys.get(key);
  });
  const indices = g.index.array;
  for (let i=0; i<indices.length; i+=3) {
    for (let j=0; j<3; j++) {
      const a = id[indices[i+j]], b = id[indices[i+(j+1)%3]];
      assert.notEqual(a,b);
      const edge = a*p.count+b;
      assert.ok(!edges.has(edge));
      edges.set(edge, b*p.count+a);
    }
  }
  for (const opposite of edges.values()) assert.ok(edges.has(opposite));
}

function checkFaces(g) {
  const { position:p, normal:n } = g.attributes, indices = g.index.array;
  const a = new THREE.Vector3(), b = a.clone(), c = a.clone();
  for (let i=0; i<n.count; i++)
    assert.ok(Math.abs(a.fromBufferAttribute(n,i).lengthSq() - 1) < .00015);
  for (let i=0; i<indices.length; i+=3) {
    const x = indices[i], y = indices[i+1], z = indices[i+2];
    a.fromBufferAttribute(p,x);
    b.fromBufferAttribute(p,y).sub(a).cross(c.fromBufferAttribute(p,z).sub(a));
    a.fromBufferAttribute(n,x).add(c.fromBufferAttribute(n,y)).add(c.fromBufferAttribute(n,z));
    if (!(b.lengthSq() > 1e-12 && a.dot(b) > 0)) assert.fail('Folded or collapsed triangle ' + i/3);
  }
}

test('tailored limbs stay closed through both signatures, deep flexion and edge changes', t => {
  const scene = new THREE.Scene(), make = riderFactory(THREE,scene);
  let poses = 0;
  for (const rider of Ride.roster.ids) {
    const m = make(rider), suit = m.root.getObjectByName('Riding suit');
    const g = suit.geometry, { position, normal, color } = g.attributes;
    const boots = m.root.getObjectsByProperty('name','Boot');
    assert.equal(boots.length,2);
    checkClosed(g);
    const pose = state => {
      m.pose({ rider, ...state },poses/60);
      const hardware = m.root.getObjectByName('Bindings');
      assert.equal(hardware.children.length,2);
      assert.ok(hardware.position.equals(m.deck.position));
      assert.ok(hardware.quaternion.equals(m.deck.quaternion));
      assert.equal(g.attributes.position,position);
      assert.equal(g.attributes.normal,normal);
      assert.equal(color.version,0);
      checkFaces(g);
      if (!state.air)
        for (const foot of boots) assert.ok(Math.abs(foot.position.y - .09 - .048) < 1e-6);
      poses++;
    };
    for (let j=0;j<=30;j++) {
      const f = j/30;
      pose({air:.1+1.8*f,airLength:2,stunt:f});
      pose({air:.1+1.8*f,airLength:2,stunt:-f});
      pose({showBoard:true,deckSpan:1,salute:.74*f});
      pose({v:32,rail:true,grindPose:1,grindEdge:1,grindCross:f});
      for (const variation of [0,1])
        pose({ variation, air:.1+2*f, airLength:2.2, special:f, bigAir:true });
      pose({ air:.1+2*f, airLength:2.3, special:f, bigAir:true, superMove:true });
      for (const tuck of [0,1]) {
        pose({ lean:2*f-1, edgeLoad:1, tuck, squat:.8*tuck });
        pose({ v:39, lean:2*f-1, carveLean:2*f-1, edgeChange:.5-f, edgeLoad:1, tuck, squat:.8*tuck });
      }
    }
    let released = 0;
    for (const resource of [g,suit.material]) resource.addEventListener('dispose', () => released++);
    m.releasePrints();
    m.root.removeFromParent();
    assert.equal(released,2);
  }
  make.dispose();
  t.diagnostic(poses + ' poses with closed surfaces and outward winding');
});

test('all 72 kits have distinct binding-free, sealed deck profiles and release them once', () => {
  const Locker = require('../src/locker');
  const scene = new THREE.Scene(), make = riderFactory(THREE,scene);
  const shapes = new Map(), silhouettes = new Set();
  let released = 0;
  for (const rider of Ride.roster.ids) for (let board=0; board<9; board++) {
    const kit = Locker.remoteKit({ rider, board, coat:board });
    const m = make(rider,kit);
    assert.equal(m.deck.children.length,1);
    const g = m.deck.children[0].geometry;
    const key = rider + '/' + board;
    if (!shapes.has(key)) {
      shapes.set(key,g);
      silhouettes.add(g.attributes.position.array.join(','));
      checkClosed(g,true);
      checkFaces(g);
      g.addEventListener('dispose', () => released++);
    }
    assert.equal(g,shapes.get(key));
    m.releasePrints();
    m.root.removeFromParent();
  }
  assert.equal(released,0);
  assert.equal(silhouettes.size,72);
  make.dispose();
  assert.equal(released,72);
});

test('the locker camera keeps the entire model visible while rotating, hopping and saluting', () => {
  const extent = new THREE.Box3(), m = new THREE.Matrix4(), vp = m.clone(), v = new THREE.Vector3();
  class Driver {
    setSize() {}
    dispose() {}
    forceContextLoss() {}
    render(scene, camera) {
      camera.updateMatrixWorld();
      vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      for (const mesh of scene.children) {
        if (!mesh.visible || !mesh.isInstancedMesh) continue;
        const p = mesh.geometry.attributes.position;
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i,m);
          m.premultiply(vp);
          for (let j = 0; j < p.count; j++)
            extent.expandByPoint(v.fromBufferAttribute(p,j).applyMatrix4(m));
        }
      }
    }
  }
  const locker = vm.runInNewContext(source('locker') + '\nLocker', {
    ...env, performance:{now:() => 0}, window:{THREE:{...THREE,WebGLRenderer:Driver}},
    riderFactory, batchRiders, Roster:Ride.roster, WorldTour:require('../src/world-tour')
  });
  const card = {...canvas(), width:512, height:512, clientHeight:345, setPointerCapture() {}};
  const stage = locker.preview(card,{});
  for (const rider of Ride.roster.ids) {
    extent.makeEmpty();
    stage.start(rider,locker.remoteKit({rider,board:6,coat:6}));
    card.onpointerdown({isPrimary:true,button:0,pointerId:1,clientX:0});
    for (let i=0;i<125;i++) {
      card.onpointermove({pointerId:1,clientX:i*9.48});
      stage.draw(i*35);
    }
    assert.ok(!extent.isEmpty());
    for (const axis of ['x','y'])
      assert.ok(extent.min[axis] > -.98 && extent.max[axis] < .98, rider + ' ' + axis);
  }
  stage.dispose();
  assert.equal(card.onpointermove,null);
});

test('new shells and boots render together under a fully loaded carve', () => {
  const Locker = require('../src/locker');
  const make = riderFactory(THREE,new THREE.Scene());
  for (const rider of Ride.roster.ids) for (const {value:boots} of Locker.boots) for (const coat of [7,8]) {
    const gear = Locker.remoteKit({rider,coat,boots});
    const m = make(rider,gear);
    m.pose({rider,gear,lean:1,edgeLoad:1,tuck:1,squat:.8},0);
    checkFaces(m.root.getObjectByName('Riding suit').geometry);
    m.releasePrints();
    m.root.removeFromParent();
  }
  make.dispose();
});

// Independently evaluate the compact GPU attributes for geometry tests
// that inspect the final pose without access to a graphics driver.
function projectSuit(mesh) {
  const pass = { ...THREE.ShaderLib.phong, uniforms: {} };
  const depth = { ...THREE.ShaderLib.depth, uniforms: {} };
  mesh.material.onBeforeCompile(pass);
  mesh.customDepthMaterial.onBeforeCompile(depth);
  const frames = pass.uniforms.joints.value;
  assert.equal(frames, depth.uniforms.joints.value);
  for (const shader of [pass,depth]) assert.match(shader.vertexShader, /vec3 transformed = center/);
  const { position: p, normal: n, cloth } = mesh.geometry.attributes;
  const position = p.clone(), normal = n.clone();
  const origin = new THREE.Vector3(), axis = origin.clone(), bend = origin.clone(), side = origin.clone();
  const tangent = origin.clone(), outward = origin.clone(), pt = origin.clone();
  for (let i = 0; i < p.count; i++) {
    const k = cloth.getZ(i) * 4;
    origin.fromArray(frames,k);
    axis.fromArray(frames,k+4);
    bend.fromArray(frames,k+8);
    side.fromArray(frames,k+12);
    const span = frames[k+3], height = frames[k+11];
    tangent.copy(axis).multiplyScalar(span).addScaledVector(bend, height * p.getZ(i)).normalize();
    outward.crossVectors(side,tangent);
    const r = n.getX(i) < 0 ? Math.max(cloth.getX(i), n.getX(i)*frames[k+7]) : cloth.getX(i);
    pt.copy(origin).addScaledVector(axis, span*p.getX(i)).addScaledVector(bend, height*p.getY(i))
      .addScaledVector(outward, r).addScaledVector(side, cloth.getY(i)).toArray(position.array, i*3);
    pt.copy(outward).multiplyScalar(n.getX(i)).addScaledVector(side,n.getY(i))
      .addScaledVector(tangent,n.getZ(i)).normalize().toArray(normal.array,i*3);
  }
  return { position, normal };
}

test('joint uniforms preserve suit geometry and normals through carves and super landings', () => {
  const scene = new THREE.Scene(), make = riderFactory(THREE,scene), gpu = riderFactory(THREE,scene,true);
  for (const rider of Ride.roster.ids) {
    const reference = make(rider), avatar = gpu(rider);
    const update = batchRiders(THREE,scene,[avatar]);
    const mesh = avatar.parts.find(p => p.node.name === 'Riding suit').batch.mesh;
    const expected = reference.root.getObjectByName('Riding suit').geometry.attributes;
    for (const pose of [{carveLean:-1}, {carveLean:1}, {air:.9, special:.41, bigAir:true, superMove:true},
      {air:1.73, special:.83, bigAir:true, variation:1}, {squat:.23, celebration:.7}]) {
      const state = {rider, ...pose};
      reference.pose(state,1);
      avatar.pose(state,1);
      update();
      const result = projectSuit(mesh);
      for (const key of ['position','normal']) {
        assert.equal(mesh.geometry.attributes[key].version, 0);
        const actual = result[key].array, target = expected[key].array;
        let error = 0;
        for (let i = 0; i < actual.length; i++) error = Math.max(error, Math.abs(actual[i] - target[i] / (expected[key].normalized ? 32767 : 1)));
        assert.ok(error < (key === 'normal' ? 3.2e-5 : 2e-6), rider + ' ' + key + ' error ' + error);
      }
    }
    update.dispose();
  }
});

test('all eight studio models have high-resolution prints while races keep their normal atlases',()=>{
  const Locker=require('../src/locker');
  const names=new Set();
  for (const studio of [true,false]) {
    const scene=new THREE.Scene(), make=riderFactory(THREE,scene,false,studio);
    for (const id of Ride.roster.ids) {
      const gear=Locker.kit(id);
      names.add(gear.boardName);
      assert.equal(Locker.catalogue(id,{})[0].name,gear.boardName);
      const model=make(id,gear);
      const submit=batchRiders(THREE,scene,[model]);
      model.pose({...Ride.start('style',id),salute:.5},.35);
      submit();
      const maps=model.parts.filter(p=>p.node.material.map);
      const scale=studio ? 2 : 1;
      assert.equal(maps.length,2);
      for (const {node} of maps) {
        const image=node.material.map.image;
        assert.equal(image.width,1024*scale);
        assert.equal(image.height,(node.name==='Race shell' ? 512 : 416)*scale);
      }
      const shell=maps.find(p=>p.node.name==='Race shell').node.geometry;
      assert.ok(shell.attributes.position.count<900);
      for (const v of shell.attributes.uv.array) assert.ok(v>=0 && v<=1);
      assert.ok(model.parts.length<150,id+' accessory budget');
      submit.dispose();
      model.releasePrints();
      model.root.removeFromParent();
    }
    make.dispose();
  }
  assert.equal(names.size,8);
});

test('stance switches preserve outward faces and keep both boots on the bindings', () => {
  const scene = new THREE.Scene(), make = riderFactory(THREE,scene);
  const matrix = new THREE.Matrix4();
  for (const rider of Ride.roster.ids) {
    const hero=make(rider), ghost=make(rider,undefined,true);
    const submit=batchRiders(THREE,scene,[hero,ghost]);
    const boots=hero.root.getObjectsByProperty('name','Boot');
    const mounts=hero.root.getObjectByName('Bindings').children;
    for(const stance of ['regular','goofy','regular']) {
      for(const state of [{v:36,noseAngle:.51,lean:.8},{air:1,airLength:2.3,special:.5},
          {v:30,rail:true,grindPose:1,grindEdge:1},{v:30,rail:true,grindPose:1,grindEdge:1,grindCross:1}]) {
        for(const model of [hero,ghost]) model.pose({rider,stance,...state},1);
        submit();
        for (const mesh of scene.children) if(mesh.isInstancedMesh) {
          for(let i=0;i<mesh.count;i++) {
            mesh.getMatrixAt(i,matrix);
            assert.ok(matrix.determinant()>0,rider+' '+stance+' winding');
          }
        }
        if (!state.air) for (const [i,boot] of boots.entries()) {
          const mount=mounts[stance==='regular'?1-i:i];
          const pos=node=>new THREE.Vector3().setFromMatrixPosition(node.matrixWorld);
          assert.ok(pos(boot).distanceTo(pos(mount))<1e-5);
        }
      }
    }
    submit.dispose();
    hero.releasePrints();
    ghost.releasePrints();
  }
  make.dispose();
});

test('snow displacement follows edge load, slip and braking, with a quieter cut on ice', () => {
  const cut = patch => Rhythm.cutSnow({v:32,...patch},{});
  const straight = cut({});
  const loaded = {lean:.87,sidecut:.8,edgeLoad:1,noseAngle:.35,looseSnow:.8};
  const right = cut(loaded), left = cut({...loaded,lean:-.87,sidecut:-.8,noseAngle:-.35});
  const ice = cut({...loaded,ice:1});
  assert.equal(left.w,right.w);
  assert.equal(left.bias,-right.bias);
  assert.equal(left.tail,-right.tail);
  assert.ok(right.lip>straight.lip && right.depth>straight.depth && right.ejection>straight.ejection);
  assert.ok(ice.lip<right.lip*.1 && ice.depth<right.depth*.25 && ice.ejection<right.ejection*.25);
  assert.ok(cut({braking:1}).w>straight.w*2);
  assert.equal(cut({...loaded,v:0}).ejection,0);
});

test('the camera clears real triangles, misses a hollow arch and eases out after the obstruction', () => {
  const clearFactory=vm.runInNewContext(source('alpine')+'\nchaseClearance');
  const geometry=new THREE.BufferGeometry();
  const points=new THREE.Float32BufferAttribute([-2,-2,4,2,-2,4,0,3,4],3);
  geometry.setAttribute('position',points);
  geometry.setIndex([0,1,2]);
  const box=new THREE.Box3().setFromBufferAttribute(points);
  const runs=[{mesh:{geometry},ranges:[{start:-64,spans:[{from:0,to:3,box}]}]}];
  const eye=new THREE.Vector3(),target=new THREE.Vector3();
  const boom=clearFactory(THREE,runs,()=>0);
  const step=t=>boom(eye.set(0,0,6),target,t);
  const hit=step(1);
  assert.ok(hit>2 && eye.z<4 && eye.z>3);
  // Keep the bounds overlapping while moving the triangle off the line.
  points.setXYZ(0,-2,1,4);points.setXYZ(1,2,1,4);
  const next=step(1.016);
  assert.ok(next>0 && next<hit);
  assert.equal(step(.1),0);
  assert.equal(eye.z,6);
  // A skinny post clips the right shoulder only.
  points.setXYZ(0,.11,-2,4);points.setXYZ(1,.23,-2,4);points.setXYZ(2,.17,3,4);
  assert.ok(step(.12)>0);
  assert.equal(boom(eye.set(0,0,6),target,.14,true),0);
  assert.equal(eye.z,6);
  geometry.dispose();
});

test('BC1, ETC2 and red-channel fallback finishes mip correctly and release once per factory', () => {
  const tile=vm.runInNewContext(source('crew')+'\nfinishTile');
  for(const [suffix,format] of [['s3tc',THREE.RGB_S3TC_DXT1_Format],['etc',THREE.RGB_ETC2_Format],['none',THREE.RedFormat]]) {
    const driver={extensions:{has:name=>name==='WEBGL_compressed_texture_'+suffix}};
    const map=tile(THREE,driver);
    assert.equal(map.format,format);
    assert.equal(map.minFilter,THREE.LinearMipmapLinearFilter);
    if (map.isCompressedTexture) {
      assert.equal(map.mipmaps.length,8);
      for (const [level,mip] of map.mipmaps.entries()) {
        const side=128>>level;
        assert.equal(mip.width,side);
        assert.equal(mip.height,side);
        assert.equal(mip.data.length,Math.ceil(side/4)**2*8);
      }
      assert.equal(map.mipmaps.reduce((n,m)=>n+m.data.length,0),10936);
    } else {
      assert.equal(map.image.data.byteLength,16384);
      assert.ok(map.generateMipmaps);
    }
    map.dispose();
    const scene=new THREE.Scene(),factory=riderFactory(THREE,scene,true,false,driver);
    const rider=factory('nova'),submit=batchRiders(THREE,scene,[rider]);
    const finishes=new Set();
    for(const p of rider.parts) {
      const pass={...THREE.ShaderLib.phong,uniforms:{}};
      p.batch.mesh.material.onBeforeCompile(pass);
      if (pass.uniforms.microFinish) finishes.add(pass.uniforms.microFinish.value);
    }
    assert.equal(finishes.size,1);
    let released=0;
    const [finish]=finishes;
    assert.equal(finish.format,format);
    finish.addEventListener('dispose',()=>released++);
    submit.dispose();
    rider.releasePrints();
    assert.equal(released,0);
    factory.dispose();
    assert.equal(released,1);
  }
});

test('close and chase hardware stays closed and outward facing in the same instance buffer', () => {
  const scene=new THREE.Scene(),make=riderFactory(THREE,scene),rider=make('jett');
  const submit=batchRiders(THREE,scene,[rider]);
  const camera=new THREE.PerspectiveCamera(62,16/9,.01,100);
  rider.pose({rider:'jett'},0);
  const part=rider.parts.find(p=>p.batch.metal);
  const geometry=part.batch.mesh.geometry, index=geometry.index;
  for (const [z,count] of [[8,44],[2,108],[8,44]]) {
    camera.position.z=z;camera.updateMatrixWorld();
    submit(camera,1080);
    assert.equal(geometry.index,index);
    assert.equal(geometry.drawRange.count,3*count);
    const faces=geometry.drawRange.start;
    const at=i=>new THREE.Vector3().fromBufferAttribute(geometry.attributes.position,index.getX(i));
    const edges=new Map();
    for (let k=faces;k<faces+3*count;k+=3) {
      const a=at(k),b=at(k+1),c=at(k+2);
      assert.ok(b.sub(a).cross(c.sub(a)).dot(a)>0);
      for(let j=0;j<3;j++) {
        const u=index.getX(k+j),v=index.getX(k+(j+1)%3);
        const key=Math.min(u,v)+','+Math.max(u,v);
        edges.set(key,(edges.get(key)||0)+1);
      }
    }
    assert.ok([...edges.values()].every(uses=>uses===2));
  }
  rider.releasePrints();submit.dispose();make.dispose();
});

test('low heel cups and straps share one watertight mesh and follow both boot axes', () => {
  const make=riderFactory(THREE,new THREE.Scene());
  let shape;
  const builds=new Set();
  for (const rider of Ride.roster.ids) {
    const rig=make(rider);
    const boots=rig.root.getObjectsByProperty('name','Boot');
    const mounts=rig.root.getObjectByName('Bindings').children;
    const fit=Rhythm.build(rider);
    builds.add([fit.shoulder,fit.pelvis,fit.arm,fit.head].join(','));
    for (const mount of mounts) {
      assert.equal(mount.children.length,2);
      const geometry=mount.children[1].geometry;
      if (!shape) {
        shape=geometry;
        checkClosed(shape);
        checkFaces(shape);
        shape.computeBoundingBox();
        assert.ok(shape.boundingBox.max.y<.14);
      }
      assert.equal(geometry,shape);
    }
    for (const stance of ['regular','goofy']) {
      for (const pose of [{v:38,edgeLoad:.9,lean:-.81}, {air:1,airLength:2,stunt:1},
        {air:1,airLength:2,stunt:-1},{air:1,airLength:2,arch:1}]) {
        rig.pose({rider,stance,...pose},1);
        rig.root.updateMatrixWorld(true);
        for (let j=0;j<2;j++) {
          if(j===0 && pose.stunt===-1) continue;
          const mount=mounts[stance==='regular'?1-j:j];
          const a=boots[j].matrixWorld, b=mount.matrixWorld;
          for (const v of [new THREE.Vector3(),new THREE.Vector3(0,1,0),new THREE.Vector3(0,0,1)])
            assert.ok(v.clone().applyMatrix4(a).distanceTo(v.applyMatrix4(b))<1e-5,rider+' '+stance);
        }
      }
    }
    rig.releasePrints();
  }
  assert.equal(builds.size,8);
  make.dispose();
});

test('pelvic counter-rotation settles across turns and contacts without extra motion in reduced mode',()=>{
  for (const rider of Ride.roster.ids) for (const stance of ['regular','goofy']) {
    let previous;
    for(let i=0;i<=120;i++){
      const lean=Math.cos(i*Math.PI/120);
      const state={rider,stance,v:34,lean,carveLean:lean,edgeLoad:Math.abs(lean),time:i/120};
      const p=Rhythm.pose(state);
      assert.ok(Math.abs(p.hips)<.268 && Math.abs(p.hipRoll)<=Math.abs(p.roll)+1e-6);
      if(previous) {
        for(const key of ['hipYaw','hipRoll','top','hips'])
          assert.ok(Math.abs(p[key]-previous[key])<.035,rider+' '+key);
      }
      previous=p;
    }
    const s={rider,stance,time:1.135,v:32};
    assert.ok(Rhythm.pose({...s,landingTime:1}).top<Rhythm.pose(s).top);
    assert.equal(Rhythm.pose({...s,reduced:true,landingTime:1}).top,Rhythm.pose({...s,reduced:true}).top);
  }
});

test('grandstands flank the course outside the portals on all seven mountains',()=>{
  assert.equal(new Set(Festival.venues.map(v=>v.roof.join(','))).size,7);
  for(const [id,trail] of Ride.courses.entries()){
    const rows=Festival.terraces[id];
    assert.ok(rows.includes(18) && rows.at(-1)>Ride.length-72,trail.name);
    let tris=0;
    Festival.grandstand(id,(color,...points)=>{
      assert.ok(Number.isInteger(color));
      tris+=points.length-2;
      for (const [x,y,z] of points) {
        assert.ok(x>=13 && y<=13 && z>=-1 && z<=17);
        for (const start of rows) {
          assert.ok(!trail.passages.some(([a,b])=>start+z>=a && start+z<b));
          assert.ok(!trail.galleries.some(({start:a,end:b})=>start+z>=a && start+z<b));
        }
      }
    });
    assert.ok(tris>0 && tris<190);
  }
});

test('header keeps the full swept X and its outer bevel inside both viewports',()=>{
  for(const file of ['psx','peakshredx']){
    const svg=fs.readFileSync(path.join(__dirname,'../assets',file+'.svg'),'utf8');
    const [,width,height]=svg.match(/viewBox="0 0 (\d+) (\d+)"/).map(Number);
    const [,tx,ty,skew]=svg.match(/translate\((\d+) (\d+)\) skewX\((-?\d+)\)/).map(Number);
    const [,offset,commands]=svg.match(/id="x" transform="translate\((\d+)\)" d="([^"]+)"/);
    let x,y;
    for (const [,verb,coords] of commands.matchAll(/([MLHV])([\d .-]+)/g)) {
      const values=coords.trim().split(/\s+/).map(Number);
      while(values.length) {
        if (verb!=='V') x=values.shift();
        if (verb!=='H') y=values.shift();
        const px=tx+Number(offset)+x+Math.tan(skew*Math.PI/180)*y;
        assert.ok(px>13 && px<width-13 && ty+y>10 && ty+y<height-17,file);
      }
    }
  }
});
