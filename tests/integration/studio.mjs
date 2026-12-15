// Render the public GIF with the same editor a user opens. Exercise both
// pre-authored animation and tracking based only on the actual sample pixels.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { plateAt } from '../../src/coast.js';
const dist = new URL('../../dist/', import.meta.url);
const browser = await chromium.launch({
  executablePath: process.env.MASKTAKE_TEST_BROWSER || undefined,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    offline: true,
    reducedMotion: 'reduce',
  });
  const faults = [];
  page.on('pageerror', (e) => faults.push(e.message.slice(0, 120)));
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) faults.push('Unexpected HTTP request');
  });
  page.setDefaultTimeout(20000);
  await page.goto(new URL('Masktake.html', dist).href);
  const id = (name) => page.locator('#' + name);
  const click = (name) => id(name).click();
  const choose = async (what, value) =>
    page.locator('#' + what + ' [data-value=' + value + ']').click();
  const seek = async (t) =>
    id('scrub').evaluate((el, t) => {
      el.value = t;
      el.dispatchEvent(new Event('input'));
    }, t);
  const exportAs = async (type) => {
    await choose('formats', type);
    await click('export');
    await id('save').waitFor({ timeout: 60000 });
  };
  const platePixels = async (selector) =>
    page.locator(selector).evaluate(async (el) => {
      if (el.decode) await el.decode();
      const c = document.createElement('canvas');
      c.width = el.naturalWidth || el.width;
      c.height = el.naturalHeight || el.height;
      const ctx = c.getContext('2d');
      ctx.drawImage(el, 0, 0);
      const sx = c.width / 1440,
        sy = c.height / 810;
      const data = ctx.getImageData(499 * sx, 507 * sy, 143 * sx, 36 * sy).data;
      let edge = 0,
        peak = 0;
      for (let i = 4; i < data.length; i += 4) {
        edge += Math.abs(data[i] - data[i - 4]);
        peak = Math.max(peak, data[i]);
      }
      return { edge: (4 * edge) / data.length, peak };
    });
  assert.equal(await id('name').textContent(), 'coastal-drive.webm');
  assert.equal(await id('scrub').inputValue(), '3', 'reduced motion opens on a paused frame');
  assert.equal(await page.locator('#dots i').count(), 73);
  const blurred = await platePixels('#view');
  await click('compare');
  const raw = await platePixels('#view');
  assert.ok(raw.edge > blurred.edge * 3, JSON.stringify({ raw, blurred }));
  // Export while comparing. The file must never borrow the original preview.
  await exportAs('png');
  const png = await platePixels('#output img');
  assert.ok(png.edge < raw.edge * 0.5 && png.peak > 110, JSON.stringify({ png, raw }));
  assert.match(await id('review').textContent(), /recognizable/);
  assert.equal(await id('compare').getAttribute('aria-pressed'), 'false');
  // Intercept only the clipboard write inside this disposable browser.
  // Check the actual exported blob without writing a user's OS clipboard.
  const clipboard = await page.evaluate(async () => {
    if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') return 'unsupported';
    const expected = document.querySelector('#output img');
    const source = document.createElement('canvas');
    source.width = expected.naturalWidth;
    source.height = expected.naturalHeight;
    const ctx = source.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(expected, 0, 0);
    const bytes = () => ctx.getImageData(0, 0, source.width, source.height).data;
    const rendered = bytes();
    return await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('Copy timed out')), 4000);
      Object.defineProperty(navigator.clipboard, 'write', {
        configurable: true,
        value: async (items) => {
          const file = await items[0].getType('image/png');
          const image = await createImageBitmap(file);
          ctx.clearRect(0, 0, source.width, source.height);
          ctx.drawImage(image, 0, 0);
          clearTimeout(timer);
          resolve(bytes().every((v, i) => v === rendered[i]));
          image.close();
        },
      });
      document.querySelector('#copyImage').click();
    });
  });
  assert.equal(clipboard, true);
  console.log('PASS clipboard payload equals the reviewed PNG');
  await click('close');
  await choose('styles', 'mosaic');
  await id('strength').fill('83');
  assert.equal(await id('powerValue').textContent(), '83');
  const mosaic = await platePixels('#view');
  assert.ok(mosaic.edge < raw.edge && mosaic.peak > 115);
  await click('solidify');
  assert.equal((await platePixels('#view')).peak, 16);
  await click('undo');
  assert.equal(await id('strength').inputValue(), '83');
  await click('lockMask');
  assert.equal(await id('track').isDisabled(), true);
  assert.equal(await id('strength').isDisabled(), true);
  assert.equal(await page.locator('#layers [aria-label^="Delete"]').isDisabled(), true);
  await click('duplicate');
  assert.equal(await page.locator('#layers .layer').count(), 2);
  await choose('styles', 'ink');
  // Overlapping mosaic cannot weaken a newly applied solid cover.
  assert.equal(
    await id('view').evaluate((el) => el.getContext('2d').getImageData(570, 530, 1, 1).data[0]),
    16,
  );
  await click('undo');
  await click('adjust');
  await id('boxW').fill('226');
  await id('boxW').press('Tab');
  assert.equal(await id('boxW').inputValue(), '226');
  const width = () => id('view').evaluate((c) => c.getBoundingClientRect().width);
  const original = await width();
  await id('zoom').selectOption('2');
  assert.ok(Math.abs((await width()) - original * 2) < 2);
  await id('stepNext').click();
  assert.ok(Math.abs(Number(await id('scrub').inputValue()) - 3.083) < 0.01);
  await id('stepBack').click();
  assert.equal(await id('scrub').inputValue(), '3');
  console.log(
    'PASS original, blur, PNG export, mosaic, ink, undo, lock, duplicate, size, zoom and frame steps',
  );
  await click('carDemo');
  assert.equal(await id('zoom').inputValue(), '1');
  await click('track');
  await id('analysis').waitFor({ state: 'hidden' });
  assert.match(await id('toast').textContent(), /Added 73 points/);
  for (let n = 0; n <= 72; n++) {
    const t = n / 12;
    await seek(t);
    const box = await id('selection').evaluate((el) => [
      parseFloat(el.style.left) * 14.4,
      parseFloat(el.style.top) * 8.1,
    ]);
    const target = plateAt(t);
    assert.ok(
      Math.abs(box[0] - target.x * 1440) < 4 && Math.abs(box[1] - target.y * 810) < 4,
      JSON.stringify({ n, box, target }),
    );
  }
  console.log('PASS all 73 independently tracked positions stay within four source pixels');
  await seek(3);
  if (process.argv.includes('--store')) {
    mkdirSync(new URL('store/', dist), { recursive: true });
    await id('toast').waitFor({ state: 'hidden' });
    await page.mouse.move(1, 1);
    await page.evaluate(() => scrollTo(0, 0));
    await page.screenshot({ path: fileURLToPath(new URL('store/04-moving-car.png', dist)) });
  }
  await id('edge').selectOption('720');
  await exportAs('gif');
  const download = page.waitForEvent('download');
  await click('save');
  const path = fileURLToPath(new URL('site/moving-car.gif', dist));
  await (await download).saveAs(path);
  const data = readFileSync(path);
  assert.equal(data.toString('ascii', 0, 6), 'GIF89a');
  assert.equal(data.readUInt16LE(6), 720);
  assert.ok(data.length > 60000 && data.length < 10000000);
  console.log('PASS animated GIF', data.length, 'bytes');
  await click('close');
  await exportAs('webm');
  const sampleTimes = [0.01, 1.5, 3, 4.5, 5.94];
  const peaks = await page.locator('#output video').evaluate(
    async (video, positions) => {
      if (video.readyState < 2) await new Promise((r) => (video.onloadeddata = r));
      const c = document.createElement('canvas');
      c.width = video.videoWidth;
      c.height = video.videoHeight;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      const result = [];
      for (const { t, x, y, w, h } of positions) {
        await new Promise((r) => {
          video.onseeked = r;
          video.currentTime = t;
        });
        ctx.drawImage(video, 0, 0);
        const data = ctx.getImageData(
          (x + w * 0.25) * c.width,
          (y + h * 0.33) * c.height,
          w * 0.5 * c.width,
          h * 0.34 * c.height,
        ).data;
        let min = 255,
          max = 0;
        for (let i = 0; i < data.length; i += 4) {
          min = Math.min(min, data[i]);
          max = Math.max(max, data[i]);
        }
        result.push([min, max]);
      }
      return result;
    },
    sampleTimes.map((t) => ({ t, ...plateAt(t) })),
  );
  console.log('Decoded WebM plate red ranges', JSON.stringify(peaks));
  assert.ok(peaks.every(([min, max]) => min > 75 && max > 140 && max - min < 128));
  await click('close');
  await id('speed').selectOption('0.5');
  await click('play');
  await page.waitForFunction(() => Number(document.querySelector('#scrub').value) > 3.07);
  await click('play');
  assert.ok(Number(await id('scrub').inputValue()) > 3);
  for (const width of [320, 375, 540, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 810 });
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'overflow at ' + width,
    );
  }
  assert.deepEqual(faults, []);
  console.log('PASS tracked blur in WebM, slow playback, responsive layout and offline mode');
} finally {
  await browser.close();
}
