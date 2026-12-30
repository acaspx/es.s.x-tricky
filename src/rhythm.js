// Pose in board space for both renderers. Positive X is the nose, negative Z
// is the toe edge. The hands target a real point on the board during a grab.
'use strict';
const Rhythm = (() => {
  const clamp = (n) => Math.max(0, Math.min(n, 1));
  const mix = (a, b, t) => a + (b - a) * t;
  const { sin, PI } = Math;
  // Board-local translation and XYZ rotation, plus a whole-rider inversion
  // about the centre of mass. The two renderers share the same timing.
  const rest = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, flip: 0, bank: 0, spread: 0, lift: 0 };
  // Cubic end caps have zero speed at the bindings and match the speed
  // of the original choreography at the join. Keep the apex on its beat.
  function releaseCatch(u) {
    const edge = Math.min(u,1-u);
    if (edge >= .135) return u;
    const t = edge/.135;
    const pose = edge*t*(2-t);
    return u < .5 ? pose : 1-pose;
  }
  const ramp = (u, a, b) => smooth((u-a)/(b-a));
  const windowAt = (u, a, b, c, d) => ramp(u,a,b)*(1-ramp(u,c,d));

  // Move clear of the legs before rising. Both revolutions take place
  // above the helmet. The right glove is the bearing for the deck.
  function rotor(m, u) {
    const high = windowAt(u,.08,.34,.66,.92);
    const reach = windowAt(u,0,.12,.88,1);
    m.x = .37*high;
    m.y = 2.035*high;
    // Pass in front of the visor on the way up and on the return.
    // Only pull the deck over the shoulder once it clears the helmet.
    m.z = -reach*(.91-.74*windowAt(u,.27,.35,.65,.73));
    m.ry = 4*PI*ramp(u,.30,.70);
    m.rx = -.1*high;
    // Fold the front shin below the hip. Leave the other boot trailing
    // as a counterweight instead of stacking the generic split on this tuck.
    m.spread = .048*high;
    m.lift = .21*reach;
    m.bank = -.31*high;
  }

  function signature(id, phase, variation = 0) {
    if (!phase || phase >= 1) return rest;
    const k = sin(PI * phase),
      angle = 2 * PI * phase * phase * (3 - 2 * phase);
    if (id === 'cosmo') {
      if (variation) return { ...rest, bank: .046*k*sin(2*angle) };
      // Two revolutions with a short backspin between the beats.
      const scratch = ramp(phase,.14,.44) - .32*ramp(phase,.44,.56) + 1.32*ramp(phase,.56,.91);
      return { ...rest, ry:2*PI*scratch, x:-.39*k, y:-.28*k, rx:.38*k,
        spread:.26*k, lift:.42*k, bank:-.42*k };
    }
    if (id === 'zen') {
      if (variation) return { ...rest, rx: angle, rz: -.32*k, x: .36*k, y: -.26*k, lift: .28*k, bank: -.64*k };
      const still = smooth((k - .08) / .65);
      return { ...rest, y: -.18*k, ry: angle, lift: .39*still, spread: -.45*still };
    }
    if (variation === 1) {
      switch (id) {
        case 'nova':
          return { ...rest, y: -0.38*k, z: -0.18*k, ry: -angle, spread: 0.12*k, lift: 0.38*k };
        case 'jett':
          return { ...rest, x: -0.31*k, y: -0.36*k, rx: -2*angle, rz: 0.32*k, lift: 0.22*k };
        case 'mika':
          return { ...rest, bank: angle, flip: 0.48*k };
        case 'rook':
          return { ...rest, flip: angle, bank: -0.38*k };
        case 'riff':
          return { ...rest, flip: -angle, bank: -.84*k, rx: angle, y: -.34*k, z: -.22*k, lift: .25*k, spread: .14*k };
        case 'vesper':
          return { ...rest, x: -1.04*sin(angle), y: 1.05*(1-Math.cos(angle)),
            z: -0.75*k, rz: -angle, ry: -1.12*k, spread: 0.28*k, lift: 0.34*k };
      }
    }
    switch (id) {
      case 'nova':
        return { ...rest, x: 0.32 * k, y: -0.32 * k, rx: angle, rz: -0.42 * k, spread: 0.22 * k, lift: 0.29 * k };
      case 'jett': {
        const deck = { ...rest };
        rotor(deck, phase);
        return deck;
      }
      case 'mika':
        return { ...rest, bank: -angle };
      case 'rook':
        return { ...rest, flip: -angle };
      case 'riff': {
        // Move the board ahead of the boots before swinging it. Give the
        // strumming hand a short hold across the chest, then reverse the catch.
        const reach = smooth(Math.min(phase, 1 - phase) / .25);
        const swing = smooth((phase - .12) / .30) + smooth((phase - .58) / .30);
        return { ...rest, y: .98*k*k, z: -.64*reach, rz: PI*swing + .51*reach, rx: 1.36*reach,
          spread: .21*k, lift: .29*k, bank: -.25*k };
      }
      case 'vesper':
        return {
          ...rest,
          x: 1.14 * sin(angle),
          y: 1.1 * (1 - Math.cos(angle)),
          z: -0.72 * k,
          rz: angle,
          rx: 1.22 * k,
          spread: 0.38 * k,
          lift: 0.39 * k
        };
      default:
        return rest;
    }
  }
  // Each super has its own silhouette, a held gesture, a release and a
  // catch. Whole turns finish on a multiple of 2π. Only the deck detaches.
  function superPose(id, u) {
    if (!u || u >= 1) return rest;
    const through = (start, end) => smooth((u - start) / (end - start));
    const float = through(.1, .34) * (1 - through(.68, .94));
    const turn = 2 * PI * through(.18, .90);
    // Pause briefly upside down, then accelerate into the catch.
    // This time warp preserves both end angles and monotonic rotation.
    const invert = angle => angle + .71 * sin(angle);
    const m = { ...rest };
    switch (id) {
      case 'cosmo':
        // The board is a stable stage. The travelling wave lives in
        // the skeleton so its palms never follow a spinning deck.
        m.bank = .26 * sin(turn);
        break;
      case 'zen':
        m.spread = -.5 * float;
        m.lift = .43 * float;
        m.y = -.35 * float;
        m.ry = -2 * turn;
        m.rx = .65 * sin(turn);
        m.x = .68 * sin(turn);
        m.z = .35 * (Math.cos(turn)-1);
        m.rz = .23 * sin(turn);
        break;
      case 'nova':
        m.spread = .39 * float;
        m.lift = .43 * float;
        // A diagonal fan between the two kicks. Show the base at the stall.
        m.ry = 2*PI*(through(.16,.43) + through(.56,.87));
        m.rz = 1.04 * sin(turn);
        m.y = -.37 * float;
        m.z = -.26 * float;
        m.rx = (1.22 - .37*sin(turn)) * float;
        m.bank = -.62 * sin(turn);
        break;
      case 'jett':
        m.flip = invert(2 * PI * through(.19, .83));
        m.bank = -.87 * float;
        m.ry = -2 * PI * through(.33, .83);
        m.spread = -.13 * float;
        m.lift = .28 * float;
        m.y = -.37 * float;
        m.x = .42 * sin(turn);
        break;
      case 'mika':
        // A long inverted beat, then a fast wheel in the opposite direction.
        m.bank = -invert(2*PI*through(.1,.48)) + invert(2*PI*through(.53,.91));
        m.flip = .52 * sin(turn);
        m.rx = -turn;
        m.lift = .37 * float;
        m.y = -.19 * float;
        m.spread = .18 * float;
        break;
      case 'rook':
        m.flip = -2*PI*(through(.14,.43)+through(.54,.88));
        m.bank = .58 * sin(turn);
        m.spread = -.11 * float;
        m.y = m.lift = .23 * float;
        break;
      case 'vesper':
        m.z = -.81 * through(.08, .25) * (1 - through(.77, .94));
        // Hang at the crown, then whip back down the far side.
        const orbit = turn + .48*sin(turn);
        m.x = -1.22 * sin(orbit);
        m.y = 1.12 * (1 - Math.cos(orbit));
        m.rz = -orbit;
        m.rx = 2 * PI * through(.27, .76);
        m.spread = .35 * float;
        m.lift = .3 * float;
        m.bank = .52 * sin(turn);
        break;
      case 'riff':
        m.z = -.66 * through(.1,.25) * (1 - through(.76, .95));
        m.rz = .49 * float + 2 * PI * through(.54, .85);
        m.rx = 1.45 * float;
        m.y = 1.03 * through(.18,.34) * (1 - through(.56,.8));
        m.flip = 2 * PI * through(.48, .94);
        m.bank = -.73 * through(.51,.69) * (1-through(.69,.97));
        m.spread = .24 * float;
        m.lift = .32 * float;
        break;
    }
    return m;
  }

  function superArm(p, d, hand) {
    const u = p.phase;
    const cue = smooth(u / .12) * (1 - smooth((u - .21) / .13));
    const main = smooth((u - .16) / .16) * (1 - smooth((u - .75) / .23));
    const y = p.top, left = d < 0;
    const to = (w, x, h, z) => blendArm(hand, w, x, y + h, z);
    switch (p.id) {
      case 'cosmo':
        blendArm(hand, p.worm, .48 + .035 * sin(p.wavePhase), .108, .136 * d);
        break;
      case 'zen':
        to(cue, .066*d, .4, -.43);
        to(main, d*.58, .08 + .14*sin(PI*u), -.36);
        break;
      case 'nova':
        if (left) to(cue, -.06, .66, -.33);
        const sweep = Math.cos(2*PI*u);
        to(main, d*.86, .47 + d*.53*sweep, -.24 + d*.29*sin(2*PI*u));
        break;
      case 'jett':
        if (!left) to(cue, .18, .78, -.31);
        const cut = ramp(u,.44,.64);
        to(main, d*(.41+.39*cut), .49 + d*(.39-.72*cut), -d*(.55-.38*cut));
        break;
      case 'mika':
        to(cue, .24 * d, .81, -.38);
        to(main, d * .46, .44 + d * .62 * Math.cos(p.move.bank), -.19);
        break;
      case 'rook':
        to(cue, .095 * d, .4, -.58);
        to(main, d * .4, .9 - 1.14 * smooth((u - .6) / .2), -.38);
        break;
      case 'vesper':
        to(cue, d * .17, .99, -.28);
        to(main, .72 * d, .42 + d * .67 * sin(2 * PI * u), -.19);
        break;
      case 'riff': {
        if (!left) to(cue, .42, 1.14, -.22);
        to(main, d * .88, .65 + d * .19, -.24);
        const strum = smooth((u - .19) / .14) * (1 - smooth((u - .52) / .12));
        const x = left ? -.25 : .44;
        blendArm(hand, strum, x, p.move.y + x * Math.tan(.49) + (left ? .14 * sin(22 * PI * u) : 0), -.66);
        break;
      }
    }
    return hand;
  }
  // Lead with the shoulders, hold a distinct silhouette near the apex,
  // fold back into the catch. Local targets are shared by both renderers.
  const accents = {
    nova:   {scissor:.42, knee:.21, reach:.33, twist:.36, dip:-.26},
    jett:   {scissor:-.47,knee:.26, reach:.17, twist:-.49,dip:.32},
    mika:   {scissor:.31, knee:-.19,reach:.27, twist:.29, dip:-.43},
    rook:   {scissor:.11, knee:.08, reach:-.18,twist:-.16,dip:.24},
    riff:   {scissor:-.36,knee:.16, reach:.14, twist:.09, dip:-.16},
    vesper: {scissor:.46, knee:-.22,reach:.38, twist:-.43,dip:.37},
    cosmo:  {scissor:.34,knee:.26,reach:.27,twist:.57,dip:.23},
    zen:    {scissor:0,   knee:0,   reach:.22, twist:.13, dip:.04}
  };
  // XYZ deck transform shared by the grip targets, bindings and Classic.
  function deckPoint(m, x, y, z, out) {
    const a = x*Math.cos(m.rz) - y*sin(m.rz), b = x*sin(m.rz) + y*Math.cos(m.rz);
    const c = z*Math.cos(m.ry) - a*sin(m.ry);
    out[0] = a*Math.cos(m.ry) + z*sin(m.ry) + m.x;
    out[1] = b*Math.cos(m.rx) - c*sin(m.rx) + m.y;
    out[2] = b*sin(m.rx) + c*Math.cos(m.rx) + m.z;
    return out;
  }
  function foot(p, d, out = [0,0,0]) {
    const m = p.move;
    if (p.showBoard) {
      out[0] = d*p.fit.stance*.72;
      out[1] = .138;
      out[2] = 0;
      return out;
    }
    if (p.back || p.free) {
      deckPoint(m, d*p.fit.stance, .138, 0, out);
      if (d < 0 && p.free) blendArm(out, p.free, -.86, .77+.112*p.sweep, -.47+.085*p.sweep);
      return out;
    }
    out[0] = d*(p.fit.stance+m.spread) + .09*p.extension*p.accent.dip;
    out[1] = .138 + m.lift*(1+d*.3) + p.extension*Math.max(0,d*p.accent.knee);
    out[2] = d*p.extension*p.accent.scissor - (.31-d*.064)*p.lotus;
    if (p.orbit) {
      const spring = p.orbit * sin(2*PI*(p.phase-.12));
      out[0] = d*(p.fit.stance + m.spread) - .055*p.orbit;
      out[1] = .138 + m.lift + (d>0 ? .106 : -.064)*p.orbit + .032*d*spring;
      out[2] = (d>0 ? .034 : .238)*p.orbit + .05*spring;
    }
    // Switch the leading boot as the deck fans past the rider.
    if (p.fan) {
      out[1] += d*.19*p.fan;
      out[2] -= d*.34*p.fan;
    }
    if (p.pivot) {
      if (d > 0) return deckPoint(m,p.fit.stance,.138,0,out);
      blendArm(out,p.pivot,-.78,.66,-.42);
    }
    if (p.clutch) {
      const boot = deckPoint(m,d*p.fit.stance,.138,0,p.bootTarget ??= []);
      blendArm(out,p.clutch,boot[0],boot[1],boot[2]);
    }
    if (p.worm) blendArm(out, p.worm, -.795 + .058*sin(p.wavePhase-2),
      .365 + .195*sin(p.wavePhase-1.67), d*.132);
    if (p.arch) {
      // Rigid contact with both bindings, including during the release.
      out[1] = m.y + .138 * Math.cos(m.rx);
      out[2] = m.z + .138 * sin(m.rx);
    }
    return out;
  }
  // Art proportions in board space. The collision capsule, turn response
  // and scoring are deliberately independent of the silhouette.
  const neutral = {width:1, height:1, legs:1, sleeve:1, pants:1, stance:.345, lean:1, shoulder:0.226, pelvis:0.112, arm:0.9, head:0.8, flare:1};
  const builds = {
    nova:   {width:.86, height:1.01, legs:1.01, sleeve:.88, pants:.95, stance:.337, lean:1.08, shoulder:0.211, pelvis:0.133, arm:0.88, head:0.79, flare:0.97},
    jett:   {width:1.12,height:1.07,legs:1.06, sleeve:1.19, pants:1.22, stance:.35,  lean:.87, shoulder:0.238, pelvis:0.109, arm:0.9, head:0.77, flare:1.09},
    mika:   {width:.83, height:0.946, legs:.89,  sleeve:.85, pants:.89, stance:.308, lean:1.19, shoulder:0.216, pelvis:0.135, arm:0.88, head:0.81, flare:1.14},
    rook:   {width:1.21,height:1.144,legs:1.15, sleeve:1.19,pants:1.15,stance:.392, lean:.74, shoulder:0.241, pelvis:0.117, arm:0.92, head:0.755, flare:1.08},
    vesper: {width:.87, height:1.09,legs:1.13, sleeve:.83, pants:.89, stance:.353, lean:1.03, shoulder:0.208, pelvis:0.128, arm:0.89, head:0.77, flare:0.94},
    cosmo:  {width:1.02,height:1.074,legs:1.12,sleeve:1.06,pants:1.09,stance:.36,lean:1.14, shoulder:0.225, pelvis:0.111, arm:0.94, head:0.76, flare:1.13},
    zen:    {width:1.06,height:1.085,legs:1.04,sleeve:1.10,pants:1.04,stance:.35,lean:.97, shoulder:0.227, pelvis:0.11, arm:0.91, head:0.781, flare:1.05},
    riff:   {width:.93, height:1.107,legs:1.05, sleeve:.96, pants:1.02,stance:.366, lean:1.14, shoulder:0.222, pelvis:0.108, arm:0.91, head:0.798, flare:1.01}
  };
  // Extra stance on a loaded edge. Drop and reach are in board units,
  // counter-rotation in radians. Keep the feet pinned to the original stance.
  const carving = {
    nova:   { drop:.043, reach: .062, counter:.130 },
    jett:   { drop:.072, reach:-.090, counter:.081 },
    mika:   { drop:.082, reach: .018, counter:.190 },
    rook:   { drop:.095, reach:-.042, counter:.064 },
    vesper: { drop:.025, reach: .078, counter:.155 },
    riff:   { drop:.052, reach:-.064, counter:.168 },
    cosmo:  { drop:.045, reach: .124, counter:.136 },
    zen:    { drop:.030, reach: .114, counter:.110 }
  };
  // Choreography stays independent from the rival's outfit.
  const rivals = { AZUL: 'nova', KAI: 'jett', BEA: 'mika', REX: 'rook', SOL: 'vesper' };
  // Retain each rival's proportions from the gate to the catch. Changing
  // skeletons on takeoff used to make the taller rivals pop at touchdown.
  const build = id => builds[rivals[id] || id] || neutral;
  function pose(s, t = s.time || 0, nova = s.rider === 'nova', id = s.rider, out = {}) {
    if (!s.rider && rivals[s.name]) {
      id = rivals[s.name];
      nova = id === 'nova';
    }
    // All choreography is authored with the right foot at +X. Convert
    // transverse inputs once into that space. World steering never flips.
    const lead = s.stance === 'regular' ? -1 : 1;
    const carve = (s.carveLean || 0)*lead;
    const lean = (s.lean || 0)*lead + .13*carve,
      axis = s.edgeAxis == null ? lean : s.edgeAxis*lead,
      sidecut = s.sidecut == null ? lean : s.sidecut*lead,
      // Open the old hand fully before the opposite arm takes over.
      reach = (s.hand || 0) * (s.swapFrom ? smooth(Math.abs(s.swapAge-.08)/.074) : 1),
      tilt = s.balance || 0;
    const air = s.air ? 1 : 0,
      rail = s.grindPose ?? Number(!!s.rail);
    const phase = s.airLength ? clamp((s.air || 0) / s.airLength) : 0.5;
    const floating = air * sin(PI * phase);
    const left = air && s.airLength ? Math.max(0, s.airLength - s.air) : 0;
    // Drive compression, the pop and the catch from the terrain and the
    // simulation clock. A long flight should not slow down a knee extension.
    const preload = !air && !rail && !s.down ? smooth((s.h || 0) / 1.62) : 0;
    const push = air && s.airLength ? 1 - smooth(s.air / 0.19) : 0;
    const spring = air && s.airLength ? sin(PI * clamp(s.air / 0.37)) ** 2 : 0;
    const brace = air && s.airLength ? 1 - smooth(left / 0.29) : 0;
    const open = air * smooth((phase - 0.62) / 0.29) * (1 - brace);
    const tweak = smooth(s.tweak || 0);
    const folded = s.windup || 0;
    const u = releaseCatch(clamp(s.special || 0));
    const kick = sin(u * PI);
    const turn = (s.edgeChange || 0)*lead,
      speed = s.tuck ?? Number(!!s.boost);
    const crash = s.down ? sin((PI * s.down) / 0.82) : 0;
    const bend = (s.squat || 0) * (0.7 + 0.46 * (s.powder || 0));
    const dance = s.reduced || s.down || air ? 0 :
      (s.finish ? 1 : s.expression || 1) * sin(PI * clamp((s.salute || 0) / .74)) ** (s.expression === 1 ? 1.25 : 2);
    const grip = s.swapFrom && s.swapAge < 0.08 ? s.swapFrom : s.grabType;
    const side = grip === 'NOSE' || grip === 'MELON' ? 1 : -1;
    const tip = grip === 'NOSE' || grip === 'TAIL';
    const wave = s.reduced ? 0 : sin(t * 6.6);
    const variation = s.gear?.variation ?? s.variation;
    // Time-warp the windup and catch while keeping both feet planted at the ends.
    const accentTime = id === 'jett' ? .054 : id === 'rook' ? -.049 : id === 'mika' ? .043 :
      id === 'riff' ? .032 : id === 'vesper' ? -.022 : id === 'zen' ? -.036 : id === 'cosmo' ? .061 : 0;
    const rotorMove = id === 'jett' && !s.superMove && variation !== 1;
    const beat = rotorMove ? u : u + accentTime * sin(2 * PI * u);
    const move = s.superMove ? superPose(id, beat) : signature(id, beat, variation);
    const accent = accents[id] || accents.nova;
    // Leave takeoff and recovery untouched, including a late emergency release.
    const hold = smooth((u-.14)/.22)*(1-smooth((u-.62)/.24));
    const planted = id === 'cosmo' && (s.superMove || variation === 1);
    const extension = planted ? 0 : hold * (s.superMove ? 1 : .79);
    const whip = hold * Math.sin(2*PI*(u-.07));
    if (move !== rest && hold && id !== 'zen') {
      if (id === 'nova') { move.x += .51*whip; move.bank -= .39*hold; }
      if (id === 'jett' && (s.superMove || variation === 1)) { move.z -= .32*hold; move.rz += .82*whip; }
      if (id === 'mika' && (s.superMove || variation !== 1)) { move.rz += .81*whip; move.y -= .21*hold; move.z -= .31*hold; }
      if (id === 'rook') { move.rx += .6*hold; move.bank -= .52*whip; }
      if (id === 'vesper') move.bank += .61*hold;
    }
    const poseBeat = s.superMove ? kick * kick : 0;
    const lotus = id === 'zen' ? Math.max(0, -move.spread * 2) : 0;
    // Ease into the rider's extended apex pose, then return to the deck
    // before the stick can start another grab. Never mutate the rest pose.
    if (!s.superMove && s.bigAir && move !== rest) {
      const peak = kick * kick;
      if (variation === 1) {
        if (id === 'nova') { move.rx = -0.43 * peak; move.spread += 0.28 * peak; }
        if (id === 'jett') { move.rz += 0.51 * peak; move.lift += 0.21 * peak; }
        if (id === 'mika') move.flip += 0.51 * peak;
        if (id === 'rook') move.bank -= 0.49 * peak;
        if (id === 'riff') { move.spread += .16 * peak; move.ry = -.54 * peak; }
        if (id === 'vesper') { move.z -= 0.28 * peak; move.ry -= 0.67 * peak; }
      } else if (id === 'nova') { move.y -= 0.17 * peak; move.spread += 0.16 * peak; move.rz -= 0.32 * peak; }
      else if (id === 'jett') move.lift += .035*peak;
      else if (id === 'mika') { move.spread = 0.21 * peak; move.lift = 0.18 * peak; move.bank -= 0.31 * Math.sin(2 * PI * u) * peak; }
      else if (id === 'rook') { move.lift = 0.34 * peak; move.spread = -0.14 * peak; move.flip -= 0.38 * peak; }
      else if (id === 'riff') move.bank -= .28 * peak;
      else if (id === 'vesper') { move.x *= 1.18; move.rx += 0.68 * peak; move.z -= 0.26 * peak; }
    }
    const attack =
      id === 'rook'
        ? 0.085 + 0.22 * kick
        : id === 'jett'
          ? 0.05 + 0.12 * kick
          : id === 'mika'
            ? 0.04 + 0.08 * kick
            : 0;
    const coil = s.cork ? sin(PI * s.cork) ** 2 : 0;
    const offAxis = coil * (s.corkDir || 1);
    const load = Math.max(preload, push);
    const counter = side * tweak;
    const edge = s.edgeLoad || 0,
      brake = s.braking || 0;
    // On snow a press shifts weight behind the rear foot. Lateral load
    // drives the knees first, then the hips and shoulders follow the edge.
    const transfer = air ? Math.max(push, brace) : 1;
    const press = transfer * (1 - rail) * Math.max(0, -tilt);
    const set = transfer * (1 - rail) * (s.edgeLoad || 0) * lean;
    const stance = carving[id] || carving.nova;
    // Edge pressure builds before the board reaches its lateral speed.
    // Carry the last bit of weight through the pop, relax it for the grab.
    const drive = (s.reduced ? 0 : (1 - rail) * (1 - dance) * transfer) *
      smooth(((s.v || 0) - 6) / 21);
    const arc = drive * Math.max(-1, Math.min(1, .7 * carve + .3 * lean));
    const pressure = arc * arc;
    const contact = (1-rail)*transfer*smooth(((s.v||0)-6)/21);
    const skid = (s.ice || 0)*contact*lean;
    const shiftEdge = turn*drive*(1-.45*(s.ice||0));
    const railSet = rail * tilt;
    // Pressure moves from the knees to the pelvis to the shoulders. During
    // a reversal the trailing hand still follows the previous arc.
    const flow = drive * (1 - reach) * (1 - folded);
    const change = flow * (axis - carve);
    const weight = flow * (.5 * lean + .32 * carve + .18 * axis);
    const wallFlex = flow * (s.wallLoad || 0);
    const flex = .24*wallFlex + flow * (.26 * edge + .24 * brake + .20 * speed + .3 * (s.compression || 0));
    const settle = flow * (1 - .4 * speed);
    // The edge unweights first, followed by extension of the legs.
    // Compress into a linked rotation then open before the landing.
    const rebound = flow * Math.sin(PI*clamp((s.rebound || 0)/.26))**2;
    // The board sets first. Load the outside knee and let the shoulders
    // settle later. All pulses use simulation time so a hitch cannot prolong them.
    const bite = flow * edge * carve;
    const release = Math.min(1,Math.abs(change));
    // A planted turn compresses the legs and trails the inside glove.
    // Release the hand before crossing flat or reaching for a grab.
    const edgeHold=flow*(s.sidecut || 0)*lead*(1-release)*smooth(Math.abs(arc));
    const tuckIn=flow*(s.approach || 0);
    // On a straight, trail the elbows and lower the shoulders into the wind.
    // Open the leading arm back up for balance as pressure builds on an edge.
    const sprint = flow * (s.boostFlow || 0) * speed * (1 - .8*brake) * (1 - Math.min(1,pressure));
    // As the rider releases one edge, lead the board with the head and
    // unwind the shoulders through flat. Preserve loaded grab targets.
    const look = flow * (axis - sidecut) * (1-brake);
    const switchWeight = Math.min(1,Math.abs(look));
    const impactAge = s.landingTime >= 0 ? s.time - s.landingTime : -1;
    const settleHit = impactAge > 0 ? flow*(s.powder||0)*sin(PI*clamp(impactAge/.32))**2 : 0;
    // Bindings stay pinned. Lead with the nose, sink the hips into a
    // blunt, then unwind the shoulders across the steel for Crossbow.
    const blunt = (s.grindEdge || 0)*rail;
    const cross = (s.grindCross || 0)*rail;
    out.blunt=blunt;
    out.cross=cross;
    const catchRail = s.reduced ? 0 : rail*sin(PI*clamp((s.railTime||0)/.22))**2;
    const spinLoad = air * Math.sin(PI*clamp(s.roll || 0))**2 * (1-reach) * (1-brace);
    const dip =
      .043*sprint - .033*switchWeight + .074*Math.abs(edgeHold)+.048*tuckIn+.041*Math.abs(bite) - .036*release + .058*catchRail + .038*settleHit +
      .093*wallFlex + .086*spinLoad - .082*rebound +
      stance.drop * pressure +
      poseBeat * (id === 'rook' ? .15 : id === 'jett' ? .1 : -.055) +
      .14 * load - 0.067 * spring + 0.105 * brace + 0.14 * coil +
      0.087 * edge + .098 * press +
      0.125 * brake +
      0.046 * (s.looseSnow || 0) +
      attack +
      (s.compression || 0) * 0.084 +
      0.21 * folded +
      0.22 * bend +
      0.26 * reach +
      0.07 * floating +
      (nova ? 0.092 : 0.189) * speed +
      0.07 * rail + .068*blunt + .035*cross +
      0.15 * crash +
      0.05 * open;
    const fit = build(id);
    // Round off the bottom of the squat rather than locking the hips at
    // a hard minimum during heavy compression.
    const height = .88 - dip + .014 * wave - .024 * settle - .026 * flex;
    const restHeight = .46 + .5 * (height - .46 + Math.hypot(height - .46, .048));
    const top = .16 + (restHeight - .16) * (1 + (fit.legs - 1) * (1 - .65*reach));
    const hips = .048*edgeHold+.037*bite - .046*weight + .038*change + .18*railSet + .049*shiftEdge - .053*skid + .082 * arc + (0.14 + 0.075 * edge) * lean + 0.21 * tilt - .07 * press + (tip ? 0.18 : 0.07) * side * reach + 0.04 * turn + 0.12 * counter;
    const pitch =
      -.078*sprint + .26 * lotus -0.25 * (s.coilY || 0) + 0.22 * brake - 0.15 - 0.83 * (0.88 - restHeight) - 0.43 * reach - 0.28 * speed - 0.12 * folded + 0.15 * dance;
    const twist =
      .17*change - .065*bite - .15*weight + .10*settle + stance.counter * (drive * turn - arc) + .31 * lotus + poseBeat * (id === 'riff' ? -.54 : id === 'vesper' ? .64 : id === 'mika' ? -.35 : .25) +
      -0.51 * lead * (s.coilX || 0) + 0.54 * offAxis + 0.23 * counter +
      (id === 'vesper' ? 0.38 : id === 'mika' ? -0.21 : 0) +
      (id === 'jett' ? 0.65 * kick : 0) +
      (id === 'riff' ? -.23 + .35 * kick : 0) +
      -0.22 +
      (nova ? 0.37 : -0.18) * dance +
      (nova ? 0.15 : -0.17) * floating +
      -.085*look + .19*spinLoad*(s.spinDir || 0) + .083*rebound*lean - .32*railSet + accent.twist*hold + .12*shiftEdge + .29 * lean - .19 * set + .15 * press +
      0.2 * turn +
      0.42 * folded -
      0.32 * rail +
      0.47 * side * reach;
    const roll =
      -.093*edgeHold + accent.dip*hold - .074*bite + .046*change - .12*shiftEdge - .084 * arc + (id === 'mika' ? -0.22 * kick - 0.18 * lean : 0) +
      (nova ? -0.41 : -0.28) * lean * fit.lean -
      0.27 * tilt -
      (tip ? 0.47 : 0.32) * side * reach - 0.08 * counter -
      0.1 * turn;
    const shift = .043 + .08 * speed + .085 * folded + .075 * set + .038*flex - .05*weight;
    // Let the nose set the line before the torso catches it. On a speed
    // check the deck comes across the fall line. Keep rail and grab axes
    // separate so airborne yaw never changes the scored rotation.
    const heading = s.noseAngle == null ? lean*.55 : s.noseAngle*lead;
    const align = smooth(((s.v || 0)-5)/19)*(1-rail)*(1-floating);
    const boardYaw =
      .76 + align*(.56+.07*tuckIn) - heading*(1-rail) + .12*skid +
      (.36-.17*align)*speed + .25*press - .56*counter - .23*offAxis -
      (.47+.27*align)*brake - .72*rail +
      0.25 * floating * (nova ? 1 : -1) +
      0.19 * folded;
    const bank =
      -1.05 * offAxis - 0.32 * counter - (s.sky && s.lane ? 0.19 * s.lane * clamp(Math.abs(s.vx || 0) / 10) : 0) +
      -.135*edgeHold+.082*skid - (.24 + .108 * edge + .068*edge*edge) * lean -
      0.24 * tilt -
      0.51 * side * reach +
      0.29 * kick +
      0.14 * floating * (nova ? 1 : -1) +
      0.8 * crash;
    const head = -.17*look - .14*change + .083*bite - .105 * arc -0.74 - .32 * speed + .21 * set - .21 * press - 0.29 * counter - 0.14 * offAxis - 0.28 * lean - 0.35 * turn + 0.38 * side * reach + 0.3 * dance;
    // Each rig owns one output, so an entire pack can change edges or
    // land together without creating a new object for every pose.
    out.id = id;
    out.lead = lead;
    out.orbit = rotorMove ? windowAt(u,.075,.32,.68,.925) : 0;
    out.clock = t;
    out.celebrate = s.celebrate;
    out.variation = variation;
    out.fit = fit;
    out.arc = arc;
    out.edgeHold=edgeHold;
    out.accent = accent;
    out.extension = extension;
    out.shiftEdge = shiftEdge;
    out.weight = weight;
    out.change = change;
    out.flex = flex;
    out.settle = settle;
    out.follow = .11*bite - .12*change;
    out.absorb = .095*settleHit + .088*catchRail;
    out.reachBias = pressure * stance.reach;
    out.lotus = lotus;
    out.meditation = id === 'zen' ? s.meditation || dance : 0;
    out.superMove = !!s.superMove;
    out.phase = u;
    out.load = load;
    out.spring = spring;
    out.brace = brace;
    out.counter = counter;
    out.coil = coil;
    out.move = move;
    out.top = top;
    out.look = look;
    out.hips = hips + .118*blunt - .19*cross;
    out.pitch = pitch + .14*blunt + .12*cross;
    out.twist = twist - .39*blunt + .92*cross - .31*align + .23*heading;
    out.roll = roll - .14*blunt + .34*cross;
    out.shift = shift;
    out.boardYaw = boardYaw + .69*blunt - 1.67*cross;
    // Positive rotation about the nose rolls the upper body onto
    // the new edge. Let the rider unbank through the pop.
    const rideBank = (.23 + .13*edge)*lean + .092*edgeHold - .095*skid - .24*tilt;
    out.bank = mix(bank,rideBank,contact);
    out.head = head - .07*align + .45*heading;
    out.grip = grip;
    out.lean = lean;
    out.rail = rail;
    out.speed = speed;
    out.sprint = sprint;
    out.kick = kick;
    out.tilt = tilt;
    out.air = air;
    out.crash = crash;
    out.turn = turn;
    out.reach = reach;
    out.folded = folded;
    out.wave = wave;
    out.floating = floating;
    out.open = open;
    out.dance = dance;
    out.bend = bend;
    out.nova = nova;
    finishPose(out, s);
    // Plant the lower spine relative to the bindings. Keep enough
    // freedom above the waist to counter-rotate through edge changes.
    const plant = out.contact ? 0 : transfer*(1-kick)*(1-reach)*(1-Math.abs(crash));
    const loadPulse = !s.reduced && impactAge > 0 && impactAge < .27
      ? sin(PI*impactAge/.27)**2 * plant : 0;
    out.planted = plant;
    out.hips += plant*(.267*Math.tanh(out.hips/.267)-out.hips);
    out.top -= .036*loadPulse;
    out.shift += .022*loadPulse;
    out.pitch -= .043*loadPulse;
    out.hipYaw = out.twist*(1-.67*plant) + .056*plant*weight;
    out.hipRoll = out.roll*(1-.68*plant) - .047*plant*change;
    out.armScale = 1-(1-fit.arm)*plant;
    out.boardYaw *= lead;
    return out;
  }

  // Stagger pelvis, chest and gaze. Use the simulation clock for every
  // accent so an instant replay can seek straight to any contact pose.
  function finishPose(p, s) {
    const u = p.phase;
    p.arch = !u && p.air ? smooth(s.arch || 0) : 0;
    p.worm = p.disco = p.point = p.wavePhase = 0;
    p.rotor = p.pivot = p.clutch = p.fan = 0;
    const hold = !u && p.air ? s.stunt || 0 : 0;
    // A held pose keeps travelling through the apex. Key the secondary
    // movement to flight time so scrubbing a ghost reproduces the pose.
    p.sweep = !hold || s.reduced ? 0 : sin(4.4*s.air + .6 + p.accent.twist);
    p.back = smooth(Math.max(0,hold));
    p.free = smooth(Math.max(0,-hold));
    p.showBoard = !!s.showBoard;
    p.contact = !!(p.back || p.free || p.showBoard);
    if (p.contact) {
      const m = p.move = p.holdMove ??= { ...rest };
      if (p.showBoard) {
        // Present the printed base to the camera. Feet stay on the podium.
        const sway = sin(p.clock*1.85);
        m.x = -.81; m.y = s.deckSpan || 1; m.z = -.16;
        m.rx = 0; m.ry = PI/2 + .085*sway; m.rz = PI/2;
        p.hips = .025*sway;
        p.bank = p.tilt = p.boardYaw = 0;
        p.twist = -.09 + .06*sway;
        p.head = .09 + .18*sin(p.clock*1.17);
        p.pitch = -.04 + .03*sway;
        p.top += .018*sway;
      } else {
        const a = p.back, b = p.free, w = a+b;
        // Backdraft folds both heels behind the rider. On Kickout the
        // nose binding carries the deck as the opposite boot scissors out.
        m.x = -.045*b; m.y = .57*a + .32*b; m.z = .355*a + .045*b;
        m.rx = 1.14*a + .57*b + .064*w*p.sweep;
        m.ry = 0;
        m.rz = .07*a - .69*b + .083*w*p.sweep;
        p.top = mix(p.top, a ? .63 : .84, w);
        p.twist = mix(p.twist, a ? -.10 : .38, w);
        p.pitch = mix(p.pitch, a ? -.91 : -.27, w);
        p.shift = mix(p.shift, -.065, w);
        p.head = mix(p.head, a ? -.56 : -.38, w);
        p.bank = mix(p.bank, (a ? -.24 : .19) + .072*p.sweep, w);
        p.boardYaw = mix(p.boardYaw, a ? .34 : -.48, w);
      }
      return;
    }
    if (p.arch) {
      const a = p.arch;
      const board = p.archMove ??= { ...rest };
      board.rx = 1.24*a;
      board.z = .51*a;
      board.y = .555*a;
      p.move = board;
      p.top = mix(p.top, .59, a);
      p.pitch = mix(p.pitch, -.97, a);
      p.twist = mix(p.twist, -.14, a);
      p.shift = mix(p.shift, -.065, a);
      p.head = mix(p.head, -.58, a);
    }
    if (!u || u >= 1) return;
    const w = smooth(u/.225) * (1-smooth((u-.735)/.25));
    if (p.id === 'cosmo' && p.superMove) {
      const t = (u-.20)*PI*6.9;
      p.worm = w;
      p.wavePhase = t;
      p.top = mix(p.top, .413+.126*sin(t), w);
      p.hips = mix(p.hips, -.062+.048*sin(t-.74), w);
      p.shift *= 1-w;
      p.roll *= 1-w;
      p.twist = mix(p.twist, -PI/2, w);
      p.pitch = mix(p.pitch, -1.38+.33*sin(t+1.28), w);
      p.head = mix(p.head, .15*sin(t+1.82), w);
      p.boardYaw = mix(p.boardYaw, .24, w);
      p.bank *= 1-w;
    } else if (p.id === 'cosmo' && p.variation === 1) {
      const beat = (u-.25)*PI*5.5;
      p.disco = w;
      p.point = smooth(.5+.5*Math.cos(beat));
      p.hips = mix(p.hips, -.135*Math.cos(beat-.32), w);
      p.top = mix(p.top, .738+.062*sin(beat+.66), w);
      p.twist = mix(p.twist, .32*sin(beat), w);
      p.pitch = mix(p.pitch, .04-.16*(1-p.point), w);
      p.head = mix(p.head, -.45*Math.cos(beat+.34), w);
      p.roll = mix(p.roll, .225*Math.cos(beat-.55), w);
      p.boardYaw = mix(p.boardYaw, .20, w);
      p.bank *= 1-w;
    } else {
      const a = p.accent;
      const sync = (u-.08*a.twist)*PI*2;
      const sweep = w * sin(sync);
      p.hips += .105*a.scissor*sweep;
      p.roll -= .38*a.dip*sweep;
      p.twist += .37*a.twist*w*sin(sync-.46);
      p.top += (.035 + .062*a.knee)*w*sin(sync-.68);
      p.head -= (.095+.24*a.reach)*w*sin(sync+.74);
      airborneAccent(p, u);
    }
  }
  // Choreograph contact in board space after the shared torso windup.
  // All targets are functions of phase, including during replay seeks.
  function airborneAccent(p, u) {
    const m = p.move, alt = p.variation === 1;
    if (p.id === 'jett' && !alt && !p.superMove) {
      const t = p.rotor = windowAt(u,.16,.32,.68,.84);
      p.top = mix(p.top,1.01,t);
      p.hips *= 1-t;
      p.pitch *= 1-t;
      p.roll *= 1-t;
      p.twist = mix(p.twist,-.24,t);
      p.head = mix(p.head,-.36,t);
    } else if (p.id === 'mika' && alt && !p.superMove) {
      // The deck swivels about the front binding. Translation cancels
      // rotation of that point so the boot never orbits the ankle.
      const t = p.pivot = windowAt(u,.06,.34,.65,.97);
      m.ry = -1.86*t;
      m.rz = .74*t;
      m.rx = -.33*t;
      const anchor = deckPoint(m,p.fit.stance,.138,0,p.anchor ??= []);
      m.x = p.fit.stance-anchor[0];
      m.y = .138+.24*t-anchor[1];
      m.z = -.08*t-anchor[2];
      p.twist -= .68*t;
    } else if (p.id === 'rook' && (p.superMove || !alt)) {
      // Pull the deck into the tuck, then stamp it away for the catch.
      const t = p.clutch = p.superMove ? windowAt(u,.22,.38,.57,.73) : windowAt(u,.12,.31,.48,.66);
      m.y = mix(m.y,.41,t);
      m.z = mix(m.z,-.11,t);
      m.rx *= 1-t;
      p.top = mix(p.top,.73,t);
      p.roll *= 1-t;
      p.pitch = mix(p.pitch,-.33,t);
      p.twist *= 1-t;
    } else if (p.id === 'nova' && p.superMove) {
      p.fan = windowAt(u,.09,.28,.72,.94)*sin(2*PI*u);
      p.twist += .48*p.fan;
    }
  }

  // The race rig supplies one persistent XYZ buffer per arm. Preview and
  // Classic callers can still ask for a fresh point to rotate independently.
  function blendArm(hand, weight, x, y, z) {
    hand[0] = mix(hand[0], x, weight);
    hand[1] = mix(hand[1], y, weight);
    hand[2] = mix(hand[2], z, weight);
    return hand;
  }
  function arm(p, d, hand = [0, 0, 0]) {
    const {
      top,
      hips,
      lean,
      tilt,
      turn,
      folded,
      reach,
      grip,
      nova,
      speed,
      rail,
      dance,
      open,
      floating,
      kick,
      wave
    } = p;
    const lead = d === (nova ? 1 : -1);
    // Nova opens into a two-arm salute. Dom punches twice from a low tuck.
    const pump = p.id === 'mika' ? dance * (lead ? .96 : -.24)
      : p.id === 'cosmo' ? dance * (lead ? -.38 : 1.22)
      : p.id === 'rook' ? dance * .76
      : p.id === 'vesper' ? dance * (lead ? -.22 : 1.04)
      : p.id === 'riff' ? dance * (lead ? .8 : .38 + .6 * wave)
      : nova
      ? dance * (lead ? 1 : 0.88)
      : lead
        ? dance * (0.55 + 0.45 * Math.cos(dance * 2 * Math.PI))
        : 0;
    const swing = lead ? 1 : -1;
    const reachOut = (p.id === 'vesper' ? .16 : p.id === 'rook' ? -.26 : p.id === 'riff' ? -.13 : 0) * dance;
    const flare = rail * (0.06 * wave - 0.28 * tilt) - 0.34 * lean - 0.15 * turn;
    hand[0] =
      hips + d * (0.79 + reachOut + 0.09 * rail + 0.12 * open - 0.34 * speed - 0.16 * folded - 0.16 * pump - 0.1 * kick);
    hand[1] = top +
        0.09 +
        d * flare +
        0.17 * swing +
        (nova ? 0.32 : 0.055) * floating +
        0.19 * open +
        0.44 * kick +
        0.71 * pump -
        0.13 * speed -
        0.18 * folded -
        0.16 * p.bend;
    hand[2] = 0.09 + d * 0.14 + 0.41 * speed + 0.24 * folded - 0.23 * turn + 0.24 * swing * floating;
    hand[1] += .26 * d * Math.max(0, -tilt) * (1 - rail) + 0.25 * p.spring - 0.14 * p.load + 0.14 * p.brace;
    hand[2] += 0.31 * p.load - 0.18 * p.spring;
    // Drop the inside glove and sweep the trailing hand through the edge
    // change. The grab blend below retains final control of contact.
    hand[0] += d * (p.reachBias - .055*p.sprint);
    hand[2] += (lead ? .052 : .13)*p.sprint;
    hand[1] -= .22 * Math.max(0, d * p.arc) + d*.11*p.shiftEdge;
    hand[2] += .115 * d * p.arc;
    hand[1] -= .32 * d * rail * tilt;
    hand[2] += .23 * d * rail * tilt;
    hand[1] += d * (.32*p.blunt - .85*p.cross);
    hand[0] -= d * (.14*p.blunt + .13*p.cross);
    hand[2] += d * (.18*p.blunt - .57*p.cross);
    // Vary the reach of a neutral carve before blending to an absolute
    // grab or signature target. A short rider can still reach the same tip.
    hand[0] = hips + (hand[0] - hips) * (.5 + .5*p.fit.width);
    hand[1] += .28*(p.fit.height-1) - d*.16*turn*p.fit.lean;
    // Balance with a relaxed leading forearm as the inside knee loads.
    const follow = p.weight - .34 * p.change;
    hand[0] -= d * (.112 * p.settle + .038 * p.flex) + .065 * follow;
    hand[1] += (.072 - .083 * swing) * p.settle + d * (.17 * follow + .1 * p.change + .064 * p.look);
    hand[2] += (.06 - .17 * swing) * p.settle + .16 * d * follow - .08 * p.change;
    // One quiet wrist target for an edge, with the inside hand low.
    // Keep contact, rail and aerial targets independent of the carve.
    const quiet = (1-rail)*(1-kick)*(1-p.coil)*(1-Math.abs(p.crash));
    if (quiet > 0) blendArm(hand, quiet,
      hips + d*(.729-.206*speed-.066*folded+.113*floating+.04*open)+.036*p.weight,
      top+.012+.048*swing-d*(.137*p.arc+.055*turn)+.185*floating+
        .085*p.spring-.076*p.load+.066*open-.07*speed-.061*folded,
      p.shift-.071-.167*swing+.238*speed+.065*d*p.arc+.07*p.settle);
    const relax = quiet*p.planted*(1-dance);
    hand[0] -= d*(.073-.028*speed)*relax;
    hand[1] -= (.082-.04*speed+.035*d*p.change)*relax;
    hand[2] += (.054*d*p.weight-.034*p.change)*relax;
    const reachDown=Math.max(0,d*p.edgeHold)*quiet;
    hand[0]+=d*.092*reachDown;
    hand[1]-=.235*reachDown;
    hand[2]+=.185*reachDown;
    const grabber = d === (grip === 'NOSE' || grip === 'MELON' ? 1 : -1);
    if (grabber) {
      const tip = grip === 'NOSE' || grip === 'TAIL';
      if (reach) blendArm(hand, reach, d * (tip ? 0.82 : 0.49), 0.108, grip === 'MELON' ? 0.165 : -0.135);
    } else {
      // Counterbalance the hand on the rail or tip of the board.
      const extension = Math.abs(p.counter);
      hand[1] += p.accent.dip*reach;
      hand[0] += d * (p.accent.reach*reach + 0.34 * extension - 0.26 * p.coil);
      hand[1] += (nova ? 0.68 : 0.41) * reach + 0.20 * extension - 0.38 * p.coil;
      hand[2] += (grip === 'MELON' ? -0.52 : 0.23) * reach - d * 0.24 * extension;
    }
    // Relax the trailing wrist on release. Never perturb a contact target.
    if (!p.contact && !dance && !p.showBoard && !p.kick) {
      hand[1] += d*p.follow - p.absorb;
      hand[2] += p.follow*.68;
    }
    // A compact set of recognisable hand shapes. Victory holds the pose
    // across beats, while in-run emotes ease in and out of the same target.
    if (dance>0 || p.celebrate!=null) {
      const beat=p.celebrate ?? (.5+.5*wave);
      const amount=p.celebrate!=null ? 1 : dance;
      const gesture=(x,y,z)=>blendArm(hand,amount,hips+x,top+y,p.shift+z);
      switch (p.id) {
        case 'nova': gesture(d*(.42+.21*beat),.78+.2*beat,-.14); break;
        case 'mika': d>0 ? gesture(.53+.16*wave,.90+.07*beat,-.24) : gesture(-.23,.34,-.39); break;
        case 'jett': gesture(-d*(.11+.14*beat),.21+.12*d+.08*beat,-.435+.08*d); break;
        case 'rook': gesture(d*(.56+.08*beat),.53+.22*beat,-.24); break;
        case 'cosmo': d<0 ? gesture(-.56-.16*beat,.92,-.16) : gesture(.36,.01,-.19);break;
        case 'riff': d>0 ? gesture(.63,.43,-.42) : gesture(-.13,.09+.17*wave,-.48);break;
        case 'vesper': d>0 ? gesture(.28,.56+.14*beat,-.28) : gesture(-.35,.034,-.18);break;
        case 'zen': gesture(.064*d,.34+.072*beat,-.44);break;
      }
    }
    if (p.meditation) blendArm(hand, p.meditation, .07*d, top+.39, -.46);
    if (p.showBoard) {
      if (d < 0) return deckPoint(p.move, .16, .01, .156, hand);
      // Relax the free arm against the jacket between individual salutes.
      return blendArm(hand, 1-p.dance, hips+.393*p.fit.width, top-.17, -.16+.046*sin(p.clock*1.85));
    }
    if (p.free && d > 0) return blendArm(hand, p.free, .84, top+.56+.13*p.sweep, -.24);
    if (p.back || p.free) {
      const at = p.target ??= [0,0,0];
      deckPoint(p.move, p.back ? .53*d : -.72, .055, -.154, at);
      return blendArm(hand, p.back+p.free, at[0], at[1], at[2]);
    }
    if (p.arch) return blendArm(hand, p.arch, .51*d, top+.33+.19*d, -.83);
    if (p.id === 'cosmo' && p.variation === 1 && kick > 0 && !p.superMove) {
      if (d < 0) return blendArm(hand, p.disco, hips-.265, top+.04, -.18);
      const aim = p.point;
      return blendArm(hand, p.disco, hips-.22+.99*aim, top-.025+.997*aim,
        -.29-.20*sin(aim*PI));
    }
    if (p.rotor || p.clutch) {
      if (p.superMove) superArm(p,d,hand);
      else signatureArm(p,d,hand);
      if (p.rotor && d < 0) return blendArm(hand,p.rotor,-.8,top+.14+.08*sin(2*PI*p.phase),.18);
      const at = deckPoint(p.move, p.rotor ? 0 : .48*d,
        p.rotor ? -.063 : .046, p.rotor ? 0 : -.17, p.target ??= []);
      return blendArm(hand,p.rotor || p.clutch,at[0],at[1],at[2]);
    }
    if (p.superMove && kick > 0) return superArm(p, d, hand);
    return signatureArm(p,d,hand);
  }
  function signatureArm(p,d,hand) {
    const {kick,top,hips} = p;
    if (kick > 0) {
      const alt = p.variation === 1;
      switch (p.id) {
        case 'cosmo':
          return blendArm(hand, kick, d * (alt ? .79 : .42), top+.38+(alt ? -.43 : .61)*d, -.38);
        case 'zen':
          return alt ? blendArm(hand, kick, .86*d, top+.34+.4*d, -.32*d)
            : blendArm(hand, kick, .56*d, top+.12, -.46);
        case 'nova':
          return alt ? blendArm(hand, kick, d * .86, top + .37 - d * .52, .27 * d)
            : blendArm(hand, kick, d * .92, top + .82, -.16);
        case 'jett':
          return alt ? blendArm(hand, kick, d * .71, top + .46 + d * .18, -.48)
            : blendArm(hand, kick, d * .26, top + .33, -d * .68);
        case 'mika':
          return alt ? blendArm(hand, kick, d * .42, top + (d < 0 ? 1.15 : -.38), -d * .24)
            : blendArm(hand, kick, d * .52, top + (d > 0 ? 1.15 : -.29), d * .19);
        case 'rook':
          return alt ? blendArm(hand, kick, d * .97, top + .34, .35)
            : blendArm(hand, kick, d * .33, top + .65 - 1.12 * clamp((-p.move.flip / (2 * PI) - .45) * 3), -.42);
        case 'riff': {
          if (alt) return blendArm(hand, kick, d * .87, top + .27 - .46*d, -.39);
          const grip = smooth((kick - .75) / .21);
          const strum = d < 0 ? .12 * sin(10 * PI * p.phase) : 0;
          const x = d > 0 ? .44 : -.29;
          return blendArm(hand, grip, x, p.move.y + x * Math.tan(.51) + strum, -.63);
        }
        case 'vesper':
          return alt ? blendArm(hand, kick, d * .73, top + .42 - d * .54 * Math.cos(p.move.rz), -.25)
            : blendArm(hand, kick, d * .92, top + .28 + d * .63 * Math.cos(p.move.rz), .13);
      }
    }
    return hand;
  }
  // Frame-rate independent history. Two tip samples per entry, reused
  // by both the screen-space and world-space ribbon renderers.
  // Tip colours and edge profiles are independent of a rider's cosmetic kit.
  const trails = {
    nova: ['#10edff', '#ff3585', 1],
    jett: ['#ff5217', '#ffe341', 0.91],
    mika: ['#20ffbc', '#ebff2e', 0.84],
    rook: ['#ffac12', '#ffede0', 1.36],
    cosmo: ['#ff1e91', '#bcff15', 1.14],
    zen: ['#16ffe9', '#ffb444', 1.09],
    riff: ['#ff1237', '#fff6d2', 1.27],
    vesper: ['#983cff', '#ff6cff', 1.08]
  };
  function riderTrail(s, out = {}, rival = false) {
    const special = s.signature || s.special > 0;
    out.charged = !rival && s.superPower >= 100;
    const hold = Math.abs(s.stunt || 0);
    const pulse = s.iceTime && !s.air ? clamp(1-(s.time-s.iceAt)/.48) : 0;
    out.burst = pulse;
    out.glint = s.iceStamp === 3 ? '#ffdc4a' : s.iceStamp === 2 ? '#df88ff' : '#77faff';
    const power = out.charged || special || s.celebration > 0 ? 1 : Math.max(clamp((s.stylePower || 0) / 100),.86*hold,pulse);
    const trick = s.air && (hold || special || s.hand > 0.04 || s.cork || s.spin || s.flip);
    const carving = !s.air && Math.abs(s.carveLean) > 0.37 && power >= 0.5;
    out.active = !s.reduced && !s.down && !!(out.charged || pulse || trick || carving || s.celebration > 0 || (s.rail && s.press));
    out.rider = s.rider || rivals[s.name] || 'nova';
    out.colors = trails[out.rider] || trails.nova;
    out.duration = 0.135 + 0.175 * power + .052 * hold;
    out.width = (0.038 + 0.052 * power) * out.colors[2] * (carving ? 0.71 : 1);
    out.width *= 1 + .38*hold + .52*pulse;
    if (out.charged) {
      out.duration = .40;
      out.width *= 1.32 + .145 * sin(7*(s.time || 0));
    }
    if (s.superMove) out.width *= 1 + .58 * sin(PI * s.special) ** 2;
    out.power = power;
    out.length = 0.97 + 1.52 * power;
    // Give nearby rivals a shorter, single-colour edge on each tip. Keep
    // silhouettes and landing lanes visible in a crowded jump.
    if (rival) {
      out.active = out.active && !!s.air;
      out.duration *= 0.59;
      out.width *= 0.68;
      out.length *= 0.65;
    }
    return out.active;
  }
  function pulse(line, fade, tip) {
    const u = 1 - fade;
    if (line.rider === 'jett') return u % 0.27 < 0.19 ? 1 : 0.16;
    if (line.rider === 'mika') return 0.71 + 0.29 * sin(u * 29 + tip * PI);
    if (line.rider === 'vesper') return 0.6 + 0.4 * sin(u * 13 + tip * PI);
    if (line.rider === 'cosmo') return .66 + .32 * sin(24*u + tip*PI);
    if (line.rider === 'zen') return .7 + .29 * sin(11*u + tip*PI);
    if (line.rider === 'riff') return .34 + .72 * Math.abs(sin(22 * u + tip * 1.6));
    if (line.rider === 'rook') return 1.18 - u * 0.33;
    return 1 - 0.8 * u * u;
  }

  // A short, tapered pressure wake under the board, separate from the
  // coloured trick tips. Both cameras use the same reserve and slip signal.
  function boostTrail(s, out) {
    const flow = s.boostFlow ?? Number(!!s.boost);
    if (s.reduced || s.flyover || s.down || s.finish || flow < .035 || s.v < 3) return false;
    const free = Math.max(s.rush || 0,s.surge || 0);
    const speed = smooth((s.v - 10) / 34);
    const fuel = free ? clamp(free / 1.5) : clamp((s.charge || 0) / 100);
    out.tint = free ? '#03d9ff' : '#ffac12';
    out.width = (.142 + .082 * fuel) * flow;
    out.length = (1.08 + 1.72 * speed + .56 * fuel) * flow;
    out.slip = Math.max(-.52, Math.min(.52, (s.vx || 0) / Math.max(12,s.v)));
    out.bend = (s.carveLean || 0) * .23;
    out.opacity = flow * (.435 + .115 * fuel) * (s.air || s.rail ? .46 : 1);
    return true;
  }
  const trailSamples = 48;
  function ribbons(capacity = trailSamples, hz = 145) {
    const points = Array.from({ length: capacity }, () => ({ a: {}, b: {} }));
    let count = 0,
      cursor = 0,
      previous = -Infinity;
    function record(time, active, a, b, draw, duration = 0.2) {
      if (!active || time < previous || time - previous > 0.15) count = 0;
      if (!active) return;
      if (!count || time - previous >= 1 / hz) {
        cursor = (cursor + 1) % points.length;
        const p = points[cursor];
        p.time = previous = time;
        Object.assign(p.a, a);
        Object.assign(p.b, b);
        count = Math.min(points.length, count + 1);
      }
      let last = points[cursor];
      for (let i = 1; i < count; i++) {
        const next = points[(cursor + points.length - i) % points.length];
        const fade = 1 - (time - next.time) / duration;
        if (fade <= 0) break;
        draw(last, next, fade, 1 - (time - last.time) / duration);
        last = next;
      }
    }
    return record;
  }
  function smooth(value) {
    const u = clamp(value);
    return u * u * (3 - 2 * u);
  }
  // Both cameras orbit a little to the outside of the turn. Use the
  // existing fixed-step carve damper so the lead coasts to zero in flight.
  function lookAhead(s) {
    if (s.reduced || s.flyover) return 0;
    return (.064 * (s.carveLean || 0) + .026*(s.sidecut || 0)) * (1-.38*(s.wallLoad||0)) * smooth(((s.v || 0) - 8) / 25);
  }
  // One phase clock for both cameras. Zoom into the pose on the way up,
  // then open the view toward the snow before the player has to steer.
  function flight(s, out) {
    const phase = !s.reduced && s.air && s.airLength ? s.air / s.airLength : 0;
    // Keep the landing in sight as an airborne board catches a high wire.
    // Fade with height on the cable, without a hard cut on the transfer tick.
    const rail = !s.reduced && s.rail?.airOnly ? smooth((s.h - 2) / 11) : 0;
    const high = rail || smooth((s.h - 2) / 11) * smooth(phase / 0.28) * smooth((1 - phase) / 0.21);
    const down = rail ? 1 : smooth((phase - 0.41) / 0.37);
    out.frame = smooth(phase/.36)*smooth((1-phase)/.42)*
      smooth(((s.airLength||0)-1)/.63)*(1-high);
    out.high = high;
    out.close = high * (1 - down);
    out.dive = high * down;
    out.sweep = out.close * smooth((phase - 0.11) / 0.34);
  }
  function plunge(s, flight) {
    if (s.reduced) return 0;
    const cliff = smooth((s.h-10)/27) * (.48 * flight.high + .52 * flight.dive);
    // Ease into a steeper chase angle on the snow bypass too.
    const slope = smooth((-(s.grade || 0)-.24)/.68) * (1-smooth(s.h/6));
    return Math.max(cliff, slope);
  }
  // Presentation only. A spatial preview follows the chosen branch. Keep
  // the board at the live contact, damp only the lens and the viewing axes.
  function follow(old, target, dt, rate, limit) {
    if (dt < 0) return target;
    const d = (target-old)*(1-Math.exp(-rate*dt));
    return old+Math.max(-limit*dt, Math.min(limit*dt,d));
  }
  function chase(rig, ride, s, flight, sweep, angle, chute) {
    const z=s.z, x=s.x, age=s.time-rig.time;
    const still=s.reduced || s.flyover;
    const reset=still || rig.still || !(age>=0 && age<.22) || z<rig.z ||
      Math.abs(z-rig.z)>1+age*85 || rig.course!==s.course;
    const dt=reset ? -1 : age;
    rig.time=s.time;
    rig.z=z;
    rig.still=!!still;
    rig.course=s.course;
    const speed=still ? 0 : smooth(((s.v||0)-9)/24);
    const lift=smooth((s.h||0)/6);
    const lead=lift+(1-lift)*speed;
    const span=21+speed*8+flight.high*5;
    const ahead=z+span;
    const dx=sweep*(ride.bend(ahead)-ride.bend(z))+
      ride.offset(x,ahead)-ride.offset(x,z)+ride.spread(x,ahead)-ride.spread(x,z);
    const bend=Math.max(-.36,Math.min(.36,Math.atan(dx/span)-angle));
    const anticipation=still ? 0 : bend*lead*(.36+.64*flight.high);
    const grade=s.grade||0;
    const incline=still ? 0 : mix(grade,ride.grade(x,z+6+.22*(s.v||0)),
      .32*speed*(1-lift));
    const nose=(s.noseAngle||0)*speed*(1-lift);
    const bank=still ? 0 : (s.carveLean||0)*.024+(s.sidecut||0)*.018+.013*(s.lean||0)+.021*nose;
    // Orbit quickly through a cutback, but let the horizon and lens breathe
    // more slowly. A discontinuous recovery cannot throw the camera forward.
    rig.yaw=follow(rig.yaw,angle+anticipation+lookAhead(s)+.055*nose,dt,22,2.35);
    rig.bank=follow(rig.bank,bank,dt,13,.62);
    rig.lead=follow(rig.lead,still ? 0 : .32*nose+.48*anticipation,dt,16,1.8);
    rig.plunge=follow(rig.plunge,plunge(s,flight),dt,18,3.8);
    const power=still ? 0 : clamp(((s.v||0)-26)/14);
    const highlight=still || !s.signature ? 0 : sin(PI*s.special)**2;
    const slope=Math.max(-.24,Math.min(.24,incline));
    const vista=still ? 0 : Math.max(-1,Math.min(2.6,-12*incline))*(1-lift);
    const zoom=vista+3.2*chute+7*rig.plunge+6*power+2.6*clamp(s.surge||0)
      -3.2*highlight-2.2*flight.close+2*flight.dive;
    rig.lens=follow(rig.lens,still ? 0 : zoom,dt,11,29);
    const pitch=.315*rig.plunge+.074*lift+.052*flight.close+.25*flight.dive
      -.036*chute-(1-flight.high)*.42*slope+.068*(s.squat||0)*(1-(s.squat||0));
    rig.pitch=follow(rig.pitch,still ? 0 : pitch,dt,18,1.32);
    return rig;
  }

  // Both projections use positive-up coordinates here. At most five
  // previous riders can obstruct a label. Each step clears one forever.
  function placeLabel(boxes, count, x, y, w, h) {
    for (let step = 0; step < count; step++) {
      let next = y;
      for (let i = 0; i < count; i++) {
        const b = boxes[i];
        if (Math.abs(x-b.x) < w+b.w && Math.abs(y-b.y) < h+b.h)
          next = Math.max(next, b.y+b.h+h*1.05);
      }
      if (next === y) break;
      y = next;
    }
    const b = boxes[count] || (boxes[count] = {});
    b.x=x; b.y=y; b.w=w; b.h=h;
    return y;
  }
  // Contact-space cross section. The nose slews before the centre of mass
  // on a reversal. That slip fans out the tail while pressure cuts the edge.
  function cutSnow(s, q) {
    const load = clamp(s.edgeLoad || 0), brake = s.braking || 0;
    const loose = clamp((s.looseSnow || 0) + (s.powder || 0)*(s.squat || 0));
    const ice = clamp(s.ice || 0);
    const slip = (s.noseAngle || 0) - Math.atan2(s.vx || 0,Math.max(16,s.v || 0));
    const skid = clamp(Math.abs(slip)*1.8 + brake*.76);
    const angle = .59*(s.lean || 0)+.41*(s.sidecut || 0);
    q.bias = Math.max(-1,Math.min(1,angle*1.36 + slip*.48));
    q.tail = -.31*slip;
    q.w = .117 + .081*load + .219*skid + loose*.126;
    q.depth = (.68+.45*load+.19*loose)*(1-.76*ice);
    q.lip = (.009+.048*load+.039*loose+.028*skid)*(1-.92*ice);
    q.ejection = Math.min(1.48,load*.85+skid*.68+loose*.93+.24*Math.abs(s.edgeChange || 0)
      + .38*(s.compression || 0))*(1-.78*ice)*clamp((s.v || 0)/20);
    return q;
  }
  return { cutSnow, placeLabel, plunge, build, deckPoint, foot, rivalId: name => rivals[name], pose, arm, signature, superPose, ribbons, flight, chase, lookAhead, boostTrail, riderTrail, pulse, trailSamples };
})();
if (typeof module !== 'undefined') module.exports = Rhythm;
