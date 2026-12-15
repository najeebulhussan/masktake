// ZIP32, stored PNG entries only. Input names, paths, dates and metadata never enter the archive.
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1;
  return n;
});
export function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
export function pngArchive(images) {
  if (!images.length || images.length > 20) throw Error('Choose between 1 and 20 images.');
  const records = [],
    directory = [];
  let offset = 0,
    size = 0;
  for (const [i, data] of images.entries()) {
    if (
      !(data instanceof Uint8Array) ||
      data.length < 8 ||
      [137, 80, 78, 71, 13, 10, 26, 10].some((n, j) => data[j] !== n)
    )
      throw Error('A PNG could not be encoded.');
    const name = new TextEncoder().encode('masktake-' + String(i + 1).padStart(2, '0') + '.png');
    const local = new Uint8Array(30 + name.length),
      entry = new Uint8Array(46 + name.length);
    const a = new DataView(local.buffer),
      b = new DataView(entry.buffer);
    a.setUint32(0, 0x04034b50, true);
    a.setUint16(4, 20, true);
    a.setUint16(12, 33, true); // 1980-01-01
    a.setUint32(14, crc32(data), true);
    a.setUint32(18, data.length, true);
    a.setUint32(22, data.length, true);
    a.setUint16(26, name.length, true);
    local.set(name, 30);
    b.setUint32(0, 0x02014b50, true);
    b.setUint16(4, 20, true);
    entry.set(local.subarray(4, 30), 6);
    b.setUint32(42, offset, true);
    entry.set(name, 46);
    records.push(local, data);
    directory.push(entry);
    offset += local.length + data.length;
    size += entry.length;
    if (offset + size >= 0xffffffff) throw Error('Archive is too large.');
  }
  const footer = new DataView(new ArrayBuffer(22));
  footer.setUint32(0, 0x06054b50, true);
  footer.setUint16(8, images.length, true);
  footer.setUint16(10, images.length, true);
  footer.setUint32(12, size, true);
  footer.setUint32(16, offset, true);
  return new Blob([...records, ...directory, footer], { type: 'application/zip' });
}
