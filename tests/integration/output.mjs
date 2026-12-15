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
export async function verifyScreenOutput(page, fixture = false, site = null) {
  const id = (name) => page.locator('#' + name);
  const click = (name) => id(name).click();
  await page.bringToFront();
  await click('stream');
  await click('streamChoose');
  await id('streamBar').waitFor({ state: 'visible', timeout: 15000 });
  assert(await id('live').isHidden());
  assert(await id('feedToggle').isDisabled());
  if (site) {
    // Only the CI runner's disposable tab is modified. Place a distinctive
    // label under the standard Add rectangle before enabling Follow.
    await site.evaluate(() => {
      const target = document.createElement('div');
      target.id = 'followTarget';
      target.style.cssText =
        'position:fixed;left:36vw;top:46vh;width:28vw;height:8vh;z-index:9999;background:linear-gradient(90deg,#111 18%,white 18% 29%,#111 29% 36%,white 36% 65%,#111 65% 93%,white 93%)';
      document.body.append(target);
    });
    await page.waitForFunction(() => {
      const c = document.getElementById('view');
      return c.getContext('2d').getImageData(c.width / 2, c.height / 2, 1, 1).data[2] > 200;
    });
  }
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
  } else {
    if (site) {
      await page.keyboard.press('Escape');
      await click('followToggle');
      assert.equal(await id('followStatus').textContent(), 'Following 1 mask');
      await click('feedToggle');
      await site.locator('#followTarget').evaluate((el) => (el.style.left = '39vw'));
      await page.waitForFunction(
        () => parseFloat(document.querySelector('#followMarks div').style.left) > 36,
      );
      const edge = await output
        .locator('canvas')
        .evaluate((c) =>
          Array.from(c.getContext('2d').getImageData(c.width * 0.675, c.height * 0.5, 1, 1).data),
        );
      assert.deepEqual(edge, [16, 16, 22, 255]);
      await site.locator('#followTarget').evaluate((el) => el.remove());
      await id('retryFollow').waitFor({ state: 'visible' });
      assertBlack(await pixels(output));
      assert(await id('feedToggle').isDisabled());
      console.log('PASS live tracking on a captured tab, moving Ink pixels and automatic shield');
    }
    await click('stopOutput');
  }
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
  await verifyFollowDemo(page, shot);
  await verifyMultipleFollowers(page);
  console.log(
    'PASS output rehearsal, separate audience window, portrait fit, reset, mute and source resize',
  );
}
async function verifyFollowDemo(page, shot) {
  const id = (name) => page.locator('#' + name);
  const click = (name) => id(name).click();
  await page.setViewportSize({ width: 1280, height: 800 });
  await click('stream');
  await click('followTry');
  assert.equal(await id('followStatus').textContent(), 'Following 1 mask');
  assert.equal(await page.locator('#layers .tile.blur').count(), 1);
  await id('slate').selectOption('black');
  const popup = await openOutput(page);
  await page.bringToFront();
  assertBlack(await pixels(popup));
  const x = await id('followMarks')
    .locator('div')
    .evaluate((m) => parseFloat(m.style.left));
  await click('feedToggle');
  await page.waitForFunction(
    (left) =>
      Math.abs(parseFloat(document.querySelector('#followMarks div').style.left) - left) > 4,
    x,
  );
  assert.equal(await id('streamStatus').textContent(), 'Feed live');
  assert(await id('followToggle').isHidden());
  await shot('08-live-follow');
  await click('testLoss');
  assertBlack(await pixels(popup));
  assert.equal(await id('followStatus').textContent(), 'Tracking lost');
  assert(await id('feedToggle').isDisabled());
  await click('retryFollow');
  assertBlack(await pixels(popup));
  assert(await id('feedToggle').isEnabled());
  await click('feedToggle');
  assert.notDeepEqual((await pixels(popup)).center, [0, 0, 0]);
  await popup.keyboard.press('Escape');
  assertBlack(await pixels(popup));
  await click('duplicate');
  assert.equal(await page.locator('.followBadge').count(), 1, 'duplicates start fixed');
  await click('undo');
  assert.equal(
    await id('followStatus').textContent(),
    'Tracking lost',
    'undo must not revive old samples',
  );
  assert(await id('feedToggle').isDisabled());
  for (const width of [320, 375, 610, 768, 981, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    assert(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.querySelector('#followPanel').scrollWidth <=
            document.querySelector('#followPanel').clientWidth,
      ),
      'follow overflow at ' + width,
    );
  }
  await click('followToggle');
  assert.equal(await id('followStatus').textContent(), 'Live Follow');
  assertBlack(await pixels(popup));
  await click('stopOutput');
  assert.equal(await page.locator('#followMarks div').count(), 0);
  assert(await id('followPanel').isHidden());
  console.log('PASS live plate, loss, manual retry, history and small screens');
}

// Move three patterns independently through the actual capture reader. The orange
// background and a red loss frame make accidental viewer copies easy to detect.
async function verifyMultipleFollowers(page) {
  const id = (name) => page.locator('#' + name);
  const click = (name) => id(name).click();
  await page.evaluate(() => {
    navigator.mediaDevices.getDisplayMedia = async () => {
      const c = document.createElement('canvas');
      c.width = 640;
      c.height = 360;
      const p = c.getContext('2d');
      const f = (window.moving = { offset: 0, lost: false });
      const paint = () => {
        p.fillStyle = '#ff9733';
        p.fillRect(0, 0, 640, 360);
        if (f.lost) {
          p.fillStyle = '#f20000';
          p.fillRect(0, 0, 45, 45);
        }
        [60, 160, 260].forEach((y, i) => {
          if (i === 1 && f.lost) return;
          const x = 240 + (i === 1 ? -f.offset : f.offset);
          p.fillStyle = '#111';
          p.fillRect(x, y, 144, 40);
          p.fillStyle = '#fff';
          p.fillRect(x + 6, y + 6, 20 + i * 13, 28);
          p.fillRect(x + 66, y + 3, 33, 17);
          p.fillRect(x + 109, y + 15, 27, 22);
        });
      };
      paint();
      const stream = c.captureStream(24);
      f.timer = setInterval(paint, 50);
      f.track = stream.getVideoTracks()[0];
      return stream;
    };
  });
  await click('stream');
  await click('streamChoose');
  await id('streamBar').waitFor({ state: 'visible' });
  await click('add');
  await click('solidify');
  await click('adjust');
  const field = async (axis, value) => {
    await id('box' + axis).fill(String(value));
    await id('box' + axis).press('Enter');
  };
  await field('W', 152);
  await field('H', 48);
  await field('X', 236);
  for (const y of [56, 156, 256]) {
    if (y !== 56) await click('duplicate');
    await field('X', 236);
    await field('Y', y);
    await click('followToggle');
  }
  assert.equal(await id('followStatus').textContent(), 'Following 3 masks');
  await click('add');
  assert(await id('followToggle').isDisabled(), 'bounded to three');
  await page.locator('#layers .layer:last-child button').last().click();
  await id('slate').selectOption('black');
  await id('profile').selectOption('native');
  const output = await openOutput(page);
  await page.bringToFront();
  await click('feedToggle');
  assert.equal(await id('streamStatus').textContent(), 'Feed live');
  // Inspect every draw to the audience canvas, including transient output
  // between a source change and the shield becoming visible.
  await output.evaluate(() => {
    const ctx = document.querySelector('canvas').getContext('2d');
    const draw = ctx.drawImage.bind(ctx);
    window.frames = [];
    ctx.drawImage = (...args) => {
      draw(...args);
      const rgb = (x, y) => Array.from(ctx.getImageData(x, y, 1, 1).data.slice(0, 3));
      window.frames.push([rgb(10, 10), rgb(311, 80), rgb(311, 180), rgb(311, 280)]);
    };
  });
  for (const offset of [16, 32, 48]) {
    await page.evaluate((dx) => (window.moving.offset = dx), offset);
    await page.waitForFunction(
      (dx) =>
        [...document.querySelectorAll('#followMarks div')].every(
          (m, i) => Math.abs(parseFloat(m.style.left) * 6.4 - 236 - (i === 1 ? -dx : dx)) < 3,
        ),
      offset,
    );
    const rows = await output.locator('canvas').evaluate((c, dx) => {
      const p = c.getContext('2d');
      return [80, 180, 280].map((y, i) => {
        const x = 240 + (i === 1 ? -dx : dx);
        return Array.from(p.getImageData(x, y, 144, 1).data).every(
          (v, j) => v === [16, 16, 22, 255][j % 4],
        );
      });
    }, offset);
    assert.deepEqual(rows, [true, true, true]);
  }
  await page.evaluate(() => (window.moving.lost = true));
  await id('retryFollow').waitFor({ state: 'visible' });
  assertBlack(await pixels(output));
  assert(await id('feedToggle').isDisabled());
  assert.equal(await page.locator('.followBadge.lost').count(), 1);
  const frames = await output.evaluate(() => window.frames);
  assert.ok(frames.length >= 3);
  for (const [corner, ...centers] of frames) {
    if (corner[0] === 0) continue;
    assert.ok(corner[1] > 100, 'rejected frame sent to viewer');
    for (const color of centers) assert.deepEqual(color, [16, 16, 22]);
  }
  await page.evaluate(() => (window.moving.lost = false));
  await page.waitForFunction(
    () => document.querySelector('#view').getContext('2d').getImageData(10, 10, 1, 1).data[1] > 100,
  );
  assertBlack(await pixels(output));
  assert(await id('feedToggle').isDisabled(), 'returning object must not auto-resume');
  await click('retryFollow');
  assertBlack(await pixels(output));
  await click('feedToggle');
  assert.equal(await id('streamStatus').textContent(), 'Feed live');
  await page.evaluate(() => window.moving.track.dispatchEvent(new Event('mute')));
  assertBlack(await pixels(output));
  assert.equal(await page.locator('.followBadge.lost').count(), 3);
  assert(await id('feedToggle').isDisabled());
  await click('stopOutput');
  await page.evaluate(() => {
    clearInterval(window.moving.timer);
    delete window.moving;
  });
  console.log(
    'PASS three independent targets, viewer pixels, loss frame blocked, no automatic resume and mute',
  );
}
