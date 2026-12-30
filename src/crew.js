// Articulated riders. Each avatar shares geometry across poses and runs.
'use strict';
// One linear microfinish tile per renderer. The four-level twill is
// authored directly as native 4x4 blocks, with an uncompressed R8 path.
// No decoder, network request or per-outfit copy. Distant mips converge
// to neutral so a thin board or a moving cuff never flashes.
function finishTile(T, driver) {
  const supports=name=>driver?.extensions?.has?.(name);
  const etc=supports('WEBGL_compressed_texture_etc');
  const bc=!etc && supports('WEBGL_compressed_texture_s3tc');
  const side=128, mips=[];
  const shades=[35,97,159,221];
  function thread(x,y) {
    const line=(x+y)&7;
    const slub=((x*37+y*109+(x^y)*53)&31)<5;
    return Math.max(0,Math.min(3,[0,1,3,2,1,0,2,3][line]+(slub ? ((x&2)-1) : 0)));
  }
  let map;
  if (!etc && !bc) {
    const red=Uint8Array.from({length:side*side},(_,i)=>shades[thread(i%side,i>>7)]);
    map=new T.DataTexture(red,side,side,T.RedFormat);
    map.generateMipmaps=true;
  } else {
    const bcCode=[1,3,2,0], etcCode=[3,2,0,1];
    for (let dim=side,level=0;dim>=1;dim>>=1,level++) {
      const data=new Uint8Array(Math.ceil(dim/4)**2*8);
      const view=new DataView(data.buffer);
      let at=0;
      for (let row=0;row<dim;row+=4) for (let col=0;col<dim;col+=4) {
        let bits=0;
        for (let y=0;y<4;y++) for (let x=0;x<4;x++) {
          const u=col+x,v=row+y;
          // The first mip integrates each 2x2 weave cell. All 4x4
          // footprints have very little directional contrast left.
          const value=!level ? thread(u,v) : level===1 ?
            Math.round((thread(u*2,v*2)+thread(u*2+1,v*2)+thread(u*2,v*2+1)+thread(u*2+1,v*2+1))*.25) : 1;
          if (etc) {
            const code=etcCode[value], p=4*x+y;
            bits|=((code&1)<<p) | ((code>>1)<<(p+16));
          } else bits|=bcCode[value]<<(2*(4*y+x));
        }
        if (etc) {
          // ETC2 individual mode, identical base colours in both halves.
          const table=level===0 ? 5 : level===1 ? 3 : 1;
          data[at]=data[at+1]=data[at+2]=0x88;
          data[at+3]=(table<<5)|(table<<2);
          view.setUint32(at+4,bits);
        } else {
          const hi=level<2 ? 0xdefb : 0x8410;
          view.setUint16(at,hi,true);
          view.setUint16(at+2,0xffff-hi,true);
          view.setUint32(at+4,bits,true);
        }
        at+=8;
      }
      mips.push({data,width:dim,height:dim});
    }
    map=new T.CompressedTexture(mips,side,side,etc ? T.RGB_ETC2_Format : T.RGB_S3TC_DXT1_Format);
  }
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.needsUpdate=true;
  return map;
}
// View-space snow bounce separates dark sleeves from the valley. Only
// glossy surfaces pick up a narrow reflection of the bright snow line.
function snowLight(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
    vec3 eye = normalize(vViewPosition);
    float rim = 1.0 - clamp(dot(normal, eye), 0.0, 1.0);
    float sky = smoothstep(-0.6, 0.8, normal.y + normal.x * 0.3);
    outgoingLight += vec3(0.18, 0.36, 0.57) * rim * rim * (0.2 + 0.8 * sky);
    // Satin weave and an ice-blue return along the shadow side of the shell.
    if (shininess <= 10.0) {
      float fold = smoothstep(.49, .88, rim);
      // Broad grazing sheen on the cloth, kept below the specular goggles.
      float nap = clamp(dot(normal, normalize(vec3(-.66,.7,.24))),0.,1.);
      outgoingLight += (.032 + .09*diffuseColor.rgb) * nap*nap*rim;
      outgoingLight += (vec3(.029,.043,.068) + diffuseColor.rgb * .12) * fold;
      outgoingLight *= .9 + .1 * smoothstep(-.42, .04, normal.y);
    }
    if (shininess > 10.0) {
      // Keep the horizon fixed in the world as the chase camera banks.
      vec3 reflected = inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      float horizon = reflected.y;
      float fresnel = rim*rim*rim;
      outgoingLight += (.08+.32*fresnel)*vec3(.18,.30,.41)*sky;
      // Cold edge and a warmer return opposite the key on curved lenses.
      outgoingLight += vec3(.19,.055,.012)*fresnel*max(0.,-reflected.x);
      // A dark treeline below a cool sky band travels across the visor.
      float peaks = abs(fract(reflected.x * 2.4 + reflected.z * .8) - .5) * .32;
      // Filter the reflected horizon across distant goggles and hardware.
      float band = horizon - peaks + .07;
      float softness = max(.035, .65*fwidth(band));
      float ridge = smoothstep(-softness, softness, band);
      outgoingLight *= .62 + .38 * ridge;
      outgoingLight += vec3(.085,.165,.19) * smoothstep(.08,.72,-horizon);
      outgoingLight += vec3(.24,.17,.11) * ((1.-smoothstep(.015,.049+softness,abs(band-.015)))*(.035/softness));
      outgoingLight += vec3(.11, .18, .28) * ridge * (1.0 - smoothstep(.1, .9, horizon));
      outgoingLight += vec3(0.40, 0.66, 0.83) * (1.0 - smoothstep(0.01, 0.14, abs(horizon + 0.14)));
    }
    #include <opaque_fragment>`);
}
// A compact, rest-space cloth coordinate survives both the joint shader
// and the CPU fallback. The nap stays attached to the fabric during grabs.
function fabricLight(shader,finish) {
  shader.uniforms.microFinish={value:finish};
  snowLight(shader);
  shader.vertexShader = 'attribute vec3 thread; varying vec3 vThread;\n'+
    shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
      vThread=thread;`);
  shader.fragmentShader = 'uniform sampler2D microFinish; varying vec3 vThread;\n'+
    shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 weave = vThread.xy;
      float warp = texture2D(microFinish,weave*vec2(1.28,2.14)).r*2.-1.;
      float seam = vThread.z;
      float span = max(.015,fwidth(seam));
      float line = (1.-smoothstep(0.,.12+span,seam))*.12/(.12+span);
      float yarn = .54+.46*sin(weave.y*175.93)*(1.-smoothstep(.006,.024,fwidth(weave.y)));
      float grazing = rim*rim*(.36+.64*sky);
      vec3 fibre = sqrt(max(diffuseColor.rgb,vec3(.01)));
      outgoingLight *= 1.+(.132+.12*grazing)*warp-.31*line;
      outgoingLight += fibre*(.19*grazing+.54*yarn*line)+vec3(.015,.026,.046)*line;
      #include <opaque_fragment>`);
}

// The decal is printed under the lacquer. Retain a share of the original
// ink colour in shade and let the actual scene lights drive the response.
function printLight(shader,finish) {
  shader.uniforms.microFinish={value:finish};
  shader.fragmentShader='uniform sampler2D microFinish;\n'+shader.fragmentShader;
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 litInk = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
    vec3 ink = diffuseColor.rgb;
    vec3 eye = normalize(vViewPosition);
    float edge = 1.-clamp(dot(normal,eye),0.,1.);
    #ifdef USE_ALPHATEST
      outgoingLight = mix(ink,litInk,.46)+ink*.14*edge*edge;
    #else
      vec3 refl = inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      float strip = abs(refl.y+.18*refl.x-.09);
      float blur = max(.025,fwidth(strip));
      float gloss = .078/(.078+blur)*(1.-smoothstep(0.,.078+blur,strip));
      vec3 env = mix(vec3(.09,.20,.32),vec3(.50,.76,1.),smoothstep(-.14,.29,refl.y));
      float brush = texture2D(microFinish,vMapUv*vec2(.85,4.)).r-.5;
      float sheen = .036+.22*edge*edge*edge+brush*(.038+.12*gloss);
      outgoingLight = mix(ink,litInk,.58)*(1.-.42*sheen) +
        env*(sheen+.36*gloss)+reflectedLight.directSpecular*.46;
    #endif
    #include <opaque_fragment>`);
}

// Hardware and boot panels share a rounded box and a single submission.
// Upload the finish with the colour only when the visible order changes.
function hardwareLight(shader) {
  snowLight(shader);
  shader.vertexShader='attribute float metal; varying float vMetal;\n'+
    shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n vMetal=metal;');
  shader.fragmentShader='varying float vMetal;\n'+
    shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 shine = reflect(-eye,normal);
      float key = max(0.,dot(shine,vec3(-.45,.76,.47)));
      key *= key; key *= key; key *= key;
      outgoingLight += vMetal * (vec3(.54,.67,.82)*key*key +
        vec3(.08,.12,.18)*smoothstep(.08,.32,shine.y)+.17*rim*rim);
      #include <opaque_fragment>`);
}

// Sweep one garment over each two-bone chain. The elbow/knee is a shared
// bend, not a pair of cylinder caps. Four closed shells share a single upload
// and draw. The colour layout and topology are immutable between outfit edits.
function ridingSuit(T, body, fit, id, palette, gpu, finish) {
  const { coat, trim, accent, ink, lower, upper, shin, tape, stripe } = palette;
  // Axial station (hip/shoulder = 0, knee/elbow = 1, ankle/wrist = 2),
  // radius and panel tint. Close pairs give narrow sewn-in reflective bands.
  const sleeve = [
    [-.23,.052,coat],[-.16,.105,coat],[0,.133,coat],[.24,.131,coat],
    [.37,.126,upper],[.39,.127,stripe],[.52,.125,stripe],[.54,.124,upper],
    [.72,.12,upper],[.93,.121,coat],[1,.116,coat],[1.12,.12,coat],
    [1.31,.113,coat],[1.55,.109,coat],[1.57,.111,accent],[1.65,.11,accent],
    [1.67,.11,trim],[1.82,.101,trim],[1.85,.094,ink],[1.98,.081,ink]
  ];
  const pants = [
    [-.048,.092,lower],[.088,.134,lower],[.26,.15,lower],[.46,.152,lower],
    [.63,.147,lower],[.65,.149,trim],[.78,.146,trim],[.8,.143,lower],
    [.94,.141,lower],[1,.138,lower],[1.11,.14,lower],[1.25,.136,shin],
    [1.46,.132,shin],[1.57,.134,shin],[1.59,.135,tape],[1.68,.135,tape],
    [1.70,.134,shin],[1.81,.136,shin],[1.87,.125,shin],[1.94,.113,ink]
  ];
  // Let each cuff ride the ankle-to-knee curve. Unlike a rigid tube this
  // keeps the tops of tall boots against the lower leg in a deep squat.
  const shoe = palette.shoe;
  let collar = pants.length;
  if (shoe?.value) {
    collar = pants.findIndex(([t]) => t >= 2 - shoe.height);
    for (let i=collar; i<pants.length; i++) {
      const row = pants[i];
      row[1] *= i === collar || i === collar+1 && shoe.value === 2 ? 1.14 : 1.035;
      row[2] = i === collar ? shoe.accent : shoe.shell;
    }
  }
  // Taper through the joint and widen below the calf on flared cuts.
  const flare = {cosmo:.26,jett:.13,mika:.1,riff:.08,rook:.06}[id] || 0;
  for (let i=2;i<pants.length;i++) {
    const t=pants[i][0];
    if (i<collar) pants[i][1] *= 1 - .092*Math.exp(-((t-1)**2)/.066) + flare*Math.max(0,t-1);
    if (t<1.53) sleeve[i][1] *= 1 - .07*Math.exp(-((t-1)**2)/.054);
  }

  const sides = 14, rings = sleeve.length, stride = sides*rings;
  // Course rendering sends four joint frames per pose. Preview scenes
  // without the course shader still use the same sweep on the CPU.
  const frames = gpu ? new Float32Array(4 * 16) : null;
  const pos = new T.Float32BufferAttribute(4*stride*3,3);
  const norm = gpu ? new T.Float32BufferAttribute(pos.array.length,3) :
    new T.Int16BufferAttribute(pos.array.length,3,true).setUsage(T.DynamicDrawUsage);
  const cloth = gpu ? new T.Float32BufferAttribute(pos.array.length,3) : null;
  if (!gpu) pos.setUsage(T.DynamicDrawUsage);
  const tint = new T.Uint8BufferAttribute(pos.array.length,3,true);
  const thread = new T.Uint8BufferAttribute(pos.array.length,3,true);
  const vertices = new T.BufferGeometry(), indices = [];
  const paint = new T.Color();
  // Sample the corner profile once per kit. Only joint positions, axes
  // and bend radius change during a pose.
  const blend = .41;
  function profile(rows, fitScale) {
    return rows.map(([t, radius], i) => {
      const delta = t - 1, k = Math.abs(delta);
      const rise = 1 - (k >= blend ? k : (blend + delta*delta/blend)*.5);
      const slope = -Math.max(-1,Math.min(1,delta/blend));
      // Fold normals at the cuff, elbow and shin change with the fabric
      // frame. Keep the inner seam smooth at maximum bend.
      const tilt = i === 0 ? -.86 : i===1 ? -.38 : i===rings-1 ? .64 :
        [.11,-.03,.08,-.08,.03,.07,.14,-.14,.06,.16,-.11,.06,.12,-.09,.12,-.06,.18][i-2];
      // Sample these garment contours once, in the same rest space as
      // the two-bone solver. Narrow joints and leave room over the boots.
      const bulge = (at,width) => Math.exp(-(((t-at)/width)**2));
      const cut = rows===sleeve
        ? .83 + .122*bulge(.38,.36) + .102*bulge(1.34,.23) - .065*bulge(1.78,.22)
        : .85 + .147*bulge(.39,.36) - .08*bulge(0,.18) + .097*bulge(1.36,.24)
          + (fit.flare-.86)*bulge(1.84,.27);
      return { t, radius: radius*fitScale*cut, rise, slope, tilt, scale: 32767/Math.sqrt(1+tilt*tilt) };
    });
  }
  const arm = profile(sleeve,fit.sleeve*.72), leg = profile(pants,fit.pants*.82);
  const cos = new Float64Array(sides), sin = new Float64Array(sides);
  for (let j=0; j<sides; j++) {
    const a = 2*Math.PI*j/sides;
    cos[j] = Math.cos(a);
    sin[j] = Math.sin(a);
  }
  // Race stripes are part of the garment, so they bend with the knee or
  // elbow. Index the outside seam from each chain's local bend frame.
  function panel(limb,i,j,base) {
    const sleeve = limb%2, section = Math.round(10*j/sides)%10;
    const side = limb<2 ? (10-section)%10 : section;
    if (!sleeve && i>=collar) {
      if (i===collar || side===2 || i===16) return shoe.accent;
      if (i%2 && (side===0 || side===9)) return 0xf4fbff;
      return base;
    }
    if (i<2 || i>17) return base;
    const outer = side===2 || side===3;
    if (!sleeve) {
      if (id==='nova' && outer && i>=9 && i<=12) return side===2 ? stripe : trim;
      if (id==='jett' && side===4 && i<8) return trim;
      if (id==='mika' && i===12+(side===2?1:0)) return stripe;
      if (id==='zen' && outer && i>=7 && i<=10) return i===9 ? trim : lower;
      if (id==='cosmo' && outer && i>11) return side===2 ? trim : tape;
      if (outer && i<17) return side===2 ? (id==='riff' ? trim : tape) : lower;
      if (id==='vesper' && i>=12) return i===13 ? stripe : trim;
      return i<11 ? lower : shin;
    }
    if (palette.style===7 && i<6) return 0xfffae5;
    if (palette.style===8 && outer) return side===3 ? accent : stripe;
    if (i>=15) return i===15 ? accent : trim;
    if (id==='rook') return i<6 ? trim : side===2 ? ink : coat;
    if (id==='jett') return outer ? (side===2 ? accent : ink) : i<11 ? coat : trim;
    if (id==='nova') return outer ? (side===2 ? 0x6affdf : 0xfff4fb) : coat;
    if (id==='cosmo') return i<6 ? coat : i<9 ? trim : i<11 ? accent : 0x23ebdf;
    if (id==='riff') return i<8 ? trim : outer ? stripe : ink;
    if (id==='mika') return outer ? 0xfffaff : i===8 ? accent : coat;
    if (id==='vesper') return outer ? stripe : i>11 ? trim : coat;
    return outer ? tape : i===9 ? trim : coat;
  }
  for (let limb=0; limb<4; limb++) {
    const rows = limb%2 ? sleeve : pants, first = limb*stride;
    for (let i=0; i<rings; i++) {
      const row = first + i*sides;
      for (let j=0; j<sides; j++) {
        paint.set(panel(limb,i,j,rows[i][2]));
        // Project the circular section onto a bias so the closing ring
        // has continuous threads, even while the elbow is fully flexed.
        thread.setXYZ(row+j,.5+.36*cos[j]+.28*sin[j],(rows[i][0]+.23)/2.31,
          Math.min(1,Math.abs(j-(limb<2 ? 4 : sides-4))));
        // Contact under the jacket hem, knee folds and boot collar.
        // Bake into the existing thread colours, shared by both pose paths.
        const fold = i===9 || i===14;
        const hem = !(limb%2) && (i<2 || i===collar-1);
        const cuff = i===17 || (!(limb%2) && i===collar);
        paint.multiplyScalar(hem ? .62 : fold ? .94 : cuff ? 1.04 : 1);
        const a = row+j, b = row+(j+1)%sides;
        if (gpu) {
          const { t, rise, slope, radius, tilt } = (limb%2 ? arm : leg)[i];
          const crease = (i === 10 || i === 17 || i === 4) ? .038 : 0;
          const width = radius * (1 - crease * (.6 + .4*sin[j]));
          pos.setXYZ(a, t, rise, slope);
          norm.setXYZ(a, cos[j], sin[j], tilt);
          cloth.setXYZ(a, width*cos[j], width*sin[j], limb*4);
        }
        // A dark underarm / inseam reads even with a pale jacket.
        const seam = j === sides/2 || j === (limb<2 ? 4 : sides-4);
        const shade = (seam ? .82 : 1) * (i === 10 || i === 17 ? .93 : i===11 || i===18 ? 1.04 : 1);
        tint.setXYZ(a, Math.min(1,paint.r*shade), Math.min(1,paint.g*shade), Math.min(1,paint.b*shade));
        if (i) indices.push(a-sides,b-sides,a, a,b-sides,b);
      }
    }
    const last = first+stride-sides;
    for (let j=1; j<sides-1; j++)
      indices.push(first,first+j+1,first+j, last,last+j,last+j+1);
  }
  vertices.setIndex(indices);
  vertices.setAttribute('position',pos);
  vertices.setAttribute('normal',norm);
  vertices.setAttribute('color',tint);
  vertices.setAttribute('thread',thread);
  // World culling uses the rider's conservative envelope, independent of pose.
  vertices.boundingSphere = new T.Sphere(new T.Vector3(0,1,0),2);
  const material = new T.MeshPhongMaterial({vertexColors:true, shininess:4, specular:0x101324});
  material.onBeforeCompile = shader=>fabricLight(shader,finish);
  const surface = new T.Mesh(vertices,material);
  if (gpu) {
    vertices.setAttribute('cloth', cloth);
    // Both passes must use the same joint frames. Each suit has its own
    // material (and uniform array), with one shared program per pass.
    function deform(shader) {
      shader.uniforms.joints = { value: frames };
      shader.vertexShader = `
        attribute vec3 cloth;
        uniform vec4 joints[16];
      ` + shader.vertexShader.replace('void main() {', `
        void main() {
          int j = int(cloth.z);
          vec4 anchor = joints[j];
          vec4 axis = joints[j+1];
          vec4 bend = joints[j+2];
          vec3 side = joints[j+3].xyz;
          vec3 along = normalize(axis.xyz * anchor.w + bend.xyz * (bend.w * position.z));
          vec3 radial = cross(side, along);
          vec3 center = anchor.xyz + axis.xyz * (position.x * anchor.w) + bend.xyz * (bend.w * position.y);
          float width = normal.x < 0.0 ? max(cloth.x, normal.x * axis.w) : cloth.x;
      `).replace('#include <beginnormal_vertex>', `
        vec3 objectNormal = normalize(radial * normal.x + side * normal.y + along * normal.z);
      `).replace('#include <begin_vertex>', `
        vec3 transformed = center + radial * width + side * cloth.y;
      `);
    }
    material.onBeforeCompile = shader => { fabricLight(shader,finish); deform(shader); };
    surface.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
    surface.customDepthMaterial.onBeforeCompile = deform;
  }
  surface.name = 'Riding suit';
  surface.castShadow = true;
  body.add(surface);

  const axis = new T.Vector3(), bend = new T.Vector3(), binormal = new T.Vector3();
  const center = new T.Vector3(), radial = new T.Vector3(), direction = new T.Vector3();
  function sweep(limb, a, b, c, lead) {
    const rows = limb%2 ? arm : leg;
    const half = Math.max(.001, axis.subVectors(c,a).length()*.5);
    axis.normalize();
    bend.lerpVectors(a,c,.5).sub(b).negate();
    const height = bend.length();
    bend.normalize();
    // Form a right-handed frame after changing stance. A reflected
    // instance matrix would reverse face winding in the whole suit.
    axis.x *= lead;
    bend.x *= lead;
    binormal.crossVectors(axis,bend).normalize();
    // Limit the inner fabric to the bend radius. At full compression
    // Monk's and Dom's inseams otherwise fold through themselves.
    const inside = .81*half*half*blend / height;
    if (gpu) {
      const at = 16 * limb;
      a.toArray(frames, at);
      frames[at] *= lead;
      frames[at+3] = half;
      axis.toArray(frames, at+4);
      frames[at+7] = Math.min(1, inside);
      bend.toArray(frames, at+8);
      frames[at+11] = height;
      binormal.toArray(frames, at+12);
      return;
    }
    const points = pos.array, normals = norm.array;
    let at = stride * limb * 3, lastSlope;
    for (let i = 0; i < rings; i++) {
      const { t, radius, rise, slope, tilt, scale } = rows[i];
      center.set(lead*a.x,a.y,a.z).addScaledVector(axis,t*half).addScaledVector(bend,height*rise);
      // Outside the elbow/knee the rings have a common tangent.
      if (slope !== lastSlope) {
        direction.copy(axis).multiplyScalar(half).addScaledVector(bend,height*slope).normalize();
        radial.crossVectors(binormal,direction);
        lastSlope = slope;
      }
      for (let j = 0; j < sides; j++, at+=3) {
        const x = cos[j], y = sin[j];
        const crease = (i === 10 || i === 17 || i === 4) ? .038 : 0;
        const width = radius * (1 - crease * (.6 + .4*y));
        const w = x * (x < 0 && inside < width ? inside : width), d = width*y;
        points[at] = center.x + radial.x*w + binormal.x*d;
        points[at+1] = center.y + radial.y*w + binormal.y*d;
        points[at+2] = center.z + radial.z*w + binormal.z*d;
        normals[at] = (radial.x*x + binormal.x*y + direction.x*tilt)*scale;
        normals[at+1] = (radial.y*x + binormal.y*y + direction.y*tilt)*scale;
        normals[at+2] = (radial.z*x + binormal.z*y + direction.z*tilt)*scale;
      }
    }
  }
  return {
    sweep,
    commit() { if (!gpu) pos.needsUpdate = norm.needsUpdate = true; },
    dispose() { vertices.dispose(); material.dispose(); surface.customDepthMaterial?.dispose(); }
  };
}

function riderFactory(T, scene, gpu = false, studio = false, driver) {
  const trousers = {
    nova:0x341643, jett:0x213961, mika:0x226cab, rook:0x564133,
    vesper:0x251746, riff:0x161020, zen:0x47634d, cosmo:0x4c1f77
  };
  const finish = finishTile(T,driver);
  const clothPaint = shader=>fabricLight(shader,finish);
  const printPaint = shader=>printLight(shader,finish);
  const V = T.Vector3,
    up = new V(0, 1, 0),
    white = 0xf6fbff,
    ink = 0x0c1230,
    slate = 0x262e52;
  // The turntable has one rider and a close camera. Racing keeps the
  // precomputed index order and uses half-resolution garment prints.
  const ball = new T.SphereGeometry(1, studio ? 24 : 16, studio ? 18 : 12);
  // A shared ridged curl. Rotate the instances to break up the silhouette.
  const curl = ball.clone();
  const hair = curl.attributes.position;
  for (let i = 0; i < hair.count; i++) {
    const x = hair.getX(i), y = hair.getY(i), z = hair.getZ(i);
    const angle = Math.atan2(z,x);
    const spiral=5*angle+6*y;
    const scale = 1 + (1-y*y)*(.116*Math.sin(spiral)+.034*Math.cos(spiral*2)+.059*Math.sin(9*y+2*Math.cos(3*angle)));
    hair.setXYZ(i, x*scale, y*scale, z*scale);
  }
  if (!studio) curl.setIndex(MeshLayout.ball.indices);
  curl.computeVertexNormals();
  const tube = new T.CylinderGeometry(0.88, 1, 1, 12);
  if (!studio) ball.setIndex(MeshLayout.ball.indices);
  tube.setIndex(MeshLayout.tube.indices);
  // Fillet the hard edges of buckles, lenses and boot panels once per
  // factory. The shared corners still go through the same instance pass.
  const cube = new T.BoxGeometry(1,1,1,3,3,3);
  const attr=cube.attributes, offset=new V(), core=new V();
  for(let i=0;i<attr.position.count;i++){
    offset.fromBufferAttribute(attr.position,i);
    for(const axis of ['x','y','z'])
      if(Math.abs(offset[axis])<.4) offset[axis]=.38*Math.sign(offset[axis]);
    core.copy(offset).clampScalar(-.38,.38);
    offset.sub(core).normalize();
    attr.normal.setXYZ(i,offset.x,offset.y,offset.z);
    core.addScaledVector(offset,.12);
    attr.position.setXYZ(i,core.x,core.y,core.z);
  }
  // The untextured boot panels and clasps have identical normals at
  // the old box seams. Reference each rounded vertex just once, keeping
  // all 108 faces and their exact positions in both render passes.
  const corners = new Map();
  for (let i = 0; i < cube.index.count; i++) {
    const vertex = cube.index.getX(i);
    const key = offset.fromBufferAttribute(attr.position, vertex).toArray().join(',');
    if (!corners.has(key)) corners.set(key, vertex);
    cube.index.setX(i, corners.get(key));
  }
  // Each cut specifies half-widths at the hips, waist and shoulders,
  // followed by depth and the hem height in local torso space.
  const cuts = {
    nova:   [.266,.188,.254,.156,-.097],
    jett:   [.246,.217,.292,.17,-.128],
    mika:   [.273,.201,.263,.156,-.088],
    rook:   [.258,.235,.302,.182,-.152],
    vesper: [.258,.178,.249,.149,-.095],
    riff:   [.237,.193,.278,.157,-.112],
    zen:    [.243,.212,.278,.167,-.124],
    cosmo:  [.239,.195,.267,.161,-.103],
    pack:   [.26,.23,.28,.188,-.126]
  };
  const shells = new Map();
  function jacket(id) {
    if (shells.has(id)) return shells.get(id);
    const [hip,waist,shoulder,depth,hem] = cuts[id];
    // Pelvis, ribcage, deltoids and stand collar share one continuous skin.
    // The waist follows the ribs even when the rider twists into a grab.
    const rows = [
      [hem-.015,0,0],[hem,.79*hip,.74],[hem+.015,.98*hip,.95],
      [hem+.039,hip,.98],[-.034,.97*hip,.96],[.024,.4*hip+.6*waist,.88],
      [.076,waist,.84],[.132,.8*waist+.2*shoulder,.89],[.196,.45*waist+.55*shoulder,.99],
      [.246,.95*shoulder,1.04],[.304,shoulder,1],[.342,.976*shoulder,.93],
      [.379,.83*shoulder,.84],[.402,.165,.74],[.415,.146,.72],
      [.436,.147,.76],[.486,.137,.72],[.499,.125,.68],[.503,0,0]
    ];
    // Place the UV wrap under the left arm. Back and front centres are
    // at 25% and 75% of the print width.
    const shape = new T.LatheGeometry(rows.map(([y,x])=>new T.Vector2(x,y)),studio ? 44 : 32,-Math.PI/2);
    const {position:pos,uv,normal} = shape.attributes;
    const tones = new T.Uint8BufferAttribute(pos.count*3,3,true);
    const thread = new T.Uint8BufferAttribute(pos.count*3,3,true);
    shape.setAttribute('color',tones);
    shape.setAttribute('thread',thread);
    for (let i=0;i<pos.count;i++) {
      const [y,r,d] = rows[i%rows.length], u = uv.getX(i);
      const v = Math.max(0,Math.min(1,(y-hem+.015)/(.518-hem)));
      const side = r ? Math.abs(pos.getX(i)/r) : 0;
      const occlusion = y<hem+.02 ? .64 : y>.41 ? .84 : 1-.19*side**3;
      tones.setXYZ(i,occlusion,occlusion,occlusion+.04*(1-occlusion));
      uv.setY(i,v);
      thread.setXYZ(i,u,v,Math.min(1,Math.abs(Math.sin(2*Math.PI*u))*5));
      // Shape the rib cage and small of the back independently. Carry
      // the collar forward over the chest without adding a second shell.
      const facing = r ? pos.getZ(i)/r : 0;
      const rib = Math.exp(-(((y-.225)/.103)**2));
      const lumbar = Math.exp(-(((y-.069)/.093)**2));
      const relief = facing<0 ? rib*(shoulder<.266 ? .022 : .013) : .009*rib-.019*lumbar;
      pos.setZ(i,facing*(d*depth+relief) - Math.max(0,y-.35)*.19);
    }
    shape.computeVertexNormals();
    // Average both copies of the seam normal to prevent a specular line.
    const delta=pos.count-rows.length, a=new V(), b=new V();
    for (let i=0;i<rows.length;i++) {
      a.fromBufferAttribute(normal,i).add(b.fromBufferAttribute(normal,delta+i)).normalize();
      normal.setXYZ(i,a.x,a.y,a.z);
      normal.setXYZ(delta+i,a.x,a.y,a.z);
    }
    shells.set(id,shape);
    return shape;
  }

  const paints = new Map();
  function group(parent) {
    const g = new T.Group();
    parent.add(g);
    return g;
  }
  function mesh(parent, geometry, tint, shiny = false) {
    const key = tint + (geometry.attributes.color ? 'v' : '') + (shiny ? 's' : 'm') +
      (geometry.userData.deck ? 'd' : '') + (geometry.attributes.thread ? 't' : '');
    if (!paints.has(key)) {
      paints.set(
        key,
        new T.MeshPhongMaterial({
          color: tint,
          vertexColors: !!geometry.attributes.color,
          shininess: shiny ? 42 : 4,
          specular: shiny ? 0xb8eafa : 0x080a16,
          side: geometry.userData.deck ? T.DoubleSide : T.FrontSide
        })
      );
      paints.get(key).onBeforeCompile = geometry.attributes.thread ? clothPaint : snowLight;
    }
    const m = new T.Mesh(geometry, paints.get(key));
    m.castShadow = true;
    parent.add(m);
    return m;
  }
  function form(parent, shape, paint, x, y, z, w, h, d, shiny) {
    const m = mesh(parent, shape, paint, shiny);
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    return m;
  }
  // A low heel cup and one uninterrupted instep strap. Each band
  // sweeps a closed rectangular section. All sizes share this batch.
  let bindingShape;
  function cradle() {
    if (bindingShape) return bindingShape;
    const points=[], colors=[], faces=[], normals=[];
    function band(strap) {
      const start=points.length/3;
      const steps=16;
      const graphite=new T.Color(strap ? 0x29334a : 0x151d33);
      const edge=new T.Color(strap ? 0xadc9dd : 0x547491);
      for (let i=0;i<=steps;i++) {
        const a=(2*i/steps-1)*(strap ? 1.46 : 1.81);
        const x=Math.sin(a), z=Math.cos(a);
        for (let j=0;j<4;j++) {
          const outer=j===0||j===1, top=j===1||j===2;
          const inset=outer ? 0 : .014;
          if (strap) points.push((.112-inset)*x,-.048+(.141-inset)*z,top ? -.137 : -.073);
          else points.push((.111-inset)*x,top ? .009+.123*Math.max(0,z)**2 : -.076,
            .009+(.13-inset)*z);
          // Unit normals from the section keep the narrow rim from
          // inheriting a much larger side face's specular direction.
          const side=outer ? 1 : -1, bevel=top ? .67 : -.67;
          const n=strap ? new V(x*side,z*side,-bevel) : new V(x*side,bevel,z*side);
          if (i===0 || i===steps) {
            const tip=i===0 ? -.68 : .68;
            n.x+=z*tip;
            if (strap) n.y-=x*tip; else n.z-=x*tip;
          }
          n.normalize();
          normals.push(n.x,n.y,n.z);
          const color=top ? edge : graphite;
          colors.push(color.r,color.g,color.b);
          if (i===steps) continue;
          const a0=start+i*4+j, a1=start+i*4+(j+1)%4;
          faces.push(a0,a0+4,a1, a1,a0+4,a1+4);
        }
      }
      const end=start+steps*4;
      faces.push(start,start+1,start+2,start,start+2,start+3,end,end+2,end+1,end,end+3,end+2);
    }
    band(false);
    band(true);
    bindingShape = new T.BufferGeometry();
    bindingShape.setAttribute('position',new T.Float32BufferAttribute(points,3));
    bindingShape.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    bindingShape.setIndex(faces);
    bindingShape.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    return bindingShape;
  }
  const decks = new Map();
  function boardFor(index) {
    if (decks.has(index)) return decks.get(index);
    const geo = new T.BufferGeometry(), verts = [], faces = [], uv = [];
    geo.userData.deck = true;
    // Atlas rows 0..191 and 192..383 hold the deck and base. Use separate
    // wall vertices so filtering never stretches a graphic over the edge.
    const profile = FieldPrint.profiles[index] || FieldPrint.profiles[0];
    const count = profile.length-1;
    for (let i = 0; i <= count; i++) {
      const u = (1+profile[i].x)/2, x = (2 * u - 1) * FieldPrint.span(index);
      const { half: w, rise: y } = profile[i];
      for (const height of [y + .024, y + .048]) verts.push(x, height, -w, x, height, w);
      const v = w * 440;
      uv.push(u, 1 - (288 + v) / 416, u, 1 - (288 - v) / 416,
              u, 1 - (96 - v) / 416, u, 1 - (96 + v) / 416);
      for (const z of [-w, w]) {
        verts.push(x, y + .024, z, x, y + .048, z);
        uv.push(.5,.009,.5,.066);
      }
      if (i) {
        const k = i * 8;
        for (const [a, b] of [[1,0], [2,3], [4,5], [7,6]])
          faces.push(k-8+a, k-8+b, k+a, k+a, k-8+b, k+b);
      }
    }
    // Close both ends using the sidewall ink. Winding faces outwards.
    const k = count * 8;
    faces.push(4,6,5, 5,6,7, k+4,k+5,k+6, k+5,k+7,k+6);
    geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(faces);
    geo.computeVertexNormals();
    decks.set(index, geo);
    return geo;
  }

  function printed(image) {
    const map = new T.CanvasTexture(image);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const material = new T.MeshPhongMaterial({map,shininess:38,specular:0x557694});
    material.onBeforeCompile = printPaint;
    return material;
  }
  let teamDeck;
  const kits = {
    ...Object.fromEntries(
      Ride.roster.ids.map((id) => {
        const r = Ride.roster.get(id);
        const hats = { nova: white, jett: ink, mika: 0x00bca8, rook: 0xffbc10, vesper: 0x50219a, riff: 0x120e22, zen: 0x2d1b1a, cosmo: 0x92301b };
        return [id, [r.color, r.deck, hats[id], r.trim]];
      })
    ),
    AZUL: [0x006ee8, 0x38fbea, 0x101f47, 0x073783],
    KAI: [0x53e531, 0xd6ff00, 0xff5d1a, 0x0e7934],
    SOL: [0xffb000, 0xff483a, ink, 0x955319],
    REX: [0xff3346, 0x38fbff, 0xffce3d, 0xab1640],
    BEA: [0x9438fa, 0xff90fd, white, 0x48158f]
  };
  function makeRider(id, gear, ghost = false) {
    const boardGeo = boardFor(FieldPrint.shape(id, gear?.board));
    const [base, accent, hat, shade] = kits[id];
    const coat = gear?.color || base,
      trim = gear?.trim || shade,
      top = gear?.deck || accent;
    const nova = id === 'nova',
      hero = Ride.roster.ids.includes(id),
      rook = id === 'rook',
      mika = id === 'mika',
      vesper = id === 'vesper',
      zen = id === 'zen',
      cosmo = id === 'cosmo',
      riff = id === 'riff';
    const root = group(scene),
      pivot = group(root),
      body = group(pivot),
      deck = group(body);
    const torso = group(body),
      head = group(torso);
    const oval = (parent, ...data) => form(parent, ball, ...data);
    // The knit bands share the existing soft-accessory batch. This frees
    // the cylinder pass for the ridged curls on Cosmo's locker model.
    const bandShape = cosmo ? ball : tube;
    // Keep the rounded trim on a single satin material batch. Specular
    // highlights are reserved for the visor, collar and metal rings.
    const box = (parent,tint,x,y,z,w,h,d,shiny=false) => form(parent,cube,tint,x,y,z,w,h,d,shiny);
    const fit = Rhythm.build(id);
    const tailored = hero && !ghost;
    const depth = (1 + fit.width) / 2;
    torso.scale.set(fit.width, fit.height, depth);
    const headSize = tailored ? fit.head : .92;
    head.scale.set(headSize*depth/fit.width,headSize*depth/fit.height,headSize);
    const prints = [];
    if (hero && !ghost) {
      const art = studio ? null : FieldPrint.sample(document,id,gear);
      const scale = studio ? 2 : 1;
      const board = printed(
        FieldPrint.canvas(document, 1024*scale, 416*scale, (c) => {
          if (studio) {
            c.scale(scale,scale);
            FieldPrint.deck(c,id,gear);
            c.save();
            c.translate(0,192);
            FieldPrint.deck(c,id,gear,true);
            c.restore();
          } else {
            c.drawImage(art.top,0,0);
            c.drawImage(art.base,0,192);
          }
          c.fillStyle = '#091838';
          c.fillRect(0, 384, 1024, 32);
          c.fillStyle=top;c.fillRect(0,388,1024,6);
          c.fillStyle='#c2e5ff';c.fillRect(0,407,1024,8);
        })
      );
      const jersey = printed(FieldPrint.canvas(document,1024*scale,512*scale,c=>{
        c.scale(scale,scale);
        FieldPrint.jersey(c,id,gear);
      }));
      jersey.vertexColors = true;
      jersey.shininess = 6;
      jersey.specular.set(0x161b25);
      jersey.onBeforeCompile = clothPaint;
      prints.push(board,jersey);

      const snowboard = new T.Mesh(boardGeo, board);
      snowboard.castShadow = true;
      deck.add(snowboard);
      const shell = new T.Mesh(jacket(id),jersey);
      shell.castShadow = true;
      shell.name = 'Race shell';
      torso.add(shell);
    } else if (ghost) {
      mesh(deck, boardGeo, top, true);
    } else {
      teamDeck ??= printed(FieldPrint.canvas(document, 1024, 416, FieldPrint.team));
      const board = teamDeck.clone();
      board.onBeforeCompile = printPaint;
      board.color.set(top);
      deck.add(new T.Mesh(boardGeo, board));
    }
    if (!tailored) mesh(torso,jacket('pack'),coat);

    // Read a rival from the chase camera even when the nameplate is
    // occluded. These marks share the existing rigid instance buffers.
    if (!hero && !ghost) {
      for (const side of [-1, 1]) {
        box(torso, accent, side*.095, .19, .209, .22, .052, .033).rotation.z = side*.44;
        if (id === 'SOL') box(head, trim, side*.192, .016, 0, .058, .163, .144);
        if (id === 'REX') box(torso, ink, side*.226, .334, 0, .14, .14, .295).rotation.z = -side*.3;
      }
      if (id === 'KAI') box(head, hat, 0, .127, -.154, .373, .027, .236);
      if (id === 'AZUL') {
        // Upturned brim, hat cord and concho above the blue goggles.
        oval(head,hat,0,.139,0,.324,.026,.293);
        oval(head,hat,0,.223,.012,.179,.111,.159);
        oval(head,accent,0,.179,0,.188,.023,.184);
        oval(head,white,0,.185,-.181,.033,.033,.012);
        box(head,trim,0,.185,-.194,.028,.028,.009).rotation.z=Math.PI/4;
        oval(torso,0x00c9cb,0,.474,-.102,.266,.099,.167);
        for(const d of [-1,1]) {
          oval(head,hat,d*.284,.172,0,.086,.026,.219).rotation.z=d*.48;
          oval(head,ink,d*.158,-.013,.098,.066,.155,.095).rotation.z=d*.38;
          box(torso,white,d*.131,.302,.186,.244,.019,.048).rotation.z=d*.36;
          box(torso,accent,d*.067,.387,-.214,.177,.031,.034).rotation.z=d*.58;
        }
      }
      if (id === 'BEA') oval(head, accent, 0, .298, .058, .075, .075, .075);
    }

    const fitted = nova || mika || vesper;
    head.position.set(.017, tailored ? .609 : .632, -.041);
    head.rotation.y = -0.76;
    const skin = id==='AZUL' ? 0xf2ad79 : nova ? 0xbe6941 : mika ? 0xf6ac79 : vesper ? 0xffcfa7 :
      rook ? 0x874525 : cosmo ? 0xffcdb5 : zen ? 0xbc683e : riff ? 0xf5b48e : 0xd78450;
    oval(head, skin, 0, -.012, -.012, .16, .192, .175);
    if (tailored) {
      // Tuck the neck inside the stand collar. Keep the chin clear of the zip.
      const lip = fitted ? (vesper ? 0x950956 : 0xb0183d) : 0x56202a;
      oval(head, skin, 0, -.186, .022, .107, .098, .103);
      oval(head, skin, 0, -.067, -.175, .026, .023, .032);
      oval(head, lip, 0, -.112, -.161, .052, .018, .014);
      if (!riff && !vesper) oval(head, white, 0, -.107, -.17, .039, .008, .008);
      for (const d of [-1,1]) {
        oval(head, lip, d*.04, -.105, -.158, .024, .007, .007).rotation.z = d*.46;
        if (fitted) {
          oval(head, nova ? 0xd36548 : 0xfd9679, d*.091, -.076, -.145, .024, .011, .012);
          oval(head, vesper ? white : 0xffde65, d*.156, -.108, -.052, .018, .031, .017, true);
        }
        if (mika || id === 'jett')
          oval(head, mika ? ink : 0x623023, d*.146, -.034, -.062, .037, .112, .061)
            .rotation.x = mika ? -.4 : .16;
        if (rook) {
          oval(head, 0x301c29, d*.091, -.119, -.081, .049, .079, .059).rotation.z = -d*.43;
          oval(head, 0x301c29, d*.036, -.158, -.11, .059, .043, .048);
        }
      }
    } else if(id==='AZUL') {
      oval(head,skin,0,-.065,-.174,.026,.024,.029);
      oval(head,white,.009,-.113,-.16,.053,.014,.012).rotation.z=.1;
    } else oval(head, ink, 0, -.06, 0, .167, .136, .18);
    oval(head, hat, 0, 0.102, 0.013, 0.189, 0.173, 0.197);
    form(head, bandShape, hat, 0, 0.094, 0, 0.205, 0.094, 0.199);
    form(head, bandShape, ink, 0, 0.043, 0, 0.21, cosmo ? .043 : .065, 0.203);
    box(head, accent, 0.006, 0.046, 0.194, 0.091, 0.045, 0.022);
    if (cosmo) {
      // Copper curls in staggered rings keep an irregular outline from every angle.
      const ginger = [0xff942f,0xc94f15,0xf47217,0x99341c];
      oval(head, ginger[3],0,.202,.04,.285,.224,.269);
      for (let j=0;j<17;j++) {
        const a=j*2.4, t=(j+.35)/17, r=.259*Math.sqrt(1-t*t);
        const x=r*Math.cos(a), z=r*Math.sin(a);
        const size=.091+.031*(.5+.5*Math.cos(3.7*j));
        const y = .116+t*.26-(z>.02 ? .058 : 0);
        form(head,curl,ginger[j%4],x,y,z+.036,size,size*1.14,size).rotation.set(a,t*7,-a*.64);
      }
      oval(head,coat,0,.102,0,.241,.058,.232);
      oval(head,accent,0,.118,0,.244,.014,.234);
      box(head,0xffbd36,0,.028,-.21,.103,.021,.014,true);
      for (const d of [-1,1]) {
        oval(head,0xffb81b,d*.095,.019,-.186,.101,.102,.063,true);
        oval(head,0x04eacb,d*.095,.019,-.201,.089,.087,.061,true);
        oval(head,white,d*.114,.053,-.256,.024,.008,.006,true).rotation.z=.58;
        oval(head,0xb34b19,d*.044,-.088,-.178,.056,.014,.018).rotation.z=-d*.25;
        oval(head,0xffbb41,d*.154,-.072,-.02,.014,.032,.012,true);
      }
    } else {
      oval(head, ink, 0, 0.026, -0.14, 0.202, 0.103, 0.089);
      oval(
        head,
        id==='AZUL' ? 0x128bff : zen ? 0x15e8cb : riff ? 0xff0a3a : nova ? 0x00d6fa : vesper ? 0xff13ac : mika ? 0xffcd06 : 0xff8a00,
        0,
        0.027,
        -0.157,
        0.183,
        0.081,
        0.082,
        hero
      );
      if (tailored) {
        // Keep narrow edge glints in the existing specular batch.
        for (const d of [-1,1])
          oval(head, white, d*.126, .012, -.213, .007, .028, .007, true).rotation.z = -.56;
      }
      // Goggle reflection, ear pieces and high-vis tape.
      box(head, white, -0.057, 0.054, -0.232, 0.086, 0.017, 0.009).rotation.z = 0.17;
    }

    if (nova) {
      oval(head, white, 0, .27, .055, .073, .075, .073);

      if (tailored) {
        for (const d of [-1,1]) {
          oval(head, ink, d*.155, -.029, -.043, .031, .091, .068);
        }
        form(head,tube,0xff328e,0,.141,0,.196,.021,.197);
        // Satin bow tied above the goggle strap with a pearl knot.
        for (const d of [-1,1]) {
          oval(head,0xf60772,.14+d*.049,.175+d*.012,-.123,.068,.058,.037).rotation.z=d*.42;
          box(head,0xff4595,.14+d*.025,.132,-.136,.037,.099,.018).rotation.z=d*.48;
          oval(head,0xffc543,.185*d,-.092,-.071,.02,.041,.017,true);
          oval(head,white,.185*d,-.131,-.071,.014,.016,.014,true);
        }
        oval(head,white,.14,.175,-.158,.031,.031,.027,true);
      }
    }

    // Locs swing as small groups so the cuffs stay attached at every
    // speed. Their meshes share the same accessory batches as the hat.
    const locks = [];
    if (zen) {
      const gold = 0xffbc4e, cream = 0xfff1cd, jade = 0x00b4ae;
      form(head, tube, jade, 0,.15,0,.211,.092,.206);
      form(head, tube, gold, 0,.18,0,.214,.016,.209);
      for (let j=-3; j<=3; j++) {
        const a = .38*j;
        box(head, j%2 ? cream : trim, .213*Math.sin(a),.142,-.203*Math.cos(a),.036,.036,.012)
          .rotation.set(0,-a,Math.PI/4,'YXZ');
        const lock = group(head);
        lock.position.set(.184*Math.sin(a), .121+.024*(j%2), .164*Math.cos(a));
        const len = .55 + .054*Math.cos(j*4);

        const shade = j%2 ? hat : 0x4b2a1d;
        oval(lock,shade,0,-len*.20,.04,.049,len*.32,.054).rotation.x = -.36;
        oval(lock,shade,0,-len*.64,.132,.045,len*.35,.051).rotation.x = -.29;
        if (j%2 || !j) form(lock,tube,j%3 ? gold : jade,0,-len*.73,.145,.046,.056,.054).rotation.x=-.29;
        locks.push({ lock, j });
      }
      if (tailored) {
        for (const d of [-1,1]) {
          oval(head,hat,.077*d,-.135,-.105,.063,.061,.056).rotation.z=-d*.41;
        }
      }
    }
    // Permanent gear keeps the silhouette legible even in a custom jacket.
    if (riff) {
      // Layer the fringe on one side only, leave the red visor readable.
      for (let i = -3; i <= 3; i++) {
        const rake = .10 * i;
        oval(head, i === -1 || i === 2 ? accent : hat, .047 * i, .21 - Math.abs(i) * .012,
          -.06 + .055 * i, .055, .168, .071).rotation.set(.83, rake, -.67);
        oval(head, i === 1 ? accent : hat, .049 * i, .125, .14, .063, .154, .084)
          .rotation.set(-.56, rake, .44);
      }

      oval(head, hat, -.115, .125, -.176, .059, .16, .044).rotation.z = -.69;
      for (const d of [-1,1]) {
        for (const [x, radius, tint] of [[.197,.127,hat],[.224,.114,accent],[.243,.084,white],[.254,.061,ink]])
          oval(head, tint, d*x, .006, .012, .034, radius, radius);
        box(head, white, d*.287, .009, .012, .007, .044, .048).rotation.x = .79;
      }
    }
    if (id === 'jett') {
      oval(head, ink, 0,.139,.203,.197,.021,.162).rotation.x = -.13;
      oval(head, coat, 0,.131,.216,.195,.015,.154).rotation.x = -.13;
      box(head, accent, 0,.148,-.176,.133,.033,.046);
      for (const d of [-1,1]) {
        oval(head, ink, d*.212,.002,.012,.058,.126,.121);
        oval(head, 0xff6103, d*.24,.001,.012,.056,.11,.103);
        oval(head, ink,d*.278,0,.012,.026,.077,.07);
        oval(head, 0xffb514,d*.302,0,.012,.01,.033,.031,true);
        for (let i=0;i<4;i++)
          oval(head,i===3 ? 0xffad29 : 0x381820,d*(.113+.014*i),.038-.059*i,.145,.034,.055,.04);
      }
    }
    if (mika) {
      for (const d of [-1, 1]) {
        oval(head,0x161233,d*.161,-.068,.055,.063,.178,.137).rotation.z=.16*d;
        oval(head,0x231943,d*.116,.093,-.141,.089,.046,.051).rotation.z=d*.41;
        for (const a of [0,.785]) box(head,0xffed98,d*.191,-.077,-.076,.017,.077,.024,true).rotation.z=a;

        box(head, hat, d * 0.149, 0.214, 0, 0.151, 0.194, 0.118).rotation.z = d * 0.5;
        box(head, 0xff3184, d * 0.154, 0.225, 0, 0.086, 0.107, 0.123).rotation.z = d * 0.5;
      }
    }
    if (rook) {
      if (tailored) for (const d of [-1,1]) {
        box(head,ink,.069*d,.184,-.164,.12,.027,.03).rotation.z=-d*.48;
        box(head,white,.069*d,.214,-.148,.12,.011,.021).rotation.z=-d*.48;
      }

      for (const d of [-1, 1]) {
        oval(head, 0xffedcf, d * 0.185, -0.032, 0.043, 0.07, 0.17, 0.141);
        oval(head, hat, d * 0.212, -0.024, 0.04, 0.059, 0.129, 0.108);
      }
    }
    if (vesper) {
      oval(head, 0x7b2eeb, 0, 0.035, 0.112, 0.265, 0.32, 0.25);
      for (const d of [-1, 1]) {
        oval(head,0xd9dcff,d*.137,.123,-.112,.108,.103,.065).rotation.z=d*.56;
        oval(head, 0x451479, d * 0.19, -0.014, 0.002, 0.072, 0.245, 0.148);
        oval(head, white, d * 0.166, -0.047, -0.123, 0.043, 0.222, 0.055).rotation.z = d * 0.22;
      }
    }

    // Rider-specific details share the existing rigid part batches.
    const tails = [];
    if (hero && !ghost) for (const d of [-1, 1]) {
      if (nova || vesper) {
        const tail = group(torso);
        tail.position.set(d*(nova ? .106 : .146), nova ? .414 : .02, .094);
        const length = (nova ? .26 : .31) + d*.04;
        const width = nova ? .036 : .06;

        box(tail, nova ? accent : trim, 0, 0, length / 2, width, 0.022, length);

        tails.push({ tail, d });
      } else if (rook) {
        box(head, ink, d * 0.226, -0.125, 0.035, 0.046, 0.125, 0.05);
        box(head, accent, d * 0.226, -0.153, 0.035, 0.055, 0.028, 0.06);
      }
    }
    const lower = gear?.coat === 8 ? 0x18122f : gear?.coat === 7 ? 0x2f3561 : gear?.coat === 5 ? trim : (trousers[id] || slate);
    // Bridge both hip seams when the rider folds across a rail.
    const pelvis = group(body);
    pelvis.name = 'Pelvis';
    if (tailored) oval(pelvis, lower, 0, -.077*fit.height, .006,
      (fit.pelvis+.116)*fit.width, .125*fit.height, .141*depth);
    // Keep the printable deck isolated for the locker. The hardware follows
    // the deck transform even when one or both boots leave their bindings.
    const hardware = tailored ? group(body) : null;
    if (hardware) hardware.name = 'Bindings';
    const suit = tailored && ridingSuit(T, body, fit, id, {
      coat, trim, accent, ink, lower, shoe: gear?.shoe, style: gear?.coat, upper: gear?.coat === 5 || riff ? trim : coat,
      shin: gear?.coat === 6 ? trim : mika ? 0x86dce7 : rook ? 0x3c2a2c : cosmo ? 0x802590 : zen ? 0x293c35 : ink,
      tape: gear?.coat === 6 ? 0xffd344 : accent,
      stripe: rook ? ink : mika ? 0xffcf10 : white
    }, gpu, finish);
    const limbs = [],
      plaits = [];
    for (const d of [-1, 1]) {
      const boot = group(body);
      const footYaw = new T.Quaternion().setFromAxisAngle(new V(0,1,0),-d*.16);
      const plantedBoot = new T.Quaternion();
      boot.name = 'Boot';
      const shoe = gear?.shoe;
      const leatherBoot = shoe?.shell || ink;
      const piping = shoe?.value ? shoe.accent : trim;
      oval(boot, leatherBoot, 0,.004,-.029,.103,.085,.158);
      if (tailored) {
        oval(boot, leatherBoot, 0,.064,.018,.098,.123,.102);
        box(boot,piping,0,-.059,-.025,.181,.023,.281);
        oval(boot,piping,0,.063,-.079,.066,.064,.021).rotation.x=.42;
        const mount = group(hardware);
        mount.position.set(d*fit.stance,.138,0);
        mount.quaternion.copy(footYaw);
        box(mount,ink,0,-.079,-.009,.205,.022,.298);
        mesh(mount,cradle(),white);
      }
      const hand = [0, 0, 0];
      const first = d<0 ? 0 : 2;
      const bone = (color, radius) => {
        const part = mesh(body, tube, color);
        const direction = new V();
        return (a, b) => {
          part.position.lerpVectors(a, b, 0.5);
          direction.subVectors(b, a);
          const length = direction.length();
          part.scale.set(radius, length + .055, radius);
          part.quaternion.setFromUnitVectors(up, direction.divideScalar(length || 1));
          return part;
        };
      };
      const thigh = !suit && bone(lower, rook ? .162 : .144),
        shin = !suit && bone(gear?.coat === 6 ? trim : ink, rook ? .141 : .129);
      const sleeve = !suit && bone(gear?.coat === 5 || (riff && d === 1) ? trim : coat, rook ? .136 : .116),
        forearm = !suit && bone(coat, .098);
      // Stripes stay on the parent limb. Reuse its solved rotation and
      // length, including the overlap allowance at each end of a segment.
      function band(color, radius, start, end) {
        const part = mesh(body, tube, color);
        const centre = (start + end) / 2;
        return (limb, a, b) => {
          part.position.lerpVectors(a, b, centre);
          part.scale.set(radius, (limb.scale.y - .055) * (end - start) + .055, radius);
          part.quaternion.copy(limb.quaternion);
        };
      }
      const shinTape = !suit && hero && band(gear?.coat === 6 ? 0xffd344 : accent, rook ? .144 : .131, .56, .62);
      const stripe = !suit && band(rook ? ink : hero && d === 1 ? accent : white, rook ? .139 : .119, .4, .53);
      const cuff = !suit && band(trim, .101, .69, .81);
      const leather=vesper ? white : ink;
      const mitt = tailored ? group(body) : oval(body,leather,0,0,0,.081*fit.sleeve,.102*depth,.077*fit.sleeve);
      if (tailored) {
        mitt.name='Gauntlet';
        mitt.scale.set(fit.sleeve,depth,fit.sleeve);
        oval(mitt,leather,0,.008,0,.073,.103,.054);
        oval(mitt,leather,d*.008,.065,-.02,.064,.059,.044).rotation.x=-.52;
        oval(mitt,trim,0,.004,.037,.061,.064,.019);
        form(mitt,bandShape,accent,0,-.059,0,.079,.021,.073);
      }
      const thumb = oval(body, vesper ? white : slate, 0, 0, 0, .033*depth, .053*depth, .032*depth);
      const finger = cosmo && d > 0 && oval(body, ink, 0, 0, 0, .025, .078, .025);
      const knee = !suit && oval(body, slate, 0, 0, 0, 0.131, 0.129, 0.131);
      const elbow = !suit && oval(body, coat, 0, 0, 0, .103, .109, .111);
      const shoulder = !suit && oval(body, coat, 0, 0, 0, .124, .127, .124);
      const a = new V(),
        b = new V(),
        c = new V(),
        m = new V(),
        n = new V();
      if (nova || vesper)
        for (let i = 0; i < 10; i++) {
          const hair = vesper
            ? oval(torso, i === 6 ? accent : 0xe4e6ff, 0, 0, 0, 0.057 - i * 0.003, 0.07 - i * 0.004, 0.106)
            : oval(torso, i===8 || i===4 ? 0xff338b : i===7 || i===3 ? white : ink, 0, 0, 0, 0.049 - i * 0.0016, 0.045 - i * 0.0014, 0.069 - i * 0.002);
          if (tailored) {
            // Interleave overlapping locks rather than a row of beads.
            hair.scale.z*=1.16;
            hair.scale.x*=i===9 ? .68 : i%2 ? .88 : 1.04;
          }
          plaits.push({ d, i, hair });
        }
      // Two segments of equal length, bending toward the supplied hint.
      // The endpoint stays fixed while the elbow or knee sweeps around it.
      const pole = new V(), wrist=new V();
      let lastPose;
      const joint = (length, hx, hy, hz) => {
        m.subVectors(c, a);
        const span = m.length();
        if (span < .00001) {
          c.copy(a).add(m.set(d*.001,0,0));
          m.set(d,0,0);
        } else m.divideScalar(span);
        n.set(hx, hy, hz);
        n.addScaledVector(m, -m.dot(n));
        // Near a straight limb the projected hint can change sign in
        // a frame. Use a side pole through the singularity, with a smooth
        // transition back to the anatomical bend direction.
        const confidence = n.lengthSq();
        if (confidence < .24) {
          pole.set(d, -.24, .16);
          pole.addScaledVector(m, -pole.dot(m));
          n.addScaledVector(pole, .59 * (1 - confidence / .24) ** 2);
        }
        if (n.lengthSq() < 1e-7) {
          n.set(0,0,1);
          if (Math.abs(m.z)>.9) n.set(0,1,0);
          n.addScaledVector(m,-m.dot(n));
        }
        n.normalize();
        const flex = length * length - span * span * .25;
        b.lerpVectors(a, c, 0.5).addScaledVector(
          n,
          Math.sqrt(.001 + .5 * (flex + Math.hypot(flex, .003)))
        );
      };
      limbs.push((p) => {
        // The tops of the trousers sit inside the pelvic shell. On a
        // deep flex the knee moves forwards, away from the jacket hem.
        a.set(d*fit.pelvis*fit.width, -(.061+.025*p.planted)*fit.height, .016)
          .applyQuaternion(pelvis.quaternion)
          .add(torso.position);
        c.fromArray(Rhythm.foot(p,d,hand));
        const inside = d * p.weight;
        // Change the knee pole with the pelvis, maintaining separation
        // as the rider lies lengthwise and both legs kick off the tail.
        if (p.orbit) joint(.416*fit.legs,
          d*(.48-.21*p.orbit), -.1+.22*p.orbit, -1);
        else if (p.worm) joint(.416*fit.legs, d*.48*(1-p.worm)-.15*p.worm,
          -.1-.29*p.worm, p.worm*(1+.92*d)-1);
        else joint((.416-.019*p.planted)*fit.legs,
          d * (.48 - .19*p.planted + p.lotus*1.8 - .113*p.flex)
            + (.26*p.lean + .24*p.weight + .6*p.counter + .22*p.turn)*(1-.39*p.planted),
          -.1 + .17*inside + d*.1*p.change, -1 + d*p.counter*.44 - .18*inside);
        if (p.worm) b.y = Math.max(b.y,.157*p.worm);
        if (suit) suit.sweep(first, a, b, c, p.lead);
        else {
          thigh(a, b);
          const lowerLeg = shin(b, c);
          if (shinTape) shinTape(lowerLeg, b, c);
          knee.position.copy(b);
        }
        boot.position.copy(c);
        boot.rotation.set(p.arch ? p.move.rx : p.move.lift - .66*c.z,
          -d*.16-p.move.lift-1.43*p.worm, d*p.move.lift-1.14*p.worm, 'ZXY');
        if (p.orbit) {
          boot.rotation.x += (.21+d*.12-boot.rotation.x)*p.orbit;
          boot.rotation.y += (-d*.15-boot.rotation.y)*p.orbit;
          boot.rotation.z *= 1-.71*p.orbit;
        }
        if (p.back || p.free) {
          const kick = d < 0 ? p.free : 0;
          boot.rotation.set(p.move.rx-.92*kick, -d*.16+.32*kick, p.move.rz+1.3*kick, 'XYZ');
        }
        // Compose stance in deck space. Adding Euler components would
        // twist a planted heel off-axis when pitch and roll coincide.
        if (p.clutch || (p.pivot && d>0) || p.back || (p.free && d>0) || p.arch) {
          plantedBoot.multiplyQuaternions(deck.quaternion,footYaw);
          boot.quaternion.slerp(plantedBoot, p.clutch || 1);
        }
        a.set(d*fit.shoulder, .332+.014*p.reach, -.018-.032*p.reach).multiply(torso.scale)
          .applyQuaternion(torso.quaternion)
          .add(torso.position);
        c.fromArray(Rhythm.arm(p, d, hand));
        // Restrict reach to keep shoulders attached while tucking and twisting.
        const reach = .79 * fit.height * p.armScale + .07 * p.reach;
        // Filter shoulder-relative travel, never the controls or the
        // terrain. Grabs, resets and signature choreography hit exact marks.
        m.subVectors(c, a);
        const dt=p.clock-lastPose;
        if(dt>0 && dt<.125 && !p.reach && !p.kick && !p.crash && !p.contact)
          m.lerp(wrist,Math.exp(-23*dt));
        wrist.copy(m);
        lastPose=p.clock;
        const span = m.length();
        const slack = .11 * (1 - p.reach) * (1 - p.kick);
        const soft = reach - slack;
        const limit = span > soft && slack > .001 ? reach - slack * Math.exp((soft-span)/slack) : reach;
        if (!(p.back || (p.contact && d < 0))) m.clampLength(.22, limit);
        c.copy(a).add(m);
        if (p.worm) joint(.4*fit.height, .66*d*(1-p.worm)-.47*p.worm,
          -.68+1.32*p.worm,.86*(1-p.worm)+d*1.16*p.worm);
        else joint(.4 * fit.height * p.armScale, d * (.66 + .1*p.settle) - .12*p.weight,
          -.68 + .07 * inside, .86 + .42*p.reach + .17*p.settle - .07*d*p.change);
        if (p.worm) b.y = Math.max(b.y,.14*p.worm);
        if (suit) suit.sweep(first + 1, a, b, c, p.lead);
        else {
          stripe(sleeve(a, b), a, b);
          cuff(forearm(b, c), b, c);
          shoulder.position.copy(a);
          elbow.position.copy(b);
        }
        mitt.position.copy(c);
        mitt.quaternion.setFromUnitVectors(up, m.subVectors(c,b).normalize());
        if (finger) {
          finger.position.copy(c).addScaledVector(m,.128*p.disco*p.point);
          finger.quaternion.copy(mitt.quaternion);
        }
        thumb.position.copy(c);
        thumb.position.add(m.set(-.054 * d, .011, -.036).multiplyScalar(fit.sleeve).applyQuaternion(mitt.quaternion));
      });
    }
    // The bones still move every pose. Rigid attachments only inherit their
    // parent's world transform, including during independent board tricks.
    const hairParts = new Set(plaits.map(({ hair }) => hair));
    root.traverse((child) => {
      if (child.isMesh && child.parent !== body && !hairParts.has(child)) {
        child.updateMatrix();
        child.matrixAutoUpdate = false;
      }
      if (child.isMesh && !hero) child.castShadow = false;
    });
    const along = new V(0, 0, 1), strand = new V();
    const edgeAxis = new V(1, 0, 0);
    // The renderer instances the individual meshes. Keep every submitted
    // transform right-handed, including gloves, bindings and ghost limbs.
    // The deck reverses across its width to keep the nose at the lead boot.
    const reflected = body.children.filter(child => child !== deck);
    const stance = {};
    function pose(s, t) {
      const p = Rhythm.pose(s, t, nova, id, stance);
      const { move, top } = p;
      // Rotate about the board contact on a rail and during carves. In air,
      // use the centre of mass, so an inversion does not orbit the feet.
      const pivotHeight = p.air ? 0.74 : 0.13;
      pivot.position.y = pivotHeight + Math.abs(p.tilt) * 0.092;
      body.position.y = -pivotHeight;
      pivot.rotation.set((s.flip || 0) + p.crash * 3.2 + move.flip, s.spin || 0, p.lead*(p.bank + move.bank), 'XYZ');
      // Bank about the length of the actual deck. Rolling the whole
      // chassis about world Z buries a tip on a heel-side turn. A butter
      // rotates about the rear contact patch instead of the board centre.
      const snow = !p.air && !s.rail && !s.down && !s.special;
      const tilt = snow ? p.bank + .24 * p.tilt : 0;
      const tailLift = snow ? -.24 * p.tilt : 0;
      if (snow) {
        pivot.rotation.z = 0;
        pivot.position.y = pivotHeight + .17 * Math.abs(Math.sin(tilt)) + .8 * Math.abs(Math.sin(tailLift));
      }
      // Reflect the local skeleton, never the spin axis or terrain.
      // A second reflection preserves the print on the deck and jacket.
      body.scale.x = p.lead;
      deck.scale.z = p.lead;
      torso.scale.x = p.fit.width;
      body.rotation.set(0, p.boardYaw, p.lead*tailLift, 'YXZ');
      if (tilt) body.rotateOnAxis(edgeAxis, tilt);
      deck.position.set(move.x, move.y, move.z);
      // Power Chord swings in the frontal plane after rolling the base out.
      deck.rotation.set(move.rx, move.ry, move.rz, riff && !p.contact ? 'ZXY' : 'XYZ');
      if (hardware) {
        hardware.position.copy(deck.position);
        hardware.quaternion.copy(deck.quaternion);
      }
      torso.position.set(p.hips, top, p.shift);
      torso.rotation.set(p.pitch, p.twist, p.roll, 'YXZ');
      pelvis.position.copy(torso.position);
      pelvis.rotation.set(p.pitch*(1-.69*p.planted), p.hipYaw, p.hipRoll, 'YXZ');
      // Look through the turn. Counter the shell roll and lead the
      // shoulders with the next edge before the boots cross neutral.
      head.rotation.set(-p.pitch * .64 + .36 * p.reach - .2 * tilt - .22*p.worm + .18*p.point*p.disco,
        p.head - .20 * p.turn, -p.roll * .58, 'YXZ');
      for (const limb of limbs) limb(p);
      for (const child of reflected) child.scale.x = p.lead*Math.abs(child.scale.x);
      if (suit) suit.commit();
      let previous;
      const clock = s.reduced ? 0 : t;

      for (const { lock, j } of locks) {
        const ripple = s.reduced ? 0 : .11 * Math.sin(clock*7 + j*1.72);
        lock.rotation.set(-.64 - p.speed*.51 + ripple, j*.13, .17*j - p.lean*.3 + ripple);
      }
      for (const { tail, d } of tails) {
        const flutter = s.reduced ? 0 : 0.094 * Math.sin(clock * 11 + d * 1.4) * p.speed;
        tail.rotation.set(0.82 - 0.62 * p.speed + flutter + 0.19 * p.coil,
          d * 0.38 - 0.32 * p.lean, d * 0.18 + flutter);
      }
      for (const { d, i, hair } of plaits) {
        hair.position.set(
          d * ((vesper ? 0.141 : 0.095) + (.009+.011*p.speed) * i + (i%2 ? -.007 : .007)) +
            i * (0.012 * Math.sin(7 * clock - i * 0.43) - 0.031 * p.lean - 0.018 * p.turn + 0.017 * p.counter),
          (vesper ? 0.678 : 0.59) -
            ((vesper ? 0.054 : 0.044) - (vesper ? .025 : .034) * p.speed) * i +
            0.018 * Math.sin(clock * 8 - i * 0.67) + 0.012 * i * (p.coil + p.spring) -
            0.065 * p.bend,
          .11 + (vesper ? .037+.022*p.speed : .024+.025*p.speed) * i
        );
        if (i) hair.quaternion.setFromUnitVectors(along, strand.subVectors(hair.position, previous).normalize());
        previous = hair.position;
      }
    }
    function releasePrints() {
      if (suit) suit.dispose();
      for (const material of prints) {
        material.map.dispose();
        material.dispose();
      }
    }
    return { root, deck, pose, releasePrints };
  }
  makeRider.dispose = () => {
    bindingShape?.dispose();
    finish.dispose();
    for (const geometry of [ball, curl, tube, cube, ...shells.values(), ...decks.values()]) geometry.dispose();
    for (const mat of paints.values()) mat.dispose();
    teamDeck?.map.dispose();
    teamDeck?.dispose();
    shells.clear();
    decks.clear();
    paints.clear();
  };
  return makeRider;
}

// A distant clasp retains its flat panels, twelve bevels and eight
// clipped corners. Reuse the same vertices and normals as the close mesh.
// Switch the index range only, so no geometry or material upload is needed.
function bevelRange(T, geometry) {
  const p=geometry.attributes.position, lookup=[];
  for (let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const axis=Math.abs(x)>.49 ? 0 : Math.abs(y)>.49 ? 1 : Math.abs(z)>.49 ? 2 : -1;
    if (axis<0 || Math.abs(x)+Math.abs(y)+Math.abs(z)>1.28) continue;
    const octant=(x>0?1:0)|(y>0?2:0)|(z>0?4:0);
    lookup[3*octant+axis]=i;
  }
  const indices=Array.from(geometry.index.array), first=indices.length;
  const u=new T.Vector3(),v=u.clone(),w=u.clone();
  function face(a,b,c) {
    u.fromBufferAttribute(p,a);
    v.fromBufferAttribute(p,b).sub(u);
    w.fromBufferAttribute(p,c).sub(u);
    if (v.cross(w).dot(u)>0) indices.push(a,b,c);
    else indices.push(a,c,b);
  }
  function quad(a,b,c,d) {face(a,b,c);face(a,c,d);}
  for (let i=0;i<8;i++) {
    const k=3*i;
    face(lookup[k],lookup[k+1],lookup[k+2]);
    for (let axis=0;axis<3;axis++) {
      const x=(axis+1)%3, y=(axis+2)%3;
      if (!(i&(1<<axis))) {
        const j=3*(i|(1<<axis));
        quad(lookup[k+x],lookup[k+y],lookup[j+y],lookup[j+x]);
      }
      if (!(i&((1<<x)|(1<<y)))) {
        quad(lookup[k+axis],lookup[k+3*(1<<x)+axis],
          lookup[k+3*((1<<x)|(1<<y))+axis],lookup[k+3*(1<<y)+axis]);
      }
    }
  }
  geometry.setIndex(indices);
  geometry.setDrawRange(0,first);
  return first;
}
// Instance rigid accessories across the pack. Each articulated suit keeps
// its own streaming vertex buffer and participates in the same visibility pass.
function batchRiders(T, scene, crew) {
  const batches = new Map();
  // A spherical detail with radius r projects a silhouette error of
  // r*(1-cos(pi/n)) for an n-sided ring. Below 5 output pixels a ten-sided
  // ring stays within a quarter pixel. Keep near details at full density.
  const small = new T.SphereGeometry(1, 10, 8);
  small.setIndex(MeshLayout.small.indices);
  const medium = new T.SphereGeometry(1, 12, 10);
  medium.setIndex(MeshLayout.medium.indices);
  const view = new T.Vector3();
  function reserve(geometry, node) {
    const key = [geometry.id, geometry.type !== 'BoxGeometry' && node.material.shininess > 10, node.material.map?.id].join(':');
    if (!batches.has(key))
      batches.set(key, {
        geometry,
        material: node.material,
        depth: node.customDepthMaterial,
        shadow: node.castShadow,
        capacity: 0
      });
    const batch = batches.get(key);
    batch.shadow ||= node.castShadow;
    batch.capacity++;
    return batch;
  }
  for (const rider of crew) {
    rider.parts = [];
    rider.root.removeFromParent();
    rider.root.traverse((node) => {
      if (!node.isMesh) return;
      const batch = reserve(node.geometry, node);
      const tiny = rider !== crew[0] && node.geometry.type === 'SphereGeometry' && !node.material.transparent;
      rider.parts.push({
        node, batch, active: batch,
        small: tiny ? reserve(small, node) : null,
        medium: tiny ? reserve(medium, node) : null
      });
    });
  }
  for (const batch of batches.values()) {
    const material = batch.material.clone();
    if (material.isMeshPhongMaterial) material.onBeforeCompile = batch.material.onBeforeCompile;
    material.color.set(0xffffff);
    let geometry = batch.geometry;
    if (geometry.type === 'BoxGeometry' && material.isMeshPhongMaterial) {
      geometry=geometry.clone();
      batch.bevel=bevelRange(T,geometry);
      batch.metal=new T.InstancedBufferAttribute(new Uint8Array(batch.capacity),1,true);
      geometry.setAttribute('metal',batch.metal);
      material.shininess=4;
      material.specular.set(0x080a16);
      material.onBeforeCompile=hardwareLight;
    }
    const mesh = new T.InstancedMesh(geometry, material, batch.capacity);
    mesh.customDepthMaterial = batch.depth;
    mesh.setColorAt(0, material.color);
    mesh.name = 'Rider parts';
    mesh.castShadow = batch.shadow;
    // The pack is ordered by seat. Shadow only the prefix ending at
    // the last possible caster. Keep the full colour pass intact.
    if (batch.shadow) {
      mesh.onBeforeShadow = () => {
        batch.visibleCount = mesh.count;
        mesh.count = batch.casterEnd;
      };
      mesh.onAfterShadow = () => { mesh.count = batch.visibleCount; };
    }
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    batch.mesh = mesh;
    mesh.visible = false;
    scene.add(mesh);
  }
  // Paint is static for each kit. Upload colours again only when visibility
  // changes the order of instances, never just because a joint moved.
  function update(camera, pixels) {
    const scale = camera ? pixels * 0.5 * camera.projectionMatrix.elements[5] : 0;
    for (const batch of batches.values()) {
      batch.mesh.count = batch.casterEnd = 0;
      batch.repaint = false;
      batch.owners ||= [];
    }
    for (const rider of crew) {
      if (!rider.root.visible) continue;
      rider.root.updateMatrixWorld(true);
      for (const part of rider.parts) {
        const { node, batch, small, medium } = part;
        if (small && scale) {
          view.setFromMatrixPosition(node.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
          const radius = node.matrixWorld.getMaxScaleOnAxis();
          // A small hysteresis band keeps the same mesh through tiny camera shifts.
          const near = -view.z - radius;
          const pixels = near <= 0 ? Infinity : Math.max(radius * scale / near, batch.shadow ? radius * 32 : 0);
          // At seven pixels the twelve-sided ring has <0.24 px radial
          // error, with the same bound in the 512 px, 16 m shadow map.
          part.active = pixels < (part.active === small ? 5 : 4.5) ? small :
            pixels < (part.active === medium ? 7 : 6.5) ? medium : batch;
        } else part.active = batch;
        const bucket = part.active,
          mesh = bucket.mesh;
        if (bucket.owners[mesh.count] !== node) {
          bucket.owners[mesh.count] = node;
          mesh.setColorAt(mesh.count, node.material.color);
          if (bucket.metal) bucket.metal.array[mesh.count] = node.material.shininess>10 ? 255 : 0;
          bucket.repaint = true;
        }
        mesh.setMatrixAt(mesh.count++, node.matrixWorld);
        if (node.castShadow && rider.casting !== false) bucket.casterEnd = mesh.count;
      }
    }
    // Keep the denser roundover for a close camera and the locker.
    const distance = scale ? -view.setFromMatrixPosition(crew[0].root.matrixWorld)
      .applyMatrix4(camera.matrixWorldInverse).z : 0;
    for (const batch of batches.values()) {
      const { mesh, repaint, metal, bevel }=batch;
      if (bevel) {
        batch.coarse = scale>0 && distance>3.6 && scale/distance<(batch.coarse ? 208 : 190);
        mesh.geometry.setDrawRange(batch.coarse ? bevel : 0,
          batch.coarse ? mesh.geometry.index.count-bevel : bevel);
      }
      mesh.visible = !!mesh.count;
      if (!mesh.visible) continue;
      batchRiders.upload(mesh.instanceMatrix, mesh.count);
      if (repaint) {
        batchRiders.upload(mesh.instanceColor, mesh.count);
        if (metal) batchRiders.upload(metal,mesh.count);
      }
    }
  }
  // A menu equipment change replaces only the instance buffers and cloned
  // paints. The rider factory still owns the shared body geometry.
  update.dispose = () => {
    small.dispose();
    medium.dispose();
    for (const { mesh, metal } of batches.values()) {
      if (metal) mesh.geometry.dispose();
      mesh.removeFromParent();
      mesh.dispose();
      mesh.material.dispose();
    }
  };
  return update;
}

// Dynamic batches are packed from zero every frame. Reuse the range record
// even when Three clears its list after upload. A culled frame can leave a
// pending range, so always replace it, including on a return to full capacity.
batchRiders.upload = function upload(attribute, count) {
  if (!count) return;
  attribute.clearUpdateRanges();
  if (count < attribute.count) {
    const prefix = (attribute.liveRange ??= { start: 0, count: 0 });
    prefix.count = count * attribute.itemSize;
    attribute.updateRanges.push(prefix);
  }
  attribute.needsUpdate = true;
};
