import { test } from 'node:test';
import assert from 'node:assert/strict';
import { smoothRGB, cosmetic } from '../src/core.js';
import { duplicateMask, exactBox, posed } from '../src/motion.js';
import { plateExample, plateAt } from '../src/coast.js';
test('The six-second demo path surrounds the plate between authored keyframes', () => {
  const mask = plateExample();
  assert.equal(mask.keys.length, 73);
  for (let n = 0; n <= 360; n++) {
    const t = n / 60;
    const a = plateAt(t),
      b = posed(mask, t);
    assert.ok(Math.abs(a.x - b.x) * 1440 < 2);
    assert.ok(Math.abs(a.y - b.y) * 810 < 2);
    assert.ok(a.x > 0 && a.y > 0 && a.x + a.w < 1 && a.y + a.h < 1);
  }
});
test('Blur smooths both axes and keeps alpha opaque at the edge', () => {
  const p = new Uint8ClampedArray(7 * 7 * 4);
  p[4 * 24] = 255;
  smoothRGB(p, 7, 7);
  assert.ok(p[4 * 24] < 70 && p[4 * 24] > 0);
  assert.equal(p[4 * 23], p[4 * 17]);
  assert.ok(p[4 * 23] > 0);
  assert.ok(p.every((v, i) => i % 4 !== 3 || v === 255));
});
test('Blur preserves a uniform color even on a one-pixel patch', () => {
  const p = new Uint8ClampedArray([91, 124, 215, 255]);
  smoothRGB(p, 1, 1);
  assert.deepEqual([...p], [91, 124, 215, 255]);
});
test('Only Blur and Mosaic require the cosmetic-effect warning', () => {
  for (const style of ['ink', 'paper', 'stripe', 'unknown'])
    assert.equal(cosmetic({ style }), false);
  for (const style of ['blur', 'mosaic']) assert.equal(cosmetic({ style }), true);
});
test('Duplicate moves the full path together, leaving the source locked and untouched', () => {
  const source = { ...plateExample(), locked: true };
  const copy = duplicateMask(source, 'New mask');
  assert.equal(copy.locked, false);
  assert.equal(source.locked, true);
  assert.equal(copy.strength, source.strength);
  for (const [i, key] of copy.keys.entries()) {
    assert.equal(key.ms, source.keys[i].ms);
    assert.ok(Math.abs(key.x - source.keys[i].x - 0.025) < 1e-6);
    assert.ok(key.x + key.w <= 1 && key.y + key.h <= 1);
  }
  copy.keys[0].x = 0;
  assert.ok(source.keys[0].x > 0);
});
test('Pixel controls clip dimensions and position, and ignore empty values', () => {
  const mask = { x: 0.5, y: 0.25, w: 0.125, h: 0.5 };
  assert.equal(exactBox(mask, 'x', 900, 800, 600).x, 0.875);
  assert.equal(exactBox(mask, 'w', 900, 800, 600).w, 0.5);
  assert.equal(exactBox(mask, 'h', 0, 800, 600).h, 1 / 600);
  assert.equal(exactBox(mask, 'y', -52, 800, 600).y, 0);
  assert.deepEqual(exactBox(mask, 'y', '', 800, 600), mask);
});
