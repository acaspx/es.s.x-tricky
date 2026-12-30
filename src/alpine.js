// Fixed scenery is grouped into 64 m strips. Only nearby groups reach the GPU.
'use strict';
// Keep one procedural tile across courses and retries. The wrapped Three.js
// texture belongs to each WebGL context, the backing height samples are shared.
let powderTile;
// Reuse the scenery renderer's world-space strip bounds. Shoulders guard
// against clipping the edge of a post while the centre ray is still clear.
// Resolve entry immediately and damp the return in simulation seconds.
function chaseClearance(T, runs, firstAfter) {
  const sweep=new T.Box3(), ray=new T.Ray();
  const a=new T.Vector3(), b=a.clone(), c=a.clone(), hit=a.clone(), right=a.clone();
  let compression=0, last=-Infinity, distance=0;
  return function clear(eye, focus, time, reset=false) {
    const dt=time-last;
    if (reset || dt<0 || dt>.25 || Math.abs(distance-focus.z)>6) compression=0;
    last=time;
    distance=focus.z;
    if (reset) return 0;
    ray.direction.subVectors(eye,focus);
    const span=ray.direction.length();
    if (span<.01) return 0;
    ray.direction.multiplyScalar(1/span);
    right.set(ray.direction.z,0,-ray.direction.x).normalize().multiplyScalar(.17);
    sweep.makeEmpty().expandByPoint(eye).expandByPoint(focus).expandByScalar(.21);
    let limit=span;
    for (const run of runs) {
      const geometry=run.mesh.geometry, points=geometry.attributes.position.array, index=geometry.index.array;
      const ranges=run.ranges;
      for (let i=firstAfter(ranges,-sweep.max.z-16); i<ranges.length && ranges[i].start<=-sweep.min.z+16;i++) {
        for (const region of ranges[i].spans) {
          if (!region.box.intersectsBox(sweep)) continue;
          for (let j=region.from;j<region.to;j+=3) {
            a.fromArray(points,3*index[j]);
            b.fromArray(points,3*index[j+1]);
            c.fromArray(points,3*index[j+2]);
            if (Math.max(a.y,b.y,c.y)<sweep.min.y || Math.min(a.y,b.y,c.y)>sweep.max.y ||
              Math.max(a.x,b.x,c.x)<sweep.min.x || Math.min(a.x,b.x,c.x)>sweep.max.x ||
              Math.max(a.z,b.z,c.z)<sweep.min.z || Math.min(a.z,b.z,c.z)>sweep.max.z) continue;
            for (let d=-1;d<=1;d++) {
              ray.origin.copy(focus).addScaledVector(right,d);
              if (!ray.intersectTriangle(a,b,c,false,hit)) continue;
              const t=ray.origin.distanceTo(hit);
              if (t>1.05 && t<span+.15) limit=Math.min(limit,t-.32);
            }
          }
        }
      }
    }
    const needed=Math.max(0,span-limit);
    compression=Math.min(Math.max(0,span-3.24),Math.max(needed,compression*Math.exp(-7.8*Math.max(0,dt))));
    if (compression<.001) compression=0;
    if (compression) eye.addScaledVector(ray.direction,-compression);
    return compression;
  };
}
function alpine(canvas, gl, lineup, full = false, shot = null) {
  // A card follows a practice run. Only build the approach, landing and
  // visible runout. Round buffer boundaries up to whole 64 m strips.
  const endZ = shot ? 64 * Math.ceil((shot.end + 192) / 64) : Ride.length + 192;
  const dunes = Ride.course === 6, canyon = dunes || Ride.course === 1,
    city = Ride.course === 2,
    everest = Ride.course === 5,
    storm = Ride.course === 3 || everest,
    talgar = Ride.course === 4,
    trail = Ride.courses[Ride.course];
  const lightKey = Festival.lighting[Ride.course];
  const upload = batchRiders.upload;
  const flight = {}, rig = {};
  const T = THREE,
    V = T.Vector3,
    pi = Math.PI,
    { clamp } = Ride;
  const driver = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: full });
  driver.shadowMap.enabled = true;
  driver.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(58, 1, 0.13, 220);
  // Keep the identity root clean so it doesn't force frozen strips to update.
  scene.matrixAutoUpdate = false;
  scene.fog = new T.Fog(0xc1e5ff, 52, 163);
  const sun = new T.DirectionalLight(0xfff4dc, 2.15);
  const sky = new T.HemisphereLight(0xf4fbff, 0xb2d6ff, 1.95);
  const shadowSize = full ? 1536 : 512;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 42 });
  sun.shadow.normalBias = 0.014;
  sun.castShadow = true;
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sky, sun, sun.target);
  if (shot) {
    // Separate the jacket and hair from bright skies. Never compile an
    // additional light variant on the racing renderer.
    const rim = new T.DirectionalLight(canyon ? 0xffae95 : 0x86eaff, .86);
    rim.position.set(-6,3,-7);
    scene.add(rim);
  }
  const mid = (z) => trail.sweep * Ride.bend(z);
  const ground = (z) => Ride.rise(z) - 0.072 * z;
  const place = (out, x, z, y = 0) =>
    out.set(mid(z) + Ride.spread(x,z) + Ride.offset(x, z), ground(z) + Ride.surface(x, z) + y, -z);
  const path = (x, z, y = 0) => place(new V(), x, z, y);
  const navy = 0x091934,
    cyan = 0x39f4ff,
    lime = 0xdfff0b,
    pink = 0xff176a,
    white = 0xffffff,
    gold = 0xffb000;
  let seed = 128;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  function texture(w, h, draw, options) {
    const surface = document.createElement('canvas');
    surface.width = w;
    surface.height = h;
    draw(surface.getContext('2d', options), w, h);
    const map = new T.CanvasTexture(surface);
    map.colorSpace = T.SRGBColorSpace;
    return map;
  }
  // Convert this opaque, bright texture to linear light once. Interpolation
  // and mipmaps still operate in linear space, with no sRGB decode per tap.
  function frostMap(grain) {
    const map=new T.DataTexture(grain,512,512,T.RedFormat);
    map.flipY=true;
    map.needsUpdate=true;
    map.generateMipmaps=true;
    map.magFilter=T.LinearFilter;
    map.minFilter=T.LinearMipmapLinearFilter;
    return map;
  }
  function createPowder() {
    if (powderTile) {
      seed = powderTile.seed;
      if (powderTile.grain) return frostMap(powderTile.grain);
      const map = new T.CanvasTexture(powderTile.image);
      map.colorSpace = powderTile.colorSpace;
      return map;
    }
    const powder = texture(
      512,
      512,
      (c, w, h) => {
        c.fillStyle = '#fcfeff';
        c.fillRect(0, 0, w, h);
        // Groomer ridges fade along the fall line under frost and the tracks.
        for (let x = 0; x < w; x += 8) {
          c.fillStyle = '#5e90cd13';
          c.fillRect(x, 0, 1.6, h);
          c.fillStyle = '#ffffffc9';
          c.fillRect(x + 2, 0, 1.2, h);
        }
        // Broken wind crust and soft raised lips share one mip chain with
        // the groomed track. Keep the scenery seed independent of the grain.
        for (let i = 0; i < 185; i++) {
          const x = (i*293)%512, y = (i*137)%512, len = 6 + i%28;
          for (let d = 0; d < 2; d++) {
            c.strokeStyle = d ? '#ffffffdd' : '#688abe21';
            c.lineWidth = d ? .9 : 1.7;
            c.beginPath();
            c.moveTo(x,y+d);
            c.bezierCurveTo(x+.3*len,y-d-3,x+.7*len,y-d-4,x+len,y-d-8);
            c.stroke();
          }
        }
        for (let i = 0; i < 36500; i++) {
          c.fillStyle = i % 3 ? '#6ba4df16' : '#c1d3ef3b';
          c.fillRect(random() * w, random() * h, random() * 2 + 0.25, random() * 2);
        }
        for (let i = 0; i < 300; i++) {
          c.fillStyle = i % 7 ? '#72a8e518' : '#ffffffbf';
          c.fillRect(random() * w, random() * h, random() * 1.5, random() * 120);
        }
        for (let i = 0; i < 8; i++) {
          c.strokeStyle = '#9cc1e758';
          c.lineWidth = i % 2 ? 1 : 2;
          c.beginPath();
          c.moveTo(61 * i, 0);
          c.bezierCurveTo(61 * i - 52, 230, 61 * i + 52, 280, 61 * i, 512);
          c.stroke();
        }
      },
      { willReadFrequently: true }
    );
    const surface = powder.image.getContext('2d');
    const pixels = surface.getImageData(0, 0, 512, 512);
    if (pixels) {
      const linear = Uint8ClampedArray.from(
        { length: 256 },
        (_, i) => 255 * new T.Color(i / 255, 0, 0).convertSRGBToLinear().r
      );
      // Only the linear red channel carries independent relief. Rebuild
      // the cool green/blue return at sampling time, keeping full resolution.
      const grain=new Uint8Array(512*512);
      for (let i=0;i<grain.length;i++) grain[i]=linear[pixels.data[i*4]];
      powderTile={grain,seed};
      powder.dispose();
      return frostMap(grain);
    }
    powderTile = { image: powder.image, colorSpace: powder.colorSpace, seed };
    return powder;
  }
  const powder = createPowder();
  powder.wrapS = powder.wrapT = T.RepeatWrapping;
  powder.anisotropy = Math.min(full ? 16 : 4, driver.capabilities.getMaxAnisotropy());
  const snowMaterial = new T.MeshBasicMaterial({ map: powder, vertexColors: true, side: T.DoubleSide });
  const shadows = new T.ShadowMaterial({
    color: 0x1e4688,
    opacity: 0.48,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const solid = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
  const lit = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  // Nearby exposed rock shares the opaque landmark pass. Ice uses a
  // second, slightly recessed fracture pattern. Sandstone keeps fixed beds.
  const strata = full && (storm || canyon);
  function stoneLight(shader) {
    const inputs = 'varying vec3 vCliff; varying float vStone;\n';
    shader.vertexShader = 'attribute float stone; '+inputs+
      shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vStone=stone;
        vCliff=position;`);
    const layers = storm ? `
      vec3 ray = normalize(cameraPosition-vCliff);
      vec3 below = vCliff-.22*ray;
      float path = .42*below.x+.37*below.z;
      float vein = .62*below.y+path+.38*abs(fract(.61*path)-.5);
      float facet = abs(fract(vein+.16*sin(1.67*below.y))-.5);
      float fault = abs(fract(.53*vCliff.x-.28*vCliff.z-.24*vCliff.y+.19*abs(fract(vein)-.5))-.5);
      float rim = 1.-abs(dot(normal,normalize(vViewPosition)));
      vec3 depth = vec3(.019,.135,.19)*(1.-smoothstep(.01,.14,facet));
      vec3 frostEdge = vec3(.21,.32,.36)*(1.-smoothstep(.0,.022,fault));
      outgoingLight += nearFace*(depth+frostEdge*smoothstep(.22,.46,facet)+
        vec3(.08,.24,.28)*rim*rim);
    ` : `
      float along = .57*vCliff.x+.43*vCliff.z;
      float strataY = vCliff.y+.27*sin(.5*along)+.068*sin(along*2.4+.37*vCliff.y);
      float bedding = sin(strataY*5.1)+.38*sin(strataY*13.8);
      float ledge = abs(fract(.82*strataY)-.5);
      outgoingLight *= 1.+nearFace*(.104*bedding-.19*(1.-smoothstep(.0,.09,ledge)));
    `;
    shader.fragmentShader = inputs+shader.fragmentShader.replace('#include <opaque_fragment>',`
      if (vStone>.5 && vFogDepth<56.) {
        float nearFace = 1.-smoothstep(14.,56.,vFogDepth);
        ${layers}
      }
      #include <opaque_fragment>`);
  }
  // The distant ridge shares the alpha canvas with a panoramic sky. Write
  // premultiplied coverage directly into the opaque depth pass so neither
  // the ends of visible chunks nor the sides of the snow form a hard cutout.
  for (const surface of [snowMaterial, solid, lit]) {
    surface.premultipliedAlpha = true;
    surface.onBeforeCompile = (shader) => {
      if (strata && surface===lit) stoneLight(shader);
      // One RGBA8 attribute holds both grip masks and the slope. A reflection
      // and a pair of scored lines read at speed without a reflection pass.
      if (surface===snowMaterial) {
        if (powder.isDataTexture) {
          shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
            float frostRed=texture2D(map,vMapUv).r;
            diffuseColor.rgb*=mix(vec3(frostRed),vec3(1.),vec3(0.,.38,.78));`);
        }
        // World-locked microrelief. Fade high spatial frequencies before
        // the pixel footprint crosses a ridge to avoid flicker at speed.
        const relief = !full ? '' : dunes ? `
          vec2 sand = vMapUv * vec2(8.,9.);
          float strand = sand.y*9.7+2.8*sand.x+2.4*sin(sand.x*1.4+1.2*sand.y);
          float ripples = sin(strand)+.32*sin(2.*strand+.39);
          float detail = (1.-smoothstep(.4,2.8,fwidth(strand)))*(1.-smoothstep(6.,32.,vFogDepth));
          // Cross wind on the lee side breaks up long parallel dunes.
          float crossWind = sin(2.6*sand.y-5.2*sand.x+1.9*sin(.51*sand.y));
          outgoingLight *= 1.+detail*(ripples*(.126+.046*loose)+.045*crossWind);
          outgoingLight += vec3(.089,.041,.009)*detail*max(0.,ripples-.45);
        ` : `
          vec2 groundUv = vMapUv * vec2(8.,9.);
          vec2 comb = groundUv * vec2(7.6,.61);
          float row = comb.x+.41*sin(comb.y+.2*comb.x);
          float furrow = abs(fract(row)-.5);
          float fine = (1.-smoothstep(.14,.62,fwidth(row)))*(1.-smoothstep(5.,30.,vFogDepth));
          outgoingLight *= 1. + fine*(smoothstep(.01,.23,furrow)-.76)*.104*(1.-glaze)*(1.-loose);
          // Wind lips break up the groomed lines on the slower powder.
          float sweep = dot(groundUv,vec2(3.4,.83))+1.65*sin(.64*groundUv.y-.47*groundUv.x);
          float powder = loose*(1.-smoothstep(.5,2.6,fwidth(sweep)));
          // Wind packs the leading face and exposes a cool lee edge.
          // Reuse the same derivative mask across both sides of the lip.
          float driftFace = sin(sweep);
          outgoingLight *= 1.+powder*(.115*driftFace+.035*(1.-2.*driftFace*driftFace));
          outgoingLight += powder*max(0.,-driftFace)*vec3(-.046,-.009,.044);
          vec2 fleck = groundUv*13.;
          vec2 cell = floor(fleck);
          float seed = fract(52.982*fract(dot(cell,vec2(.06711056,.00583715))));
          vec2 grainUV = fract(fleck)-.5;
          float grainMask = 1.-smoothstep(.008,.077,dot(grainUV,grainUV));
          float resolved = 1. - smoothstep(.38,1.35,max(fwidth(fleck.x),fwidth(fleck.y)));
          float glint = smoothstep(.964,1.,seed)*grainMask*fine*resolved;
          outgoingLight += glint*vec3(.40,.53,.62)*(.65+.35*glaze);
        `;
        const varyings='varying vec3 vWorldPositionIce, vSnowNormal; varying float glaze, loose;\n';
        shader.vertexShader='attribute vec4 frost; '+varyings+
          shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
            glaze = frost.x;
            loose = frost.y;
            vWorldPositionIce = position;
            vec2 slope = (frost.zw*255.-128.)/127.;
            vSnowNormal = normalize(vec3(slope.x,max(0.,1.-abs(slope.x)-abs(slope.y)),slope.y));`);
        shader.fragmentShader=varyings+
          shader.fragmentShader.replace('#include <opaque_fragment>',`
            vec3 worldN = normalize(vSnowNormal);
            // Broad, continuous light across rollers and banks, including
            // the common row of adjacent independently culled strips.
            float aspect = dot(worldN,vec3(-.56,.76,.32));
            outgoingLight *= 1.+.22*(aspect-.72);
            float footprint = fwidth(vMapUv.x*8. + vMapUv.y*1.71);
            ${relief}
            // Wrap light across the banks and use a broad sheen on packed
            // snow. Work in linear light, attenuating before the fog blend.
            vec3 viewSnow = normalize(cameraPosition-vWorldPositionIce);
            float rimSnow = 1.0-abs(dot(worldN,viewSnow));
            float grainRoll = .5+.5*sin(vMapUv.y*3.14+1.2*sin(vMapUv.x*4.));
            float reflection = rimSnow*rimSnow*(.3+.7*grainRoll) *
              (1.-smoothstep(8.,44.,vFogDepth))*(1.-glaze);
            outgoingLight += outgoingLight * reflection * ${dunes ? 'vec3(.16,.103,.036)' : 'vec3(.05,.095,.12)'};
            if (glaze > .01) {
              vec2 sheet = vMapUv * vec2(8.,9.);
              float line = sheet.x + .19*sheet.y;
              float grain = .13*sin(sheet.y*.8+sheet.x*1.3);
              float score = abs(fract(2.4*line+grain)-.5);
              // A widened scratch needs less energy per pixel. Fade it out
              // before the reflected stripe spans a complete repeat.
              float widthIce = .035 + footprint;
              float gleam = (1.-smoothstep(.003,widthIce,score)) * (.035/widthIce)
                 * (1.-smoothstep(.16,.42,footprint)) * (1.-smoothstep(7.,24.,vFogDepth));
              float rimIce = max(0.,rimSnow);
              rimIce = rimIce*rimIce*rimIce;
              float band = .5+.5*sin(.73*line+grain*2.+viewSnow.x*5.);
              // A second, much broader glacial seam. Filter to a pixel
              // using the existing footprint from uniform control flow.
              float seam = abs(fract(sheet.x*.34-sheet.y*.087+grain*.6)-.5);
              float vein = 1.-smoothstep(.0,.020+footprint*.46,seam);
              outgoingLight += vec3(.11,.18,.22)*glaze*vein*(1.-smoothstep(.04,.29,footprint));
              outgoingLight += glaze*(vec3(.18,.29,.35)*gleam +
                vec3(.32,.56,.63)*rimIce*(.3+.7*band));
            }
            #include <opaque_fragment>`);
      }
      shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', `
        #include <fog_fragment>
        #ifdef USE_FOG
          gl_FragColor.a *= 1.0 - smoothstep(fogFar * 0.66, fogFar, vFogDepth);
          #ifdef USE_MAP
            gl_FragColor.a *= 1.0 - smoothstep(3.5, 7.25, abs(vMapUv.x));
          #endif
        #endif
      `);
    };
  }
  const chunks = new Map();
  const colorCache = new Map(), skyBlend = new T.Color();
  let lastCover = -1, skyX = NaN, skyY = NaN;
  function color(c) {
    if (c instanceof T.Color) return c;
    if (!colorCache.has(c)) colorCache.set(c, new T.Color(c));
    return colorCache.get(c);
  }
  function strip(z) {
    const key = Math.floor(z / 64);
    if (!chunks.has(key)) {
      const g = new T.Group();
      scene.add(g);
      chunks.set(key, { g, start: key * 64, batches: new Map() });
    }
    return chunks.get(key);
  }
  function batch(z, mat) {
    const { batches } = strip(z);
    if (!batches.has(mat)) batches.set(mat, { positions: [], colors: [], indices: [] });
    return batches.get(mat);
  }
  function vert(data, p, c) {
    data.positions.push(p.x, p.y, p.z);
    const co = color(c);
    data.colors.push(co.r, co.g, co.b);
  }
  function quad(z, a, b, c, d, tint, material = solid) {
    const list = batch(z, material);
    const i = list.positions.length / 3;
    for (const p of [a, b, c, d]) vert(list, p, p.tint || tint);
    list.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  // Reuse a unit mesh when baking props into strip geometry.
  function rigid(geometry, layout) {
    // One transform per shared position. Lighting uses face derivatives,
    // so flat faces do not need separate normals at every seam.
    const coords = [],
      v = new V();
    for (const i of layout.order) {
      v.fromBufferAttribute(geometry.attributes.position, i);
      coords.push(v.x, v.y, v.z);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
    // Several triangles at a cone tip collapse after seam welding.
    const faces = [];
    for (let i = 0; i < layout.indices.length; i += 3) {
      const a = layout.indices[i], b = layout.indices[i+1], c = layout.indices[i+2];
      if (a !== b && b !== c && a !== c) faces.push(a,b,c);
    }
    geo.setIndex(faces);
    return geo;
  }
  const cliff = rigid(new T.CylinderGeometry(0.78, 1, 1, 7), MeshLayout.rock);
  const cube = rigid(new T.BoxGeometry(), MeshLayout.box),
    cone = rigid(new T.ConeGeometry(1, 1, 12), MeshLayout.pine);
  // Uneven branch tips break up the silhouette even at low resolution.
  const branches = cone.attributes.position;
  for (let i = 0; i < branches.count; i++) {
    if (branches.getY(i) > 0) continue;
    const x = branches.getX(i),
      z = branches.getZ(i);
    const azimuth = Math.atan2(x,z);
    const branch = .62*Math.cos(6*azimuth) + .26*Math.sin(3*azimuth) + .12*Math.cos(5*azimuth);
    branches.setXYZ(i, x * (1 + 0.16 * branch), -0.5 - 0.086 * branch, z * (1 + 0.16 * branch));
  }
  const point = new V(),
    transform = new T.Matrix4(),
    quaternion = new T.Quaternion(),
    scale = new V(),
    angles = new T.Euler();
  function prop(z, geometry, center, w, h, d, tint, rotation, mat = lit) {
    const data = batch(z, mat),
      a = geometry.attributes.position;
    transform.compose(center, rotation, scale.set(w, h, d));
    const base = data.positions.length / 3;
    for (const i of geometry.index.array) data.indices.push(base + i);
    // Occlusion at the roots of rocks, trees, towers and pylons. Store
    // it in existing packed vertex colours. No per-object shadow draws.
    const relief = mat===lit && h>1.15 ? Math.min(.46,.16+h*.024) : 0;
    const rock = geometry===cliff && h>1.15;
    if (strata && rock) (data.rock ||= []).push(base,base+a.count);
    const ink = color(tint);
    // Cool skylight on the upper facets of the cliffs and trees. The
    // corner facing away from the valley keeps the deeper base colour.
    const returnLight = rock ? (storm ? .22 : .12) : geometry===cone ? .085 :
      mat===lit && geometry===cube && h>5 && w>3 ? .075 : 0;
    const bounce = returnLight && color(lightKey.sky);
    for (let i=0;i<a.count;i++) {
      const shade = 1-relief*clamp(.48-a.getY(i),0,1);
      point.fromBufferAttribute(a,i).applyMatrix4(transform);
      data.positions.push(point.x,point.y,point.z);
      const blue = ink.b*(.83*shade+.17);
      if (returnLight && w && d) {
        const wash = returnLight * (.55+.45*a.getY(i)) * clamp(
          .43-.37*(point.x-center.x)/w+.41*(point.z-center.z)/d,0,1);
        data.colors.push(ink.r*shade+wash*bounce.r,ink.g*shade+wash*bounce.g,blue+wash*bounce.b);
      } else data.colors.push(ink.r*shade,ink.g*shade,blue);
    }
  }
  function box(x, z, y, w, h, d, c, rz = 0, mat = lit) {
    prop(z, cube, path(x, z, y), w, h, d, c, quaternion.setFromEuler(angles.set(0, 0, rz)), mat);
  }
  const forward = new V(0, 0, 1);
  function beam(z, a, b, w, h, c, mat = lit) {
    const delta = b.clone().sub(a);
    const length = delta.length();
    // Orient beams with forward along negative Z to avoid near-opposite roll.
    if (delta.z < 0) delta.negate();
    prop(
      z,
      cube,
      a.clone().lerp(b, 0.5),
      w,
      h,
      length + 0.025,
      c,
      quaternion.setFromUnitVectors(forward, delta.normalize()),
      mat
    );
  }
  const signage = new Map();
  function sign(label, x, z, y, w, h, tint = '#e4ff12', bg = '#071935', angle = 0) {
    const key = label + tint + bg;
    const map =
      signage.get(key) ??
      texture(label === '2×' ? 260 : 768, 160, (c, width, height) => {
        FieldPrint.sign(c, width, height, label, tint, bg);
      });
    signage.set(key, map);
    const panel = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }));
    if (Ride.wallAt(z)>0 && Math.abs(x)>7 && Math.abs(x)<10.5 && label!=='2×') {
      x=Math.sign(x)*13;
      box(x,z,1.4,.14,3,.14,navy);
    }
    panel.position.copy(path(x, z, y));
    panel.rotation.y = angle;
    strip(z).g.add(panel);
    return panel;
  }
  // Bin the pools of reflected light as well as the sail faces. Reuse
  // the existing opaque batch with no new materials or light passes.
  const standRows = new Map();
  const venue = Festival.venues[Ride.course];
  for (const start of Festival.terraces[Ride.course]) {
    if (start+16>=endZ) continue;
    for (let z=start-6;z<=start+22;z++) standRows.set(z,z-start);
    for (const dir of [-1,1]) {
      // Mount each bay on the inner bank so a distant tree or a ridge
      // cannot distort one corner of the sail. Follow local grade.
      const front=path(dir*13.4,start), rear=path(dir*13.4,start+16);
      function locate([x,y,z]) {
        const p=front.clone().lerp(rear,z/16);
        p.x+=dir*(x-13.4);
        p.y+=y;
        return p;
      }
      Festival.grandstand(Ride.course,(ink,...points)=>{
        const list=batch(start,solid);
        const first=list.positions.length/3;
        for (const pt of points) vert(list,locate(pt),ink);
        list.indices.push(first,first+1,first+2);
        if (points.length===4) list.indices.push(first,first+2,first+3);
      });
    }
  }
  // Precompute sky occlusion, tree shadows, bank highlights and tunnel light pools.
  const spill = new T.Color();
  // Project short, soft shadows from real obstacles down the key light.
  // Bin once along the piste so each terrain vertex only visits nearby props.
  const occluders = new Map();
  for (const tree of trail.trees) {
    if (tree.z>endZ) continue;
    const start = Math.floor((tree.z-3)/8), end = Math.floor((tree.z+tree.h*.375+3)/8);
    for(let i=start;i<=end;i++) {
      if (!occluders.has(i)) occluders.set(i,[]);
      occluders.get(i).push(tree);
    }
  }
  function castShade(x,z) {
    const near = occluders.get(Math.floor(z/8));
    if (!near) return 0;
    let dark = 0;
    for (const tree of near) {
      const dx = x-tree.x, dz = z-tree.z;
      const t = clamp((9*dx+6*dz)*16/(117*tree.h),0,1);
      const width = 1.78+.44*Math.sin(Math.PI*t);
      const radial = ((dx-t*tree.h*.5625)**2+(dz-t*tree.h*.375)**2)/(width*width);
      dark = Math.max(dark,(1-radial)*(.35-.19*t));
    }
    return dark;
  }
  function snow(p, x, z) {
    const off = Math.max(0, Math.abs(x) - 10.8);
    const bank =
      Math.min(off, 14) * (0.24 + 0.15 * Math.sin(z * 0.092 + x * 0.23) + 0.075 * Math.cos(z * 0.25)) +
      (off > 15 ? Math.sin(x + z * 0.084) * 3.3 : 0);
    const ripple = Math.sin(.068*z+.13*x) + .45*Math.sin(.15*z-.22*x);
    const salt = dunes ? Festival.saltFlat(z+4*ripple) : 0;
    const dune = dunes ? Math.min(1,off/19) * (9 + 5.8*ripple) * (1-.94*salt) : 0;
    place(p, x, z, bank+dune);
    const edge = clamp((Math.abs(x) - 6) / 8, 0, 1);
    const shade = clamp(0.26 + Math.cos((z + x * 0.48) * 0.35) * 0.4 + Math.sin(z * 0.6 + x * 0.14) * 0.36, 0, 1);
    const t = clamp(
      0.035 +
        random() * 0.069 +
        clamp((Math.sin(z * 0.046 + x * 0.12) + 0.25 * Math.cos(z * 0.097 - x * 0.15) - 0.45) * 1.24, 0, 1) *
          0.32 +
        edge * (0.23 + shade * 0.6) +
        shade * Math.max(0, -x / 14) * 0.35,
      0,
      1
    );
    const shadowColor = talgar ? 0x4657a7 : storm ? 0x387da0 : city ? 0x887bde : canyon ? 0x9075b9 : 0x649cef;
    p.tint.copy(color(white)).lerp(color(shadowColor), t);
    if (storm || city || canyon) {
      // Wind lips pick up the canyon bounce and the glow from the city.
      const reflection = city ? (x < 0 ? 0x57dcff : 0xfd77d9) : storm ? 0x70b5cc : 0xff9955;
      p.tint.lerp(color(reflection), (0.1 + 0.08 * Math.sin(z / 15 + x / 9)) * edge);
    }
    const ridge = Ride.surface(x + 0.5, z) - Ride.surface(x - 0.5, z);
    p.tint.lerp(color(0x4272bc), clamp(ridge * 0.47 + Ride.grade(x, z) * 0.54, 0, 0.24));
    // Bake directional shadows and windward edges. Keep lamp spill, route
    // paint and the tunnel on top, so the racing line stays legible.
    // Wind-scoured snow changes tone slowly between rollers. Blue troughs
    // on the bank separate the snow lip from the skyline in flatter light.
    const drift = .5 + .5*Math.sin(.13*z + x*.94 + 1.4*Math.sin(.081*z));
    const exposure = clamp(edge*.6 + .19, 0, 1);
    p.tint.lerp(color(canyon ? 0x9e83b2 : storm ? 0x489ac4 : 0x588bd2), exposure * drift**3 * .24);
    p.tint.lerp(color(canyon ? 0xffebc3 : 0xf2fcff), exposure * (1-drift)**4 * .24);
    const shadow = Festival.skyline(Ride.course, x, z);
    if (shadow) p.tint.lerp(color(talgar ? 0x153676 : storm ? 0x488696 :
      city ? 0x4547a6 : canyon ? 0x765391 : 0x3861ae), shadow);
    const sunFace = clamp(-ridge * .84 + .06, 0, .5) * edge;
    if (sunFace) p.tint.lerp(color(canyon ? 0xffdb9f : city ? 0xfeebff : 0xebffff), sunFace);
    const fork = Ride.forkAt(z);
    if (fork && Math.abs(x) < 1.1)
      p.tint.lerp(
        color(x === 0 ? 0xffffff : canyon ? 0x884b51 : city ? 0x36377c : 0x4675a9),
        Ride.profile(fork, z) * 0.86
      );
    // Bake the changing light of the last descent into the shared vertex
    // colours. No additional screen pass, texture lookup or light per prop.
    if (z > trail.bowl.start) {
      const fade = clamp((z - trail.bowl.start) / 54, 0, 1);
      const rim = clamp((Math.abs(x) - 2) / 9, 0, 1);
      if (city) {
        const pool = Math.max(0, Math.cos((z - (z < 2050 ? 1950 : 2280)) * pi / 12));
        p.tint.lerp(color(x > 0 ? 0xfa59d9 : 0x28edff), fade * pool ** 3 * rim * .53);
      } else if (canyon) {
        p.tint.lerp(color(0xff9960), fade * clamp(.08 - Ride.grade(x, z), 0, .42) * (.5 + .5 * rim));
      } else {
        const bank = Math.sin(.38 * z + x * (storm ? -.72 : .65)) * .5 + .5;
        p.tint.lerp(color(storm ? 0x509ebd : 0x456497), fade * rim * (.07 + .28 * bank ** 3));
      }
    }
    // Use the handling field itself, sampled once when the strip is built.
    {
      const ice = p.frost = Ride.iceAt(x,z);
      const drift = p.drift = Ride.driftAt(x,z,ice);
      if (drift) {
        const ridge = .5+.5*Math.sin(z*.65+x*2.8);
        p.tint.lerp(color(dunes ? 0xffe4a7 : 0xfffafa), drift*(.58+.36*ridge));
      }
      if (ice && !dunes) {
        const glint = Math.pow(.5 + .5 * Math.sin(x * 2.3 + z * .44 + Math.sin(z*.2)), 8);
        p.tint.lerp(color(0x258fdb), ice * (.76 - .26*glint));
        const run=Ride.lineAt(z);
        if (run) {
          const vein=.5+.5*Math.cos(x*3.7+.25*Math.sin(z*.32+x));
          const centre=clamp(1-Math.abs(x-Ride.fastLineX(run,z))/1.95,0,1);
          p.tint.lerp(color(0xbaf8ff), (.26*vein*vein+.36*centre)*ice);
        }
      }
    }
    // Striations from the passing canopy are baked once into the snow.
    const cover = Ride.shade(z,x);
    if (talgar) p.tint.lerp(color(0x344ca2), .55 + .17 * edge);
    if (cover) p.tint.lerp(color(talgar ? 0x172768 : 0x244986),
      cover * (.55 + .09 * Math.sin(z * .84 + x * .43)));
    const pool = Ride.flood(x, z);
    if (pool) {
      const lamp = canyon ? 0xffdda4 : city ? (x < 0 ? 0x92faff : 0xffbcfa) :
        talgar && x > 0 ? 0xffedc5 : 0xc9f8ff;
      p.tint.lerp(color(lamp), pool * (.73 - t * .23));
    }
    if (dunes) {
      const ridge= Math.sin(1.66*z+.66*x+.63*ripple);
      p.tint.copy(color(0xffcd7d)).lerp(color(0xb24832),clamp(.15+.16*ripple+edge*.25+.036*ridge,0,.9));
      p.tint.lerp(color(0xffeabc),salt*clamp(.76+.2*ripple+.08*ridge-edge*.5,0,.95));
      const run=Ride.lineAt(z);
      if (run && p.frost) {
        const centre=clamp(1-Math.abs(x-Ride.fastLineX(run,z))/2,0,1);
        p.tint.lerp(color(0xfff6da),p.frost*(.82+.5*centre));
      }
      p.tint.lerp(color(0x6a3743),cover*.67);
      p.tint.lerp(color(0x82382e),shadow*.72);
      if (fork && Math.abs(x)<1.1)
        p.tint.lerp(color(x === 0 ? 0xffebbe : 0x7f3740), Ride.profile(fork,z)*.82);
    }
    // Balance the sunlit and shaded faces of a roller before painting
    // the tunnel. Keep edges readable against the far mountain silhouette.
    const shelter = Festival.shelter(Ride.course,x,z);
    const flank = clamp(ridge*.68,-1,1);
    // Bake the transition into a rideable wall. Contact shade at the
    // foot and reflected sky on the upper curve survive flat storm light.
    if (Math.abs(x) >= 7 && Math.abs(x) <= 10.5) {
      const load = clamp(Ride.wallAt(z)/4,0,1);
      const across = Math.abs(x);
      const foot = Math.max(0,1-Math.abs(across-8)*.82);
      const lip = clamp((across-9)*.81,0,1);
      p.tint.lerp(color(lightKey.shade),foot*load*(storm ? .36 : .22));
      p.tint.lerp(color(dunes ? 0xffdfa0 : 0xddfaff),lip*load*.28);
    }
    const lee = .16*shelter + .21*Math.max(0,flank) + castShade(x,z);
    p.tint.lerp(color(lightKey.shade),lee*(1-.76*pool)*(1-.63*cover));
    p.tint.lerp(color(lightKey.bounce),.155*Math.max(0,-flank)*(1-shelter));
    const row = standRows.get(z);
    if (row!==undefined) {
      const side = Math.abs(x);
      const patch = clamp(1-Math.max(0,Math.abs(row-8)-6)/8,0,1);
      const rim = Math.max(0,1-Math.abs(side-9)*.2);
      p.tint.lerp(color(lightKey.shade),.36*edge*patch);
      p.tint.lerp(color(venue.lamp),patch*rim*rim*(city || talgar ? .55 : .19));
    }
    const tunnel = Ride.cavernLight(z,x);
    if (tunnel) {
      const edgeLight = clamp((Math.abs(x) + 1) / 13, 0, 1);
      const glow = 0.5 + 0.5 * Math.cos((pi * (z - 576)) / 8);
      const litWell = Math.max(0,Math.cos(z*.158+.32*x + Ride.course))**4;
      p.tint.lerp(
        spill.copy(color(dunes ? 0x904433 : city ? 0x5463b2 : canyon ? 0x9a7273 : 0x4e85ad))
          .lerp(
            color(city ? (x < 0 ? 0x19eeff : 0xf05bff) : canyon ? 0xffb768 : 0x6ef6ff),
            edgeLight * 0.77 * glow
          ),
        tunnel
      );
      // Light wells wash diagonally across the passage. Portal shapes,
      // spill and route shadows are all baked into opaque strip vertices.
      const caustic = .5+.5*Math.cos(.73*x + .4*z + 1.6*Math.sin(.51*z-.65*x));
      const reflected = dunes ? 0xffbc5c : canyon ? 0xff967a : city ? 0xfeb9ff : talgar ? 0x92ceff : 0xa0faff;
      p.tint.lerp(color(reflected),tunnel * litWell * (.11 + .32*caustic));
    }
    return p;
  }
  // Spend more of the same vertex budget on the curved riding surface.
  const lateral = [
    -58, -25, -18, -14, -11, -10.5, -10, -9, -8, -7, -5, -3, -1, -0.34, 0, 0.34, 1, 3, 5, 7, 8, 9, 10, 10.5, 11, 14, 18, 25, 58
  ];
  // Share the 29 samples of each snow row between neighboring quads.
  // Keep the original diagonal, winding, vertex colours and texture UVs.
  // Write directly to final storage. Only one row of temporary vectors
  // survives a strip boundary. Keep each row's noise and lighting identical.
  const stride = lateral.length;
  const row = lateral.map(x => snow(Object.assign(new V(), { tint: new T.Color() }), x, -16));
  function addRow(data, z, i) {
    for (let j = 0; j < stride; j++) {
      const p = row[j], k = i * stride + j;
      if (i) snow(p, lateral[j], z);
      p.toArray(data.positions, k * 3);
      p.tint.toArray(data.colors, k * 3);
      data.frost[k*4] = Math.round(p.frost * 255);
      data.frost[k*4+1] = Math.round(p.drift * 255);
      data.uvs[k*2] = lateral[j] / 8;
      data.uvs[k*2+1] = z / 9;
    }
  }
  // Use the actual bends, bank offsets and unequal lateral intervals.
  // Neighbour strips overlap by one row, so skip the duplicate when
  // calculating the longitudinal tangent. No extra surface samples.
  function lightStrip({ positions: p, colors, frost }, before, after) {
    const pitch = 3 * stride;
    for (let i=0; i<p.length; i+=3) {
      const split=Ride.overpass && -p[i+2]>=1204 && -p[i+2]<=1324;
      const left = i % pitch === 0 || (split && i%pitch===3*((stride+1)/2)) ? i : i-3;
      const right = (i+3) % pitch === 0 || (split && i%pitch===3*((stride-3)/2)) ? i : i+3;
      const dx = Math.max(.01,p[right]-p[left]);
      const sx = (p[right+1]-p[left+1])/dx;
      const a = i < pitch && before ? before.positions : p;
      const b = i+pitch >= p.length && after ? after.positions : p;
      const u = i >= pitch ? i-pitch : before ? a.length-2*pitch+i : i;
      const v = i+pitch < p.length ? i+pitch : after ? i+2*pitch-p.length : i;
      const sz = (b[v+1]-a[u+1]-sx*(b[v]-a[u]))/(a[u+2]-b[v+2]);
      // Octahedral encoding on the upward hemisphere.
      const scale = 127/(1+Math.abs(sx)+Math.abs(sz));
      const k = i/3*4;
      frost[k+2] = 128-Math.round(scale*sx);
      frost[k+3] = 128+Math.round(scale*sz);
      // Local occlusion where a wall curls up or a roller bottoms out.
      const across = p[left+1]+sx*(p[i]-p[left])-p[i+1];
      const along = .5*(a[u+1]+b[v+1]-sx*(a[u]+b[v]-2*p[i]))-p[i+1];
      const shade = clamp(.45*across/dx+.14*along,0,.155);
      colors[i] *= 1-shade;
      colors[i+1] *= 1-.88*shade;
      colors[i+2] *= 1-.68*shade;
    }
  }
  const panels = [];
  for (let base = -16; base < endZ; ) {
    const end = Math.min(endZ, (Math.floor(base / 64) + 1) * 64);
    const rows = (end - base) / 2, size = (rows + 1) * stride;
    const data = {
      positions: new Float32Array(size * 3), colors: new Float32Array(size * 3),
      uvs: new Float32Array(size * 2), frost: new Uint8Array(size*4),
      indices: new Uint16Array(rows * (stride - 1) * 6)
    };
    panels.push(data);
    strip(base).batches.set(snowMaterial, data);
    addRow(data, base, 0);
    let n = 0;
    for (let r = 0; r < rows; r++) {
      const z = base + r * 2;
      addRow(data, z + 2, r + 1);
      const gap = Ride.gapAt(z);
      for (let j = 0; j < stride - 1; j++) {
        const i = r * stride + j;
        // The two lanes overlap in world X here. Joining their innermost
        // vertices would put a giant diagonal sheet through the tunnel.
        const divided = Ride.overpass && z>=1204 && z<1324 && (lateral[j]===0 || lateral[j+1]===0);
        if (divided || gap && Ride.insideGap(gap, (lateral[j] + lateral[j + 1]) * .5)) {
          data.indices.fill(i, n, n + 6);
          n += 6;
          continue;
        }
        data.indices[n++] = i;
        data.indices[n++] = i + 1;
        data.indices[n++] = i + 1 + stride;
        data.indices[n++] = i;
        data.indices[n++] = i + 1 + stride;
        data.indices[n++] = i + stride;
      }
    }
    base = end;
  }
  for (let i=0;i<panels.length;i++) lightStrip(panels[i],panels[i-1],panels[i+1]);
  // Query the two actual triangles under a world-space point. Reuse the
  // uploaded rows, including split widths, banks and the diagonal winding.
  // Bilinear height would float above a sharp crest on the opposite diagonal.
  function snowHeight(x,z,lane) {
    if (z< -16 || z>=endZ) return -Infinity;
    const base=z<0 ? -16 : Math.floor(z/64)*64;
    const panel=panels[z<0 ? 0 : base/64+1];
    const row=(z-base)*.5, r=Math.floor(row), f=row-r;
    const p=panel.positions, pitch=stride*3;
    let lo=0, hi=stride-1;
    if (Ride.overpass && z>=1204 && z<1324) {
      // Each branch is monotonic. A search across both returns the roof
      // for a rider down in the cut (including their tracks and lens).
      if (lane<0) hi=(stride-3)/2;
      else lo=(stride+1)/2;
    }
    while (lo+1<hi) {
      const m=(lo+hi)>>1, i=r*pitch+m*3;
      if (x<p[i]+(p[i+pitch]-p[i])*f) hi=m;
      else lo=m;
    }
    const k=(r*(stride-1)+lo)*6;
    if (panel.indices[k]===panel.indices[k+1]) return -Infinity;
    const i=r*pitch+lo*3, j=i+pitch;
    const diagonal=p[i]+f*(p[j+3]-p[i]);
    const a=x>diagonal ? i : j;
    const slope=(p[a+4]-p[a+1])/Math.max(.001,p[a+3]-p[a]);
    return p[i+1]+f*(p[j+4]-p[i+1])+slope*(x-diagonal);
  }
  // Inlaid double stripes mark only the part of each wall that can pop.
  // Bake into the local strip so the markers cost no extra draw calls.
  for (let z=0; z<endZ; z+=2) {
    if (Ride.wallAt(z+1)<3.1) continue;
    for (const side of [-1,1]) {
      const p=(u,d,h=.14)=>path(side*u,z+d,h);
      quad(z,p(9.68,0),p(10,0),p(10,2),p(9.68,2),navy);
      quad(z,p(9.74,0,.165),p(9.88,0,.165),p(9.88,2,.165),p(9.74,2,.165),dunes?gold:cyan);
      if (z%12===0) {
        for (const d of [-1,1]) {
          quad(z,p(8.46,1+d,.205),p(8.82,1+d,.205),p(9.56,1,.205),p(9.2,1,.205),navy);
          quad(z,p(8.48,1+d,.235),p(8.64,1+d,.235),p(9.38,1,.235),p(9.22,1,.235),white);
        }
      }
    }
  }
  // Broad slashes slope up the outer bank. Use the actual wall samples
  // at each metre across the board to avoid slicing through a curved face.
  const raceInk=[0xf22c52,0xff6228,0xdc146a,0xf73b24,0xf029b6,0xff4820,0x14748b][Ride.course];
  for (let z=4;z<endZ-8;z+=8) {
    const d=Ride.outsideBank(z);
    if (!d || Ride.wallAt(z+6)<2.7) continue;
    const paint=(u,t)=>path(d*(7.5+u),z+u*1.24+t,.12);
    for (let i=0;i<3;i++) {
      quad(z,paint(i,0),paint(i+1,0),paint(i+1,3.25),paint(i,3.25),raceInk);
      quad(z,paint(i,3.25),paint(i+1,3.25),paint(i+1,3.57),paint(i,3.57),white);
    }
  }
  const orange = 0xff652c;
  for (const gap of trail.gaps) {
    if (gap.start > endZ) continue;
    const { start, end, x, w, span } = gap;
    const left = x - w, right = x + w;
    const deep = storm ? 0x06334b : city ? 0x191441 : canyon ? 0x552133 : 0x0b3053;
    const face = storm ? 0x3784a1 : city ? 0x44478a : canyon ? 0xc65a3f : 0x476aa0;
    for (const at of [start, end]) {
      quad(at, path(left, at), path(right, at), path(right, at, -11), path(left, at, -11), face);
      for (const d of [-1, 1]) {
        const u = x + d * w;
        const tint = at === end ? cyan : orange;
        box(u, at, 1.42, .14, 2.84, .14, navy);
        box(u + d * .46, at, 2.13, .93, 1.28, .1, tint, 0, solid);
        box(u + d * .46, at - .06, 2.13, .99, .23, .04, white, .38 * d, solid);
      }
    }
    for (let a = start; a < end; a += 4) {
      const b = a + 4;
      quad(a, path(left,a,-11), path(right,a,-11), path(right,b,-11), path(left,b,-11), deep);
      for (const u of [left, right]) {
        quad(a, path(u,a), path(u,b), path(u,b,-11), path(u,a,-11), face);
        for (const y of [-.4,-2,-5]) {
          const inset = u + Math.sign(x-u) * .05;
          beam(a, path(inset,a,y), path(inset,b,y), .13, .15, city ? pink : deep, solid);
        }
        beam(a, path(u,a,.24), path(u,b,.24), .21, .38, (a-start)%8 ? navy : orange, solid);
        // Diagonal strands of the safety net meet the snow at board level.
        const v = 2*x - u;
        beam(a, path(u,a), path(v,b), .052, .052, 0x729cb1, solid);
      }
    }
    // Put a paired sight line on the far lip, clear of all rideable
    // routes. These go into the same two static strips as the gap itself.
    for (const d of [-1, 1]) {
      const gate = 13.6 * d;
      const at = (dx, y) => path(gate + dx * d, end, y);
      if (canyon) {
        for (const side of [-1, 1]) {
          beam(end, at(side * 1.35, -1), at(side * 0.36, 10), 0.23, 0.23, face);
          for (let j = 0; j < 4; j++)
            beam(end, at(side * (1.26 - j * 0.22), 2.5 * j),
              at(-side * (1.04 - j * 0.22), 2.5 * j + 2.5), 0.11, 0.11, orange);
        }
        box(gate, end, 10, 1.35, 0.42, 0.8, cyan, 0, solid);
      } else if (city) {
        box(gate, end, 4, 0.58, 10, 0.74, navy);
        for (let i = 0; i < 3; i++) {
          const h = 5 + 1.5 * i;
          beam(end, at(0, h), at(4, h + 1), 0.72, 0.72, navy);
          beam(end, at(0, h + 0.41), at(4, h + 1.41), 0.16, 0.78, i === 1 ? cyan : pink, solid);
        }
      } else if (storm) {
        box(gate, end, 3.5, 0.34, 9, 0.34, orange, 0, solid);
        for (let h = 3; h <= 6; h += 2) {
          box(gate, end, h, 1.68, 1.68, 0.39, navy);
          for (const side of [-1, 1])
            beam(end, at(0.48, h + side * 0.58).setZ(-end + 0.25),
              at(-0.48, h).setZ(-end + 0.25), 0.28, 0.28, lime, solid);
        }
      } else {
        box(gate, end, 2.9, 0.32, 7.8, 0.32, 0x673226);
        beam(end, at(0, 3.8), at(2.6, 6.3), 0.19, 0.2, 0x673226);
        box(gate + 1.44 * d, end, 6.3, 3.6, 0.25, 0.34, 0x673226);
        for (let i = 0; i < 3; i++) {
          const u = 0.45 + i * 0.85;
          quad(end, at(u, 6.18), at(u + 0.71, 6.18), at(u + 0.45, 5.18), at(u + 0.24, 5.18), i === 1 ? white : cyan);
        }
      }
    }
    const side = x > 0 ? -1 : 1;
    sign(span + ' M GAP', x + side * (w + 1.8), start - 8, 2.4, 4.3, 1.04, '#ff8844');
  }
  function pine(x, z, h, padded = false) {
    const b = padded ? 1.24 : Math.max(0, Math.abs(x) - 11) * 0.15;
    box(x, z, b, 0.41, 5, 0.43, 0x1b2d4b);
    const sway = Math.sin(x*3.7 + z*.71);
    const lean = padded ? .013 : .055;
    const crown = 1 + .15*Math.sin(x*2.1+z*.57);
    const drift = .5+.5*Math.cos(z*.351-x);
    const base = path(x,z,b);
    for (let i = 0; i < 4; i++) {
      const r = h * (0.186 - i * 0.024)*crown*(1+.058*Math.sin(z+i*2.4)),
        y = b + h * (0.23 + i * 0.184),
        ht = h * (0.51 - i * 0.039);
      const q = quaternion.setFromEuler(angles.set(.034*sway, i*.42+sway, -lean*sway));
      const trunk = base.clone();
      trunk.x += sway * lean * (y-b);
      trunk.y += y-b;
      const tip = i===3, needle = talgar ? 0x143a66 : i%2 ? 0x0e4553 : 0x133651;
      prop(z, cone, trunk, r, ht, r, needle, q);
      trunk.y += h * (.046+.013*sway+.016*drift);
      trunk.x += r * .051 * sway;
      const ice = tip ? 0xf7ffff : i ? (drift>.5 ? 0xc6e4ff : 0xa6d2fc) : 0x93bde9;
      prop(z, cone, trunk, r*.92, ht*.94, r*.87, ice, q);
      // Around the piste, snow sits in irregular fans on the upper faces.
      // Beyond the fences keep just the silhouette, with no extra draws.
      if (!tip && (padded || Math.abs(x) < 20)) {
        const count=padded ? 9-i : Math.abs(x)<17 ? 5 : 3;
        for (let j=0;j<count;j++) {
          const a = i*1.83 + sway*3 + j*2*pi/count, u = Math.cos(a), v = Math.sin(a);
          const length=1.19+.24*Math.sin(j*2.37+z-2*i);
          const droop=-.43+.095*Math.sin(j*1.73-z);
          const point = (along, out, up) => new V(trunk.x+r*(along*u-out*v),
            trunk.y+ht*up, trunk.z+r*(along*v+out*u));
          const root=point(.28,0,.12), end=point(length,0,droop);
          const left=point(.87,.26,droop-.04), right=point(.83,-.28,droop-.03);
          const spine=point(.83,0,droop+.086);
          quad(z,root,left,end,spine,i ? 0xedf9ff : 0xbad8f6);
          quad(z,root,spine,end,right,talgar ? 0x5d80b1 : 0x92bfe5);
          quad(z,left,point(length+.055,0,droop-.11),right,end,needle);
          if(padded) for(const d of [-1,1]) {
            const tip=point(length+.065,d*.16,droop-.12);
            quad(z,spine,point(.78,d*.24,droop-.024),tip,end,i ? 0x255370 : 0x102e45);
          }
        }
      }
    }
  }
  for (const { x, z, h } of trail.trees) {
    if (z > endZ) continue;
    if (dunes) {
      prop(z,cliff,path(x,z,h*.47),1.05,h,1.08,0x9b4831,quaternion.identity());
      box(x,z,h*.73,1.97,.22,1.97,cyan,0,solid);
      box(x,z,h*.67,1.97,.08,1.97,0xffd777,0,solid);
    } else pine(x, z, (h - 1.24) / 1.04, true);
    box(x, z, 0.68, 0.76, 1.36, 0.76, orange, 0, solid);
    for (const band of [0.38, 1.07]) box(x, z, band, 0.79, 0.11, 0.79, white, 0, solid);
    // Protective pad with a stitched centre seam and two cinch buckles.
    box(x,z,.71,.048,1.27,.785,0xb33925,0,solid);
    for (const y of [.38,1.07]) {
      box(x,z,y,.18,.153,.814,navy);
      box(x,z,y,.091,.076,.826,0xbdedff,0,solid);
    }
    // Taper the projected canopy and follow the bank under each tree.
    const base = (u, w) => path(x + u * 0.39 + w, z + u - w * .39, 0.055);
    for (let j = 0; j < 3; j++) {
      const u = j * h * .132, w = .74 - .14 * j;
      quad(z, base(u-.28, -w), base(u-.28, w), base(u+h*.23, .15), base(u+h*.23, -.15),
        dunes ? 0xb95831 : storm ? 0x789db8 : city ? 0x887ac9 : 0x789aca);
    }
  }
  // Rock stacks and towers are batched into the same strips as the snow.

  // Each facade has a single foundation. Sampling the slope separately at
  // each window would pull the trim off its wall around bends and rollers.
  // Write panes straight into the existing visible strip as four vertices.
  function facade(x, z) {
    const base = path(x,z), side = x>0 ? -1 : 1;
    const pane = (u,v,w,h,tint,flank=false,depth=4.035) => {
      const corner = (a,b) => new V(base.x+(flank?side*depth:a), base.y+b, base.z+(flank?a:depth));
      quad(z,corner(u,v),corner(u+w,v),corner(u+w,v+h),corner(u,v+h),tint);
    };
    return pane;
  }
  function landmark(x, z, h) {
    if (storm) {
      const r = x ? Math.min(5, (Math.abs(x) - 12) * .48) : 2.75;
      for (let k = 0; k < 3; k++) {
        const a = random() - .5, height = h * (.63 + .44 * random()) * (everest && Math.abs(x)>13 ? 1.44 : 1);
        const q = quaternion.setFromEuler(angles.set(.07 * k, a * 3, a * .35));
        const p = path(x + (k - 1) * r * .7, z + 1.6 * k, height * .42 - 1);
        prop(z, cliff, p, r * .8, height, r * .95, (everest ? [0x384c88, 0x459fec, 0xb1f2ff] : [0x2b6176, 0x369cbd, 0x85d2db])[k], q);
        // Snap the ice cap to the local axis, with a turquoise vein below.
        const center = p.clone();
        if (k!==1) {
          p.set(0,height*.29,0).applyQuaternion(q).add(center);
          prop(z, cliff, p, r*.71, height*.028, r*.83, 0x8ceef4, q);
        }
        if (everest || k === 0) {
          // Fracture lines follow the spire, including on overhanging faces.
          const line = (u,v) => new V(u*r,v*height,.89*r).applyQuaternion(q).add(center);
          quad(z,line(-.39,.37),line(.12,.09),line(.15,.10),line(-.39,.39),0xc9ffff);
          quad(z,line(.12,.09),line(-.06,-.12),line(-.015,-.11),line(.15,.10),0x3196d9);
        }
        p.set(0,height*.5,0).applyQuaternion(q).add(center);
        prop(z, cliff, p, r*.7, .72, r*.82, 0xe2fbff, q);
      }
    } else if (canyon) {
      const radius = x === 0 ? 3.65 : Math.min(Math.abs(x) - 13, 5 + random() * 3);
      const rot = quaternion.setFromEuler(angles.set(0, random(), 0));
      const bands = dunes ? [0x713035,0xac5435,0xf5914f,0x973838,0xc66036,0xff965a,0xffc476] : [0x7d3a50, 0xc96146, 0xff9762, 0xab4140, 0xf67741, 0xffb17a, white];
      let y = -2;
      for (const [i, tint] of bands.entries()) {
        const size = h * [0.32, 0.18, 0.08, 0.19, 0.2, 0.08, 0.047][i];
        const r = radius * (1 - i * 0.076);
        prop(z, cliff, path(x, z, y + size / 2), r, size, r * 1.15, tint, rot);
        if (i===1 || i===4) {
          // Narrow sunlit rock shelves at the change of strata.
          prop(z,cliff,path(x,z,y+.03), r*1.06, .18, r*1.20, i===1?0x582e47:0xffcc87, rot);
        }
        if (i===3) {
          // Small broken talus shelves below the red sandstone ledge.
          for (const side of [-1,1])
            prop(z,cliff,path(x+side*.72*r,z+.5*r,y+.16*size), r*.37, size*.92, r*.42,
              side>0 ? 0xb65742 : 0x9c4140,rot);
        }
        y += size * 0.977;
      }
    } else {
      const light = z % 3 ? cyan : 0xff54a1;
      box(x, z, h / 2 - 1, 8, h + 2, 8, 0x172659);
      box(x, z, h + 0.08, 8.4, 0.25, 8.4, white);
      box(x, z, h - 1.1, 8.14, 0.33, 8.14, light, 0, solid);
      const pane = facade(x,z);
      pane(x>0 ? -3.7 : 3.43,0,.27,h-1.3,light);
      pane(-3.8,0,.22,h-1.3,light,true);
      // Keep the original one random sample per floor. Stagger occupancy
      // locally without moving scenery farther down the course.
      for (let y = 3, row = 0; y < h - 2; y += 2.8, row++) {
        const warm = random()>.4;
        for (let col=0; col<4; col++) {
          const slot = (row*13 + col*3 + Math.floor(z)) % 7;
          const tint = slot===1 ? light : slot<3 ? 0x284078 : warm ? 0xffdf9a : 0x6ea7fc;
          pane(col*1.6-3.06,y,1.25,slot===1 ? 1.4 : .94,tint);
          if (slot===1 || slot===4) {
            pane(col*1.6-3.06,y+.57,1.25,.08,0x143066,false,4.061);
            pane(col*1.6-2.48,y,.08,.94,0x143066,false,4.067);
          }
          if (slot!==2) pane(col*1.72-3.28,y,1.38,.88,tint,true);
        }
      }
      if (h > 24) box(x, z, h + 1.5, 0.15, 3, 0.15, 0xff4171, 0, solid);
    }
  }
  function chalet(x, z) {
    box(x, z, 3.2, 8, 8, 8, 0x774137);
    box(x, z, 8.36, 4.8, 2.33, 8, 0x562e28);
    const pane = facade(x,z);
    const cedar = talgar ? 0x0e5660 : 0x43283c;
    const lamp = talgar ? 0xffd478 : 0xffb85b;
    pane(-1.08,7.45,2.16,1.14,lamp);
    pane(-.08,7.4,.16,1.3,cedar,false,4.07);
    box(x - 2.52, z, 8.41, .8, 3.37, 1.04, 0x563036);
    box(x - 2.52, z, 10.1, 1.02, .23, 1.32, white);
    box(x, z, 4.3, 8.5, .47, 8.6, cedar);
    for (const d of [-1,1]) {
      box(x+d*2.25,z,8.2,5.6,1,9.4,white,-d*.5);
      for (let i=-1; i<=1; i++) {
        const u = i*2.6-.72, v = 3.58+d*1.43;
        pane(u,v,1.44,1.54,d===1 ? lamp : 0xe77335);
        pane(u+.65,v,.14,1.55,cedar,false,4.065);
        pane(u,v+1.07,1.44,.1,cedar,false,4.07);
        pane(u-.09,v-.15,1.62,.19,white,false,4.08);
        if (d===1) pane(u,v,1.44,1.54,lamp,true);
      }
    }
    pane(-4.1,4.99,8.2,.16,cedar,false,4.31);
    for(let i=-6;i<=6;i++) pane(i*.66-.055,4.47,.11,.54,cedar,false,4.31);
    // String lights, snow on the balcony and shadowed eaves.
    pane(-4.18,5.15,8.36,.08,white,false,4.34);
    for (let i=-5; i<=5; i++) {
      const hang = 5.03 - .24*Math.cos(i*.64)**2;
      pane(.74*i-.021,hang,.042,5.05-hang,cedar,false,4.35);
      pane(.74*i-.057,hang-.09,.114,.14,i%3 ? 0xffed9f : talgar ? cyan : 0xff7357,false,4.36);
    }
    // Turquoise and amber diamond frieze on the Talgar lodges.
    if (!talgar) return;
    const a = path(x,z);
    for (let i=-4;i<=4;i++) {
      const gem = (dx,dy) => new V(a.x+i*.86+dx,a.y+4.29+dy,a.z+4.33);
      quad(z,gem(-.3,0),gem(0,.21),gem(.3,0),gem(0,-.21),i%2 ? cyan : lamp);
    }
  }
  // One flexible panel mesh shared by every course marker. Only the cloth
  // vertices move. Poles and the suspension arms stay in the baked strips.
  const markerPositions = [];
  const fabric = new T.PlaneGeometry(1.92, 7.04, 6, 8);
  const cloth = fabric.attributes.position;
  cloth.setUsage(T.DynamicDrawUsage);
  const banners = new T.InstancedMesh(
    fabric,
    new T.MeshBasicMaterial({
      map: texture(192, 704, (c) => FieldPrint.pylon(c, Ride.course)),
      alphaTest: 0.46,
      side: T.DoubleSide
    }),
    8
  );
  banners.name = 'Course markers';
  banners.frustumCulled = false;
  banners.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(banners);
  function wind(z, t) {
    banners.count = 0;
    for (const anchor of markerPositions) {
      if (anchor.z > 5 - z || anchor.z < -z - scene.fog.far || !inView(anchor, 4)) continue;
      banners.setMatrixAt(banners.count++, transform.makeTranslation(anchor.x, anchor.y, anchor.z));
    }
    banners.visible = !!banners.count;
    if (!banners.visible) return;
    upload(banners.instanceMatrix, banners.count);
    if (t === wind.lastTime) return;
    wind.lastTime = t;
    for (let j = 0; j < cloth.count; j++) {
      const drop = 3.52 - cloth.getY(j),
        u = cloth.getX(j);
      cloth.setZ(
        j,
        (storm ? 0.12 : canyon ? 0.075 : 0.054) * drop * Math.sin((storm ? 6.4 : 3.36) * t - drop * 1.26 + 0.85 * u) * (0.75 + 0.23 * Math.cos(t * 1.52))
      );
    }
    cloth.needsUpdate = true;
  }
  // The blue striations, light wells and ice teeth share the opaque
  // strip batches. Ring colours are deterministic across strip seams.
  const crystal = talgar ? [0x262766,0x443fa4,0x7260be,0x558dda,0x9ceaff] :
    everest ? [0x0e315b,0x165c9e,0x2687bf,0x55bce2,0xb6f9ff] :
    storm ? [0x224264,0x426897,0x5b84a8,0x7ebacb,0xc6f5ff] :
    [0x144566,0x236994,0x449aa9,0x75cbcb,0xbffffb];
  function iceFacet(z,k,side,vertex) {
    const face = (j,at) => {
      const p = vertex(j,at);
      const wash = .48 + .31*Math.sin(at*.113 + side*j*.83) + .2*Math.cos(at*.31+j);
      p.tint = crystal[clamp(Math.floor(5*wash),0,4)];
      return p;
    };
    quad(z,face(k,z),face(k+1,z),face(k+1,z+8),face(k,z+8),crystal[1]);
    if ((z/8+k*3+side)%7===0) {
      const a=vertex(k,z,.12), b=vertex(k+1,z+8,.12);
      const elbow=a.clone().lerp(b,.52);
      elbow.y+=.63;
      beam(z,a,elbow,.063,.057,crystal[4],solid);
      beam(z,elbow,b,.04,.04,crystal[3],solid);
    }
  }
  // Split the tall side faces into irregular seams of blue ice. Adjacent
  // panels use the same profile at shared z. No transparent layers or
  // extra draw calls, and the relief stays outside the riding corridor.
  function iceWall(z,k,side,vertex) {
    function rim(at) {
      const base = vertex(k===0 ? 0 : 10,at);
      const crown = vertex(k===0 ? 1 : 9,at);
      const pts = [base];
      for (let i=1;i<5;i++) {
        const r = Math.sin(at*.15+i*4.1+k);
        const p = base.clone().lerp(crown,i/5+.079*r);
        p.x += side*(k===0 ? 1 : -1)*(.15+.105*Math.cos(i*1.4+at*.42));
        p.tint = crystal[Math.round(2+.92*r+.75*Math.sin(i*1.2-at*.09))];
        pts.push(p);
      }
      pts.push(crown);
      return pts;
    }
    const a=rim(z), b=rim(z+8);
    for (let j=0;j<5;j++)
      quad(z,a[j],b[j],b[j+1],a[j+1],crystal[j===4?2:1]);
    if ((z/8+k)%3===0) {
      const elbow = a[2].clone().lerp(b[3],.45);
      elbow.x += side*(k===0 ? .22 : -.22);
      beam(z,a[4],elbow,.055,.04,crystal[4],solid);
      beam(z,elbow,b[1],.03,.025,crystal[3],solid);
      beam(z,elbow,b[3],.025,.02,crystal[4],solid);
    }
  }
  function buildGallery({start:mouth,end:exit,side:low}) {
    function galleryVertex(k,z,inset=0) {
      const [x,y]=Ride.galleryPoint(k,z,low);
      return path(x + low*(5-k)*.16*inset,z,y-inset);
    }
    for(let z=mouth;z<Math.min(exit,endZ-40);z+=8) {
      const rim = z===mouth || z+8===exit;
      const trim = canyon ? 0xffc471 : city ? 0xf893ff : crystal[4];
      const rock = dunes ? [0x673142,0xba5831,0x913e2c] : canyon ?
        [0x5f3240,0x8a4952,0x48233e] : [0x191850,0x323279,0x264187];
      for(let k=0;k<10;k++) {
        const pt=galleryVertex;
        if(!canyon && !city && (k===0 || k===9)) iceWall(z,k,low,pt);
        else if(!canyon && !city) iceFacet(z,k,low,pt);
        else quad(z,pt(k,z),pt(k+1,z),pt(k+1,z+8),pt(k,z+8),rock[(k+z/8)%3]);
        if(rim || (city && z%24===0)) {
          const at=z+8===exit ? exit : z;
          beam(z,pt(k,at),pt(k+1,at),.62,.6,navy);
          beam(z,pt(k,at,.44),pt(k+1,at,.44),.16,.21,trim,solid);
        }
        // Recess the prisms above the rider. Use the portal and guide
        // colours for entry lights, keeping the centre of the arch clear.
        if (!canyon && !city && (k===2 || k===8) && z%16===0) {
          const h = 1.6 + 2.5*Math.cos(z*.23+k)**2;
          const tip = pt(k,z,.16);
          tip.y -= h*.45;
          prop(z,cone,tip,.72,h,.86,crystal[3],quaternion.setFromEuler(angles.set(0,0,pi+.14*low)));
        }
        if(k===1 || k===9 || k===5)
          beam(z,pt(k,z,.32),pt(k,z+8,.32),.18,.18,trim,solid);
      }
      for(const x of [1,11.3]) beam(z,path(x*low,z,.7),path(x*low,z+8,.7),.18,.18,cyan,solid);
    }
  }
  const saltGarden = z => dunes && Festival.saltFlat(z) > .62;
  for (const roof of trail.galleries) buildGallery(roof);
  for (let z = -8; z <= endZ - 40; z += 8) {
    const tunnel = Ride.vault(z);
    const gallery = Ride.galleryAt(z);
    for (const d of [-1, 1]) {
      const x = d * 11.4;
      if (Ride.overpass && z>1200 && z<1330) continue;
      if (gallery?.side === d || Ride.galleryAt(z,16)?.side===d) continue;
      if (tunnel) {
        // Broad arc with recessed ribs. Bake into the existing 64 m strips
        // so a cave adds no transparent surfaces or per-frame mesh work.
        const accent = dunes ? 0x66fff1 : city ? (d<0 ? cyan : 0xff4cf9) : canyon ? 0xffb963 : 0x90faff;
        const frozen = !dunes && !canyon && !city && (z<550 || z>=1600);
        const stone = dunes ? [0x65303b,0x874331,0xb95d39,0x643033,0x532831]
          : canyon ? [0x42263d,0x653243,0x8a4645] : [0x142446,0x243d65,0x203258,0x283f68];
        const vertex=(k,at,inset=0)=>{
          const [u,v]=Ride.vaultPoint(d,k,at,inset);
          return path(u,at,v);
        };
        // Seal the mouth into a ridged cornice. These faces share the
        // opaque terrain batch and leave the launch envelope untouched.
        if (!Ride.vault(z-1)) {
          const rim=(i,outer)=>{
            const [u,v,depth]=Ride.portalPoint(d,i,z,outer);
            const p=path(u,z,v);
            p.z-=depth;
            return p;
          };
          for (let k=0;k<9;k++) {
            const a=rim(k,false), b=rim(k+1,false);
            const c=rim(k+1,true), e=rim(k,true);
            const pale=frozen ? crystal[4] : dunes ? 0xffb568 : canyon ? 0xe89868 : 0x7eaccb;
            const dark=frozen ? crystal[1] : stone[1];
            c.tint=e.tint=k>5 ? pale : dark;
            a.tint=b.tint=frozen ? crystal[2+(k%2)] : stone[k%stone.length];
            quad(z,a,b,c,e,dark);
            a.tint=b.tint=pale;
            quad(z,vertex(k,z),vertex(k+1,z),b,a,dark);
          }
        }
        const throat=z<550 || (z>=trail.linePlan.cut[0] && z<trail.linePlan.cut[1]);
        if (throat) {
          // Recessed luminous seams pace the run from darkness to daylight.
          for (const k of [2,6]) {
            beam(z,vertex(k,z,.41),vertex(k,z+8,.41),.38,.24,navy,solid);
            beam(z,vertex(k,z,.59),vertex(k,z+8,.59),.102,.13,accent,solid);
          }
          if (z%16===0) for(const sign of [-1,1]) {
            const foot=path(11.74*d,z+2,2.35+sign*.88);
            beam(z,foot,path(11.74*d,z+4,2.35),.27,.24,accent,solid);
          }
        }
        for(let k=0;k<9;k++){
          if(frozen) {
            iceFacet(z,k,d,vertex);
            if(k===2 && (z/8+d)%3!==0) {
              const root = vertex(k,z,.35);
              const h=4.4+3*Math.sin(z*.46+d);
              root.y-=.43*h;
              prop(z,cone,root,1.07,h,1.37,crystal[3],quaternion.setFromEuler(angles.set(0,0,pi+d*.14)));
            }
            if(!Ride.vault(z-1) || !Ride.vault(z+8)) {
              const at=Ride.vault(z-1)?z+8:z;
              beam(z,vertex(k,at,.2),vertex(k+1,at,.2),.28,.27,crystal[4],solid);
            }
            continue;
          }
          const a=vertex(k,z), b=vertex(k+1,z);
          quad(z,a,b,vertex(k+1,z+8),vertex(k,z+8),stone[(k+(dunes ? Math.abs(z/8)%3 : 0))%stone.length]);
          if (z%24===0 || !Ride.vault(z-1) || !Ride.vault(z+8)){
            beam(z,vertex(k,z,.25),vertex(k+1,z,.25),.74,.76,dunes?0x462334:navy,solid);
            if (!dunes || k===0 || k===8)
              beam(z,vertex(k,z,.64),vertex(k+1,z,.64),.15,.17,accent,solid);
          }
        }
        for(const k of frozen ? [1] : [1,4,8])
          beam(z,vertex(k,z,.28),vertex(k,z+8,.28),.13,.16,k===4 && dunes ? 0xffb26c:accent,solid);
        beam(z,path(d*11.4,z,1),path(d*11.4,z+8,1),.13,.14,accent,solid);
        box(d*11.4,z,.43,.19,1.24,.25,navy);
        if(dunes) {
          const h=3+5*Math.cos(z*.12+d)**2;
          prop(z,cliff,path(d*15.5,z,h*.37),3,h,6,z%16?0x873736:0xb76136,quaternion.identity());
          prop(z,cone,path(d*17.5,z,25),2,9,3,0x7c3f35,quaternion.setFromEuler(angles.set(0,0,pi)));
        }
        continue;
      }
      const clearing = Festival.clear(Ride.course, z);
      const village = (z > 990 && z < 1140) || z > 1490 || z === 112 || z === 144;
      if (storm && z % 16 === 0) {
        box(d * 10.98, z, 1.66, .16, 3.32, .18, navy);
        box(d * 10.98, z, 2.99, .25, .98, .27, orange, 0, solid);
        box(d * 10.98, z, 3.53, .25, .16, .27, white, 0, solid);
      }
      if (canyon || city || storm) {

        if (!clearing && !saltGarden(z) && z > 0 && z % (dunes?64:16) === 0) landmark(d * (19.8 + random() * 5), z, 6 + random() * 17);
        if (!clearing && !saltGarden(z) && z > 0 && z % (dunes?72:24) === 0) landmark(d * (30 + random() * 10), z + 7, 16 + random() * 26);
        if (city && z > 140 && z < trail.park.start && !clearing && !Ride.forkAt(z) && z % 192 === 0 && z !== 384 && z !== 1344) {
          box(d * 11.3, z, 6, 0.6, 12, 0.6, navy);
          box(d * 11.3, z - 0.33, 6, 0.26, 12, 0.11, pink, 0, solid);
          box(d * 5.65, z, 12, 11.9 + Ride.width(z), 0.8, 1.4, navy);
          box(d * 5.65, z - 0.73, 12, 11.9 + Ride.width(z), 0.22, 0.09, cyan, 0, solid);
        }
      } else {
        if (village && (z % 24 === 0 || z === 112) && !clearing) chalet(d * 18.5, z);
        else if (random() > (clearing ? 0.66 : 0.26))
          pine(d * (14.2 + random() * 8), z + random() * 5, 4 + random() * 7);
        if (!clearing && (z < 850 || z > 977 || d === 1) && random() > 0.38)
          pine(d * (25 + random() * 10), z + random() * 8, 7 + random() * 8);
      }
      if (z % 128 < 48 || z > Ride.length - 56) {
        const tint = z % 32 < 16 ? (canyon ? 0xff571f : city ? 0x8346ac : 0x236395) : navy;
        quad(z, path(x, z), path(x, z + 8), path(x, z + 8, 1.18), path(x, z, 1.18), tint);
        beam(z, path(x, z, 1.2), path(x, z + 8, 1.2), 0.13, 0.09, white, solid);
        for (let i = 0; i < 6; i++) {
          const a = z + 0.35 + i * 1.31;
          const pos = (delta, y) => path(x - d * 0.16, a + delta, y);
          const bottom = i % 3 ? 0.71 : 0.12;
          quad(z, pos(0, bottom), pos(0.25, bottom), pos(0.25, 1.12), pos(0, 1.12), i % 3 ? white : lime);
        }
      }
      if (Festival.marker(z)) {
        box(x, z, 4.12, 0.12, 8.24, 0.12, navy);
        box(x + d * 0.96, z, 8.2, 2.04, 0.14, 0.14, navy);
        markerPositions.push(path(x, z, 4.6).add(new V(d * 0.96, 0, 0.04)));
      }
    }
  }
  // Violet diamond stakes trace the hidden shelf. Bake them into existing
  // solid and lit batches so passing a marker adds no draw calls.
  const shelf = Ride.shelf;
  const violet = 0xac48ff;
  for (let z = shelf.start - 24; z < Math.min(shelf.end - 10, endZ); z += 12) {
    const x = shelf.side * (z < shelf.start ? 8.2 : 11.64);
    const y = z < shelf.start ? 1.4 : 2.05;
    box(x, z, y * 0.5, 0.077, y, 0.08, navy);
    box(x, z, y, 0.91, 0.91, 0.09, navy, pi / 4, solid);
    box(x, z - 0.066, y, 0.75, 0.75, 0.06, violet, pi / 4, solid);
    box(x, z - 0.113, y, 0.33, 0.33, 0.05, white, pi / 4, solid);
  }
  for (let z = shelf.start + 6; z < Math.min(shelf.end - 6, endZ); z += 4) {
    const x = shelf.side * 7.56;
    beam(z, path(x, z, 0.3), path(x, z + 4, 0.3), 0.16, 0.14, violet, solid);
    if ((z - shelf.start - 6) % 12 === 0) box(x, z, 0.4, 0.24, 0.88, 0.26, navy);
  }
  // Finish both stacked runs in the same strips as the surrounding piste.
  // Cyan edge lights descend to the slalom, gold climbs to the launch.
  const bridge=Ride.overpass;
  if (bridge && bridge.start-40<endZ) {
    const {start,end,side,trim}=bridge;
    const slate=[0x2e5180,0x773747,0x373865,0x306c93,0x34397e,0x286594,0x78374d][Ride.course];
    for(let z=1204;z<Math.min(1324,endZ);z+=4) {
      for(const d of [-1,1]) {
        const upper=d===side;
        const rim=upper ? gold : cyan;
        const t=(u,at,h)=>path(d*u,at,h);
        // Thin raised edges with a dark return. Leave sightlines clear.
        quad(z,t(.34,z,-.62),t(.34,z,.33),t(.34,z+4,.33),t(.34,z+4,-.62),navy);
        beam(z,t(.45,z,.33),t(.45,z+4,.33),.22,.22,rim,solid);
        beam(z,t(10.88,z,.36),t(10.88,z+4,.36),.19,.18,rim,solid);
        if(z%12===0 && z<start) {
          for(const w of [-1,1]) {
            quad(z,t(5,z+3,.12),t(5+w*1.8,z,.12),t(5+w*1.8,z+.65,.12),t(5,z+3.65,.12),rim);
          }
        }
      }
      if (z<start || z>=end) continue;
      const pt=(i,at)=>path(...Ride.underpassPoint(i,at));
      for(let i=0;i<8;i++) {
        const a=pt(i,z), b=pt(i+1,z), c=pt(i+1,z+4), d=pt(i,z+4);
        quad(z,a,b,c,d,(i+z/4)%3===0 ? navy : slate);
        if (z===start || z===end-4 || (z-start)%12===0) {
          const last=z===end-4;
          beam(z,last?d:a,last?c:b,.32,.33,z===start||last ? cyan : trim,solid);
        }
        if (i===1 || i===7) beam(z,a,d,.19,.19,trim,solid);
        if (z===start && i>=1 && i<7) {
          const high=q=>path(side*(Math.max(.38,17.3/(1+Ride.width(z)/11)-Math.abs(Ride.underpassPoint(q,z)[0]))),z,-.09);
          quad(z,a,b,high(i+1),high(i),slate);
          beam(z,high(i),high(i+1),.19,.17,gold,solid);
        }
      }
    }
  }
  for (const f of Ride.forks) {
    if (f.start > endZ) continue;
    // The spine hides the other line at the crest, then drops away so
    // riders can see each other accelerate into the merge.
    const middle = (f.start + f.end) / 2;
    if (!bridge || f.id!==1) for (let z = middle - (f.id ? 22 : 36); z <= middle + (f.id ? 22 : 36); z += city ? 18 : canyon ? 11 : 7) {
      if (city || canyon || storm) landmark(0, z, 6 + random() * 8);
      else pine(0, z, 4.5 + random() * 5);
    }
    for (const side of [-1, 1]) {
      const r = Ride.route(f, side);
      const tint = r.high ? gold : cyan;
      const z = f.start;
      const label = bridge && f.id===1 ? (r.high ? 'ROOF JUMP' : 'TUNNEL') : r.name.toUpperCase();
      // Keep the aerial corridor clear above the approach jump.
      box(side * 11.5, z, 2.1, 0.26, 4.5, 0.26, navy);
      box(side * 14.85, z, 4.22, 7.49, 0.19, 0.26, tint, 0, solid);
      sign(
        side < 0 ? '← ' + label : label + ' →',
        side * 14.85,
        z - 0.24,
        3.48,
        7.5,
        1.44,
        r.high ? '#ffd649' : '#60ffff'
      );
      for (let i = 0; i < 3; i++) {
        const at = z - 14 + 3 * i;
        const x = side * (2.32 + i * 1.17);
        for (const d of [-1, 1]) {
          const k = side * 0.64;
          quad(
            at,
            path(x, at + 1, 0.07),
            path(x + k + d * 1.13, at, 0.07),
            path(x + k + d * 1.13, at + 0.54, 0.07),
            path(x, at + 1.54, 0.07),
            tint
          );
        }
      }
    }
    gateMarkers(f.gates, false);
  }
  const cutback = Ride.courses[Ride.course].cutback;
  if (cutback.railZ < endZ) gateMarkers(cutback.gates, true);
  function gateMarkers(gates, technical) {
    const tint = technical ? violet : cyan;
    const half = Ride.gateWidth;
    for (const { x, z } of gates) {
      for (const d of [-1, 1]) {
        const u = x + half * d;
        box(u, z, 1.75, 0.13, 3.5, 0.17, navy);
        box(u, z, 2.63, 0.24, 1.73, 0.24, tint, 0, solid);
        box(u + 0.32 * d, z, 2.87, 0.64, 1.2, 0.08, technical ? 0x5710b0 : 0x0754ee, 0, solid);
        for (let i = 0; i < 3; i++)
          box(u + 0.33 * d, z - 0.057, 2.5 + i * 0.29, 0.52, 0.12, 0.06, white, -0.44 * d, solid);
      }
      for (let i = 0; i < 2; i++) {
        const a = z - i * 0.65;
        // The narrow gold stripe matches the physics width. Both gate
        // types retain a full-width threshold for the forgiving line.
        const w = i && !technical ? Ride.apexWidth : half;
        quad(z, path(x-w,a,.09), path(x+w,a,.09),
          path(x+w,a+.34,.09), path(x-w,a+.34,.09), i && !technical ? gold : tint);
      }
    }
  }
  if (!shot) {
    for (const side of [-1, 1]) {
      box(side*10.2, 10, 2.4, .56, 5.4, .64, navy);
      box(side*10.2, 9.65, 2.45, .25, 4.55, .07, cyan, 0, solid);
      box(side*6.8, 10, 4.86, 6.75, .64, .4, navy);
      box(side*6.8, 9.76, 4.86, 6.75, .09, .1, cyan, 0, solid);
    }
    sign('PEAKSHREDX', 0, 9.65, 4.86, 7.2, 1.09, '#061633', '#e4ff25');
  }
  // The old overhead gantry crossed the new landing arc.
  if (trail.finale.start < endZ) sign(trail.finale.name.toUpperCase(), 8.3, trail.finale.start - 13, 2.72, 5.6, 1.2);
  if (trail.bowl.start < endZ) sign(trail.bowl.name.toUpperCase(), -8.2, trail.bowl.start - 12, 2.7, 5.6, 1.2);
  if (864 < endZ) sign('← SKYLINE  98 KM/H', -7.4, 864, 2.64, 6.8, 1.32, '#ffce00');
  for (const [z, title] of [
    [555, trail.lines[1].name.toUpperCase()],
    [1148, trail.lines[2].name.toUpperCase()],
    [Ride.length, 'FINISH']
  ]) {
    if (z > endZ) continue;
    const span = z === 1148 ? 12.5 : 10.94;
    const beamWidth = Ride.spread(span,z);
    const accent = z === 555 ? cyan : lime;
    for (const d of [-1, 1]) {
      box(d * span, z, 5, 0.75, 10, 1.09, navy);
      box(d * span, z, 1.84, 1, 3.68, 1.4, accent);
      for (let i = 0; i < 4; i++) box(d * span, z - 0.51, 4.64 + i * 0.89, 0.8, 0.3, 0.18, accent, 0, solid);
    }
    box(0, z, 9.9, 2 * beamWidth + 0.76, 2.74, 1.07, navy);
    sign(title, 0, z - 0.55, 9.91, 15.8, 2.69, z === 555 ? '#44ffff' : '#e3ff18');
    for (const d of [-1, 1])
      for (let i = 0; i < 3; i++)
        box(d * (8.39 + 0.84 * i), z - 0.6, 9.9 + 0.23 * i, 0.34, 2.28 - 0.46 * i, 0.1, accent, 0, solid);
  }
  // Receding ridge silhouettes below each lip. The changing spacing,
  // scale and snow caps give the landing a depth reference from above.
  if (endZ > trail.park.start) for (const drop of trail.park.drops) {
    for (let i=0; i<6; i++) for (const side of [-1,1]) {
      const at = drop.start + 24 + i*17;
      const x = side*(37 + 8*Math.sin(i*2.1+side)), height = .6*drop.drop + 10 + i*1.3;
      if (city || canyon || storm) landmark(x,at,height);
      else {
        const q = quaternion.setFromEuler(angles.set(.08, i*1.39, side*.1));
        const p = path(x,at,height*.25);
        prop(at,cliff,p,12,height,11,talgar ? 0x394775 : 0x516387,q);
        p.y += height*.36;
        prop(at,cliff,p,10,height*.31,9.5,white,q);
      }
    }
  }
  // Build each roof into the same culled strips as the snow. A horizontal
  // roof references one sill, even where the piles straddle a steep drop.
  for (const o of trail.park.objects) {
    if (o.kind !== 'roof' || o.z > endZ) continue;
    const base = path(o.x, o.z).y;
    const vertex = ([x,z,y]) => new V(mid(z)+Ride.spread(x,z), base+y-.072*(z-o.z), -z);
    Festival.facade(Ride.course, o, (tint,a,b,c,d) => {
      quad(o.z, vertex(a), vertex(b), vertex(c), vertex(d), tint);
    });
  }
  if (endZ > trail.park.start) {
    sign(trail.park.extension.name.toUpperCase(), 8, trail.park.extension.start-12, 2.7, 7.2, 1.25);
    sign(trail.park.name.toUpperCase(), 8, trail.park.start-12, 2.7, 6.3, 1.25);
    for (const d of trail.park.drops) {
      if (d.start > endZ) continue;
      sign(d.drop + ' M DROP', Math.sign(d.x)*9, d.start-16, 3.5, 4.8, 1.22, '#fe6c43');
    }
  }
  for (const f of Ride.features) {
    const { x, z, end, w } = f;
    if (z > endZ) continue;
    if (f.type === 'rail') {
      const express = f === Ride.skyline;
      const twin = f.shape === 'twin', wide = (f.shape === 'box' || f.kicker);
      const width = f.airOnly ? .9 : express ? 1.39 : wide ? 1.24 : twin ? 0.29 : 0.54;
      const trim = f.airOnly || express ? gold : f.shape === 'snake' ? violet : f.shape === 'kink' ? orange : pink;
      const top = (d, dx = 0) => path(Ride.railX(f, d) + dx, d, Ride.railHeight(f, d) - 0.12);
      for (let i = z; i < end; i += 2) {
        const next = Math.min(i + 2, end);
        const pop = Ride.popBand(f,i+1) || (f.kicker && i+1>=end-9);
        const swap = i+1 >= f.switchAt && i+1 < f.switchEnd;
        const mark = (i < f.switchAt && next >= f.switchAt) || (i < f.switchEnd && next >= f.switchEnd);
        for (const dx of twin ? [-0.36, 0.36] : [0]) {
          const a = top(i, dx), b = top(next, dx);
          beam(i, a, b, width, 0.25, navy);
          beam(i, a.add(new V(0, 0.09, 0)), b.add(new V(0, 0.09, 0)), width * (swap ? 1.1 : .91), 0.13, pop || f.receiver ? gold : mark ? white : swap ? cyan : trim, solid);
          // Polished edge runs continuously along each bank and kink.
          // Welds sit at support intervals, outside the painted pop zone.
          if (!wide) {
            const edge = -.28*width;
            const u = top(i,dx+edge), v = top(next,dx+edge);
            u.y+=.164; v.y+=.164;
            beam(i,u,v,width*.136,.017,mark ? navy : 0xe0f8ff,solid);
          }
          if (pop && (i-z)%4===0) {
            const tip = top(next,dx);
            tip.y += .21;
            for (const side of [-1,1]) {
              const base = top(i,dx+.29*side);
              base.y += .21;
              beam(i,base,tip,.136,.054,navy,solid);
            }
          }
          if (wide) for (const d of [-0.47, 0.47])
            beam(i, a.clone().add(new V(d, 0.065, 0)), b.clone().add(new V(d, 0.065, 0)), 0.075, 0.03, white, solid);
        }
        if (twin && (i - z) % 4 === 0)
          box(Ride.railX(f, i), i, Ride.railHeight(f, i) - 0.26, 1.02, 0.13, 0.17, navy);
        if (f.airOnly && (i-z)%16 === 0) {
          const mast = Math.sign(x) * 11.8, height = Ride.railHeight(f,i);
          const anchor = path(mast,i,height-.52);
          beam(i,path(mast,i,-.7),anchor,.29,.29,navy);
          beam(i,anchor,top(i),.135,.135,cyan,solid);
          box(mast,i,height-.6,.41,.82,.41,gold,0,solid);
        } else if (!f.airOnly && (i - z) % 4 === 0) {
          const post=Ride.railX(f,i), height=Ride.railHeight(f,i);
          box(post,i,height/2,.22,height,.22,navy);
          box(post,i,.066,.63,.135,.54,0x2e456d);
          box(post,i,.17,.28,.096,.28,swap ? cyan : trim,0,solid);
        }
      }
      if (express) {
        sign('EXPRESS', x, z + 6, 4.3, 5.3, 1.13, '#ffcc00');
        for (const d of [-1, 1]) box(x + 2.68 * d, z + 6, 2.4, 0.128, 4.8, 0.16, gold);
      }
      continue;
    }
    const pad = f.type === 'pad';
    const trim = bridge && z>=bridge.start && z<bridge.end && !pad ? gold : f.sky ? pink : f.wire ? gold : f.gap ? orange : f.secret ? violet : f.shape === 'bank' ? gold : f.shape === 'kicker' ? cyan : lime;
    const arrows = f.run ? 2 : pad ? 3 : f.shape === 'table' ? 2 : f.sky ? 4 : 3;
    const p = (u, d, h = 0) => path(x + u * w, z + d, h + 0.049 + (pad ? 0 : Ride.rampHeight(f, z + d, x + u * w)));
    const stops = pad ? [-1, -.5, 0, .5, 1] : f.stops;
    const deckInk = color(pad ? 0x0062ff : f.run ? (dunes ? 0xffdfa4 : 0x68caff) : f.sky ? 0xffb2d9 : f.wire ? 0xffcf62 : f.gap ? 0xffbb87 : f.secret ? 0xd6baff : 0xbad9fe);
    const skin = (u,d) => {
      const v = p(u,d), rise = d/(end-z);
      // Bank and lip shading follows the exact same samples as collision.
      const inset = .26*Math.abs(u)**3+.14*(1-rise)+.055*(1+u);
      v.tint = deckInk.clone().lerp(color(pad ? navy : lightKey.shade),inset);
      if (!pad) v.tint.lerp(color(white),.24*rise**3);
      if (f.run) {
        const gleam=.5+.5*Math.sin(u*18+rise*3);
        v.tint.lerp(color(white),.12*gleam+.24*rise);
      }
      return v;
    };
    for (let i = 0; i < end - z; i += 2) {
      for (let j = 1; j < stops.length; j++) {
        const left = stops[j-1], right = stops[j];
        quad(
          z,
          skin(left,i), skin(right,i), skin(right,i+2), skin(left,i+2), deckInk
        );
      }
      for (const d of [-1, 1]) {
        quad(
          z,
          p(d, i, 0.01),
          p(0.85 * d, i, 0.01),
          p(0.85 * d, i + 2, 0.01),
          p(d, i + 2, 0.01),
          pad ? cyan : f.sky ? 0xb41667 : navy
        );
        quad(
          z,
          p(d, i, 0.022),
          p((i % 4 ? 0.916 : 0.81) * d, i, 0.022),
          p((i % 4 ? 0.916 : 0.81) * d, i + 0.61, 0.022),
          p(d, i + 0.61, 0.022),
          pad ? white : trim
        );
        if (!pad) {
          const foot = j => path(x+w*d,z+j,-.04);
          quad(z,p(d,i),p(d,i+2),foot(i+2),foot(i),navy);
          // A lit leading edge, paired panel seams and triangular braces
          // make the rising shoulder legible even from the adjacent lane.
          quad(z,p(d*.826,i,.019),p(d*.85,i,.019),p(d*.85,i+2,.019),p(d*.826,i+2,.019),white);
          if (i>=2) {
            const low=foot(i), high=p(d,i+2);
            beam(z+i,low,high,.105,.116,0x5978a6);
            beam(z+i,foot(i+2),high,.13,.119,0x304a73);
          }
          if (i%4===0) {
            quad(z,p(d*.688,i,.021),p(d*.752,i,.021),p(d*.752,i+.38,.021),p(d*.688,i+.38,.021),navy);
            quad(z,p(d*.705,i+.05,.023),p(d*.738,i+.05,.023),p(d*.738,i+.22,.023),p(d*.705,i+.22,.023),trim);
          }
        }
      }
    }
    for (const d of [-1, 1]) {
      if (!pad) {
        if (f.run) {
          const lip=end-z;
          // The last coloured band marks the actual release window.
          for (let j=1;j<stops.length && d===1;j++) {
            const a=stops[j-1], b=stops[j];
            quad(z,p(a,lip-2.7,.088),p(b,lip-2.7,.088),p(b,lip-2.38,.088),p(a,lip-2.38,.088),white);
            quad(z,p(a,lip-.48,.09),p(b,lip-.48,.09),p(b,lip,.09),p(a,lip,.09),raceInk);
          }
        }
        const height = Ride.rampHeight(f, end, x + d * w) + (f.sky ? 2.25 : 1.24);
        box(x + w * d, end, height / 2, 0.13, height, 0.13, navy);
        box(x + w * d, end, height, 0.21, 0.76, 0.21, trim, 0, solid);
        if (f.sky) box(x + (w + 0.37) * d, end, height - 0.33, 0.66, 1.41, 0.12, trim, 0, solid);
      }
      for (let i = 0; i < arrows; i++) {
        const q = ((i + 0.2) * (end - z)) / (arrows + 0.5);
        // Split the inlay at the shoulder so it cannot disappear into
        // the flat centre of a flight deck as the ramp rises.
        let outer = .61;
        for (let j = stops.length-1; j >= (stops.length-1)/2; j--) {
          const inner = stops[j];
          if (inner >= outer) continue;
          const a = q + 1.21*(1 - outer/.61), b = q + 1.21*(1 - inner/.61);
          quad(z, p(d*outer, a, .04), p(d*inner, b, .04),
            p(d*inner, b+.85, .04), p(d*outer, a+.85, .04), pad ? white : navy);
          if (!pad) quad(z,p(d*outer,a+.72,.05),p(d*inner,b+.72,.05),
            p(d*inner,b+.83,.05),p(d*outer,a+.83,.05),trim);
          outer = inner;
        }
      }
    }
    if (!pad) for (let j = 1; j < stops.length; j++) {
      const left = stops[j-1], right = stops[j];
      const lip = end-z;
      quad(z, path(x+left*w,end,-.04),path(x+right*w,end,-.04),p(right,lip),p(left,lip),navy);
      quad(z, p(left, lip-.68, .04), p(right, lip-.68, .04), p(right, lip, .04), p(left, lip, .04), trim);
    }
  }
  // These inlaid landing marks are baked into the existing scenery strips.
  // Double chevrons mark speed. Open diamonds mark the style line.
  for (const mark of Ride.laneMarks()) {
    const { z, x, side } = mark;
    if (z > endZ) continue;
    const p = (dx, dz, h) => path(x + dx, z + dz, h);
    for (const d of [-1, 1]) {
      const end = side < 0 ? 1 : -1;
      for (const [h, width, ink] of [[0.095, 1.5, navy], [0.13, 0.84, side < 0 ? cyan : lime]]) {
        for (const k of [0, 2.6]) {
          const tip = k ? k + 1.9 : end * 1.9;
          quad(z, p(d * 1.7, k - width/2, h), p(0, tip - width/2, h),
            p(0, tip + width/2, h), p(d * 1.7, k + width/2, h), ink);
        }
      }
    }
  }
  const hoopGeometry = new T.TorusGeometry(2.36, 0.17, 8, 36);
  const hoopPaint = new T.MeshBasicMaterial({ color: gold });
  if (!shot) for (const r of Ride.rings) {
    const hoop = new T.Mesh(hoopGeometry, hoopPaint);
    hoop.position.copy(path(r.x, r.z, r.y));
    const chunk = strip(r.z);
    chunk.g.add(hoop);
    const badge = sign('2×', r.x, r.z, r.y + (r.sky ? 3.1 : 0), 2.0, 1.16, '#ffdf00');
    (chunk.rings ??= []).push({hoop, badge, r});
  }
  const orderedChunks = [...chunks.values()].sort((a,b) => a.start-b.start);
  // Keep a moving window even on a replay seek, where the cursor may jump
  // several kilometres. Signs, rings and shadow receivers use this same cut.
  function firstAfter(list, rear) {
    let lo=0, hi=list.length;
    while (lo<hi) {
      const i=(lo+hi)>>>1;
      if (list[i].start+64 <= rear) lo=i+1;
      else hi=i;
    }
    return lo;
  }
  let beginStrip=0, endStrip=0;
  function showStrips(rear,z,style) {
    const begin=firstAfter(orderedChunks,rear);
    const far=z+scene.fog.far;
    let end=begin;
    while (end<orderedChunks.length && orderedChunks[end].start<far+14) end++;
    for(let i=beginStrip;i<endStrip;i++)
      if(i<begin || i>=end) orderedChunks[i].g.visible=false;
    for(let i=begin;i<end;i++) {
      const {g,rings}=orderedChunks[i];
      g.visible=true;
      if(rings) for(const {hoop,badge,r} of rings) {
        hoop.visible=style && r.z>z-1 && r.z<far;
        badge.visible=hoop.visible && (!r.sky || r.z-z>9);
      }
    }
    beginStrip=begin;
    endStrip=end;
  }
  // Each strip can wrap around a bend, with most of its trees, bridgework
  // and walls outside the camera. Keep the static vertices on the GPU.
  // Trim only the invisible ends of a draw, keeping all buffers resident.
  // Signed distance padding covers rounding from world doubles to Float32.
  function spanBounds(positions, indices, first, end) {
    const box = new T.Box3();
    for (let i = first; i < end; i++)
      box.expandByPoint(point.fromArray(positions, indices[i] * 3));
    return box.expandByScalar(.04);
  }
  const sceneryRuns = [];
  for (const mat of [solid, lit]) {
    // Allocate once, retaining one draw range per visible span. WebGL 2
    // reserves the maximum index of each integer type for primitive restart.
    let vertices = 0, indexCount = 0;
    for (const { batches } of orderedChunks) {
      const data = batches.get(mat);
      if (!data) continue;
      vertices += data.positions.length / 3;
      indexCount += data.indices.length;
    }
    const positions = new Float32Array(vertices * 3),
      // Unsigned normalized RGB keeps dark linear-light shades intact
      // at half the original colour stream size. Positions stay float.
      colors = new T.Uint16BufferAttribute(vertices * 3, 3, true),
      stone = mat===lit && strata ? new Uint8Array(vertices) : null,
      indices = vertices > 65535 ? new Uint32Array(indexCount) : new Uint16Array(indexCount),
      ranges = [];
    let offset = 0, first = 0;
    for (const { start, batches } of orderedChunks) {
      const data = batches.get(mat);
      if (!data) continue;
      const end = first + data.indices.length;
      positions.set(data.positions, offset * 3);
      if (stone && data.rock)
        for (let i=0;i<data.rock.length;i+=2)
          stone.fill(1, offset+data.rock[i], offset+data.rock[i+1]);
      for (let i = 0; i < data.colors.length; i++)
        colors.array[offset * 3 + i] = Math.round(65535 * clamp(data.colors[i], 0, 1));
      for (let j = 0; j < data.indices.length; j++) indices[first + j] = offset + data.indices[j];
      // Up to 48 faces per box. A face can straddle a strip boundary.
      const spans = [], size = 48 * 3;
      for (let from = first; from < end; from += size) {
        const to = Math.min(from + size, end);
        spans.push({ from, to, box: spanBounds(positions, indices, from, to) });
      }
      ranges.push({ start, spans });
      first = end;
      offset += data.positions.length / 3;
      batches.delete(mat);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.BufferAttribute(positions, 3));
    geometry.setAttribute('color', colors);
    if (stone) geometry.setAttribute('stone', new T.BufferAttribute(stone,1));
    geometry.setIndex(new T.BufferAttribute(indices, 1));
    const mesh = new T.Mesh(geometry, mat);
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.name = mat === solid ? 'Course markings' : 'Mountain scenery';
    mesh.renderOrder = 1;
    scene.add(mesh);
    sceneryRuns.push({ mesh, ranges });
  }
  const clearView=chaseClearance(T,sceneryRuns,firstAfter);
  const targetChest=new V();
  function showScenery(z, rear) {
    for (const { mesh, ranges } of sceneryRuns) {
      const begin = firstAfter(ranges, rear);
      let end = begin;
      while (end < ranges.length && ranges[end].start < z + scene.fog.far + 14) end++;
      let first = -1, last = 0;
      for (let i = begin; first < 0 && i < end; i++) {
        for (const span of ranges[i].spans) {
          if (!frustum.intersectsBox(span.box)) continue;
          first = span.from;
          break;
        }
      }
      mesh.visible = first >= 0;
      if (!mesh.visible) continue;
      for (let i = end - 1; !last && i >= begin; i--) {
        const spans = ranges[i].spans;
        for (let j = spans.length - 1; j >= 0; j--) {
          if (!frustum.intersectsBox(spans[j].box)) continue;
          last = spans[j].to;
          break;
        }
      }
      mesh.geometry.setDrawRange(first, last - first);
    }
  }
  // Partition the original snow indices once. A tile can receive a visible
  // shadow only if it touches both the camera and the sun's orthographic
  // volume. Bounds include every vertex, including banked edges and gaps.
  const sunOffset = new V(-9, 16, 6);
  const sunU = new V().crossVectors(sun.up, sunOffset).normalize();
  const sunV = new V().crossVectors(sunOffset, sunU).normalize();
  function shadowTiles(geo) {
    const positions = geo.attributes.position, point = new V();
    const tiles = [], columns = [0, 3, 7, 11, 14, 17, 21, 25, stride - 1];
    const rows = positions.count / stride - 1;
    for (let y = 0; y < rows; y += 2) {
      const last = Math.min(y + 2, rows);
      for (let j = 1; j < columns.length; j++) {
        const x0 = columns[j - 1], x1 = columns[j], box = new T.Box3();
        let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
        for (let r = y; r <= last; r++)
          for (let x = x0; x <= x1; x++) {
            box.expandByPoint(point.fromBufferAttribute(positions, r * stride + x));
            const u = point.dot(sunU), v = point.dot(sunV);
            u0 = Math.min(u0, u);
            u1 = Math.max(u1, u);
            v0 = Math.min(v0, v);
            v1 = Math.max(v1, v);
          }
        const first = (y * (stride - 1) + x0) * 6, size = (x1 - x0) * 6;
        // Store offsets instead of retaining two typed-array views and
        // a JS array for every shadow tile on the mountain.
        tiles.push({ box: box.expandByScalar(0.12), first, size, rows: last - y, u0, u1, v0, v1 });
      }
    }
    return tiles;
  }
  for (const part of orderedChunks) {
    const { g, batches } = part;
    for (const [mat, data] of batches) {
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(data.positions, 3));
      geo.setAttribute('color', new T.BufferAttribute(data.colors, 3));
      if (data.frost) geo.setAttribute('frost',new T.BufferAttribute(data.frost,4,true));
      geo.setAttribute('uv', new T.BufferAttribute(data.uvs, 2));
      geo.setIndex(new T.BufferAttribute(data.indices, 1));
      // Flat-shaded landmarks derive their face normals in the shader.
      geo.computeBoundingSphere();
      const section = new T.Mesh(geo, mat);
      // The snow is opaque and typically fills most of the display. Depth
      // test it against the opaque field first to skip obscured texture taps.
      section.renderOrder = mat === snowMaterial ? 2 : 1;
      g.add(section);
      if (mat === snowMaterial) {
        // Share vertex buffers. Only the compact receiver index changes.
        const receiver = new T.BufferGeometry();
        receiver.setAttribute('position', geo.attributes.position);
        receiver.setIndex(new T.BufferAttribute(new Uint16Array(geo.index.count), 1).setUsage(T.DynamicDrawUsage));
        part.snow = section;
        part.tiles = shadowTiles(geo);
        part.source = geo.index.array;
        part.receivers = new Array(part.tiles.length);
        receiver.boundingSphere = geo.boundingSphere;
        const shade = new T.Mesh(receiver, shadows);
        shade.receiveShadow = true;
        part.shade = shade;
        g.add(shade);
      }
    }
    g.visible = false;
    g.updateMatrixWorld(true);
    g.traverse((node) => {
      node.matrixAutoUpdate = false;
      node.matrixWorldAutoUpdate = false;
    });
    batches.clear();
  }
  const makeRider = riderFactory(T, scene, !shot, false, driver);
  // One extra pose is drawn translucently, outside the physics and AI lists.
  const ghostMaterial = new T.MeshBasicMaterial({
    color: 0x26fbff,
    transparent: true,
    opacity: 0.32,
    depthWrite: false
  });
  // A time trial draws at most one ghost, and most races have none.
  const ghosts = [];
  let updateGhosts;
  function ghostFor(id) {
    if (ghosts[0]?.id === id || !Ride.roster.ids.includes(id)) return;
    updateGhosts?.dispose();
    ghosts[0]?.releasePrints();
    const model = makeRider(id, undefined, true);
    model.root.traverse((part) => {
      if (part.isMesh) {
        part.material = ghostMaterial;
        part.castShadow = false;
      }
    });
    ghosts[0] = { id, ...model };
    updateGhosts = batchRiders(T, scene, ghosts);
  }
  const bestTag = sign('BEST', 0, 0, 0, 1, 1, '#021534', '#35f9ff');
  const rivalTag = sign('RIVAL', 0, 0, 0, 1, 1, '#071831', '#c5ff14');
  const paceTag = sign('PACER', 0, 0, 0, 1, 1, '#071831', '#ffca39');
  scene.add(bestTag, rivalTag, paceTag);
  const nightLights = new T.Group();
  scene.add(nightLights);
  const halo = texture(64, 64, (c) => {
    const gradient = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(0.18, '#83f8ff9a');
    gradient.addColorStop(1, '#56bbff00');
    c.fillStyle = gradient;
    c.fillRect(0, 0, 64, 64);
  });
  // Additive, camera-facing lamps commute, so a single instanced plane
  // preserves the original halo texture and avoids 16 separate draws.
  const lamps = new T.InstancedMesh(
    new T.PlaneGeometry(5, 5),
    new T.MeshBasicMaterial({
      map: halo,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending
    }),
    16
  );
  lamps.frustumCulled = false;
  lamps.instanceMatrix.setUsage(T.DynamicDrawUsage);
  nightLights.add(lamps);
  const spot = new T.PointLight(0x42f6ff, 5, 8);
  nightLights.add(spot);
  const rimLight = new T.DirectionalLight(0x709aff, 1.45);
  rimLight.position.set(1, 1, -3);
  nightLights.add(rimLight);
  const contact = texture(128, 128, (c) => {
    const grad = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, '#172b5fbc');
    grad.addColorStop(1, '#436cb700');
    c.fillStyle = grad;
    c.fillRect(0, 0, 128, 128);
  });
  // Compact visible quads into a fixed-size buffer. One draw for all soft
  // contacts (per-vertex alpha) and one for all billboards (one name atlas).
  const labelBoxes = [], viewTag = new V();
  const crew = lineup.map(({ id, model, gear }) => ({ id, ...makeRider(model || id, gear) }));
  const names = texture(384, 144 * crew.length, (c) => {
    for (let i = 1; i < crew.length; i++) {
      c.save();
      c.translate(0, i * 144);
      FieldPrint.sign(c, 384, 144, crew[i].id, '#ffffff', '#071935');
      c.restore();
    }
  });
  function quads(map, shadow) {
    const geom = new T.BufferGeometry(),
      n = crew.length * 4;
    const pos = new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage);
    const uv = new T.BufferAttribute(new Float32Array(n * 2), 2).setUsage(T.DynamicDrawUsage);
    const colors = new T.BufferAttribute(new Float32Array(n * 4).fill(1), 4).setUsage(T.DynamicDrawUsage);
    const indices = [];
    for (let i = 0; i < n; i += 4) indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
    geom.setAttribute('position', pos);
    geom.setAttribute('uv', uv);
    if (shadow) geom.setAttribute('color', colors);
    geom.setIndex(indices);
    const mesh = new T.Mesh(
      geom,
      new T.MeshBasicMaterial({
        map,
        transparent: shadow,
        vertexColors: shadow,
        depthWrite: !shadow,
        side: shadow ? T.DoubleSide : T.FrontSide,
        forceSinglePass: true
      })
    );
    mesh.frustumCulled = false;
    mesh.name = shadow ? 'Contact shadows' : 'Rider names';
    scene.add(mesh);
    let count = 0;
    const corner = new V();
    return {
      add(center, rotation, w, h, row = 0, alpha = 1) {
        const height = shadow ? 1 : crew.length;
        for (let j = 0; j < 4; j++) {
          const right = j === 1 || j === 2,
            top = j > 1;
          corner
            .set(w * (right ? 0.5 : -0.5), h * (top ? 0.5 : -0.5), 0)
            .applyQuaternion(rotation)
            .add(center);
          pos.setXYZ(count, corner.x, corner.y, corner.z);
          uv.setXY(count, right ? 1 : 0, 1 - (row + (top ? 0.01 : 0.99)) / height);
          if (shadow) colors.setW(count, alpha);
          count++;
        }
      },
      submit() {
        mesh.visible = !!count;
        if (!count) return;
        geom.setDrawRange(0, count * 1.5);
        upload(pos, count);
        upload(uv, count);
        if (shadow) upload(colors, count);
        count = 0;
      }
    };
  }
  const contacts = quads(contact, true),
    tags = quads(names, false);
  // Leave a short groove behind every grounded board. Sample distance,
  // not frame count, so the shape stays consistent across refresh rates.
  const grooves = (() => {
    const depth = 32, capacity = 64 + (crew.length-1)*depth;
    const pos = new T.BufferAttribute(new Float32Array(capacity * 6 * 3), 3).setUsage(
      T.DynamicDrawUsage
    );
    const colors = new T.BufferAttribute(new Float32Array(capacity * 6 * 4), 4).setUsage(
      T.DynamicDrawUsage
    );
    // Each cross-section is shared by consecutive segments. Disjoint
    // runs start a fresh strip so no triangle ever bridges a jump.
    const geom = new T.BufferGeometry();
    const indices = new T.BufferAttribute(new Uint16Array(capacity * 30), 1).setUsage(T.DynamicDrawUsage);
    geom.setAttribute('position', pos);
    geom.setAttribute('color', colors);
    geom.setIndex(indices);
    const mesh = new T.Mesh(
      geom,
      new T.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        vertexColors: true,
        side: T.DoubleSide,
        forceSinglePass: true,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      })
    );
    mesh.frustumCulled = false;
    scene.add(mesh);
    mesh.name = 'Board tracks';
    for (const rider of crew) {
      rider.history = Array.from({ length: rider === crew[0] ? 64 : depth }, () => ({ p: new V(), left: new V(), right: new V(), time: -Infinity }));
      rider.cursor = 0;
    }
    const dark = color(dunes ? 0x88361d : 0x457ebc),
      light = color(dunes ? 0xffde99 : 0xf1ffff);
    let count = 0;
    // A compacted channel and two raised lips in the same draw. Sampling
    // both edges at contact keeps the track on the surface of banked turns.
    const stops = [0,.16,.26,.74,.84,1];
    function edge(sample, fade) {
      const a = sample.left, b = sample.right;
      for (let i=0;i<6;i++) {
        const k=stops[i], rim=i===1 || i===4, outside=i===0 || i===5;
        const weight = .5 + (i<3 ? -.5 : .5)*sample.bias;
        const rgb = rim ? light : dark;
        const strength = outside ? 0 : rim ? .24+.54*weight : .16+.44*weight;
        // Six vertices give both lips a steep inside face, with a darker
        // compacted floor between them. No extra render or stencil pass.
        const raise = rim ? (.16+.84*weight)*sample.lip*fade : 0;
        pos.setXYZ(count, a.x+(b.x-a.x)*k, a.y+(b.y-a.y)*k+.014+raise, a.z+(b.z-a.z)*k);
        colors.setXYZW(count++,rgb.r,rgb.g,rgb.b,fade * strength * sample.depth);
      }
    }
    return function update(s) {
      count = 0;
      let n = 0;
      const elements = indices.array;
      for (let i = 0; i < crew.length; i++) {
        const rider = crew[i],
          history = rider.history,
          a = rider.state;
        const depth = history.length;
        let q = history[rider.cursor];
        if (s.flyover || s.gateTime || s.time < q.time || s.reduced || !a || a.z < s.z - 2.2 || a.z > s.z + 32) {
          if (q.time !== -Infinity) for (const h of history) h.time = -Infinity;
          continue;
        }
        const grounded = !(a.air || a.rail || a.down || a.h > 0.04);
        if (Math.abs(a.z+q.p.z)>4 || a.z+q.p.z<-.01 || s.time-q.time>.4)
          for (const h of history) h.time = -Infinity;
        if (q.time === -Infinity || a.z + q.p.z > 0.42 || grounded !== q.grounded) {
          const old = q;
          rider.cursor = (rider.cursor + 1) % depth;
          q = history[rider.cursor];
          place(q.p, a.x, a.z);
          q.grounded = grounded;
          Rhythm.cutSnow(a,q);
          // Sweep perpendicular to actual travel, including bends and splits.
          const dx=q.p.x-old.p.x, dz=old.p.z-q.p.z;
          const yaw=old.time>-Infinity && dz>.05 ? Math.atan2(dx,dz) : 0;
          const nx=q.nx=Math.cos(yaw), nz=q.nz=Math.sin(yaw);
          const shift=q.bias*q.w*.35+q.tail;
          const left=shift-q.w, right=shift+q.w;
          q.left.set(q.p.x+nx*left,snowHeight(q.p.x+nx*left,a.z-nz*left,a.x),q.p.z+nz*left);
          q.right.set(q.p.x+nx*right,snowHeight(q.p.x+nx*right,a.z-nz*right,a.x),q.p.z+nz*right);
          if (!Number.isFinite(q.left.y+q.right.y)) {
            q.grounded=false;
            q.left.y=q.right.y=q.p.y;
          }
          q.time = s.time;
        }
        let opacity = 1, continuous = false;
        for (let j = 1; j < depth; j++) {
          const prev = history[(rider.cursor + depth - j) % depth];
          const fade = 1 - (s.time - prev.time) * (i ? 1.12 : .43);
          if (fade <= 0 || -prev.p.z < s.z - (i ? 16 : 42)) break;
          if (q.grounded && prev.grounded && q.p.distanceToSquared(prev.p) < 14) {
            if (!continuous) edge(q,opacity);
            const start = count - 6;
            edge(prev,fade);
            for (let band=0; band<5; band++) {
              const a = start + band;
              elements[n++] = a;
              elements[n++] = a+1;
              elements[n++] = a+6;
              elements[n++] = a+1;
              elements[n++] = a+7;
              elements[n++] = a+6;
            }
            continuous = true;
          } else continuous = false;
          q = prev;
          opacity = fade;
        }
      }
      mesh.visible = !!count;
      if (!count) return;
      geom.setDrawRange(0, n);
      upload(indices, n);
      upload(pos, count);
      upload(colors, count);
    };
  })();
  let updateCrew = batchRiders(T, scene, crew);
  // Batch each kind of moving structure once. The same geometry and memory
  // are reused across the whole descent and every retry.
  const props = new Map();
  const overhead = new Set(['lift','cabin','stone','bridge','metro','airship','kite','balloon']);
  const paint = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
  const placement = new T.Object3D();
  // Prepare each type of landmark before the first camera pass.
  function buildProp(kind) {
    if (props.has(kind)) return;
    const vertices = [],
      indices = [],
      colors = [];
    for (const { color: tint, points } of Festival.models[kind]) {
      const rgb = color(tint);
      const start = vertices.length / 3;
      for (let j = 2; j < points.length; j++) indices.push(start, start + j - 1, start + j);
      for (const point of points) {
        vertices.push(...point);
        colors.push(rgb.r, rgb.g, rgb.b);
      }
    }
    const geom = new T.BufferGeometry();
    geom.setIndex(indices);
    geom.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    geom.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geom.computeBoundingSphere();
    geom.computeBoundingBox();
    // Rotation is about the local origin, not the bounding sphere centre.
    geom.userData.extent = geom.boundingSphere.radius + geom.boundingSphere.center.length();
    const mesh = new T.InstancedMesh(geom, paint, kind === 'wave' ? 96 : 32);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    props.set(kind, mesh);
    scene.add(mesh);
    return mesh;
  }
  // Cheering changes a fan's height and arm angle, never the terrain
  // under their feet. Evaluate each seating position once per course.
  const seats = [new Map(), new Map()];
  function seat(x, z) { seats[+(x > 0)].set(z, path(x, z)); }
  if (shot) Festival.visit(Ride.course, { z: 0, time: 0, reduced: true }, 176, buildProp);
  else Festival.prepare(Ride.course, buildProp, seat);
  // Moving objects bypass the static strips. Suppress a single instance
  // only when its own oriented bounds intersect the short chase segment.
  const propInverse=new T.Matrix4(), propLine=new T.Ray(), propHit=new V(), propEnd=new V();
  let protectView=false;
  function blocksLens(box) {
    propInverse.copy(placement.matrix).invert();
    propLine.origin.copy(camera.position).applyMatrix4(propInverse);
    propEnd.copy(targetChest).applyMatrix4(propInverse);
    propLine.direction.subVectors(propEnd,propLine.origin).normalize();
    return box.containsPoint(propLine.origin) ||
      (propLine.intersectBox(box,propHit) && propLine.origin.distanceToSquared(propHit)<propLine.origin.distanceToSquared(propEnd));
  }
  function scenery(kind, x, z, y, turn = 0, size = 1) {
    const mesh = props.get(kind) ?? buildProp(kind);
    const anchor = (kind === 'wave' || kind.startsWith('fan')) && seats[+(x > 0)].get(z);
    if (anchor) {
      placement.position.copy(anchor);
      placement.position.y += y;
    } else if (kind === 'datePalm' || kind === 'crate' || kind === 'sapling' || kind === 'bumper' || kind === 'shard' ||
        kind === 'beacon' || kind.startsWith('fan') || kind === 'wave' || kind === 'windpost' || kind === 'windsock' ||
        kind === 'lantern' || kind === 'lookout' || kind === 'derrick') place(placement.position, x, z, y);
    else if (Ride.forkAt(z) && !overhead.has(kind))
      place(placement.position,x,z,y);
    else placement.position.set(mid(z) + Ride.spread(x,z), ground(z) + y + Ride.surface(0, z), -z);
    if (!inView(placement.position, mesh.geometry.userData.extent * size)) return;
    placement.rotation.z = turn;
    placement.scale.setScalar(size);
    if (kind === 'stone' || kind === 'bridge' || kind === 'lift') placement.scale.x *= Ride.spread(15,z)/15;
    placement.updateMatrix();
    if (protectView && z < -targetChest.z && z > -camera.position.z-1.5 &&
      (kind==='crate' || kind==='bumper' || kind==='sapling' || kind==='cabin' || kind==='shard') &&
      blocksLens(mesh.geometry.boundingBox)) return;
    mesh.setMatrixAt(mesh.count++, placement.matrix);
  }
  // One two-triangle billboard per flake. The maximum count is fixed at
  // course build time and no meshes or vectors are created during a gust.
  const capacity = storm ? 540 : 180;
  const field = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1));
  const climate = trail.climate;
  const flurries = new T.Mesh(
    field,
    new T.MeshBasicMaterial({ color: climate.tint, transparent: true, opacity: storm ? .66 : .78, depthWrite: false })
  );
  flurries.name = 'Weather';
  flurries.frustumCulled = false;
  scene.add(flurries);
  // A sliding one-metre section of the same centre line used by Ride.
  // All 540 crystals share 36 pairs, including the endpoints needed to
  // interpolate [-2.4, 30.6) at any fractional board position.
  const weatherPath = new Float32Array(36 * 2);
  let weatherStart = NaN;
  const weatherClock = new T.Vector4();
  const weatherParams = new T.Vector3(trail.wind / 3.6, climate.fall, climate.tilt);
  const size = new Float32Array(capacity * 2);
  for (let i = 0; i < capacity; i++) {
    const seed = (i*.618033989)%1;
    const radius = climate.size*(.021 + .071*seed*seed);
    size[i*2] = radius;
    size[i*2+1] = radius*(1+climate.stretch*((i*.3687)%1));
  }
  field.setAttribute('flakeSize', new T.InstancedBufferAttribute(size, 2));
  // Billboard after view transformation. Gust phases are integrated in
  // position, so the velocity never steps at a wrap or on a camera cut.
  flurries.material.onBeforeCompile = (shader) => {
    shader.uniforms.weatherPath = { value: weatherPath };
    shader.uniforms.weatherClock = { value: weatherClock };
    shader.uniforms.weatherParams = { value: weatherParams };
    shader.vertexShader = `
      uniform vec2 weatherPath[36];
      uniform vec4 weatherClock;
      uniform vec3 weatherParams;
      attribute vec2 flakeSize;
      varying vec3 vCrystal;
    ` + shader.vertexShader.replace('#include <begin_vertex>', `
      float i = float(gl_InstanceID);
      // Keep phase in integer centimetres until the final interpolation.
      // Wrapping on the GPU also covers retries, seeks and density changes.
      float z = weatherClock.w;
      float phaseZ = float((gl_InstanceID * 1719) % 3300) * .01;
      float at = mod(phaseZ - mod(z,33.),33.) + z - 2.4;
      float sampleZ = at - floor(z) + 3.;
      int j = int(floor(sampleZ));
      vec3 flakeOrigin = vec3(mix(weatherPath[j],weatherPath[j+1],fract(sampleZ)),-at);
      float t = weatherClock.x;
      float seed = fract(i*.7548777);
      float phase = i*2.39996 + t*(.63+seed);
      float gust = .53*sin(.81*t+.09*flakeOrigin.z)+.28*sin(phase);
      float angle = weatherParams.z + .38*gust + .26*cos(phase);
      float drift = weatherParams.x*t*(.45+.39*seed)+gust;
      float fall = weatherParams.y*t*(.52+.83*fract(i*.5731));
      vec2 centre = mod(vec2(i*5.538+drift,i*9.86-fall+.14*cos(phase)),vec2(28.,16.));
      float rim = min(centre.y,16.-centre.y);
      float wrap = smoothstep(0.,1.1,min(rim,min(centre.x,28.-centre.x)));
      ${dunes ? 'centre.y = .18 + .019 * centre.y * centre.y + .17 * sin(phase);' :
        everest ? 'if (seed < .55) centre.y = .32 + .012*centre.y*centre.y + .2*sin(phase);' :
        canyon ? 'centre.y = .6 + .42*centre.y + .31*cos(phase);' : ''}
      ${city || talgar ? 'angle += .47*sin(t*1.7 + phase);' : ''}
      vec3 transformed = vec3(centre + weatherClock.yz - vec2(14.,0.),0.) + flakeOrigin;
    `).replace('#include <project_vertex>', `
      vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.);
      float depth = -mvPosition.z;
      float fade = smoothstep(.8,3.1,depth)*(1.-smoothstep(23.,30.,depth));
      vCrystal = vec3(position.xy*2., fade*wrap*(.78+.22*sin(phase*2.)));
      if (fade == 0.) {
        gl_Position = vec4(2.,2.,2.,1.);
        return;
      }
      float c = cos(angle), sn = sin(angle);
      mvPosition.xy += mat2(c,sn,-sn,c) * (position.xy*flakeSize);
      gl_Position = projectionMatrix * mvPosition;
    `);
    shader.fragmentShader = 'varying vec3 vCrystal;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>', `
        #include <color_fragment>
        float dist2 = dot(vCrystal.xy,vCrystal.xy);
        float halo = 1.-smoothstep(.04,1.,dist2);
        float core = 1.-smoothstep(.01,.39,dist2);
        diffuseColor.a *= vCrystal.z * (.44*halo+.56*core);
        ${city ? 'diffuseColor.rgb *= mix(vec3(.54,.91,1.),vec3(1.,.48,.8),core);' :
          talgar ? 'diffuseColor.rgb += vec3(.32,.26,.08)*core;' : ''}
      `);
  };
  function moveWeather(s, z) {
    if (!field.instanceCount) return;
    weatherClock.set(s.time, Ride.offset(s.x, z)+Ride.spread(s.x,z)-s.x, Ride.surface(s.x, z) + (dunes ? 0 : s.h * 0.5), z);
    const start = Math.floor(z) - 3;
    if (weatherStart === start) return;
    const shift = start - weatherStart;
    const keep = shift > 0 && shift < 36 ? 36 - shift : 0;
    if (keep) weatherPath.copyWithin(0, shift * 2);
    for (let i = keep; i < 36; ++i) {
      weatherPath[2*i] = mid(start + i);
      weatherPath[2*i+1] = ground(start + i);
    }
    weatherStart = start;
  }
  const spray = new T.InstancedMesh(new T.OctahedronGeometry(.72), new T.MeshBasicMaterial(), 154);
  spray.name = 'Snow spray';
  spray.frustumCulled = false;
  scene.add(spray);
  const spark = new T.Object3D(), particleAngles = new T.Euler();
  // One soft sprite sheet and one shared ribbon buffer. No meshes,
  // textures or particle objects are created during a turn or a landing.
  const mistMap = texture(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.43, '#ffffff98');
    g.addColorStop(1, '#ffffff00');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });
  const mist = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.36,
      map: mistMap,
      depthWrite: false
    }),
    68
  );
  mist.frustumCulled = false;
  mist.name = 'Snow plume';
  mist.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(mist);
  const rivalSamples = 14;
  const traces = crew.map((_, i) => i ? Rhythm.ribbons(rivalSamples, 72) : Rhythm.ribbons());
  // Two feathered strips, two halves per strip, four spans per half.
  // Reserve 64 vertices in the existing transparent batch. No extra pass.
  const wakeSteps = 4;
  const vertexCount = 4 * (4 * wakeSteps + Rhythm.trailSamples * 4 + (crew.length - 1) * rivalSamples * 2);
  const streaks = new T.BufferGeometry();
  const trailIndices = [];
  for (let i = 0; i < vertexCount; i += 4) trailIndices.push(i, i+1, i+2, i+2, i+1, i+3);
  streaks.setIndex(trailIndices);
  const strokePos = new T.BufferAttribute(new Float32Array(vertexCount * 3), 3).setUsage(T.DynamicDrawUsage);
  const strokeColor = new T.BufferAttribute(new Float32Array(vertexCount * 4), 4).setUsage(T.DynamicDrawUsage);
  streaks.setAttribute('position', strokePos);
  streaks.setAttribute('color', strokeColor);
  const ribbon = new T.Mesh(
    streaks,
    new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      forceSinglePass: true
    })
  );
  ribbon.name = 'Signature trails';
  ribbon.frustumCulled = false;
  scene.add(ribbon);
  const tipA = new V(),
    tipB = new V();
  let cursor = 0;
  let style = Ride.roster.get(lineup[0].id);
  const edgeTrail = {};
  let origin, rival;
  function section(at, other, tint, fade, w, opacity) {
    // Work relative to the moving rider so a fast boost never pulls
    // a strip through the chase camera.
    strokePos.setXYZ(
      cursor,
      origin.x + at.x + (other.x - at.x) * w,
      origin.y + at.y + (other.y - at.y) * w,
      origin.z + at.z + (other.z - at.z) * w + (1 - fade) * edgeTrail.length
    );
    strokeColor.setXYZW(cursor++, tint.r, tint.g, tint.b, opacity);
  }
  function streak(a, b, fade, head) {
    for (let i = 0; i < 2; i++) {
      const x = i ? a.b : a.a, y = i ? b.b : b.a;
      // Use identical positions and widths for adjoining segments, even
      // when the frame cadence changes during a trick.
      const front = head * Rhythm.pulse(edgeTrail, head, i);
      const back = fade * Rhythm.pulse(edgeTrail, fade, i);
      const alpha = rival ? 0.58 : 0.63 + edgeTrail.power * 0.37;
      const endA = i ? a.a : a.b, endB = i ? b.a : b.b;
      const layers = !rival && edgeTrail.power === 1 ? 2 : 1;
      for (let core = 0; core < layers; core++) {
        const tint = color(core ? 0xffffff : edgeTrail.colors[i]);
        const width = core ? edgeTrail.width * 0.28 : edgeTrail.width;
        const h = Math.min(1, alpha * front), t = Math.min(1, alpha * back);
        section(x, x, tint, head, 0, h);
        section(x, endA, tint, head, width * front, h);
        section(y, y, tint, fade, 0, t);
        section(y, endB, tint, fade, width * back, t);
      }
    }
  }
  const wake = {}, wakePoint = new V();
  function wakeVertex(matrix, tint, side, edge, t) {
    const fade = 1 - t;
    const distance = t * wake.length;
    // The root follows the slope and bank, independent of trick rotations.
    const drift = distance * (-wake.slip + wake.bend*t);
    const gap = .21 + .14*t;
    wakePoint.set(drift + side*gap + edge*wake.width*(1-.68*t), .118+.055*t, .12+distance)
      .applyMatrix4(matrix);
    strokePos.setXYZ(cursor, wakePoint.x, wakePoint.y, wakePoint.z);
    strokeColor.setXYZW(cursor++, tint.r, tint.g, tint.b, edge === 0 ? wake.opacity*fade : 0);
  }
  function boostWake(s, root) {
    if (!root.visible || !Rhythm.boostTrail(s, wake)) return;
    const tint = color(wake.tint);
    for (let side=-1; side<=1; side+=2) for (let edge=-1; edge<1; edge++) {
      for (let i=0; i<wakeSteps; i++) {
        const a=i/wakeSteps, b=(i+1)/wakeSteps;
        wakeVertex(root.matrixWorld,tint,side,edge,a);
        wakeVertex(root.matrixWorld,tint,side,edge+1,a);
        wakeVertex(root.matrixWorld,tint,side,edge,b);
        wakeVertex(root.matrixWorld,tint,side,edge+1,b);
      }
    }
  }
  function boardTrail(s) {
    cursor = 0;
    for (let i = 0; i < crew.length; i++) {
      const { state, root, deck } = crew[i];
      rival = i !== 0;
      const active = !s.reduced && root.visible && state && state.z - s.z < 39 &&
        Rhythm.riderTrail(state, edgeTrail, rival);
      if (active) {
        origin = root.position;
        tipA.set(-0.99, 0.114, 0).applyMatrix4(deck.matrixWorld).sub(origin);
        tipB.set(0.99, 0.114, 0).applyMatrix4(deck.matrixWorld).sub(origin);
      }
      traces[i](s.time, active, tipA, tipB, streak, edgeTrail.duration);
    }
    boostWake(s, crew[0].root);
    ribbon.visible = cursor > 0;
    if (cursor) {
      streaks.setDrawRange(0, cursor / 4 * 6);
      upload(strokePos, cursor);
      upload(strokeColor, cursor);
    }
  }
  // Query the same contact ribbon for flying grains and suspended snow.
  // Sample by emission time, not frame. Each generation retains the edge,
  // surface and sideways impulse it had before the rider changed direction.
  const plume = new V();
  function eject(s,age,fan,d,grain) {
    const rider=crew[0], history=rider.history, n=history.length;
    const at=s.time-age*(grain ? .172 : .238);
    let b=history[rider.cursor];
    for (let j=1;j<n;j++) {
      const a=history[(rider.cursor+n-j)%n];
      if (a.time===-Infinity) return 0;
      if (at>=a.time) {
        if (!a.grounded || !b.grounded || b.time<=a.time) return 0;
        const f=Math.min(1,(at-a.time)/(b.time-a.time));
        const power=a.ejection+(b.ejection-a.ejection)*f;
        const impulse=a.bias+(b.bias-a.bias)*f;
        const push=d*(.08+age*fan*(.32+power*.86))
          -impulse*(a.w*.75+age*(.58+power*1.05)) + a.tail;
        plume.lerpVectors(a.p,b.p,f);
        plume.x+=push*a.nx;
        plume.z+=push*a.nz;
        plume.y+=.068+age*(1-age)*(.36+fan*(grain ? 4.35 : 2.8)*power);
        return power+.001;
      }
      b=a;
    }
    return 0;
  }
  function powderCloud(s) {
    mist.count = 0;
    if (s.reduced || !s.time) {
      mist.visible = false;
      return;
    }
    const since = s.time - s.landingTime;
    const impact = Ride.landingPulse(s);
    const n = quality === 1 ? 24 : quality ? 16 : 10;
    const cut = s.down || s.gateTime || s.flyover ? 0 : n;
    const puff = impact > 0 ? n : 0;
    const tint = dunes ? 0xffb659 : Ride.flood(s.x, s.z) > .55 ? (talgar ? 0xffedce : 0xe3ffff) :
      s.night || talgar || Ride.shade(s.z,s.x) > .5 ? 0xa9caff : white;
    for (let i = 0; i < cut + puff; i++) {
      const burst = i >= cut,
        d = i % 2 ? 1 : -1;
      const seed = ((i*i*17+i*47+13)%101)/101,
        age = burst ? since / 0.38 : (i*.61803 + s.time/.238) % 1;
      const power = burst ? impact*1.52 : eject(s,age,seed,d,false);
      if (power<.054) continue;
      const strength = burst ? power : power*(1-age);
      const spray = !burst && i%3===1;
      const radius = (.34 + age*1.82 + seed*.23)*strength;
      if (burst) {
        place(spark.position,s.landingX+d*(.3+age*(2.4+seed*2.8)),
          s.landingZ+since*s.v*(.51+.4*seed),.08+age*(1-age)*(.7+seed*2.4)*strength);
      } else {
        spark.position.copy(plume);
        if (spray) spark.position.y += age*(1-age)*2.6*strength;
      }
      spark.scale.set(radius*(spray ? .57 : 1.67), radius*(spray ? .26 : 1), 1);
      spark.matrix.compose(spark.position, camera.quaternion, spark.scale);
      mist.setMatrixAt(mist.count, spark.matrix);
      mist.setColorAt(mist.count++, color(burst && s.celebration && i % 5 === 1 ? style.deck : spray ? lightKey.dust : tint));
    }
    const hit=s.branchSnow, age=hit && s.time-hit.time;
    if (hit && age>=0 && age<.67) {
      // Gravity pulls the canopy cap down while the slipstream carries
      // lighter powder forward. Reuse the plume atlas and instance pool.
      for(let j=0;j<20;j++){
        const u=(j*.618)%1, a=age/.67;
        const dx=Math.cos(2.4*j)*(.26+age*3.4)+age*hit.side;
        place(spark.position,hit.x+dx,hit.z+age*(10+u*13),
          Math.max(.09,.95+1.45*u+age*(5*u-9*age)));
        const size=hit.power*(j%3 ? .32+.59*u : 1.54)*(.36+1.3*a)*(1-a*a);
        spark.scale.set(size*1.4,size,1);
        spark.matrix.compose(spark.position, camera.quaternion, spark.scale);
        mist.setMatrixAt(mist.count,spark.matrix);
        mist.setColorAt(mist.count++,color(j%3 && !dunes ? white : tint));
      }
    }
    mist.visible = !!mist.count;
    if (mist.count) {
      upload(mist.instanceMatrix, mist.count);
      upload(mist.instanceColor, mist.count);
    }
  }
  // Additive falloff in one depth-tested pass, using the powder texture.
  const glow = new T.InstancedMesh(mist.geometry, new T.MeshBasicMaterial({
    map: mistMap, transparent:true, depthWrite:false, blending:T.AdditiveBlending, opacity:.54
  }), 9);
  glow.frustumCulled = false;
  glow.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const coreTint = new T.Color();
  glow.name = 'Edge light';
  scene.add(glow);
  // Fix shader variants before the countdown, even when no snow is
  // airborne yet. Color must be present during the program warm-up.
  for (const mesh of [spray, glow, mist]) {
    mesh.setColorAt(0, color(white));
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  }
  // Orbit speed, height, eccentricity and lobes. Reuse the same nine
  // billboards for charge, release and the landing ring.
  const halos = {
    nova:[4.3,.61,.80,2],jett:[-6,.24,1.02,3],mika:[3.6,.82,.68,2],
    rook:[-2.6,.32,1.18,1],vesper:[2.8,.73,.91,1],riff:[6.1,.57,.83,4],
    zen:[-1.9,.18,1.10,2],cosmo:[5,.54,.83,3]
  };
  const spectrum = [0xff319b,0xff8436,0xfff74c,0xA2ff26,0x00ffd3,0x08bdff,0x924aff,0xff58ef];
  function edgeLight(s) {
    glow.count = 0;
    const active = s.air && s.signature && s.special > 0 && s.special < 1;
    const charged = s.superPower >= 100;
    const hold = Math.abs(s.stunt || 0);
    const burst = s.iceTime && !s.air ? clamp(1-(s.time-s.iceAt)/.48,0,1) : 0;
    const landing = !s.air && (burst || s.applause > 1.25);
    const aura = charged || active || landing || hold;
    if (!s.reduced && !s.down && !s.flyover && (aura || s.rail || s.edgeTier)) {
      place(point, s.x, s.z, s.h);
      const n = !aura ? 1 : active && !s.superMove ? 6 : 9;
      const power = active ? Math.sin(Math.PI*s.special)**.55 :
        burst || (landing ? (s.applause-1.25)/.75 : hold && !charged ? .78*hold : .68+.11*Math.sin(s.time*6));
      const profile = halos[s.rider] || halos.nova;
      for (let i=0; i<n; ++i) {
        spark.position.copy(point);
        let r = s.rail ? .98 : .67;
        let tint = s.rail ? 0xffac39 : s.edgeTier===2 ? 0xff8522 : cyan;
        if (aura) {
          const a = 2*pi*i/(n-1) + profile[0]*s.time;
          const span = profile[2]*(landing ? 1+2.4*(1-power) : active ? 1.14 : .94);
          spark.position.y += landing ? .23 : active ? .86 : .59;
          if (i) {
            if (!landing) spark.position.y += profile[1]*Math.sin(a*profile[3]+s.time*1.3);
            spark.position.x += Math.sin(a)*span;
            spark.position.z += Math.cos(a)*span;
          }
          r = power*(i ? landing ? 1.42 : active ? .94 : .47 :
            active ? (s.superMove ? 3.04 : 2.46) : 2.15);
          // Keep the jacket legible in the middle of the pulse. Alternating
          // satellites trace the motion and fade outward on impact.
          if (i) r *= .82+.18*Math.cos(3*a-5*s.time);
          else spark.position.z -= .62;
          tint = s.rider==='cosmo' && i ? spectrum[i-1] : i%2 ? style.color : style.deck;
          if (burst && i%2) tint = s.iceStamp === 3 ? 0xffdc4a : s.iceStamp === 2 ? 0xdf88ff : 0x77faff;
          if (hold && i) spark.position.y += .46*hold*Math.sin(a+s.stunt*3.6);
        } else {
          spark.position.y += .072;
          spark.position.z += .24;
        }
        spark.scale.set(r,aura && !landing ? r : .62*r,1);
        spark.matrix.compose(spark.position, camera.quaternion, spark.scale);
        glow.setMatrixAt(i,spark.matrix);
        // Prime the existing additive fan behind the move, keeping the
        // rider's silhouette visible even against bright ice.
        const hue = color(tint);
        glow.setColorAt(i, active && !i ? coreTint.copy(hue).multiplyScalar(.65) : hue);
        glow.count++;
      }
    }
    glow.visible = !!glow.count;
    if (glow.count) {
      upload(glow.instanceMatrix,glow.count);
      upload(glow.instanceColor,glow.count);
    }
  }
  const panorama = shot ? null : document.getElementById?.('panorama');
  let skyWidth = 0, skyHeight = 0;
  let currentLight = null;
  let quality = 1,
    width = 0,
    height = 0;
  const aim = (a) => Math.atan(trail.sweep * Ride.heading(a.z) + Ride.laneTangent(a.x, a.z));
  const frustum = new T.Frustum(),
    projection = new T.Matrix4(),
    bound = new T.Sphere();
  function inView(center, radius) {
    bound.center.copy(center);
    bound.radius = radius;
    return frustum.intersectsSphere(bound);
  }
  // Only rider rigs cast into this map. Bound each rig in light space,
  // with 12 cm extra for the PCF footprint, bias and rounding. A tile
  // can intersect both frusta yet never receive a single shadow texel.
  const casters = crew.map(() => new T.Vector2());
  let casting = 0;
  function receives(tile) {
    for (let j = 0; j < casting; j++) {
      const { x, y } = casters[j];
      if (tile.u0 <= x + 3.52 && tile.u1 >= x - 3.52 &&
          tile.v0 <= y + 3.52 && tile.v1 >= y - 3.52) return true;
    }
    return false;
  }
  // Offline only the player casts. Crop the 16 m light volume to the
  // 8 m around that rig (radius 3.4 m plus filter margin). Retain the
  // original texel pitch and align both axes to whole texels. The crop
  // follows the board up a lip, clamped inside the original footprint.
  function shadowWindow(s) {
    const { shadow } = sun;
    const half = s.online ? 8 : 4;
    const pitch = 16 / shadowSize;
    const pixels = 2 * half / pitch;
    if (shadow.mapSize.x !== pixels) {
      shadow.map?.dispose();
      shadow.map = null;
      shadow.mapSize.set(pixels, pixels);
    }
    // The light offset is constant. Its horizontal axis is level and
    // the board and light target share the same terrain coordinates.
    const rise = Ride.boardHeight(s) + .06 - s.h * .52;
    const center = s.online ? 0 : clamp(Math.round(rise * sunV.y / pitch) * pitch, -4, 4);
    const cam = shadow.camera;
    if (cam.right === half && cam.top === center + half) return;
    cam.left = -half;
    cam.right = half;
    cam.top = center + half;
    cam.bottom = center - half;
    cam.updateProjectionMatrix();
  }
  function shadowPass(s, z) {
    // Three's ordinary shadow frustum test runs on the entire instanced
    // crowd. During big air the lit volume can miss the visible snow
    // altogether. In that case no mesh samples the map and no pass is due.
    driver.shadowMap.autoUpdate = false;
    if (quality === 1) {
      shadowWindow(s);
      sun.updateMatrixWorld();
      sun.target.updateMatrixWorld();
      sun.shadow.updateMatrices(sun);
    }
    const light = sun.shadow.getFrustum();
    casting = 0;
    for (let i = 0; i < crew.length; i++) {
      const rider = crew[i], id = rider.id;
      const a = !i ? s : s.rivals[i - 1]?.name === id ? s.rivals[i - 1] : s.rivals.find((a) => a.name === id);
      rider.state = a;
      rider.root.visible = !s.flyover && !!a && a.z > z - 2.2 && a.z < z + 100;
      if (!rider.root.visible) continue;
      const center = place(rider.root.position, a.x, a.z, Ride.boardHeight(a) + 0.06);
      bound.center.copy(center);
      bound.radius = 3.4;
      rider.casting = quality === 1 && (!i || s.online) && light.intersectsSphere(bound);
      if (rider.casting) casters[casting++].set(center.dot(sunU), center.dot(sunV));
    }
    for (let i=beginStrip;i<endStrip;i++) {
      const {start, shade, tiles, receivers, source, snow} = orderedChunks[i];
      if (!shade) continue;
      // Trim the fully hidden rows at either end without re-uploading snow.
      // Shared shadow indices continue to address the unmodified vertex grid.
      let first = 0, last = tiles.length - 1;
      while (first <= last && !frustum.intersectsBox(tiles[first].box)) first++;
      while (last >= first && !frustum.intersectsBox(tiles[last].box)) last--;
      snow.visible = first <= last;
      shade.visible = false;
      if (!snow.visible) continue;
      const row = (stride - 1) * 6;
      const from = Math.floor(tiles[first].first / row) * row;
      const to = (Math.floor(tiles[last].first / row) + tiles[last].rows) * row;
      snow.geometry.setDrawRange(from, to - from);
      if (!casting || start >= z + 32) continue;
      const { index } = shade.geometry;
      // The receiver footprint can move without changing the set of tiles.
      // Never overwrite a pending upload with a shorter prefix on a culled frame.
      let count = 0, slot = 0, changed = false;
      for (const tile of tiles) {
        if (!light.intersectsBox(tile.box) || !frustum.intersectsBox(tile.box) || !receives(tile)) continue;
        if (receivers[slot] !== tile) changed = true;
        receivers[slot++] = tile;
        if (!changed) count += tile.rows * tile.size;
        else for (let r = 0; r < tile.rows; r++) {
          const first = tile.first + r * (stride - 1) * 6;
          for (let j = 0; j < tile.size; j++) index.array[count++] = source[first+j];
        }
      }
      receivers[slot] = null;
      if (!count) continue;
      if (changed) upload(index, count);
      shade.geometry.setDrawRange(0, count);
      driver.shadowMap.autoUpdate = shade.visible = true;
    }
  }
  // Six lanes, sixteen parts per lane. Allocate once per course, not per frame.
  const gates = shot ? null : new T.InstancedMesh(cube, new T.MeshBasicMaterial(), 96);
  if (gates) {
    gates.frustumCulled = false;
    gates.setColorAt(0, color(navy));
    scene.add(gates);
  }
  function gateBox(x, z, y, w, h, d, tint) {
    const i = gates.count++;
    gates.setMatrixAt(i, transform.makeScale(w, h, d).setPosition(place(point, x, z, y)));
    gates.setColorAt(i, color(tint));
  }
  let primed = false;
  let timer;
  function draw(s, metrics) {
    const w = width || canvas.clientWidth,
      h = width ? height : canvas.clientHeight;
    if (!w || !h) return;
    if (w !== width || h !== height || currentLight !== s.night) {
      currentLight = s.night;
      nightLights.visible = !!s.night;
      snowMaterial.color.set(
        canyon
          ? s.night
            ? 0xccb2fd
            : 0xffefda
          : city
            ? s.night
              ? 0xc9a0ff
              : 0xe6f2ff
            : s.night
              ? 0x94b6ff
              : 0xffffff
      );
      if (dunes) snowMaterial.color.set(s.night ? 0xd4a3d8 : 0xffffff);
      if (storm) snowMaterial.color.set(s.night ? 0x84abc9 : 0xd8f4ff);
      lit.color.set(s.night ? 0x7599db : 0xffffff);
      width = w;
      height = h;
      const dpr = window.devicePixelRatio || 1;
      const pixelBudget = shot ? (shot.compact ? 650000 : 1920 * 1200)
        : full ? 3840 * 2160 : quality === 1 ? 1580000 : quality ? 874000 : 450000;
      const ratio = Math.min(
        shot ? (shot.compact ? Math.min(2, dpr) : Math.max(2.25, dpr)) : dpr,
        Math.sqrt(pixelBudget / (w * h))
      );
      // setPixelRatio followed by setSize allocates the framebuffer twice.
      if (
        canvas.width !== Math.floor(w * ratio) ||
        canvas.height !== Math.floor(h * ratio) ||
        ratio !== driver.getPixelRatio()
      )
        driver.setDrawingBufferSize(w, h, ratio);
      camera.aspect = w / h;
      if (panorama) {
        // Move a single cached layer. Animating canvas.backgroundPosition
        // repaints the entire sky and the tint on each camera turn.
        const wideSky = storm || talgar || (!s.night && (city || canyon));
        skyWidth = Math.max(1.23 * w, (wideSky ? 2.5 : 1.94) * h);
        skyHeight = Math.ceil(skyWidth / (wideSky ? 3.059 : 2.33));
        lastCover = -1;
        panorama.hidden = false;
        panorama.style.backgroundColor = talgar ? '#354a91' : s.night ? '#132c69' : '#c1e6fd';
        panorama.style.setProperty('--sky-tint', storm ? (s.night ? '#071c48aa' : '#5ea0ae2a') : !s.night ? 'transparent' : canyon ? '#fd541934' : city ? '#842fff32' : 'transparent');
        const image = panorama.firstElementChild;
        // Feather the bottom of the photograph into the haze on high
        // jumps, where the sides of the piste no longer fill the viewport.
        image.style.maskImage = 'linear-gradient(black 74%, transparent 100%)';
        image.style.backgroundSize = '100% 100%';
        image.style.width = skyWidth + 'px';
        image.style.height = skyHeight + 'px';
        image.style.backgroundImage = 'url("' + Ride.sky(Ride.course, s.night) + '")';
      }
    }
    const z = s.z,
      angle = shot ? aim(s) : Math.atan(Ride.sightline(s, trail.sweep)),
      moving = !s.reduced;
    const tunnel = Ride.cavernLight(z,s.x);
    const chute = shot ? 0 : Ride.chuteView(s);
    if (s.night) {
      place(spot.position, s.x, z + 1.2, s.h + 1.35);
      spot.position.x += 1.4;
      spot.intensity = s.boost || s.rush ? 12 : 3;
    }
    scene.fog.color
      .copy(
        color(
          canyon
            ? s.night
              ? 0x915996
              : 0xffc89b
            : city
              ? s.night
                ? 0x6841ae
                : 0xe3b9f9
              : s.night
                ? 0x344f9e
                : 0xcdefff
        )
      )
      .lerp(color(0x604ec5), tunnel * 0.64);
    const weather = Festival.gust(Ride.course, z, s.outing, s.x);
    if (talgar) scene.fog.color.set(s.night ? 0x162859 : 0x354a91).lerp(color(0x5549ae), tunnel * .5);
    if (storm) scene.fog.color.set(s.night ? 0x2c5070 : 0xb0d5e2).lerp(color(0x385596), tunnel * .8);
    if (dunes) scene.fog.color.set(s.night ? 0x683561 : 0xffbc73).lerp(color(0x5d2535), tunnel * .82);
    if (everest) scene.fog.color.lerp(color(s.night ? 0x394f99 : 0x9fbffc),.52);
    if (!s.night && !storm && !talgar) {
      const haze=.18+.13*Math.cos(.006*z+Ride.course);
      scene.fog.color.lerp(color(city ? 0x9c87f1 : canyon ? 0xff8963 : 0x85b8de),haze);
    }
    const dust = canyon ? weather * (dunes ? 1 : .52) : 0;
    if (canyon) scene.fog.color.lerp(color(s.night ? 0xb87288 : dunes ? 0xe99854 : 0xf4966c),dust*.43);
    scene.fog.near = storm ? 39 - weather * 20 : 52 - dust*26;
    scene.fog.far = storm && !everest ? 134 + quality * 22 - weather * 54 : 124 + quality * 52 - weather * 29;
    const altitude = clamp((s.h-12)/38,0,1);
    scene.fog.far -= dust*19;
    scene.fog.far += altitude * (204 - scene.fog.far);
    scene.fog.near += 14 * altitude;
    // Let the crest and painted shoulders fill the frame. Restore full
    // draw distance before the lip so the landing comes into view in air.
    scene.fog.far -= Math.max(0,scene.fog.far-112)*.64*chute;
    scene.fog.near -= 6*chute;
    paint.color.set(s.night ? 0xdbdeff : white);
    const exposure = clamp(weather,0,1);
    field.instanceCount = moving ? Math.round((storm ? 210 + quality * 330 : 58 + quality * 122)*exposure) : 0;
    flurries.visible = field.instanceCount > 0;
    moveWeather(s, z);
    sky.color.copy(color(s.night ? 0xa2c7ff : 0xf4fbff)).lerp(color(0x9ad7ff), tunnel);
    sun.color.copy(color(s.night ? 0xe2dfff : storm ? 0xcaedff : canyon ? 0xffd2ad : 0xfff4dc)).lerp(color(city ? 0xff8ad7 : canyon ? 0xffbb80 : 0x9feaff), tunnel);
    const cover = Ride.shade(z,s.x);
    const pool = Ride.flood(s.x, z) * clamp(1 - s.h * .09, 0, 1);
    if (talgar) sky.color.set(0xb0d6ff);
    const bounce = canyon ? 0xffbe74 : city ? 0xe6acff : talgar ? 0xffdf93 : 0xbef5ff;
    const ambient = Festival.skyline(Ride.course,s.x,z) * (1-tunnel) * (1-cover) * (1-pool) *
      clamp(1-s.h*.09,0,1);
    sky.groundColor.copy(color(talgar ? 0x829eff : 0xafc3ec)).lerp(color(bounce), pool * .82);
    if (city) sky.groundColor.lerp(color(s.x<0 ? 0x24daff : 0xfe66d8),
      clamp(Math.abs(s.x)*.041,0,.35) * (1-cover));
    sun.color.lerp(color(talgar ? 0x8aaaff : 0x91bafa), (talgar ? .68 : .06) + cover * .26)
      .lerp(color(bounce), pool * .8);
    sun.intensity = (talgar ? 1.42 : 2.15) * (1 - cover * .77 - ambient * .85) + pool * 1.31;
    sky.intensity = (talgar ? 1.76 : 1.95) * (1 - cover * .38) + pool * .39;
    const cloud = Festival.shelter(Ride.course,s.x,z)*(1-tunnel)*(1-cover);
    sky.color.lerp(color(lightKey.sky),.30*(1-tunnel));
    sky.groundColor.lerp(color(lightKey.shade),.24*cloud);
    sun.intensity *= (1-.24*cloud) * (1-.35*tunnel);
    sun.color.lerp(color(lightKey.bounce),.11*(1-cloud)*(1-cover));
    scene.fog.color.lerp(color(lightKey.sky),.12*cloud*(s.night ? .25 : 1));
    scene.fog.color.lerp(color(0x202c60), cover * 0.61);
    if (panorama && cover !== lastCover) {
      // Fade on the composited sky layer. The photo masks into this same
      // backing colour, so its horizon stays continuous on entering shade.
      if (cover || lastCover) {
        const skyBase = talgar ? 0x354a91 : s.night ? 0x132c69 : 0xc1e6fd;
        panorama.style.backgroundColor = skyBlend.copy(color(skyBase)).lerp(color(0x132653), cover).getStyle();
      }
      lastCover = cover;
      panorama.firstElementChild.style.opacity = String(1 - cover * 0.64);
    }
    place(sun.target.position, s.x, z, s.h * 0.52);
    sun.position.copy(sun.target.position).add(sunOffset);
    // The trick close-up looks uphill, across the previous strip.
    const rear = z - (shot ? scene.fog.far : 12);
    showStrips(rear,z,s.mode==='style');
    Rhythm.flight(s, flight);
    const airborne = clamp(s.h / 6, 0, 1);
    const power = moving ? clamp((s.v - 26) / 14, 0, 1) : 0;
    const highlight = moving && s.signature ? Math.sin(pi * s.special) ** 2 : 0;
    const settle = moving ? s.squat * (1 - s.squat) * 4 * s.powder : 0;
    const sideView = (0.93 * highlight + 2.05 * flight.sweep + .43*flight.frame) *
      (s.rider === 'mika' || s.rider === 'vesper' ? -0.16 : 0.16);
    let orbit;
    if (shot || s.flyover) {
      rig.time=undefined;
      clearView(camera.position,targetChest,s.time,true);
    }
    if (shot) {
      const focus = place(point, s.x, z, s.h + 0.06);
      shot.frame(camera, focus, angle, s);
    } else if (s.flyover) {
      camera.fov = w < h ? 68 : 61;
      camera.updateProjectionMatrix();
      place(camera.position, s.x, z, s.lookHeight);
      camera.lookAt(place(point, 0, z + 24, 1.15));
      orbit = angle;
    } else {
      Rhythm.chase(rig,Ride,s,flight,trail.sweep,angle,chute);
      const plunge=rig.plunge;
      camera.fov = (w < h ? 68 : 62)+rig.lens-(moving ? cover*1.8*(1-airborne) : 0);
      camera.updateProjectionMatrix();
      // Frame the field at the gate, then ease into the chase view.
      const wide = !s.startLanes && s.rivals.length && !s.reduced ? Math.max(0, 1 - s.time / 2.25) ** 2 : 0;
      const dist = (w < h ? 6.42 : 6.18) + wide * 5.4 - .46*chute + .46 * plunge - 1.34 * flight.close - .36*flight.frame + (moving ? 0.45 * airborne + 0.23 * power : 0);
      const eye = place(point, s.x * (1 - wide) + rig.lead*(w < h ? .58 : 1), z, 3.25 - .53*chute + (moving ? Ride.chaseHeight(s) : s.h) + wide * 1.95);
      orbit = rig.yaw + sideView;
      camera.position.set(
        eye.x - Math.sin(orbit) * dist,
        eye.y + 3.16 * plunge + 0.66 * flight.dive - 0.28 * highlight - 0.095 * settle,
        eye.z + Math.cos(orbit) * dist
      );
      // On a blind drop, lift the lens just clear of the snow behind
      // the board. Counter-pitch around the focus so boots stay in shot.
      const behind = -camera.position.z;
      const floor = snowHeight(camera.position.x,behind,s.x)+.58;
      const focus = place(targetChest,s.x,z,s.h+1.01);
      let clearance = Math.max(0,floor-camera.position.y);
      // Keep a blind knuckle between the board and the lens out of frame.
      for (let i=1;i<4;i++) {
        const f=.25*i;
        const y=snowHeight(focus.x+(camera.position.x-focus.x)*f,z+(behind-z)*f,s.x);
        clearance=Math.max(clearance,(y+.23-focus.y)/f + focus.y-camera.position.y);
      }
      camera.position.y += clearance;
      clearView(camera.position,focus,s.time,!!s.gateTime);
      camera.rotation.set(
        -.198 - rig.pitch - Math.atan2(clearance,dist)*.84,
        -orbit,
        -rig.bank - sideView * .15,
        'YXZ'
      );
    }
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    );
    if (s.night) {
      lamps.count = 0;
      for (let i = 0; i < 16; i++) {
        const d = i % 2 ? 1 : -1,
          location = (Math.floor((z - 6) / 24) + (i >> 1)) * 24;
        if (location < 0 || Ride.shelter(d*10.94,location) === 1) continue;
        place(point, d * 10.94, location, 1.37);
        if (!inView(point, 3.54)) continue;
        lamps.setMatrixAt(
          lamps.count++,
          transform.makeRotationFromQuaternion(camera.quaternion).setPosition(point)
        );
      }
      if (lamps.count) upload(lamps.instanceMatrix, lamps.count);
    }
    if (gates) {
      gates.count = 0;
      Festival.startingGate(s, gateBox);
      gates.visible = gates.count > 0;
      if (gates.visible) {
        upload(gates.instanceMatrix, gates.count);
        upload(gates.instanceColor, gates.count);
      }
    }
    showScenery(z, rear);
    shadowPass(s, z);
    wind(z, moving ? s.time : 0);
    for (const mesh of props.values()) mesh.count = 0;
    protectView= !shot && !s.flyover && !s.gateTime;
    Festival.visit(Ride.course, s, scene.fog.far, scenery);
    for (const mesh of props.values()) {
      mesh.visible = !!mesh.count;
      if (mesh.visible) upload(mesh.instanceMatrix, mesh.count);
    }
    if (panorama) {
      const y = Math.min(
        0,
        h * (0.395 - (moving ? 0.05 * airborne + 0.16 * flight.dive : 0)) - skyHeight * (s.night && !storm ? 0.56 : 0.65)
      );
      const x = (w - skyWidth) * (0.5 + Math.round(orbit * 265) / 500);
      if (skyX !== Math.round(x) || skyY !== Math.round(y)) {
        skyX = Math.round(x);
        skyY = Math.round(y);
        panorama.firstElementChild.style.transform = 'translate3d(' + skyX + 'px,' + skyY + 'px,0)';
      }
    }

    let placed = 0;
    for (let i = 0; i < crew.length; i++) {
      const { root, pose, state: a, casting } = crew[i];
      const hero = i === 0;
      if (!root.visible) continue;
      // Keep nameplates and contact shadows independent of body visibility.
      if (!hero) {
        // A rider just off screen can still cast onto the snow.
        root.visible = inView(root.position, 3.4) ||
          (casting && driver.shadowMap.autoUpdate);
      }
      let yaw = aim(a);
      let slope = Math.atan(Ride.grade(a.x, a.z) - 0.072);
      // Follow the centre of the actual rail. Fade at both ends so
      // grabbing the rail and popping off do not snap the rider's spine.
      const rail = a.rail;
      if (rail && rail.end > rail.z) {
        const z0 = a.z - .5, z1 = a.z + .5;
        const w = clamp(Math.min(a.z - rail.z, rail.end - a.z) / 3, 0, 1);
        const dx = Ride.railX(rail, z1) - Ride.railX(rail, z0);
        const dy = Ride.railHeight(rail, z1) - Ride.railHeight(rail, z0);
        yaw += w * (Math.atan(Math.tan(yaw) + dx) - yaw);
        if (rail.kicker) slope += Ride.railPitch(rail,a.z) * clamp((a.z-rail.z)/3,0,1);
        else slope += w * (Math.atan(Math.tan(slope) + dy) - slope);
      }
      const wallExit = a.wallSide && a.air < .23;
      const bank = wallExit ? a.takeoffBank : Ride.crossSlope(a.x,a.z);
      // Fit the board to the actual lip, including banked kickers.
      // Transfer attitude from the takeoff into free flight, then align
      // with the landing face before contact instead of snapping upright.
      const onLip = a.h > 0 && !a.rail && !a.air && a.h < 6.1;
      const ramp = onLip ? Ride.lipPitch(a) : 0;
      const crossSlope = (onLip ? Ride.lipBank(a) : !wallExit && a.air && a.air < .23 ? a.takeoffBank || 0 : 0)
        / (1+Ride.width(a.z)/11);
      const touch = a.air && a.airLength ? clamp(1 - Math.min(a.air, a.airLength - a.air) / .23, 0, 1) : Number(!a.air);
      const fit = touch * touch * (3 - 2 * touch);
      const takeoff = a.air && a.air < .23 ? a.takeoffPitch || 0 : ramp;
      const stance = slope + takeoff;
      root.rotation.set(
        stance * fit,
        -yaw,
        a.rail ? 0 : Math.atan(bank + crossSlope) * fit,
        'YXZ'
      );
      if (root.visible) pose(a, s.time);
      const heightAtFeet = onLip ? Ride.boardHeight(a) : 0;
      place(point, a.x, a.z, heightAtFeet + 0.084);
      quaternion.setFromEuler(angles.set(-pi / 2 + slope + ramp, 0, 0.73 - yaw, 'XYZ'));
      if (Math.abs(bank) < .4 && (!a.air || !Ride.gapAt(a.z))) contacts.add(point, quaternion, 2.78, 1.67, 0, a.h > 2 ? 0.42 : 1);
      if (!hero && a.z > z + 0.5 && a.z < z + 49) {
        const k = clamp((a.z - z + 5) * 0.084, 0.66, 2.6);
        point.copy(root.position);
        point.y += 1.94 + 0.24 * k;
        viewTag.copy(point).applyMatrix4(camera.matrixWorldInverse);
        const depth = Math.max(.01, -viewTag.z);
        const labelY = Rhythm.placeLabel(labelBoxes, placed++, viewTag.x/depth, viewTag.y/depth,
          k*.68/depth, k*.28/depth);
        const shift = labelY*depth - viewTag.y;
        point.addScaledVector(viewTag.set(0,1,0).applyQuaternion(camera.quaternion), shift);
        tags.add(point, camera.quaternion, k * 1.24, k * .47, i);
      }
    }
    grooves(s);
    contacts.submit();
    tags.submit();
    updateCrew(camera, canvas.height);
    boardTrail(s);
    powderCloud(s);
    edgeLight(s);
    bestTag.visible = rivalTag.visible = paceTag.visible = false;
    const tag = s.challenge?.label === 'Rival' ? rivalTag : s.challenge?.label === 'Pacer' ? paceTag : bestTag;
    if (!shot && s.ghost) ghostFor(s.ghost.rider);
    for (const model of ghosts) {
      const a = s.ghost;
      model.root.visible =
        !!a && a.rider === model.id && a.z > z - 1 && a.z < z + 74 && Math.hypot(a.x - s.x, a.z - z) > 0.94;
      if (!model.root.visible) continue;
      place(model.root.position, a.x, a.z, Ride.boardHeight(a) + 0.07);
      model.root.rotation.set(a.air ? 0 : Math.atan(Ride.grade(a.x, a.z) - 0.072), -aim(a), 0, 'YXZ');
      model.root.visible = inView(model.root.position, 2.65);
      if (model.root.visible) model.pose(a, s.time);
      tag.visible = a.z > z + 0.6;
      tag.position.copy(model.root.position);
      tag.position.y += 2.3;
      tag.quaternion.copy(camera.quaternion);
      const k = clamp((a.z - z + 5) * 0.084, 0.66, 3);
      tag.scale.set(k * 1.43, k * 0.54, 1);
    }
    updateGhosts?.();
    spray.count = 0;
    if (moving && s.time > 0) {
      const boost = s.boost || s.burst > 0.65;
      const arc = (s.signature && s.special < 1) || (s.cork > 0 && s.cork < 1) || (s.rush && s.air);
      const rail = s.rail, ice = s.ice || 0;
      const particleCount = s.down || (s.air && !arc) ? 0 : arc ? 20 + quality * 18
        : rail ? 32 + quality * 56 : Math.ceil((28 + quality * 85) * (1 - ice*.49));
      if (arc) place(point, s.x, z, s.h);
      for (let i = 0; i < particleCount; i++) {
        const d = i % 2 ? 1 : -1;
        const age = (i * .75487 + s.time * (rail ? 4.6 : arc ? 2.77 : 1/.172)) % 1;
        // Decouple grain velocity from birth phase. Correlated sequences
        // produce conspicuous parallel dotted lines through a long carve.
        const fan = ((i*37+i*i*11+31)%257)/257;
        let tint, length;
        let size = (.013 + fan*.024) * (1 - age*.72);
        if (arc) {
          const t = i * 2.399 + s.time * 4 + s.special * 3.1;
          spark.position.copy(point);
          spark.position.y += age * 1.92 + .42 * Math.sin(t);
          spark.position.x += Math.sin(t) * (1 + age*.56);
          spark.position.z -= Math.cos(t) * (1 + age*.56);
          tint = i%2 ? style.deck : style.color;
          length = size * 2;
        } else if (rail) {
          const at = z - age * (2.1 + 2.7*fan);
          const contact = Math.max(rail.z,at);
          const rx = Ride.railX(rail, contact, s.oldPark);
          place(spark.position,rx,at, Ride.railHeight(rail,contact) + .08 +
            age*((i%9)*.29 - age*1.9));
          spark.position.x += d*(.035 + age*(.12+fan*.92));
          size *= .63;
          length = (.11 + fan*.39)*(1 - .64*age);
          tint = age<.23 ? 0xffffdd : age<.55 ? 0xffc145 : 0xff6114;
        } else {
          const power=eject(s,age,fan,d,true);
          if (!power) continue;
          spark.position.copy(plume);
          size *= (.80+power*.81)*(.75+.70*fan);
          length = size * (boost || ice>.5 ? 3.4 : 1.46);
          tint = s.edgeTier && i%6===1 ? (s.edgeTier===2 ? 0xff9d2c : cyan)
            : dunes ? (i%3 ? 0xf6ae4d : 0xffdd93) : ice>.5 && i%3===0 ? 0x92eaff : i%4===0 ? 0xc1e1ff : white;
        }
        spark.scale.set(size, size, length);
        particleAngles.set(rail ? .31*age-.14 : age*.42, -angle+(rail ? d*fan*.22 : 0), age*6);
        spark.matrix.makeRotationFromEuler(particleAngles).scale(spark.scale).setPosition(spark.position);
        spray.setMatrixAt(spray.count,spark.matrix);
        spray.setColorAt(spray.count,color(tint));
        spray.count++;
      }
      // Nearby opponents throw a short tail of snow into their wake.
      for (let r = 1; r < crew.length && spray.count + 6 <= 154; r++) {
        const a = crew[r].state;
        if (!a || !crew[r].root.visible || a.air || a.rail || a.h > 0.05 || a.z < z || a.z > z + 22) continue;
        for (let j = 0; j < 6; j++) {
          const age = (0.29 * j + s.time * 4) % 1,
            d = j % 2 ? 1 : -1;
          spark.position.copy(crew[r].root.position);
          spark.position.x += d * (0.28 + age * 0.41) - a.lean * age * 1.23;
          spark.position.z += age * 1.88;
          spark.position.y += age * (1 - age) * 1.32;
          spark.scale.set(0.028, 0.021, 0.109);
          spark.matrix.makeRotationFromEuler(particleAngles).scale(spark.scale).setPosition(spark.position);
          spray.setMatrixAt(spray.count, spark.matrix);
          spray.setColorAt(spray.count++, color(dunes ? 0xffbd63 : white));
        }
      }
      upload(spray.instanceMatrix, spray.count);
      if (spray.instanceColor) upload(spray.instanceColor, spray.count);
    }

    if (!shot && !primed) {
      primed = true;
      // Warm hidden materials and the expensive alpha maps before the first
      // carve, including the plume, landing halo, tags and printed gear.
      driver.compile?.(scene, camera);
      if (driver.initTexture) {
        const ready = new Set();
        scene.traverse((node) => {
          const map = node.material?.map;
          if (map && !ready.has(map)) {
            driver.initTexture(map);
            ready.add(map);
          }
        });
      }
    }
    if (metrics?.gpu && timer === undefined) timer = Run.gpuTimer(gl);
    if (metrics?.gpu && timer?.begin(metrics)) {
      try { driver.render(scene, camera); }
      finally { timer.end(); }
    } else driver.render(scene, camera);
    // Three r160 advances the upload cache key between the colour list
    // and shadow pass. A caster then has *next* frame's key already. With
    // shadows off at takeoff, its instance matrices would lag by one draw.
    // Reserve that key for the shadow pass, including before quality changes.
    if (T.REVISION === '160' && driver.info && driver.shadowMap.enabled && driver.shadowMap.autoUpdate)
      driver.info.render.frame++;
  }
  if (shot) {
    draw.equip = (id, gear) => {
      const entry = crew[0];
      updateCrew.dispose();
      entry.releasePrints();
      Object.assign(entry, makeRider(id, gear), { id, cursor: 0 });
      for (const sample of entry.history) sample.time = -Infinity;
      traces[0] = Rhythm.ribbons();
      style = Ride.roster.get(id);
      updateCrew = batchRiders(T, scene, crew);
    };
  }
  draw.stats = driver.info?.render;
  draw.resize = () => {
    width = 0;
  };
  draw.setQuality = (value) => {
    quality = value;
    width = 0;
    driver.shadowMap.enabled = value === 1;
    const taps = value ? Math.min(full && value === 1 ? 8 : 4, driver.capabilities.getMaxAnisotropy()) : 1;
    if (powder.anisotropy !== taps) {
      powder.anisotropy = taps;
      powder.needsUpdate = true;
    }
    shadows.visible = value === 1;
  };
  draw.dispose = () => {
    updateCrew.dispose();
    updateGhosts?.dispose();
    ghosts[0]?.releasePrints();
    for (const rider of crew) rider.releasePrints();
    makeRider.dispose();
    ghostMaterial.dispose();
    // Snow chunks, props and signs can share the same geometry, paint or atlas.
    const resources = new Set();
    scene.traverse((node) => {
      if (node.isInstancedMesh) resources.add(node);
      if (node.geometry) resources.add(node.geometry);
      if (node.material?.map) resources.add(node.material.map);
      if (node.material) resources.add(node.material);
    });
    for (const resource of resources) resource.dispose();
    if (panorama) panorama.hidden = true;
    sun.shadow.dispose();
    timer?.dispose();
    driver.dispose();
    if (!gl.isContextLost()) driver.forceContextLoss();
  };
  return draw;
}
// Keep the Canvas renderer usable with GPU acceleration disabled or after context loss.
function createCourse(canvas, preference, lineup, slowDevice = false) {
  if (preference !== 'classic' && window.THREE) {
    const full = preference === 'full';
    const gl = canvas.getContext('webgl2', { antialias: full, alpha: true, powerPreference: 'high-performance' });
    if (gl) {
      try {
        const render = alpine(canvas, gl, lineup, full);
        canvas.dataset.graphics = '3D';
        return render;
      } catch (error) {
        console.warn('Switching to classic graphics', error);
        const next = canvas.cloneNode(false);
        canvas.replaceWith(next);
        canvas = next;
      }
    }
  }
  canvas.dataset.graphics = 'classic';
  return mountain(canvas, slowDevice);
}
