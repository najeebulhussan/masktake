import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

export async function verifyVideoScan(page, shot) {
  const id = (name) => page.locator('#' + name);
  const click = (name) => id(name).click();
  const count = () => page.locator('#layers .layer').count();
  const wait = () => id('analysis').waitFor({ state: 'hidden', timeout: 180000 });
  const scan = async () => {
    await click('videoScan');
    await wait();
  };
  const labels = () => page.locator('#locations strong').allTextContents();
  await page.setViewportSize({ width: 1280, height: 800 });
  await click('scanDemo');
  await scan();
  const detail = await id('toast').textContent();
  assert.deepEqual(await labels(), ['Email', 'IP address', 'Number'], detail);
  assert.equal(await count(), 0);
  assert.equal(await page.locator('#scanMarks i').count(), 6);
  assert.doesNotMatch(await id('videoReview').innerText(), /example|192\.0|123456/);
  assert.equal(await id('coverAll').textContent(), 'Blur all');
  await page.locator('#locations button[title^="Blur Email"]').click();
  assert.equal(await page.locator('#layers .tile.blur').count(), 1);
  assert.equal(await page.locator('#locations .soft').count(), 2);
  assert.equal(await count(), 1);
  await page.locator('#locations .uncovered').first().click();
  assert.equal(await id('now').textContent(), '0:02.5');
  assert(await id('scanFocus').isVisible());
  await shot('06-video-scan');
  for (const width of [320, 375, 540, 768, 981, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    assert.ok(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.getElementById('videoReview').scrollWidth <=
            document.getElementById('videoReview').clientWidth,
      ),
      'video review overflow at ' + width,
    );
  }
  await click('coverAll');
  assert.equal(await count(), 3);
  assert(await id('coverAll').isDisabled());
  assert.equal(await page.locator('#layers .tile.blur').count(), 3);
  assert.equal(await page.locator('#locations .covered').count(), 0);
  assert.equal(await page.locator('#locations .soft').count(), 6);
  assert.match(await id('scanSummary').textContent(), /3 blurred/);
  await click('undo');
  assert.equal(await count(), 1);
  await click('redo');
  await click('solidify');
  assert.equal(await page.locator('#locations .covered').count(), 6);
  assert.equal(await page.locator('#scanMarks .covered').count(), 6);
  await page.locator('#styles [data-value=blur]').click();
  assert.equal(await page.locator('#locations .soft').count(), 2);
  assert.equal(await page.locator('#locations .covered').count(), 4);
  await click('undo');
  await click('videoScan');
  await page.waitForFunction(() => document.getElementById('analysisProgress').value > 0, null, {
    timeout: 65000,
  });
  await click('abortAnalysis');
  await wait();
  assert.equal(await count(), 3);
  assert.equal(await page.locator('#locations .covered').count(), 6);
  await click('clearScan');
  assert(await id('videoReview').isHidden());
  assert.equal(await count(), 3);
  // Round-trip the rendered demo through the WebM encoder and a second decoder.
  await click('scanDemo');
  await page.locator('#formats [data-value=webm]').click();
  await id('rate').selectOption('6');
  await id('edge').selectOption('1280');
  await click('export');
  await id('save').waitFor({ timeout: 60000 });
  const download = page.waitForEvent('download');
  await click('save');
  const file = await (await download).path();
  await click('close');
  await id('file').setInputFiles({
    name: 'dispatch-import.webm',
    mimeType: 'video/webm',
    buffer: readFileSync(file),
  });
  await page.getByText('dispatch-import.webm', { exact: true }).waitFor();
  await id('scanDensity').selectOption('0.5');
  await scan();
  assert.deepEqual(
    await labels(),
    ['Email', 'IP address', 'Number'],
    await id('toast').textContent(),
  );
  await page.locator('#styles [data-value=ink]').click();
  assert.equal(await id('coverAll').textContent(), 'Cover all');
  await click('coverAll');
  assert.equal(await page.locator('#layers .tile.ink').count(), 3);
  await page.locator('#formats [data-value=webm]').click();
  await click('export');
  await id('save').waitFor({ timeout: 60000 });
  const pixels = await page.locator('#output video').evaluate(async (video) => {
    if (video.readyState < 2) await new Promise((r) => (video.onloadeddata = r));
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const values = [];
    for (const i of [0, 1, 2]) {
      await new Promise((r) => {
        video.onseeked = r;
        video.currentTime = 2 * i + 1;
      });
      ctx.drawImage(video, 0, 0);
      const red = (x) =>
        ctx.getImageData((x * canvas.width) / 1440, ((292 + 188 * i) * canvas.height) / 810, 1, 1)
          .data[0];
      values.push([red(160), red(575)]);
    }
    return values;
  });
  assert.ok(
    pixels.every(([inside, outside]) => inside < 70 && outside > 200),
    JSON.stringify(pixels),
  );
  await click('close');
  await id('left').press('ArrowRight');
  assert(await id('videoReview').isHidden());
  assert.equal(await count(), 3);
  assert.equal(await page.locator('#scanMarks i').count(), 0);
  console.log(
    'PASS offline video OCR, timestamps, cancellation, coverage, reimport and decoded WebM pixels',
  );
}
