import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pngArchive, crc32 } from '../src/archive.js';
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);
test('CRC32 uses the ZIP polynomial and standard test vector', () => {
  assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926);
  assert.equal(crc32(new Uint8Array()), 0);
});
test('Archive rejects invalid images, empty batches and more than twenty images', () => {
  for (const files of [[], [new Uint8Array(12)], [Buffer.from('not a png')], Array(21).fill(png)])
    assert.throws(() => pngArchive(files));
});
test('Twenty files have deterministic neutral metadata, matching directory entries and offsets', async () => {
  const source = Array(20).fill(png);
  const blob = pngArchive(source);
  assert.equal(blob.type, 'application/zip');
  const data = Buffer.from(await blob.arrayBuffer());
  assert.deepEqual(data, Buffer.from(await pngArchive(source).arrayBuffer()));
  const end = data.length - 22;
  assert.equal(data.readUInt32LE(end), 0x06054b50);
  assert.equal(data.readUInt16LE(end + 10), 20);
  let pos = 0,
    dir = data.readUInt32LE(end + 16);
  const directory = dir;
  for (let i = 1; i <= 20; i++) {
    const name = 'masktake-' + String(i).padStart(2, '0') + '.png';
    assert.equal(data.readUInt32LE(dir), 0x02014b50);
    assert.equal(data.readUInt32LE(dir + 42), pos);
    assert.equal(data.subarray(dir + 46, dir + 46 + name.length).toString(), name);
    assert.equal(data.readUInt16LE(dir + 32), 0);
    assert.equal(data.readUInt32LE(pos), 0x04034b50);
    assert.equal(data.subarray(pos + 30, pos + 30 + name.length).toString(), name);
    assert.deepEqual(data.subarray(pos + 4, pos + 30), data.subarray(dir + 6, dir + 32));
    assert.equal(data.readUInt32LE(pos + 14), crc32(png));
    assert.equal(data.readUInt32LE(pos + 18), png.length);
    assert.equal(data.readUInt32LE(pos + 22), png.length);
    dir += 46 + name.length;
    pos += 30 + name.length + png.length;
  }
  assert.equal(pos, directory);
  assert.equal(dir, end);
});
test('Manifest, editor, package and popup use the release version', () => {
  const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  const version = JSON.parse(read('package.json')).version;
  assert.equal(JSON.parse(read('extension/manifest.json')).version, version);
  assert.ok(read('src/shell.html').includes('Masktake v' + version));
  assert.ok(read('extension/popup.js').includes('chrome.runtime.getManifest().version'));
  assert.doesNotMatch(read('extension/popup.html'), /\d+\.\d+\.\d+/);
});
