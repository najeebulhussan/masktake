// Match a fixed reference patch at integer offsets on a small luminance image.
// Comparing every step to the seed makes gradual drift harder than updating the
// template with each new frame. Fail on flat patches and ambiguous matches.
export function seedTracker(frame, width, height, rect) {
  const x = Math.round(rect.x * width),
    y = Math.round(rect.y * height);
  const w = Math.min(width - x, Math.round(rect.w * width));
  const h = Math.min(height - y, Math.round(rect.h * height));
  if (w < 7 || h < 7 || frame.length !== width * height) return null;
  const offsets = [],
    values = [];
  const strideX = Math.max(1, Math.ceil(w / 24));
  const strideY = Math.max(1, Math.ceil(h / 20));
  let sum = 0,
    squared = 0;
  for (let j = Math.floor(strideY / 2); j < h; j += strideY)
    for (let i = Math.floor(strideX / 2); i < w; i += strideX) {
      const index = j * width + i;
      const value = frame[y * width + x + index];
      offsets.push(index);
      values.push(value);
      sum += value;
      squared += value * value;
    }
  const spread = Math.sqrt(Math.max(0, squared / values.length - (sum / values.length) ** 2));
  if (spread < 10) return null;
  return {
    width,
    height,
    x,
    y,
    w,
    h,
    originX: x,
    originY: y,
    rect,
    spread,
    offsets: Int32Array.from(offsets),
    values: Uint8Array.from(values),
  };
}

export function followPatch(seed, frame) {
  const { width, height, w, h, offsets, values, spread, rect } = seed;
  if (frame.length !== width * height) return null;
  const radius = Math.min(38, Math.max(15, Math.round(Math.max(width, height) * 0.045)));
  const x0 = Math.max(0, seed.x - radius),
    y0 = Math.max(0, seed.y - radius);
  const x1 = Math.min(width - w, seed.x + radius),
    y1 = Math.min(height - h, seed.y + radius);
  const scores = new Float32Array((x1 - x0 + 1) * (y1 - y0 + 1));
  let best = Infinity,
    bx = seed.x,
    by = seed.y,
    k = 0;
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const index = y * width + x;
      let sum = 0;
      for (let i = 0; i < values.length; i++)
        sum += Math.abs(frame[index + offsets[i]] - values[i]);
      const score = (scores[k++] = sum / values.length);
      if (score < best) {
        best = score;
        bx = x;
        by = y;
      }
    }
  if (best > Math.min(26, spread * 0.5)) return null;
  // Ignore close neighbours of the winning peak when checking uniqueness.
  k = 0;
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const score = scores[k++];
      if ((Math.abs(x - bx) > 3 || Math.abs(y - by) > 3) && score <= best * 1.13 + 1.1) return null;
    }
  seed.x = bx;
  seed.y = by;
  return {
    x: Math.min(1 - rect.w, Math.max(0, rect.x + (bx - seed.originX) / width)),
    y: Math.min(1 - rect.h, Math.max(0, rect.y + (by - seed.originY) / height)),
    w: rect.w,
    h: rect.h,
  };
}
