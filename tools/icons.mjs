// Rasterize the three polygons of Masktake's app mark at Chrome's icon sizes.
// Node 22.15+ provides CRC-32 for PNG chunks.
import { crc32, deflateSync } from 'node:zlib';
function be(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([be(data.length), body, be(crc32(body))]);
}
function sample(x, y) {
  if (Math.hypot(Math.max(0, Math.abs(x - 24) - 12), Math.max(0, Math.abs(y - 24) - 12)) > 8)
    return [0, 0, 0, 0];
  x = ((x - 7) * 40) / 34;
  y = ((y - 24) * 40) / 34 + 16;
  const u = x + (y - 4) / 2;
  if (y >= 4 && y <= 28 && ((u >= 12 && u <= 20) || (u >= 24 && u <= 32)))
    return [253, 253, 255, 255];
  if (y >= 10 && y <= 28 && x >= 33 - (y - 10) / 2 && x <= 33 + (7 * (y - 10)) / 18)
    return [182, 246, 78, 255];
  return [25, 26, 32, 255];
}
export function iconPng(n) {
  const data = Buffer.alloc((n * 4 + 1) * n);
  let offset = 0;
  for (let y = 0; y < n; y++) {
    offset++;
    for (let x = 0; x < n; x++) {
      const rgb = [0, 0, 0, 0];
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 4; i++) {
          const pixel = sample(((x + (i + 0.5) / 4) * 48) / n, ((y + (j + 0.5) / 4) * 48) / n);
          for (let k = 0; k < 4; k++) rgb[k] += pixel[k];
        }
      for (let k = 0; k < 3; k++) data[offset++] = Math.round((rgb[k] * 255) / (rgb[3] || 1));
      data[offset++] = Math.round(rgb[3] / 16);
    }
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', Buffer.concat([be(n), be(n), Buffer.from([8, 6, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
