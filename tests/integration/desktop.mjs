// Run only on a private virtual display in a disposable hosted runner.
// The temporary profile has no login or access to a user's desktop or browser.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';
import { verifyOCR } from './verify.mjs';
import { verifyScreenOutput } from './output.mjs';
import { PNG } from 'pngjs';

assert.equal(process.env.GITHUB_ACTIONS, 'true');
assert.equal(process.env.RUNNER_ENVIRONMENT, 'github-hosted');
assert.match(process.env.DISPLAY || '', /^:\d+$/);
const root = new URL('../../', import.meta.url);
const extension = fileURLToPath(new URL('dist/extension', root)).replace(/\/$/, '');
const fixtureTitle = 'Masktake disposable fixture';
const server = createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(`<!doctype html><title>${fixtureTitle}</title>
  <style>
    body {margin:0;height:250vh;background:#eb6724;color:#111;font:28px monospace}
    #address {position:absolute;left:80px;top:180px;background:white}
    #motion {position:fixed;right:3%;bottom:3%;height:60px;width:70px}
  </style>
  <span id="address">example@example.test</span>
  <div id="motion"></div>
  <script>
    let tick=0;
    setInterval(()=>document.getElementById('motion').style.background=++tick%2?'white':'black',120)
  </script>`);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = 'http://127.0.0.1:' + server.address().port;
const key = (keys) => execFileSync('xdotool', ['key', '--clearmodifiers', keys]);
async function popupAction(page) {
  await page.bringToFront();
  await delay(350);
  key('alt+shift+m');
  await delay(700);
  key('Return');
  await delay(450);
  key('Escape');
}
async function coveredRatio(page) {
  const data = PNG.sync.read(await page.locator('#address').screenshot()).data;
  let covered = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] === 21 && data[i + 1] === 21 && data[i + 2] === 34) covered++;
  }
  return (covered * 4) / data.length;
}
async function expectCover(page, enabled, label) {
  const ratio = await coveredRatio(page);
  console.log(label, 'covered pixels', ratio.toFixed(3));
  assert.ok(enabled ? ratio > 0.99 : ratio < 0.01, label);
}
async function verifyExtension(context, site) {
  await expectCover(site, false, 'Unmasked on load');
  await popupAction(site);
  await expectCover(site, true, 'Mask this tab');
  await site.evaluate(() => scrollBy(0, 110));
  await expectCover(site, true, 'After scroll');
  await site.locator('#address').evaluate((node) => (node.textContent = '192.0.2.18'));
  await delay(150);
  await expectCover(site, true, 'After text changes');
  await popupAction(site);
  await expectCover(site, false, 'Remove masks');
  await popupAction(site);
  await expectCover(site, true, 'Re-enabled');
  await site.reload();
  await expectCover(site, false, 'Cleared by reload');
  await site.evaluate(() => scrollTo(0, 0));
  await popupAction(site);
  await expectCover(site, true, 'Ready to record');
  // On a restricted page the only enabled action opens the offline editor.
  const restricted = await context.newPage();
  await restricted.goto('chrome://version/');
  const opened = context.waitForEvent('page', { timeout: 8000 });
  await popupAction(restricted);
  const editor = await opened;
  await editor.waitForURL(/^chrome-extension:\/\/[a-p]{32}\/editor.html/);
  await editor.locator('#layers .layer').first().waitFor();
  console.log('PASS restricted tab and packaged editor');
  await verifyOCR(editor);
  await editor.locator('#terminalDemo').click();
  await restricted.close();
  return editor;
}
async function verifyRecording(editor, scale, kind) {
  editor.on('pageerror', (err) => console.error('Editor exception', err.message.slice(0, 180)));
  await editor.bringToFront();
  await editor.locator('#capture').click();
  try {
    await editor.locator('#live').waitFor({ state: 'visible', timeout: 15000 });
  } catch (error) {
    console.log('Capture status:', await editor.locator('#toast').textContent());
    throw error;
  }
  const center = () =>
    editor.locator('#view').evaluate((canvas) => {
      const c = canvas.getContext('2d');
      return [...c.getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data].slice(0, 3);
    });
  const original = await center();
  console.log('Native capture', kind, scale, await editor.locator('#size').textContent(), original);
  assert.ok(
    original[0] > 180 && original[1] < 155 && original[2] < 90,
    'capture is the orange test fixture',
  );
  await editor.locator('#add').click();
  await editor.locator('#styles [data-value="ink"]').click();
  await editor.locator('#start').click();
  await editor.waitForFunction(
    () => document.querySelector('#start').textContent === 'Stop recording',
    null,
    { timeout: 4000 },
  );
  const state = () =>
    editor.evaluate(() =>
      ['start', 'timer', 'size', 'toast'].map((id) => document.getElementById(id).textContent),
    );
  assert.ok(await editor.locator('#add').isDisabled(), 'lock immediately on start');
  await delay(1600);
  console.log('Recording status', await state());
  assert.ok(await editor.locator('#add').isDisabled(), 'editor must lock masks during recording');
  await editor.locator('#start').click();
  await editor.waitForFunction(() =>
    document.querySelector('#size').textContent.includes('Baked-in'),
  );
  assert.ok(
    (await center()).every((channel) => channel < 48),
    'center covered on replay',
  );
  await editor.locator('#formats [data-value="webm"]').click();
  await editor.locator('#export').click();
  await editor.locator('#save').waitFor({ state: 'visible' });
  const rawHeight = await editor.locator('#view').evaluate((c) => c.height);
  const checked = await editor.locator('#output video').evaluate(async (video, sourceHeight) => {
    const wait = (event) =>
      new Promise((ok, fail) => {
        video.addEventListener(event, ok, { once: true });
        video.addEventListener('error', fail, { once: true });
      });
    if (video.readyState < 2) await wait('loadeddata');
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const samples = [];
    for (const ratio of [0.01, 0.25, 0.5, 0.75, 0.97]) {
      const at = wait('seeked');
      video.currentTime = ratio * video.duration;
      await at;
      ctx.drawImage(video, 0, 0);
      const rgb = (x) =>
        Array.from(ctx.getImageData(canvas.width * x, canvas.height * 0.5, 1, 1).data).slice(0, 3);
      // The email starts at CSS pixel (80,180) in the 1x tab, well above the manual mask.
      const pageMask = ctx.getImageData(
        canvas.width * 0.12,
        canvas.height * (195 / sourceHeight) - 3,
        Math.floor(canvas.width * 0.2),
        6,
      );
      let peak = 0;
      for (let i = 0; i < pageMask.data.length; i += 4) {
        peak = Math.max(peak, pageMask.data[i], pageMask.data[i + 1], pageMask.data[i + 2]);
      }
      samples.push({ center: rgb(0.5), outside: rgb(0.25), peak });
    }
    return { duration: video.duration, samples };
  }, rawHeight);
  assert.ok(checked.duration >= 1.4);
  if (kind === 'tab') {
    console.log(
      'Page cover peak channels',
      checked.samples.map((s) => s.peak),
    );
    assert.ok(
      checked.samples.every((s) => s.peak < 64),
      'extension cover survived re-encoding',
    );
  }
  for (const { center, outside } of checked.samples) {
    assert.ok(
      center.every((c) => c < 48),
      'cover survived re-encoding',
    );
    assert.ok(
      outside[0] > 180 && outside[1] < 155 && outside[2] < 90,
      'fixture visible beside cover',
    );
  }
  console.log('PASS', kind, scale, 'x', checked.duration, 'seconds, five decoded frames verified');
}
async function run(scale, kind) {
  const context = await chromium.launchPersistentContext('', {
    headless: false,
    channel: 'chromium',
    viewport: null,
    ignoreDefaultArgs: [
      '--disable-extensions',
      '--disable-component-extensions-with-background-pages',
      '--disable-infobars',
    ],
    args: [
      '--disable-extensions-except=' + extension,
      '--load-extension=' + extension,
      '--force-device-scale-factor=' + scale,
      '--window-size=1060,760',
      '--auto-select-' + kind + '-capture-source-by-title=' + fixtureTitle,
    ],
  });
  context.setDefaultTimeout(15000);
  try {
    const main = context.pages()[0];
    if (kind === 'tab') {
      await main.goto('chrome://extensions/shortcuts');
      await main
        .getByText('Masktake', { exact: true })
        .first()
        .waitFor({ state: 'attached', timeout: 5000 });
      console.log('PASS extension loaded');
      await main.goto('about:blank');
    }
    const site =
      kind === 'window'
        ? await (async () => {
            const opened = context.waitForEvent('page');
            await main.evaluate(
              (href) => window.open(href, 'fixture', 'width=760,height=560'),
              url,
            );
            return opened;
          })()
        : await context.newPage();
    if (kind === 'tab') await site.goto(url);
    else await site.waitForURL(url + '/');
    await site.waitForSelector('#address');
    assert.equal(await site.evaluate(() => devicePixelRatio), scale);
    console.log('Testing', kind, 'DPR', scale);
    if (kind === 'tab') {
      let editor;
      try {
        editor = await verifyExtension(context, site);
      } catch (err) {
        console.error('Extension check failed:', err);
        process.exitCode = 1;
      }
      if (!editor) {
        await main.goto(new URL('dist/Masktake.html', root).href);
        editor = main;
      }
      await verifyScreenOutput(editor, false, site);
      await verifyRecording(editor, scale, kind);
      const suite = await context.newPage();
      suite.on('console', (m) => {
        if (m.type() === 'error') console.error(m.text());
      });
      await suite.goto(new URL('browser-test.html', root).href);
      await suite.waitForFunction(() => /^(PASS|FAIL)/.test(document.title), null, {
        timeout: 60000,
      });
      assert.match(await suite.title(), /^PASS/);
      console.log('PASS in-page integration suite');
    } else {
      await main.goto(new URL('dist/Masktake.html', root).href);
      await verifyRecording(main, scale, kind);
    }
  } finally {
    await context.close();
  }
}
try {
  for (const [scale, kind] of [
    [1, 'tab'],
    [1.25, 'window'],
  ]) {
    try {
      await run(scale, kind);
    } catch (error) {
      console.error(error.message.slice(0, 800));
      process.exitCode = 1;
    }
  }
} finally {
  server.close();
}
