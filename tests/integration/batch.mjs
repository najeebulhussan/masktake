import { PNG } from 'pngjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crc32 } from '../../src/archive.js';

function extract(bytes) {
  const files = [];
  let pos = 0;
  while (bytes.readUInt32LE(pos) === 0x04034b50) {
    assert.equal(bytes.readUInt16LE(pos + 8), 0);
    const len = bytes.readUInt32LE(pos + 18),
      namesize = bytes.readUInt16LE(pos + 26);
    const name = bytes.subarray(pos + 30, pos + 30 + namesize).toString('ascii');
    assert.equal(name, 'masktake-' + String(files.length + 1).padStart(2, '0') + '.png');
    const begin = pos + 30 + namesize;
    const raw = bytes.subarray(begin, begin + len);
    assert.equal(crc32(raw), bytes.readUInt32LE(pos + 14));
    files.push(PNG.sync.read(raw));
    pos = begin + len;
  }
  assert.equal(bytes.readUInt32LE(pos), 0x02014b50);
  const footer = bytes.length - 22;
  assert.equal(bytes.readUInt32LE(footer), 0x06054b50);
  assert.equal(bytes.readUInt16LE(footer + 10), files.length);
  assert.equal(bytes.readUInt32LE(footer + 16), pos);
  assert.equal(bytes.readUInt32LE(footer + 12) + pos, footer);
  assert.equal(bytes.readUInt16LE(footer + 20), 0);
  return files;
}
function channel(img, x, y) {
  return img.data[4 * (y * img.width + x)];
}
export async function verifyBatch(page, shot) {
  const id = (k) => page.locator('#' + k),
    click = (k) => id(k).click();
  const ready = () => id('analysis').waitFor({ state: 'hidden', timeout: 90000 });
  const tab = (i) => page.locator('#batchTabs button').nth(i).click();
  const count = () => page.locator('#layers .layer').count();
  async function download() {
    const download = page.waitForEvent('download');
    await click('zipBatch');
    const file = await download;
    assert.equal(file.suggestedFilename(), 'masktake-images.zip');
    const raw = readFileSync(await file.path());
    assert(!raw.includes('private-name'));
    await ready();
    return extract(raw);
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await click('batchOpen');
  await click('tryBatch');
  assert.equal(await page.locator('#batchTabs button').count(), 3);
  assert(await id('zipBatch').isDisabled());
  await click('batchScan');
  await click('abortAnalysis');
  await ready();
  assert.equal(await count(), 0);
  await click('batchScan');
  await ready();
  console.log('Batch OCR', await id('toast').textContent());
  for (let i = 0; i < 3; i++) {
    await tab(i);
    const n = await count();
    assert.equal(n, 3, 'sample ' + (i + 1) + ' OCR masks');
    assert.equal(
      await page.locator('#layers .tile.blur').count(),
      3,
      'batch scan defaults to Blur',
    );
    await click('solidify');
    assert.equal(await page.locator('#layers .tile.ink').count(), 3);
  }
  await tab(0);
  await click('approve');
  assert.equal(await id('name').textContent(), 'Image 2 of 3');
  await shot('05-batch');
  for (const width of [320, 375, 620, 785, 820, 981, 1060, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    assert(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'batch overflow at ' + width,
    );
  }
  await click('approve');
  assert(await id('zipBatch').isDisabled());
  await click('approve');
  assert(await id('zipBatch').isEnabled());
  await tab(0);
  await click('undo');
  assert.equal(await page.locator('#layers .tile.blur').count(), 3);
  assert(await id('zipBatch').isDisabled());
  await click('undo');
  assert.equal(await count(), 0);
  assert(await id('zipBatch').isDisabled());
  await tab(1);
  assert.equal(await count(), 3);
  await tab(0);
  await click('redo');
  assert.equal(await page.locator('#layers .tile.blur').count(), 3);
  await click('redo');
  assert(await id('zipBatch').isDisabled());
  await click('approve');
  const files = await download();
  assert.equal(files.length, 3);
  for (const img of files) {
    assert.equal(img.width, 1440);
    assert.equal(img.height, 810);
    for (const y of [326, 466, 606]) {
      assert(
        channel(img, 700, y) < 100 && channel(img, 590, y) > 200,
        'opaque text area and untouched margin',
      );
    }
  }
  // Use two distinct, odd-size fixtures. Verify author names never enter the archive.
  const fixtures = [101, 201].map((width, i) => {
    const img = new PNG({ width, height: 99 });
    img.data.fill(255);
    for (let j = 0; j < img.data.length; j += 4) img.data[j] = i ? 208 : 181;
    return {
      name: 'private-name-' + i + '.png',
      mimeType: 'image/png',
      buffer: PNG.sync.write(img),
    };
  });
  await id('file').setInputFiles(fixtures);
  await ready();
  assert.equal(await id('name').textContent(), 'Image 1 of 2');
  await click('add');
  assert.equal(
    await page.locator('#layers .tile.blur').count(),
    1,
    'batch imports start with Blur',
  );
  await page.locator('#styles [data-value=ink]').click();
  await click('repeatMask');
  await click('repeatMask');
  await click('approve');
  assert.equal(await count(), 1);
  await click('undo');
  assert.equal(await count(), 0);
  await click('redo');
  await click('approve');
  assert(await id('zipBatch').isEnabled());
  await click('add');
  assert(await id('zipBatch').isDisabled());
  await click('undo');
  await click('approve');
  const output = await download();
  assert.equal(output.length, 2);
  for (const [i, img] of output.entries()) {
    assert.equal(img.width, i ? 201 : 101);
    assert.equal(img.height, 99);
    assert.equal(channel(img, Math.floor(img.width / 2), 49), 16);
    assert.equal(channel(img, 12, 12), i ? 208 : 181);
  }
  await id('file').setInputFiles([fixtures[0], { ...fixtures[1], buffer: Buffer.from('corrupt') }]);
  await ready();
  assert.equal(
    await id('batchCount').textContent(),
    '2 of 2 reviewed',
    'failed import keeps existing batch',
  );
  await click('batchRemove');
  assert.equal(await id('name').textContent(), 'Image 1 of 1');
  await click('example');
  assert(await id('queue').isHidden());
  assert(await id('export').isVisible());
  console.log(
    'PASS batch scan, review, undo, shared masks, PNG pixels, names, archive and recovery',
  );
}
