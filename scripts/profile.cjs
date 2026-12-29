// Development only. Timings precede Spector's single-frame capture.
'use strict';
const { chromium } = require('playwright');
const { once } = require('node:events');
const path = require('node:path');

async function main() {
  const { createGameServer } = await import('../server.mjs');
  const server = createGameServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  let browser;
  try {
    browser = await chromium.launch({
      headless: process.env.HEADED !== '1',
      executablePath: process.env.CHROMIUM_PATH || undefined,
      args: process.env.SOFTWARE_GL === '1' ? ['--use-gl=angle', '--use-angle=swiftshader'] : []
    });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.setDefaultTimeout(45000);
    page.on('pageerror', (e) => console.error(e.message));
    await page.route('**/stats-core.js', (route) =>
      route.fulfill({
        path: path.join(path.dirname(require.resolve('stats-gl')), 'core.js'),
        contentType: 'text/javascript'
      })
    );
    const url = 'http://127.0.0.1:' + server.address().port + '/';
    for (const course of require('../src/ride').courses.keys()) {
      await page.goto(url);
      const stats = await page.evaluate(async (course) => {
        const { StatsCore } = await import('/stats-core.js');
        const stats = new StatsCore({ trackGPU: true, samplesLog: 60 });
        Ride.setCourse(course);
        const s = Ride.start('race', 'nova');
        s.night = course === 2;
        document.body.dataset.view = 'run';
        const canvas = document.getElementById('world');
        const gl = canvas.getContext('webgl2', {
          antialias: false,
          alpha: true,
          powerPreference: 'high-performance'
        });
        if (!gl) throw Error('WebGL 2 unavailable');
        await stats.init(gl);
        const draw = createCourse(canvas, 'full', [{ id: s.rider }, ...s.rivals.map((a) => ({ id: a.name }))]);
        if (canvas.dataset.graphics !== '3D') throw Error('3D required');
        const target = [28, 390, 820, 1405, 1930][course],
          input = Ride.empty();
        while (s.z < target) Ride.tick(s, input);
        window.captureRun = () => draw(s);
        // stats-gl aggregates all GPU queries that resolve together. Count how
        // many resolved in each poll to report a weighted mean per sample.
        let gpuMs = 0,
          resolved = 0;
        function poll() {
          const queued = stats.gpuQueries.length;
          stats.processGpuQueries();
          const count = queued - stats.gpuQueries.length;
          if (count) {
            gpuMs += stats.totalGpuDuration;
            resolved += count;
          }
        }
        const step = () => new Promise((resolve) => requestAnimationFrame(resolve));
        for (let i = -5; i < 40; i++) {
          await step();
          if (i < 0) {
            draw(s);
            continue;
          }
          stats.begin();
          draw(s);
          stats.end();
          poll();
          stats.updateAverages();
          stats.resetCounters();
        }
        for (let i = 0; i < 12 && stats.gpuQueries.length; i++) {
          await step();
          poll();
        }
        const cpu = stats.averageCpu.logs;
        const p = (arr, n) =>
          arr.length
            ? +arr
                .slice()
                .sort((a, b) => a - b)
                [Math.ceil(n * arr.length) - 1].toFixed(2)
            : null;
        const info = gl.getExtension('WEBGL_debug_renderer_info');
        const r = {
          course,
          target,
          device: gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
          cpuMedian: p(cpu, 0.5),
          cpuP95: p(cpu, 0.95),
          gpuSamples: resolved,
          gpuMean: resolved ? +(gpuMs / resolved).toFixed(2) : null
        };
        stats.dispose();
        return r;
      }, course);
      await page.addScriptTag({ path: require.resolve('spectorjs') });
      await page.evaluate(() => {
        const spector = new SPECTOR.Spector();
        spector.onCapture.add((c) => {
          const draws = c.commands.filter((a) => /^draw(Arrays|Elements)/.test(a.name));
          window.summary = {
            commands: c.commands.length,
            draws: draws.length,
            arrays: draws.filter((a) => a.name.startsWith('drawArrays')).length,
            indexed: draws.filter((a) => a.name.startsWith('drawElements')).length,
            binds: c.commands.filter((a) => a.name === 'bindFramebuffer').length
          };
        });
        spector.captureCanvas(document.getElementById('world'), 0, true);
        requestAnimationFrame(() => window.captureRun());
      });
      await page.waitForFunction(() => window.summary);
      const result = await page.evaluate(() => window.summary);
      if (!result.draws) throw Error('Empty Spector capture');
      console.log(JSON.stringify({ ...stats, ...result }));
    }
  } finally {
    await browser?.close();
    server.close();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
