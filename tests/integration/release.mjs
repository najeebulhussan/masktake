import { verifyLiveOutput } from './output.mjs';
import { verifyVideoScan } from './video-scan.mjs';
import { verifyBatch } from './batch.mjs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { mkdirSync, copyFileSync } from 'node:fs';
import { verifyOCR } from './verify.mjs';
const root = new URL('../../', import.meta.url);
const store = process.argv.includes('--store');
const dir = fileURLToPath(new URL('dist/store/', root));
const browser = await chromium.launch({
  executablePath: process.env.MASKTAKE_TEST_BROWSER || undefined,
  headless: true,
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, offline: true });
  page.setDefaultTimeout(18000);
  const failures = [];
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) failures.push('network request');
  });
  page.on('pageerror', (error) => failures.push(error.message.slice(0, 120)));
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 150));
  });
  page.on('dialog', (d) => d.accept());
  const click = (id) => page.locator('#' + id).click();
  const shot = async (name) => {
    if (!store) return;
    await page.locator('#toast').waitFor({ state: 'hidden' });
    await page.mouse.move(2, 2);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: dir + name + '.png' });
  };
  if (store) mkdirSync(dir, { recursive: true });
  await page.goto(new URL('dist/Masktake.html', root).href);
  await click('terminalDemo');
  assert.equal(await page.locator('#layers .layer').count(), 2);
  await shot('01-editor');
  await click('imageDemo');
  await click('scan');
  await click('abortAnalysis');
  await page.locator('#analysis').waitFor({ state: 'hidden' });
  assert.equal(await page.locator('#layers .layer').count(), 0);
  await verifyOCR(page);
  await shot('02-screenshot');
  await click('scan');
  await page.locator('#analysis').waitFor({ state: 'hidden' });
  assert.equal(await page.locator('#layers .layer').count(), 3, 'rescan is idempotent');
  await click('motionDemo');
  await click('track');
  await page.locator('#analysis').waitFor({ state: 'hidden' });
  console.log('Tracker', await page.locator('#toast').textContent());
  assert.equal(await page.locator('#dots i').count(), 61);
  await click('undo');
  assert.equal(await page.locator('#dots i').count(), 0);
  await click('redo');
  const seek = async (n) =>
    page.locator('#scrub').evaluate((el, n) => {
      el.value = n;
      el.dispatchEvent(new Event('input'));
    }, n);
  await seek(2.5);
  await shot('03-tracking');
  assert.equal(await page.locator('#layers .tile.blur').count(), 1, 'tracking keeps Blur');
  await click('solidify');
  await page.locator('#formats [data-value=webm]').click();
  await click('export');
  await page.locator('#save').waitFor();
  const check = await page.locator('#output video').evaluate(async (video) => {
    if (video.readyState < 2) await new Promise((r) => (video.onloadeddata = r));
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const results = [];
    for (const t of [0.01, 1, 2.5, 4, 4.95]) {
      await new Promise((r) => {
        video.onseeked = r;
        video.currentTime = t;
      });
      ctx.drawImage(video, 0, 0);
      let green = 0,
        dark = 0;
      const pixels = ctx.getImageData(0, canvas.height * 0.49, canvas.width, 8).data;
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 1] > 185 && pixels[i + 2] < 165) green++;
        if (pixels[i + 2] < 105 && Math.abs(pixels[i + 2] - pixels[i + 1]) < 25) dark++;
      }
      results.push({ green, dark });
    }
    return results;
  });
  assert.ok(
    check.every((o) => o.green === 0 && o.dark > 1150 && o.dark < 2400),
    JSON.stringify(check),
  );
  console.log('PASS five decoded frames contain the cover and no visible green badge');
  await click('close');
  // Make a real WebM without a cover. Reimport it and use a second decoder
  // for tracking. This exercises seeking into compressed media.
  await click('motionDemo');
  await page.locator('#layers [aria-label^="Delete"]').click();
  await page.locator('#formats [data-value=webm]').click();
  await click('export');
  await page.locator('#save').waitFor();
  const download = page.waitForEvent('download');
  await click('save');
  const file = await (await download).path();
  await click('close');
  await page.locator('#file').setInputFiles({
    name: 'sample.webm',
    mimeType: 'video/webm',
    buffer: (await import('node:fs')).readFileSync(file),
  });
  await page.getByText('sample.webm', { exact: true }).waitFor();
  assert.ok(await page.locator('#compare').isHidden(), 'comparison disabled on imports');
  const box = await page.locator('#view').boundingBox();
  await page.mouse.move(box.x + (box.width * 140) / 1440, box.y + (box.height * 350) / 810);
  await page.mouse.down();
  await page.mouse.move(box.x + (box.width * 488) / 1440, box.y + (box.height * 456) / 810, {
    steps: 8,
  });
  await page.mouse.up();
  assert.equal(
    await page.locator('#layers .tile.blur').count(),
    1,
    'dragging on imported video starts with Blur',
  );
  await click('track');
  await page.locator('#analysis').waitFor({ state: 'hidden', timeout: 60000 });
  console.log('Imported clip', await page.locator('#toast').textContent());
  assert.ok((await page.locator('#dots i').count()) >= 60);
  await seek(4.9);
  await page
    .waitForFunction(
      () => Math.abs(parseFloat(document.getElementById('selection').style.left) - 65.2) < 1,
      null,
      { timeout: 2500 },
    )
    .catch(async (err) => {
      console.log('Final mask position', await page.locator('#selection').getAttribute('style'));
      throw err;
    });
  for (const width of [320, 375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'overflow at ' + width,
    );
  }
  await verifyBatch(page, shot);
  await verifyVideoScan(page, shot);
  await verifyLiveOutput(page, shot);
  assert.deepEqual(failures, []);
  console.log('PASS imported video, responsive layout and offline execution');
  if (store) {
    copyFileSync(new URL('dist/extension/icon-128.png', root), dir + 'icon-128.png');
    for (const [width, height] of [
      [440, 280],
      [1400, 560],
    ]) {
      await page.setViewportSize({ width, height });
      await page.goto(new URL('tools/store-art.html', root).href);
      await page.screenshot({ path: dir + 'promo-' + width + 'x' + height + '.png' });
    }
  }
} finally {
  await browser.close();
}
