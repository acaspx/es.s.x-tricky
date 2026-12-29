// Build a local-only benchmark page next to index.html. No automation driver,
// telemetry, networking or writes to player saves. Open it in a desktop browser.
'use strict';
const path = require('node:path');
const fs = require('node:fs');
const pack = require('./stress.cjs');

async function desktopStress(pack) {
  const args = new URLSearchParams(location.search);
  const width = Number(args.get('width') || 1920);
  const height = width * 9 / 16;
  // Fixed pose spacing makes even a slow software renderer visit the same
  // frames as a discrete GPU. Default to two 120 Hz ticks per display frame.
  const step = Number(args.get('ticks') || 2);
  const rounds = Number(args.get('runs') || 1);
  if (![1280, 1920, 2560].includes(width) || ![1, 2, 3, 4, 6, 9, 18].includes(step) ||
      !Number.isInteger(rounds) || rounds < 1 || rounds > 10) throw Error('Invalid stress configuration');
  const log = document.createElement('pre');
  let interrupted = false;
  document.addEventListener('visibilitychange', () => { if (document.hidden) interrupted = true; });
  log.style.cssText = 'position:fixed;left:4px;top:3px;background:#101a32;color:white;font:14px monospace;z-index:99999;padding:6px;white-space:pre-wrap';
  document.body.append(log);
  const write = text => { log.textContent += text + '\n'; };
  const next = () => new Promise(resolve => requestAnimationFrame(resolve));
  const pct = (a, p) => a.slice().sort((a, b) => a - b)[Math.ceil(a.length * p) - 1];
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  const ms = t => t.toFixed(2);
  Object.assign(best, { graphics: 'full', reduced: false, mute: true, showGhost: false });
  view('ride');
  await document.fonts.ready;
  write(width + '×' + height + ' · Full 3D · six riders · ' + step + ' ticks/sample · ' + rounds + ' passes');
  let start = await next();
  const idle = [];
  for (let i = 0; i < 30; i++) {
    const t = await next();
    idle.push(t - start);
    start = t;
  }
  write('Idle RAF p50 / p95 ms ' + ms(pct(idle, 0.5)) + ' / ' + ms(pct(idle, 0.95)));
  // Optional diagnostics use the same canvas and pixel count as the game.
  // A timer query measures GPU commands. RAF includes browser/compositor waits.
  const diagnose = args.get('diagnose') === '1';
  function timer(gl) {
    const ext = diagnose && gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if (!ext) return null;
    const pending = [], times = [];
    let invalid = false;
    function collect() {
      if (gl.getParameter(ext.GPU_DISJOINT_EXT)) invalid = true;
      while (pending.length && gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE)) {
        const q = pending.shift();
        times.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
        gl.deleteQuery(q);
      }
    }
    return {
      begin() {
        const q = gl.createQuery();
        if (!q) throw Error('GPU timer allocation failed');
        pending.push(q);
        gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
      },
      end() { gl.endQuery(ext.TIME_ELAPSED_EXT); },
      collect,
      async finish() {
        for (let i = 0; pending.length && i < 8; i++) {
          await next();
          collect();
        }
        for (const q of pending) gl.deleteQuery(q);
        if (invalid || pending.length || !times.length) return 'unreliable timing';
        return ms(pct(times,.95)) + ' ms (' + times.length + ' samples)';
      }
    };
  }
  write('course | frames | fps | p50 / p95 / p99 ms | >16.67 / >25 ms | carve / signature / super landing p95 | JS p95 | mean calls / triangles');
  for (let round = 0; round < rounds; round++) for (let course = 0; course < Ride.courses.length; course++) {
    const replay = pack(Ride, course, true, true);
    state = replay.hero;
    best.course = course;
    if (args.get('gear') === 'prizes') {
      for (const [i, seat] of replay.lineup.entries()) {
        seat.gear = Locker.remoteKit({ rider: seat.model, board: 6 - i, coat: 6 - i, variation: 1 });
        replay.riders[i].gear = seat.gear;
      }
    }
    $('hud').dataset.mode = 'race';
    $('field').replaceChildren(...state.rivals.map(() => document.createElement('b')));
    $('powerName').textContent = Roster.moveFor(state.rider, state.gear?.variation).signature;
    $('fps').hidden = true;
    const old = $('world');
    const canvas = old.cloneNode(false);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    canvas.style.transformOrigin = 'top left';
    canvas.style.transform = 'scale(' + Math.min(innerWidth / width, innerHeight / height) + ')';
    old.replaceWith(canvas);
    render = createCourse(canvas, 'full', replay.lineup);
    if (canvas.dataset.graphics !== '3D') throw Error('WebGL 2 required');
    const gl = canvas.getContext('webgl2');
    if (!course && !round) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      write(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) + ' · MSAA ' + gl.getContextAttributes().antialias);
    }
    displayPose = {};
    beforeTick = undefined;
    accumulator = Ride.dt * 0.5;
    for (let warm = 0; warm < 8; warm++) {
      await next();
      paint();
    }
    if (gl.drawingBufferWidth !== width || gl.drawingBufferHeight !== height)
      throw Error('Unexpected drawing buffer ' + gl.drawingBufferWidth + 'x' + gl.drawingBufferHeight);
    const gpu = timer(gl);
    const frames = [], signature = [], carving = [], touchdown = [], cpu = [], calls = [], triangles = [];
    let longest = 0, consecutive = 0;
    let previous = await next();
    for (let tick = 0; tick < 648; tick += step) {
      if (interrupted || document.hidden || gl.isContextLost()) throw Error('Interrupted benchmark');
      const t = performance.now();
      for (let n = 0; n < step; n++) {
        if (n === step - 1) beforeTick = Run.capture(state, beforeTick);
        replay.tick();
      }
      state.events.length = 0;
      gpu?.begin();
      paint();
      gpu?.end();
      cpu.push(performance.now() - t);
      calls.push(render.stats.calls);
      triangles.push(render.stats.triangles);
      const now = await next();
      gpu?.collect();
      consecutive = now - previous > 25 ? consecutive + 1 : 0;
      longest = Math.max(longest, consecutive);
      frames.push(now - previous);
      if (state.special > 0 && state.special < 1) signature.push(now - previous);
      if (!state.air && !state.rail && Math.abs(state.carveLean) > .37) carving.push(now - previous);
      if (state.supers && state.celebration > 0) touchdown.push(now - previous);
      previous = now;
    }
    replay.verify();
    if (interrupted || gl.isContextLost() || gl.getError() !== gl.NO_ERROR || !signature.length || !carving.length || !touchdown.length || !mean(triangles))
      throw Error('Invalid rendering');
    write([Ride.courses[course].name, frames.length, (1000 / mean(frames)).toFixed(1),
      [0.5, 0.95, 0.99].map(p => ms(pct(frames, p))).join(' / '),
      [16.67, 25].map(t => frames.filter(x => x > t).length).join(' / '),
      [carving, signature, touchdown].map(a => ms(pct(a, .95))).join(' / '), ms(pct(cpu, 0.95)),
      Math.round(mean(calls)) + ' / ' + Math.round(mean(triangles))].join(' | '));
    if (diagnose) {
      const timing = gpu ? await gpu.finish() : 'unavailable';
      write('GPU p95 ' + timing + ' · longest stretch above 25 ms ' + longest + ' frames');
      if (interrupted || gl.isContextLost() || gl.getError() !== gl.NO_ERROR)
        throw Error('Invalid diagnostic pass');
    }
    render.dispose();
  }
  write('Replay verified · All six riders landed a super, tweak and cork on every mountain.');
  write('Check frame intervals separately. A complete trick sequence does not certify 60 FPS.');
}

const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'src/game.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const stop = source.lastIndexOf('\n  store();');
if (stop < 0 || !html.includes('src="src/game.js"') || !html.includes('<script src="src/alpine.js"></script>')) throw Error('Game bootstrap changed');
// The Full renderer uses window.devicePixelRatio. A 1080p benchmark must
// also allocate exactly 1080p on a Retina screen. Pin this in the test copy.
const alpine = fs.readFileSync(path.join(root, 'src/alpine.js'), 'utf8');
const pinned = alpine.replaceAll('window.devicePixelRatio || 1', '1');
if (pinned === alpine) throw Error('Renderer resolution logic changed');
const code = pinned + '\n' + source.slice(0, stop) + '\n  (' + desktopStress + ')(' + pack + `).catch(error => {
    const report = document.createElement('pre');
    report.style.cssText = 'position:fixed;bottom:10%;background:#600;color:white;z-index:99999';
    report.textContent = 'ERROR · ' + error.stack;
    document.body.append(report);
  });
})();`;
const out = process.argv[2] || root;
fs.writeFileSync(path.join(out, 'desktop-stress.js'), code);
fs.writeFileSync(path.join(out, 'desktop-stress.html'), html.replace('<script src="src/alpine.js"></script>', '').replace('src="src/game.js"', 'src="desktop-stress.js"'));
