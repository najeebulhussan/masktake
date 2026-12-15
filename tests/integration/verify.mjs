import assert from 'node:assert/strict';

// Only fictional examples are used. Check rendered pixels, not just the layer count.
export async function verifyOCR(page) {
  await page.locator('#imageDemo').click();
  await page.locator('#scan').click();
  await page.locator('#analysis').waitFor({ state: 'hidden', timeout: 60000 });
  const status = await page.locator('#toast').textContent();
  console.log('OCR', status);
  const labels = await page.locator('#layers .layer span').allTextContents();
  assert.equal(labels.length, 3, status);
  for (const kind of ['Email', 'IP address', 'Number'])
    assert.ok(
      labels.some((s) => s.startsWith(kind)),
      kind,
    );
  await page.locator('#undo').click();
  assert.equal(await page.locator('#layers .layer').count(), 0);
  await page.locator('#redo').click();
  assert.equal(await page.locator('#layers .tile.blur').count(), 3, 'OCR starts with Blur');
  assert(await page.locator('#caution').isVisible());
  await page.locator('#solidify').click();
  assert.equal(await page.locator('#layers .tile.ink').count(), 3);
  await page.locator('#export').click();
  await page.locator('#save').waitFor();
  const pixels = await page.locator('#output img').evaluate(async (img) => {
    await img.decode();
    const surface = document.createElement('canvas');
    surface.width = img.naturalWidth;
    surface.height = img.naturalHeight;
    const ctx = surface.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const peak = (x, y) => {
      const rgb = ctx.getImageData(
        (x * surface.width) / 1440,
        (y * surface.height) / 810,
        1,
        1,
      ).data;
      return Math.max(rgb[0], rgb[1], rgb[2]);
    };
    return [326, 466, 606].map((y) => [peak(700, y), peak(590, y)]);
  });
  for (const [inside, outside] of pixels)
    assert.ok(inside < 100 && outside > 200, JSON.stringify(pixels));
  console.log('PASS three opaque regions and unmasked surroundings in exported PNG');
  await page.locator('#close').click();
  await page.locator('#undo').click();
  assert.equal(await page.locator('#layers .tile.blur').count(), 3);
}
