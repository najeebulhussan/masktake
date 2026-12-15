import test from 'node:test';
import assert from 'node:assert/strict';
import {
  scanTimes,
  scanLocations,
  coversHit,
  scanMaskState,
  needsScanMask,
} from '../src/video-scan.js';
import { posed } from '../src/motion.js';

test('sampling uses trim-relative interval midpoints and never seeks to the end', () => {
  assert.deepEqual(scanTimes(10, 13, 1), [10.5, 11.5, 12.5]);
  assert.deepEqual(scanTimes(3, 4, 2), [3.25, 3.75]);
  assert.deepEqual(scanTimes(0, 6, 0.5), [1, 3, 5]);
  assert.deepEqual(scanTimes(1, 1.02, 2), [1.01]);
  assert.deepEqual(scanTimes(0, Infinity, 1), []);
  assert.deepEqual(scanTimes(3, 1, 1), []);
  assert.deepEqual(scanTimes(0, 2, 0), []);
  const long = scanTimes(5, 245, 2);
  assert.equal(long.length, 24);
  assert.equal(long[0], 10);
  assert.equal(long.at(-1), 240);
});
const box = { kind: 'email', x: 0.125, y: 0.375, w: 0.25, h: 0.125 };
test('grouping unions repeated observations, keeps timestamps and separates movement and types', () => {
  const report = scanLocations([
    { time: 1, boxes: [{ ...box, text: 'discard' }] },
    {
      time: 2,
      boxes: [
        { ...box, x: 0.15 },
        { ...box, kind: 'ip' },
      ],
    },
    { time: 3, boxes: [{ ...box, x: 0.2 }] },
  ]);
  assert.equal(report.count, 3);
  assert.equal(report.groups.length, 3);
  assert.equal(report.partial, false);
  assert.doesNotMatch(JSON.stringify(report), /discard/);
  const [{ box: union, hits }] = report.groups;
  assert.deepEqual(
    hits.map((h) => h.time),
    [1, 2],
  );
  assert.equal(union.w, 0.275);
  assert.ok(hits.every((h) => coversHit({ ...union, style: 'ink' }, h)));
});
test('only complete opaque coverage counts, including interpolated positions', () => {
  for (const style of ['stripe', 'ink', 'paper']) assert.ok(coversHit({ ...box, style }, box));
  for (const style of ['blur', 'mosaic', undefined]) assert.ok(!coversHit({ ...box, style }, box));
  assert.ok(!coversHit({ ...box, w: 0.249, style: 'ink' }, box));
  const moving = {
    ...box,
    style: 'ink',
    keys: [
      { ...box, ms: 0 },
      { ...box, x: 0.5, ms: 1000 },
      { ...box, ms: 2000 },
    ],
  };
  assert.deepEqual(
    [0, 0.5, 1, 2].map((t) => coversHit(posed(moving, t), box)),
    [true, false, false, true],
  );
});
test('report carries upstream and location limit warnings without fabricating hits', () => {
  assert.deepEqual(scanLocations([{ time: 1, partial: true, boxes: [] }]), {
    count: 1,
    partial: true,
    groups: [],
  });
  const many = scanLocations([
    { time: 1, boxes: Array.from({ length: 101 }, (_, i) => ({ ...box, x: i / 110, w: 0.004 })) },
  ]);
  assert.equal(many.groups.length, 100);
  assert.equal(many.partial, true);
});
test('soft effects stay distinct from covers and repeated scans avoid stacking blur', () => {
  const blurred = { ...box, style: 'blur' };
  const solid = { ...box, style: 'ink' };
  assert.equal(scanMaskState([], box), 'uncovered');
  assert.equal(scanMaskState([{ ...blurred, w: 0.1 }], box), 'uncovered');
  assert.equal(scanMaskState([blurred], box), 'blur');
  assert.equal(scanMaskState([solid, blurred], box), 'covered');
  assert.equal(scanMaskState([blurred, solid], box), 'covered');
  assert.equal(scanMaskState([{ ...blurred, style: 'mosaic' }], box), 'mosaic');
  assert.equal(needsScanMask('uncovered', 'blur'), true);
  assert.equal(needsScanMask('blur', 'blur'), false);
  assert.equal(needsScanMask('covered', 'blur'), false);
  assert.equal(needsScanMask('blur', 'ink'), true);
  assert.equal(needsScanMask('mosaic', 'stripe'), true);
});
