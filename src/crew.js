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
    [-.1,.111,lower],[.07,.144,lower],[.26,.153,lower],[.46,.152,lower],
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
  if (id==='cosmo') for (let i=10;i<17;i++) pants[i][1] *= 1+.024*(i-10);
  if (palette.style===2 || palette.style===5)
    for (let i=2;i<17;i++) sleeve[i][1] *= i%3===1 ? .965 : 1.08;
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
      return { t, radius: radius*fitScale, rise, slope, tilt, scale: 32767/Math.sqrt(1+tilt*tilt) };
    });
  }
  const arm = profile(sleeve,fit.sleeve*.82), leg = profile(pants,fit.pants*.88);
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
    const side = limb<2 ? section : (10-section)%10;
    if (!sleeve && i>=collar) {
      if (i===collar || side===2 || i===16) return shoe.accent;
      if (i%2 && (side===0 || side===9)) return 0xf4fbff;
      return base;
    }
    if (i<2 || i>17) return base;
    if (sleeve && palette.style===7 && i<6) return 0xfffae5;
    if (sleeve && palette.style===8 && (side===2 || side===3)) return side===3 ? accent : stripe;
    if (id==='cosmo' && (sleeve || i>10))
      return [coat,trim,accent,0xff7812,0x23ebdf][Math.floor((i+side*2+limb)/2)%5];
    if (sleeve && (palette.style===1 || palette.style===4) && (i+side)%8<3) return trim;
    if (sleeve && palette.style===3 && i>11) return trim;
    if (!sleeve) {
      if (side===2 && i<14) return id==='rook' || id==='riff' ? trim : tape;
      if (i>=8 && i<=11 && (section<2 || section===9)) return ink;
      return base;
    }
    if (id==='rook' && i<9) return (i+side)%5<2 ? ink : coat;
    if (id==='jett' && i<13 && (side===2 || side===3)) return i>8 ? accent : ink;
    if (id==='nova' && i<12) {
      if (side===2 || i===8) return 0x6affdf;
      if (side===3 || i===7) return 0xfff4fb;
      return limb===3 && i<7 ? trim : coat;
    }
    if (id==='riff' && i>=8 && i<=13) return (side+Math.floor(i/2))%2 ? trim : ink;
    if (id==='mika' && i>6 && i<13 && Math.abs(i-9)<=Math.abs(side-5)*.57) return accent;
    if (id==='vesper' && i>=3 && i<15 && (side+i)%8<2) return stripe;
    if (id==='zen' && i>=8 && i<=12) return (side+i)%3===0 ? tape : trim;
    return base;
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
        paint.multiplyScalar(hem ? .62 : fold ? .79 : cuff ? 1.13 : 1);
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
        const shade = (seam ? .69 : 1) * (i === 10 || i === 17 ? .8 : i===11 || i===18 ? 1.12 : 1);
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
  const finish = finishTile(T,driver);
  const clothPaint = shader=>fabricLight(shader,finish);
  const printPaint = shader=>printLight(shader,finish);
  const V = T.Vector3,
    up = new V(0, 1, 0),
    white = 0xf6fbff,
    ink = 0x0c1230,
    slate = 0x262e52;
  // The turntable has one rider and a close camera. Racing keeps the
  // precomputed index order and the original texture and vertex budgets.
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
  // Fit the shell once per cut. Keep the same topology on every pose.
  // Width at the hem, waist and shoulders, then depth of the quilting.
  const cuts = {
    nova:[.98,.87,1,.004], jett:[1.08,1.04,1.09,.011],
    mika:[.93,.92,.98,.008], rook:[1.02,1.04,1.13,.014],
    vesper:[.90,.83,1.03,.003], riff:[1.01,.94,1.08,.004],
    zen:[1.02,.97,1,.008], cosmo:[1,.86,1.06,.006]
  };
  const shells = new Map();
  function jacket(id) {
    if (shells.has(id)) return shells.get(id);
    const [hem,waist,chest,fold] = cuts[id] || [1,.98,1,.006];
    const rows = [[0,-.127],[.24,-.122],[.284,-.092],[.301,-.06],
      [.305,-.04],[.296,-.017],[.305,.011],[.299,.027]];
    for (let i=0;i<4;i++) {
      const y=.031+i*.073;
      rows.push([.288,y],[.291+fold,y+.018],[.292+fold,y+.047],[.29,y+.065]);
    }
    rows.push([.294,.336],[.282,.372],[.241,.41],[.17,.432],[0,.437]);
    // Roll the back of the collar into a padded horseshoe. The inner
    // seam turns down behind the neck, sharing the jacket's draw and UVs.
    const hood = rows.length-1;
    if (id!=='pack') rows.splice(hood,1,[.222,.393],[.265,.398],[.298,.43],
      [.305,.466],[.296,.493],[.291,.497],[.294,.504],[.277,.528],
      [.233,.536],[.204,.513],[.192,.465],[0,.421]);
    const shape = new T.LatheGeometry(rows.map(([x,y])=>new T.Vector2(x,y)),studio ? 44 : 32);
    const pos = shape.attributes.position;
    // Baked fabric occlusion follows the original cut and deforms with it.
    const tones = new T.Float32BufferAttribute(pos.count*3,3);
    shape.setAttribute('color',tones);
    const thread = new T.Uint8BufferAttribute(pos.count*3,3,true);
    shape.setAttribute('thread',thread);
    for (let i=0;i<pos.count;i++) {
      const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i);
      const a=Math.max(0,Math.min(1,(y+.04)/.152));
      const b=Math.max(0,Math.min(1,(y-.112)/.192));
      const fit=hem+(waist-hem)*a+(chest-waist)*b;
      // Twin seams on each side of the zipper and back panel.
      thread.setXYZ(i, .5+x*1.54, (y+.127)/.565, Math.min(1,Math.abs(Math.abs(x)-.166)*20));
      const row = i%rows.length;
      if (id!=='pack' && row>=hood) {
        const rear = Math.max(0,z*3.2), front = Math.max(0,-z*3);
        const pleat = .018*rear*Math.sin(20*x+.6);
        const lip = row-hood, tone = lip===5 ? .48 : lip===6 ? 1.22 : lip>=9 ? .56 : .97;
        tones.setXYZ(i,tone,tone,tone+.035);
        thread.setXYZ(i,.5+x*1.4,.74+.022*lip,Math.min(1,Math.abs(x)*19));
        pos.setXYZ(i,x*(.986+pleat),y+.034*rear-.078*front+pleat,.069+z*(1.06+pleat));
        continue;
      }
      const foldWave = Math.sin(12*x-6*z+1.1)*Math.sin(19*y+5*x);
      const drape = a*(1-b)*(.016*Math.sin(9*x+6*z)+foldWave*.014);
      const panel = Math.abs(x) > .18 && Math.abs(z) < .19;
      const under = y < -.06 ? .67 : y > .38 ? .82 : panel ? .84 : 1;
      const stitch = y>.028 && y<.33 && i%rows.length%4 === 0;
      const tone = under*(stitch ? .81 : 1);
      tones.setXYZ(i,tone,tone,tone + .035*(1-tone));
      pos.setXYZ(i,x*fit,y+drape,z*(.78+.22*fit));
    }
    shape.computeVertexNormals();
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
  const patch = new T.PlaneGeometry(0.326, 0.326);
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
    head.scale.set(depth / fit.width, depth / fit.height, 1);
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
      const bib = printed(studio ? FieldPrint.canvas(document,512,512,c=>{
        c.scale(2,2);
        FieldPrint.bib(c,id);
      }) : art.bib);
      bib.alphaTest = .42;
      prints.push(board, bib);
      const snowboard = new T.Mesh(boardGeo, board);
      snowboard.castShadow = true;
      deck.add(snowboard);
      const back = new T.Mesh(patch, bib),
        front = new T.Mesh(patch, bib);
      back.position.set(0, .129, .22);
      back.scale.setScalar(.8);
      front.position.set(0, 0.171, -0.222);
      front.rotation.y = Math.PI;
      front.scale.setScalar(0.84);
      torso.add(back, front);
    } else if (ghost) {
      mesh(deck, boardGeo, top, true);
    } else {
      teamDeck ??= printed(FieldPrint.canvas(document, 1024, 416, FieldPrint.team));
      const board = teamDeck.clone();
      board.onBeforeCompile = printPaint;
      board.color.set(top);
      deck.add(new T.Mesh(boardGeo, board));
    }
    const shell = jacket(tailored ? id : 'pack');
    // Quilted shell, hem, shoulder stripes, reflective insignia.
    if (tailored && (mika || vesper)) {
      // Short structured jacket over a continuous high-waisted ski suit.
      const waist = vesper ? 0x201334 : 0x112444;
      form(torso, tube, waist, 0, .021, 0, .25, .223, .191);
      form(torso,shell,coat,0,.16,0,.954,.685,.691);
      oval(torso, trim, 0, .102, 0, .269, .042, .215);
      oval(torso, waist, 0, -.086, 0, .31, .112, .219);
      for (const d of [-1,1]) {
        box(torso, accent, .159*d,.037,-.15,.033,.18,.036).rotation.z = -.59*d;
        box(torso, white, .183*d,.027,.137,.023,.195,.035).rotation.z = -.41*d;
      }
      box(torso, white, 0,-.079,-.237,.088,.063,.025,true).rotation.z = .78;
    } else {
      form(torso,shell,coat,0,0,0,1,1,.702);
      oval(torso,trim,0,-.082,0,.301,.039,.209);
      oval(torso,coat,0,-.104,0,.284,.044,.199);
    }
    if (tailored && gear?.coat===7) {
      // Shearling shoulder yoke, storm flap and double-entry pouch.
      oval(torso,0xfffae5,0,.376,-.012,.356,.113,.235);
      box(torso,trim,0,.023,-.202,.389,.154,.09);
      box(torso,white,0,.069,-.253,.329,.014,.012);
      for(const d of [-1,1]){
        oval(torso,0xfffae5,d*.218,.309,-.129,.123,.104,.125);
        box(torso,ink,d*.168,.013,-.25,.016,.115,.013).rotation.z=-d*.35;
      }
    } else if (tailored && gear?.coat===8) {
      // Short racing shell, iridescent piping and a raised collar.
      form(torso,tube,trim,0,.417,0,.254,.21,.229,true);
      for (const d of [-1,1]) {
        box(torso,trim,d*.173,.243,0,.098,.279,.36).rotation.z=-d*.59;
        box(torso,white,d*.163,.107,0,.246,.024,.404,true).rotation.z=d*.39;
        box(torso,accent,d*.251,.31,-.078,.122,.078,.237).rotation.z=-d*.36;
      }
    } else if (tailored && (gear?.coat===2 || gear?.coat===5)) {
      for (let i=0;i<4;i++) oval(torso, i===0 ? trim : coat, 0,.068+.087*i,0,.318,.078,.215);
    } else if (tailored && (gear?.coat===1 || gear?.coat===4)) {
      for (const d of [-1,1])
        box(torso, trim, d*.18,.19,0,.085,.348,.355).rotation.z = -.37;
    } else if (tailored && gear?.coat===3) {
      oval(torso, trim, 0,.048,0,.323,.105,.226);
      box(torso, ink, 0,.05,-.221,.302,.022,.022);
    }
    oval(torso, trim, 0, 0.4, 0.062, 0.3, 0.15, 0.228);
    if (!tailored) oval(torso, coat, 0, 0.442, 0.062, 0.281, 0.126, 0.216);
    else for (const d of [-1,1]) {
      // Padded throat, drawcord and crimped ferrule.
      box(torso,trim,d*.125,.411,-.185,.151,.084,.062).rotation.z=d*.32;
      box(torso,ink,d*.106,.343,-.219,.016,.12,.019).rotation.z=d*.15;
      box(torso,accent,d*.115,.287,-.222,.025,.046,.026,true).rotation.z=d*.15;
    }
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
    if (gear?.coat >= 4 && gear.coat <= 6) {
      // Reflective piping and champion epaulettes use the existing rigid batch.
      for (const side of [-1, 1]) {
        const shade = gear.coat === 6 ? 0xffce42 : gear.coat === 5 ? trim : white;
        const band = box(torso, shade, side * 0.222, 0.33, 0, 0.105, 0.09, 0.347);
        band.rotation.z = -side * 0.31;
        if (gear.coat === 6) box(torso, white, side * 0.21, 0.24, 0, 0.064, 0.032, 0.354);
      }
      oval(torso, gear.coat === 6 ? 0xffce42 : accent, 0.015, -0.062, 0, 0.326, 0.036, 0.235);
    }
    const fitted = nova || mika || vesper;
    head.position.set(.04, fitted ? .662 : .646, -.062);
    head.rotation.y = -0.76;
    const skin = id==='AZUL' ? 0xf2ad79 : nova ? 0xbe6941 : mika ? 0xf6ac79 : vesper ? 0xffcfa7 :
      rook ? 0x874525 : cosmo ? 0xffcdb5 : zen ? 0xbc683e : riff ? 0xf5b48e : 0xd78450;
    oval(head, skin, 0, -.012, -.012, .16, .192, .175);
    if (tailored) {
      // The goggles sit above a raised scarf. Leave the lower face open.
      const lip = fitted ? (vesper ? 0x950956 : 0xb0183d) : 0x56202a;
      oval(head, trim, 0, -.19, .025, .183, .068, .165);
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
      for (let j=0;j<23;j++) {
        const a=j*2.4, t=(j+.35)/23, r=.259*Math.sqrt(1-t*t);
        const x=r*Math.cos(a), z=r*Math.sin(a);
        const size=.081+.031*(.5+.5*Math.cos(3.7*j));
        const y = .116+t*.26-(z>.02 ? .058 : 0);
        form(head,curl,ginger[j%4],x,y,z+.036,size,size*1.14,size).rotation.set(a,t*7,-a*.64);
        if (hero) {
          const edge = .78*size;
          form(head,curl,ginger[(j+1)%3],x+edge*Math.cos(a+.48),y+.46*size,
            z+.036+edge*Math.sin(a+.48),.035,.049,.036).rotation.set(t*6,-a,a*.86);
        }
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
        for(let n=0;n<4;n++) {
          const x=.066+.014*n, y=-.077-.011*(n%2);
          const z=-.012-.175*Math.sqrt(1-(x/.16)**2-((y+.012)/.192)**2);
          oval(head,0xb76a42,d*x,y,z,.0048,.0041,.0049);
        }
        box(torso,0xffbd26,d*.08,.298,-.214,.026,.33,.031,true).rotation.z=-d*.49;
      }
      oval(torso,0xffb81b,0,.151,-.234,.072,.072,.018,true);
      oval(torso,trim,0,.151,-.251,.05,.05,.009);
      oval(torso,accent,0,.151,-.26,.024,.024,.008);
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
    if (hero) {
      for (const d of [-1, 1]) {
        box(head, accent, d * 0.204, 0.04, 0, 0.015, 0.045, 0.064);
        box(head, ink, d * 0.211, 0.04, 0, 0.006, 0.045, 0.014);
      }
      form(torso, bandShape, accent, 0, -0.08, 0, 0.34, cosmo ? .026 : .038, 0.247);
    }
    if (hero && !ghost) {
      // A double seam and zip pulls sit just outside the back print.
      for (const d of [-1,1]) {
        oval(torso, trim, .216*d, .143, .141, .021, .151, .032).rotation.z = -.14*d;
        box(torso, white, .218*d, .203, .172, .018, .054, .015).rotation.z = -.14*d;
        box(head, accent, .059*d, .046, .201, .013, .04, .013).rotation.z = -.27;
      }
      // High-contrast seams stay visible during a spin. Rigid parts inherit
      // the parent transform and share the same accessory batch.
      box(torso, ink, 0, 0.344, -0.198, 0.022, 0.18, 0.027);
      box(torso, accent, 0, 0.396, -0.224, 0.035, 0.062, 0.013);
      if (!cosmo) box(head, white, 0.032, 0.056, -0.236, 0.035, 0.014, 0.01).rotation.z = 0.21;
      for (const d of [-1, 1]) {
        box(torso, trim, d * 0.257, 0.038, 0.077, 0.047, 0.146, 0.144).rotation.x = 0.27;
        box(torso, white, d * 0.264, 0.093, 0.096, 0.051, 0.013, 0.126).rotation.x = 0.27;
      }
    }
    if (nova) {
      oval(head, white, 0, .27, .055, .073, .075, .073);
      if (tailored) for (const d of [-1,1]) {
        // Embroidered snow stars and inlaid shoulder tabs.
        for (const a of [.12,.92]) box(head,coat,.126*d,.172,-.124,.019,.079,.027).rotation.z=a;
        box(torso,accent,.243*d,.333,.061,.118,.042,.27,true).rotation.z=-d*.35;
      }
      if (tailored) {
        for (const d of [-1,1]) {
          oval(head, ink, d*.155, -.029, -.043, .031, .091, .068);
          box(torso, white, d*.222, .126, -.128, .029, .246, .04).rotation.z = -d*.34;
        }
        form(head,tube,0xff328e,0,.141,0,.196,.021,.197);
        // Satin bow tied above the goggle strap, pearl knot, mint piping.
        for (const d of [-1,1]) {
          oval(head,0xf60772,.14+d*.049,.175+d*.012,-.123,.068,.058,.037).rotation.z=d*.42;
          box(head,0xff4595,.14+d*.025,.132,-.136,.037,.099,.018).rotation.z=d*.48;
          oval(head,0xffc543,.185*d,-.092,-.071,.02,.041,.017,true);
          oval(head,white,.185*d,-.131,-.071,.014,.016,.014,true);
          box(torso,0x71ffdf,.193*d,.271,.185,.032,.224,.048).rotation.z=-d*.46;
        }
        oval(head,white,.14,.175,-.158,.031,.031,.027,true);
      }
    }
    if (hero && !ghost) {
      for (const d of [-1, 1]) {
        box(head, trim, d*.125, .122, .132, .04, .046, .097).rotation.y = .56 * d;
        box(head, white, d*.087, .044, .192, .043, .011, .012).rotation.y = .48 * d;
      }
    }
    // Small highlights follow the head or collar through every grab.
    // Keep the kit accents independent of the equipped outer layer.
    if (tailored) for(const d of [-1,1]) {
      if (id==='jett') {
        oval(head,accent,d*.303,0,.012,.009,.052,.052);
        oval(head,ink,d*.311,0,.012,.009,.031,.031);
        oval(head,white,d*.319,0,.012,.005,.009,.009);
      } else if(mika) {
        for(let j=0;j<3;j++)
          box(head,white,d*.157,.204+.026*j,.064,.056-.012*j,.011,.012).rotation.z=d*.5;
      } else if(rook) {
        oval(head,ink,d*.263,-.027,.034,.014,.076,.068);
        box(head,0xffcb51,d*.277,-.027,.034,.013,.062,.062).rotation.x=.785;
      } else if(vesper) {
        box(head,white,d*.068,.15,-.177,.145,.018,.026).rotation.z=d*.4;
        box(head,0xff5da8,d*.123,.176,-.157,.037,.037,.034).rotation.z=.785;
      } else if(riff) {
        for(let j=-1;j<=1;j++)
          box(head,accent,d*.291,.009,.012+.015*j,.007,j ? .026 : .052,.009);
      } else if(zen) {
        for(let j=0;j<3;j++)
          box(head,j===1?white:0xff8737,d*(.036+j*.052),.112,.199-.018*j*j,.023,.023,.017).rotation.z=.785;
      } else if(cosmo) {
        oval(head,white,d*.116,.054,-.256,.006,.019,.006,true).rotation.z=.58;
        box(torso,white,d*.031,.183,-.255,.009,.043,.012).rotation.z=d*.7;
      }
    }
    // A personal keepsake at the hip, visible from the chase camera.
    // Use the same batched primitives as the goggles and jacket trim.
    const clip = tailored ? group(torso) : null;
    if (clip) {
      clip.position.set(.232,.015,.202);
      box(clip, ink,0,-.014,0,.053,.082,.03);
      box(clip, white,0,-.04,.015,.065,.018,.024);
      if (zen) {
        for (let i=0;i<5;i++) oval(clip, [accent,white,trim,accent,white][i],
          .011*Math.sin(i),-.066-.033*i,.01,.021,.021,.021,true);
      } else if (cosmo) {
        for (const [r,c] of [[.071,ink],[.055,0xffbf35],[.031,trim],[.011,white]])
          oval(clip,c,0,-.118,.043-.4*r,r,r,.013,true);
      } else if (rook || id==='jett') {
        box(clip,ink,0,-.117,0,.116,.142,.073);
        box(clip,trim,0,-.093,.032,.114,.066,.023);
        if (rook) box(clip,slate,.042,.007,0,.015,.135,.024);
        for (let j=0;j<3;j++)
          box(clip,j ? white : accent,0,-.086-.023*j,.047,.069,.011,.012);
      } else if (vesper) {
        for (const [i,c] of [white,accent].entries())
          box(clip,c,0,-.09-.076*i,.017,.062,.062,.031).rotation.z=.785;
      } else if (riff) {
        for(let j=0;j<8;j++)
          box(clip, [ink,accent,white,ink][j%4],.042*(j%2-.5),-.073-.042*(j>>1),0,.044,.044,.03);
      } else {
        // Ribbon pair on Yuna, a striped race pass on Nova.
        for(const d of [-1,1]) {
          const tag = group(clip);
          tag.position.set(.018*d,-.05,0);
          tag.rotation.z = d*(nova ? .04 : .31);
          box(tag,d>0 ? accent : trim,0,-.085,0,.047,.17,.022);
          for(const y of [-.116,-.144]) box(tag,white,0,y,.013,.046,.013,.01).rotation.z=.36;
        }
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
        if (tailored && j%2)
          form(lock,tube,cream,0,-len*.66,.128,.048,.022,.054).rotation.x=-.29;
        const shade = j%2 ? hat : 0x4b2a1d;
        oval(lock,shade,0,-len*.20,.04,.049,len*.32,.054).rotation.x = -.36;
        oval(lock,shade,0,-len*.64,.132,.045,len*.35,.051).rotation.x = -.29;
        if (j%2 || !j) form(lock,tube,j%3 ? gold : jade,0,-len*.73,.145,.046,.056,.054).rotation.x=-.29;
        locks.push({ lock, j });
      }
      if (tailored) {
        for (let j=-6;j<=6;j++) {
          const u = j/6;
          oval(torso, !j ? jade : j%3 ? 0x923c1a : gold,
            u*.226, .166 + .262*u*u, -.269 + .115*u*u, .039,.039,.039, true);
        }
        for (const d of [-1,1]) {
          oval(head,hat,.077*d,-.135,-.105,.063,.061,.056).rotation.z=-d*.41;
          for (let j=0; j<3; j++)
            box(torso,[gold,cream,trim][j],.149*d,.288+.032*j,.211,.334,.026,.053).rotation.z=.43*d;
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
      if (tailored) for(const d of [-1,1])
        for (let i=0;i<3;i++) box(torso,white,d*.218,.31-i*.073,-.166,.042,.042,.032,true).rotation.z=.78;
      oval(head, hat, -.115, .125, -.176, .059, .16, .044).rotation.z = -.69;
      for (const d of [-1,1]) {
        for (const [x, radius, tint] of [[.197,.127,hat],[.224,.114,accent],[.243,.084,white],[.254,.061,ink]])
          oval(head, tint, d*x, .006, .012, .034, radius, radius);
        box(head, white, d*.287, .009, .012, .007, .044, .048).rotation.x = .79;
        for (let j = 0; j < 4; j++) {
          box(torso, j % 2 ? white : ink, d*.256,.29,.123 - .077*j,.115,.078,.078).rotation.z = -.38*d;
          box(torso, white, d*(.055 + .061*j), -.071, .237 - j*j*.006, .03,.03,.022).rotation.z = .79;
        }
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
        box(torso,0xffcb41,d*.074,.305,-.209,.026,.25,.028,true).rotation.z=-d*.57;
        box(torso,ink,d*.26,-.046,.048,.103,.205,.247);
      }
      oval(torso,0xffcb41,0,.194,-.235,.048,.048,.013,true);
      for (const d of [-1, 1])
        box(torso, accent, d * 0.23, 0.26, 0.157, 0.053, 0.33, 0.058).rotation.z = -d * 0.32;
    }
    if (mika) {
      oval(torso, accent, 0, 0.45, 0.15, 0.34, 0.145, 0.255);
      for (const d of [-1, 1]) {
        oval(head,0x161233,d*.161,-.068,.055,.063,.178,.137).rotation.z=.16*d;
        oval(head,0x231943,d*.116,.093,-.141,.089,.046,.051).rotation.z=d*.41;
        for (const a of [0,.785]) box(head,0xffed98,d*.191,-.077,-.076,.017,.077,.024,true).rotation.z=a;
        oval(torso,0xff4891,d*.063,.38,-.217,.077,.049,.034).rotation.z=d*.35;
        box(head, hat, d * 0.149, 0.214, 0, 0.151, 0.194, 0.118).rotation.z = d * 0.5;
        box(head, 0xff3184, d * 0.154, 0.225, 0, 0.086, 0.107, 0.123).rotation.z = d * 0.5;
      }
    }
    if (rook) {
      if (tailored) for (const d of [-1,1]) {
        box(head,ink,.069*d,.184,-.164,.12,.027,.03).rotation.z=-d*.48;
        box(head,white,.069*d,.214,-.148,.12,.011,.021).rotation.z=-d*.48;
        box(torso,0xffbd3a,d*.29,.283,-.121,.103,.088,.064,true).rotation.z=d*.79;
      }
      oval(torso, 0xffedcf, 0, 0.394, 0.042, 0.409, 0.143, 0.279);
      for (const d of [-1, 1]) {
        oval(head, 0xffedcf, d * 0.185, -0.032, 0.043, 0.07, 0.17, 0.141);
        oval(head, hat, d * 0.212, -0.024, 0.04, 0.059, 0.129, 0.108);
        oval(torso, trim, d * 0.287, 0.309, 0, 0.146, 0.145, 0.185);
      }
    }
    if (vesper) {
      oval(head, 0x7b2eeb, 0, 0.035, 0.112, 0.265, 0.32, 0.25);
      for (const d of [-1, 1]) {
        for (let i=0;i<5;i++) {
          const a=.65*i;
          oval(torso,i%2?0xdad9fa:white,d*.301*Math.sin(a),.395+.025*Math.cos(4*a),.256*Math.cos(a),.083,.101,.082);
        }
        oval(head,0xd9dcff,d*.137,.123,-.112,.108,.103,.065).rotation.z=d*.56;
        oval(head, 0x451479, d * 0.19, -0.014, 0.002, 0.072, 0.245, 0.148);
        oval(head, white, d * 0.166, -0.047, -0.123, 0.043, 0.222, 0.055).rotation.z = d * 0.22;
      }
    }
    // Sculpt the silhouette, using the same box and sphere batches as the
    // shell. Hair, neck guards and folds keep the rider readable from behind.
    if (hero && !ghost) {
      if (mika) box(torso, trim, .014, .016, .245, .55, .052, .04).rotation.z = -.26;
      for (const d of [-1, 1]) {
        if (nova) {
          oval(head, accent, d * .166, -.086, -.025, .047, .067, .062);
          box(torso, white, d*.225,.25,.171,.061,.253,.074).rotation.z = -.46*d;
        } else if (id === 'jett') {
          box(head, trim, d*.17, .125, .067, .05, .062, .214).rotation.x = -.33;
          box(torso, white, d*.242, .268, -.138, .048, .27, .066).rotation.z = d*.33;
        } else if (rook) {
          for (let i = 0; i < 4; i++)
            oval(torso, i % 2 ? 0xffe8be : 0xfff8da, d*(.074+.08*i),.41,.285-.018*i*i,.083,.105,.079);
        } else if (vesper) {
          for (let i = 0; i < 2; i++)
            box(head, i ? white : accent, d*(.094+.013*i),.158+.057*i,.334-.032*i,.216,.028,.04)
              .rotation.set(0,.33*d,.52*d);
        }
        if (gear?.coat === 6) {
          box(torso, accent, d*.217,.208,-.174,.12,.06,.06).rotation.z = d*.72;
          box(torso, white, d*.222,.15,-.169,.123,.023,.064).rotation.z = d*.72;
        }
      }
    }
    // Rider-specific details share the existing rigid part batches.
    const tails = [];
    if (hero && !ghost) for (const d of [-1, 1]) {
      if (nova || vesper) {
        const tail = group(torso);
        tail.position.set(d * (nova ? 0.19 : 0.21), nova ? 0.38 : 0.02, 0.15);
        const length = (nova ? 0.36 : 0.46) + d * 0.04;
        const width = nova ? 0.054 : 0.116;
        box(tail, nova ? accent : trim, 0, 0, length / 2, width, 0.022, length);
        box(tail, nova ? white : accent, 0, 0, length - 0.06, width, 0.025, 0.035);
        tails.push({ tail, d });
      } else if (rook) {
        box(head, ink, d * 0.226, -0.125, 0.035, 0.046, 0.125, 0.05);
        box(head, accent, d * 0.226, -0.153, 0.035, 0.055, 0.028, 0.06);
        box(torso, ink, d * 0.312, 0.298, 0.165, 0.112, 0.06, 0.046).rotation.z = d * 0.35;
      } else if (mika) {
        for (let j = 0; j < 2; j++)
          box(torso, j ? white : ink, d * 0.142, 0.432 + j * 0.045, 0.376, 0.194, 0.028, 0.029)
            .rotation.set(0, d * 0.35, d * 0.27);
      } else {
        for (let j = 0; j < 3; j++)
          box(head, j ? ink : white, d * 0.099, 0.188, 0.075 - j * 0.057, 0.055, 0.042, 0.022)
            .rotation.z = -d * 0.41;
      }
    }
    const lower = gear?.coat === 8 ? 0x18122f : gear?.coat === 7 ? 0x2f3561 : gear?.coat === 5 ? trim : riff ? 0x140f1f : mika ? 0x153560 : vesper ? 0x241846 : slate;
    // Keep the printable deck isolated for the locker. The hardware follows
    // the deck transform even when one or both boots leave their bindings.
    const hardware = tailored ? group(body) : null;
    if (hardware) hardware.name = 'Bindings';
    const suit = tailored && ridingSuit(T, body, fit, id, {
      coat, trim, accent, ink, lower, shoe: gear?.shoe, style: gear?.coat, upper: gear?.coat === 5 || riff ? trim : coat,
      shin: gear?.coat === 6 ? trim : ink, tape: gear?.coat === 6 ? 0xffd344 : accent,
      stripe: rook ? ink : mika ? 0xffcf10 : white
    }, gpu, finish);
    const limbs = [],
      plaits = [];
    for (const d of [-1, 1]) {
      const boot = group(body);
      boot.name = 'Boot';
      const shoe = gear?.shoe;
      oval(boot, shoe?.shell || ink, 0, .012, -.03, .111, .092, .189);
      if (tailored && shoe?.value) {
        const leather = shoe.accent;
        const high = shoe.value===3;
        box(boot, leather, 0,-.052,-.041,.211,high ? .062 : .028,.326);
        box(boot, shoe.shell,0,.086,-.078,.211,.122,.105).rotation.x=.27;
        for (let i=0;i<3;i++) {
          box(boot, white,0,.073+.031*i,-.147+.011*i,.173,.014,.021).rotation.z=i%2 ? .1 : -.1;
          box(boot, ink,0,-.08,-.15+i*.115,.204,.026,.049);
        }
        box(boot, leather,d*.111,.063,.008,.018,.056,.176,true).rotation.x=-.45;
        box(boot, white,d*.123,.063,.003,.016,.046,.045,true);
        box(boot, leather,0,.092,.142,.158,.048,.018);
      }
      box(boot, slate, 0, -.06, -.029, .186, .06, .302);
      if (tailored) {
        // The articulated tongue, toe bumper and heel tab come away with
        // the boot during a one-foot kick. The highback stays on the deck.
        const leather=shoe?.accent || accent;
        box(boot,shoe?.shell || slate,0,-.021,-.174,.174,.064,.087).rotation.x=.14;
        box(boot,leather,0,-.052,-.199,.166,.022,.048).rotation.x=.12;
        box(boot,leather,0,.135,.109,.066,.108,.034).rotation.x=-.13;
        if (!shoe?.value) {
          box(boot,ink,0,.094,-.086,.15,.13,.084).rotation.x=.32;
          for (const side of [-1,1])
            box(boot,white,0,.102,-.131,.15,.015,.022).rotation.set(.31,0,.24*side);
        }
      }
      box(boot, white, 0, 0.038, -0.129, 0.174, 0.038, 0.06);
      if (hero && !ghost) {
        const mount = group(hardware);
        mount.position.set(d*fit.stance,.138,0);
        mount.rotation.y = -d*.16;
        oval(mount,trim,0,.086,.128,.118,.15,.036).rotation.x=-.21;
        box(mount,ink,0,-.079,0,.232,.034,.296);
        // Split heel cup with a reflective rim and a ratchet on each boot.
        box(mount,white,0,.192,.142,.134,.024,.023,true).rotation.x=-.21;
        box(mount,slate,d*.113,.031,.077,.033,.091,.087).rotation.x=-.41;
        box(mount,accent,d*.131,.035,.083,.014,.045,.045,true).rotation.x=.78;
        box(mount,white,d*.109,.041,.043,.025,.031,.12,true).rotation.x=-.3;
        box(mount,ink,0,.121,.158,.136,.07,.026).rotation.x=-.21;
        for (const side of [-1,1])
          box(mount,accent,side*.036,.119,.174,.082,.021,.015).rotation.z=side*.38;
        box(boot,shoe?.accent || trim,0,.096,.079,.184,.044,.057,true);
        for (const z of [-.133,-.055,.023,.101])
          box(boot,ink,d*.089,-.074,z,.041,.026,.039);
        box(boot, accent, 0, -.078, -.04, .192, .018, .284);
        box(mount, ink, 0, 0.062, -0.098, 0.203, 0.05, 0.055).rotation.x = 0.36;
        box(mount, accent, d * 0.088, 0.051, -0.102, 0.04, 0.054, 0.056, true).rotation.x = 0.36;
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
        // Local Y runs wrist to fingertip. Wrap a shaped palm over the
        // grip, separating the index pad from the three curled fingers.
        mitt.name='Gauntlet';
        mitt.scale.set(fit.sleeve,depth,fit.sleeve);
        oval(mitt,leather,0,-.007,0,.081,.094,.069);
        box(mitt,leather,d*.018,.053,-.009,.103,.085,.102).rotation.x=-.27;
        box(mitt,vesper ? 0xcdd7ef : slate,-d*.043,.052,-.011,.037,.092,.099).rotation.x=-.36;
        box(mitt,trim,0,-.018,.05,.117,.079,.044).rotation.z=-d*.19;
        box(mitt,accent,0,-.014,.074,.076,.018,.008).rotation.z=d*.29;
        form(mitt,bandShape,leather,0,-.068,0,.094,.048,.09);
        form(mitt,bandShape,accent,0,-.051,0,.092,.013,.088);
      }
      const thumb = oval(body, vesper ? white : slate, 0, 0, 0, .041*depth, .061*depth, .041*depth);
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
        a.set(d * .131, -.018, .015).multiply(torso.scale)
          .applyQuaternion(torso.quaternion)
          .add(torso.position);
        c.fromArray(Rhythm.foot(p,d,hand));
        const inside = d * p.weight;
        // Change the knee pole with the pelvis, maintaining separation
        // as the rider lies lengthwise and both legs kick off the tail.
        if (p.orbit) joint(.416*fit.legs,
          d*(.48-.21*p.orbit), -.1+.22*p.orbit, -1);
        else if (p.worm) joint(.416*fit.legs, d*.48*(1-p.worm)-.15*p.worm,
          -.1-.29*p.worm, p.worm*(1+.92*d)-1);
        else joint(.416 * fit.legs,
          d * (.48 + p.lotus*1.8 - .14*p.flex) + .26*p.lean + .24*p.weight + .6*p.counter + .22*p.turn,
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
        if (p.pivot && d > 0) boot.rotation.set(p.move.rx,p.move.ry-.16,p.move.rz,'XYZ');
        if (p.back || p.free) {
          const kick = d < 0 ? p.free : 0;
          boot.rotation.set(p.move.rx-.92*kick, -d*.16+.32*kick, p.move.rz+1.3*kick, 'XYZ');
        }
        a.set(d * .237, .335, -.015).multiply(torso.scale)
          .applyQuaternion(torso.quaternion)
          .add(torso.position);
        c.fromArray(Rhythm.arm(p, d, hand));
        // Restrict reach to keep shoulders attached while tucking and twisting.
        const reach = .79 * fit.height + .07 * p.reach;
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
        else joint(.4 * fit.height, d * (.66 + .1*p.settle) - .12*p.weight,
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
        thumb.position.add(m.set(-.066 * d, -.015, -.041).multiplyScalar(fit.sleeve).applyQuaternion(mitt.quaternion));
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
      // Look through the turn. Counter the shell roll and lead the
      // shoulders with the next edge before the boots cross neutral.
      head.rotation.set(-p.pitch * .64 + .36 * p.reach - .2 * tilt - .22*p.worm + .18*p.point*p.disco,
        p.head - .20 * p.turn, -p.roll * .58, 'YXZ');
      for (const limb of limbs) limb(p);
      for (const child of reflected) child.scale.x = p.lead*Math.abs(child.scale.x);
      if (suit) suit.commit();
      let previous;
      const clock = s.reduced ? 0 : t;
      if (clip) {
        const flutter = s.reduced ? 0 : p.speed*(.12*Math.sin(clock*9)+.055*Math.sin(clock*16));
        clip.rotation.set(-.22-.56*p.speed+flutter, .48-.2*p.lean, .12-.36*p.lean+flutter);
      }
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
          d * ((vesper ? 0.164 : 0.105) + 0.02 * i + (i%2 ? -.007 : .007)) +
            i * (0.012 * Math.sin(7 * clock - i * 0.43) - 0.031 * p.lean - 0.018 * p.turn + 0.017 * p.counter),
          (vesper ? 0.714 : 0.61) -
            ((vesper ? 0.047 : 0.028) - 0.018 * p.speed) * i +
            0.018 * Math.sin(clock * 8 - i * 0.67) + 0.012 * i * (p.coil + p.spring) -
            0.065 * p.bend,
          0.116 + (vesper ? 0.059 : 0.049) * i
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
    finish.dispose();
    for (const geometry of [ball, curl, tube, cube, ...shells.values(), patch, ...decks.values()]) geometry.dispose();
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
