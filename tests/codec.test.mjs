import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GifWriter } from '../src/gif.js';
import { webm } from '../src/webm.js';
import { cover, move, pixels, rect, plan, fit, attempts } from '../src/core.js';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
test('Drag in any direction and constrain to the frame', () => {
  const box = rect({ x: 1.2, y: 0.75 }, { x: 0.5, y: -0.1 });
  assert.deepEqual(box, { x: 0.5, y: 0, w: 0.5, h: 0.75 });
  assert.deepEqual(move(box, -1, 2), { x: 0, y: 0.25, w: 0.5, h: 0.75 });
});
test('Outward rounding protects fractional edges, including downscales', () => {
  for (const w of [2, 122, 641, 959, 1536]) {
    for (let i = 0; i < 100; i++) {
      const m = { x: i / 100, y: 0, w: 0.01, h: 1 };
      const [x, y, width, h] = pixels(m, w, 15);
      assert.ok(x <= m.x * w && x + width >= Math.min(w, (m.x + m.w) * w));
      assert.ok(x >= 0 && x + width <= w);
      assert.equal(y, 0);
      assert.equal(h, 15);
    }
  }
  assert.throws(() => pixels({ x: NaN }, 1280, 720));
});
test('Solid styles and unknown values start with an opaque rectangle', () => {
  for (const style of ['ink', 'paper', 'stripe', 'unknown']) {
    const ops = [];
    const ctx = new Proxy(
      { canvas: { width: 100, height: 50 } },
      { get: (o, k) => o[k] ?? ((...a) => ops.push([k, o.fillStyle, ...a])) },
    );
    cover(ctx, [{ x: 0, y: 0, w: 1, h: 1, style }]);
    assert.deepEqual(ops[0], [
      'fillRect',
      style === 'paper' ? '#ffffff' : '#101016',
      0,
      0,
      100,
      50,
    ]);
  }
});
test('Aspect ratio, orientation and even VP8 dimensions', () => {
  assert.deepEqual(fit(900, 1600, 720), [406, 720]);
  assert.deepEqual(fit(1440, 810, 960), [960, 540]);
  assert.deepEqual(fit(310, 120, 720), [310, 120]);
});
test('Frame schedules do not drift as centisecond delays round', () => {
  for (const fps of [6, 10, 12, 15, 20, 24])
    for (const duration of [0.12, 1, 6, 19.12, 30]) {
      const frames = plan(duration, fps);
      assert.equal(
        frames.reduce((s, f) => s + f.delay, 0),
        Math.round(duration * 100),
      );
      assert.ok(frames.every((f) => f.time < duration && f.delay >= 1));
    }
});
test('Budget fallback converges and never increases the requested settings', () => {
  for (const edge of [480, 720, 960, 1280, 1920]) {
    const sizes = attempts(edge, 10);
    assert.deepEqual(sizes.at(-1), [320, 4]);
    assert.ok(sizes.every(([w, f], i) => !i || (w <= sizes[i - 1][0] && f <= sizes[i - 1][1])));
  }
});
test('GIF handles repeated frames, partial writes and exact byte accounting', async () => {
  const g = new GifWriter(120, 90);
  const rgb = new Uint8Array(120 * 90 * 4).fill(255);
  assert.throws(() => g.add(rgb.slice(4), 5));
  g.add(rgb, 5);
  g.add(rgb, 5);
  rgb[0] = 0;
  g.add(rgb, 5);
  const bytes = Buffer.from(await g.finish().arrayBuffer());
  assert.equal(bytes.subarray(0, 6).toString(), 'GIF89a');
  assert.equal(bytes.length, g.length + 1);
  assert.equal(bytes.at(-1), 59);
  assert.equal(bytes.readUInt16LE(6), 120);
  assert.equal(bytes.readUInt16LE(8), 90);
  assert.equal(bytes.toString('hex').split('21f904').length, 4);
});
test('WebM must begin with a keyframe and use bounded offsets', async () => {
  const f = { key: true, data: Uint8Array.of(55, 1), time: 0 };
  assert.throws(() => webm(100, 80, [], 1));
  assert.throws(() => webm(100, 80, [{ ...f, key: false }], 1));
  assert.throws(() => webm(100, 80, [f, { ...f, key: false, time: 40000 }], 40001));
  const bytes = Buffer.from(await webm(100, 80, [f], 10).arrayBuffer());
  assert.equal(bytes.readUInt32BE(0), 0x1a45dfa3);
  assert.ok(bytes.includes('V_VP8'));
});
test('Built artifact is self-contained and blocks network connections', () => {
  const html = readFileSync(new URL('../Masktake.html', import.meta.url), 'utf8');
  assert.match(html, /connect-src 'none'/);
  assert.doesNotMatch(
    html,
    /\b(?:fetch|WebSocket|XMLHttpRequest|sendBeacon|localStorage|indexedDB)\b/,
  );
  assert.doesNotMatch(html, /<(?:link|script|img) [^>]*src="https?:/);
  new vm.Script(html.match(/<script>([\s\S]*?)<\/script>/)[1]);
});
