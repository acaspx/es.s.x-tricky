// Optional browser checks against the shipping HTML and server, no game test hooks.
'use strict';
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { chromium } = require('playwright');
const { courses, forks } = require('../src/ride');

async function verifyMenu(page) {
  assert.equal(await page.locator('#lighting, #courseNo, #riderNo, #raceNumber, #backNumber, #lightName').count(), 0);
  for (const [i, course] of courses.entries()) {
    await page.click('#mountains');
    const saved = await page.textContent('#courseName');
    const strip = page.locator('.postcards button');
    await strip.nth(i).click();
    assert.equal(await page.textContent('#courseName'), saved);
    assert.equal(await strip.nth(i).getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('.faceMap').count(), 1);
    assert.equal(await page.locator('.descent g.gap').count(), course.gaps.length);
    assert.equal(await page.locator('.descent g.drop').count(), course.park.drops.length);
    assert.equal(await page.locator('.descent g.wire').count(), 1);
    assert.equal(await page.locator('.descent .linesDown').count(), forks.length + 1);
    assert.equal(await page.locator('.descent text, .descent .leader, #mountainIndex').count(), 0);
    if (i >= 5) {
      assert.equal(await page.getByRole('button',{name:'Go to Cups'}).textContent(), 'Go to Cups');
      assert.equal(await page.locator('#actions button:disabled').count(), 2);
      await page.getByRole('button',{name:'Back',exact:true}).click();
      continue;
    }
    assert.equal(await page.getByRole('button',{name:'Practice lines',exact:true}).count(), 1);
    await page.getByRole('button',{name:'Select course',exact:true}).click();
    assert.equal(await page.textContent('#courseName'), course.name);
    assert.equal(await page.textContent('#conditions'), course.conditions);
    assert.equal(await page.textContent('#windSpeed'), String(course.wind));
    assert.equal(await page.locator('#boardSpin, .peakData #windSpeed').count(), 0);
    assert.ok((await page.getAttribute('#mountains', 'aria-label')).includes('Wind ' + course.wind + ' km/h'));
    const preview = await page.locator('#peakArt').evaluate(async (art) => {
      const image = new Image();
      image.src = getComputedStyle(art, '::before').backgroundImage.split('"')[1];
      await image.decode();
      return {
        url: image.src,
        full:
          art.clientWidth === art.parentElement.clientWidth &&
          art.clientHeight === art.parentElement.clientHeight,
        animated: art.getAnimations({ subtree: true }).some((a) => a.playState === 'running')
      };
    });
    assert.ok(
      preview.url.endsWith('/assets/peaks/view-' + i + '.webp') && preview.full && preview.animated,
      JSON.stringify(preview)
    );
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(
    await page.locator('#peakArt').evaluate((art) => art.getAnimations({ subtree: true }).length),
    0
  );
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [1280, 720]
  ]) {
    await page.setViewportSize({ width, height });
    const fits = await page.evaluate(() => {
      const card = document.getElementById('mountains');
      const title = document.getElementById('courseName');
      const forecast = card.querySelector('.forecast');
      const wind = card.querySelector('.wind');
      const change = card.querySelector('.change');
      return (
        card.scrollWidth <= card.clientWidth + 1 &&
        card.scrollHeight <= card.clientHeight + 1 &&
        title.getBoundingClientRect().bottom < forecast.getBoundingClientRect().top &&
        wind.getBoundingClientRect().top >= forecast.getBoundingClientRect().bottom - 1 &&
        wind.getBoundingClientRect().bottom < change.getBoundingClientRect().top
      );
    });
    assert.ok(fits, 'Mountain card overflow at ' + width);
  }
  await page.click('#settings');
  await page.getByRole('button',{name:'Display',exact:true}).click();
  assert.equal(await page.locator('#light').count(), 1);
  await page.selectOption('#light', 'night');
  await page.click('#actions button');
  await page.reload();
  assert.equal(await page.textContent('#courseName'), courses[4].name);
  assert.equal(await page.getAttribute('#menu', 'data-light'), 'night');
  console.log('All course images, weather animations, reduced motion, layouts and lighting settings passed');
}

async function practice(page, mode) {
  await page.click('#settings');
  await page.getByRole('button',{name:'Display',exact:true}).click();
  await page.selectOption('#graphics', mode);
  await page.selectOption('#light', 'day');
  await page.click('#actions button');
  await page.evaluate(() => {
    const create = window.createCourse;
    window.createCourse = (...args) => {
      const draw = create(...args);
      return Object.assign((s) => {
        draw(s);
        window.lastAir = s.air;
      }, draw);
    };
  });
  await page.click('#mountains');
  await page.locator('.postcards button').nth(3).click();
  await page.locator('#actions button').filter({ hasText: 'Practice lines' }).click();
  assert.ok((await page.locator('.lines button').first().textContent()).includes(courses[3].cutback.name));
  await page.locator('.lines button').filter({ hasText: 'Cold Front' }).click();
  await page.waitForFunction(() => window.lastAir > 0);
  assert.equal(await page.getAttribute('#world', 'data-graphics'), mode === 'full' ? '3D' : 'classic');
  await page.keyboard.down('KeyX');
  await page.waitForFunction(() => window.lastAir === 0);
  await page.keyboard.up('KeyX');
  await page.waitForSelector('#overlay:not([hidden]) #heading');
  assert.equal(await page.textContent('#heading'), 'Line complete');
  await page.locator('#actions button').filter({ hasText: 'Menu' }).click();
  console.log('Whiteout Pass → Cold Front → trick landing passed in ' + mode);
}

async function main() {
  const { createGameServer } = await import('../server.mjs');
  const server = createGameServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH || undefined,
      headless: process.env.HEADED !== '1',
      args: process.env.SOFTWARE_GL === '1' ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : []
    });
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      reducedMotion: 'no-preference'
    });
    if (process.env.SOFTWARE_GL === '1') page.setDefaultTimeout(90000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.goto('http://127.0.0.1:' + server.address().port + '/');
    await page.click('#filmToggle');
    await verifyMenu(page);
    for (const mode of ['classic', 'full']) {
      await page.reload();
      await practice(page, mode);
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    server.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
