// Optional developer tool. Run the shipping game at full quality, including
// input, HUD, audio, shadows, simulation and the real browser compositor.
'use strict';

const { chromium } = require('playwright');
const { once } = require('node:events');
const { courses } = require('../src/ride');

async function main() {
  const width = Number(process.env.WIDTH || 1280);
  const seconds = Number(process.env.SECONDS_PER_RUN || 12);
  const graphics = process.env.GRAPHICS || 'full';
  if (
    !Number.isInteger(width) ||
    width < 320 ||
    width > 7680 ||
    !(seconds >= 3 && seconds <= 90) ||
    !['full', 'auto', 'classic', '3d'].includes(graphics)
  )
    throw Error('Check WIDTH, SECONDS_PER_RUN and GRAPHICS');
  const { createGameServer } = await import('../server.mjs');
  const server = createGameServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH || undefined,
      headless: process.env.HEADED !== '1',
      args: process.env.SOFTWARE_GL === '1' ? ['--use-gl=angle', '--use-angle=swiftshader'] : []
    });
    const page = await browser.newPage({
      viewport: { width, height: Math.round((width * 9) / 16) },
      deviceScaleFactor: 1
    });
    const url = 'http://127.0.0.1:' + server.address().port + '/';
    const faults = [];
    page.on('pageerror', (e) => faults.push(e.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') faults.push(msg.text());
    });
    await page.goto(url);
    console.log(
      'Chromium',
      browser.version(),
      graphics,
      page.viewportSize(),
      seconds + 's per run, animation intervals in milliseconds'
    );
    for (const [course, trail] of courses.entries()) {
      const light = course === 2 || course === 4 ? 'night' : 'day';
      await page.evaluate(
        (opts) => {
          localStorage.removeItem('driftline.records.v1');
          localStorage.setItem('driftline.records.v1', JSON.stringify(opts));
        },
        // Only the test browser's fresh profile. Include both bonus peaks.
        { course, light, graphics, showFPS: true, titles: { nova: 1 }, everestPodium: true }
      );
      await page.reload();
      // Observe the real course draws. No readPixels, simulated timestamps,
      // forced quality changes or per-frame round trips to the test runner.
      await page.evaluate(() => {
        const create = window.createCourse;
        const sample = (window.sample = { frames: [], switches: [], finished: false });
        window.createCourse = (...args) => {
          const original = create(...args);
          const world = document.getElementById('world');
          const gl = world.dataset.graphics === '3D' && world.getContext('webgl2');
          if (gl) {
            const ext = gl.getExtension('WEBGL_debug_renderer_info');
            sample.device = gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
          }
          let mode = '';
          return Object.assign((s) => {
            const start = performance.now();
            original(s);
            const cpu = performance.now() - start;
            if (s.time <= 0 || s.startLanes && s.flyover) return;
            const current = world.dataset.graphics + ' ' + world.width + '×' + world.height;
            if (current !== mode) {
              sample.switches.push(current);
              mode = current;
            }
            sample.frames.push({ start, cpu, z: s.z });
            sample.finished = !!s.finish;
          }, original);
        };
      });
      // The Story Mode tile now opens the rider carousel. Do not count
      // the World Tour qualifier seven times if an unlock ever changes.
      const selected = await page.locator('#courseName').textContent();
      if (selected.trim() !== trail.name) throw Error('Expected ' + trail.name + ', got ' + selected);
      await page.locator('#race').click();
      await page.locator('#actions .wtQuick').click();
      await page.waitForFunction(
        (ms) => {
          const { frames, finished } = window.sample;
          return finished || (frames.length > 1 && frames.at(-1).start - frames[0].start >= ms);
        },
        seconds * 1000,
        { timeout: seconds * 1000 + 35000 }
      );
      const { frames, switches, device } = await page.evaluate(() => window.sample);
      if (faults.length) throw Error(faults.join('\n'));
      if (graphics === 'full' && (!device || switches.some((m) => !m.startsWith('3D'))))
        throw Error('WebGL 2 required for full-quality measurements');
      const dt = frames.slice(1).map((f, i) => f.start - frames[i].start);
      const pct = (a, p) => Number(a.sort((a, b) => a - b)[Math.ceil(p * a.length) - 1].toFixed(2));
      const duration = frames.at(-1).start - frames[0].start;
      console.log(
        JSON.stringify({
          course,
          name: trail.name,
          light,
          device,
          switches,
          intervals: dt.length,
          metres: Math.round(frames.at(-1).z),
          fps: +((1000 * dt.length) / duration).toFixed(1),
          p50: pct(dt, 0.5),
          p95: pct(dt, 0.95),
          p99: pct(dt, 0.99),
          worst: pct(dt, 1),
          over25ms: dt.filter((t) => t > 25).length,
          drawSubmissionP95: pct(
            frames.map((f) => f.cpu),
            0.95
          )
        })
      );
    }
  } finally {
    await browser?.close();
    server.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
