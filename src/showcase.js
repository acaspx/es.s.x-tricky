// Menu-only photography. The frame loop calls these views only when visible.
// Both previews project geometry. Decals and avatar joints come from the race.
'use strict';
const Showcase = (() => {
  const playback = typeof module !== 'undefined' ? require('./run') : Run;
  const { sin, cos, PI, abs, min, max } = Math;
  const clamp = (n) => min(1, max(0, n));
  const smooth = (n) => {
    n = clamp(n);
    return n * n * (3 - 2 * n);
  };
  const ink = '#081837';
  function fill(c, points, color, edge = '') {
    c.beginPath();
    for (let i = 0; i < points.length; i++) {
      const [x, y] = points[i];
      if (i) c.lineTo(x, y);
      else c.moveTo(x, y);
    }
    c.closePath();
    c.fillStyle = color;
    c.fill();
    if (edge) {
      c.strokeStyle = edge;
      c.stroke();
    }
  }
  // Orthographic product camera rotating about the longitudinal axis. Split
  // the curved tip into strips so the actual top and base prints follow it.
  function board(c, art, gear, angle, tilt = 0, vertical = false) {
    const { width: w, height: h } = c.canvas;
    c.clearRect(0, 0, w, h);
    c.save();
    c.translate(w / 2, h / 2);
    c.rotate((vertical ? -PI / 2 : 0) + tilt);
    const scale = (vertical ? h : w) * 0.465;
    c.scale(scale * FieldPrint.span(FieldPrint.shape(gear.rider,gear.board)) * .983, scale);
    const ca = cos(angle),
      sa = sin(angle),
      yaw = 0.17 * sin(angle + 0.42);
    const project = (u, v, d) => [
      u * cos(yaw) + (d * ca - v * sa) * sin(yaw),
      v * ca + d * sa,
      (d * ca - v * sa) * cos(yaw) - u * sin(yaw)
    ];
    const face = ca >= 0,
      depth = face ? 0 : 0.024;
    const texture = face ? art.top : art.base;
    const profile = FieldPrint.profiles[FieldPrint.shape(gear.rider, gear.board)] || FieldPrint.profiles[0];
    const rows = profile.map(({ half, rise: y, x:u }) => {
      return [
        project(u, -half, -y),
        project(u, half, -y),
        project(u, half, 0.024 - y),
        project(u, -half, 0.024 - y)
      ];
    });
    for (const i of [0, 48]) fill(c, rows[i], '#243253');
    c.lineWidth = 0.005;
    for (let i = 0; i < 48; i++) {
      const a = rows[i],
        b = rows[i + 1];
      const k = sa > 0 ? 1 : 0;
      fill(c, [a[k], b[k], b[3 - k], a[3 - k]], i % 6 === 0 ? gear.deck : '#304567', ink);
    }
    // Render both sides with the lettering upright when the board is flipped.
    const top = face ? 0 : 2,
      bottom = face ? 1 : 3;
    if (abs(ca) > 0.001) {
      c.save();
      fill(c, [...rows.map((r) => r[top]), ...rows.map((r) => r[bottom]).reverse()], gear.deck, ink);
      c.clip();
      for (let i = 0; i < 48; i++) {
        const u = profile[i].x, v = profile[i+1].x;
        const a = project(u, face ? -.218 : .218, depth - profile[i].rise),
          b = project(v, face ? -.218 : .218, depth - profile[i+1].rise),
          d = project(u, face ? .218 : -.218, depth - profile[i].rise);
        c.save();
        c.transform(b[0] - a[0], b[1] - a[1], d[0] - a[0], d[1] - a[1], a[0], a[1]);
        c.drawImage(
          texture,
          (1+u)*texture.width*.5,
          0,
          (v-u)*texture.width*.5,
          texture.height,
          -0.022,
          0,
          1.044,
          1
        );
        c.restore();
      }
      const shine = c.createLinearGradient(-1, -0.12, 1, 0.12);
      const t = 0.49 + 0.28 * sin(angle);
      shine.addColorStop(0, '#0a194744');
      shine.addColorStop(t - 0.13, '#ffffff03');
      shine.addColorStop(t, '#edffff50');
      shine.addColorStop(t + 0.14, '#ffffff03');
      shine.addColorStop(1, '#1c37633d');
      c.fillStyle = shine;
      c.fillRect(-1.1, -0.44, 2.2, 0.88);
      c.restore();
    }
    c.restore();
  }
  function turntable(el, vertical, preferences) {
    const c = el.getContext('2d');
    const home = el.id === 'boardArt';
    let art,
      gear,
      angle = 0.28,
      target = angle,
      from = angle,
      start = 0,
      drag,
      dirty = true,
      last = -1;
    function rotate(next) {
      start = performance.now();
      from = angle;
      target = next;
      if (preferences.reduced) angle = target;
      dirty = true;
    }
    function flip() {
      rotate(Math.round(angle / PI) * PI + PI + 0.21);
    }
    function draw(now) {
      if (!gear || (!dirty && preferences.reduced) || (!dirty && now - last < 1000 / 30)) return;
      last = now;
      if (!drag && !preferences.reduced) angle = from + (target - from) * smooth((now - start) / 560);
      const sway = preferences.reduced || drag ? 0 : sin(now * 0.0015);
      // The shallower home crop keeps both tips visible as the deck rocks.
      const tilt = home ? -0.05 + 0.014 * sway : (vertical ? -0.06 : -0.085) + 0.028 * sway;
      board(c, art, gear, angle + sway * 0.25, tilt, vertical);
      dirty = false;
    }
    if (!vertical && !home)
      el.onpointerdown = (e) => {
        if (!e.isPrimary || e.button !== 0) return;
        el.setPointerCapture(e.pointerId);
        drag = {
          start: vertical ? e.clientX : e.clientY,
          angle,
          id: e.pointerId,
          dx: e.clientX,
          dy: e.clientY
        };
      };
    el.onpointermove = (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      const delta = vertical ? e.clientX - drag.start : e.clientY - drag.start + (e.clientX - drag.dx) * 0.65;
      from = target = angle = drag.angle + delta * 0.029;
      dirty = true;
    };
    el.onpointerup = (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      const tap = Math.hypot(e.clientX - drag.dx, e.clientY - drag.dy) < 6;
      drag = null;
      if (tap) flip();
      else if (abs(cos(angle)) < 0.25) rotate(Math.round(angle / PI) * PI + 0.18);
    };
    el.onlostpointercapture = () => {
      drag = null;
    };
    return {
      draw,
      flip,
      set(id, kit) {
        if (art && gear.board === kit.board && gear.rider === id) return;
        gear = { ...kit, rider: id };
        art = FieldPrint.sample(document, id, kit);
        rotate(Math.round(angle / (2 * PI)) * 2 * PI + 0.28);
        draw(performance.now());
      }
    };
  }
  // Bake just the visible state of an isolated signature drill. The same
  // 120 Hz controls drive every kit. Playback never ticks the live run.
  function clip(ride, id, superMove = false) {
    const s = ride.practice(superMove ? 'super' : 'signature', id);
    s.assist = true;
    // Carve away from the first padded tree so the tracking camera can
    // follow the board through the landing without crossing the canopy.
    const runout = ride.courses[ride.course].trees.find(tree => tree.z >= s.z);
    const exitTurn = runout?.x > 0 ? -0.56 : 0.56;
    const frames = [], k = ride.empty();
    for (let i = 0; i < 960 && !s.finish; i++) {
      const t = s.time;
      k.x = s.air ? 0 : t < 0.34 ? -0.46 : t < 1.02 ? 0.57 : t < 1.6 ? (runout?.x > 0 ? -0.54 : -0.45) : t < 2.7 ? 0 : exitTurn;
      // Preload the teaching lip so the preview shows a real catch.
      k.special = superMove ? !s.air && s.z >= 59 && s.z < 66 : !!s.air && s.air < 0.025;
      ride.tick(s, k);
      const frame = playback.capture(s);
      Object.assign(frame, {
        mode: 'race', rider: id, course: s.course, airLength: s.airLength,
        signature: s.signature, superMove: s.superMove, bigAir: s.bigAir, stylePower: s.stylePower,
        sky: s.sky, burst: s.burst, boost: s.boost, surge: s.surge, carry: s.carry, rush: s.rush,
        applause: s.applause, celebration: s.celebration, powder: s.powder,
        landingX: s.landingX, landingZ: s.landingZ, landingTime: s.landingTime,
        apex: s.bigLandings, down: s.down
      });
      frames.push(frame);
    }
    return frames;
  }
  // Practice normalises all riders to the same handling. Share the
  // active mountain's trajectory between the home card and locker. Only the
  // interpolated copy receives the selected rig and signature variation.
  let cachedCourse, cachedFrames;
  function trajectory(course, rider, superMove) {
    if (course !== cachedCourse) {
      cachedFrames = [];
      cachedCourse = course;
    }
    return cachedFrames[Number(superMove)] ??= clip(Ride, rider, superMove);
  }
  function trackingPhase(s) {
    const phase = s.air ? s.air / s.airLength : 0;
    return phase > 0.085 && phase < 0.81 ? phase : 0;
  }
  // Cut on takeoff and extension. Approach and runout look down the real
  // fall line. The low tracking shot faces the rider across the jump.
  // Account for the extent of each detached deck at the height of its arc.
  const superReach = { jett:.07, mika:.21, riff:.21, vesper:.27, zen:.12, cosmo:.16 };
  function track(camera, focus, heading, s) {
    const phase = trackingPhase(s);
    const close = phase > 0;
    const opening = smooth((s.z - 18) / 54);
    const kick = sin(PI * s.special);
    const rotor = s.rider === 'jett' && !s.superMove && s.gear?.variation !== 1;
    const toss = s.rider === 'vesper' ? kick : rotor ? .56*kick : 0;
    const dance = s.rider === 'cosmo' && (s.superMove || s.gear?.variation === 1);
    const arc = dance ? -3.49 + .82*smooth(phase) : -3.08 + 1.32*smooth(phase);
    const azimuth = (close ? arc : 0.52 - 0.31 * opening + 0.16 * s.carveLean) - heading;
    const prone = dance && s.superMove ? smooth(s.special/.23)*(1-smooth((s.special-.73)/.23)) : 0;
    const target = close ? (.67 + (dance ? .19-.37*prone : 0)) + 0.54 * toss - (s.rider === 'jett' && !rotor ? 0.16 * kick : 0) : 0.76;
    const span = close ? 3.06 + 0.61 * kick + 0.72 * toss : 3.27 + 0.29 * opening;
    const reach = s.rider === 'riff' || s.rider === 'nova' || s.rider === 'jett' ? 0.135 : 0.045;
    const extra = s.superMove ? superReach[s.rider] || 0 : s.rider === 'mika' ? .055 : 0;
    const box = dance && close ? max(3.01-.54*prone, 2.79/camera.aspect) : max(span, (2.86 + 0.52 * kick + 1.15 * toss) / camera.aspect) * (1 + (reach + extra) * kick);
    const lift = close ? dance ? .75-.49*sin(phase*PI) : .49 - 1.13 * sin(phase * PI) : 1.03 + 0.29 * opening;
    camera.fov = close ? 42 - 7 * sin(phase * PI) : 48 + 4 * opening;
    camera.updateProjectionMatrix();
    const d = box * (camera.aspect < 1 ? .53 : .515) * camera.projectionMatrix.elements[5];
    camera.position.set(focus.x + d * sin(azimuth), focus.y + target + lift, focus.z + d * cos(azimuth));
    camera.lookAt(focus.x, focus.y + target, focus.z);
    camera.rotateZ(close ? 0.079 * sin(phase * 2 * PI) : -0.046 * s.lean);
  }

  function film(el, preferences) {
    const back = el.getContext('2d');
    const compact = typeof matchMedia === 'function' && matchMedia('(pointer: coarse), (max-aspect-ratio: 1/1)');
    const sky = new Image();
    let frames, id, gear, course, night, poster, takeoff, touchdown;
    let stage, layer, gl, classic, fallback = false;
    let last, start, pausedAt, pausedFor = 0, dirty = true, resize = true;
    const buffer = {};
    const observer = typeof ResizeObserver === 'function'
      ? new ResizeObserver(() => { resize = dirty = true; }) : null;
    observer?.observe(el);
    sky.onload = () => { dirty = true; };
    function release() {
      stage?.dispose();
      layer?.remove();
      stage = layer = gl = classic = null;
      resize = true;
    }
    function restart() {
      last = pausedAt = undefined;
      pausedFor = 0;
      start = performance.now();
      dirty = true;
    }
    let superClip = false;
    function select(rider, kit, number, afterDark, superMove = false) {
      const change = number !== course;
      if (change || (preferences.graphics === 'classic' && stage)) release();
      if (change || night !== afterDark) {
        night = afterDark;
        sky.src = Ride.sky(number, night);
        dirty = true;
      }
      const recut = change || superMove !== superClip;
      if (recut) {
        course = number;
        superClip = superMove;
        frames = trajectory(course, rider, superMove);
        takeoff = frames.findIndex(f => f.air) * Ride.dt;
        touchdown = frames.findIndex(f => f.apex) * Ride.dt;
      }
      const refit = recut || rider !== id || gear?.coat !== kit.coat || gear?.board !== kit.board || gear?.boots !== kit.boots;
      if (refit) {
        id = rider;
        poster = frames.findIndex(f => f.special >= (id === 'jett' && !superMove ? 0.43 : 0.48)) * Ride.dt;
        stage?.equip(id, kit);
      }
      if (refit || gear?.variation !== kit.variation) restart();
      gear = kit;
      dirty = true;
    }
    function open() {
      layer = document.createElement('canvas');
      layer.className = 'actionRider';
      layer.setAttribute('aria-hidden', 'true');
      gl = layer.getContext('webgl2', { alpha: true, antialias: true });
      if (!gl) { release(); return false; }
      el.after(layer);
      stage = alpine(layer, gl, [{ id, gear }], true, { end: frames.at(-1).z, frame: track, compact: !!compact?.matches });
      return true;
    }
    function background(s) {
      const w = el.width, h = el.height;
      if (!sky.naturalWidth) {
        back.fillStyle = night ? '#142867' : course === 2 ? '#81489e' : '#318fe5';
        back.fillRect(0, 0, w, h);
        return;
      }
      const phase = trackingPhase(s);
      const close = phase > 0;
      const ratio = sky.naturalWidth / sky.naturalHeight;
      const width = max(w * 1.25, h * ratio);
      const pan = close ? 0.22 + phase * 0.49 : 0.54 + 0.17 * Ride.heading(s.z);
      const horizon = close ? 0.72 + 0.18 * sin(phase * PI) : 0.42;
      const height = width / ratio;
      back.drawImage(sky, (w - width) * pan, min(0, h * horizon - height * 0.73), width, height);
    }
    function draw(now, still = false, paused = false) {
      if (!frames || course !== Ride.course) return;
      if (paused) pausedAt ??= last ?? now;
      else if (pausedAt !== undefined) {
        pausedFor += now - pausedAt;
        pausedAt = undefined;
      }
      if (!dirty && (paused || still || now - last < (compact?.matches ? 32 : 1000 / 65))) return;
      if (!el.clientWidth || !el.clientHeight) return;
      // Normal speed into the jump, slow motion for the board release,
      // then a real-time landing. Match the camera cuts to actual airtime.
      const duration = frames.length * Ride.dt;
      // Continuous time remap with unit-speed entry/exit. Slowest at
      // the apex, where the direction of the next beat is easiest to read.
      const stretch = (touchdown - takeoff) * .85;
      const clock = (max(0, (pausedAt ?? now) - start - pausedFor) / 1000 + takeoff + .21) % (duration + stretch);
      const u = (clock-takeoff)/(touchdown + stretch - takeoff);
      const time = still ? poster : clock < takeoff ? clock :
        clock > touchdown + stretch ? clock - stretch : takeoff + u*(touchdown-takeoff) + stretch*sin(2*PI*u)/(2*PI);
      const index = min(frames.length - 1, Math.floor(time / Ride.dt));
      const s = playback.present(frames[index], frames[min(index + 1, frames.length - 1)], time / Ride.dt - index, buffer);
      s.rider = id;
      s.gear = gear;
      s.stance = preferences.stance;
      s.night = night;
      s.reduced = still;
      last = now;
      dirty = false;
      if (!fallback && preferences.graphics !== 'classic' && window.THREE) {
        try {
          if (!stage && !open()) fallback = true;
          if (stage && !gl.isContextLost()) {
            if (resize || classic) {
              classic = null;
              stage.resize();
              const scale = compact?.matches
                ? min(2, window.devicePixelRatio || 1, Math.sqrt(650000 / (el.clientWidth * el.clientHeight))) : 2;
              el.width = Math.round(el.clientWidth * scale);
              el.height = Math.round(el.clientHeight * scale);
              resize = false;
            }
            background(s);
            stage(s);
            return;
          }
        } catch (error) {
          console.warn('Using the Classic course preview', error);
        }
        release();
        fallback = true;
      }
      // A context failure or Classic selection still shows the same run.
      if (!classic) classic = mountain(el, false, true);
      else if (resize) classic.resize();
      resize = false;
      classic(s);
    }
    return {
      select, draw, restart,
      suspend() {
        if (!compact?.matches) return;
        // Release the hidden preview before the full race allocates a context.
        release();
        el.width = el.height = 1;
        dirty = true;
      },
      dispose() {
        observer?.disconnect();
        sky.onload = null;
        release();
        frames = null;
      }
    };
  }
  return { film, board, turntable, clip };
})();
if (typeof module !== 'undefined') module.exports = Showcase;
