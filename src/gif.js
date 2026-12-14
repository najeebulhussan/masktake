// GIF89a with a global screen palette and changed rectangles.
// The palette uses only covered pixels from the first output frame.
function screenPalette(rgba) {
  const freq = new Map();
  const key = (r, g, b) => (r >> 3) * 1024 + (g >> 3) * 32 + (b >> 3);
  for (let i = 0; i < rgba.length; i += 4) {
    const k = key(rgba[i], rgba[i + 1], rgba[i + 2]);
    if (!freq.has(k)) freq.set(k, [rgba[i], rgba[i + 1], rgba[i + 2], 0]);
    freq.get(k)[3]++;
  }
  const colors = [...freq.values()]
    .sort((a, b) => b[3] - a[3])
    .slice(0, 112)
    .map((c) => c.slice(0, 3));
  for (let i = 0; i < 16; i++) colors.push([i * 17, i * 17, i * 17]);
  for (let r = 0; r < 5; r++)
    for (let g = 0; g < 5; g++)
      for (let b = 0; b < 5; b++) colors.push([r, g, b].map((v) => Math.round((v * 255) / 4)));
  while (colors.length < 256) colors.push([0, 0, 0]);
  const lut = new Int16Array(32768).fill(-1);
  function index(r, g, b) {
    const k = key(r, g, b);
    if (lut[k] !== -1) return lut[k];
    let best = Infinity,
      idx = 0;
    for (let i = 0; i < colors.length; i++) {
      const c = colors[i];
      const d = (r - c[0]) ** 2 * 2 + (g - c[1]) ** 2 * 3 + (b - c[2]) ** 2;
      if (d < best) {
        best = d;
        idx = i;
        if (!d) break;
      }
    }
    return (lut[k] = idx);
  }
  return { palette: colors.flat(), index };
}

function compress(indices) {
  // LSB-first LZW. The decoder adds its dictionary entries one code later.
  const codes = new Int32Array(8192),
    keys = new Int32Array(8192).fill(-1);
  let bits = 0,
    count = 0,
    size = 9,
    next = 258,
    run = indices[0],
    len = 0;
  const out = new Uint8Array(indices.length * 2 + 16);
  function emit(code) {
    bits |= code << count;
    count += size;
    while (count >= 8) {
      out[len++] = bits & 255;
      bits >>>= 8;
      count -= 8;
    }
  }
  emit(256);
  for (let i = 1; i < indices.length; i++) {
    const val = indices[i],
      key = (run << 8) | val;
    let slot = Math.imul(key, 0x9e3779b1) >>> 19;
    while (keys[slot] !== -1 && keys[slot] !== key) slot = (slot + 1) & 8191;
    if (keys[slot] === key) {
      run = codes[slot];
      continue;
    }
    emit(run);
    if (next === 1 << size && size < 12) size++;
    if (next < 4096) {
      keys[slot] = key;
      codes[slot] = next++;
    } else {
      emit(256);
      keys.fill(-1);
      size = 9;
      next = 258;
    }
    run = val;
  }
  emit(run);
  if (next === 1 << size && size < 12) size++;
  emit(257);
  if (count) out[len++] = bits & 255;
  return out.subarray(0, len);
}

export class GifWriter {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.length = 0;
    this.parts = [];
  }
  add(rgba, delay) {
    const { w, h } = this;
    if (rgba.length !== w * h * 4) throw new Error('Frame size changed');
    const word = (n) => [n & 255, n >> 8];
    const ascii = (s) => Array.from(s, (c) => c.charCodeAt(0));
    if (!this.last) {
      const { palette, index } = screenPalette(rgba);
      this.index = index;
      this.push(
        Uint8Array.from([
          ...ascii('GIF89a'),
          ...word(w),
          ...word(h),
          247,
          0,
          0,
          ...palette,
          33,
          255,
          11,
          ...ascii('NETSCAPE2.0'),
          3,
          1,
          0,
          0,
          0,
        ]),
      );
    }
    const pixels = new Uint8Array(w * h);
    let x0 = w,
      y0 = h,
      x1 = -1,
      y1 = -1;
    for (let y = 0, i = 0; y < h; y++)
      for (let x = 0; x < w; x++, i++) {
        const p = i * 4;
        const val = (pixels[i] = this.index(rgba[p], rgba[p + 1], rgba[p + 2]));
        if (!this.last || this.last[i] !== val) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          y1 = y;
        }
      }
    this.last = pixels;
    if (x1 < 0) {
      x0 = x1 = y0 = y1 = 0;
    }
    const rw = x1 - x0 + 1,
      rh = y1 - y0 + 1,
      region = new Uint8Array(rw * rh);
    for (let y = y0; y <= y1; y++)
      region.set(pixels.subarray(y * w + x0, y * w + x1 + 1), (y - y0) * rw);
    const packed = compress(region);
    const head = [
      33,
      249,
      4,
      4,
      ...word(delay),
      0,
      0,
      44,
      ...word(x0),
      ...word(y0),
      ...word(rw),
      ...word(rh),
      0,
      8,
    ];
    const frame = new Uint8Array(head.length + packed.length + Math.ceil(packed.length / 255) + 1);
    frame.set(head);
    let pos = head.length;
    for (let i = 0; i < packed.length; i += 255) {
      const block = packed.subarray(i, i + 255);
      frame[pos++] = block.length;
      frame.set(block, pos);
      pos += block.length;
    }
    this.push(frame);
  }
  push(part) {
    this.parts.push(part);
    this.length += part.length;
  }
  finish() {
    return new Blob([...this.parts, new Uint8Array([59])], { type: 'image/gif' });
  }
}
