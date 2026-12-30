/* PeakShredX | Simulation in metres and seconds. The renderer and input layer are separate. */
'use strict';
const Ride = (() => {
  const roster = typeof module !== 'undefined' ? require('./roster') : Roster;
  // Initialise the shared score formatter once before riding. A cold locale
  // lookup on the first landing otherwise stalls some JS runtimes.
  const format = new Intl.NumberFormat('en-US').format;
  const mountains = typeof module !== 'undefined' ? require('./courses') : Mountains;
  const length = mountains.length,
    dt = 1 / 120,
    edge = 10.25,
    gravity = 16,
    linkDuration = 5.4,
    pressDuration = 2,
    superDuration = 2.12,
    superTime = superDuration + .12,
    neutralCadence = roster.get("nova").cadence;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  // One active mountain per game window. Course geometry is shared by the
  // fixed-step simulation and both renderers, including the trick rings.
  const { courses } = mountains;
  const descent = (g,z) => mountains.descent(g,z,!!classicTerrain);
  const dropHeight = g => (classicTerrain && g?.v13Drop) || g?.drop || 0;
  // Previous challenge links need the exact approach, edge and lip they
  // recorded. v18–20 had the wider piste but no additional downhill cuts.
  let oldDescent = false;
  const cuts = new Array(length);
  const lineAt = z => cuts[Math.floor(z)];
  // Route the brightest facet around the entry rail, then return to
  // the lip. It is a visual guide only. The rider steers the entire way.
  function fastLineX(run,z) {
    if (run.feeder) {
      const rail=run.feeder;
      return -Math.sign(rail.x)*1.85*(1-smooth((z-rail.z-12)/(run.foot-rail.z-26)));
    }
    return run.x*(.48+.52*smooth((z-run.foot+46)/46));
  }
  function glaze(x,z) {
    const run = lineAt(z);
    if (!run) return 0;
    // Leave one matte shoulder through an existing cross-piste ice patch.
    const approachX=run.feeder ? run.x : fastLineX(run,z);
    const across = Math.abs(x-approachX)/run.w;
    const ice=smooth((z-run.start)/16) * (1-smooth((across-.48)/.49));
    if (run.dry) {
      const dry=run.dry;
      const taper=smooth(Math.abs(z-dry.apex)/22);
      const pass=smooth(Math.abs(x+dry.side*4.35)/1.36);
      return ice*(taper+(1-taper)*pass);
    }
    return ice;
  }
  const iceAt = (x,z) => Math.max(mountains.iceAt(course,x,z,!!classicTerrain),
    glaze(x,z)*(course===6 ? .69 : .94));
  // Windblown pockets fan out from alternating shoulders. Keep both the
  // fast line and the landing clear. The renderers sample this same field.
  const drifts = new Array(length + 1);
  function bakeDrifts() {
    drifts.fill(undefined);
    let side = course % 2 ? 1 : -1;
    for (let z = 218 + 17*course; z < length-120; z += 207) {
      const half = 33 + (z % 13);
      if (lineAt(z) || gapAt(z) || mountains.cover(course,z) ||
          ramps.some(f => f.end > z-half-45 && f.z < z+half+32)) continue;
      drifts.fill({z, half, side, x: 2.4 + (z % 5)*.85}, z-half,z+half+1);
      side *= -1;
    }
  }
  function driftAt(x,z,ice) {
    const patch=drifts[Math.floor(z)];
    if (!patch || lineAt(z)) return 0;
    ice ??= iceAt(x,z);
    if (ice>=1) return 0;
    const u=(z-patch.z)/patch.half;
    const across=Math.abs(x*patch.side-patch.x-2.8*u);
    const depth=(1-smooth(Math.abs(u))) * (1-smooth((across-1)/3.6));
    return depth*(1-ice)*(1-mountains.shelter(course,x,z,!!overpass));
  }

  // Speed cost in m/s. Give back glide on descents and in tunnels. A
  // clean arc costs less than scrubbing the tail across the direction of travel.
  function resistance(x,z,ice,slope,depth,slip) {
    const glide = Math.max(ice, .85*mountains.shelter(course,x,z,!!overpass),
      .86*smooth((-slope-.035)/.24));
    return smooth((z-108)/56)*((1-glide)*(1.12+1.4*clamp(slope*4,0,1)+
      1.55*clamp(slip,0,1)) + depth*4.6);
  }
  let course = 0, overpass = null;
  // Keep input, ghost and online coordinates in their original lane space.
  // Only the projection folds the downhill deck under the launch deck.
  // Both reach a common tangent at the start and end of the split.
  function crossing(z) {
    if (!overpass || z<=1198 || z>=1330) return 0;
    const u=Math.min(1,(z-1198)/(overpass.start-1198),(1330-z)/(1330-overpass.end));
    return u*u*u*(10+u*(6*u-15));
  }
  let classicTerrain = false;
  // Pre-18 challenges replay on the recorded course, including its narrower
  // shoulders. Room packets and stored ghosts still use the same lane units.
  let oldPiste = false;
  const trackX = new Float64Array(length+256), trackY = new Float64Array(length+256);
  function readTrack(track,z) {
    const i=Math.floor(z);
    return track[i]+(track[i+1]-track[i])*(z-i);
  }
  const bend = (z) => !oldDescent && z>=0 && z<trackX.length-1 ? readTrack(trackX,z) : classicTerrain==='v13' ? courses[course].v13Bend(z) : classicTerrain ? courses[course].classicBend(z) : courses[course].bend(z);
  const heading = (z) => (bend(z + 3) - bend(z - 3)) / 6;
  const rise = (z) => !oldDescent && z>=0 && z<trackY.length-1 ? readTrack(trackY,z) : classicTerrain==='v13' ? courses[course].v13Rise(z) : classicTerrain ? courses[course].classicRise(z) : courses[course].rise(z);
  // Keep x in board-control space for ghosts and rooms. Project each side onto
  // its own corridor. The centre strip widens into a spine of unrideable snow.
  // Map normalized race lanes onto a variable-width piste. Compress
  // around the gates and tunnel, flare into open bowls. Outside the
  // fence translate scenery without stretching buildings.
  const widths = new Float32Array(length + 1);
  const extraWidth = new Float32Array(length+1);
  const walls = new Float32Array(length+1);
  // Leave the start gantry, passage mouths, cliffs and route merges readable.
  // Each snow transition rolls up from a continuous floor on both sides.
  const bowls = [
    [84,215], [445,565], [1294,1420], [1770,2040], [2412,2618],
    [2754,3006], [3144,3338], [3480,3836], [4016,4402], [4496,4670],
    [4906,5010], [5446,5550]
  ];
  const smooth = v => { const t=clamp(v,0,1); return t*t*(3-2*t); };
  // Carve the centreline once. Integrate headings instead of clamping the
  // position at a bend, so an apex cannot introduce a step in the road.
  // Each pulse returns through neutral before the next entry.
  const sectors = [[148,302],[455,692],[1190,1440],[1660,2020],
    [2290,2570],[2750,2990],[3140,3410],[3990,4350]];
  function bakeDescent() {
    cuts.fill(undefined);
    const trail=courses[course], plan=trail.linePlan;
    for (const f of ramps) {
      f.run = null;
      if (oldDescent || !(f.drop || f.sky==='gorge')) continue;
      const stage=f.drop ? trail.park.drops.indexOf(f.drop)+1 : 0;
      const start=f.end-plan.approaches[stage];
      // Keep the fast line narrower than the forgiving jump surface.
      f.run={start, end:f.end, foot:f.z, x:f.x, w:f.w, stage};
      if (!stage) f.run.feeder=features.find(g=>g.type==='rail' && g.z>=start && g.z<f.z-26 && Math.abs(g.x)<3);
      f.run.dry=trail.glaze.find(g=>g.apex>=start && g.apex<f.z && g.side*f.x<0);
      cuts.fill(f.run,start,f.end+1);
    }
    if (oldDescent) return;
    const arc = new Float64Array(trackX.length);
    for(const [i,[start,end]] of sectors.entries()) {
      for(let z=start;z<end;z++) {
        const t=(z-start)/(end-start);
        arc[z]=plan.turns[i]*Math.sin(Math.PI*t)**2*Math.sin(2*Math.PI*t);
      }
    }
    let height=trail.rise(0), lateral=trail.bend(0);
    trackX[0]=lateral;
    trackY[0]=height;
    for(let z=1;z<trackX.length;z++) {
      const dx=trail.bend(z)-trail.bend(z-1);
      const dy=trail.rise(z)-trail.rise(z-1);
      const run=cuts[z];
      // Roll over a blind crest, fall into the chute, then ease back to
      // the deck's tangent. Preserve each landing's original vertical span.
      const entry=run ? smooth((z-run.start)/24)*smooth((run.foot-z)/22) : 0;
      const tight=run ? smooth((z-run.start)/28)*smooth((run.end-z)/22) : 0;
      const turn=dx*1.58 + arc[z]-arc[z-1];
      const limit=1.085;
      const aim=limit*Math.tanh(turn/limit)*(1-.44*tight);
      lateral+=dx+(aim-dx)*smooth((z-146)/62);
      height+=dy+entry*(-.246-.012*course-.76*dy);
      trackX[z]=lateral;
      trackY[z]=height;
    }
  }
  for (let z=0; z<=length; z++) {
    const ease = (a,b) => {
      const t = clamp((z-a)/(b-a),0,1);
      return t*t*(3-2*t);
    };
    const open = ease(102,212) * (1-ease(465,545)+ease(750,850)) *
      (1-ease(1050,1130)+ease(1160,1250)) * (1-ease(length-126,length-24));
    extraWidth[z] = ease(60,202) * (1-ease(length-204,length-16)) *
      (3.6 + .65*Math.sin(z*.005) + 1.2*ease(1500,2600));
    widths[z] = open * (4.9 + 1.1 * Math.sin(z*.009) + 2.9 * ease(2520,3400));
  }
  function bakeWalls() {
    walls.fill(0);
    if (oldPiste) return;
    for (const [start,end] of bowls) {
      for (let z=start; z<end; z++) {
        const strength=smooth(Math.min(z-start,end-z)/38);
        walls[z]=strength*(oldDescent ? 1 : 1.46)*(4.45+.54*Math.sin(z*.039+course*1.7)+.12*course);
      }
    }
    // Keep any feature crossing the shoulder on its authored slope. Taper
    // out before the plywood starts, rather than bending a rail over the rim.
    for (const f of features) {
      if (Math.abs(f.x)+f.w < 7.35 && !(f.type==='rail' && Math.abs(f.x)>5.8)) continue;
      for (let z=Math.max(0,Math.floor(f.z)-27);z<=Math.min(length,Math.ceil(f.end)+27);z++)
        walls[z]*=smooth(Math.max(f.z-z,z-f.end)/27);
    }
  }
  function wallAt(z) {
    if (z<=0 || z>=length) return 0;
    const i=Math.floor(z);
    return walls[i]+(z-i)*(walls[i+1]-walls[i]);
  }
  // Painted bands follow the outside of the actual bend. A quiet rim
  // on the opposite wall still marks its pop zone.
  function outsideBank(z) {
    if (wallAt(z)<3.1) return 0;
    const turn=heading(z-14)-heading(z+14);
    return Math.abs(turn)>.14 ? Math.sign(turn) : 0;
  }
  function chuteView(s) {
    if (s.reduced || s.flyover) return 0;
    const run=lineAt(s.z);
    if (!run) return 0;
    return smooth((s.z-run.start)/30)*smooth((run.end-s.z)/19)*
      smooth((s.v-12)/16)*(1-smooth((s.h-1)/5));
  }
  function wallHeight(x,z) {
    const u=clamp((Math.abs(x)-7.25)/3.25,0,1);
    return u*u*wallAt(z);
  }
  function width(z) {
    if (z <= 0 || z >= length) return 0;
    const i = Math.floor(z);
    const original=widths[i] + (z-i) * (widths[i+1]-widths[i]);
    return oldPiste ? original : original+extraWidth[i]+(z-i)*(extraWidth[i+1]-extraWidth[i]);
  }
  const spread = (x,z) => x + clamp(x/11,-1,1) * width(z);
  // Arc rings follow the local grade and width. Both projections sample
  // identical edges, including the entry slice shared with open terrain.
  function vaultPoint(side, i, z, inset = 0) {
    const a = Math.max(0,i-1)*Math.PI/16;
    const {arch,cut}=courses[course].linePlan;
    const small = z>=arch[0] && z<=arch[1];
    if (small || (z>=cut[0] && z<=cut[1])) {
      // Flare the long entrance above the second headwall's flight
      // envelope. The two halves meet exactly at the keystone.
      const flare=small ? 0 : 1-smooth((z-cut[0])/80);
      const ribs=Math.sin(z*.115+i*1.72+course)*Math.cos(a);
      const taper=overpass ? (small ? .72 : 2.7)*(.55+.45*Math.sin(z*.14+course+side))*(1-flare) : 0;
      const width=(small ? 13.4 : 16.2)+.52*ribs+4*flare-inset-taper;
      const y=(small ? 15 : 17)+flare*54+((small ? 10 : 14)+ribs-inset)*Math.sin(a);
      return [side*width*Math.cos(a),i===0 ? -2 : y];
    }
    const frozen = course!==1 && course!==2 && course!==6 && z>=1600;
    const rock = frozen && i!==9 ? Math.sin(z*.134 + i*3.18 + side)*1.82 : course===6 && i!==9 ? Math.sin(i*2.76 + z*.087 + side)*1.38 : 0;
    // Alternating buttresses pinch the side walls while leaving the arch
    // above the flight envelope. Do not move the two keystones apart.
    const neck=overpass ? (3.65+1.8*Math.sin(z*.064+course)+1.2*side*Math.cos(z*.132))*Math.cos(a)**2 : 0;
    const r = Math.max(12.6,21+rock+Math.sin(z*.038)*1.7-neck)-inset;
    const x = side*r*Math.cos(a);
    const y = i === 0 ? -2 : 20 + (25 + rock - inset)*Math.sin(a);
    return [x,y];
  }
  // Two steps of solid rock or ice around the opening. Build the outer
  // contour from the same cross-section, always away from the rider.
  function portalPoint(side,i,z,outer) {
    const angle=Math.max(0,i-1)*Math.PI/16;
    const relief=1.5*Math.sin(z*.071+i*1.53+side*Math.cos(angle));
    const rim=outer ? 6+relief+4*Math.cos(angle) : 1.25;
    const [x,y]=vaultPoint(side,i,z,-rim);
    return [x,y,outer ? 1.75+.7*relief : -.55];
  }
  // Cross-section in gate-lane space. Small alternating recesses catch
  // light. The ceiling stays below the skiable snow and clears the rail.
  function underpassPoint(i,z) {
    const side=-overpass.side;
    const half=i>4 ? 1 : -1;
    const k=4-Math.abs(4-i);
    const wave=Math.cos(.27*z+course+half*1.4);
    const radius=[5.55,5.55,5.28+.16*wave,4.48+.35*wave,0][k];
    const clearance=overpass.depth+overpass.rise-4.5;
    const y=[-1.6,2.8,clearance*.63+.42*wave,clearance-1.5+.55*wave,clearance][k];
    return [side*(5.85+half*radius),z,y];
  }
  // Stay on the low side of the divider, including at the inner wall.
  function galleryPoint(i, z, side = mountains.galleryAt(course,z,1)?.side ?? -courses[course].park.side) {
    const a = Math.PI * Math.max(0, Math.min(8, i-1)) / 8;
    const x = side * (6.18 - 5.78 * Math.cos(a));
    const ripple = .72 * Math.sin(z*.17 + i*2.4);
    return [x, i===0 || i===10 ? -1.8 : 9.8 + (10.6+ripple)*Math.sin(a)];
  }
  const forks = [
    { id: 0, start: 266, end: 458, span: 10.4 },
    { id: 1, start: 1198, end: 1330, span: 8.1 },
    { id: 2, start: 2050, end: 2260, span: 12.4 },
    { id: 3, start: 4650, end: 4910, span: 14 },
    { id: 4, start: 5016, end: 5280, span: 17.6 },
    { id: 5, start: 5504, end: 5736, span: 18.8 }
  ];
  const forkIndex = new Uint8Array(length);
  for (const fork of forks) forkIndex.fill(fork.id + 1, fork.start, fork.end);
  function forkAt(z) {
    // Called for each contact, terrain vertex and camera sample.
    const i = forkIndex[Math.floor(z)];
    return i ? forks[i-1] : null;
  }
  function profile(f, z) {
    const t = (z - f.start) / (f.end - f.start);
    return Math.sin(Math.PI * t) ** 2;
  }
  function sideOf(x) {
    return x < 0 ? -1 : 1;
  }
  function highSide(f, id = course) {
    if (f.id === 5) return -courses[id].park.side;
    if (f.id >= 3) return courses[id].park.side;
    if (f.id === 2) return id % 2 ? 1 : -1;
    return id === 1 || (id >= 2 && f.id === 1) ? 1 : -1;
  }
  function route(f, side, id = course) {
    const i = side > 0 ? 1 : 0;
    return { key: f.id * 2 + i, name: courses[id].routes[f.id][i], high: side === highSide(f, id), side };
  }
  // A narrow entrance opens onto a banked shelf outside the main trail.
  // Board coordinates stay compact for rooms and recordings. The outer
  // scenery follows the shelf while the inner trail keeps its usual width.
  const shelves = courses.map((c) => c.shelf);
  const gapAt = (z) => {
    for (const g of courses[course].gaps) if (z >= g.start && z < g.end) return g;
    return null;
  };
  const insideGap = (g, x) => Math.abs(x - g.x) < g.w;

  // Measure the board heading in the plane of travel. A light edge
  // trims the line, a sustained edge tightens the arc. The board rolls
  // through flat on a reversal before biting in the opposite direction.
  function carveTurn(s, drift, input, response, brake, t) {
    const speed=Math.max(24,s.v);
    const turn=Math.atan2(s.vx,speed);
    const changing=input*s.sidecut<0;
    const rate=changing ? 23 : input ? 9.6 : 16;
    const load=s.edgeAxis*(1-.38*s.ice)*(1-.22*s.looseSnow);
    s.sidecut+=(load-s.sidecut)*(1-Math.exp(-rate*t));
    const bite=Math.min(1,Math.abs(s.sidecut));
    // The edge loads before the centre of mass has caught up. On grip,
    // the front contact can pull a small correction through the old arc.
    if (!s.oldGlide && !brake) {
      const crossing=clamp(Math.abs(s.edgeAxis-s.vx/speed),0,1);
      response *= 1 + .115*crossing*(1-s.ice)*(1-s.looseSnow);
    }
    const trim=1-Math.abs(input);
    const radius=brake ? 1 : 1-.205*trim*(1-bite);
    const goal=Math.atan2(drift*radius,speed);
    const reverse=clamp(-input*s.vx/9,0,1);
    const biteRate=1+(.24*trim+.18*bite+.34*reverse)*(1-s.ice);
    // Restore the first few centimetres of thumbstick travel lost when the
    // binding and sidecut filters are both loading. Leave settled radius,
    // neutral coasting and the maximum speed on each surface unchanged.
    if (!s.oldResponse && !brake && input) {
      const loading = Math.min(1,Math.abs(input-s.sidecut)/Math.abs(input));
      const crossing = reverse * (1-reverse) * Math.abs(input);
      response *= 1 + (.44*trim*loading + .9*crossing)*(1-.65*s.ice);
    }
    const step=(goal-turn)*(1-Math.exp(-response*t*biteRate));
    // Cap angular sweep, not travel. A speed check allows a tighter turn.
    // Crossing through flat takes longer at speed and on polished ice.
    const limit=(brake ? 18 : (16.6-5.2*smooth((speed-28)/16))*(1-.31*s.ice))*t;
    const projected=speed*Math.tan(turn+clamp(step,-limit,limit));
    // Spread the strongest change in direction over the edge transfer.
    // In particular, don't jump directly from 274 to 456 on tick two.
    const impulse=(s.lastAxis*input<0 ? 274 :
      s.oldResponse || brake ? 456 : 456-48*reverse)*t;
    s.vx=drift===s.vx && !trim ? drift : clamp(s.vx+clamp(projected-s.vx,-impulse,impulse),-15.2,15.2);
  }

  // Build energy by carrying a straight, fast line down the polished
  // centre. A late dive across the last metre cannot claim a full pop.
  function loadApproach(s,run,t,brake) {
    const clean=run && !brake && !s.rail && !s.air && !s.down &&
      (s.tuckHeld || s.boost || s.windup || s.load);
    const aim=clean ? glaze(s.x,s.z) * smooth((s.v-24)/11) *
      (1-smooth(Math.abs(s.vx)/9)) : 0;
    s.approach+=(aim-s.approach)*(1-Math.exp(-t*(aim>s.approach ? 1.65 : 4.2)));
  }

  function shelfWeight(x, z) {
    const r = shelves[course];
    if (z <= r.start || z >= r.end || x * r.side <= 7) return 0;
    return profile(r, z) * clamp((x * r.side - 7) / 1.2, 0, 1);
  }
  function offset(x, z) {
    const r = shelves[course];
    if (z > r.start && z < r.end) return r.side * r.span * shelfWeight(x, z);
    const f = forkAt(z);
    if (!f) return 0;
    if (overpass && f.id===1) {
      const t=crossing(z);
      return t ? -8.65*clamp(3*x,-t,t) : 0;
    }
    const w = profile(f, z);
    // The upper line opens earlier on some mountains. The lower line
    // winds back through the turn. The envelope and its derivative vanish
    // at the junctions, including the first and last metre of the split.
    const phase = (z-f.start)/(f.end-f.start);
    const side = clamp(x * 3,-w,w);
    const skew = side * f.high > 0 ? f.shoulder : -f.shoulder*.74;
    return f.span * side * (1 + skew * Math.sin(2*Math.PI*phase));
  }
  const tangent = (x, z) => (offset(x, z + 1) - offset(x, z - 1)) / 2;
  // A fork rejoins tangentially even where the base piste is widening.
  const laneTangent = (x, z) => tangent(x,z) + (spread(x,z+1) - spread(x,z-1)) / 2;
  // Average over a short chord of the chosen run. The gaze leads the
  // board further at speed without adding time lag or frame-rate dependence.
  function sightline(s, scale) {
    const ahead = 14 + (s.reduced ? 0 : clamp((s.v - 20) * .38, 0, 9));
    const a = s.z - 5, b = s.z + ahead;
    return (scale * (bend(b) - bend(a)) + .9 * (offset(s.x, b) - offset(s.x, a) + spread(s.x,b) - spread(s.x,a))) / (b - a);
  }
  // Each 1 m sample stores a roller, cross slope and berm height. Reuse the
  // table for all board contacts, particles, scene construction and cameras.
  const terrain = new Float32Array(3 * (length + 256));
  // Retain the undropped profile for shared Skyline runs recorded before gaps.
  const legacyBase = new Float32Array(length + 256);
  function bake() {
    const plunge=(z,start,span,fall)=>fall*smooth((z-start)/span)*(1-smooth((z-start-span)/145));
    for (let z = 0; z < length + 256; z++) {
      const strength = clamp((z - 96) / 80, 0, 1);
      const phase = z * 0.053 + course * 2;
      terrain[z * 3] =
        strength *
        (course === 2 ? 0.52 : 1) *
        (0.75 * Math.sin(phase) +
          0.28 * Math.sin(z * 0.103 + Math.sin(z * 0.042)) +
          0.12 * Math.cos(z * 0.15));
      legacyBase[z] = terrain[z * 3];
      if (overpass) {
        // Three different roll-ins. A long eased runout restores the datum
        // well before the next cliff. The sampled grade drives speed and pitch.
        terrain[z*3]-=plunge(z,1664+course*4,44+course%3*6,7.2+course*.35)
          +plunge(z,2312+course*3,39+course%2*9,8+course*.4)
          +plunge(z,4016+course%3*8,55-course*2,9+course*.38);
      }
      for (const g of courses[course].gaps) terrain[z * 3] -= descent(g, z);
      const bank=classicTerrain ? 0 : clamp((z-300)/120,0,1);
      const cap=oldDescent ? .115+.049*bank : .115+.095*smooth((z-144)/80);
      terrain[z * 3 + 1] = strength * clamp((heading(z - 13) - heading(z + 13)) * (oldDescent ? .33+.107*bank : .33+.30*smooth((z-144)/80)), -cap, cap);
      terrain[z * 3 + 2] = (0.42 + 0.25 * Math.sin(phase * 0.75) + 0.14 * Math.cos(z * 0.137)) * strength;
    }
  }
  function surface(x, z, oldSkyline = false) {
    const at = clamp(z, 0, length + 254),
      k = Math.floor(at),
      d = at - k,
      i = k * 3;
    const u = clamp(x, -11, 11),
      edge = Math.max(0, Math.abs(u) - 6) * 0.2;
    const base =
      (oldSkyline ? legacyBase[k] : terrain[i]) + u * terrain[i + 1] + edge * edge * terrain[i + 2];
    const next =
      (oldSkyline ? legacyBase[k + 1] : terrain[i + 3]) + u * terrain[i + 4] + edge * edge * terrain[i + 5];
    const f = forkAt(z);
    let height = base + (next - base) * d;
    const shelf = shelves[course];
    if (z > shelf.start && z < shelf.end && x * shelf.side > 7) {
      const u = (z - shelf.start) / (shelf.end - shelf.start);
      height += shelfWeight(x, z) * (-shelf.drop + 0.75 * Math.sin(4 * Math.PI * u));
    }
    if (overpass && f?.id===1) {
      const t=crossing(z), side=clamp(x*overpass.side*3,-t,t);
      height+=side*(side>0 ? overpass.rise : overpass.depth);
    } else if (f) {
      const w = profile(f, z);
      const side = clamp(x * 3, -w, w);
      height += (w - Math.abs(side)) * 5.7 + highSide(f) * side * (course === 1 ? 3.1 : 2.4);
    }
    if (Math.abs(u)>7.25 && !oldPiste) height+=wallHeight(u,z);
    return height;
  }
  const grade = (x, z, oldSkyline = false) =>
    (rise(z + 2) - rise(z - 2) + surface(x, z + 2, oldSkyline) - surface(x, z - 2, oldSkyline)) / 4;
  function constrain(a, f, sign) {
    const edge = overpass && f.id===1 ? .45*smooth(Math.min(a.z-f.start,f.end-a.z)/8) : 0;
    const margin = Math.max(edge,1.7 * profile(f, a.z));
    if (a.x * sign < margin) {
      a.x = sign * margin;
      if (a.vx * sign < 0) a.vx = 0;
    }
  }
  // The low path pays for hitting two alternating slalom gates. The high
  // path has a bigger pop and pays only on landing a trick off its lip.
  function gates(f) {
    const side = -highSide(f);
    return [
      { z: f.start + 31, x: side * 6.4 },
      { z: f.end - 52, x: side * 3.6 }
    ];
  }
  const shelfEdge = 7.8, shelfInset = .98;
  function shelfTick(a, previousZ, player) {
    const line = shelves[course];
    if (a.z < line.start || previousZ >= line.end) return;
    if (a.z >= line.end) {
      if (player && a.onShelf) {
        a.secrets++;
        a.burst = Math.max(a.burst, 1.85);
        announce(a, line.name, 'Hidden line · Speed exit', 1.25);
        sound(a, 'passGate');
      }
      a.onShelf = false;
      return;
    }
    if (previousZ < line.start) {
      a.onShelf = a.x * line.side >= shelfEdge && !a.down;
      if (player && a.onShelf) {
        a.burst = Math.max(a.burst, 1.7);
        announce(a, line.name, 'Hidden line · Land a trick for +1,200', 1.4);
        sound(a, 'passGate');
      }
    }

    const entry = clamp(Math.min(a.z - line.start, line.end - a.z) / 18, 0, 1);
    const limit = a.onShelf ? shelfEdge + .55 * entry : shelfEdge - shelfInset * entry;
    if ((a.x * line.side - limit) * (a.onShelf ? 1 : -1) < 0) {
      a.x = limit * line.side;
      a.vx = 0;
    }
  }

  const apexWidth = 1.25, gateWidth = 2.05;
  // Sample the board at the plane of the gate, including on a boosted run.
  function gateError(s, g, previousX, previousZ) {
    if (s.down || previousZ >= g.z || s.z < g.z) return Infinity;
    return Math.abs(previousX + (s.x-previousX) * (g.z-previousZ) / (s.z-previousZ) - g.x);
  }
  function cutback(s, previousX, previousZ) {
    const line = courses[s.course].cutback;
    const gate = oldDescent && !s.cutGates && line.legacyEntry ? line.legacyEntry : line.gates[s.cutGates];
    if (!gate || s.z < gate.z || previousZ >= gate.z || s.air || s.rail) return;
    if (gateError(s,gate,previousX,previousZ) > gateWidth) return;
    if (s.cutGates && !s.aimTime) return;
    s.cutGates++;
    sound(s,s.cutGates === 2 ? 'passGate' : 'pad');
    announce(s,line.name.toUpperCase(),s.cutGates === 2 ? '2/2 · Hold a press' : '1/2 · Cross to violet',.75);
  }
  function cutHint(s) {
    const line = courses[s.course].cutback;
    const gate = oldDescent && !s.cutGates && line.legacyEntry ? line.legacyEntry : line.gates[s.cutGates];
    if (!gate || s.z < gate.z-96 || s.z >= gate.z || s.air || s.rail || s.down) return '';
    return line.name + ' · ' + (gate.x < 0 ? '← Left' : 'Right →') + ' · Violet ' + (s.cutGates+1) + '/2';
  }
  function trail(s, previousX, previousZ) {
    const f = forkAt(s.z);
    if (!f) {
      s.route = null;
      return;
    }
    if (!s.route || previousZ < f.start) {
      const side = sideOf(s.x);
      s.route = route(f, side);
      s.routes.push(s.route.key);
      if (s.chapter && s.route.high) s.chapter.high++;
      s.gates = 0;
      s.centered = 0;
      s.aimedFork = false;
      s.talk = 1.45;
      s.taunt = roster.get(s.rider).name.toUpperCase() + '  /  ' + roster.get(s.rider).calls[Number(!!s.route.high)];
    }
    constrain(s, f, s.route.side);
    if (s.aimTime > 0) s.aimedFork = true;
    if (!s.route.high)
      for (const g of f.gates) {
        const error = gateError(s,g,previousX,previousZ);
        if (error <= gateWidth) {
          if (!s.oldLine && error <= apexWidth) s.centered++;
          s.gates++;
          const clean = s.gates === 2;
          const apex = clean && s.centered === 2 && s.aimedFork;
          if (apex) {
            s.racingLines++;
            s.lineCarry = 3.5;
          }
          if (clean) {
            if (s.aimedFork || s.oldLine) award(s, 'gates');
            drive(s, 43, 1.68, 'Clean line');
          }
          s.burst = Math.max(s.burst, clean ? 2.4 : 0.91);
          s.charge = Math.min(100, s.charge + (clean ? 25 : 8));
          announce(
            s,
            apex ? 'APEX LINE' : clean ? 'CLEAN LINE' : 'GATE ' + s.gates + '/2',
            apex ? 'Speed carry · +25 boost' : clean ? '+25 boost' : s.centered ? 'Center the next gate' : '+8 boost',
            0.98
          );
          sound(s, clean ? 'passGate' : 'pad');
          if (clean && (s.practice || s.aimedFork || s.oldLine)) s.mastered.push(s.route.key);
        }
      }
  }
  const features = [];

  function add(type, z, x, w, d = 0) {
    const end = z + (d || { jump: 12, pad: 8, rail: 39 }[type]);
    const feature = { type, z, x, w, end, id: features.length };
    features.push(feature);
    return feature;
  }

  // The opening jump covers the center. In between, blue and yellow lines compete.
  add('jump', 60, 0, 5.7);
  add('pad', 64, -7.9, 1.95);
  add('pad', 64, 7.9, 1.95);
  add('rail', 149, -4.7, 1.8);
  add('pad', 163, 4.5, 2.65);
  add('jump', 226, 5.3, 4);
  add('pad', 230, -3.9, 3);
  add('jump', 318, -4, 4.4);
  features.at(-1).sky = 'ridge';
  add('rail', 318, 5.6, 1.9, 50);
  add('pad', 419, 0, 2.7);
  add('jump', 418, 7, 3);
  add('rail', 478, -5, 2, 50);
  add('jump', 491, 3.4, 4.25);
  add('jump', 602, -3.6, 4.6);
  add('pad', 606, 5.4, 3.1);
  add('pad', 688, -6.5, 2.65);
  add('rail', 686, 2, 2.2, 54);
  add('jump', 785, 0, 5.4);
  features.at(-1).sky = 'gorge';
  add('pad', 790, 7.9, 2.1);
  add('pad', 897, 3, 3);
  add('rail', 882, -5.2, 2.35, 84);
  const skyline = features[features.length - 1];
  function railX(f, z, legacy = false) {
    const t = clamp((z - f.z) / (f.end - f.z), 0, 1);
    if (f === skyline) return f.x - 4.6 * Math.sin(Math.PI * t) ** 2;
    if (legacy) return f.x;
    const side = Math.sign(f.x);
    if (f.kicker) {
      // Tangent-continuous bends keep the board inside the shelf boundary.
      const wave = Math.sin(Math.PI*t);
      const bend = f.kicker.lobes===2 ? .59+.46*Math.cos(3*Math.PI*t) : 1;
      return f.x - side*f.kicker.sweep*wave*wave*bend;
    }
    if (f.takeoff) {
      // The final bend crosses the gold band with an inward tangent.
      const wave = Math.sin(Math.PI*t);
      return f.x + side * f.sweep * wave * wave * (1 + .26*Math.sin(2*Math.PI*t));
    }
    if (f.receiver) {
      // Straight landing zone, then thread back out through the lower gate.
      const u = clamp((t-.54)/.46,0,1);
      return f.x + side * f.sweep * Math.sin(Math.PI*u)**2;
    }
    if (f.airOnly) {
      // Straight catch zone before the rail peels across the fall line.
      const u = clamp((t - .38) / .62, 0, 1);
      if (f.shape === 'cable') return f.x - side * 4 * Math.sin(Math.PI * u) ** 2;
      if (f.shape === 'helix') return f.x - side * 7 * u * u * (3 - 2 * u);
      return f.x + side * 1.9 * u * u;
    }
    if (f.gallery) {
      // Two joined lobes enter and exit parallel to the snow. Leave the
      // inside shoulder clear so a missed grind can still hit both flags.
      const arc = Math.sin(2 * Math.PI * t);
      return f.x - side * (1.9 + course * .15) * arc * Math.abs(arc);
    }
    if (f.shape === 'snake') return f.x - side * (f.sweep ?? 2.1) * Math.sin(Math.PI * 2 * t) ** 3;
    if (f.shape === 'twin') return f.x - side * 1.65 * Math.sin(Math.PI * t) ** 2;
    return f.x;
  }
  add('jump', 972, 5.2, 4.05);
  add('pad', 977, -4.6, 3);
  add('jump', 1061, -5, 4.4);
  add('rail', 1067, 5.6, 1.85, 47);
  add('pad', 1167, 0, 2.8);
  add('jump', 1160, 6.7, 3.2);
  add('jump', 1245, -3.4, 4);
  features.at(-1).sky = 'ridge';
  add('pad', 1247, 5.3, 3.5);
  add('rail', 1349, 4.7, 2.2, 56);
  add('pad', 1350, -5.9, 2.8);
  add('jump', 1435, 5.1, 4.5);
  add('pad', 1440, -5, 3);
  add('jump', 1540, -0.6, 5.6);
  add('pad', 1544, 7.6, 2.35);

  // Keep the terminal tangent at the last section, even when a tick
  // crosses the end. Both views and the first airborne pose sample it.
  function railPitch(f,z) {
    const d=clamp(z,f.z+.5,f.end-.5);
    return Math.atan(railHeight(f,d+.5)-railHeight(f,d-.5));
  }
  function railHeight(f, z, legacy = false) {
    const t = clamp((z - f.z) / (f.end - f.z), 0, 1);
    if (f.airOnly) {
      const u = clamp((t - .6) / .4, 0, 1);
      const wave = f.shape === 'cable' ? 1.55 * Math.sin(2 * Math.PI * t) ** 2 : 0;
      return .65 + (f.airOnly - .65 + wave) * (1 - u * u * (3 - 2 * u));
    }
    if (f.kicker && !legacy) {
      const crown = Math.sin(f.kicker.lobes*Math.PI*t);
      const lip = Math.max(0,(t-.70)/.30);
      return .65 + f.kicker.height*(.62*crown*crown + lip*lip);
    }
    if (f.receiver) return .65 + 1.14 * clamp(Math.min(t,1-t)*6,0,1);
    if (f.takeoff) return .65 + f.lift * Math.sin(Math.PI*t)**2;
    if (!legacy && f !== skyline) {
      if (f.gallery && f.shape === 'snake') return .65 + 2.4 * Math.sin(2 * Math.PI * t) ** 2;
      if (f.shape === 'kink') return 0.65 + 2.15 * clamp(Math.min(t, 1 - t) * 3.5, 0, 1);
      if (f.shape === 'rainbow') return 0.65 + 3.9 * Math.sin(Math.PI * t) ** 2;
      if (f.shape === 'snake') return 0.65 + 0.86 * Math.sin(Math.PI * t * 2) ** 2;
      if (f.shape === 'twin') return 0.65 + 1.45 * Math.sin(Math.PI * t) ** 2;
      if (f.shape === 'box') return 0.65;
    }
    return 0.65 + (f === skyline ? 8 : f.end - f.z >= 50 ? 3.6 : 0) * Math.sin(Math.PI * t) ** 2;
  }
  const original = features.map((f) => ({ ...f }));
  // Only Trick Run draws and scores rings, but their layout always follows the ramps.
  const ramps = [],
    rings = [];
  // Group contacts by downhill distance once per course. Stable feature
  // order matters when a landing can reach two features on the same tick.
  const cellSize = 64;
  const cells = Array(Math.ceil(length / cellSize));
  function nearby(z) {
    return cells[clamp(Math.floor(z / cellSize), 0, cells.length - 1)];
  }
  function indexContacts() {
    for (let i = 0; i < cells.length; i++) {
      const start = i * cellSize, end = start + cellSize;
      const entries = features.filter(f => f.z <= end && f.end + 1 >= start);
      // Pad targeting and tree avoidance look ahead. Include the start
      // of the last physics step for swept collisions across cell edges.
      cells[i] = {
        entries,
        objects: courses[course].park.objects.filter(o => o.end >= start - 1 && o.z <= end + 40),
        jumps: entries.filter(f => f.type === 'jump'),
        rails: entries.filter(f => f.type === 'rail'),
        pads: features.filter(f => f.type === 'pad' && f.end >= start && f.z <= end + 44),
        trees: courses[course].trees.filter(t => t.z >= start - 2 && t.z <= end + 32)
      };
    }
  }
  function setCourse(id, originalTerrain = false, oldRails = !!originalTerrain, oldLines = oldRails) {
    oldDescent = !!originalTerrain;
    oldPiste = oldDescent && originalTerrain!=='v20';
    classicTerrain = originalTerrain==='v13' ? originalTerrain : originalTerrain===true;
    course = Number.isInteger(id) && courses[id] ? id : 0;
    overpass = oldLines ? null : courses[course].overpass;
    for (const f of forks) {
      f.gates = gates(f);
      f.high = highSide(f);
      f.shoulder = classicTerrain ? 0 : [.12,-.29,.22,-.27,.24,-.31,.28][course] *
        [.74,-.66,1,-1,.76,-.81][f.id];
    }
    features.splice(original.length);
    for (const base of original) {
      const f = Object.assign(features[base.id], base);
      f.switchAt = f.switchEnd = f.sweep = f.kicker = undefined;
      f.gap = null;
      // Keep the tutorial lip and Skyline Express in the same places.
      if (!course || f.z < 100 || (f.z >= 785 && f.z < 970)) continue;
      if (course === 1) {
        if (f.z < 410 || f.z >= 600) f.x = -f.x;
        const offset = f.z < 1000 && f.z > 970 ? 10 : Math.round(21 * Math.sin(f.z / 81));
        f.z += offset;
        f.end += offset;
        if (f.type === 'jump') f.w += f.z > 1500 ? 0.15 : 0.32;
      } else if (course === 4 || course === 6) {
        if ((f.z >= 418 && f.z < 600) || f.z === 1245 || f.z === 1247) f.x = -f.x;
        if (f.z === 1435) f.w = 4.65;
      } else if (course === 3 || course === mountains.bonus) {
        // Cross back and forth between the sheltered gullies and the windward ridge.
        if ((f.z >= 415 && f.z < 700) || f.z >= 1198) f.x = -f.x;
        // Stagger the final two launches so a normal landing leaves room
        // to carve across, and even a boosted finale lands before the line.
        if (f.z >= 1435) {
          const last = f.z >= 1540;
          const gap = courses[course].gaps[last ? 2 : 1];
          if (f.type === 'jump') {
            f.x = gap.x;
            f.w = 4.65;
          }
          f.z = gap.start - (f.end - f.z);
          f.end = gap.start;
        }
        if (f.type === 'pad') f.w *= 0.92;
        if (f.z === 149 && course === 5) f.w = 2.4;
        if (f.z === 226) f.x = -5.3;
        if (f.z === 230) f.x = 3.9;
        if (f.z === 1160) f.x = -6.7;
      } else {
        if (f.z >= 400 && f.z <= 1370) f.x = -f.x;
        if (f.type === 'rail') f.end += 12;
        if ([163, 688, 1247].includes(f.z)) {
          f.type = 'rail';
          f.w = 1.95;
          f.end = f.z + 56;
        }
        if (f.type === 'rail' && [318, 1067].includes(f.z)) {
          f.type = 'pad';
          f.w = 2.3;
          f.end = f.z + 8;
        }
      }
    }
    if (course === 1) {
      add('jump', 365, 6.4, 3);
      add('pad', 1290, 6, 2.45);
    }
    if (course === 2) {
      add('rail', 80, -7.9, 1.65, 54);
      add('rail', 1462, -6.3, 2, 51);
    }
    if (course === 3) {
      add('rail', 86, 7.1, 1.6, 48);
      add('pad', 383, -6.8, 2.05);
      add('rail', 714, 7.4, 1.6, 43);
      add('pad', 1292, -6.5, 2.1);
    }
    const shelf = shelves[course];
    add('jump', shelf.lip, 9.26 * shelf.side, 1.05);
    features.at(-1).secret = true;
    for (const feature of courses[course].extras) {
      add(...feature);
      features.at(-1).alternate = true;
    }
    for (const feature of courses[course].finale.features) {
      add(...feature);
      if (feature[0] === 'jump') features.at(-1).sky = 'ridge';
    }
    for (const feature of courses[course].bowl.features) {
      add(...feature);
      if (feature[0] === 'jump' && forkAt(feature[1])) features.at(-1).sky = 'ridge';
    }
    const { drops, wire, side } = courses[course].park;
    // Append after the original features to preserve saved challenge IDs.
    function highRail(shape, z, x, span, clearance) {
      Object.assign(add('rail', z, x, 1.5, span), { shape, airOnly:clearance });
    }
    highRail('perch', 94, -3.8, 32, 5.1);
    function headwall(drop) {
      // Tower District lands beyond the fork. Leave a flat centre line
      // for riders who want to choose their branch on the snow.
      const halfWidth = !oldDescent && course===2 && drop===drops[3] ? 3.4 : drop.w;
      Object.assign(add('jump', drop.start - 18, drop.x, halfWidth, 18), { drop, sky:'drop' });
      add('pad', drop.start - 15, -Math.sign(drop.x) * 7.2, 2.3);
    }
    headwall(drops[0]);
    headwall(drops[1]);
    add('jump', wire.start - 14, wire.x, 3, 14).wire = true;
    highRail('cable', wire.start + 25, wire.x, 100, 5.35);
    add('pad', wire.start - 10, -side * 4.8, 3);
    add('rail', wire.start + 10, -side * 6, 1.8, 52);
    highRail('helix', drops[1].start + 80, drops[1].x, 117, 20);
    add('pad', course === 6 ? 3243 : course === 5 ? 3234 : 3224, -side * 8.2, 1.7);
    add('rail', 3234, side * 7.1, 1.65, 61);

    // Four rhythms in the lower section. Echo a grip across a rail,
    // pick the lip over the roofs, split high/low, then cash out at speed.
    const ext = courses[course].park.extension;
    function pair(at, x, w, sky, rail = 0) {
      const z = at + ext.shift;
      const ramp = add('jump', z, x * side, w, sky ? 16 : 12);
      if (sky) ramp.sky = 'ridge';
      const bypass = -side * Math.sign(x);
      if (rail) add('rail', z + 4, bypass * 5.5, 1.85, rail);
      else add('pad', z + 2, bypass * 5.1, 2.7);
    }
    pair(3350, 3.5, 4.2, false, 56);
    pair(3454, -4.5, 3.8, false);
    pair(3560, 2.5, 4.7, true, 71);
    pair(3722, -4, 3.5, false, 60);
    headwall(drops[2]);
    pair(4110, -3, 4, false);
    pair(4220, 4, 3.7, true, 68);
    pair(4336, -4.8, 3, false);
    pair(4426, 5, 4, false);
    add('rail', 4568 + ext.shift, 5.6 * side, 1.8, 47);
    add('pad', 4576 + ext.shift, -5.5 * side, 2.45);
    pair(4708, 5.45, 3.9, true);
    add('rail', 4824 + ext.shift, side * 5.9, 1.7, 54);
    pair(4940, -5, 3.8, false, 64);
    pair(5068, 5.5, 4.1, true);
    // Give the second gate clear snow on both sides of the racing line.
    pair(5244, -6, 3.3, false, 46);
    headwall(drops[3]);
    // Preserve the number and order of the original jump features.
    const lastLip = add('jump', 5578 + ext.shift, -side * 5.4, 4.1, 16);
    lastLip.sky = 'ridge';
    const feeder = add('rail', 5564, side * 5.45, 1.62, 80);
    add('pad', 5722, side * 3.3, 2.6);
    const gallery = mountains.gallery;
    const link = add('rail', gallery.start + 14, -side * 5.6, 1.62, 90);
    link.gallery = true;
    const receiver = add('rail', 5650, side * 3.35, 1.15, 66);
    // Later courses give less time to leave the band. The approach is
    // wide enough to coast safely even after missing the transfer.
    Object.assign(feeder, {
      takeoff:true, targetId:receiver.id, lift:[2,3,2.4,3.2,2.7,3.45,3][course],
      popStart:5614+course, popEnd:5632
    });
    receiver.receiver = true;
    for (const f of features) {
      const fork = forkAt(f.z);
      if (!fork) continue;
      if (f.x === 0) f.x = course >= 2 ? 4.4 : -4.4;
      if (f.type === 'jump') {
        f.x = Math.sign(f.x) * Math.max(4.95, Math.abs(f.x));
        f.w = Math.min(f.w, Math.abs(f.x) - 0.85);
        if (overpass && fork.id===1) {
          f.z=overpass.start+4;
          f.end=f.z+12+2*(course%3);
        }
      }
    }
    // Give a full-boost flight time to settle before Ember's tunnel.
    if (overpass && course===1) {
      const feeder=features.find(f=>f.type==='jump' && f.z===1181);
      feeder.z=1154;
      feeder.end=1166;
    }
    // Recut three existing runs without changing feature IDs. The upper
    // line curls away from the shelf, the second climbs past the wire,
    // and the last launches over the runout clear of the Cutback gates.
    if (!oldRails) {
      function recut(z, span, height, sweep, lobes) {
        const f = features.find(r=>r.type==='rail' && r.z===z);
        f.end=z+span;
        f.kicker={height, sweep, lobes};
      }
      recut([1067,1079,1122,1067,1067,1067,1067][course],
        [overpass?66:79,overpass?62:86,60,82,76,85,78][course],4.8+.33*course,2.3+.18*course,1);
      recut(wire.start+10,[96,88,103,94,104,98,110][course],
        7.2+.4*course,3.1+.14*course,2);
      recut([4224,3354,3354,3564,4224,3354,3354][course]+ext.shift,
        84+2*course,6.4+.45*course,3.6+.22*course,course%2+1);
    }
    ramps.length = rings.length = 0;
    let rail = course, jump = course;
    for (const f of features) {
      if (f.type === 'rail') {
        if (f.end - f.z >= 50) {
          const start = f.airOnly ? .64 : .42;
          f.switchAt = f.z + (f.end - f.z) * start;
          f.switchEnd = f.z + (f.end - f.z) * (f.airOnly ? .92 : .80);
        }
        if (f.z === courses[course].cutback.railZ && !oldPiste) {
          f.cutback = true;
          f.popStart = f.end - 14 + course * .6;
          f.popEnd = f.end;
          f.switchAt = f.z + (f.end-f.z)*.35;
          f.switchEnd = f.popStart - 2;
        }
        if (f.airOnly) continue;
        const shape = ['twin', 'snake', 'kink', 'rainbow', 'box'][rail++ % 5];
        f.shape = f === skyline ? 'express' : f.z >= 140 && f.z < 185 ? 'box' : shape;
        if (f.shape === 'snake' && (Math.abs(f.x) > 6.4 || forkAt(f.z))) f.shape = 'twin';
        if (f.kicker) f.shape = 'launch';
        if (f.gallery) f.shape = ['twin','kink','snake','rainbow','snake','twin','snake'][course];
        // The outside arc must stay on the main run. Otherwise shelfTick
        // blocks the rider but offset() projects the rail down the shelf.
        const besideShelf = f.z < shelf.end && f.end > shelf.start && f.x * shelf.side > 0;
        if (f.takeoff || f.receiver) {
          f.shape = 'box';
          f.sweep = f.receiver ? .85 + course * .06 : 1.55 + course * .13;
          if (f.takeoff) f.switchEnd = f.popStart - 2;
          else f.switchAt = f.switchEnd = undefined;
          continue;
        }
        f.sweep = besideShelf ? clamp(shelfEdge - shelfInset - Math.abs(f.x), 0, 2.1) : 2.1;
      } else if (f.type === 'jump') {
        f.shape = f.z === 60 ? 'intro' : f.sky ? 'flight' : ['table', 'bank', 'kicker'][jump++ % 3];
      } else f.shape = 'pad';
    }
    for (const f of features)
      if (f.type === 'jump') {
        // The opening tunnel bends away from its left jump. Extend the
        // snow shoulder to join the natural Kestrel exit line.
        if (!oldDescent && !course && f.z===602) f.w=5.35;
        f.gap = courses[course].gaps.find((g) => g.start >= f.end && g.start <= f.end + 3) || null;
        f.stops = rampStops(f);
        const i = ramps.length;
        ramps.push(f);
        rings.push({
          id: i,
          secret: !!f.secret,
          x: f.x + (i % 2 ? -1 : 1) * f.w * 0.47,
          z: f.end + 26,
          sky: f.sky,
          oldY: f.gap ? 8.3 + descent(f.gap, f.end + 26) : 7.3,
          y: f.drop ? 15.8 + descent(f.drop, f.end + 26) : f.gap ? (f.sky ? 16.6 : 8.3) + descent(f.gap, f.end + 26) : f.sky ? 12.6 : 7.3
        });
      }
    bakeDescent();
    bake();
    bakeWalls();
    bakeDrifts();
    indexContacts();
    return course;
  }
  setCourse(0);

  const empty = () => ({ x: 0, y: 0, jump: false, boost: false, grab: false, arch: false, special: false, butter: false });
  const aiData = [
    ['AZUL', -5.5, 32, 0],
    ['KAI', 4.6, 29.5, 1.7],
    ['BEA', -2.2, 26.1, 3.8],
    ['SOL', 2.15, 30.6, 4.9],
    ['REX', 7.6, 28.4, 2.5]
  ];

  function racer([name, lane, pace, seed]) {
    return {
      name,
      lane,
      pace,
      seed,
      z: 0,
      x: lane,
      v: 8,
      h: 0,
      lean: 0,
      spin: 0,
      flip: 0,
      hand: 0,
      done: 0,
      impacts: new Set(),
      challenge: 0,
      salute: 0,
      expression: 0
    };
  }

  const signatures = Object.fromEntries(roster.ids.map((id) => [id, roster.get(id).signature.toUpperCase()]));
  // Shared sections (including older ghosts) and multiplayer use the same handling for everyone.
  const standard = { boost: 39.5, turn: 10.4, air: 1 };
  const tuning = (s) => (s.practice || s.online ? standard : roster.loadout(s.rider, s.gear).tuning);
  function start(mode = 'race', rider = 'jett') {
    return {
      mode,
      course,
      rider,
      oldLine: oldPiste, oldGrips: oldPiste,
      stunt:0, gripBoost:false, chord:0, chordTime:0, stuntPath:0, stuntBonus:0, stuntInput:empty(),
      backdrafts:0, kickouts:0, airPairs:0, heldX:0,
      iceRank:0, iceSkill:0, iceTime:0, iceStamp:0, icePoints:0, icePeak:0, iceAt:-10,
      // Timers are measured by the simulation, including on slow displays.
      aimTime: 0, railIntent: false, freeSlides: 0, centered: 0, racingLines: 0,
      lineCarry: 0, arcLength: 0, activeRide: false, finishAt: 0,
      aimedFork: false, airIntent: false, cutGates: 0, cutbacks: 0,
      switchedPop: false, switchTransfers: 0,
      route: null,
      routes: [],
      mastered: [],
      treeHits: 0,
      broken: new Set(),
      impacts: new Set(),
      wreckage: [],
      airRails: 0,
      transferTarget: -1,
      precisionTransfers: 0,
      transferSpeed: 0,
      followAxis: 0,
      followSpin: 0,
      spinOuts: 0,
      rebound: 0,
      edgeWindow: 0,
      lastEdge: 0,
      transitions: 0,
      dropLandings: 0,
      rooftops: 0,
      cliff: null,
      skims: 0,
      noseAngle: 0, carveLean: 0, curveSlip: 0, wallLoad: 0,
      sidecut: 0, approach: 0, cleanTakeoff: 0,
      wallSide: 0, wallRise: 0, wallDelay: 0, wallAirs: 0, wallLands: 0,
      deck: null,
      edgeAxis: 0, edgeTime: 0, edgeSide: 0, edgeTier: 0, edgeReleases: 0,
      driveTime: 0, drivePeak: 0, driveLabel: '', cleanPads: 0, ice: 0,
      gates: 0,
      gaps: 0,
      gapTricks: 0,
      sky: '',
      lane: 0,
      laneLandings: 0,
      cork: 0,
      corks: 0,
      arch: 0,
      arched: false,
      arches: 0,
      tweaks: 0,
      tweak: 0,
      tweaked: false,
      peak: 0,
      bestHeight: 0,
      bestAir: 0,
      gapLaunch: null,
      crossedGap: false,
      lineMask: 0,
      lowerHits: 0,
      butter: false,
      butterLeft: 0,
      prevButter: false,
      icefall: false,
      lineFlash: 0,
      lineAward: null,
      committed: false,
      directed: false,
      windX: 0,
      windY: 0,
      windTime: 0,
      coilX: 0,
      coilY: 0,
      pro: false,
      gripMiss: false,
      gripAtLip: false,
      aimedSwitch: false,
      spinBuffer: 0,
      flipBuffer: 0,
      nextSpin: 0,
      nextFlip: 0,
      lastAirMove: '',
      comboLandings: 0,
      bestLayers: 0,
      linkedApex: 0,
      comboBonus: 0,
      lastGrip: -1,
      lastChoice: -10,
      previousY: 0,
      bigAir: false,
      bigLandings: 0,
      surge: 0,
      moveDuration: 1.01,
      missedGap: null,
      highLaunch: null,
      onShelf: false,
      secrets: 0,
      secretTricks: 0,
      shelfLaunch: false,
      edgeIntent: 0,
      lastAxis: 0,
      carry: 0,
      carveSide: 0,
      carves: 0,
      compression: 0,
      edgeLoad: 0,
      looseSnow: 0,
      braking: 0,
      grade: 0,
      assist: false,
      reduced: false,
      boostLatch: false,
      prevBoost: false,
      autoGrab: false,
      queueTrick: 0,
      trickSet: new Set(),
      rush: 0,
      z: 0,
      x: 0,
      h: 0,
      vy: 0,
      v: 8,
      vx: 0,
      lean: 0,
      time: 0,
      score: 0,
      chain: 0,
      link: 0,
      lastTrick: '',
      maxCombo: 0,
      sequence: [],
      linePoints: 0,
      bestLine: [],
      bestLinePoints: 0,
      switches: 0,
      presses: 0,
      railLinks: 0,
      press: 0,
      balance: 0,
      pressHeld: 0,
      grindEdge: 0, grindCross: 0, grindMode: 0, grindBonus: 0, grindHold: 0,
      popWait: 0, popZ: 0, oldRails: false,
      railSwitch: 0, railBonus: 0, railSwaps: 0, earlySwitch: false, oldFlow: false,
      entryX: 0,
      entryHeight: 0,
      cameraH: 0,
      switchBuffer: 0,
      launchFrom: '',
      railLink: false,
      swapFrom: '',
      swapAge: 0,
      salute: 0,
      expression: 0,
      tuck: 0,
      boostFlow: 0,
      tuckHeld: false,
      tuckInput: empty(),
      grindPose: 0,
      edgeChange: 0,
      applause: 0,
      powder: 0,
      charge: 38,
      windup: 0, releaseZ: -Infinity,
      load: 0,
      lockJump: false,
      special: 0,
      stylePower: 0,
      superPower: 0,
      lastSuperKey: '',
      catchAt: 0,
      superMove: false,
      supers: 0,
      lastSuperAt: -1,
      styleGain: 0,
      styleFlash: 0,
      signatureQueue: 0,
      prevSpecial: false,
      styleTip: '',
      styleTipTime: 0,
      landingTime: -1,
      landingX: 0,
      landingZ: 0,
      celebration: 0,
      shortcuts: 0,
      specials: 0,
      rushes: 0,
      draft: 0,
      passes: 0,
      signature: false,
      stars: 0,
      ring: false,
      taunt: '',
      talk: 0,
      cooldown: 0,
      burst: 0,
      boost: false,
      used: new Set(),
      rail: null,
      railTime: 0,
      air: 0,
      airLength: 0,
      spin: 0,
      flip: 0,
      roll: 0,
      pitch: 0,
      spins: 0,
      flips: 0,
      spinDir: 0,
      flipDir: 0,
      held: 0,
      hand: 0,
      down: 0,
      squat: 0,
      buffer: 0,
      reload: 0,
      prevGrab: false,
      prevJump: false,
      points: 0,
      landed: 0,
      flatCooldown: 0,
      stale: false,
      perfect: false,
      grabType: 'INDY',
      splits: [],
      bails: 0,
      grinds: 0,
      pads: 0,
      transfers: 0,
      transfer: false,
      notice: '',
      note: '',
      flash: 0,
      lastEvent: '',
      events: [],
      finish: false,
      place: 1,
      rivals: mode === 'race' ? aiData.map(racer) : []
    };
  }

  function announce(s, title, sub, t = 1.14) {
    s.notice = title;
    s.note = sub;
    s.flash = t;
  }

  function sound(s, name) {
    s.events.push(name);
    s.lastEvent = name;
  }

  // Timed speed envelopes share a peak cap. Repeated taps cannot add
  // impulse, extend a higher peak with a weaker event or bank idle charge.
  function skill(s) {
    return s.practice || s.online || s.oldEdge ? '' : roster.get(s.rider).skill;
  }
  function drive(s, peak, seconds, label) {
    if (s.oldEdge || s.down || (s.driveTime > .16 && s.drivePeak > peak)) return;
    s.driveTime = seconds;
    s.drivePeak = peak;
    s.driveLabel = label;
  }
  function release(s) {
    s.arcLength = s.edgeTime = s.edgeTier = s.edgeSide = 0;
  }
  function loseDrive(s) {
    release(s);
    s.lineCarry = s.aimTime = 0;
    s.edgeWindow = s.rebound = s.driveTime = s.edgeAxis = 0;
  }
  function edgeCut(s, axis, t, brake, contact) {
    const side = Math.sign(axis);
    const invalid = !contact || brake || s.butter || s.windup || s.h > .04 ||
      s.carry || Math.abs(s.x) > 8.6 || s.v < 18 || s.onShelf || s.missedGap && gapAt(s.z);
    if (invalid) { s.edgeWindow = 0; release(s); return; }
    if (s.edgeSide && (side !== s.edgeSide || Math.abs(axis) < .28)) {
      if (s.edgeTier && s.driveTime <= 0 && s.edgeSide * s.vx > 4) {
        const deep = s.edgeTier === 2;
        // A thumbstick travels through neutral. Allow that same transition
        // on keys, without extending or stacking the original drive.
        s.lastEdge = s.edgeSide;
        s.edgeWindow = s.oldTransfer ? 0 : .125;
        const cleanArc = !s.oldLine && s.arcLength >= (deep ? 4 : 2);
        const peak = cleanArc ? (deep ? 44 : 38) : (deep ? 40 : 35);
        const hold = cleanArc ? (deep ? 1.18 : .67) : (deep ? .86 : .49);
        drive(s, peak, hold + (skill(s) === 'surf' ? .22 : 0),
          deep ? 'Deep carve' : 'Carve');
        s.edgeReleases++;
        sound(s, 'cut');
      }
      release(s);
    }
    if (s.edgeWindow && Math.abs(axis) >= .58) {
      if (side === -s.lastEdge && (s.driveLabel === 'Carve' || s.driveLabel === 'Deep carve')) {
        s.rebound = .26;
        s.transitions++;
        s.drivePeak += 2;
        s.driveLabel = 'Edge change';
        sound(s,'rebound');
      }
      s.edgeWindow = 0;
    }
    if (Math.abs(axis) < .46 || s.driveTime || s.vx * axis < 2.7) return;
    s.edgeSide = side;
    s.arcLength += t*Math.abs(s.vx);
    s.edgeTime += t * (.54 + .46 * Math.abs(axis)) * (skill(s) === 'edge' ? 1.24 : 1);
    s.edgeTier = s.edgeTime >= .56 ? 2 : s.edgeTime >= .27 ? 1 : 0;
  }
  function impact(s) {
    loseDrive(s);
    s.signatureQueue = 0;
    s.superMove = s.signature = s.bigAir = false;
    s.special = 0;
    s.ring = false;
    if (!s.oldControls) s.buffer = s.load = s.windTime = 0;
    s.down = 0.82;
    s.v = Math.max(10, s.v * 0.46);
    s.bails++;
    s.iceTime = s.iceRank = s.iceSkill = 0;
    s.chain = s.link = s.rush = 0;
    s.salute = 0;
    s.sequence.length = s.linePoints = 0;
    s.trickSet.clear();
    s.burst = s.surge = 0;
    s.charge = Math.max(0, s.charge - 17);
    s.squat = 1;
    announce(s, 'WIPEOUT', 'Start your trick sooner', 1.15);
    sound(s, 'bail');
  }

  function objective(s) {
    const lines = courses[s.course].lines;
    return lines[s.z < lines[1].start ? 0 : s.z < lines[2].start ? 1 : s.z < lines[3].start ? 2 : s.z < lines[4].start ? 3 : s.z < lines[5].start ? 4 : 5];
  }

  function warning(s) {
    const list = courses[s.course].gaps;
    for (const g of list) {
      if (s.z > g.start - Math.max(83, s.v * 3) && s.z < g.start) return g;
    }
    return null;
  }

  // Entries are single-use per run. Only count contacts in this sector,
  // never stamps already earned higher up or during a practice start.
  function lowerHit(s, skill) {
    const bowl = courses[course].bowl;
    if (s.z < bowl.start || s.z >= courses[course].park.start || s.practice || s.online || s.down || skill !== bowl.skill) return;
    if (++s.lowerHits === 2) award(s, skill);
  }
  function award(s, skill) {
    if (s.practice || s.online || s.down || (!s.oldLine && !s.activeRide)) return;
    const line = objective(s),
      bit = 1 << line.index;
    if (line.skill !== skill || s.lineMask & bit) return;
    s.lineMask |= bit;
    s.lineFlash = 1.8;
    s.lineAward = line;
    if (line.index > 0) s.charge = Math.min(100, s.charge + 12);
    if (s.mode === 'style') s.score += line.points;
    sound(s, 'passGate');
  }

  // Only player decisions create variety. Assist cycles the animation on
  // every takeoff. Those changing directions do not constitute new inputs.
  // Keep this separate from the rail chain, which may expire between ramps.
  function landing(s, key, link, lane, chosen) {
    const holds = s.stuntPath > 9 ? 2 : Number(!!s.stuntPath);
    if (s.practice && holds) return {key:key+'|'+s.stuntPath, layers:holds};
    if (s.practice || s.legacy || !chosen || s.stale) return { key, layers: 0 };
    const mixed = !!(s.spins && s.flips);
    // A blind rhythm can hit a second-grab window by chance. Only
    // multiply a neutral assisted switch if the first grip met the lip,
    // the player aimed it, or they committed to an extended grip.
    const timed = !s.assist || s.directed || s.signature || s.lipGrab ||
      s.gripAtLip || s.arched || s.aimedSwitch || s.tweaked || link || lane || s.edgeIntent;
    const cleanSwitch = !!s.swapFrom && !s.gripMiss && timed;
    const layers = holds + Number(cleanSwitch) + Number(s.tweaked || (s.arched && s.directed && !s.signature)) + Number(s.cork >= 1 && cleanSwitch) +
      Number(!!s.followSpin) + Number(mixed) + Number(!!link) + Number(!!(s.signature && cleanSwitch)) +
      Number(!!(lane || s.edgeIntent));
    if (!s.directed && !s.signature) key = 'grab' + (cleanSwitch ? '>' + s.grabType : '') +
      (s.tweaked ? '|tweak' : '') + (s.cork && cleanSwitch ? '|cork' : '');
    if (holds) key += '|hold' + s.stuntPath;
    if (s.arched && !s.signature) key += '|arch';
    if (link) key += '|press';
    if (lane || s.edgeIntent) key += lane ? '|lane' + lane : '|carve' + s.edgeIntent;
    const offBeat = s.assist && !timed && key === 'grab' && (s.gripMiss || !!s.swapFrom);
    const repeated = key === s.lastAirMove || !!offBeat;
    s.lastAirMove = key;
    return { key, layers, repeated, basicRepeat: repeated && (key === 'grab' || key === 'grab|arch') };
  }

  // Rank only landed, varied work. The score is for this live chain,
  // never the run total. A ring alone cannot unlock a higher callout.
  function rateLine(s, layers) {
    if (s.oldGrips) return;
    const skill = layers + Number(!!s.signature) + Number(!!(s.directed && (s.spins || s.flips)));
    s.iceSkill += skill;
    const points = s.linePoints;
    const tier = s.superMove || (s.chain >= 3 && points >= 9000 && s.iceSkill >= 4) ? 3 :
      points >= 3400 && s.iceSkill >= 2 ? 2 :
      points >= 1000 && s.iceSkill >= 1 ? 1 : 0;
    if (tier <= s.iceRank) return;
    s.iceStamp = s.iceRank = tier;
    s.icePeak = Math.max(s.icePeak,tier);
    s.icePoints = points;
    s.iceTime = tier === 3 ? 2.12 : 1.64;
    s.iceAt = s.time;
    sound(s,'iceRank');
  }
  function bank(s, title, base, key, passive = false, combo = null) {
    if (!base) return;
    if (s.stale && !key.startsWith('rail') && !key.startsWith('sky')) {
      s.chain = s.link = 0;
      s.sequence.length = s.linePoints = 0;
      s.trickSet.clear();
      // Give a repeated flat hop 5% of base value, rounded to tens.
      // Otherwise spamming Jump can beat clean ramp timing on long runs.
      const small = Math.max(10, Math.round((base * 0.05) / 10) * 10);
      s.points = small;
      s.score += small;
      announce(s, title, '+' + small + '  /  Chain ended · try a ramp or rail');
      sound(s, 'land');
      return;
    }
    // Repeating a one-button grab cannot relight a chain, refill Rush,
    // or turn a free animation change into an automatic sprint.
    if (combo?.basicRepeat) {
      const assistedRepeat = s.assist && !s.oldRails && !s.lipGrab;
      const rate = assistedRepeat ? (s.gripMiss ? .012 : .034) : (s.gripMiss ? .018 : .05);
      const pts = Math.max(10, Math.round(base * (s.ring ? 2 : 1) * rate) * 10);
      if (s.ring) s.stars++;
      s.points = pts;
      s.score += pts;
      s.charge = Math.min(100, s.charge + 12);
      s.styleGain = Math.min(20, 100 - s.stylePower);
      s.stylePower += s.styleGain;
      if (s.styleGain) s.styleFlash = 1;
      s.burst = Math.max(s.burst, 0.35);
      const tip = s.gripMiss ? 'Wait for Switch' : s.swapFrom ? 'Grab closer to takeoff' : 'Repeat · switch grabs or add a flip';
      announce(s, title, '+' + pts + '  /  ' + tip);
      sound(s, 'land');
      return;
    }
    // A continuous input keeps the pose and base credit. Automatic repeats
    // cannot build another multiplier, spend a ring or grant free speed.
    if (passive && !s.practice && !s.legacy) {
      const pts = Math.max(10, Math.round(base * 0.035) * 10);
      s.points = pts;
      s.score += pts;
      s.burst = Math.max(s.burst, s.sky ? 0.29 : 0.13);
      s.styleGain = Math.min(5, 100 - s.stylePower);
      s.stylePower += s.styleGain;
      if (s.styleGain) s.styleFlash = 1;
      announce(s, title, '+' + pts + '  /  Change grip or carve to link');
      sound(s, 'land');
      return;
    }
    const move = title;
    if (s.perfect) {
      title = 'PERFECT · ' + title;
      base *= 1.35;
    }
    const repeat = (s.lastTrick === key || combo?.repeated) && s.link > 0;
    s.chain = s.link > 0 ? Math.min(4, s.chain + (repeat ? 0 : 1)) : 1;
    s.lastTrick = key;
    s.link = linkDuration;
    s.butterLeft = repeat ? 0 : pressDuration;
    s.maxCombo = Math.max(s.chain, s.maxCombo);
    const layers = combo?.layers || 0;
    // Flat additions after multipliers keep a single large ring from
    // deciding the run. Harder sequences earn a longer burst on landing.
    const bonus = layers ? (combo.repeated ? 200 : 400) * layers * (layers + 1) / 2 : 0;
    if (layers) {
      s.comboLandings++;
      s.comboBonus += bonus;
      s.bestLayers = Math.max(layers, s.bestLayers);
      if (s.swapFrom && !s.gripMiss && s.bigAir) s.linkedApex++;
      s.burst = Math.max(s.burst, Math.min(2.4, 0.98 + 0.34 * layers));
    }
    const pts = Math.round((base * (s.ring ? 2 : 1) * s.chain * (repeat ? 0.65 : 1)) / 10) * 10 + bonus;
    if (s.ring) {
      s.stars++;
      title = '2× ' + title;
    }
    s.score += pts;
    s.points = pts;
    s.sequence.push(move);
    s.linePoints += pts;
    if (combo && !repeat && !combo.repeated && !passive) rateLine(s,layers);
    if (s.linePoints > s.bestLinePoints) {
      s.bestLinePoints = s.linePoints;
      s.bestLine = [...s.sequence];
    }
    if (!repeat) {
      const highlight = s.chain >= 3 || s.ring || s.swapFrom || s.press || s.signature;
      s.salute = .74;
      s.expression = highlight ? 1 : s.perfect ? .68 : .44;
      if (highlight) s.applause = 1.24;
    }
    // Keep race boost independent. Pink needs a fresh technical link.
    // Remember the last paid key across filler moves and chain breaks.
    if (!s.signature && !s.legacy && !s.singleMeter && !repeat && s.stylePower === 100 && s.superPower < 100) {
      const rotation = s.directed && s.spins + s.flips >= (s.held > .12 ? 1 : 2);
      const technical = combo ? !s.gripMiss && (layers || rotation) : s.press && s.railTime >= .3;
      if (s.oldLayout || (s.chain >= 2 && technical && key !== s.lastSuperKey)) {
        const earned = s.oldLayout
          ? 20 + 7 * Math.min(3, layers) + 4 * (s.chain - 1) + (s.perfect ? 6 : 0)
          : Math.min(34, 25 + 2 * layers + s.chain + (s.perfect ? 3 : 0));
        s.styleGain = Math.min(100 - s.superPower, earned);
        s.superPower += s.styleGain;
        s.lastSuperKey = key;
        s.styleFlash = 1.15;
        s.styleTipTime = 0;
      } else if (!s.practice) {
        styleTip(s, s.chain < 2 ? 'Link another trick' : 'Mix spins or switch grabs');
      }
    } else if (!s.signature && !s.legacy && s.stylePower < 100) {
      const earned = Math.min(58, 14 + Math.round(Math.sqrt(pts) * 0.7) + (s.perfect ? 6 : 0));
      s.styleGain = Math.min(100 - s.stylePower, repeat ? Math.floor(earned * 0.4) : earned);
      s.stylePower += s.styleGain;
      s.styleFlash = 1.15;
      s.styleTipTime = 0;
    }
    s.charge = clamp(s.charge + Math.min(52, base / 36 + 11) * (repeat ? 0.7 : 1), 0, 100);
    if (!repeat) s.burst = Math.max(s.burst, 0.5);
    // A landing on the fall line gives a short, audible edge to a clean run.
    if (!repeat && base >= 600 && Math.abs(s.lean) < 0.3 && !s.rail) {
      s.v = Math.max(s.v, Math.min(40, s.v + 2.8));
      sound(s, 'snap');
    }
    announce(
      s,
      title,
      '+' +
        format(pts) +
        '  /  ' +
        (repeat ? 'Repeat' : '×' + s.chain + ' chain') +
        '  /  Boost earned'
    );
    // The electronic score cue sits above a physical impact on snow.
    // Rail exits can bank points without a touchdown.
    if (s.landingTime === s.time) sound(s, 'land');
    sound(s, 'bank');
    // Keep a set of different moves in this chain. Repeats cannot farm rush.
    if (!s.rush) {
      s.trickSet.add(key);
      if (s.trickSet.size === 3) {
        s.trickSet.clear();
        s.rush = 4;
        s.rushes++;
        s.note = '+' + format(pts) + '  /  Rush · free boost for 4 s';
        sound(s, 'rush');
      }
    }
  }

  // Space alone pops. In Assisted, reserve seven simulation ticks for
  // the second thumb. Judge painted bands at the original press position.
  function grindInput(s,k,t) {
    const tap = k.grab && !s.prevGrab;
    const jump = k.jump && !s.prevJump;
    const combo = k.grab && k.jump && (tap || jump);
    if (combo || tap || (!s.railTime && k.grab)) {
      const level = k.jump ? 2 : 1;
      s.railIntent = true;
      if (level===2) {
        s.popWait = s.windup = s.buffer = s.load = 0;
        s.lockJump = true;
      }
      if (level!==s.grindMode || !s.grindHold) {
        s.grindMode = level;
        s.grindHold = level===2 ? .57 : .36;
        sound(s,level===2 ? 'switchRail' : 'press');
      }
    } else if (s.assist && jump) {
      s.popWait = .058;
      s.popZ = s.z;
    }
    if (s.assist && s.popWait) {
      s.popWait = Math.max(0,s.popWait-t);
      if (!s.popWait || !k.jump || s.z+s.v*t>=s.rail.end) {
        s.popWait=0;
        s.buffer=.42;
        s.load=1;
      }
    }
    s.grindHold = Math.max(0,s.grindHold-t);
    if (!s.grindHold && !k.grab) s.grindMode=0;
  }
  function grindPose(s,t) {
    const active = s.rail && !s.down ? s.grindMode : 0;
    const rate = Math.min(1,t*(active ? 15 : 19));
    s.grindEdge += (Number(!!active)-s.grindEdge)*rate;
    s.grindCross += (Number(active===2)-s.grindCross)*rate;
    // Bank only completed poses. Upgrading replaces the base award.
    if (active===2 && s.grindCross>.94) s.grindBonus=1250;
    else if (active===1 && s.grindEdge>.87 && !s.grindBonus) s.grindBonus=480;
    if (!active && s.grindEdge<.001) s.grindEdge=s.grindCross=0;
  }
  function railPoints(s) {
    if (!s.oldLine && !s.railIntent && !s.press && !s.buffer) return 0;
    const rate = s.rail.end - s.rail.z >= 50 ? 680 : 500;
    return Math.floor(s.railTime * rate) + (s.press ? 360 : 0) + s.railBonus + s.grindBonus;
  }
  // Transfer through neutral, then hold the opposite edge at the cyan
  // band. Each physical rail can pay this bonus once, including on a pop.
  const switchTime = .165;
  function switchPress(s, tilt, t) {
    const rail = s.rail;
    if (s.oldFlow || rail.switchAt == null || s.railBonus) return;
    // Allow a short lead, but camping on the opposite edge before the
    // cue cannot earn a switch. Release or return to the press to rearm.
    if (tilt !== -s.press) s.earlySwitch = false;
    else if (s.z < rail.switchAt - .135*s.v) s.earlySwitch = true;
    if (s.earlySwitch || tilt !== -s.press || s.z < rail.switchAt || s.z > rail.switchEnd) {
      s.railSwitch = 0;
      return;
    }
    s.railSwitch = Math.min(1, s.railSwitch + t / switchTime);
    if (s.railSwitch < 1) return;
    s.press = tilt;
    s.railBonus = rail.gallery ? 1100 : 720;
    s.railSwaps++;
    sound(s, 'switchRail');
  }
  function popBand(f,z) {
    return !!(f?.takeoff || f?.cutback) && z >= f.popStart && z <= f.popEnd;
  }
  function leaveRail(s, previousZ) {
    const f = s.rail;
    // Include the paint crossed during this input tick, even at boost speed.
    const at = s.assist && !s.oldRails ? s.popZ : previousZ;
    const timed = s.buffer > 0 && (f.cutback || f.takeoff) && at <= f.popEnd && at + (s.z-previousZ) >= f.popStart;
    const pop = timed && f.takeoff;
    const switched = !s.oldLine && s.railBonus > 0;
    const cut = timed && f.cutback && switched && s.cutGates === 2;
    if (cut) {
      s.cutbacks++;
      s.railBonus += 1500;
      s.lineCarry = 2.4;
    }
    // Sample the rail tangent before clearing the contact. Preserve
    // lateral velocity through the flight, then test an actual crossing.
    // Early or late attempts still receive a regular, safe pop.
    const tangent = pop ? (railX(f,s.z+1)-railX(f,s.z-1))*.5 : 0;
    const lip = f.kicker && s.z >= f.end-9;
    const force = lip ? 14.5 + 2*smooth((s.v-24)/18) + (s.buffer ? 2+s.load : 0)
      : s.buffer ? 10 + s.load * 2 : 5.7;
    offRail(s, cut);
    launch(s,force,'rail');
    if (f.kicker) s.takeoffPitch=railPitch(f,s.z);
    if (lip) {
      sound(s,'releaseRail');
    }
    if (cut) sound(s,'precision');
    if (!pop) return;
    s.transferTarget = f.targetId;
    s.switchedPop = switched;
    const traverse = 1 + width(s.z)/21;
    const speed = clamp(Math.abs(tangent)*s.v,1.6,1.88);
    s.transferSpeed = s.vx = -Math.sign(f.x)*speed*traverse;
    sound(s,'releaseRail');
  }
  function offRail(s, cut = false) {
    if (!s.rail) return;
    const high = s.rail.end - s.rail.z >= 50;
    const sky = s.rail === skyline && s.z >= skyline.end - 1;
    // The shortcut is a physical route. Only a controlled grind earns points.
    if (sky) s.shortcuts++;
    const points = railPoints(s);
    const grind = s.grindBonus;
    s.grindMode=s.grindHold=s.grindBonus=s.popWait=0;
    if (!points && !s.oldLine) {
      s.freeSlides++;
      s.rail = null;
      s.transfer = s.earlySwitch = s.railLink = false;
      s.pressHeld = s.railSwitch = s.railTime = 0;
      announce(s,'FREE SLIDE','Hold an edge or pop to score',.75);
      return;
    }
    if (s.railBonus) {
      s.charge = Math.min(100,s.charge+12);
      drive(s,40,1.12,'Press switch');
    }
    s.rail = null;
    s.transfer = false;
    s.grinds++;
    bank(
      s,
      cut ? 'CUTBACK' : grind===1250 ? 'CROSSBOW' : grind ? 'BLUNTSLIDE' : s.railBonus ? 'PRESS SWITCH' : s.press
        ? (s.press > 0 ? 'NOSE' : 'TAIL') + ' PRESS'
        : sky
          ? 'SKYLINE EXPRESS'
          : high
            ? 'SKY GRIND'
            : 'BOARDSLIDE',
      points,
      (high ? 'sky' : 'rail') + (s.press || '') + (s.railBonus ? '-switch' : '') + (grind ? '-'+grind : '')
    );
    award(s, 'rail');
    if (s.press) award(s, 'press');
    if (s.press) {
      s.presses++;
      lowerHit(s, 'duet');
    }
    s.railLink = !!s.press && !!s.buffer;
    s.earlySwitch = false;
    s.press = s.pressHeld = s.railSwitch = s.railBonus = 0;
    if (sky) {
      s.burst = 2.4;
      sound(s, 'signature');
    }
    s.railTime = 0;
  }

  const level = (x, z) => rise(z) + surface(x, z);
  function skyLip(f, x) {
    if (!f.sky) return 0;
    // Low shoulders feed the rail and the bypass, even at full boost.
    return f.gap ? clamp((4.5 - Math.abs(x - f.x)) / 3.15, 0, 1) : 1;
  }
  function rampHeight(f, z, x = f.x, classic = false, legacy = false) {
    const u = clamp((z - f.z) / (f.end - f.z), 0, 1);
    // A rolled transition is tangent at the foot. The centre of the
    // glacier jump curls higher while the bypass shoulders stay low.
    if (overpass && f.sky==='ridge' && forkAt(f.z)?.id===1 && !classic && !legacy)
      return overpass.lip*u*u*(.72+.28*u);
    if (f.run && !classic && !legacy) {
      const lip=f.drop ? 5.85 : 1.6+3.05*skyLip(f,x);
      return lip*u*u*(.64+.36*u);
    }
    if (f.drop) return 4.6 * u * (.3 + .7 * u);
    if (!legacy && !classic) {
      if (f.shape === 'table') return 1.6 * Math.min(u * 1.38, 1);
      if (f.shape === 'kicker') return 1.6 * u * (0.24 + 0.76 * u);
      if (f.shape === 'bank') {
        const wall = clamp((x - f.x) / f.w, -1, 1) * Math.sign(f.x);
        return 1.6 * u + 0.65 * wall * u * u;
      }
      if (f.shape === 'flight') return (1.6 + skyLip(f, x) * 1.5) * u * (0.42 + 0.58 * u);
    }
    return 1.6 * u + (classic ? 0 : skyLip(f, x) * u * u * 1.5);
  }
  // Bake the two shoulders of a flight deck into both renderers. Even
  // spacing alone misses the flat centre and cuts below the contact plane.
  function rampStops(f) {
    const stops = [-1, -.5, 0, .5, 1];
    if (f.sky && f.gap) {
      for (const w of [1.35, 4.5]) if (w < f.w && w !== f.w / 2) stops.push(-w / f.w, w / f.w);
      stops.sort((a, b) => a - b);
    }
    return stops;
  }
  // Sweep the board centre to the lip, including the outer 12 cm of
  // contact patch. Only the first step across the lip can claim a launch.
  function onDeck(a, f, x0, z0) {
    if (a.z < f.z || z0 > f.end || !!a.onShelf !== !!f.secret ||
        (f.alternate && a.practice && a.classicRoute)) return false;
    const x = a.z > f.end ? x0+(a.x-x0)*(f.end-z0)/(a.z-z0) : a.x;
    return Math.abs(x-f.x) <= f.w + .12/(1+width(a.z)/11);
  }
  function deckAt(a, x0=a.x, z0=a.z) {
    for (const f of nearby(a.z).jumps)
      if (onDeck(a,f,x0,z0)) return f;
  }
  // Frame interpolation can straddle takeoff or touchdown. Re-sample the
  // surface under the rendered board and clear the painted launch strip.
  function boardHeight(a) {
    const h=a.h || 0;
    if (a.rail || h>6.1 || oldPiste) return h;
    const f=deckAt(a);
    if (!f) return h;
    const y=rampHeight(f,a.z,a.x,a.oldAir,a.oldPark);
    return Math.max(h,y+.085*smooth((a.z-f.z)/1.4));
  }
  function crossSlope(x,z) {
    const side = x<0 ? -1 : 1;
    const a = Math.max(.34,Math.abs(x)-.16)*side, b = a+.32*side;
    return (surface(b,z)-surface(a,z))/((b-a)*(1+width(z)/11));
  }
  function lipAt(a) {
    for (const r of nearby(a.z).jumps)
      if (a.z >= r.z && a.z <= r.end + 1 && Math.abs(a.x - r.x) < r.w + .25) return r;
  }
  function lipBank(a, f = lipAt(a)) {
    if (!f || !(f.shape === 'bank' || (f.sky && f.gap))) return 0;
    const spread = .18;
    const x0 = Math.max(f.x - f.w, a.x - spread), x1 = Math.min(f.x + f.w, a.x + spread);
    return x1 > x0 ? (rampHeight(f, a.z, x1) - rampHeight(f, a.z, x0)) / (x1 - x0) : 0;
  }
  function lipPitch(a, ramp) {
    const f = ramp || lipAt(a);
    if (!f) return 0;
    const z = clamp(a.z, f.z + .24, f.end - .24);
    const slope = (rampHeight(f, z + .24, a.x) - rampHeight(f, z - .24, a.x)) / .48;
    return Math.atan(slope) * clamp((a.z - f.z) / 1.8, 0, 1);
  }
  // The lanes stay clear of the gap bypass. Only a fresh input commits a
  // transfer. A held spin, a grab selection or the late carve never does.
  const laneX = 4.6;
  function laneMarks() {
    const marks = [];
    const start = courses[course].gaps[0].end;
    for (const side of [-1, 1]) {
      for (let z = start + 5; z < 957; z += 13) {
        if (features.some(f => f.type === 'pad' && Math.sign(f.x) === side && z + 5 >= f.z && z - 3 <= f.end)) continue;
        marks.push({ x: side * laneX, z, side });
      }
    }
    return marks;
  }
  function laneOpen(s) {
    return !!(s.air && s.sky === 'gorge' && s.crossedGap && !s.lane &&
      s.air >= s.airLength * 0.38 && s.airLength - s.air >= 0.78);
  }
  const corkTime = 0.66;
  function corkOpen(s) {
    return !!(s.air && s.sky && s.swapFrom && s.swapAge >= 0.18 && !s.cork &&
      !s.roll && !s.pitch && s.airLength - s.air >= corkTime + 0.15);
  }
  function launch(s, force, source = 'flat', perfect = false, gap = null, sky = '', lift = 0, cliff = null) {
    resetGrips(s);
    s.switchedPop = false;
    s.transferTarget = -1;
    s.transferSpeed = s.followAxis = s.followSpin = 0;
    s.cliff = cliff;
    s.sky = sky;
    s.peak = s.cork = s.lane = s.tweak = 0;
    s.spinBuffer = s.flipBuffer = 0;
    s.arch = 0;
    s.arched = false;
    s.tweaked = false;
    s.corkDir = 0;
    s.directed = s.gripMiss = false;
    if (source === 'rail' || !(s.load || s.windup)) s.windTime = 0;
    s.lipGrab = false;
    s.aimedSwitch = false;
    s.gripAtLip = source === 'ramp' && s.queueTrick > 0 && s.time - s.lastGrip < 0.18;
    s.gapLaunch = gap;
    s.crossedGap = false;
    s.bigAir = false;
    s.moveDuration = 1.01;
    s.committed = s.time - s.lastChoice <= 0.8 || perfect || !!s.buffer || !!s.railLink;
    if (gap) force += 0.65 + 0.06 * gap.drop;
    if (!oldDescent && gap?.span >= 64 && !sky) {
      // The two long gaps need the extra fraction of a second lost to snow
      // drag. Scale it out on a slow entry so they still require an approach.
      force += (s.oldGlide ? .32 : .56)*smooth((s.v-19)/6);
    }
    s.stale = source === 'flat' && s.flatCooldown > 0;
    // Terrain always pays in full. It cannot reset the flat jump cooldown.
    if (source === 'flat') s.flatCooldown = 4.8;
    s.perfect = perfect;
    s.grabType = 'INDY';
    s.airIntent = !!(s.buffer || s.press || s.railLink || s.wallSide || s.signatureQueue || s.aimTime);
    s.launchFrom = source;
    s.wallSide = s.wallRise = 0;
    s.deck = null;
    s.shelfLaunch = source === 'ramp' && s.onShelf;
    s.edgeIntent = s.carry = 0;
    s.highLaunch = source === 'ramp' && s.route?.high ? s.route : null;
    if (s.highLaunch) force += 1.45;
    if (sky) {
      const pop = Math.max(s.load, s.windup);
      force += lift * ((gap ? 4.9 : 1.45) + pop * 1.8 + (s.boost ? 0.8 : 0));
    }
    if (source === 'ramp') force *= tuning(s).air;
    if (sky) force = Math.min(gap ? 26.5 : 24, force);
    if (cliff) {
      // Carry the last two, longer headwalls beyond their steepest point.
      const lower = cliff.start > courses[course].park.extension.start;
      force = clamp(force + (lower ? 6.9 : 4.3), lower ? 23 : 20, oldDescent ? 25 : 24.75);
      // A built lip carries the slow line beyond the new secondary shelf.
      // The upper bound and landing control window stay unchanged.
      if(!classicTerrain) force=Math.max(force,23.4);
      s.v = Math.max(classicTerrain ? 24 : 32, s.v);
    }
    if (source !== 'rail') s.railLink = false;
    s.swapFrom = '';
    s.switchBuffer = s.swapAge = s.salute = 0;
    s.windup = 0;
    s.load = 0;
    s.lockJump = s.prevJump;
    s.takeoffPitch = source === 'ramp' ? lipPitch(s) : 0;
    s.takeoffBank = source === 'ramp' ? lipBank(s) : 0;
    const release=perfect ? 1 : s.assist && s.buffer ? .82 : .36;
    s.cleanTakeoff=(cliff || sky==='gorge') && !oldDescent ?
      release*s.approach*(1-smooth(Math.abs(s.vx)/8)) : 0;
    force+= (cliff ? 2.35 : 1.65)*s.cleanTakeoff;
    if (sky==='gorge' && !oldDescent) force=Math.min(force,25.8+.7*smooth((s.cleanTakeoff-.36)/.56));
    s.approach=0;
    // The low feeder is a step-down. At sprint speed shorten its pop
    // before takeoff so a loaded jump clears the lintel, even near a wall.
    // Keep the same gravity, rotations and landing prediction throughout.
    if (overpass && s.z>1080 && s.z<1198 && source!=='rail' && force>10) {
      const seconds=(overpass.start-s.z)/clamp(s.v+10,38,48);
      const safe=8*seconds+(6-s.h)/seconds;
      force=Math.min(force,Math.max(10,safe));
    }
    s.launchHeight = s.h;
    s.launchSpeed = force;
    s.vy = force;
    s.air = 0.0001;
    s.autoGrab = false;
    s.buffer = 0;
    s.airLength = (force + Math.sqrt(force * force + 2 * gravity * (s.h + (dropHeight(cliff) || gap?.drop || 0)))) / gravity;
    // Bridge rollers in world space instead of carrying every undulation
    // into the flight. Retain the promised landing time for the trick window.
    s.takeoffLevel = level(s.x, s.z);
    const predicted = s.z + s.v * s.airLength;
    s.landingLevel = level(s.x, predicted) + (cliff || gap ? descent(cliff || gap, predicted) : 0);
    s.spins = s.flips = s.spin = s.flip = s.roll = s.pitch = s.held = s.hand = 0;
    s.signature = false;
    s.special = 0;
    s.ring = false;
    s.squat = 0;
    s.flash = 0;
    s.reload = 0.22;
    s.spinDir = s.flipDir = 0;
    if (source !== 'shoulder') sound(s, 'pop');
  }

  const cadence = s => s.oldControls || s.practice || s.online || s.assist || s.legacy
    ? neutralCadence : roster.get(s.rider).cadence;
  // Sample fresh taps while the feet return to the bindings. Reserve
  // a full revolution and a short landing setup, including on Manual.
  function spinOutOpen(s, spinTime = cadence(s)[0]) {
    if (s.oldTransfer || !s.signature || !s.air || s.followSpin || s.roll || s.pitch ||
        s.swapFrom || s.switchBuffer || s.lane || laneOpen(s) || s.edgeIntent) return false;
    const wait = Math.max((1-s.special)*s.moveDuration, s.catchAt-s.air, 0);
    return wait <= .18 && s.airLength - s.air >= wait + spinTime + .12;
  }
  function switchOpen(s, early = 0) {
    if (s.followSpin && s.roll) return false;
    if (!s.air || s.launchFrom === 'flat' || s.stale || s.swapFrom || s.airLength < 1.2) return false;
    if (s.sky && s.time - s.lastGrip <= 0.4 && !s.switchBuffer) return false;
    const phase = s.air / s.airLength;
    return (
      (s.signature ? s.special + early / s.moveDuration >= 1 : s.held > 0.12) &&
      (s.air + early) / s.airLength >= 0.32 &&
      phase <= (s.signature ? 0.84 : 0.72) &&
      s.airLength - s.air >= 0.32
    );
  }
  function switchGrab(s, k) {
    const from = s.signature ? 'SPECIAL' : s.grabType;
    const requested = k.x < 0 ? 'TAIL' : k.x > 0 ? 'NOSE' : k.y > 0 ? 'INDY' : k.y < 0 ? 'MELON' : '';
    s.aimedSwitch = !!requested && requested !== from;
    s.grabType = requested && requested !== from ? requested : from === 'MELON' ? 'NOSE' : 'MELON';
    s.swapFrom = from;
    s.swapAge = 0;
    s.queueTrick = 0;
    s.autoGrab = false;
    s.switchBuffer = 0;
    sound(s, 'swap');
  }
  // Signed pose axis. Moving between holds always passes through a
  // two-foot neutral catch. Each distinct hold pays once per flight.
  const stuntNames = {1:'BACKDRAFT', 2:'KICKOUT', 12:'BACKDRAFT → KICKOUT', 21:'KICKOUT → BACKDRAFT'};
  function resetGrips(s) {
    s.stunt = s.chord = s.chordTime = s.stuntPath = s.stuntBonus = s.heldX = 0;
  }
  function holdGrip(s, t, left) {
    const request = !s.signature && !s.signatureQueue && !s.cork && left > .235 ? s.chord : 0;
    const reverse = s.stunt * request < 0;
    const rate = !request || reverse ? 7.8 : request === 1 ? 5.25 : 4.8;
    s.stunt += clamp(request-s.stunt,-rate*t,rate*t);
    if (!request || reverse) s.chordTime = 0;
    else s.chordTime += t;
    if (s.chordTime < .216 || Math.abs(s.stunt) < .99 || s.stale) return;
    const bit = request === 1 ? 1 : 2;
    if (s.stuntPath === bit || s.stuntPath > 9) return;
    s.stuntPath = 10*s.stuntPath + bit;
    s.stuntBonus += (bit === 1 ? 780 : 980) + (s.stuntPath > 9 ? 660 : 0);
    s.committed = s.airIntent = true;
    sound(s,s.stuntPath > 9 ? 'swap' : 'ready');
  }
  function names(s) {
    const base = [trickName(s), stuntNames[s.stuntPath], s.arched && !s.signature && 'ARCH'].filter(Boolean).join(' + ') + (s.tweaked ? ' TWEAK' : '');
    if (s.followSpin) return base + (s.followSpin > 0 ? ' + FS 360°' : ' + BS 360°');
    return s.cork ? base + ' → CORK' : base;
  }
  function trickName(s) {
    if (s.signature) return (s.superMove ? roster.get(s.rider).superMove.name :
      roster.moveFor(s.rider, s.gear?.variation).signature).toUpperCase() + (s.swapFrom ? ' → ' + s.grabType : '');
    return [
      s.flips ? (s.flipDir > 0 ? 'FRONT' : 'BACK') + 'FLIP' + (s.flips > 1 ? ' ×' + s.flips : '') : '',
      s.spins ? (s.spinDir === 1 ? 'FS ' : 'BS ') + 360 * s.spins + '°' : '',
      s.swapFrom ? s.swapFrom + ' → ' + s.grabType : s.held > 0.12 ? s.grabType : ''
    ]
      .filter(Boolean)
      .join(' + ');
  }

  const spinCatch = 0.83, flipCatch = 0.87;
  // A legal catch used to snap the last 60 degrees at touchdown.
  // Ease the visible pose into level over the remaining approach. The
  // underlying clocks still judge completion, failure and rail contact.
  function rotation(phase, duration, limit, left) {
    if (!phase || left > 0.22) return phase;
    const finish = phase + Math.max(0, left) / duration;
    if (finish < limit || finish >= 1) return phase;
    const u = clamp(1 - left / 0.22, 0, 1);
    return phase + (1 - finish) * u * u * (3 - 2 * u);
  }
  // Ease the first and last few degrees, not the rotation clock. Keep
  // momentum across linked turns and the full timing risk of a late flip.
  function angularPose(phase, linked) {
    const edge = Math.min(phase,1-phase);
    if (!phase || edge >= .16) return phase;
    const weight = 1-edge/.16;
    const angle = edge*(1-(linked ? .26 : .76)*weight*weight);
    return phase < .5 ? angle : 1-angle;
  }
  const shortSuper = s => s.superMove && s.air < s.catchAt;
  function wouldBail(s) {
    return shortSuper(s) || (s.roll > 0 && s.roll < spinCatch) || (s.pitch > 0 && s.pitch < flipCatch);
  }

  function canCarve(s) {
    return !!(
      s.air &&
      !s.stale &&
      s.launchFrom !== 'flat' &&
      s.airLength - s.air <= (s.assist ? 0.45 : 0.29) &&
      !s.roll &&
      !s.pitch &&
      (s.spins || s.flips || s.held > 0.12 || s.arched || s.stuntPath || s.signature)
    );
  }
  // A failed crossing costs one impact. The rescue net carries the board
  // to the landing, including after the normal wipeout timer expires.
  function missGap(s, g) {
    if (s.missedGap === g) return;
    s.missedGap = g;
    if (!s.down) impact(s);
    announce(s, 'CAUGHT BY NET', g.name + ' · Boost onto the orange jump', 1.55);
  }

  function land(s, transfer = false) {
    const g = s.gapLaunch;
    s.gapLaunch = null;
    const hole = gapAt(s.z);
    const short = hole && insideGap(hole, s.x);
    const missedCatch = shortSuper(s);
    const bail = short || wouldBail(s);
    const cleared = g && s.crossedGap && s.z >= g.end && !transfer && !bail;
    if (cleared) s.gaps++;
    const cliffClear = s.cliff && !bail && s.z > s.cliff.start + s.cliff.span * .78;
    const roofDrill = s.practice?.id === 'drop';
    if (cliffClear && (!roofDrill || s.rooftops)) {
      s.dropLandings++;
      if (s.airIntent || s.oldLine) award(s, 'drop');
      s.burst = Math.max(s.burst, .95);
    }
    s.cliff = null;
    s.cleanTakeoff=0;
    if (!bail && !transfer) {
      s.bestHeight = Math.max(s.bestHeight, s.peak);
      s.bestAir = Math.max(s.bestAir, s.air);
    }
    const quickGrab = s.lipGrab && s.held > 0.12 && !s.signature;
    const lane = cleared && s.lane && Math.abs(s.x - laneX * s.lane) < 2.1 ? s.lane : 0;
    s.powder = clamp(-s.vy / 18, 0, 1);
    s.landingTime = transfer ? -1 : s.time;
    s.landingX = s.x;
    s.landingZ = s.z;
    s.celebration = !bail && s.signature ? 0.72 : 0;
    s.vy = s.h = s.air = 0;
    s.squat = 1;
    s.reload = 0.16;
    if (short) missGap(s, hole);
    else if (bail) {
      impact(s);
      if (missedCatch) announce(s, 'SHORT AIR', 'Go earlier or find a pink lip');
    }
    else {
      if (s.roll >= spinCatch) s.spins++;
      if (s.pitch >= flipCatch) s.flips++;
      const title = names(s);
      const drillBonus = cliffClear && roofDrill && s.rooftops ? 500 : 0;
      if (title) {
        const pts =
          s.spins * 420 +
          s.flips * 680 +
          (s.held > 0.12 ? 140 + Math.floor(s.held * 210) : 0) +
          (s.flips && s.spins ? 430 : 0);
        const key = [s.spins * s.spinDir, s.flips * s.flipDir, s.held > 0.12 ? s.grabType : 0].join(',');
        const link = s.railLink && s.link > 0;
        const summitBonus = s.highLaunch && !s.mastered.includes(s.highLaunch.key);
        if (summitBonus) s.mastered.push(s.highLaunch.key);
        if (s.shelfLaunch) s.secretTricks++;
        if (cleared) s.gapTricks++;
        lowerHit(s, 'twin');
        const bonus =
          drillBonus + s.stuntBonus + (cleared ? g.bonus : 0) +
          (s.shelfLaunch ? 1200 : 0) +
          (summitBonus ? 700 : 0) +
          (quickGrab ? 480 : 0) +
          (lane > 0 ? 1200 : 0) +
          (s.arched && !s.signature ? 360 : 0) +
          (s.tweaked ? 400 : 0) +
          (s.followSpin ? 600 : 0) +
          (s.cork ? 950 : 0) +
          (s.swapFrom ? 600 : 0) +
          (link ? 480 : 0);
        if (s.stuntPath) {
          if (s.stuntPath !== 2) s.backdrafts++;
          if (s.stuntPath !== 1) s.kickouts++;
          if (s.stuntPath > 9) s.airPairs++;
        }
        if (s.swapFrom) s.switches++;
        if (link) s.railLinks++;
        s.landed++;
        // Only the final landing pays these bonuses. Repeating an identical
        // sequence still counts as a repeat even if it followed another rail.
        const identity =
          (s.superMove ? 'super' : s.signature ? 'special' : key) + (s.swapFrom ? '|' + s.swapFrom + '>' + s.grabType : '') +
          (s.followSpin ? '|spin' + s.followSpin : '') + (s.tweaked ? '|tweak' : '') + (s.cork ? '|cork' : '');
        const priorRushes = s.rushes;
        const chosen =
          !s.launchFrom || s.committed || s.arched || s.signature || s.swapFrom || lane || s.edgeIntent || link || s.perfect;
        const combo = landing(s, identity, link, lane, chosen);
        const credited = !combo.basicRepeat && (chosen || s.practice);
        const previousBonus = s.comboBonus;
        bank(s, title, pts + (s.superMove ? 9600 : s.signature ? (s.bigAir ? 4000 : 2200) : 0) + bonus, combo.key, !chosen, combo);
        if (bonus && credited && s.rushes === priorRushes)
          s.note =
            '+' +
            format(s.points) +
            '  /  ' +
            (s.stuntPath ? (s.stuntPath > 9 ? 'Air link' : 'Hold') + ' +' + format(s.stuntBonus) : cleared
              ? g.name + ' +' + format(g.bonus)
              : s.shelfLaunch
                ? 'Hidden line +1,200'
                : summitBonus
                  ? 'High line +700'
                  : link
                    ? 'Rail to air'
                    : s.arched && !s.signature ? 'Arch' : 'Grab switch') +
            '  /  ×' +
            s.chain;
        if (bonus && credited) s.burst = Math.max(s.burst, 0.94);
        if (chosen) {
          if (s.launchFrom === 'ramp') award(s, 'air');
          if (s.launchFrom === 'ramp' && s.swapFrom) award(s, 'frost');
          if (s.swapFrom) award(s, 'switch');
          if (link) award(s, 'link');
          if (cleared) {
            award(s, 'gap');
            if (s.v >= 30) award(s, 'fastGap');
            if (g === courses[s.course].gaps[3]) award(s, 'khumbu');
            if ((s.course === 3 || s.course === mountains.bonus) && g === courses[s.course].gaps[1]) s.icefall = true;
            if (s.icefall && g === courses[s.course].gaps[2]) award(s, 'double');
          }
        }
        if (s.signature) {
          s.specials++;
          if (s.followSpin) s.spinOuts++;
          s.burst = 2.6;
          if (s.bigAir) {
            s.bigLandings++;
            s.salute = .74;
            s.expression = 1;
            if (s.superMove) {
              s.supers++;
              s.lastSuperAt = s.time;
              sound(s, 'superLand');
              award(s, 'super');
            }
            s.surge = s.burst = s.superMove ? 5 : 3.2;
            s.v = Math.max(s.v, 40);
            s.notice = (s.superMove ? 'SUPER · ' : 'APEX · ') + title;
            s.note = '+' + format(s.points) + '  /  ' + s.surge + ' s free boost';
            s.applause = 2;
            sound(s, 'apex');
          }
          if (s.legacy) s.charge = 42;
          sound(s, 'signature');
        }
        if (quickGrab && !s.oldRails && !s.gripMiss && !credited && chosen) {
          // A clean lip tap keeps momentum even when the move is a repeat.
          s.burst = Math.max(s.burst, .68);
        }
        if (quickGrab && credited) {
          s.v = Math.max(31, s.v);
          if (!lane && !s.swapFrom && !cleared && !summitBonus && !link && !s.shelfLaunch)
            s.note = '+' + format(s.points) + '  /  Quick grab +480';
        }
        if (s.arched && !s.signature) s.arches++;
        if (s.tweaked) s.tweaks++;
        if (s.cork) s.corks++;
        if (lane) {
          s.laneLandings++;
          if (lane < 0) {
            s.v = Math.max(s.v, 36);
            s.charge = Math.min(100, s.charge + 20);
            s.burst = Math.max(1.8, s.burst);
          }
          const reward = lane < 0 ? 'Speed · +20 boost' : 'Style · +1,200';
          const apex = s.signature && s.bigAir ? s.surge + ' s free boost · ' : '';
          s.note = '+' + format(s.points) + '  /  ' + apex + reward;
          sound(s, 'passGate');
        }
        if (s.edgeIntent && !transfer) {
          award(s, 'carve');
          if (cleared) award(s, 'gapCarve');
          s.carves++;
          s.carveSide = s.edgeIntent;
          s.carry = 0.8;
          s.link += 0.42;
          s.note += ' · ' + (s.carveSide < 0 ? '← Carve' : 'Carve →');
          sound(s, 'passGate');
        }
        if (credited && !transfer && !s.stale && !combo.repeated && s.launchFrom !== 'flat') {
          const perk = skill(s);
          const bonusSpeed = (perk === 'flight' && s.airLength > 2) || (perk === 'gap' && cleared) ||
            (perk === 'groove' && s.signature) || (perk === 'link' && link) || (perk === 'combo' && combo.layers >= 2);
          const difficulty = (s.perfect ? 1 : 0) + (s.edgeIntent ? 1 : 0) + (cleared || link ? 1 : 0) +
            (s.signature ? 2 : 0) + (s.superMove ? 1 : 0) + (combo.layers || 0);
          const tier = Math.min(3, difficulty);
          drive(s, 36.5 + tier * 2.65 + (bonusSpeed ? 1.7 : 0), .54 + tier * .36 + (bonusSpeed ? .31 : 0),
            bonusSpeed ? roster.get(s.rider).style : ['Touchdown','Clean air','Trick boost','Full send'][tier]);
        }
        if (s.comboBonus > previousBonus) {
          const reward = 'Combo +' + format(s.comboBonus - previousBonus);
          if ((s.signature && s.bigAir) || lane || s.rushes > priorRushes)
            s.note = s.note.replace('  /  ', '  /  ' + reward + ' · ');
          else s.note = '+' + format(s.points) + '  /  ' + reward + ' · ×' + s.chain;
        }
      } else {
        if (drillBonus) bank(s, 'ROOF CLEAR', drillBonus, 'roof');
        if (cleared)
          announce(s, g.name, g.span + ' m clear · Land a trick for +' + format(g.bonus));
        sound(s, 'land');
      }
    }
    if (s.wallSide && !s.down && !transfer) {
      s.wallLands++;
      if (!s.edgeIntent) s.vx -= 3.6*s.wallSide;
      if (s.spins || s.flips || s.held>.12 || s.signature || s.arched || s.stuntPath) {
        drive(s,37,.74,'Wall air');
        sound(s,'cut');
      }
    }
    resetGrips(s);
    s.wallSide=s.wallRise=0;
    s.followAxis = s.followSpin = s.transferSpeed = 0;
    s.transferTarget = -1;
    s.sky = '';
    s.lane = s.cork = s.tweak = 0;
    s.arch = 0;
    s.arched = false;
    s.tweaked = false;
    s.edgeIntent = 0;
    s.shelfLaunch = false;
    s.stale = s.perfect = false;
    s.railLink = false;
    s.highLaunch = null;
    s.swapFrom = '';
    s.swapAge = 0;
    s.superMove = s.signature = s.bigAir = false;
    s.special = 0;
    s.ring = false;
    s.roll = s.pitch = s.spin = s.flip = s.hand = s.held = 0;
  }

  function styleTip(s, message) {
    s.styleTip = message;
    s.styleTipTime = 1.15;
  }
  function activateSignature(s, left, superMove) {
    if (s.legacy) s.charge = 0;
    else {
      s.stylePower = s.superPower = s.styleFlash = s.signatureQueue = 0;
      s.autoGrab = false;
    }
    s.followAxis = s.followSpin = 0;
    s.signature = true;
    s.superMove = superMove;
    s.lastSuperKey = '';
    s.catchAt = superMove && !s.oldLayout ? s.air + superTime : 0;
    s.bigAir = superMove || (!s.legacy && !s.classicRoute && s.launchFrom === 'ramp' && left >= 1.78);
    // Long gorge jumps leave room for a switch, tweak and cork after
    // the catch. Shorter jumps still give the emote its full beat.
    const comboRoom = s.sky && left >= 3.2 ? 1.5 : .16;
    // Settle the catch before a short flat hop can meet a rail.
    const flatDuration = s.oldRails ? .98 : .95;
    s.moveDuration = superMove ? (s.oldLayout ? Math.min(left - comboRoom, superDuration) : superDuration) :
      s.bigAir ? (s.sky ? Math.min(left - .32, 1.76) : 1.38) : (!oldDescent && s.launchFrom==='flat' ? flatDuration : 1.01);
    s.special = .001;
    sound(s, superMove ? 'super' : 'orbit');
  }
  function superWindow(s) {
    if (s.air) return s.launchFrom === 'ramp' && s.airLength - s.air >= (s.oldLayout ? 1.78 : superTime) + dt;
    return !s.rail && ramps.some(f => !!f.secret === s.onShelf && !s.used.has(f.id) &&
      s.z >= f.z - s.v * .24 && s.z < f.end && Math.abs(f.x - s.x) <= f.w);
  }
  function queueSignature(s) {
    if (s.down || s.signature) return;
    if (s.stylePower < 100) return styleTip(s, 'Land tricks to fill');
    const full = s.superPower === 100;
    if (full && (s.air && !s.oldLayout ? s.launchFrom !== 'ramp' : !superWindow(s)))
      return styleTip(s, 'Super saved · use at ramp lip');
    if (s.air && (s.stale || s.swapFrom || ((!full || s.oldLayout) && s.airLength - s.air <= 1.04 + dt)))
      return styleTip(s, 'Next jump · try earlier');
    if (
      !s.air &&
      !s.rail &&
      s.flatCooldown > 0 &&
      !ramps.some(
        (f) =>
          !(f.alternate && s.classicRoute) &&
          !!f.secret === s.onShelf &&
          !s.used.has(f.id) &&
          s.z >= f.z - s.v * 0.24 &&
          s.z < f.end &&
          Math.abs(f.x - s.x) <= f.w
      )
    )
      return styleTip(s, 'Find a ramp or wait');
    // A super commits on takeoff. Ordinary ramps need a separate
    // jump preload. Pink lips and the teaching ramp supply their own.
    s.signatureQueue = 0.82;
    s.styleTipTime = 0;
    const launchAssist = !full || s.oldLayout || s.practice?.id === 'super' ||
      ramps.some(f => f.sky && s.z >= f.z - s.v * .24 && s.z < f.end && Math.abs(f.x - s.x) <= f.w);
    // A signature may preload a ramp, but never initiates a flat or
    // rail jump. On snow the queued move waits for a real takeoff.
    if (!s.air && launchAssist && (s.oldRails || superWindow(s))) {
      s.buffer = 0.42;
      s.load = 1;
    }
  }
  // An engaged air command has a lower release threshold, just like the
  // input clock. A wavering stick must not arm another spin or landing turn.
  function commandAxis(s,x) {
    const held = !s.oldResponse && s.air && x*s.lastAxis>0;
    return Math.abs(x) >= (held ? .27 : .35) ? Math.sign(x) : 0;
  }
  function aerial(s, k, t, previousX, previousZ, axis) {
    // Keep ranked rooms and practice ghosts comparable across the whole roster.
    const [spinTime, flipTime, reachTime] = cadence(s);
    s.air += t;
    // Stretch the apex of big jumps, then accelerate the descent. The mapping
    // is monotone and preserves takeoff speed, total airtime and touchdown.
    const u = clamp(s.air / s.airLength, 0, 1);
    const weight = s.cliff ? 0 : clamp((s.airLength - 1.26) / 0.55, 0, 1);
    const tau = s.airLength * (u + weight * 3.8 * u * u * (1 - u) * (1 - u) * (0.46 - u));
    const lastHeight = s.h;
    const arc = s.launchHeight + s.launchSpeed * tau - 0.5 * gravity * tau * tau;
    let correction = 0;
    if (s.takeoffLevel !== undefined) {
      const cut = s.cliff || s.gapLaunch;
      const fall = cut ? descent(cut, s.z) : 0;
      const chord = s.takeoffLevel + u * (s.landingLevel - s.takeoffLevel);
      // Allow for a boost, a changing line or a crest under the touchdown.
      const envelope = Math.min(1, 6 * u * (1 - u));
      correction = clamp(chord - level(s.x, s.z) - fall, -1.45, 1.45) * envelope + fall;
    }
    if (s.wallSide) {
      // The base falls away as we leave the wall. Remove its elevation
      // from the flight chord only once, taper onto the actual landing.
      const relief = s.wallRise - wallHeight(s.x,s.z);
      correction = relief*(1-smooth((u-.28)/.72)) +
        clamp(s.takeoffLevel-s.wallRise-level(s.x,s.z),-1,1)*4*u*(1-u);
    }
    s.h = Math.max(0, arc + correction);
    s.peak = Math.max(s.peak, s.h);
    s.vy = (s.h - lastHeight) / t;
    const left = s.airLength - s.air;
    // Rolling off the side of a ramp is a drop, not a trick opportunity.
    if (s.launchFrom==='shoulder') {
      const f=deckAt(s,previousX,previousZ);
      const floor=f ? rampHeight(f,s.z,s.x) : 0;
      if (left<=0 || s.h<=floor) {
        land(s);
        s.deck=f || null;
        s.h=floor;
      }
      return;
    }
    if (!s.oldGrips) {
      holdGrip(s,t,left);
      // Keeping X down beyond a tap takes over the assisted grab. Releasing
      // then opens the hands without erasing the trick already performed.
      s.heldX = k.grab ? s.heldX+t : 0;
      if (s.heldX >= .18) s.autoGrab = false;
    }
    if (s.mode === 'style' && !s.ring) {
      for (const r of rings) {
        if (
          !(s.classicRoute && ramps[r.id].alternate) &&
          s.onShelf === r.secret &&
          Math.abs(r.z - s.z) < 0.85 &&
          Math.hypot(s.x - r.x, s.h + 0.76 - (s.oldAir ? r.oldY : r.y)) < 2.35
        ) {
          s.ring = true;
          sound(s, 'ring');
          break;
        }
      }
    }

    // Reward a timed first grip. Holding through the lip or drumming the
    // button on the approach is still allowed, but earns no timing bonus.
    if (!s.oldAir && s.launchFrom === 'ramp' && s.air < 0.18 && !s.signature &&
        k.grab && !s.prevGrab && s.time - s.lastGrip > (s.assist && !s.oldRails ? 1.05 : .45)) s.lipGrab = true;
    if (s.swapFrom) {
      s.swapAge += t;
      // Extend the second grip while held. Only a completed extension
      // counts, once per flight, and a bail still loses the whole line.
      if (s.sky && !s.oldAir) {
        const extend = k.grab && s.swapAge >= 0.1 && !s.cork && left > 0.22;
        s.tweak = clamp(s.tweak + t * (extend ? 4 / reachTime : -8), 0, 1);
        if (s.tweak >= 1 && !s.tweaked) {
          s.tweaked = true;
          sound(s, 'ready');
        }
      }
      if (k.grab && !s.prevGrab && corkOpen(s)) {
        s.cork = 0.001;
        s.corkDir = s.spinDir || s.lane || 1;
        sound(s, 'orbit');
      }
    } else {
      // Sample the direction on the tap, even if it is released before the
      // hands can let go. Buffered input never authorizes a late landing.
      if (!s.practice && !s.legacy && k.grab && !s.prevGrab && (s.autoGrab || s.held > 0.12) &&
          !s.switchBuffer && !switchOpen(s, 0.1)) s.gripMiss = true;
      if (k.grab && !s.prevGrab && switchOpen(s, 0.1)) {
        s.switchBuffer = 0.11;
        s.switchX = k.x;
        s.switchY = k.y;
      }
      if (s.switchBuffer > 0 && switchOpen(s)) switchGrab(s, { x: s.switchX, y: s.switchY });
    }
    // A held approach becomes an aerial command on the first airborne
    // tick. A released snow tap never survives to the lip.
    if (!s.oldRails && s.assist && s.air<=t+.00011 && k.grab && !s.chord && !s.signatureQueue)
      s.queueTrick=.12;
    const trickTap = s.assist && !s.swapFrom && !s.autoGrab && s.queueTrick > 0;
    if (trickTap) {
      s.queueTrick = 0;
      s.autoGrab = true;
    }
    const arch = k.arch && !s.stunt && !k.grab && !s.signature && !s.swapFrom && left > .225;
    const grab = k.grab || (!arch && !s.arch && s.assist && s.autoGrab && left > 0.1);
    // A direction used to choose the second grip needn't also commit an
    // accidental rotation. Continuing to hold it still works.
    const selecting = (s.cork && s.cork < 1) || s.switchBuffer > 0 || (s.swapFrom && s.swapAge < 0.16);
    // A fresh edge command after a completed trick is a landing setup.
    // Keeping the stick held from a spin never arms an accidental carve.
    if (!selecting && canCarve(s) && axis && axis !== s.lastAxis) s.edgeIntent = axis;
    if (laneOpen(s) && axis && axis !== s.lastAxis && !(k.grab && !s.prevGrab) && !s.switchBuffer) {
      s.lane = axis;
      sound(s, 'ready');
    }
    // A pre-wound jump keeps the last deliberate direction through a
    // brief neutral interval at the lip. Live stick input takes priority.
    const wound = !s.oldControls && s.windTime > 0 && !k.x && !k.y && !selecting && !s.signature;
    // A direction tap in the last few frames of a rotation
    // survives the seam. A held direction still uses ordinary repeat
    // timing. A grip choice or landing command never queues a spin.
    const queue = s.oldFlow ? .09 : .135;
    if (!s.oldControls && !selecting && !s.signature && !s.edgeIntent && !s.lane) {
      if (s.roll && axis && axis !== s.lastAxis && (1 - s.roll) * spinTime <= queue) {
        s.spinBuffer = s.oldFlow ? .11 : queue + .02;
        s.nextSpin = axis;
      }
      if (s.pitch && k.y && k.y !== s.previousY && (1 - s.pitch) * flipTime <= queue) {
        s.flipBuffer = s.oldFlow ? .11 : queue + .02;
        s.nextFlip = k.y;
      }
    } else s.spinBuffer = s.flipBuffer = 0;
    const aimX = k.x || (wound ? s.windX : s.spinBuffer ? s.nextSpin : 0);
    const aimY = k.y || (wound ? s.windY : s.flipBuffer ? s.nextFlip : 0);
    s.windTime = 0;
    const spin = s.edgeIntent || s.lane
      ? 0
      : aimX || (trickTap && !aimY && s.landed % 2 === 0 ? (s.landed % 4 === 0 ? 1 : -1) : 0);
    const flip = aimY || (trickTap && !aimX && s.landed % 2 === 1 ? (s.landed % 4 === 1 ? -1 : 1) : 0);

    // Replay v1 used a fresh grab and a shared boost meter.
    const requested = s.legacy
      ? s.charge >= 100 && ((k.grab && !s.prevGrab) || trickTap)
      : s.stylePower === 100 && s.signatureQueue > 0;
    if (!s.stale && !s.swapFrom && !s.signature && requested && ((!s.oldLayout && s.superPower === 100) || left > 1.04)) {
      const superMove = !s.legacy && s.superPower === 100;
      if (superMove && (s.launchFrom !== 'ramp' || (s.oldLayout && left < 1.78))) {
        s.signatureQueue = 0;
        styleTip(s, 'Super saved · need more air');
      } else activateSignature(s, left, superMove);
    }
    if (s.signature) {
      s.special = Math.min(1, s.special + t / s.moveDuration);
      // A lane pick or a grab has priority over the spin-out. Do not
      // turn a held takeoff direction into a second, unasked-for trick.
      if (!spinOutOpen(s,spinTime)) s.followAxis = 0;
      else if (axis && axis !== s.lastAxis && !selecting && !k.grab)
        s.followAxis = axis;
      if (s.followAxis && s.special === 1 && !shortSuper(s)) {
        s.spinDir = s.followSpin = s.followAxis;
        s.followAxis = 0;
        s.directed = true;
        s.roll = .0001;
        sound(s,'spinOut');
      }
    }

    // Each input commits a single rotation. Holding repeats, with a late auto-repeat guard.
    if (
      !selecting &&
      !s.signature &&
      !s.roll &&
      spin &&
      (s.assist ? left >= spinTime : !s.spins || left > spinTime * 0.87)
    ) {
      if (aimX) s.directed = true;
      s.spinBuffer = 0;
      s.spinDir = Math.sign(spin);
      s.roll = 0.0001;
    }
    if (
      !selecting &&
      !s.signature &&
      !s.pitch &&
      flip &&
      (s.assist ? left >= flipTime : !s.flips || left > flipTime * 0.9)
    ) {
      if (aimY) s.directed = true;
      s.flipBuffer = 0;
      s.flipDir = Math.sign(flip);
      s.pitch = 0.0001;
    }
    if (s.roll) {
      s.roll += t / spinTime;
      if (s.roll >= 1) {
        s.roll = 0;
        s.spins++;
      }
    }
    if (s.pitch) {
      s.pitch += t / flipTime;
      if (s.pitch >= 1) {
        s.pitch = 0;
        s.flips++;
      }
    }
    const roll = s.oldControls ? s.roll : rotation(s.roll, spinTime, spinCatch, left);
    const pitch = s.oldControls ? s.pitch : rotation(s.pitch, flipTime, flipCatch, left);
    s.spin = (s.oldFlow ? roll : angularPose(roll,s.spins)) * Math.PI * 2 * s.spinDir;
    s.flip = (s.oldFlow ? pitch : angularPose(pitch,s.flips)) * Math.PI * 2 * s.flipDir;
    if (s.cork && s.cork < 1) {
      s.cork = Math.min(1, s.cork + t / corkTime);
      const turn = s.cork * s.cork * (3 - 2 * s.cork);
      s.spin = s.corkDir * Math.PI * 2 * turn;
      s.flip = -0.83 * Math.sin(2 * Math.PI * turn);
    }
    // One deliberate extension per jump. Keep both bindings on the
    // deck and reserve the last 225 ms for a smooth landing recovery.
    s.arch = s.signature ? 0 : clamp(s.arch + t * (arch ? 3.1 : -5.8), 0, 1);
    if (s.arch >= 1 && !s.arched) {
      s.arched = true;
      styleTip(s, 'Arch +360');
    }
    if (grab && !s.signature) {
      if (!s.held && !s.swapFrom) s.grabType = flip ? 'NOSE' : spin < 0 ? 'TAIL' : 'INDY';
      s.held += t;
    }
    // Hand position is recorded in challenge ghosts. Legacy challenges
    // must retain their exact grip timing through to the last frame.
    const reach = s.chord ? 0 : s.swapFrom
      ? s.oldAir
        ? clamp((s.swapAge - 0.06) * 10, 0, 1) * clamp(left * 9, 0, 1)
        : clamp((s.swapAge - 0.08) * 9, 0, 1) * clamp((left - 0.06) * 7, 0, 1)
      : grab && !s.signature
        ? s.oldAir ? 1 : clamp((left - 0.04) * 9, 0, 1)
        : 0;
    s.hand += (reach - s.hand) * Math.min(1, 24 * t / reachTime);
    // Cross an unused rail from above. Skyline is entered only through
    // its speed gate. Touching a rail never cancels an unfinished rotation.
    if (s.vy < 0 && !(s.cork && s.cork < 1) && !shortSuper(s) && !(s.assist && wouldBail(s)) && (s.legacy || !s.signature || s.special >= 1)) {
      const rail = nearby(s.z).rails.find(
        (f) =>
          !s.onShelf &&
          f !== skyline && !(s.oldSummit && f.airOnly) &&
          !(f.alternate && s.classicRoute) &&
          !s.used.has(f.id) &&
          s.z >= f.z &&
          s.z <= f.end - 8 &&
          Math.abs(s.x - railX(f, s.z, s.oldPark)) <= (f.airOnly ? f.w : s.assist ? 1.22 : 0.86) &&
          lastHeight >= railHeight(f, s.z - s.v * t, s.oldPark) &&
          s.h <= railHeight(f, s.z, s.oldPark)
      );
      if (rail) {
        const precision = rail.receiver && rail.id === s.transferTarget;
        const switched = precision && s.switchedPop;
        land(s, true);
        if (!s.down) {
          catchRail(s, rail, true);
          s.transfers++;
          if (precision) {
            s.precisionTransfers++;
            if (switched) s.switchTransfers++;
            bank(s,switched ? 'SWITCH TRANSFER' : 'RAIL TRANSFER',switched ? 2000 : 1250,'rail-transfer');
            drive(s,switched ? 46 : 42,switched ? 1.84 : 1.32,'Rail transfer');
            sound(s,'precision');
          }
          s.charge = clamp(s.charge + 10, 0, 100);
        }
        return;
      }
    }
    // A landing can meet a rising ramp well before the flight timer ends.
    // Do not recapture the same takeoff on the way up.
    if (!oldPiste && s.h <= 6.1) {
      const f=deckAt(s,previousX,previousZ);
      if (f && !s.used.has(f.id)) {
        const floor=rampHeight(f,s.z,s.x,s.oldAir,s.oldPark);
        if (left<=0 || (s.vy<=0 && s.h<=floor)) {
          land(s);
          s.deck=f;
          s.h=floor;
          return;
        }
        s.h=Math.max(s.h,floor);
      }
    }
    if (left <= 0) land(s);
  }

  function catchRail(s, f, transfer = false) {
    s.used.add(f.id);
    s.deck = null;
    s.rail = f;
    s.grindMode=s.grindHold=s.grindBonus=s.popWait=0;
    if (!s.oldRails) s.queueTrick=0;
    s.railIntent = s.oldLine || s.aimTime > 0 || (transfer && s.airIntent) ||
      (f === skyline && !!s.boost);
    s.earlySwitch = false;
    s.press = s.pressHeld = s.railSwitch = s.railBonus = 0;
    if (s.oldFlow) s.balance = 0;
    s.transfer = transfer;
    if (f.airOnly) {
      s.airRails++;
      s.charge = Math.min(100, s.charge + 8);
      announce(s, 'AIR TRANSFER', '+18 boost', .95);
    }
    s.railTime = 0;
    s.entryX = s.x - railX(f, s.z, s.oldPark);
    s.entryHeight = s.h;
    if (transfer) s.h = railHeight(f, s.z, s.oldPark);
    s.vx = 0;
    sound(s, 'rail');
    s.flash = 0;
  }

  // No contact impulses. A tow changes only the pursuing rider's speed.
  function slipstream(s, a, t, gap, sameLine) {
    if (
      sameLine &&
      !!a.onShelf === !!s.onShelf &&
      !a.air &&
      gap < 0 &&
      gap > -8 &&
      Math.abs(a.x - s.x) < 1.8 &&
      !s.air &&
      !s.down &&
      !s.rail
    ) {
      if (!a.drafted) s.inWake = true;
      if (!a.drafted && s.time > 1) {
        a.wake = (a.wake || 0) + t;
        if (a.wake > 0.43) {
          a.drafted = true;
          a.draftUntil = s.time + 2.2;
          s.draft = 2.2;
          s.burst = Math.max(s.burst, 1.65);
          s.charge = Math.min(100, s.charge + 12);
          s.talk = 1.6;
          s.taunt = s.online ? 'Draft boost  /  Pass ' + a.name :
            a.name +
            '  /  ' +
            {
              AZUL: 'Hey, get your own line!',
              KAI: 'Think you can pass me?',
              BEA: 'I see you back there!',
              SOL: 'Hands off my boost!',
              REX: 'Get ready for the turn!'
            }[a.name];
          sound(s, 'pad');
        }
      }
    } else a.wake = 0;
    if (a.drafted && s.time < a.draftUntil && sameLine && gap > 0 && !a.passed) {
      a.passed = true;
      s.passes++;
      a.challenge = 3;
      s.talk = 1.6;
      s.cooldown = 5;
      s.taunt = s.online ? 'Draft pass  /  ' + a.name :
        a.name +
        '  /  ' +
        {
          AZUL: 'Alright. Rematch at the next turn.',
          KAI: 'Clean pass. Respect.',
          BEA: 'You took my wind!',
          SOL: 'That was close!',
          REX: 'I’m coming back!'
        }[a.name];
    }
  }

  function landingPulse(s) {
    const age = s.time - s.landingTime;
    return s.landingTime >= 0 && age >= 0 ? Math.max(0, 1 - age / .38) * s.powder : 0;
  }
  // Soften the light and filter changes at each portal using the same envelope.
  function cavernLight(z,x=0) {
    return mountains.shelter(course,x,z,!!overpass);
  }
  // A high lip must not occupy the space between the tracking lens and boots.
  function chaseHeight(s) {
    if (s.reduced) return s.h;
    const floor = s.air || s.rail ? s.h - .67 : s.h - .16;
    return Math.max(floor,s.cameraH);
  }
  function shade(z,x=0) {
    const [start, end] = courses[course].shadow;
    const [enter, exit] = courses[course].bowl.shade;
    const [a, b] = courses[course].valley;
    const [p, q] = courses[course].park.shade;
    const depth = Math.max(Math.min(z - 3720,3960 - z)/45, Math.min(z - 4910,5180 - z)/55,
      Math.min(z - p, q - z) / 30, Math.min(z - start, end - z) / 26, cavernLight(z,x),
      Math.min(z - enter, exit - z) / 34, Math.min(z - a, b - z) / 29);
    const u = clamp(depth, 0, 1);
    return u * u * (3 - 2 * u);
  }

  // Each pair of floodlights throws two soft elliptical pools. The
  // radius is bounded by half the spacing, so there is one lookup per point.
  function flood(x, z) {
    const at = Math.floor(z / 40) * 40 + 20;
    if (!courses[course].lamps.has(at)) return 0;
    const a = (Math.abs(x) - 5.3) / 13, b = (z - at) / 20;
    return Math.max(0, 1 - a * a - b * b) ** 2;
  }
  // Sweep through the trunk plane once, even at rush speed. Height is
  // measured from the same surface that supports the tree and the board.
  function treeContact(s, lastX, lastZ, player) {
    for (const tree of nearby(s.z).trees) {
      if (lastZ >= tree.z || s.z < tree.z || s.h >= tree.h || s.rail || s.onShelf || s.down) continue;
      const offset = lastX + (s.x - lastX) * (tree.z - lastZ) / (s.z - lastZ) - tree.x;
      if (Math.abs(offset) < tree.radius) {
        s.v = Math.max(9, s.v * 0.72);
        if (!player) {
          s.surge = s.challenge = 0;
          continue;
        }
        if(!s.reduced) s.branchSnow={x:tree.x,z:tree.z,time:s.time,side:Math.sign(offset)||1,power:1};
        s.treeHits++;
        loseDrive(s);
        s.burst = s.surge = 0;
        s.vx += (Math.sign(offset) || Math.sign(s.vx) || 1) * 6;
        if (!s.air) s.squat = 0.8;
        sound(s, 'tree');
        announce(s, 'Pine clip', 'Speed lost', 0.7);
      } else if (player && !s.air && Math.abs(offset) < tree.radius + 0.92) {
        if(!s.reduced) s.branchSnow={x:tree.x,z:tree.z,time:s.time,side:Math.sign(offset),power:.53};
        s.skims++;
        lowerHit(s, 'weave');
        s.charge = Math.min(100, s.charge + 8);
        sound(s, 'passGate');
        announce(s, 'Close cut', '+8 boost', 0.72);
      }
    }
  }

  // Sweep the whole board step, including side entries into a roof.
  // Keep breakage per run. Rivals can open a route for the player.
  function parkContact(s, a, lastX, lastZ) {
    if (s.oldSummit || a.onShelf || a.rail || a.z <= lastZ) return;
    const player = a === s;
    for (const o of nearby(a.z).objects) {
      if (a.z < o.z || lastZ > o.end || s.broken.has(o.id)) continue;
      const dx = a.x - lastX, dz = a.z - lastZ;
      const enter = lastX + dx * Math.max(0, (o.z - lastZ) / dz) - o.x;
      const exit = lastX + dx * Math.min(1, (o.end - lastZ) / dz) - o.x;
      const radius = o.w + .24;
      if (Math.min(enter, exit) > radius || Math.max(enter, exit) < -radius) continue;
      const top = o.kind === 'roof' ? o.h + level(o.x, o.z) - level(a.x, a.z) : o.h;
      if (a.h >= top) {
        if (player && o.kind === 'roof' && lastZ < o.end && a.z >= o.end &&
            !s.impacts.has(o.id) && Math.abs(exit) <= o.w) {
          s.rooftops++;
          s.charge = Math.min(100, s.charge + 6);
          sound(s, 'passGate');
          announce(s, 'Roof clear', '+6 boost', .78);
        }
        continue;
      }
      const side = Math.sign(enter) || Math.sign(dx) || 1;
      const breaks = o.kind === 'crate' || (o.kind === 'sapling' && (a.v >= 32 || a.boost));
      if (breaks) {
        s.broken.add(o.id);
        if (!s.reduced) s.wreckage.push({ object:o, time:s.time, side });
        a.v *= o.kind === 'crate' ? .94 : .88;
      } else {
        // Push the board around solid pads without a second penalty on exit.
        a.x = o.x + side * (radius + .03);
        if (player) a.vx = side * 6;
        if (a.impacts.has(o.id)) continue;
        a.impacts.add(o.id);
        a.v = Math.max(10, a.v * .64);
        a.challenge = a.surge = 0;
        if (player) { s.burst = 0; loseDrive(s); }
      }
      if (!player) continue;
      if (o.kind==='sapling' && !s.reduced) s.branchSnow={x:o.x,z:o.z,time:s.time,side,power:breaks?1:.7};
      if (!s.air) s.squat = .85;
      sound(s, 'tree');
      if (breaks) {
        s.charge = Math.min(100, s.charge + 5);
        announce(s, o.kind === 'crate' ? 'Crate smash' : 'Timber!', '+5 boost', .72);
      } else announce(s, o.kind === 'sapling' ? 'Boost to break' : 'Clipped!', 'Speed lost', .7);
    }
  }

  // Use the swept segment for both riders. Never rank a whole tick of
  // finishers by update order. At equal times the local rider keeps the place.
  function crossingTime(from, to, end, t) {
    if (to <= from) return end;
    return end - t * clamp((to-length) / (to-from), 0, 1);
  }
  function aheadOfPlayer(s, rival) {
    if (s.finishAt) return rival.done && rival.done < s.finishAt;
    return rival.done || rival.z > s.z;
  }
  function runAI(s, t) {
    for (const a of s.rivals) {
      if (a.done) continue;
      const phase = a.seed + s.time * 0.47;
      const gap = s.z - a.z;
      const sameLine = !forkAt(s.z) || !forkAt(a.z) || sideOf(s.x) === sideOf(a.x);
      slipstream(s, a, t, gap, sameLine);
      if (sameLine && s.time > 2 && Math.abs(gap) < 0.48 && Math.abs(a.x - s.x) < 3 && !s.cooldown) {
        s.talk = 1.7;
        s.cooldown = 8;
        const passing = s.v > a.v;
        const banter = {
          AZUL: ['Catch my line!', 'Nice pass. My turn.'],
          BEA: ['Mind the spray!', 'Wait for the next jump!'],
          KAI: ['Still warming up?', 'I saw that!'],
          SOL: ['Room for one more?', 'Right down the middle!'],
          REX: ['Watch the inside!', 'Better save some boost.']
        };
        s.taunt = a.name + '  /  ' + banter[a.name][passing ? 1 : 0];
        if (passing) a.challenge = 2.6;
      }
      // SOL chases blue pads. REX tucks into your wake before swinging
      // out to pass. Every counterattack has a cooldown and a fixed cost in time.
      a.recover = Math.max(0, (a.recover || 0) - t);
      if (!a.recover && gap > 0 && gap < 10 && s.time > 2 && !a.challenge) {
        a.challenge = a.name === 'REX' ? 2.65 : 1.65;
        a.recover = 9 + a.seed;
        a.side = s.x > 0 ? -1 : 1;
      }
      a.challenge = Math.max(0, a.challenge - t);
      let target = clamp(a.lane * 0.65 + 4.25 * Math.sin(phase * 1.8) + 1.4 * Math.cos(phase * 2.9), -8, 8);
      const cup = s.round != null;
      if (a.name === 'SOL' || (a.name === 'KAI' && (course >= 1 || cup || s.chapter?.index === 2)) ||
          (a.name === 'AZUL' && (cup || a.z >= courses[course].park.start))) {
        const pad = nearby(a.z).pads.find((f) => f.end > a.z && f.z < a.z + 44);
        if (pad) {
          target = pad.x;
          if (a.z >= pad.z && Math.abs(a.x - pad.x) < pad.w && a.lastPad !== pad.id) {
            a.lastPad = pad.id;
            a.surge = 1.48;
          }
        }
      }
      a.surge = Math.max(0, (a.surge || 0) - t);
      if (a.challenge && Math.abs(gap) < 11) target = clamp(s.x + (a.side || 1) * 2.4, -9, 9);
      else if (a.name === 'REX' && gap > 10 && gap < 22) target = s.x;
      const fork = forkAt(a.z),
        approach = forkAt(a.z + 29);
      if (fork || approach) {
        const split = fork || approach;
        const side = fork
          ? sideOf(a.x)
          : (a.name === 'SOL' || a.name === 'AZUL' ? -1 : a.name === 'REX' ? sideOf(s.x) : (a.cover || 1)) *
            highSide(split);
        target = side === highSide(split) ? side * 5.4 : split.gates[a.z > split.gates[0].z ? 1 : 0].x;
      }
      if (!s.oldPark) for (const tree of nearby(a.z).trees) {
        if (tree.z <= a.z || tree.z - a.z > 32) continue;
        if (Math.abs(target - tree.x) < 1.6 || (target - tree.x) * (a.x - tree.x) <= 0)
          target = tree.x + (a.x < tree.x ? -2.2 : 2.2);
        break;
      }
      if (!a.takeoff) {
        for (const o of nearby(a.z).objects) {
          if (o.end <= a.z || o.z > a.z + 35 || s.broken.has(o.id)) continue;
          if (o.kind === 'roof') {
            // After taking the blue pad, don't cut across the building
            // before clearing its back wall. Hold the chosen shoulder.
            if (a.z > o.z - 18) target = sideOf(a.x - o.x) * (o.w + 2.6) + o.x;
            continue;
          }
          if (o.z <= a.z) continue;
          if (o.kind === 'bumper' || (o.kind === 'sapling' && a.v < 32)) {
            if (Math.abs(target - o.x) < 2 || (a.x - o.x) * (target - o.x) < 0)
              target = o.x + sideOf(a.x - o.x) * 2.4;
          }
        }
        for (const d of courses[course].park.drops)
          if (a.z >= d.start - 54 && a.z < d.start)
            target = a.name === 'SOL' || a.name === 'KAI' ? -Math.sign(d.x) * 7 : d.x;
      } else if (a.takeoff.drop) target = a.takeoff.x;
      const lastX = a.x;
      a.boost = !!(a.surge || a.challenge);
      a.lean = clamp((target - a.x) / 3, -1, 1);
      const ice = a.air ? 0 : iceAt(a.x,a.z);
      a.x += clamp(target - a.x, -4, 4) * (2.6 - ice * 1.35) * t;
      // Past the last crest the field has to earn the pass. Fade out
      // catch-up, then charge the same speed cost for leaning into turns.
      const final = clamp((a.z - courses[course].finale.start) / 240, 0, 1);
      const drag = s.oldGlide || a.air || a.down ? 0 :
        resistance(a.x,a.z,ice,grade(a.x,a.z),driftAt(a.x,a.z,ice),0);
      a.v +=
        (a.pace - drag + .12 + .18 * course + ice * 2.7 + (cup ? .42 : 0) +
          (s.time < 3 ? 12 : 0) +
          (a.takeoff?.drop ? 4 : 0) + (a.z > length - 260 ? 1.8 : 0) +
          (a.surge ? 6 : a.challenge ? 4.1 : 0) +
          clamp(gap * 0.046, -2 + final * .8, 3 * (1 - final)) - 1.4 * Math.abs(a.lean) * final +
          Math.sin(phase) * 2.5 +
          Math.sin(phase * 2.6) * 1.8 -
          a.v) *
        1.15 *
        t;
      const lastZ = a.z;
      if (s.chapter) a.stepFrom = lastZ;
      a.z += a.v * t;
      shelfTick(a, lastZ, false);
      const active = forkAt(a.z);
      if (active) constrain(a, active, sideOf(a.x));
      // Give each rival a recognizable airborne style. Commit once
      // through the lip so a later steering correction can't snap them down.
      a.h = a.air = a.hand = a.flip = a.spin = a.special = 0;
      a.bigAir = false;
      a.reduced = s.reduced;
      a.salute = Math.max(0, a.salute - t);
      if (a.takeoff && a.z >= a.takeoff.end + a.flightSpan) {
        a.salute = s.reduced ? 0 : .74;
        a.expression = a.takeoff.sky ? .94 : .48;
        a.takeoff = null;
        a.squat = 1;
      }
      a.squat = Math.max(0, (a.squat || 0) - 3.8 * t);
      if (!a.takeoff)
        for (const f of nearby(a.z).jumps)
          if (!!a.onShelf === !!f.secret && a.z >= f.z && a.z < f.end && Math.abs(a.x - f.x) < f.w + 0.25) {
            a.takeoff = f;
            a.flightSpan = f.drop ? 116 + .65 * dropHeight(f.drop) : f.sky ? (f.gap ? 91 : 68) : f.gap ? f.gap.span + 12 : 42;
            break;
          }
      const ditch = gapAt(a.z);
      if (ditch && !a.takeoff && insideGap(ditch, a.x))
        a.x = ditch.x + sideOf(a.x - ditch.x) * (ditch.w + 0.05);
      if (a.takeoff) {
        const f = a.takeoff;
        const p = clamp((a.z - f.end) / a.flightSpan, 0, 1);
        if (p < .15) {
          a.takeoffPitch = lipPitch(a, f);
          a.takeoffBank = lipBank(a, f);
        }
        const arc = f.sky ? (f.gap ? 82 : 52) : f.gap ? 38 : f.shape === 'intro' ? 22 : 14;
        a.h = rampHeight(f, a.z, a.x) * (1 - p) + arc * p * (1 - p);
        if (f.drop) {
          const fall = descent(f.drop, a.z);
          a.h = rampHeight(f, a.z, a.x) * (1 - p) + (106 + dropHeight(f.drop)) * p * (1 - p) + fall - p * dropHeight(f.drop);
        }
        a.airLength = a.flightSpan / Math.max(18, a.v);
        a.air = p * a.airLength;
        a.grabType = a.name === 'KAI' ? 'TAIL' : a.name === 'BEA' ? 'MELON' : 'NOSE';
        if (a.name === 'REX' || a.name === 'BEA') a.flip = (a.name === 'REX' ? -1 : 1) * Math.PI * 2 * p;
        else a.spin = (a.name === 'AZUL' ? -1 : 1) * Math.PI * 2 * p;
        if (f.sky) {
          a.bigAir = true;
          a.special = clamp((p - 0.09) / 0.64, 0, 1);
          a.flip = 0;
          a.spin = (a.name === 'AZUL' || a.name === 'KAI' ? -1 : 1) * Math.PI * 2 * p * p * (3 - 2 * p);
          a.hand = p > 0.73 ? Math.sin((p - 0.73) * Math.PI / 0.27) ** 2 : 0;
        } else a.hand = Math.sin(Math.PI * p) ** 2;
      }
      if (!s.oldPark) treeContact(a, lastX, lastZ, false);
      parkContact(s, a, lastX, lastZ);
      if (a.z >= length) a.done = crossingTime(lastZ, a.z, s.time, t);
    }
    s.place = 1;
    for (const r of s.rivals) {
      if (aheadOfPlayer(s,r)) s.place++;
    }
  }

  function tick(s, k, t = dt) {
    if (s.finish) return;
    s.time += t;
    // Hold a tail press to bridge a stretch of snow. It spends speed and
    // freezes only the combo clock. No points, style power or Rush for holding.
    const pressable = k.butter && s.link && s.butterLeft && !s.air && !s.down && !s.rail &&
      !k.jump && !k.grab && !k.boost && !k.special && !k.y && !s.load && !s.windup &&
      !s.rush && !s.surge && !s.boostLatch && !s.h && s.v >= 16;
    s.butter = !!(pressable && (s.butter || !s.prevButter));
    s.prevButter = !!k.butter;
    const held = s.butter ? Math.min(t, s.butterLeft) : 0;
    s.butterLeft -= held;
    // Catch the next lip before the link expires. A longer flight
    // should never break a live chain purely because the drop is deep.
    if (s.oldLayout || !s.air || s.launchFrom === 'flat') s.link = Math.max(0, s.link - (t - held));
    for (const key of [
      'iceTime',
      'aimTime',
      'lineCarry',
      'wallDelay',
      'rebound',
      'edgeWindow',
      'driveTime',
      'windTime',
      'spinBuffer',
      'flipBuffer',
      'carry',
      'lineFlash',
      'surge',
      'styleFlash',
      'styleTipTime',
      'signatureQueue',
      'celebration',
      'switchBuffer',
      'flatCooldown',
      'draft',
      'rush',
      'queueTrick',
      'salute',
      'applause',
      'talk',
      'cooldown',
      'down',
      'flash',
      'burst',
      'squat',
      'buffer',
      'reload'
    ])
      s[key] = Math.max(0, s[key] - t * (key === 'squat' ? 3.8 : key === 'salute' && s.applause > 0 && s.expression === 1 ? .58 : 1));
    if (!s.link) {
      s.iceRank = s.iceSkill = 0;
      s.chain = 0;
      s.sequence.length = s.linePoints = 0;
      s.trickSet.clear();
    }
    // Forward belongs to the snow until released, even if a ramp takes
    // the board airborne. Loading a manual jump explicitly re-arms prewind.
    // Keep the raw pad sample intact for the recorder and for the next tick.
    if (!s.oldTuck) {
      if (!(k.y > 0) || (!s.air && !s.assist && k.jump)) s.tuckHeld = false;
      else if (!s.air && !s.rail && !s.down && !k.jump && !s.prevJump && !s.windTime && !s.buffer)
        s.tuckHeld = true;
      if (s.tuckHeld) {
        const b = s.tuckInput;
        b.x = k.x; b.jump = k.jump; b.boost = k.boost;
        b.grab = k.grab; b.arch = k.arch; b.special = k.special; b.butter = k.butter;
        k = b;
      }
    }
    // Chords own their buttons in the air. Leave the recorded and physical
    // input untouched so release, rebind, playback and boost latch agree.
    const raw = k;
    if (!raw.boost) s.gripBoost = false;
    if (s.air && !s.oldGrips) {
      // A held boost through takeoff is still boost until a new button edge.
      const fresh = s.chord || !s.prevJump || (k.grab && !s.prevGrab) || (k.boost && !s.prevBoost);
      const next = fresh && k.jump && !k.special && !s.signature && !s.signatureQueue && !s.cork
        ? k.grab ? 1 : k.boost ? -1 : 0 : 0;
      if (s.chord !== next) s.chordTime = 0;
      s.chord = next;
      if (next) {
        if (raw.boost) s.gripBoost = true;
        s.lockJump = true;
        s.queueTrick = s.switchBuffer = s.buffer = s.load = 0;
        s.autoGrab = false;
        const filtered = s.stuntInput;
        filtered.x=k.x; filtered.y=k.y; filtered.jump=true;
        filtered.grab=filtered.boost=filtered.butter=filtered.special=filtered.arch=false;
        k=filtered;
      }
    }
    const direction = commandAxis(s,k.x);
    if (
      (k.grab && !s.prevGrab) ||
      (k.jump && !s.prevJump) ||
      (direction && direction !== s.lastAxis) ||
      (k.y && k.y !== s.previousY)
    ) {
      s.lastChoice = s.time;
      if (s.air) s.committed = true;
    }
    const specialTap = k.special && !s.prevSpecial;
    s.prevSpecial = !!k.special;
    const boost = k.boost && !k.special && !s.gripBoost;
    // With Pro, commit to the line before loading a jump. The same input
    // can now wind either flip without braking or sliding off a narrow lip.
    const winding = s.pro && !s.assist && !s.air && !s.rail && !s.down &&
      !s.lockJump && (k.jump || s.prevJump || (s.buffer && s.load));
    const brake = k.y < 0 && !winding;
    if (!s.oldControls && !s.assist && !s.air && !s.rail && !s.down && !s.lockJump &&
        (k.jump || s.prevJump) && (direction || k.y > 0 || (winding && k.y < 0))) {
      s.windX = direction;
      s.windY = winding ? Math.sign(k.y) : Math.max(0, k.y);
      s.windTime = 0.12;
    }
    const grinding = s.rail && !s.oldRails;
    if (grinding) grindInput(s,k,t);
    if (s.assist) {
      if (boost && !s.prevBoost) s.boostLatch = !s.boostLatch && s.charge > 0;
      const trick = k.grab && !s.prevGrab;
      if (trick && (s.oldRails || s.air) && !s.down && !(s.air && (s.autoGrab || s.swapFrom))) s.queueTrick = .65;
      if (!grinding && !s.chord && (!s.air || s.airLength - s.air < .14) && ((k.jump && !s.prevJump) || (s.oldRails && trick && !s.air))) {
        s.buffer = 0.42;
        s.load = 1;
      }
    } else if (!k.jump) {
      if (s.prevJump && !s.lockJump) {
        // Allow a deliberate release during the last 140 ms to survive
        // the 160 ms touchdown recovery. Air chords still own their release.
        const late = s.air && s.airLength-s.air < (s.oldResponse ? .105 : .14);
        s.buffer = !s.oldControls && late ? (s.oldResponse ? .29 : .32) : .17;
        s.load = s.windup;
        s.releaseZ = s.z;
        // Latch the chosen rotation to this charge when a nearby ramp
        // defers the pop. Turning the other way in flight overrides it.
        if (s.windTime && s.load && !s.air) s.windTime = 0.52;
      }
      s.lockJump = false;
      s.windup = 0;
    } else if (!s.lockJump && !s.air && !s.down) {
      s.windup = Math.min(1, s.windup + t * 1.75);
    }
    if (specialTap && !s.legacy) queueSignature(s);
    if (!s.buffer) {
      if (!s.air && !k.jump) s.windTime = 0;
      s.load = 0;
    }
    s.prevBoost = raw.boost;
    s.prevJump = k.jump;
    const preload = !s.air && !s.rail && !s.down && s.windTime ? Math.max(s.load, s.windup) : 0;
    const spring = Math.min(1, t * (s.air ? 20 : 13));
    s.coilX += (preload * s.windX - s.coilX) * spring;
    s.coilY += (preload * s.windY - s.coilY) * spring;
    // Feather small stick movements without dulling a full cut or changing
    // the threshold for a spin, a rail press or a charged jump.
    const flow = !s.oldFlow && !s.oldControls && !s.oldPark && !s.oldEdge && !s.oldCarve;
    const carving = flow && !oldPiste;
    const edgeRide = carving && !s.oldLine && !oldDescent;
    const run = edgeRide && lineAt(s.z);
    const input = s.down || winding ? 0 : s.air || s.rail || s.oldPark ? k.x : k.x * (0.76 + 0.24 * Math.abs(k.x));
    if (s.carry && (s.down || s.rail || brake || winding || input * s.carveSide < 0)) s.carry = 0;
    // Entering a rail on a chosen line counts. Coasting into it does not.
    // Keep the approach window across takeoff. On the rail use a press or pop.
    if (!s.down && !s.rail && !winding && Math.abs(k.x) >= .23) s.aimTime = 1.2;
    if (!s.down && (Math.abs(k.x) >= .23 || k.jump || (k.grab && (s.air || s.rail || s.oldRails)) || k.special || brake || boost))
      s.activeRide = true;
    const carry = s.carry / 0.8;
    const carve = carry * carry * s.carveSide;
    const grounded = !s.air && !s.rail && !s.down;
    if (edgeRide) {
      loadApproach(s,run,t,brake);
      if (!grounded || winding) s.sidecut*=Math.exp(-18*t);
    }
    s.ice = grounded && !s.onShelf && s.h < .05 ? iceAt(s.x,s.z) : 0;
    let steer = s.air || s.rail ? 0 : clamp(input + carve * 0.55, -1, 1);
    if (!s.oldEdge && !s.oldControls && !s.oldPark) {
      // Elastic binding response for digital input. A small direct component
      // starts the turn on the first tick. Countersteering unloads faster.
      const unload = !steer || s.edgeAxis * steer < 0;
      const rate = s.oldCarve ? (unload ? 38 : 24) :
        (flow ? (unload ? 40 : 23) : (unload ? 31 : 20)) * (1 - .18 * s.ice + .08 * s.braking);
      // Smooth pressure with an exponential response. Unload faster when
      // crossing through neutral, without changing the maximum turn speed.
      const grip = carving && !s.oldLine ? 1 + (unload ? .33 : .18)*(1-s.ice) : 1;
      s.edgeAxis += (steer - s.edgeAxis) * (1 - Math.exp(-t * rate * grip));
      if (Math.abs(s.edgeAxis - steer) < .001) s.edgeAxis = steer;
      if (!grounded || winding) s.edgeAxis = 0;
      else if (!s.oldCarve) {
        // A loaded edge must first roll flat. Blend intent into edge angle
        // continuously, including for keys held at full tilt and their release.
        const opposite = Math.max(0, -steer * s.vx / 15.2);
        // Roll the board through flat, with an immediate small response
        // to taps. Unload a fully committed edge faster than a trim.
        const bias = flow ? .44 - .028*opposite - .11*s.ice : .38 + .18*opposite;
        steer += (s.edgeAxis - steer) * (1 - bias);
        if (Math.abs(s.vx) >= 15.19 && s.vx * input > 15.19) steer = input;
      }
      else if (steer && steer * s.vx < 0) steer = .8 * steer + .2 * s.edgeAxis;
      else if (steer && Math.abs(steer) < 1 && Math.abs(s.vx) < 15.19) steer = .46 * steer + .54 * s.edgeAxis;
      edgeCut(s, input, t, brake || winding, grounded);
      if (brake && grounded) s.driveTime = 0;
    }
    // A short tap sets the edge. A longer cut loads the board, letting the
    // leading knee turn before the hips. Keep the old manipulation for ghosts.
    if (carving && grounded && !winding) {
      const angle = Math.abs(input);
      const fresh = clamp(1-Math.abs(s.edgeAxis),0,1);
      const ease = s.oldLine ? .17 : .12;
      steer = clamp(steer - ease*input*fresh + .095*s.edgeAxis*(1-angle),-1,1);
      if (input*s.vx < 0) steer += (input-steer)*.16*(1-fresh);
      if (input*s.vx >= 15.19) steer=input;
    }
    s.edgeChange += (steer - s.lean - s.edgeChange) * Math.min(1, 12 * t);
    const prepare =
      s.air && s.edgeIntent ? s.edgeIntent * clamp((0.35 - s.airLength + s.air) * 0.78, 0, 0.26) : 0;
    const intent = carving && grounded ? .74*steer+.26*s.edgeAxis : steer;
    s.lean += (intent + prepare - s.lean) * Math.min(1, (carving ? 11.5 : 10) * t);
    if (s.surge && !s.air && !s.rail && brake) s.surge = s.burst = 0;
    s.boost = !s.down && (s.surge > 0 || s.rush > 0 || ((s.assist ? s.boostLatch : boost) && s.charge > 0));
    const straight = s.tuckHeld && !s.air && !s.rail && !s.down && !s.windup && !s.load
      ? (1 - Math.abs(steer)) ** 2 : 0;
    // A presentation envelope on the fixed clock. Never feeds speed, grip or scoring.
    const power = s.boost ? 1 : 0;
    s.boostFlow = s.down ? 0 : s.boostFlow + (power - s.boostFlow) * Math.min(1, (power ? 19 : 14) * t);
    const tuck = s.boost && !s.air && !s.rail ? 1 : straight;
    s.tuck += (tuck - s.tuck) * Math.min(1, 8 * t);
    if (!s.oldRails && (s.rail || s.grindEdge)) grindPose(s,t);
    s.grindPose += (Number(!!s.rail) - s.grindPose) * Math.min(1, 18 * t);
    if (!s.rail) {
      if (s.butter) s.balance += (-1 - s.balance) * Math.min(1, 12 * t);
      else s.balance *= Math.max(0, 1 - 14 * t);
    }
    if (s.boost && !s.rush && !s.surge) s.charge = Math.max(0, s.charge - 24 * t);
    if (!s.charge || s.down) s.boostLatch = false;
    let target = s.down
      ? 10
      : s.surge
        ? 46
        : s.boost
          ? tuning(s).boost
          : s.burst
            ? 37
            : 26 - 1.4 * Math.abs(steer) + 4.6 * straight * s.tuck;
    if (!s.air && !s.rail && brake && !s.down) target = 14;
    if (s.rail) target = Math.max(s.rail === skyline ? 48 : s.rail.airOnly ? 39 : 31, target);
    const previousX = s.x,
      previousZ = s.z;
    // Follow the fall line. The boots absorb a concave transition, with
    // extra drag in loose snow at the margins. Keep the first lip consistent.
    const slope = s.z < 96 ? 0 : grade(s.x, s.z, s.oldSkyline) * clamp((s.z - 96) / 40, 0, 1);
    const contact = !s.air && !s.rail && !s.down;
    if (contact && carry) target = Math.max(target, 30 + carry * 11) + 2 * carry;
    const wall = carving ? wallHeight(s.x,s.z) : 0;
    s.wallLoad += ((contact ? clamp(wall/3,0,1) : 0)-s.wallLoad)*(1-Math.exp(-13*t));
    const patch = contact && !s.oldGlide && !s.h && !s.onShelf ? driftAt(s.x,s.z,s.ice) : 0;
    const powder = clamp((Math.abs(s.x) - 8.3) / 2, 0, 1) * (1-.85*s.wallLoad);
    // Model pressure on the downhill edge independently of steering. It
    // peaks as the board cuts across its old velocity and relaxes on release.
    const slip = Math.abs(steer - s.vx / 15.2);
    const pressure = contact
      ? clamp(((Math.abs(s.lean) * 0.65 + 0.42 * slip + carry * 0.4) * s.v) / 26, 0, 1)
      : 0;
    s.edgeLoad += (pressure - s.edgeLoad) * Math.min(1, t * 14);
    s.looseSnow += ((contact ? Math.max(patch,powder) : 0) - s.looseSnow) * Math.min(1, t * 11);
    s.braking += (Number(contact && brake) - s.braking) * Math.min(1, t * 10);
    if (contact && !brake) {
      // Convert speed into height up the transition and return it on exit.
      if (wall) target -= 4.8*s.wallLoad*clamp(Math.sign(s.x)*s.vx/13,-1,1);
      target += clamp(-slope * 14, -2.4, 3.2) - powder * powder * (course === 2 ? 1.35 : 3.6);
    }
    if (contact && !brake && edgeRide && !s.oldGlide && !s.onShelf && !s.h) {
      const scrub = Math.abs(s.noseAngle - Math.atan2(s.vx,Math.max(16,s.v)));
      const climbing = wall ? clamp(Math.sign(s.x)*s.vx/13,0,1)*s.wallLoad : 0;
      const cost = resistance(s.x,s.z,s.ice,slope,patch,scrub) + 1.35*climbing;
      // Save the run-in energy for a charged lip and keep boost worth using.
      target -= cost * (run ? .25 : s.boost || s.burst || carry ? .66 : 1);
    }
    // Reward chaining a paid boost into a pad or a clean trick landing.
    if (s.boost && s.burst && !s.surge && !s.oldSummit && !s.practice)
      target = Math.min(46, target + 4.2);
    if (s.cliff) target = Math.max(target, 27 + 16 * (s.air / s.airLength) ** 2);
    if (contact && !brake && s.z > courses[course].park.start)
      target += clamp(-slope - .24, 0, .8) * 11;
    if (run && contact && !brake) {
      // Carry the descent through the compression at the foot of the ramp.
      target += 4.1*glaze(s.x,s.z)*smooth((run.foot+13-s.z)/14)*
        (1-.75*Math.abs(steer)) + 2.2*s.approach;
    }
    if (s.ice && !brake) target += s.ice * (2.8 - 1.5 * Math.abs(steer));
    if (s.driveTime && !brake && !s.down) {
      const mix = Math.min(1, s.driveTime / .18);
      target += Math.max(0, s.drivePeak + (s.boost ? 2.4 : 0) - target) * mix;
    }
    if (brake || s.down || s.butter) s.lineCarry = 0;
    if (s.lineCarry) {
      const floor = 46.5 + (s.boost ? 1.5 : 0);
      target += Math.max(0, floor-target) * smooth(s.lineCarry/.48);
    }
    // Keep downhill acceleration inside the online movement envelope.
    target = Math.min(48, target);
    if (s.butter) target = Math.min(target, 20);
    const load = contact ? clamp((slope - s.grade) * 14, 0, 1) : 0;
    s.compression += (load - s.compression) * Math.min(1, t * 9);
    s.grade += (slope - s.grade) * Math.min(1, t * 11);
    s.v += (target - s.v) * t * (target > s.v ? s.driveTime ? 3.65 : 1.7 : 1.08);
    s.z += s.v * t;
    if (s.rail) {
      s.vx = 0;
      s.railTime += t;
      // Ease onto the rail instead of teleporting laterally up to 2.35 m.
      const entryTime = s.rail.takeoff || s.rail.receiver ? .20 : oldPiste ? .16 :
        .16 + Math.min(.04, Math.abs(s.entryX)*width(s.rail.z)*.008);
      const u = clamp(s.railTime / entryTime, 0, 1);
      // On the wider approaches, accelerate over the first two frames,
      // coast, then settle onto the iron with zero lateral velocity.
      const eased = u*u*(3-2*u);
      const ramp = oldDescent ? .09 : .055;
      const e = Math.min(u,1-u);
      const progress = (e<ramp ? e*e/(2*ramp) : e-.5*ramp)/(1-ramp);
      const coast = u<.5 ? progress : 1-progress;
      const lock = oldPiste ? eased : eased+(coast-eased)*smooth(width(s.rail.z)/9);
      s.x = railX(s.rail, s.z, s.oldPark) + s.entryX * (1 - lock);
      const tilt = Math.abs(k.x) > 0.42 ? Math.sign(k.x) : 0;
      if (!s.press) {
        if (!tilt || tilt * s.pressHeld < 0) s.pressHeld = 0;
        s.pressHeld += tilt * t;
        if (Math.abs(s.pressHeld) >= 0.28) {
          s.press = tilt;
          sound(s, 'press');
        }
      }
      if (s.press) switchPress(s, tilt, t);
      const shifting = s.railSwitch && !s.railBonus;
      const weight = shifting ? s.press * (1 - 2*s.railSwitch) : s.press || .62 * tilt;
      s.balance += (weight - s.balance) * Math.min(1, t * (shifting ? 16 : 10));
      const height = railHeight(s.rail, s.z, s.oldPark);
      s.h = s.transfer
        ? height
        : s.entryHeight + (height - s.entryHeight) * lock + 0.18 * Math.sin(Math.PI * u);
      if (s.z >= s.rail.end || s.buffer) {
        leaveRail(s,previousZ);
      }
    } else {
      let drift = s.air && s.transferSpeed ? s.transferSpeed : s.air && s.lane ? clamp((laneX * s.lane - s.x) * 5, -11, 11) : steer * 15.2;
      if (s.air && s.wallSide) {
        // Redirect the board into the bowl. Spin inputs stay independent
        // of travel direction until the landing edge is set.
        const returnArc = 1-smooth((s.air/s.airLength-.48)/.52);
        const catchEdge = smooth((.44-s.airLength+s.air)/.2);
        drift = -s.wallSide*7.6*returnArc + s.edgeIntent*7*catchEdge;
      } else if (contact && carving) {
        // At speed a held edge draws an arc. A speed check shortens the
        // radius and gives small thumbstick corrections more authority.
        const speed = smooth((s.v-24)/19);
        const bend = Math.abs(steer);
        drift *= 1-.145*speed*(1-bend*bend);
        if (brake) drift *= 1+.12*(1-bend);
        if (wall) {
          const side=Math.sign(s.x);
          drift -= side*s.wallLoad*(brake ? 15 : 7.8);
          // A rider without enough speed to pop rolls back down the bank.
          if (brake || s.v<20 || s.wallDelay || wallAt(s.z)<3.1)
            drift += (-side*5-drift)*smooth((Math.abs(s.x)-9.1)/.98)*s.wallLoad;
        }
        drift = clamp(drift,-15.2,15.2);
      }
      // Faster edge-to-edge response, same maximum carve speed. Neutral
      // sheds leftover slide, including on the first frames after landing.
      let response = s.lane ? 10 : s.air ? 5.2 : tuning(s).turn;
      if (!s.air && !s.oldControls && !s.down) {
        // Weight the downhill edge during a speed check. A short tap
        // scrubs a slide, a held brake pivots through a tighter slalom.
        if (brake && !s.oldTuck) response *= 1 + 0.58 * s.braking;
        if (!s.oldCarve && !s.oldPark && !s.oldEdge) {
          // Match a small correction quickly. Keep some momentum as the
          // sidecut arcs back across the old path, with softer bite in powder.
          const counter = clamp(-input * s.vx / 7, 0, 1);
          // Take pressure off the first tick, then engage the opposite
          // edge progressively. No extra grip from this on bare ice.
          if (s.rebound && !brake && input)
            response *= 1 + .34 * (1-s.ice) * Math.sin(Math.PI*s.rebound/.26);
          if (flow) response *= 1 + .13*counter*(1-Math.max(0,-input*s.edgeAxis)) + .095*(1-Math.abs(input));
          response *= (1.24 + .54 * counter + .16 * (1 - Math.abs(input))) *
            (1 - .095 * s.looseSnow);
        }
        else if (steer * s.vx < 0) response *= 1.65;
        else if (!steer) response *= 1.33;
      }
      if (s.ice) {
        // Keep momentum over glass, recover bite with a speed check.
        response *= 1 - s.ice * (brake ? .23 : skill(s) === 'surf' ? .37 : .61);
      }
      if (carving && contact && !winding && !brake) {
        // Neutral coasts for a fraction of a second. Countersteering builds
        // bite as the board rolls flat, instead of kicking on the first frame.
        const reverse = clamp(-input*s.vx/6,0,1);
        const rollover = 1-Math.max(0,-input*s.edgeAxis);
        response *= 1 - .16*(1-Math.abs(input)) - .1*smooth((s.v-26)/19)
          + reverse*(.24*rollover-.22*(1-rollover));
      }
      if (edgeRide && contact && !winding) {
        carveTurn(s,drift,input,response,brake,t);
      } else if (carving && contact && !s.oldLine) {
        // Quick small corrections and predictable coast. Ease the last few
        // degrees of a reversal rather than snapping vx to the new heading.
        const precision = 1 - Math.abs(input);
        const reverse = clamp(-input*s.vx/9,0,1);
        response *= 1 + (.25*precision + .13*reverse + .06)*(1-s.ice);
        const delta = (drift-s.vx)*(1-Math.exp(-response*t));
        // Roll across the binding before loading a full counter-edge. Limit
        // lateral acceleration, never the maximum range of a held turn.
        const limit = (s.lastAxis*input < 0 ? 304 : 452)*t;
        s.vx += clamp(delta,-limit,limit);
      } else s.vx += (drift - s.vx) * Math.min(1, response * t);

      // A small outward pull in corners keeps straight-line runs steerable.
      let force = (heading(s.z + 6) - heading(s.z - 6)) * 5.6;
      if(edgeRide) {
        // The banks support the turn. Smooth the angular acceleration
        // over a board-length arc before applying residual washout.
        const support=smooth((s.z-136)/78);
        const turn=(heading(s.z+12)-heading(s.z-12))*1.85;
        force+=support*(turn-force);
      }
      if (carving) {
        // Curvature, not the absolute heading, pushes the board outside.
        // Use a filtered fall line so rollers cannot deliver a one-tick jerk.
        const speed = clamp((s.v/28)**2,.45,2.1);
        const open = 1-smooth((s.z-680)/74)+smooth((s.z-960)/94);
        const load = contact && !winding ? open*smooth((s.z-125)/100) : 0;
        // A board pointed into the bend holds the inside. A flat base
        // washes up the outer bank, particularly on a fast burst.
        const hold=edgeRide ? clamp(s.sidecut*Math.sign(force),0,1) : 0;
        const lateral=edgeRide ? (.96*speed-.45)*(1-.68*hold) : .73*speed-.42;
        const push = clamp(force*lateral,-1.9,1.9)*load*(brake?.25:1);
        s.curveSlip += (push-s.curveSlip)*(1-Math.exp(-t*8));
        force += s.curveSlip;
      }
      const park = courses[course].park;
      const linedUp = s.z >= park.wire.start - 34 && s.z <= park.wire.start;
      // Keep the initial edge response, but allow more time to cross
      // wide pistes. Historical ghosts keep their recorded lane physics.
      const traverse = s.oldLayout ? 1 : 1 + width(s.z) / 21;
      s.x += (s.vx - (linedUp || (s.air && s.z > park.start) ? 0 : force)) * t / traverse;
      if (carving && contact && !s.onShelf && !s.h && !s.wallDelay && !s.butter &&
          !winding && !brake && Math.abs(s.x)>=9.85 && Math.abs(previousX)<9.85 &&
          s.v>=20 && Math.sign(s.x)*s.vx>5 && wallAt(s.z)>=3.1) {
        const side=Math.sign(s.x);
        const impulse=clamp(.27*s.v + .33*Math.abs(s.vx) + 1.5*Math.max(s.windup,s.load),8.5,16);
        s.wallAirs++;
        release(s);
        launch(s,impulse,'wall');
        s.wallSide=side;
        s.wallRise=wallHeight(s.x,s.z);
        s.takeoffBank=crossSlope(s.x,s.z);
        s.vx=-side*4.1;
        s.wallDelay=2.5;
        announce(s,'WALL AIR','Land a trick back in the bowl',.85);
      }
      if (Math.abs(s.x) > edge) {
        loseDrive(s);
        s.x = Math.sign(s.x) * edge;
        s.vx *= -0.2;
        s.v = Math.max(9, s.v - 23 * t);
        s.x *= 0.998;
      }
    }
    shelfTick(s, previousZ, true);
    trail(s, previousX, previousZ);
    if (!s.oldLine) cutback(s, previousX, previousZ);
    const gap = s.oldSkyline ? null : gapAt(s.z);
    if (gap && !s.air && !s.rail && insideGap(gap, s.x) && s.missedGap !== gap) {
      // The bypass has a continuous guard on either side. A short landing
      // or riding directly over the lip reaches the catch net instead.
      if (previousZ >= gap.start || !insideGap(gap, previousX)) {
        s.x = gap.x + sideOf(previousX - gap.x) * (gap.w + 0.03);
        s.vx = 0;
      }
    }
    // Test the swept center path through the opening, not the wider lip.
    const flight = s.gapLaunch;
    if (s.air && flight && !s.crossedGap && previousZ < flight.end && s.z >= flight.start) {
      const dx = (s.x - previousX) / (s.z - previousZ);
      const a = previousX + dx * Math.max(0, flight.start - previousZ);
      const b = s.x - dx * Math.max(0, s.z - flight.end);
      s.crossedGap = Math.max(a, b) > flight.x - flight.w && Math.min(a, b) < flight.x + flight.w;
    }
    const wasAirborne = !!s.air;
    if (wasAirborne && (k.grab || k.special || Math.abs(k.x) >= .23 || Math.abs(k.y) >= .5)) s.airIntent = true;
    if (wasAirborne) aerial(s, k, t, previousX, previousZ, direction);
    if (!oldPiste && s.down && !s.air) {
      const f=deckAt(s);
      if (f || s.deck) s.h=f ? rampHeight(f,s.z,s.x) : 0;
      s.deck=f || null;
    }
    if ((!wasAirborne || s.deck) && !s.rail && !s.down && !(gap && gap === s.missedGap && insideGap(gap, s.x))) {
      const shoulder=s.deck;
      const priorHeight=s.h;
      s.deck=null;
      s.h = 0;
      let onRamp = false;
      for (const f of nearby(s.z).entries) {
        if (f.airOnly || f.receiver || s.onShelf !== !!f.secret) continue;
        if (f.alternate && s.practice && s.classicRoute) continue;
        if (f.z > s.z || f.end + 1 < s.z || s.used.has(f.id)) continue;
        if (f.type === 'jump' && !oldPiste) {
          if (!onDeck(s,f,previousX,previousZ)) continue;
        } else if (Math.abs(s.x - (f.type === 'rail' ? railX(f,s.z,s.oldPark) : f.x)) > f.w) continue;
        if (f.type === 'jump') {
          onRamp = true;
          if (!oldPiste) s.deck=f;
          s.h = rampHeight(f, s.z, s.x, s.oldAir, s.oldPark);
          // Ride up a flight ramp before spending a buffered jump. Gaps
          // keep their calibrated takeoff, shorter kickers keep early pops.
          const climb = !s.oldResponse && f.shape === 'flight' && !f.gap && !f.drop && !f.wire;
          const lip = f.drop || f.wire || climb ? f.end-2.5 : f.z+(f.gap ? 10 : 6);
          if (s.z >= f.end || (s.buffer && s.z > lip)) {
            s.used.add(f.id);
            const perfect = !s.assist && s.buffer > 0 && s.load > 0.58 && s.z >= f.end - 2.7 &&
              // A queued signature preloads its own jump. Only an actual
              // manual release needs to cross the painted stripe.
              ((!f.run && !climb) || s.releaseZ >= f.end - 2.7 || (s.signatureQueue>0 && s.releaseZ<f.z));
            const lift = s.oldAir ? 0 : skyLip(f, s.x);
            // Ride the high edge of a bank for a little extra pop.
            const pop = !s.oldPark && f.shape === 'bank' ? 1.35 * clamp((s.x - f.x) * Math.sign(f.x) / f.w, 0, 1) : 0;
            launch(
              s,
              14.5 + pop + Math.max(s.windup, s.load) * 3 + (s.buffer ? 1 : 0) + Math.max(0, s.v - 26) * 0.07,
              'ramp',
              perfect,
              f.gap,
              lift ? f.sky : '',
              lift,
              f.drop
            );
            if (perfect) sound(s, 'ready');
          }
        } else if (f.type === 'pad') {
          s.used.add(f.id);
          s.pads++;
          if (s.v >= 30) lowerHit(s, 'rocket');
          if (s.oldLine || s.aimTime || s.boost) award(s, 'pad');
          const center = !s.oldEdge && Math.abs(s.x - f.x) <= f.w * .42 && Math.abs(s.vx) < 7.8;
          const linked = center && !!(s.driveTime || s.boost || s.carry);
          const amount = linked ? 23 : center ? 19 : 15;
          if (center) s.cleanPads++;
          const label = linked ? 'Pad chain' : center ? 'Bullseye' : 'Slipstream';
          s.burst = s.oldEdge ? 1.48 : Math.max(s.burst, center ? 1.53 : 1.05);
          drive(s, (linked ? 44 : center ? 41 : 37) + (center && skill(s) === 'pad' ? 1.8 : 0),
            linked ? 1.65 : center ? 1.24 : .71, label);
          s.charge = Math.min(100, s.charge + amount);
          sound(s, 'pad');
          announce(s, label.toUpperCase(), '+' + amount + ' boost', .83);
        } else if (!f.airOnly && s.z < f.z + 9) {
          // At racing speed wait for the board to enter the rail's capture
          // corridor. Pulling across the full width in .2s causes a snap.
          if (!oldDescent && f.takeoff && Math.abs(s.x-railX(f,s.z)) > f.w-.34*smooth((s.v-39)/6)) continue;
          if (f === skyline && s.v * 3.6 < 98) {
            s.used.add(f.id);
            announce(s, 'Skyline missed', 'Boost onto the gold rail at 98 km/h');
            break;
          }
          catchRail(s, f);
        }
        break;
      }
      // A lateral exit keeps the drop to the snow, without awarding a
      // second launch or snapping the bindings straight to ground level.
      if (shoulder && !onRamp && !s.rail && !s.air && priorHeight>.08) {
        s.h=priorHeight;
        launch(s,0,'shoulder');
        s.stale=true;
      }
      if ((s.assist || s.signatureQueue || (!s.oldControls && s.load > 0)) && s.buffer && !s.air && !s.rail) {
        // Preserve a tap made just before the ramp. At braking speeds the
        // approach alone can consume most of the normal jump buffer.
        const approach =
          onRamp ||
          ramps.some(
            (f) =>
              !(f.alternate && s.classicRoute) &&
              !!f.secret === s.onShelf &&
              f.z > s.z &&
              f.z - s.z <= s.v * (s.signatureQueue ? 0.24 : 0.14) &&
              Math.abs(s.x - f.x) <= f.w
          );
        if (approach) {
          s.buffer = Math.max(s.buffer, 0.15);
          if (s.queueTrick) s.queueTrick = Math.max(s.queueTrick, 0.18);
          if (s.signatureQueue) s.signatureQueue = Math.max(s.signatureQueue, 0.18);
          onRamp = true;
        }
      }
      if (s.buffer && !s.reload && !s.air && !s.rail && !onRamp) launch(s, 8.5 + 3.4 * s.load);
    }
    // Resolve takeoff first, including lips that coincide with the cut.
    if (gap && !s.air && !s.rail && insideGap(gap, s.x)) missGap(s, gap);
    if (gap && gap === s.missedGap && insideGap(gap, s.x)) {
      s.buffer = s.signatureQueue = 0;
      s.down = Math.max(s.down, 0.1);
      s.v = Math.max(s.v, 19);
      s.h = 0;
    }
    if (!s.oldPark) treeContact(s, previousX, previousZ, true);
    parkContact(s, s, previousX, previousZ);
    while (s.wreckage.length && s.time - s.wreckage[0].time > .72) s.wreckage.shift();
    const cut = s.rail || s.air || s.down ? 0 : clamp(edgeRide ? .68*s.vx/15.2+.32*s.sidecut : s.vx/15.2, -1, 1);
    s.carveLean += (cut - s.carveLean) * (1 - Math.exp(-t * 12));
    // Steering leads the mass. Blend the loaded edge with the actual track
    // angle. On glass the tail keeps sliding after the nose changes direction.
    // Carry that angle off the lip and release it over the first part of flight.
    const onSnow = !s.rail && !s.air && !s.down;
    const pathAngle = Math.atan2(s.vx,Math.max(18,s.v));
    const turnIn = s.edgeAxis - s.sidecut;
    const nose = onSnow ? clamp(.77*pathAngle + .25*s.sidecut +
      (.37+.12*s.ice)*turnIn + .13*s.edgeAxis*s.braking,-.78,.78) : 0;
    const follow = onSnow ? (nose*s.noseAngle < 0 ? 32 : 23) - 4*s.looseSnow : 14;
    s.noseAngle += (nose-s.noseAngle)*(1-Math.exp(-t*follow));
    // Fixed-clock damping keeps the camera consistent at different refresh
    // rates. Bound the lag so the landing and takeoff remain in frame.
    s.cameraH = clamp(
      s.cameraH + (s.h * 0.955 - s.cameraH) * (1 - Math.exp(-t * 17)),
      s.h - 0.67,
      s.h + 0.56
    );
    s.previousY = k.y;
    s.lastAxis = direction;
    if (k.grab && !s.prevGrab) s.lastGrip = s.time;
    s.prevGrab = raw.grab;
    s.inWake = false;
    if (s.chapter) {
      s.stepFrom = previousZ;
      s.stepEnd = s.time;
      s.stepDuration = t;
    }
    if (!s.practice && s.z >= length)
      s.finishAt = crossingTime(previousZ, s.z, s.time, t);
    if (s.online) {
      s.place = 1;
      for (const a of s.rivals) {
        if (aheadOfPlayer(s,a)) s.place++;
        if (a.done || !a.fresh) {
          a.wake = 0;
          continue;
        }
        const sameLine = !forkAt(s.z) || !forkAt(a.z) || sideOf(s.x) === sideOf(a.x);
        slipstream(s, a, t, s.z - a.z, sameLine);
      }
    } else runAI(s, t);
    if (s.z >= (s.splits.length + 1) * (length / 4) && s.splits.length < 3) s.splits.push(s.time);
    if (s.practice?.key != null) s.routeCleared = s.mastered.includes(s.practice.key);
    if (s.z >= (s.practice?.end ?? length)) {
      s.z = s.practice?.end ?? length;
      s.finish = true;
      if (s.finishAt) s.time = s.finishAt;
      if (s.tour) {
        const cleared = s[s.tour.stat] > 0;
        s.tour.legs.push({
          name: courses[s.tour.stage].name,
          points: s.score + (cleared ? 5000 : 0),
          cleared,
          time: s.time
        });
      }
      sound(s, s.tour && s.tour.stage < objectives.length - 1 ? 'passGate' : 'finish');
    }
  }

  // Each line uses the real course, collisions, boosts and input scheme.
  // The rolling starts leave enough room for the player to adjust their line.
  function lines() {
    const { drops, wire } = courses[course].park;
    const rail = features.find((f) => f.type === 'rail' && f.z >= 140 && f.z < 185);
    return [
      {
        id: 'signature',
        title: 'Signature session',
        goal: 'Full meter · Use your signature on the center jump',
        start: 18,
        end: 162,
        x: 0,
        v: 24,
        stat: 'specials'
      },
      {
        id: 'switch',
        title: 'Double grab',
        goal: 'Switch grabs and land',
        start: 18,
        end: 146,
        x: 0,
        v: 24,
        stat: 'switches'
      },
      {
        id: 'press',
        title: 'Press to air',
        goal: 'Hold a press, pop and land a trick',
        start: rail.z - 40,
        end: rail.end + 76,
        x: rail.x,
        v: 26,
        stat: 'railLinks'
      },
      {
        id: 'sky',
        title: 'Skyline Express',
        goal: 'Boost onto the gold rail and ride it out',
        start: 831,
        end: 1050,
        x: -3.05,
        v: 26,
        stat: 'shortcuts'
      },
      {
        id: 'flight',
        title: 'Big Air',
        goal: 'Land a trick on the left or right lane',
        start: 758,
        end: 970,
        x: 0,
        v: 30,
        stat: 'laneLandings'
      },
      ...courses[course].gaps.map((g, i) => ({
        id: i ? 'gap' + i : 'gap',
        title: g.name,
        goal: 'Land a trick · ' + g.span + ' m gap · ' + g.drop + ' m drop',
        start: g.start - 40,
        end: i ? Math.min(length, g.start + 136) : 970,
        x: g.x,
        v: 26,
        stat: 'gapTricks'
      })),
      {
        id: 'drop', title: drops[0].name, goal: 'Clear the roof and land the cliff jump',
        start: drops[0].start - 37, end: drops[0].start + 196, x: drops[0].x, v: 28, stat: 'dropLandings'
      },
      {
        id: 'wire', title: 'High wire', goal: 'Ride straight off the lip onto the gold rail',
        start: wire.start - 33, end: wire.start + 146, x: wire.x, v: 26, stat: 'airRails'
      }
    ];
  }
  function branchLine(key) {
    if (!Number.isInteger(key) || key < 0 || key >= forks.length * 2) throw RangeError('Unknown route');
    const f = forks[key >> 1],
      r = route(f, key % 2 ? 1 : -1);
    return {
      id: 'fork' + key,
      key,
      title: r.name,
      goal: f.id===1 && overpass ? (r.high ? 'Land a trick off the tunnel roof' : 'Clear both gates through the tunnel') :
        r.high ? 'Land a trick off the high ramp' :
        f.id === 5 ? 'Clear both gates · Pop on gold for a transfer' : 'Ride between both pairs of flags',
      // Clear the feeder rail and its supports behind the practice camera.
      start: f.id === 5 ? 5488 : f.id===1 && overpass ? f.start-6 : f.start-64,
      end: Math.min(length, f.end + (f.id===1 && overpass && r.high ? 64 : 24)),
      // Offset the drill start for the cross-slope drift into the first rail.
      // This also lets players rehearse the pop without steering assistance.
      x: r.side * (f.id === 5 && !r.high ? [7.2,8.2,8.3,8.7,8.85,2.57,4.2][course] : 5),
      v: 26,
      stat: 'routeCleared'
    };
  }
  function drills() {
    const shelf = shelves[course];
    return [
      {
        id: 'sprint',
        title: 'First tracks',
        goal: 'Sprint to 262 m',
        start: 18,
        end: 262,
        x: 0,
        v: 24,
        stat: 'finish'
      },
      {
        id: 'carve',
        title: 'Edge control',
        goal: 'Trick, then tap a turn just before landing',
        start: 18,
        end: 149,
        x: 0,
        v: 24,
        stat: 'carves'
      },
      {
        id: 'hidden',
        title: shelf.name,
        goal: 'Take the ' + (shelf.side < 0 ? 'far left' : 'far right') + ' diamond path',
        start: shelf.start - 24,
        end: shelf.end + 8,
        x: shelf.side * 6.3,
        v: 26,
        stat: 'secrets'
      }
    ];
  }
  function cutbackLine() {
    const line = courses[course].cutback;
    const rail = features.find(f => f.type === 'rail' && f.z === line.railZ);
    return {
      id:'cutback', title:line.name, stat:'cutbacks',
      goal:'Violet gates · Press, switch on cyan, pop on gold',
      start:line.gates[0].z-35, x:line.gates[0].x, v:28, end:rail.end+54
    };
  }
  // Keep these in learning order. The menu, restart and recommendations
  // share the same start positions, including the two full-meter sessions.
  function practiceLines() {
    const [signature, swap, press, sky, flight, ...terrain] = lines();
    const [, carve] = drills();
    const pair = { ...signature, id: 'airpair', title: 'Air link', stat: 'airPairs',
      goal: 'Land Backdraft and Kickout in one jump' };
    const superLine = { ...signature, id: 'super', title: 'Super session', stat: 'supers',
      goal: 'Both bars full · Hit Special at the lip, allow 2.24 s' };
    return [flight, swap, carve, press, signature, superLine, sky, ...terrain, pair, cutbackLine()];
  }
  function practice(id, rider) {
    const line = /^fork(?:[0-9]|1[01])$/.test(id)
      ? branchLine(Number(id.slice(4)))
      : practiceLines().find(l => l.id === id) || drills().find(l => l.id === id);
    if (!line) throw new RangeError('Unknown line');
    const s = start('style', rider);
    s.practice = line;
    if (id === 'super') s.stylePower = s.superPower = 100;
    if (id === 'signature' || id === 'flight') s.stylePower = 100;
    s.routeCleared = false;
    s.z = line.start;
    s.x = line.x;
    s.v = line.v;
    // Skip objects already behind or beneath the rolling start.
    for (const f of features) if (f.z < line.start) s.used.add(f.id);
    return s;
  }
  // A single score attack across the mountain range. Build fresh collision
  // state at each pass while carrying forward the rider's momentum and meter.
  const objectives = [
    ['switches', 'Land a grab switch'],
    ['railLinks', 'Link a press to an air trick'],
    ['shortcuts', 'Finish Skyline Express'],
    ['gapTricks', 'Land a trick across a gap'],
    ['specials', 'Land a signature']
  ];
  function summit(rider, previous = null) {
    if (previous && (!previous.finish || !previous.tour || previous.tour.stage >= objectives.length - 1))
      throw new RangeError('No next stage');
    const stage = previous ? previous.tour.stage + 1 : 0;
    setCourse(stage);
    const next = start('style', rider);
    const [stat, goal] = objectives[stage];
    next.tour = { stat, goal, stage, legs: previous ? previous.tour.legs.slice() : [] };
    if (previous) {
      next.v = previous.v;
      next.charge = previous.charge;
      next.stylePower = previous.stylePower;
      next.superPower = previous.superPower;
      next.prevSpecial = previous.prevSpecial;
      next.burst = previous.burst;
      next.rush = previous.rush;
      next.surge = previous.surge;
      next.boostLatch = previous.boostLatch;
      next.assist = previous.assist;
      next.pro = previous.pro;
      next.night = previous.night;
      next.reduced = previous.reduced;
      next.gear = previous.gear;
      next.stance = previous.stance;
      next.prevBoost = previous.prevBoost;
      next.prevGrab = previous.prevGrab;
      next.prevJump = next.lockJump = previous.prevJump;
    }
    return next;
  }
  function total(s) {
    return (
      s.tour.legs.reduce((n, leg) => n + leg.points, 0) +
      (s.finish ? 0 : s.score + (s[s.tour.stat] ? 5000 : 0))
    );
  }
  function clock(sec) {
    const h = Math.floor(sec * 100 + 0.00001),
      two = (n) => String(n).padStart(2, '0');
    return two(Math.floor(h / 6000)) + ':' + two(Math.floor(h / 100) % 60) + '.' + two(h % 100);
  }
  return {
    courses,
    tourLength: objectives.length,
    available: mountains.available,
    cutHint, cutbackLine, gateWidth, apexWidth, stuntNames,
    vault: z => mountains.vault(course,z),
    galleryAt: (z,fade) => mountains.galleryAt(course,z,fade),
    vaultPoint, portalPoint, gust: mountains.gust, cover: mountains.shelter, gallery:mountains.gallery, galleryPoint, railPoints, switchTime,
    shelter: (x,z) => mountains.shelter(course,x,z,!!overpass),
    cavernLight,
    chaseHeight,
    iceAt, driftAt, lineAt, fastLineX, glaze, outsideBank, chuteView,
    format,
    sky: mountains.sky,
    lighting: mountains.lighting,
    gapAt,
    objective,
    warning,
    insideGap,
    setCourse,
    get overpass() { return overpass; }, crossing, underpassPoint,
    get course() {
      return course;
    },
    forks,
    width, wallAt, wallHeight,
    spread,
    branchLine,
    drills,
    canCarve,
    get shelf() {
      return shelves[course];
    },
    forkAt,
    profile,
    route,
    offset,
    tangent,
    laneTangent,
    sightline,
    lipPitch, lipBank, crossSlope, boardHeight,
    surface,
    grade,
    skyline,
    shade,
    flood,
    landingPulse,
    railX,
    roster,
    signatures,
    superWindow,
    superTime,
    linkDuration, pressDuration,
    lines, practiceLines,
    summit,
    total,
    practice,
    switchOpen, spinOutOpen, popBand,
    rampHeight,
    laneX,
    laneMarks,
    laneOpen,
    corkOpen,
    railHeight, railPitch,
    rings,
    length,
    dt,
    edge,
    features,
    bend,
    heading,
    rise,
    clamp,
    empty,
    start,
    tick,
    names,
    clock
  };
})();
if (typeof module !== 'undefined') module.exports = Ride;
