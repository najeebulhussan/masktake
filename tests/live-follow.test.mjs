import test from 'node:test';
import assert from 'node:assert/strict';
import { liveReference, followPatch, followCover } from '../src/tracker.js';

const rect = { x: 0.25, y: 0.25, w: 0.1, h: 0.125 };
function scene(...origins) {
  const pixels = new Uint8Array(120 * 96).fill(8);
  for (const [x, y, offset = 0] of origins)
    for (let j = 0; j < 12; j++)
      for (let i = 0; i < 12; i++)
        pixels[(y + j) * 120 + x + i] = 30 + ((i * 13 + j * 53) % 184) + offset;
  return pixels;
}
const begin = () => liveReference(scene([30, 24]), 120, 96, rect);
test('a live reference requires a distinct target on the first frame', () => {
  assert.equal(liveReference(scene(), 120, 96, rect), null);
  assert.equal(liveReference(scene([30, 24], [43, 24]), 120, 96, rect), null);
  assert.equal(liveReference(scene([30, 24]), 120, 96, { ...rect, w: 0.02 }), null);
  assert.ok(begin());
});
test('live matching keeps the original template over direction changes and stops on a jump', () => {
  const track = begin();
  const samples = track.values.slice();
  for (const [x, y] of [
    [33, 24],
    [42, 28],
    [51, 24],
    [50, 18],
    [37, 18],
  ]) {
    const b = followPatch(track, scene([x, y]), true);
    assert.ok(Math.abs(b.x * 120 - x) < 1e-6);
    assert.ok(Math.abs(b.y * 96 - y) < 1e-6);
  }
  assert.deepEqual(track.values, samples);
  for (const data of [scene([62, 40]), scene(), scene([30, 18], [44, 18]), scene().slice(1)]) {
    assert.equal(followPatch(track, data, true), null);
    assert.deepEqual([track.x, track.y], [37, 18]);
  }
});
test('live acceptance is more conservative than the editable clip tracker', () => {
  const different = scene([30, 24, 22]);
  assert.ok(followPatch(begin(), different));
  assert.equal(followPatch(begin(), different, true), null);
});
test('moving cover adds a bounded margin without changing the reference or style', () => {
  const box = { ...rect, style: 'blur', strength: 67 };
  for (const [width, height] of [
    [1920, 1080],
    [640, 360],
    [720, 1280],
    [2, 2],
  ]) {
    for (const input of [box, { ...box, x: 0, y: 0 }, { ...box, x: 1 - box.w, y: 1 - box.h }]) {
      const output = followCover(input, width, height);
      assert.ok(
        output.x >= 0 && output.y >= 0 && output.x + output.w <= 1 && output.y + output.h <= 1,
      );
      assert.ok(
        output.x <= input.x && output.y <= input.y && output.w > input.w && output.h > input.h,
      );
      assert.equal(output.style, 'blur');
      assert.equal(output.strength, 67);
    }
  }
  assert.deepEqual(box, { ...rect, style: 'blur', strength: 67 });
});
