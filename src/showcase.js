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
    c.scale(scale, scale);
    const ca = cos(angle),
      sa = sin(angle),
      yaw = 0.17 * sin(angle + 0.42);
    const project = (u, v, d) => [
      u * cos(yaw) + (d * ca - v * sa) * sin(yaw),
      v * ca + d * sa,
      (d * ca - v * sa) * cos(yaw) - u * sin(yaw)
    ];
    const face = ca >= 0,
      depth = face ? 0 : 0.048;
    const texture = face ? art.top : art.base;
    const shape = (u) => {
      const tip = clamp((abs(u) - 0.79) / 0.21);
      const half = (0.163 + 0.036 * u * u) * Math.sqrt(1 - 0.965 * tip * tip);
      const y = 0.067 * tip * tip + 0.009 * (1 - u * u);
      return [
        project(u, -half, -y),
        project(u, half, -y),
        project(u, half, 0.048 - y),
        project(u, -half, 0.048 - y)
      ];
    };
    function bindings() {
      const polys = [];
      function part(x0, x1, z0, z1, h0, h1, color, foot) {
        const p = (x, z, y) =>
          project(foot * 0.385 + x * 0.98 - foot * z * 0.2, z * 0.98 + foot * x * 0.2, -y);
        const a = [p(x0, z0, h0), p(x1, z0, h0), p(x1, z1, h0), p(x0, z1, h0)];
        const b = [p(x0, z0, h1), p(x1, z0, h1), p(x1, z1, h1), p(x0, z1, h1)];
        const add = (points, tint) =>
          polys.push({ points, tint, z: points.reduce((s, v) => s + v[2], 0) / 4 });
        add(b, color);
        add(a, ink);
        for (let i = 0; i < 4; i++)
          add([a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]], i % 2 ? '#1e3458' : '#425880');
      }
      for (const f of [-1, 1]) {
        part(-0.096, 0.096, -0.142, 0.142, 0.006, 0.031, ink, f);
        part(-0.085, 0.085, -0.133, -0.103, 0.026, 0.125, '#e0fbff', f);
        for (const x of [-0.081, 0.062]) part(x, x + 0.019, -0.125, 0.114, 0.022, 0.07, '#b1cbe5', f);
        for (const z of [-0.05, 0.078])
          part(-0.092, 0.092, z, z + 0.036, 0.064, 0.083, z < 0 ? gear.deck : '#ebf5ff', f);
      }
      c.lineWidth = 0.003;
      for (const poly of polys.sort((a, b) => b.z - a.z)) fill(c, poly.points, poly.tint, ink);
    }
    if (!face) bindings();
    const rows = Array.from({ length: 49 }, (_, i) => shape(i / 24 - 1));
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
        const u = i / 24 - 1,
          v = u + 1 / 24;
        const bend = (x) => 0.067 * clamp((abs(x) - 0.79) / 0.21) ** 2 + 0.009 * (1 - x * x);
        const a = project(u, face ? -0.2 : 0.2, depth - bend(u)),
          b = project(v, face ? -0.2 : 0.2, depth - bend(v)),
          d = project(u, face ? 0.2 : -0.2, depth - bend(u));
        c.save();
        c.transform(b[0] - a[0], b[1] - a[1], d[0] - a[0], d[1] - a[1], a[0], a[1]);
        c.drawImage(
          texture,
          (i * texture.width) / 48,
          0,
          texture.width / 48,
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
    if (face) bindings();
    c.restore();
  }
  function turntable(el, vertical, preferences) {
    const c = el.getContext('2d');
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
      board(c, art, gear, angle + sway * 0.25, (vertical ? -0.06 : -0.085) + 0.028 * sway, vertical);
      dirty = false;
    }
    if (!vertical && el.id !== 'boardArt')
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
  function clip(ride, id) {
    const s = ride.practice('signature', id);
    s.assist = true;
    const frames = [], k = ride.empty();
    for (let i = 0; i < 960 && !s.finish; i++) {
      const t = s.time;
      k.x = s.air ? 0 : t < 0.34 ? -0.46 : t < 1.02 ? 0.57 : t < 1.6 ? -0.45 : t < 3 ? 0 : 0.39;
      k.special = !!s.air && s.air < 0.025;
      ride.tick(s, k);
      const frame = playback.capture(s);
      Object.assign(frame, {
        mode: 'race', rider: id, course: s.course, airLength: s.airLength,
        signature: s.signature, bigAir: s.bigAir, stylePower: s.stylePower,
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
  function trajectory(course, rider) {
    if (course !== cachedCourse) {
      cachedFrames = clip(Ride, rider);
      cachedCourse = course;
    }
    return cachedFrames;
  }
  function trackingPhase(s) {
    const phase = s.air ? s.air / s.airLength : 0;
    return phase > 0.085 && phase < 0.81 ? phase : 0;
  }
  // Cut on takeoff and extension. Approach and runout look down the real
  // fall line. The low tracking shot faces the rider across the jump.
  function track(camera, focus, heading, s) {
    const phase = trackingPhase(s);
    const close = phase > 0;
    const opening = smooth((s.z - 18) / 54);
    const kick = sin(PI * s.special);
    const toss = s.rider === 'vesper' ? kick : 0;
    const azimuth = (close ? -2.77 + 0.86 * phase : 0.52 - 0.31 * opening + 0.16 * s.carveLean) - heading;
    const target = close ? 0.59 + 0.54 * toss - (s.rider === 'jett' ? 0.16 * kick : 0) : 0.76;
    const span = close ? 3.06 + 0.61 * kick + 0.72 * toss : 3.27 + 0.29 * opening;
    const reach = s.rider === 'riff' || s.rider === 'nova' || s.rider === 'jett' ? 0.135 : 0.045;
    const box = max(span, (2.86 + 0.52 * kick + 1.15 * toss) / camera.aspect) * (1 + reach * kick);
    const lift = close ? 0.47 - 1.26 * sin(phase * PI) : 1.03 + 0.29 * opening;
    camera.fov = close ? 39 : 51;
    camera.updateProjectionMatrix();
    const d = box * 0.5 * camera.projectionMatrix.elements[5];
    camera.position.set(focus.x + d * sin(azimuth), focus.y + target + lift, focus.z + d * cos(azimuth));
    camera.lookAt(focus.x, focus.y + target, focus.z);
    camera.rotateZ(close ? 0.056 * sin(phase * 2 * PI) : -0.046 * s.lean);
  }

  function film(el, preferences) {
    const back = el.getContext('2d');
    const sky = new Image();
    let frames, id, gear, course, night, poster, takeoff, touchdown;
    let stage, layer, gl, classic, fallback = false;
    let last, start, pausedAt, pausedFor = 0, dirty = true, resize = true;
    const buffer = {};
    const observer = new ResizeObserver(() => { resize = dirty = true; });
    observer.observe(el);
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
    function select(rider, kit, number, afterDark) {
      const change = number !== course;
      if (change || (preferences.graphics === 'classic' && stage)) release();
      if (change || night !== afterDark) {
        night = afterDark;
        sky.src = Ride.sky(number, night);
        dirty = true;
      }
      if (change) {
        course = number;
        frames = trajectory(course, rider);
        takeoff = frames.findIndex(f => f.air) * Ride.dt;
        touchdown = frames.findIndex(f => f.apex) * Ride.dt;
      }
      const refit = change || rider !== id || gear?.coat !== kit.coat || gear?.board !== kit.board;
      if (refit) {
        id = rider;
        poster = frames.findIndex(f => f.special >= (id === 'jett' ? 0.35 : 0.48)) * Ride.dt;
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
      stage = alpine(layer, gl, [{ id, gear }], true, { end: frames.at(-1).z, frame: track });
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
      if (!dirty && (paused || still || now - last < 1000 / 65)) return;
      if (!el.clientWidth || !el.clientHeight) return;
      // Normal speed into the jump, slow motion for the board release,
      // then a real-time landing. Match the camera cuts to actual airtime.
      const duration = frames.length * Ride.dt;
      const stretch = (touchdown - takeoff) * 0.56;
      const clock = (max(0, (pausedAt ?? now) - start - pausedFor) / 1000 + 0.86) % (duration + stretch);
      const time = still ? poster : clock < takeoff ? clock :
        clock > touchdown + stretch ? clock - stretch : takeoff + (clock - takeoff) / 1.56;
      const index = min(frames.length - 1, Math.floor(time / Ride.dt));
      const s = playback.present(frames[index], frames[min(index + 1, frames.length - 1)], time / Ride.dt - index, buffer);
      s.rider = id;
      s.gear = gear;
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
              el.width = Math.round(el.clientWidth * 1.5);
              el.height = Math.round(el.clientHeight * 1.5);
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
      dispose() {
        observer.disconnect();
        sky.onload = null;
        release();
        frames = null;
      }
    };
  }
  return { film, board, turntable, clip };
})();
if (typeof module !== 'undefined') module.exports = Showcase;
