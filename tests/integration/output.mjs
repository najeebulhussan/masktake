import assert from 'node:assert/strict';

async function openOutput(page) {
  const opened = page.context().waitForEvent('page', { timeout: 15000 });
  await page.locator('#openOutput').click();
  const output = await opened;
  await output.locator('canvas').waitFor({ state: 'visible', timeout: 10000 });
  assert.equal(await output.title(), 'Masktake Output');
  assert.deepEqual(
    await output.evaluate(() => [
      window.opener === null,
      document.body.childElementCount,
      document.body.textContent,
    ]),
    [true, 1, ''],
  );
  return output;
}
function pixels(output) {
  return output.locator('canvas').evaluate((c) => {
    const p = c.getContext('2d');
    const rgb = (x, y) =>
      Array.from(p.getImageData(c.width * x, c.height * y, 1, 1).data.slice(0, 3));
    return {
      size: [c.width, c.height],
      center: rgb(0.5, 0.5),
      margin: rgb(0.25, 0.5),
      top: rgb(0.5, 0.02),
    };
  });
}
function assertBlack(box) {
  for (const key of ['center', 'margin', 'top']) assert.deepEqual(box[key], [0, 0, 0]);
}

// Exercise an actual browser-selected capture source on the isolated CI display.
// The same checks also run with an animated synthetic track while offline.
export async function verifyScreenOutput(page, fixture = false) {
  const id = (name) => page.locator('#' + name);
  const click = (name) => id(name).click();
  await page.bringToFront();
  await click('stream');
  await click('streamChoose');
  await id('streamBar').waitFor({ state: 'visible', timeout: 15000 });
  assert(await id('live').isHidden());
  assert(await id('feedToggle').isDisabled());
  await click('add');
  assert.equal(await page.locator('#layers .tile.blur').count(), 1);
  await click('solidify');
  await id('slate').selectOption('black');
  await id('profile').selectOption('native');
  const output = await openOutput(page);
  await page.bringToFront();
  assertBlack(await pixels(output));
  await click('feedToggle');
  assert(await id('add').isDisabled());
  assert(await id('profile').isDisabled());
  assert(await id('undo').isDisabled());
  const shot = await pixels(output);
  assert.deepEqual(shot.center, [16, 16, 22], 'only the composited Ink layer reaches viewers');
  assert.ok(
    shot.margin[0] > 180 && shot.margin[1] < 155 && shot.margin[2] < 90,
    JSON.stringify(shot),
  );
  await page.keyboard.press('Escape');
  assertBlack(await pixels(output));
  assert(await id('add').isEnabled());
  await click('undo');
  assertBlack(await pixels(output));
  await click('redo');
  assertBlack(await pixels(output));
  await click('feedToggle');
  if (fixture) {
    // Consume the audience canvas as a second video stream. Check that
    // movement reaches this consumer while the covered pixels stay dark.
    await output.evaluate(() => {
      const [track] = document.querySelector('canvas').captureStream(15).getVideoTracks();
      window.receiver = {
        track,
        reader: new MediaStreamTrackProcessor({ track }).readable.getReader(),
      };
    });
    await page.evaluate(() => (window.fixture.color = '#16be80'));
    await output.evaluate(async () => {
      const { reader, track } = window.receiver;
      const timer = setTimeout(() => reader.cancel(), 12000);
      const surface = document.createElement('canvas');
      surface.width = 640;
      surface.height = 360;
      const ctx = surface.getContext('2d', { willReadFrequently: true });
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) throw Error('Second consumer did not receive the new frame');
          ctx.drawImage(value, 0, 0);
          value.close();
          if (ctx.getImageData(320, 180, 1, 1).data[0] > 40) throw Error('Unmasked output');
          if (ctx.getImageData(160, 180, 1, 1).data[1] > 170) break;
        }
      } finally {
        clearTimeout(timer);
        track.stop();
        await reader.cancel();
        delete window.receiver;
      }
    });
    const next = await pixels(output);
    assert.deepEqual(next.size, [640, 360]);
    assert.deepEqual(next.center, [16, 16, 22]);
    assert.deepEqual(next.margin, [22, 190, 128]);
    await page.evaluate(() => window.fixture.track.dispatchEvent(new Event('mute')));
    assertBlack(await pixels(output));
    assert(await id('add').isEnabled());
    await click('feedToggle');
    await page.evaluate(() => (window.fixture.canvas.width = 800));
    await id('streamBar').waitFor({ state: 'hidden' });
    assert.equal(await page.evaluate(() => window.fixture.track.readyState), 'ended');
    assert.match(await id('toast').textContent(), /frame changed/);
    await page.evaluate(() => {
      clearInterval(window.fixture.timer);
      delete window.fixture;
    });
  } else await click('stopOutput');
  if (!output.isClosed()) await output.waitForEvent('close', { timeout: 5000 });
  assert(await id('capture').isEnabled());
  console.log(
    'PASS',
    fixture ? 'synthetic' : 'native',
    'output, ink pixels, shield and clean shutdown',
  );
}

export async function verifyLiveOutput(page, shot) {
  const id = (name) => page.locator('#' + name);
  const click = (name) => id(name).click();
  await page.setViewportSize({ width: 1280, height: 800 });
  await click('stream');
  await click('streamTry');
  assert.equal(await id('streamStatus').textContent(), 'Standby');
  assert.equal(await page.locator('#layers .tile.blur').count(), 3);
  assert(await id('export').isHidden());
  const popup = await openOutput(page);
  await page.bringToFront();
  const before = await pixels(popup);
  assert.deepEqual(before.size, [1280, 720]);
  assert.equal(await id('streamStatus').textContent(), 'Shield on');
  await click('feedToggle');
  assert.equal(await id('streamStatus').textContent(), 'Feed live');
  assert(await id('add').isDisabled());
  assert.notDeepEqual(await pixels(popup), before);
  await shot('07-live-output');
  await popup.keyboard.press('Escape');
  assert.deepEqual(await pixels(popup), before);
  assert(await id('add').isEnabled());
  await id('profile').selectOption('1920x1080');
  assert.deepEqual((await pixels(popup)).size, [1920, 1080]);
  await id('profile').selectOption('720x1280');
  await id('slate').selectOption('black');
  assertBlack(await pixels(popup));
  await click('feedToggle');
  const portrait = await pixels(popup);
  assert.deepEqual(portrait.size, [720, 1280]);
  assert.deepEqual(portrait.top, [0, 0, 0], 'fit rather than cropping');
  assert.notDeepEqual(portrait.center, [0, 0, 0]);
  await page.keyboard.press('Delete');
  assert.equal(await page.locator('#layers .layer').count(), 3);
  await popup.close();
  await page.waitForFunction(() => document.getElementById('feedToggle').disabled);
  assertBlack(
    await id('program').evaluate((c) => {
      const p = c.getContext('2d');
      const at = (x) => Array.from(p.getImageData(x, 500, 1, 1).data.slice(0, 3));
      return { center: at(360), margin: at(100), top: at(20) };
    }),
  );
  assert(await id('add').isEnabled());
  for (const width of [320, 375, 450, 540, 768, 920, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    assert(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          ['streamBar', 'streamPanel'].every((id) => {
            const el = document.getElementById(id);
            return el.scrollWidth <= el.clientWidth;
          }),
      ),
      'stream overflow at ' + width,
    );
  }
  const reopen = await openOutput(page);
  assertBlack(await pixels(reopen));
  await click('stopOutput');
  assert(await id('streamBar').isHidden());
  assert(await id('export').isVisible());
  await page.evaluate(() => {
    navigator.mediaDevices.getDisplayMedia = async (opts) => {
      if (opts.audio !== false || opts.selfBrowserSurface !== 'exclude')
        throw Error('capture constraint');
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 360;
      const pen = canvas.getContext('2d');
      const state = (window.fixture = { canvas, color: '#ff7722' });
      const paint = () => {
        pen.fillStyle = state.color;
        pen.fillRect(0, 0, canvas.width, canvas.height);
      };
      paint();
      const stream = canvas.captureStream(20);
      state.track = stream.getVideoTracks()[0];
      state.timer = setInterval(paint, 60);
      return stream;
    };
  });
  await verifyScreenOutput(page, true);
  console.log(
    'PASS output rehearsal, separate audience window, portrait fit, reset, mute and source resize',
  );
}
