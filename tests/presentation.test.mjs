import test from 'node:test';
import assert from 'node:assert/strict';
import { elapsedOutput, outputBounds } from '../src/presentation.js';

test('output fits landscape, portrait and square footage without cutting off masks', () => {
  assert.deepEqual(outputBounds(1280, 720, 1920, 1080), [0, 0, 1920, 1080]);
  assert.deepEqual(outputBounds(1280, 720, 720, 1280), [0, 437, 720, 405]);
  assert.deepEqual(outputBounds(720, 1280, 1280, 720), [437, 0, 405, 720]);
  assert.deepEqual(outputBounds(1080, 1080, 1920, 1080), [420, 0, 1080, 1080]);
  assert.deepEqual(outputBounds(2, 1920, 720, 1280), [359, 0, 1, 1280]);
});
test('stream timer keeps counting beyond the recorder limit and past an hour', () => {
  assert.equal(elapsedOutput(0), '00:00');
  assert.equal(elapsedOutput(60.8), '01:00');
  assert.equal(elapsedOutput(3599.9), '59:59');
  assert.equal(elapsedOutput(3600), '01:00:00');
  assert.equal(elapsedOutput(90061), '25:01:01');
});
