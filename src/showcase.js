// Menu-only photography. The frame loop calls these views only when visible.
// Both previews project geometry. Decals and avatar joints come from the race.
'use strict';
const Showcase = (() => {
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
    if (!vertical)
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
  // An isolated, full-meter training jump uses real takeoff, air, signature
  // and landing timing. No shared course changes, input logs, audio or saves.
  function clip(ride, id) {
    const s = ride.practice('signature', id);
    s.assist = true;
    const frames = [];
    const k = ride.empty();
    for (let i = 0; i < 960 && !s.finish; i++) {
      k.special = !!s.air && s.air < 0.025;
      ride.tick(s, k);
      if (i % 2 === 0)
        frames.push({
          air: s.air,
          airLength: s.airLength,
          h: s.h,
          special: s.special,
          bigAir: s.bigAir,
          squat: s.squat,
          v: s.v,
          z: s.z,
          boost: s.boost,
          apex: s.bigLandings
        });
    }
    return frames;
  }
  function film(el) {
    const c = el.getContext('2d');
    const background = new Image();
    let frames,
      gear,
      id,
      course,
      night,
      last = -100,
      start = 0,
      dirty = true;
    background.onload = () => {
      dirty = true;
    };
    function select(rider, kit, number, afterDark) {
      if (rider !== id || course !== number || night !== afterDark) {
        id = rider;
        course = number;
        night = afterDark;
        frames = clip(Ride, id);
        background.src = Ride.sky(course, night);
        start = performance.now();
        dirty = true;
      }
      if (!gear || gear.board !== kit.board || gear.coat !== kit.coat) dirty = true;
      gear = kit;
    }
    function draw(now, still = false) {
      if (!frames || (!dirty && (still || now - last < 1000 / 30))) return;
      last = now;
      dirty = false;
      const time = still ? 2.78 : (((now - start) / 1000) * 0.77 + 0.38) % (frames.length / 60);
      const f = frames[Math.min(frames.length - 1, Math.max(0, Math.floor(time * 60)))];
      const air = f.air ? sin(PI * clamp(f.air / f.airLength)) : 0;
      const turn = sin(time * 2.85 + Roster.ids.indexOf(id) * 0.72) * (1 - air);
      const x = 320 + turn * 42,
        feet = 539 - 132 * air,
        speed = f.z;
      const inkBlue = night || course === 2;
      const slope = 0.11 + turn * 0.06;
      c.fillStyle = inkBlue ? '#241957' : '#148de3';
      c.fillRect(0, 0, 640, 720);
      c.save();
      c.translate(320, 365);
      c.rotate(slope);
      c.translate(-320, -365);
      const top = 293 + air * 99;
      if (background.complete && background.naturalWidth) {
        const width = (500 * background.naturalWidth) / background.naturalHeight;
        const pan = course === 1 ? 0.15 : course === 3 ? 0.79 : course === 0 ? 0.22 : 0.65;
        c.drawImage(background, -(width - 640) * pan + turn * 10 - 50, top - 414, width, 500);
      }
      const snow = c.createLinearGradient(0, top, 0, 670);
      snow.addColorStop(0, inkBlue ? '#a698e2' : '#c2dfff');
      snow.addColorStop(0.56, inkBlue ? '#dad7ff' : '#f7ffff');
      snow.addColorStop(1, '#72a3ec');
      c.fillStyle = snow;
      c.fillRect(-100, top, 840, 540);
      // Approach gates, snow grooves and an edge passing through the frame.
      for (let i = 0; i < 27; i++) {
        const p = ((i * 41 + speed * 1.8) % 90) / 90;
        const d = top + p * p * 467,
          at = 320 + (((i * 17) % 29) - 14) * (10 + p * 47);
        fill(
          c,
          [
            [at, d],
            [at + 5 * p, d],
            [at + 5 * p + (at - 320) * 0.29, d + 97 * p]
          ],
          '#5b80ef38'
        );
      }
      for (const side of [-1, 1]) {
        for (let i = 0; i < 6; i++) {
          const p = ((speed / 80 + i / 6) % 1) ** 2;
          const at = 320 + side * (104 + 790 * p),
            d = top + 4 + 400 * p;
          const t = 0.26 + 2 * p;
          c.fillStyle = ink;
          c.fillRect(at, d - 111 * t, 5 * t, 111 * t);
          c.fillStyle = i % 2 ? '#1860e4' : '#fc632b';
          c.fillRect(at - 25 * t, d - 119 * t, 56 * t, 83 * t);
          c.fillStyle = 'white';
          c.font = 'bold ' + Math.ceil(t * 63) + 'px Barlow';
          c.fillText('»', at - 14 * t, d - 58 * t);
        }
      }
      c.restore();
      const opp = Roster.ids[(Roster.ids.indexOf(id) + 1) % 5];
      const progress = clamp((time - 0.18) / 2.2);
      if (progress < 1)
        drawRider(
          c,
          { rider: opp, time, lean: -turn * 0.45, spin: 2.4, boost: true },
          530 + 219 * progress,
          371 + progress * 85,
          68 + progress * 39,
          Roster.get(opp).color,
          true
        );
      c.fillStyle = '#10286350';
      c.beginPath();
      c.ellipse(x, 551 + air * 54, 148 - 62 * air, 15 - 7 * air, 0.09, 0, 2 * PI);
      c.fill();
      const size = 192 - (id === 'vesper' ? 66 : 41) * air;
      const rider = {
        ...f,
        rider: id,
        gear,
        time,
        lean: turn * 0.73,
        spin: 2.28 + 0.29 * turn + 0.44 * air,
        edgeLoad: abs(turn),
        windup: smooth((time - 1.32) / 0.6) * (f.air || f.apex ? 0 : 1),
        tuck: f.air ? 0 : 0.75
      };
      c.save();
      c.translate(x, feet);
      c.rotate(slope * 0.76);
      drawRider(c, rider, 0, 0, size, gear.color, true);
      c.restore();
      // Powder travels away from the loaded edge. Whiteout has denser spindrift.
      for (let i = 0; i < (course === 3 ? 144 : 80); i++) {
        const u = (i * 0.618 + time * (i % 3 ? 1.4 : 0.43)) % 1;
        const flakes = i % 3 === 0 || i > 79;
        const drift = (i * 411) % 641;
        const px = flakes ? drift - 55 * u : x + (i % 2 ? 1 : -1) * (70 + u * 235);
        const py = flakes ? u * 720 : 548 - (30 + drift * 0.18 + 95 * f.squat) * sin(PI * u) + u * 54;
        c.globalAlpha = flakes ? 0.7 : (1 - u) * (1 - air);
        c.fillStyle = '#fff';
        c.beginPath();
        c.arc(px, py, 1 + (i % 6), 0, 2 * PI);
        c.fill();
      }
      c.globalAlpha = 1;
      if (!still) {
        const d = Math.min(time, frames.length / 60 - time);
        if (d < 0.16) {
          c.fillStyle = 'rgba(6,25,57,' + (1 - d / 0.16) + ')';
          c.fillRect(0, 0, 640, 720);
        }
      }
    }
    return {
      select,
      draw,
      restart() {
        start = performance.now();
        dirty = true;
      }
    };
  }
  return { film, board, turntable, clip };
})();
if (typeof module !== 'undefined') module.exports = Showcase;
