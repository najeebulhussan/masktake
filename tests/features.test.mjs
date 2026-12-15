import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { posed, putKey, reposition, dropKey, fixedAt } from '../src/motion.js';
import { cleanExcerpt, privateSpans } from '../src/privacy.js';
const base = { x: 0.125, y: 0.5, w: 0.25, h: 0.125, name: 'Sample', style: 'ink' };
const target = { x: 0.5, y: 0.25, w: 0.5, h: 0.25 };
const moving = reposition(putKey(base, 1), target, 5);
test('Static edits remain fixed until a keyframe is added', () => {
  const edited = reposition(base, target, 5);
  assert.equal(posed(edited, 0), edited);
  assert.equal(edited.name, base.name);
  assert.equal(edited.x, target.x);
  assert.equal(base.keys, undefined);
});
test('Moving masks interpolate both position and dimensions on source time', () => {
  assert.equal(posed(moving, 0).x, base.x);
  assert.equal(posed(moving, 6).x, target.x);
  for (const k of ['x', 'y', 'w', 'h'])
    assert.equal(posed(moving, 3)[k], (base[k] + target[k]) / 2);
  assert.equal(posed(moving, 3).style, 'ink');
});
test('Keyframes are sorted and replace earlier edits in the same millisecond', () => {
  const edited = putKey(putKey(moving, 2.2), 2.2001, target);
  assert.deepEqual(
    edited.keys.map((k) => k.ms),
    [1000, 2200, 5000],
  );
  assert.equal(posed(edited, 2.2).x, target.x);
  assert.equal(moving.keys.length, 2);
});
test('Freeze and remove keep the visible position without retaining a hidden track', () => {
  assert.equal(fixedAt(moving, 3).x, posed(moving, 3).x);
  const single = dropKey(moving, 1);
  assert.equal(single.keys.length, 1);
  assert.deepEqual(dropKey(single, 5), { ...base, ...target });
});
test('Pasted text covers common international number formats, IPv4 and email', () => {
  assert.deepEqual(cleanExcerpt('Email user+tag@example.test | +92 300 1234567 | 192.0.2.44.'), {
    text: 'Email [email] | [number] | [IP].',
    count: 3,
  });
  assert.equal(cleanExcerpt('one@example.test\n+1 (555) 123-4567').text, '[email]\n[number]');
  assert.equal(cleanExcerpt('۰۳۰۰ ۱۲۳۴۵۶۷').text, '[number]');
  assert.equal(cleanExcerpt('1111-2222-3333-4444').text, '[number]');
});
test('Leave unrelated numbers untouched and merge overlapping matches', () => {
  assert.equal(cleanExcerpt('2026-12-14 | 12345 | v1.2.3').count, 0);
  assert.equal(cleanExcerpt('1234567890@example.test').text, '[email]');
  assert.equal(cleanExcerpt('192.168.123.123').count, 1);
  assert.deepEqual(privateSpans('x@example.test'), [{ kind: 'email', start: 0, end: 14 }]);
});
test('Extension is opt-in and uses local scripts without persistent host access', () => {
  const read = (f) => readFileSync(new URL('../extension/' + f, import.meta.url), 'utf8');
  const manifest = JSON.parse(read('manifest.json'));
  assert.deepEqual(manifest.permissions, ['activeTab', 'scripting']);
  assert.equal(manifest.host_permissions, undefined);
  assert.equal(manifest.content_scripts, undefined);
  assert.equal(manifest.background, undefined);
  for (const script of ['editor.js', 'popup.js', 'page.js']) {
    new vm.Script(read(script));
    assert.doesNotMatch(
      read(script),
      /\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|localStorage|indexedDB)\b/,
    );
  }
  assert.doesNotMatch(read('editor.html'), /<script>/);
  assert.match(read('editor.html'), /script-src 'self'/);
  assert.match(read('editor.html'), /src="editor.js"/);
});
