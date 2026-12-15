import { test } from 'node:test';
import assert from 'node:assert/strict';
import { privateSpans } from '../src/privacy.js';
import { detectedBoxes } from '../src/detection.js';
import { seedTracker, followPatch } from '../src/tracker.js';
const word = (text, x, w, i = 1) => [5, 1, 1, 1, i, 1, x, 10, w, 12, 88, text].join('\t');
const detect = (rows) => detectedBoxes(rows.join('\n'), 400, 50, privateSpans);
test('OCR merges split email words with a margin and omits all recognized text', () => {
  const got = detect([
    word('Email', 5, 39),
    word('nina', 60, 35),
    word('@', 98, 10),
    word('example.test', 110, 96),
  ]);
  assert.equal(got.boxes.length, 1);
  assert.deepEqual(got.boxes[0], {
    x: 55 / 400,
    y: 5 / 50,
    w: 156 / 400,
    h: 22 / 50,
    kind: 'email',
  });
  assert.doesNotMatch(JSON.stringify(got), /nina|example/);
});
test('OCR treats grouped numbers as one span and keeps boxes inside the image', () => {
  const { boxes } = detect([
    word('1234', 0, 70),
    word('5678', 80, 70),
    word('9012', 170, 60),
    word('192.0.2.1', 318, 82, 2),
  ]);
  assert.equal(boxes[0].x, 0);
  assert.equal(boxes[1].w + boxes[1].x, 1);
  assert.deepEqual(
    boxes.map((b) => b.kind),
    ['number', 'ip'],
  );
});
test('OCR rejects malformed bounds and honours line boundaries and the mask limit', () => {
  assert.equal(
    detect([word('a@', 0, 30), word('example.com', 25, 60, 2), word('foo@example.net', -1, 30)])
      .boxes.length,
    0,
  );
  const many = detect(Array.from({ length: 101 }, (_, i) => word('192.0.2.30', 0, 120, i + 1)));
  assert.equal(many.boxes.length, 100);
  assert.equal(many.partial, true);
});
const rect = { x: 20 / 100, y: 20 / 80, w: 12 / 100, h: 12 / 80 };
const frame = (...coords) => {
  const data = new Uint8Array(100 * 80).fill(10);
  for (const [x, y] of coords)
    for (let j = 0; j < 12; j++)
      for (let i = 0; i < 12; i++) data[(j + y) * 100 + i + x] = ((i * 43 + j * 112) % 171) + 75;
  return data;
};
const seed = () => seedTracker(frame([20, 20]), 100, 80, rect);
test('Patch matching follows motion, including a change of direction and frame edge', () => {
  const ref = seed();
  for (const [x, y] of [
    [26, 25],
    [18, 16],
    [7, 8],
    [0, 0],
    [12, 14],
  ]) {
    const box = followPatch(ref, frame([x, y]));
    assert.ok(Math.abs(box.x - x / 100) < 1e-8);
    assert.ok(Math.abs(box.y - y / 80) < 1e-8);
    assert.equal(box.w, rect.w);
    assert.equal(box.h, rect.h);
  }
});
test('Flat and small patches cannot create an arbitrary track', () => {
  assert.equal(seedTracker(frame(), 100, 80, rect), null);
  assert.equal(seedTracker(frame([20, 20]), 100, 80, { ...rect, h: 0.05 }), null);
});
test('A missing or duplicated object stops tracking without moving the reference', () => {
  const ref = seed();
  for (const pixels of [frame(), frame([9, 20], [31, 20]), frame([71, 12]), frame().slice(5)]) {
    assert.equal(followPatch(ref, pixels), null);
    assert.equal(ref.x, 20);
    assert.equal(ref.y, 20);
  }
});
