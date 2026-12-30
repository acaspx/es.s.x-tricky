// A small articulated 3D rig. Coordinates start in board space and are projected after rotation.
'use strict';

// Keep cosmetic follow-through outside the simulation and saved ghosts.
const wristHistory = new WeakMap();
function settleWrist(rider, pose, side, arm, glove) {
  if (rider.time == null) return;
  let hands = wristHistory.get(rider);
  if (!hands) wristHistory.set(rider, hands = [[], []]);
  const prev = hands[side > 0 ? 1 : 0];
  const dt = rider.time - prev[3];
  const mix = dt>0 && dt<.125 && !pose.reach && !pose.kick && !pose.crash
    ? Math.exp(-23*dt) : 0;
  for (let i=0; i<3; i++) {
    const target = glove[i]-arm[i];
    prev[i] = mix ? target + (prev[i]-target)*mix : target;
    glove[i] = arm[i]+prev[i];
  }
  prev[3] = rider.time;
}
function drawRider(c, rider, x, y, scale, color = '#ff5017', hero = false) {
  const { spin = 0, flip = 0, lean = 0, hand = 0, down = 0, air = 0, squat = 0, rail = null, boost = false, special = 0, windup = 0 } = rider;
  const pi = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs;
  const nova = hero && rider.rider === 'nova';
  const motion=Rhythm.pose(rider, rider.time||0,nova);
  const { move, fit } = motion, crouch=.88-motion.top;
  // The projector uses positive depth toward the camera.
  const yaw = spin-motion.boardYaw;
  const lip=rail?.kicker ? Ride.railPitch(rail,rider.z)*Math.min(1,(rider.z-rail.z)/3) :
    air && rider.launchFrom==='rail' ? (rider.takeoffPitch || 0)*Math.max(0,1-air/.23) : 0;
  const pitch=flip+motion.crash*pi+move.flip+lip;
  const id = hero && rider.rider, profile = hero && Ride.roster.get(id);
  // On snow rotate about the edge of the deck in board space. Only
  // airborne rolls and presses should lift the full length of a tip.
  const onEdge=!air && !rail && !down && !special;
  const tilt=motion.lead*(onEdge ? -.24*motion.tilt : motion.bank+move.bank);
  const terrain=onEdge && Number.isFinite(rider.z) && typeof Ride!=='undefined' ?
    Ride.crossSlope(rider.x,rider.z)+(rider.h ? Ride.lipBank(rider)/(1+Ride.width(rider.z)/11) : 0) : 0;
  const rollFace=Math.atan(terrain), faceSin=sin(rollFace), faceCos=cos(rollFace);
  const edgeAngle=onEdge ? motion.bank+.24*motion.tilt : 0;
  const edgeSin=sin(edgeAngle), edgeCos=cos(edgeAngle);
  const cy = cos(yaw), sy = sin(yaw), cp = cos(pitch), sp = sin(pitch), ct = cos(tilt), st = sin(tilt);
  if (hero) color = profile.color;
  if (rider.gear) color = rider.gear.color;
  const ink = '#091634', dark = '#15254a', mid = '#284477', light = '#3e5e91', neon = hero ? profile.deck : '#e2fe12';
  const shadow = rider.gear?.trim || (hero ? profile.trim : '#162855'), bright = rider.gear?.coat ? '#eeffff' : hero ? neon : '#f4ffff';
  const origin = motion.air ? .78 - crouch * .6 : .14;
  const lift = onEdge ? .17*abs(edgeSin)+.8*abs(st) : 0;
  const transform = ([a, b, d]) => {
    a *= motion.lead;
    b -= origin;
    if (onEdge) {
      const height = b*edgeCos + d*edgeSin;
      d = d*edgeCos - b*edgeSin;
      const local = a*ct - height*st;
      const Y = a*st + height*ct, Z = sy*local + cy*d;
      const X=cy*local-sy*d, H=Y+origin+lift;
      return [X*faceCos-H*faceSin, -(X*faceSin+H*faceCos)+.245*Z, Z];
    }
    const u = cy * a - sy * d, v = sy * a + cy * d;
    const X = u * ct - b * st, Y = u * st + b * ct, Z = Y * sp + v * cp;
    return [X, -(Y * cp - v * sp + origin + lift) + 0.245 * Z, Z];
  };
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const poly = (arr, fill, edge, w = 0.012) => {
    c.beginPath();
    arr.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b));
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = w;
      c.stroke();
    }
  };
  const seg = (a, b, col, w) => {
    c.beginPath();
    c.moveTo(a[0],a[1]);
    c.lineTo(b[0],b[1]);
    c.lineWidth = w;
    c.strokeStyle = col;
    c.stroke();
  };
  const dot = (a, rx, ry, col, edge, angle = 0) => {
    c.beginPath();
    c.ellipse(a[0], a[1], rx, ry, angle, 0, pi * 2);
    c.fillStyle = col;
    c.fill();
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = 0.016;
      c.stroke();
    }
  };
  const mix = (a, b, t) => a.map((n, i) => n * (1 - t) + b[i] * t);
  const push = (a, dx, dy) => [a[0] + dx, a[1] + dy, a[2]];
  const queue = [];
  const layer = (z, fn) => queue.push({ z, fn });
  const part = (a, b, w1, w2, base, hi, shade, offset = 0, band = false) => {
    a = transform(a);
    b = transform(b);
    layer((a[2] + b[2]) * 0.5 + offset, () => {
      const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const nx=-sin(angle),ny=cos(angle);
      const p = (t, n) => {
        const w = (w1 * (1 - t) + w2 * t) * n;
        return [a[0]*(1-t)+b[0]*t+nx*w,a[1]*(1-t)+b[1]*t+ny*w];
      };
      c.beginPath();
      c.arc(a[0],a[1],w1,angle+pi*.5,angle+pi*1.5);
      c.arc(b[0],b[1],w2,angle-pi*.5,angle+pi*.5);
      c.closePath();
      // A rounded end overlaps the next sleeve or pant leg even when a
      // bent knee points straight into the camera. Shade across the width.
      if (hero) {
        const l = p(.5, -1), r = p(.5, 1);
        const fabric = c.createLinearGradient(l[0],l[1],r[0],r[1]);
        fabric.addColorStop(0, shade);
        fabric.addColorStop(.24, base);
        fabric.addColorStop(.71, base);
        fabric.addColorStop(.94, hi);
        fabric.addColorStop(1, base);
        c.fillStyle = fabric;
        c.fill();
        seg(p(.14,-.7), p(.88,-.75), '#0616334a', .012);
        seg(p(.18,.66), p(.75,.69), '#ffffff4d', .008);
        for (const t of [.16,.83]) {
          seg(p(t,-.72),p(t+.09,-.06),'#13183038',.014);
          seg(p(t+.026,-.72),p(t+.106,-.04),'#ffffff38',.009);
        }
      } else {
        c.fillStyle=base;
        c.fill();
      }
      // Follow the taper with two unbroken seams, leaving the joint open.
      c.beginPath();
      for (const edge of [-.985,.985]) {
        const l=p(.015,edge), r=p(.985,edge);
        c.moveTo(l[0],l[1]); c.lineTo(r[0],r[1]);
      }
      c.strokeStyle=ink;
      c.lineWidth=hero ? .009 : .012;
      c.stroke();
      if (!hero) poly([p(0, -0.77), p(0.25, -1), p(0.89, -0.98), p(1, -0.74), p(1, 0.62), p(0.83, -0.4), p(0.72, -0.02), p(0.52, -0.55), p(0.3, -0.38)], shade);
      if (!hero) poly([p(0.02, 0.72), p(0.28, 0.87), p(0.68, 0.99), p(0.48, 0.58), p(0.61, 0.22), p(0.23, 0.56)], hi);
      if (band) {
        poly([p(0.62, -1), p(0.79, -1), p(0.86, 1), p(0.71, 1)], ink);
        poly([p(0.55, -1), p(0.60, -1), p(0.69, 1), p(0.64, 1)], '#f9f1e4');
      }
    });
  };

  // Nose and tail, sidewall, die-cut deck graphic
  const rim = FieldPrint.rims[FieldPrint.shape(id, rider.gear?.board)] || FieldPrint.rims[0];
  const board = ([u, v, w]) => {
    w *= motion.lead;
    if (motion.contact) return transform(Rhythm.deckPoint(move,u,v,w,[0,0,0]));
    if(!special && !motion.arch) return transform([u,v,w]);
    const {rx,ry,rz}=move;
    if (id === 'riff') {
      const a = u*cos(ry)+w*sin(ry), z = w*cos(ry)-u*sin(ry);
      const b = v*cos(rx)-z*sin(rx);
      return transform([a*cos(rz)-b*sin(rz)+move.x, a*sin(rz)+b*cos(rz)+move.y, v*sin(rx)+z*cos(rx)+move.z]);
    }
    const a=u*cos(rz)-v*sin(rz), b=u*sin(rz)+v*cos(rz);
    const z=w*cos(ry)-a*sin(ry);
    return transform([a*cos(ry)+w*sin(ry)+move.x,b*cos(rx)-z*sin(rx)+move.y,b*sin(rx)+z*cos(rx)+move.z]);
  };
  const deck = rim.map(board);
  const kit = hero && FieldPrint.sample(document,rider.rider,rider.gear);
  layer(cp * 0.79 + 0.12 * st, () => {
    // One projected extrusion replaces a draw per rim segment. The edge
    // follows the board's local normal, including when it is inverted.
    const edge=board([0,-.022,0]), centre=board([0,0,0]);
    const dx=edge[0]-centre[0], dy=edge[1]-centre[1];
    poly(deck.map(a=>push(a,dx,dy)),ink,ink,.012);
    poly(deck, rider.gear?.deck || neon, ink, .009);
    if(kit) {
      // Project the flat portion as two axes, clipping the decal to the curved tips.
      const len = FieldPrint.span(FieldPrint.shape(id, rider.gear?.board));
      const [a,b]=board([-len,.058,-.218]), [d,e]=board([len,.058,-.218]), [g,h]=board([-len,.058,.218]);
      const reverse=(d-a)*(h-b)<(e-b)*(g-a);
      c.save();
      c.clip();
      c.transform(d-a,e-b,g-a,h-b,a,b);
      if(reverse){c.translate(0,1);c.scale(1,-1);}
      c.drawImage(reverse?kit.base:kit.top,0,0,1,1);
      c.restore();
    } else {
      for(const u of [-.63,0,.63])seg(board([u-.065,.058,-.14]),board([u+.065,.058,.14]),ink,.095);
    }
    if (hero) {
      c.beginPath();
      c.moveTo(deck[0][0],deck[0][1]);
      for(let i=1; i<deck.length/2; i++) c.lineTo(deck[i][0],deck[i][1]);
      c.strokeStyle='#ebffffb8'; c.lineWidth=.007; c.stroke();
    }
  });
  const top = motion.top, shoulder = top + .38 * fit.height;
  // The projected rig uses the same travelling wave and binding contacts.
  const prone = motion.worm;
  const spine = (upright,h,d=0) => {
    const a=motion.pitch, u=motion.arch || motion.back;
    if (prone) return mix(upright,[motion.hips-h*sin(a),top+h*cos(a),d],prone);
    if (u) return mix(upright,[motion.hips+d,top+.55*h,-.85*h],u);
    return upright;
  };
  for (const sign of[-1, 1]) {
    const foot = Rhythm.foot(motion,sign), knee = [motion.hips*.5+.047*motion.arc+sign * (fit.stance + .06) * (motion.showBoard ? .75 : 1), 0.48 - 0.45 * crouch, 0.12 + crouch * 0.76], hip = [motion.hips+sign * 0.14, top - 0.03, -0.05 - crouch * 0.23];
    knee[0] += .065*motion.weight + .038*motion.change;
    knee[1] += .036*sign*motion.weight;
    knee[2] += .046*motion.flex;
    hip[2] -= .035*motion.flex;
    if (motion.orbit) {
      const t=motion.orbit;
      knee[0] += (sign*.33-knee[0])*t;
      knee[1] += ((hip[1]+foot[1])*.5+.055*sign-knee[1])*t;
      knee[2] += (.32+.09*sign-knee[2])*t;
    }
    if (motion.lotus) {
      knee[2] -= .15*motion.lotus;
      knee[0] += .097*sign*motion.lotus;
      knee[1] += .18*motion.lotus;
    }
    if (prone) {
      const bent = mix(knee,[-.41,.234+.075*sin(motion.wavePhase-.85),sign*.14],prone);
      const joint = mix(hip,[motion.hips,top,sign*.125],prone);
      for(let i=0;i<3;i++) { knee[i]=bent[i]; hip[i]=joint[i]; }
    }
    knee[1]+=.33*(motion.arch+motion.back)+.18*motion.free;
    part(foot, knee, (id==='cosmo' ? .134 : .111)*fit.pants, .103*fit.pants, dark, light, ink, 0.01);
    if(hero) {
      const a=transform(foot), b=transform(knee);
      layer((a[2]+b[2])/2-.02,()=>{
        c.save();
        c.translate(a[0]*.64+b[0]*.36,a[1]*.64+b[1]*.36);
        c.rotate(Math.atan2(b[1]-a[1],b[0]-a[0]));
        c.fillStyle=neon;
        c.fillRect(-.026,-.12,.052,.24);
        c.restore();
      });
    }
    part(knee, hip, .103*fit.pants, .126*fit.pants, mid, light, dark, 0.02);
    const ankle = motion.pivot && sign > 0 ? move.rx : motion.back || motion.free ? move.rx - (sign < 0 ? .92*motion.free : 0) : 0;
    const sole = z => [foot[0],foot[1]-.008-z*sin(ankle),foot[2]+z*cos(ankle)];
    part(sole(-.13), sole(.146), .11, .092, ink, mid, '#02091c', -.04);
    const shoe = rider.gear?.shoe;
    if (shoe?.value) {
      const cuff = foot.map((v,i)=>v+(knee[i]-v)*shoe.height);
      part(foot,cuff,.125,.148,shoe.shell,shoe.accent,ink,-.07);
      part(foot.map((v,i)=>v+(cuff[i]-v)*.87),cuff,.15,.15,shoe.accent,shoe.accent,ink,-.09);
    }
    const boot = transform(foot);
    layer(boot[2] - 0.13, () => {
      seg(push(boot, -0.055, -0.045), push(boot, 0.045, -0.027), '#f0f3f6', 0.028);
      if (hero) {
        seg(push(boot,-.07,-.005),push(boot,.069,.008),neon,.027);
        seg(push(boot,-.07,.067),push(boot,.064,.074),ink,.024);
      }
      seg(push(boot, -0.072, 0.036), push(boot, 0.07, 0.043), mid, 0.04);
    });
    const arm = spine([motion.hips+sign*.238*fit.width-.22*motion.roll, shoulder+motion.roll*.2*sign, -sign*.078+.07-.32*motion.pitch],.36,sign*.22);
    const glove=Rhythm.arm(motion,sign);
    // Riley holds the deck like a guitar. Its depth is already in board space.
    if (!motion.contact) {
      if (!(id === 'riff' && special)) {
        const contact = Math.max(prone, motion.rotor, motion.clutch);
        glove[2] *= 2*contact-1;
      }
      settleWrist(rider,motion,sign,arm,glove);
    }
    const extension = Math.hypot(glove[0]-arm[0],glove[1]-arm[1],glove[2]-arm[2]);
    const reach = .79*fit.height + .07*motion.reach;
    const slack = .11*(1-motion.reach)*(1-motion.kick);
    const soft = reach - slack;
    const limit = extension > soft && slack > .001 ? reach - slack*Math.exp((soft-extension)/slack) : reach;
    const span = motion.back || (motion.contact && sign < 0) ? extension : Math.min(extension, limit);
    if (span < extension)
      for (let i=0; i<3; i++) glove[i] = arm[i] + (glove[i]-arm[i])*span/extension;
    const elbow=mix(arm,glove,.5);
    const bend = (.40*fit.height)**2 - span*span*.25;
    const fold = Math.sqrt(.001+.5*(bend+Math.hypot(bend,.003)));
    // Project the elbow hint perpendicular to the shoulder-wrist axis.
    // Both segments now keep their length through grabs and sharp leans.
    const axis=glove.map((v,i)=>(v-arm[i])/Math.max(.00001,span));
    const hint=[sign*(.66+.1*motion.settle)-.12*motion.weight,-.68,-.86-.42*motion.reach-.17*motion.settle];
    if (prone) {
      hint[0] += (-.47-hint[0])*prone;
      hint[1] += (.64-hint[1])*prone;
      hint[2] += (sign*1.16-hint[2])*prone;
    }
    const project=(v)=>{
      const dot=v[0]*axis[0]+v[1]*axis[1]+v[2]*axis[2];
      for(let i=0;i<3;i++)v[i]-=dot*axis[i];
      return v;
    };
    const n=Math.hypot(...project(hint));
    if(n<.49) {
      const pole=project([sign,-.24,-.16]);
      for (let i=0;i<3;i++) hint[i]+=pole[i]*.59*(1-n*n/.2401)**2;
    }
    const amount=fold/Math.max(.00001,Math.hypot(...hint));
    for(let i=0;i<3;i++) elbow[i]+=hint[i]*amount;
    if (prone) elbow[1] = Math.max(elbow[1],.14*prone);
    const contrast = rider.gear?.coat===5 || id==='riff' || (nova && sign>0);
    part(arm, elbow, .096*fit.sleeve, .083*fit.sleeve, contrast ? shadow : color, bright, shadow, 0, true);
    if (rider.gear?.coat >= 4) {
      const piping = rider.gear.coat === 6 ? '#ffce42' : bright;
      part(mix(arm,elbow,.22), mix(arm,elbow,.4), .1*fit.sleeve, .095*fit.sleeve, piping, piping, shadow, 0, true);
    }
    part(elbow, glove, .083*fit.sleeve, .066*fit.sleeve, color, bright, shadow, -0.012);
    const g = transform(glove);
    // The mitten overlaps its cuff even when the hand reaches away
    // from the camera and the arm is almost entirely foreshortened.
    layer(Math.min(g[2]-.055, (transform(elbow)[2]+g[2])*.5-.024), () => {
      dot(g, 0.081, 0.098, id==='vesper' ? '#fff' : ink);
      seg(push(g, -0.058, -0.046), push(g, 0.023, -0.067), mid, 0.027);
      dot(push(g, -sign * 0.068, 0.012), 0.042, 0.045, dark);
    });
  }
  const waist = spine([motion.hips-.03, top - 0.1, -0.055],-.03);
  const neck = spine([motion.hips-.3*motion.roll+.06, shoulder + 0.03, 0.082 + crouch * 0.22],.41);
  part(waist, neck, .193*fit.width, .245*fit.width, color, bright, shadow, 0.026);
  const emblem = transform([motion.hips-.2*motion.roll-.085, top + 0.174, -0.18]);
  if (!prone && !motion.arch && cy > 0.12 && cp > -0.65) {
    layer(emblem[2] - 0.021, () => {
      c.save();
      c.translate(emblem[0], emblem[1]);
      c.rotate(-tilt + pi * (1 - cp) / 2);
      c.scale(0.42 + 0.48 * cy, 0.88);
      if(kit)c.drawImage(kit.bib,-.155,-.158,.34,.34);
      else {
        c.fillStyle='white';
        for(let j=-1;j<=1;j++)c.fillRect(j*.067-.02,j?-.039:-.085,.041,j?.078:.17);
      }
      c.restore();
    });
  }
  const hood = transform(spine([motion.hips-.3*motion.roll+.05, shoulder + 0.005, 0.009],.39));
  layer(hood[2] - 0.076, () => {
    dot(hood, 0.20, 0.109, shadow, ink, -tilt);
    seg(push(hood, -0.118, -0.015), push(hood, 0.10, 0.008), color, 0.10);
    seg(push(hood, -0.134, -0.055), push(hood, 0.035, -0.051), bright, 0.021);
  });
  const hd = transform(spine([motion.hips-.39*motion.roll+.093, shoulder + 0.225, 0.12 + crouch * 0.23],.64));
  layer(hd[2] - 0.116, () => {
    c.save();
    c.translate(hd[0], hd[1]);
    c.rotate(-tilt + pitch);
    c.scale(.9, .9);
    if(id==='vesper'){
      dot([0,-.026],.279,.316,'#6928ba',ink);
      for(const d of [-1,1]) for(let i=0;i<10;i++)
        dot([d*(.17+i*.026),.05+i*.037+.032*sin(i+air*8)],.048,.06,'#e7eaff');
    }
    dot([0, 0], 0.195, 0.211, ink, ink);
    dot([-0.013, -0.028], 0.176, 0.169, nova ? '#f1fdff' : id==='rook' ? '#ffbc10' : id==='mika' ? '#00bca8' : dark);
    if (!hero) {
      if (rider.name === 'AZUL') {
        poly([[-.181,-.13],[-.14,-.289],[.134,-.289],[.18,-.13]],'#102249',ink);
        seg([-.148,-.173],[.149,-.173],'#39f6db',.024);
        poly([[-.328,-.202],[-.234,-.149],[.221,-.149],[.325,-.202],[.243,-.088],[-.24,-.088]],'#12234d',ink);
        dot([0,-.173],.022,.022,'#effaff');
      }
      if (rider.name === 'KAI') seg([-.16,-.105],[.266,-.105],'#ff5d1a',.043);
      if (rider.name === 'BEA') dot([-.033,-.231],.073,.07,'#ff90fd',ink);
      if (rider.name === 'SOL') for (const d of [-1,1]) dot([d*.187,.007],.049,.091,color,ink);
      if (rider.name === 'REX') seg([-.14,-.091],[.124,-.145],'#ffce3d',.053);
    }
    if(id==='zen') {
      for(let j=-3;j<=3;j++) {
        const a = [.05*j,-.11], b = [.109*j+.047*sin(air*8+j),.36+.05*cos(4*j)];
        seg(a,b,j%2?'#42221c':'#281819',.075);
        if(j%2) dot([b[0]*.91,b[1]-.065],.032,.026,'#ffc055');
      }
      seg([-.19,-.12],[.195,-.12],'#09baa6',.084);
      seg([-.18,-.151],[.19,-.151],'#ffac2d',.025);
      for(let j=-5;j<=5;j++) dot([.044*j,.47-.008*j*j],.035,.035,j%3?'#97431e':'#ffb836',ink);
    }
    if(id==='riff') {
      for (let j=-3;j<=3;j++) poly([[.048*j-.09,-.07],[.048*j+.085,-.31+.016*Math.abs(j)],[.048*j+.035,-.05]],j===-1||j===2?neon:'#100c1d',ink);
      for (const d of [-1,1]) {
        dot([d*.18,.013],.084,.118,'#ff2041',ink);
        dot([d*.18,.013],.045,.07,'#fff',ink);
      }
    }
    if(id==='jett') {
      seg([-.171,-.081],[.23,-.081],neon,.032);
      for (const d of [-1,1]) {
        dot([d*.215,.02],.086,.113,'#ff6103',ink);
        dot([d*.222,.02],.061,.081,ink);
      }
    }
    if(id==='cosmo') {
      for(let i=0;i<21;i++) dot([.248*sin(2.4*i),-.095-.22*abs(cos(i*2.4))],.109,.118,i%2?'#ff7118':'#c23509','#7a2108');
      seg([-.218,-.091],[.218,-.091],neon,.06);
    }
    if(id==='rook') {
      dot([0,.22],.35,.132,'#ffedcf',ink);
      for(const d of [-1,1])dot([d*.19,.074],.074,.138,'#ffedcf',ink);
    }
    if(id==='mika') for(const d of [-1,1]){
      poly([[d*.04,-.16],[d*.176,-.333],[d*.21,-.09]],'#00bca8',ink);
      poly([[d*.09,-.16],[d*.165,-.27],[d*.173,-.12]],'#ff3184');
    }
    if (nova) {
      dot([-0.056,-0.211],0.069,0.068,'#fff',ink);
      for (const d of [-1,1]) dot([.12+d*.045,-.163-d*.012],.051,.049,'#ff208a','#9f075a');
      dot([.12,-.163],.023,.023,'#fff');
      for (const d of [-1,1]) {
        for (let i=0;i<9;i++) dot([d*(0.13+i*0.025)-i*0.023,0.09+0.032*i+0.04*sin(i*0.7+air*7)],0.038,0.036,i===7||i===3?'#ff3285':i===6||i===2?'#fff':ink);
      }
    }
    poly([[-0.169, -0.074], [-0.125, -0.146], [-0.03, -0.19], [0.038, -0.182], [-0.061, -0.15], [-0.116, -0.066]], light);
    seg([-0.18, 0.014], [0.18, 0.014], '#030d25', 0.065);
    seg([-0.18, 0.005], [0.17, 0.005], '#446298', 0.021);
    const turn=sin(yaw+motion.head),face=cos(yaw+motion.head);
    if (face < .52 && id==='cosmo') {
      const x=turn*.106;
      dot([x,.096],.164,.131,'#ffcdb5',ink);
      seg([x-.046,.174],[x+.046,.174],'#fff',.021);
      for (const d of [-1,1]) {
        dot([x+d*.045,.149],.052,.014,'#af451b');
        for(let i=0;i<3;i++) dot([x+d*(.09+.014*i),.132+.011*(i%2)],.005,.005,'#ba683a');
        dot([x+d*.098,.028],.088,.088,'#34edce','#ffb61a');
        dot([x+d*.098-.02,-.006],.034,.009,'white');
      }
    } else if (face < 0.52) {
      const pos = turn * 0.158;
      dot([pos, 0.025], 0.035 + 0.143 * (1 - face) / 2, 0.081, rider.name==='AZUL' ? '#078dff' : nova || id==='vesper' || id==='mika' ? neon : '#ff7e09', ink);
      seg([pos - 0.027, 0.004], [pos + 0.031, -0.004], '#ffdd4d', 0.041);
      dot([pos + 0.02, -0.01], 0.012, 0.012, 'white');
    } else {
      seg([0.01, -0.011], [0.01, 0.041], '#effaff', 0.05);
      seg([0.009, -0.012], [0.01, 0.025], mid, 0.017);
    }
    c.restore();
  });
  queue.sort((a, b) => b.z - a.z).forEach(entry => entry.fn());
  c.restore();
  return deck;
}
