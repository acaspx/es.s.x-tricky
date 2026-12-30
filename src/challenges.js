// Short ghosts are deterministic rides. Only changes of controls travel in a
// link. A time, a score or an achievement supplied by a link is never trusted.
'use strict';
const Challenges = ((ride, ghosts) => {
  const ids = ['sprint', 'carve', 'hidden', 'switch', 'press', 'sky', 'fork0', 'fork1', 'fork2', 'fork3', 'fork4', 'fork5', 'fork6', 'fork7', 'fork8', 'fork9', 'fork10', 'fork11'];
  const maxTicks = 30 * 120;
  const version = 25;
  function section(id) {
    if (!ids.includes(id)) throw RangeError('Unknown challenge');
    return ride.practice(id, 'nova').practice;
  }
  function daily(course, now = Date.now()) {
    const day = Math.floor(now / 86400000);
    const schedule = [
      'carve',
      'fork1',
      'switch',
      'hidden',
      'press',
      'fork2',
      'sky',
      'fork0',
      'sprint',
      'fork3',
      'fork4',
      'fork5',
      'fork6',
      'fork7',
      'fork8',
      'fork9',
      'fork10',
      'fork11'
    ];
    return { day, id: schedule[(day + [0, 3, 6, 9, 2, 7, 12][course]) % schedule.length], course };
  }
  function begin(s) {
    const id = ids.indexOf(s.practice?.id);
    if (id < 0) throw Error('Choose a section');
    // Preserve the lower nibble of v1–4. v5 adds Pro and the cosmetic
    // variation, so another rider sees the move that set the time.
    const config = Number(s.assist) + 2 * ride.roster.ids.indexOf(s.rider) +
      (s.pro && !s.assist ? 16 : 0) + (s.gear?.variation === 1 ? 32 : 0) + (s.stance === 'regular' ? 64 : 0);
    return {
      bytes: [version, s.course, id, config],
      ticks: 0
    };
  }
  // Quantize the stick before simulating, so playback receives exactly
  // the same samples. Keyboard and touch axes already use -1, 0 and 1.
  function input(log, k) {
    const x = Math.round(ride.clamp(k.x, -1, 1) * 127);
    const y = Math.sign(k.y);
    k.x = x / 127;
    k.y = y;
    if (++log.ticks > maxTicks) return;
    const flags = (k.arch ? 128 : 0) | (y + 1) | (k.jump ? 4 : 0) | (k.boost ? 8 : 0) | (k.grab ? 16 : 0) | (k.special ? 32 : 0) | (k.butter ? 64 : 0);
    const b = log.bytes,
      i = b.length - 3;
    if (i >= 4 && b[i] === x + 127 && b[i + 1] === flags && b[i + 2] < 255) b[i + 2]++;
    else b.push(x + 127, flags, 1);
  }
  function encode(log) {
    if (!log.ticks || log.ticks > maxTicks) throw Error('Run outside the 30 second limit');
    return btoa(String.fromCharCode(...log.bytes))
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replace(/=+$/, '');
  }
  function inspect(code) {
    if (typeof code !== 'string' || code.length > 14406 || !/^[-_A-Za-z0-9]+$/.test(code))
      throw Error('Invalid ghost');
    const b = Uint8Array.from(atob(code.replaceAll('-', '+').replaceAll('_', '/')), (x) => x.charCodeAt(0));
    if (
      b.length < 7 ||
      (b.length - 4) % 3 ||
      (b[0] < 1 || b[0] > version) ||
      (b[0] === 1 && b[3] > 3) ||
      !ride.courses[b[1]] ||
      !ids[b[2]] || (b[0] < 17 && b[2] >= 16) || (b[0] < 16 && b[2] >= 14) || (b[0] < 12 && b[2] >= 12) || (b[0] < 7 && b[2] >= 10) ||
      (b[0] < 5 ? b[3] >= 16 : b[3] >= (b[0] < 23 ? 64 : 128) || (b[3] & 17) === 17) ||
      (b[3] & 15) >= 2 * ride.roster.ids.length
    )
      throw Error('Unknown replay');
    return { course: b[1], id: ids[b[2]], assist: !!(b[3] & 1), pro: !!(b[3] & 16),
      variation: (b[3] & 32) ? 1 : 0, rider: ride.roster.ids[(b[3] & 15) >> 1], b };
  }
  function replay(code, header, oldSkyline = false) {
    const { course, id, assist, rider, b } = header;
    if (course !== ride.course) throw Error('Wrong mountain');
    const s = ride.practice(id, rider),
      k = ride.empty();
    let ticks = 0;
    s.assist = assist;
    s.pro = header.pro;
    if (header.variation) s.gear = { variation: 1 };
    s.stance = b[3] & 64 ? 'regular' : 'goofy';
    s.oldRails = b[0] < 24;
    s.oldGlide = b[0] < 23;
    s.oldResponse = b[0] < 22;
    s.oldGrips = b[0] < 20;
    s.oldLine = b[0] < 19;
    s.oldTransfer = b[0] < 17;
    s.oldFlow = b[0] < 16;
    s.oldLayout = b[0] < 12;
    s.oldCarve = b[0] < 13;
    s.singleMeter = b[0] < 9;
    s.legacy = b[0] === 1;
    s.classicRoute = b[0] < 3;
    s.oldPark = b[0] < 6;
    s.oldSummit = b[0] < 10;
    s.oldEdge = b[0] < 11;
    s.oldControls = b[0] < 5;
    s.oldTuck = b[0] < 7;
    s.oldAir = b[0] < 4;
    if (oldSkyline) {
      s.x = -2.2;
      s.oldSkyline = true;
    }
    const track = ghosts.begin(s);
    for (let i = 4; i < b.length; i += 3) {
      const axis = b[i],
        flags = b[i + 1],
        count = b[i + 2];
      if (
        axis > 254 ||
        flags > (s.legacy ? 31 : s.oldTuck ? 63 : b[0] < 15 ? 127 : 255) ||
        (flags & 3) > 2 ||
        !count ||
        (ticks += count) > maxTicks
      )
        throw Error('Invalid input');
      k.x = (axis - 127) / 127;
      k.y = (flags & 3) - 1;
      k.jump = !!(flags & 4);
      k.boost = !!(flags & 8);
      k.grab = !!(flags & 16);
      k.special = !!(flags & 32);
      k.arch = !!(flags & 128);
      k.butter = !!(flags & 64);
      for (let j = 0; j < count; j++) {
        if (s.finish) throw Error('Trailing input');
        ride.tick(s, k);
        ghosts.record(track, s);
      }
    }
    if (!s.finish || !s[s.practice.stat]) throw Error('Incomplete section');
    return { id, course, track, time: s.time, score: s.score, code };
  }
  function resolve(code) {
    const header = inspect(code);
    if (header.b[0] >= version || header.course !== ride.course) return replay(code, header);
    // The new compressions change edge speed. Simulate older challenge codes
    // on the original terrain, restoring the active course even on bad input.
    ride.setCourse(header.course, header.b[0]<8 ? true : header.b[0]<14 ? 'v13' : header.b[0]<18 ? 'v17' : header.b[0]<21 ? 'v20' : false, header.b[0]<24, true);
    try {
      return legacyReplay(code, header);
    } finally {
      ride.setCourse(header.course);
    }
  }
  function legacyReplay(code, header) {
    const { b, id } = header;
    if (id !== 'sky' || b[0] >= 3 || b[1] >= 3) return replay(code, header);
    // 0.8 and 0.9 share the v2 header. Prefer the original Skyline entry
    // when both paths work. Preserve the newer start for 0.9-only links.
    try {
      return replay(code, header, true);
    } catch {
      return replay(code, header);
    }
  }
  function pacer() {
    const s = ride.practice('sprint', 'jett'),
      k = ride.empty(),
      log = begin(s);
    while (!s.finish) {
      k.x = s.time < 0.32 ? -0.8 : 0;
      k.boost = s.time < 0.65;
      input(log, k);
      ride.tick(s, k);
    }
    return resolve(encode(log));
  }
  return { ids, maxTicks, section, daily, begin, input, encode, inspect, resolve, pacer };
})(
  typeof module !== 'undefined' ? require('./ride') : Ride,
  typeof module !== 'undefined' ? require('./ghost') : Ghost
);
if (typeof module !== 'undefined') module.exports = Challenges;
