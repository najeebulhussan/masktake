'use strict';
(()=>{
// core.js
const clamp = (n, min = 0, max = 1) => Math.max(min, Math.min(n, max));
const defaultMaskStyle = 'blur';
const types = ['ink', 'paper', 'stripe', 'blur', 'mosaic'];
function fit(w, h, limit) {
  const s = Math.min(1, limit / Math.max(w, h));
  return [w, h].map((n) => Math.max(2, 2 * Math.round((n * s) / 2)));
}
function rect(a, b) {
  const x = clamp(a.x),
    y = clamp(a.y),
    r = clamp(b.x),
    d = clamp(b.y);
  return { x: Math.min(x, r), y: Math.min(y, d), w: Math.abs(r - x), h: Math.abs(d - y) };
}
function move(m, dx, dy) {
  return { ...m, x: clamp(m.x + dx, 0, 1 - m.w), y: clamp(m.y + dy, 0, 1 - m.h) };
}
function pixels(m, W, H) {
  // Round outward. Include an extra pixel on every edge when resampling.
  const x = Math.max(0, Math.floor(m.x * W) - 1),
    y = Math.max(0, Math.floor(m.y * H) - 1);
  const r = Math.min(W, Math.ceil((m.x + m.w) * W) + 1);
  const b = Math.min(H, Math.ceil((m.y + m.h) * H) + 1);
  if (!(r > x && b > y)) throw new Error('Mask outside frame');
  return [x, y, r - x, b - y];
}
const cosmetic = (m) => m?.style === 'blur' || m?.style === 'mosaic';

// Approximate a Gaussian with three separable box passes on a reduced image.
// Clamp at the mask edge so the filter never samples unrelated neighbours.
function smoothRGB(pixels, width, height) {
  const temp = new Uint8ClampedArray(pixels.length);
  function pass(src, dst, lines, length, step, stride) {
    for (let line = 0; line < lines; line++) {
      const start = line * stride;
      for (let p = 0; p < length; p++) {
        const at = start + p * step;
        const left = start + Math.max(0, p - 1) * step;
        const right = start + Math.min(length - 1, p + 1) * step;
        for (let c = 0; c < 3; c++)
          dst[at + c] = (src[left + c] + src[at + c] + src[right + c]) / 3;
        dst[at + 3] = 255;
      }
    }
  }
  for (let i = 0; i < 3; i++) {
    pass(pixels, temp, height, width, 4, 4 * width);
    pass(temp, pixels, width, height, 4 * width, 4);
  }
}
let filterSurface;
function paintEffect(ctx, m) {
  const { width: W, height: H } = ctx.canvas;
  const [x, y, w, h] = pixels(m, W, H);
  const block = Math.max(
    2,
    ((1.5 + clamp(m.strength ?? 48, 1, 100) * 0.14) * Math.max(W, H)) / 1440,
  );
  const scale = m.style === 'blur' ? block : block * 2.6;
  const rw = Math.max(1, Math.ceil(w / scale)),
    rh = Math.max(1, Math.ceil(h / scale));
  filterSurface ||= document.createElement('canvas');
  const s = filterSurface;
  if (s.width !== rw) s.width = rw;
  if (s.height !== rh) s.height = rh;
  const p = s.getContext('2d', { alpha: false, willReadFrequently: true });
  p.imageSmoothingEnabled = true;
  p.imageSmoothingQuality = 'high';
  p.drawImage(ctx.canvas, x, y, w, h, 0, 0, rw, rh);
  if (m.style === 'blur') {
    const patch = p.getImageData(0, 0, rw, rh);
    smoothRGB(patch.data, rw, rh);
    p.putImageData(patch, 0, 0);
  }
  ctx.save();
  ctx.imageSmoothingEnabled = m.style === 'blur';
  ctx.drawImage(s, x, y, w, h);
  ctx.restore();
  p.clearRect(0, 0, rw, rh);
}
// Paint solid masks before sampling any overlapping effect. Reapply them
// above effects so no blur or mosaic can weaken their hard edges.
function cover(ctx, masks) {
  const hard = masks.filter((m) => !cosmetic(m));
  coverOpaque(ctx, hard);
  if (hard.length === masks.length) return;
  for (const m of masks) if (cosmetic(m)) paintEffect(ctx, m);
  coverOpaque(ctx, hard);
}
function coverOpaque(ctx, masks) {
  const { width: W, height: H } = ctx.canvas;
  for (const m of masks) {
    const [x, y, w, h] = pixels(m, W, H);
    ctx.fillStyle = m.style === 'paper' ? '#ffffff' : '#101016';
    ctx.fillRect(x, y, w, h);
    if (m.style === 'stripe') {
      const gap = Math.max(5, W / 110);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      ctx.strokeStyle = '#43434c';
      ctx.lineWidth = gap * 0.34;
      ctx.beginPath();
      for (let i = x - h; i < x + w; i += gap) {
        ctx.moveTo(i, y + h);
        ctx.lineTo(i + h, y);
      }
      ctx.stroke();
      ctx.restore();
    }
  }
}
function attempts(edge, rate) {
  const a = [[edge, rate]];
  while (edge > 320 || rate > 4) {
    edge = Math.max(Math.min(edge, 320), 2 * Math.floor((edge * 0.78) / 2));
    rate = Math.max(Math.min(rate, 4), Math.floor(rate * 0.82));
    a.push([edge, rate]);
  }
  return a;
}
function plan(seconds, rate) {
  const n = Math.max(1, Math.round(seconds * rate));
  return Array.from({ length: n }, (_, i) => ({
    time: (i * seconds) / n,
    delay: Math.max(
      1,
      Math.round(((i + 1) * seconds * 100) / n) - Math.round((i * seconds * 100) / n),
    ),
  }));
}

// archive.js
// ZIP32, stored PNG entries only. Input names, paths, dates and metadata never enter the archive.
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1;
  return n;
});
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function pngArchive(images) {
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

// motion.js
// A mask is fixed unless it has one or more keyframes.
// Times stay relative to the untrimmed source when the export window moves.
const milliseconds = (time) => Math.round(time * 1000);
function boundsOf({ x, y, w, h }) {
  return { x, y, w, h };
}
function posed(mask, time) {
  const keys = mask?.keys;
  if (!keys?.length) return mask;
  const t = milliseconds(time);
  let low = 0,
    high = keys.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (keys[mid].ms < t) low = mid + 1;
    else high = mid;
  }
  const a = keys[Math.max(0, low - 1)],
    b = keys[Math.min(low, keys.length - 1)];
  if (a === b || b.ms === t) return { ...mask, ...boundsOf(b) };
  const ratio = (t - a.ms) / (b.ms - a.ms);
  const out = { ...mask };
  for (const k of ['x', 'y', 'w', 'h']) out[k] = a[k] + (b[k] - a[k]) * ratio;
  return out;
}
function putKey(mask, time, box = posed(mask, time)) {
  const ms = milliseconds(time);
  const keys = (mask.keys || []).filter((k) => k.ms !== ms);
  keys.push({ ms, ...boundsOf(box) });
  keys.sort((a, b) => a.ms - b.ms);
  return { ...mask, keys };
}
function fixedAt(mask, time) {
  const fixed = { ...mask, ...boundsOf(posed(mask, time)) };
  delete fixed.keys;
  return fixed;
}
function dropKey(mask, time) {
  const keys = mask.keys.filter((k) => k.ms !== milliseconds(time));
  return keys.length ? { ...mask, keys } : fixedAt(mask, time);
}
function reposition(mask, box, time) {
  return mask.keys?.length ? putKey(mask, time, box) : { ...mask, ...boundsOf(box) };
}

// Copies move as a unit. Keep the same offset for every keyframe and
// preserve dimensions and timing even if an edge limits the shift.
function duplicateMask(mask, name) {
  const copy = structuredClone(mask);
  const points = [copy, ...(copy.keys || [])];
  for (const [axis, size] of [
    ['x', 'w'],
    ['y', 'h'],
  ]) {
    const end = Math.min(...points.map((k) => 1 - k[axis] - k[size]));
    const start = Math.min(...points.map((k) => k[axis]));
    const delta = end >= 0.025 ? 0.025 : start >= 0.025 ? -0.025 : Math.max(0, end);
    for (const k of points) k[axis] += delta;
  }
  return { ...copy, locked: false, name };
}
function exactBox(box, axis, value, width, height) {
  const next = boundsOf(box);
  const int = Math.round(Number(value));
  if (!Number.isFinite(int) || String(value).trim() === '') return next;
  const len = axis === 'x' || axis === 'w' ? width : height;
  const other = { x: 'w', y: 'h', w: 'x', h: 'y' }[axis];
  if (!other) return next;
  const min = axis === 'x' || axis === 'y' ? 0 : 1 / len;
  next[axis] = Math.max(0, Math.min(1 - next[other], Math.max(min, int / len)));
  return next;
}

// video-scan.js
// Sample the center of each interval so the last request stays inside the media.
// The cap applies to the selected range, even for very long recordings.
function scanTimes(start, end, rate) {
  const span = end - start;
  if (!Number.isFinite(span) || start < 0 || span <= 0 || ![0.5, 1, 2].includes(rate)) return [];
  const count = Math.min(24, Math.ceil(span * rate));
  return Array.from({ length: count }, (_, i) => start + span * ((i + 0.5) / count));
}

function sameRegion(a, b) {
  const width = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  const common = Math.max(0, width) * Math.max(0, height);
  return common >= 0.65 * (a.w * a.h + b.w * b.h - common);
}

// Compare to the first detection, never to the growing union. This prevents
// text drifting across the screen from creating one enormous rectangle.
function scanLocations(frames) {
  const groups = [];
  let partial = false;
  for (const frame of frames) {
    if (frame.partial) partial = true;
    for (const { kind, x, y, w, h } of frame.boxes) {
      const hit = { time: frame.time, x, y, w, h };
      const group = groups.find((g) => g.kind === kind && sameRegion(g.hits[0], hit));
      if (!group) {
        if (groups.length === 100) {
          partial = true;
          continue;
        }
        groups.push({ kind, hits: [hit], box: { x, y, w, h } });
      } else {
        group.hits.push(hit);
        const a = group.box;
        const left = Math.min(a.x, x),
          top = Math.min(a.y, y);
        group.box = {
          x: left,
          y: top,
          w: Math.max(a.x + a.w, x + w) - left,
          h: Math.max(a.y + a.h, y + h) - top,
        };
      }
    }
  }
  return { groups, partial, count: frames.length };
}

function containsHit(mask, hit) {
  // The caller supplies the interpolated mask at the time of this hit.
  return (
    mask.x <= hit.x &&
    mask.y <= hit.y &&
    mask.x + mask.w + 1e-10 >= hit.x + hit.w &&
    mask.y + mask.h + 1e-10 >= hit.y + hit.h
  );
}

function coversHit(mask, hit) {
  return ['ink', 'stripe', 'paper'].includes(mask.style) && containsHit(mask, hit);
}

// Keep visual effects distinct from solid coverage. An opaque layer always
// wins, even if another layer was drawn over it later.
function scanMaskState(layers, hit) {
  let state = 'uncovered';
  for (const mask of layers) {
    if (coversHit(mask, hit)) return 'covered';
    if ((mask.style === 'blur' || mask.style === 'mosaic') && containsHit(mask, hit))
      state = mask.style;
  }
  return state;
}

// Rescanning should never stack cosmetic effects on the same detection.
// An explicitly chosen solid style can still cover a previously blurred hit.
function needsScanMask(state, style) {
  return (
    state === 'uncovered' || (state !== 'covered' && ['ink', 'stripe', 'paper'].includes(style))
  );
}

// presentation.js
// Preserve the whole masked frame when source and audience aspect ratios differ.
function outputBounds(sourceWidth, sourceHeight, width, height) {
  const ratio = Math.min(width / sourceWidth, height / sourceHeight);
  const w = Math.max(1, Math.round(sourceWidth * ratio));
  const h = Math.max(1, Math.round(sourceHeight * ratio));
  return [Math.floor((width - w) / 2), Math.floor((height - h) / 2), w, h];
}
function elapsedOutput(seconds) {
  const s = Math.floor(Math.max(0, seconds));
  const two = (n) => String(n).padStart(2, '0');
  return (
    (s >= 3600 ? two(Math.floor(s / 3600)) + ':' : '') +
    two(Math.floor(s / 60) % 60) +
    ':' +
    two(s % 60)
  );
}

// tracker.js
// Match a fixed reference patch at integer offsets on a small luminance image.
// Comparing every step to the seed makes gradual drift harder than updating the
// template with each new frame. Fail on flat patches and ambiguous matches.
function seedTracker(frame, width, height, rect) {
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

function followPatch(seed, frame, liveMode = false) {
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
  // In live output there is no frame-by-frame review. Reject weaker matches
  // and candidates that barely beat another location in the search area.
  if (best > (liveMode ? Math.min(21, spread * 0.38) : Math.min(26, spread * 0.5))) return null;
  const closeScore = liveMode ? best * 1.25 + 2 : best * 1.13 + 1.1;
  // Ignore close neighbours of the winning peak when checking uniqueness.
  k = 0;
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const score = scores[k++];
      if ((Math.abs(x - bx) > 3 || Math.abs(y - by) > 3) && score <= closeScore) return null;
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

// A live target must also be unique in its starting neighbourhood. The seed
// stays constant throughout the session so slow changes cannot retrain it.
function liveReference(frame, width, height, rect) {
  const seed = seedTracker(frame, width, height, rect);
  if (!seed || seed.spread < 14 || !followPatch(seed, frame, true)) return null;
  return seed;
}

// Allow two sample pixels for rounding and subpixel motion on each side.
// This margin affects only the cover, never the reference or its position.
function followCover(mask, width, height) {
  const margin = Math.max(2, Math.ceil((Math.max(width, height) * 2) / 480));
  const dx = margin / width,
    dy = margin / height;
  const x = Math.max(0, mask.x - dx),
    y = Math.max(0, mask.y - dy);
  return {
    ...mask,
    x,
    y,
    w: Math.min(1, mask.x + mask.w + dx) - x,
    h: Math.min(1, mask.y + mask.h + dy) - y,
  };
}

// privacy.js
// Local patterns for short excerpts and individual text nodes. Return offsets
// only. Raw matches are never needed by the extension's popup.
function privateSpans(text) {
  const patterns = [
    ['email', /[\p{L}\p{N}._%+!#$&'*=?^\x60{|}~-]{1,128}@[\p{L}\p{N}.-]{1,253}\.[\p{L}]{2,63}/gu],
    ['ip', /(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?!\d)/g],
    ['number', /(?<!\p{Nd})(?:\+|\()?\p{Nd}(?:[ \t().\-]{0,3}\p{Nd}){8,}(?!\p{Nd})/gu],
  ];
  const found = [];
  for (const [kind, rule] of patterns) {
    for (const match of text.matchAll(rule)) {
      if (kind === 'ip' && match[0].split('.').some((n) => Number(n) > 255)) continue;
      found.push({ start: match.index, end: match.index + match[0].length, kind });
    }
  }
  found.sort((a, b) => a.start - b.start || b.end - a.end);
  const spans = [];
  for (const item of found) {
    const last = spans.at(-1);
    if (!last || item.start >= last.end) spans.push(item);
    else last.end = Math.max(item.end, last.end);
  }
  return spans;
}
function cleanExcerpt(text) {
  const spans = privateSpans(text);
  const labels = { email: '[email]', ip: '[IP]', number: '[number]' };
  let offset = 0,
    result = '';
  for (const span of spans) {
    result += text.slice(offset, span.start) + labels[span.kind];
    offset = span.end;
  }
  return { count: spans.length, text: result + text.slice(offset) };
}

// gif.js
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

class GifWriter {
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

// webm.js
// A single-track WebM muxer for VP8 from WebCodecs. Millisecond time base.
// Blob parts keep the encoded video out of large temporary JS arrays.
function uint(n) {
  const a = [];
  do {
    a.unshift(n % 256);
    n = Math.floor(n / 256);
  } while (n > 0);
  return Uint8Array.from(a);
}
function vint(n) {
  let width = 1;
  while (n >= 2 ** (7 * width) - 1) width++;
  return uint(n + 2 ** (7 * width));
}
function elem(id, ...parts) {
  const bytes = new Blob(parts);
  return new Blob([uint(id), vint(bytes.size), bytes]);
}
function webm(width, height, frames, duration) {
  if (!frames.length || !frames[0].key) throw new Error('No video keyframe. Try recording again.');
  const header = elem(
    0x1a45dfa3,
    elem(0x4286, uint(1)),
    elem(0x42f7, uint(1)),
    elem(0x42f2, uint(4)),
    elem(0x42f3, uint(8)),
    elem(0x4282, 'webm'),
    elem(0x4287, uint(2)),
    elem(0x4285, uint(2)),
  );
  const d = new DataView(new ArrayBuffer(8));
  d.setFloat64(0, Math.max(1, duration));
  const info = elem(
    0x1549a966,
    elem(0x2ad7b1, uint(1000000)),
    elem(0x4d80, 'Masktake'),
    elem(0x5741, 'Masktake'),
    elem(0x4489, d),
  );
  const track = elem(
    0x1654ae6b,
    elem(
      0xae,
      elem(0xd7, uint(1)),
      elem(0x73c5, uint(1)),
      elem(0x83, uint(1)),
      elem(0x86, 'V_VP8'),
      elem(0xe0, elem(0xb0, uint(width)), elem(0xba, uint(height))),
    ),
  );
  const groups = [];
  for (const f of frames) {
    if (f.key) groups.push({ time: f.time, parts: [] });
    const group = groups.at(-1),
      offset = f.time - group.time;
    if (offset < 0 || offset > 32767) throw new Error('Frame timing out of bounds');
    group.parts.push(
      elem(0xa3, new Uint8Array([129, offset >> 8, offset & 255, f.key ? 128 : 0]), f.data),
    );
  }
  const clusters = [],
    cues = [];
  let pos = info.size + track.size;
  for (const { time, parts } of groups) {
    cues.push(
      elem(0xbb, elem(0xb3, uint(time)), elem(0xb7, elem(0xf7, uint(1)), elem(0xf1, uint(pos)))),
    );
    const cluster = elem(0x1f43b675, elem(0xe7, uint(time)), ...parts);
    clusters.push(cluster);
    pos += cluster.size;
  }
  return new Blob([header, elem(0x18538067, info, track, ...clusters, elem(0x1c53bb6b, ...cues))], {
    type: 'video/webm',
  });
}
class Movie {
  constructor(width, height, fps) {
    this.width = width;
    this.height = height;
    this.frames = [];
    this.lastKey = -Infinity;
    this.encoder = new VideoEncoder({
      error: (e) => {
        this.failure = e;
      },
      output: (chunk) => {
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        this.frames.push({
          key: chunk.type === 'key',
          time: Math.round(chunk.timestamp / 1000),
          data,
        });
      },
    });
    this.encoder.configure({
      codec: 'vp8',
      width,
      height,
      framerate: fps,
      bitrate: Math.round(Math.min(6000000, Math.max(550000, width * height * fps * 0.24))),
      latencyMode: 'realtime',
    });
  }
  write(canvas, seconds) {
    if (this.failure) throw this.failure;
    const keyFrame = seconds - this.lastKey >= 2;
    if (keyFrame) this.lastKey = seconds;
    const frame = new VideoFrame(canvas, { timestamp: Math.round(seconds * 1e6) });
    try {
      this.encoder.encode(frame, { keyFrame });
    } finally {
      frame.close();
    }
  }
  close() {
    if (this.encoder.state !== 'closed') this.encoder.close();
  }
  async finish(seconds) {
    await this.encoder.flush();
    this.close();
    return webm(this.width, this.height, this.frames, seconds * 1000);
  }
}

// sample.js
// Synthetic demo. The entire scene is drawn locally and contains no real data.
const sampleMasks = [
  {
    x: 498 / 1440,
    y: 352 / 810,
    w: 314 / 1440,
    h: 48 / 810,
    style: 'blur',
    name: 'Email address',
  },
  { x: 498 / 1440, y: 417 / 810, w: 434 / 1440, h: 48 / 810, style: 'ink', name: 'Access token' },
];
let still;
function sample(c, t) {
  const { width, height } = c.canvas;
  c.save();
  c.scale(width / 1440, height / 810);
  if (!still) {
    still = document.createElement('canvas');
    still.width = 1440;
    still.height = 810;
    const p = still.getContext('2d');
    const wash = (x, y, r, stops) => {
      const g = p.createRadialGradient(x, y, 0, x, y, r);
      stops.forEach(([at, color]) => g.addColorStop(at, color));
      return g;
    };
    const fill = (paint) => {
      p.fillStyle = paint;
      p.fillRect(0, 0, 1440, 810);
    };
    fill('#241451');
    fill(
      wash(700, 750, 1260, [
        [0, '#ff987d'],
        [0.36, '#fd95ae'],
        [0.62, '#bd87ff'],
        [0.85, '#7356f9'],
        [1, '#33249d'],
      ]),
    );
    function ribbon(a, b, hue, edge, dir) {
      p.save();
      const path = new Path2D(
        'M -10 ' +
          a +
          ' C 385 ' +
          (a - 480 * dir) +
          ' 980 ' +
          (b + 226 * dir) +
          ' 1450 ' +
          b +
          ' L 1450 ' +
          (dir > 0 ? 830 : -20) +
          ' L -10 ' +
          (dir > 0 ? 830 : -20) +
          ' Z',
      );
      p.clip(path);
      fill(
        wash(dir > 0 ? 280 : 1220, dir > 0 ? 550 : 90, 1110, [
          [0, edge],
          [0.44, hue],
          [1, '#170e4a'],
        ]),
      );
      p.lineWidth = 4;
      p.strokeStyle = '#ffd2ef';
      p.shadowColor = edge;
      p.shadowBlur = 44;
      p.stroke(path);
      p.restore();
    }
    ribbon(456, -86, '#4733c4', '#997bff', -1);
    ribbon(323, -190, '#271298', '#8462ff', -1);
    ribbon(90, -290, '#150b56', '#7561ff', -1);
    ribbon(884, 276, '#5142ed', '#f5acff', 1);
    ribbon(1020, 373, '#3028c7', '#a492ff', 1);
    ribbon(1099, 544, '#170c63', '#7056fe', 1);
    // Seeded, static film grain so GIF deltas stay small.
    let seed = 32;
    const img = p.getImageData(0, 0, 1440, 810);
    for (let i = 0; i < img.data.length; i += 4) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const noise = (seed / 4294967296 - 0.5) * 10;
      for (let j = 0; j < 3; j++) img.data[i + j] += noise;
    }
    p.putImageData(img, 0, 0);
    const box = (x, y, w, h, r, color) => {
      p.fillStyle = color;
      p.beginPath();
      p.roundRect(x, y, w, h, r);
      p.fill();
    };
    p.shadowColor = '#13083599';
    p.shadowOffsetY = 36;
    p.shadowBlur = 90;
    box(207, 112, 1026, 586, 26, '#14131d');
    p.shadowColor = 'transparent';
    p.lineWidth = 2;
    p.strokeStyle = '#ffffff4d';
    p.stroke();
    box(208, 113, 1024, 74, [25, 25, 0, 0], '#23222f');
    ['#ff6862', '#ffcc54', '#56d684'].forEach((color, i) =>
      box(246 + i * 34, 143, 19, 19, 10, color),
    );
    p.fillStyle = '#c8c6d7';
    p.textAlign = 'center';
    p.font = '500 23px system-ui, sans-serif';
    p.fillText('orbit-api  —  zsh', 720, 160);
    p.textAlign = 'left';
    const text = (x, y, value, color) => {
      p.fillStyle = color;
      p.fillText(value, x, y);
    };
    p.font = 'bold 32px "DejaVu Sans Mono",Consolas,monospace';
    text(262, 270, '❯', '#bcff65');
    text(303, 270, 'orbit', '#bcff65');
    text(420, 270, 'deploy', '#fbfbff');
    text(558, 270, '--preview', '#c2a8ff');
    p.font = '28px "DejaVu Sans Mono",Consolas,monospace';
    for (const [i, label] of ['Account', 'Token', 'Branch'].entries())
      text(266, 386 + i * 65, label, '#a7a3ba');
    text(511, 386, 'sam@example.test', '#fcfaff');
    text(511, 451, 'orbit_demo_7q9_fake_62', '#fcfaff');
    text(511, 516, 'feat/dark-mode', '#e0d2ff');
    box(265, 562, 904, 2, 0, '#31313c');
  }
  c.drawImage(still, 0, 0);
  c.font = 'bold 27px "DejaVu Sans Mono",Consolas,monospace';
  const progress = clamp((t + 0.3) / 4.9);
  const ready = progress === 1;
  c.fillStyle = '#bcff65';
  c.fillText(
    ready ? '✓ Preview ready' : 'Building' + '.'.repeat(1 + (Math.floor(t * 3) % 3)),
    266,
    642,
  );
  c.beginPath();
  c.roundRect(600, 623, 451, 13, 8);
  c.fillStyle = '#343343';
  c.fill();
  c.beginPath();
  c.roundRect(600, 623, 451 * progress, 13, 8);
  c.fillStyle = '#bcff65';
  c.fill();
  c.fillStyle = '#f0effb';
  c.fillText(Math.round(progress * 100) + '%', 1099, 642);
  c.restore();
}

// Two extra synthetic fixtures make the automation usable without importing a file.
function exampleSheet(ticket) {
  const sheet = document.createElement('canvas');
  sheet.width = 1440;
  sheet.height = 810;
  const p = sheet.getContext('2d');
  p.fillStyle = ticket?.color || '#35345e';
  p.fillRect(0, 0, 1440, 810);
  p.fillStyle = '#f6f6fb';
  p.beginPath();
  p.roundRect(180, 85, 1080, 640, 26);
  p.fill();
  p.fillStyle = '#201f33';
  p.font = 'bold 46px system-ui';
  p.fillText(ticket?.title || 'Support ticket', 247, 186);
  p.fillStyle = '#deddf1';
  p.beginPath();
  p.roundRect(943, 136, 250, 64, 30);
  p.fill();
  p.fillStyle = '#49468d';
  p.font = 'bold 26px system-ui';
  p.fillText('SAMPLE DATA', 976, 177);
  for (const [i, label] of ['Contact email', 'Client IP', 'Order number'].entries()) {
    const y = 341 + 140 * i;
    p.fillStyle = '#dddce6';
    p.fillRect(248, y - 83, 942, 2);
    p.fillStyle = '#635e78';
    p.font = '30px system-ui';
    p.fillText(label, 250, y);
    p.fillStyle = '#141224';
    p.font = '40px Arial, sans-serif';
    p.fillText((ticket?.fields || ['nina@example.test', '192.0.2.44', '1234567890123'])[i], 630, y);
  }
  return sheet;
}
const badgeMask = {
  x: 140 / 1440,
  y: 350 / 810,
  w: 348 / 1440,
  h: 106 / 810,
  style: 'blur',
  name: 'Moving badge',
};
function movingSample(c, t) {
  const { width, height } = c.canvas;
  c.save();
  c.scale(width / 1440, height / 810);
  const bg = c.createLinearGradient(0, 0, 1440, 810);
  bg.addColorStop(0, '#20124c');
  bg.addColorStop(1, '#4641a7');
  c.fillStyle = bg;
  c.fillRect(0, 0, 1440, 810);
  c.fillStyle = '#c4bffb';
  c.font = 'bold 24px system-ui';
  c.fillText('MOTION STUDY    /    01', 100, 113);
  c.fillStyle = '#fff';
  c.font = 'bold 51px system-ui';
  c.fillText('Keep the badge covered.', 96, 199);
  c.strokeStyle = '#ffffff42';
  c.lineWidth = 2;
  c.setLineDash([8, 14]);
  c.beginPath();
  c.moveTo(95, 403);
  c.lineTo(1345, 403);
  c.stroke();
  const x = 155 + 800 * (0.5 - 0.5 * Math.cos((Math.PI * t) / 5));
  c.fillStyle = '#cbfa66';
  c.beginPath();
  c.roundRect(x, 365, 318, 76, 14);
  c.fill();
  c.fillStyle = '#1a1f2a';
  c.font = 'bold 32px monospace';
  c.fillText('ID 0284-5921', x + 39, 415);
  c.fillStyle = '#d6d3ff';
  c.font = '30px system-ui';
  c.fillText('Choose Track forward, then press Play to check the result.', 98, 682);
  c.restore();
}

// coast.js
// Fictional coastal drive. The seeded example is authored on the same clock
// as the animation. Re-track discards the seed path and matches real pixels.
function coastPose(t) {
  return {
    x: Math.round(95 + 570 * (0.5 - 0.5 * Math.cos((Math.PI * t) / 6))),
    y: Math.round(388 - 52 * Math.sin((Math.PI * t) / 6) + 2 * Math.sin(8 * t)),
  };
}
function plateAt(t) {
  const { x, y } = coastPose(t);
  return { x: (x + 94) / 1440, y: (y + 159) / 810, w: 192 / 1440, h: 65 / 810 };
}
function plateExample() {
  return {
    ...plateAt(0),
    style: 'blur',
    strength: 48,
    name: 'License plate',
    keys: Array.from({ length: 73 }, (_, i) => ({
      ms: Math.round((i * 1000) / 12),
      ...plateAt(i / 12),
    })),
  };
}

let coastSky, coupe;
function art(c) {
  const path = (d, fill, stroke, w = 1) => {
    const p = new Path2D(d);
    if (fill) {
      c.fillStyle = fill;
      c.fill(p);
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = w;
      c.stroke(p);
    }
  };
  const box = (x, y, w, h, r, fill) => {
    c.fillStyle = fill;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  };
  const ellipse = (x, y, rx, ry, fill) => {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.fill();
  };
  const grad = (y, h, ...colors) => {
    const g = c.createLinearGradient(0, y, 0, y + h);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  };
  return { path, box, ellipse, grad };
}
function backdrop() {
  const layer = canvas(1440, 810),
    c = layer.getContext('2d');
  const { box, ellipse, grad, path } = art(c);
  box(0, 0, 1440, 410, 0, grad(0, 385, '#4943a3', '#ac77c4', '#ff9b99', '#ffd88b'));
  const glow = c.createRadialGradient(990, 228, 30, 990, 228, 480);
  glow.addColorStop(0, '#ffdb86');
  glow.addColorStop(1, '#ff807400');
  box(0, 0, 1440, 400, 0, glow);
  ellipse(990, 229, 109, 109, grad(121, 206, '#fffed2', '#ffec98'));
  for (const [x, y, r] of [
    [160, 112, 125],
    [407, 144, 210],
    [1250, 175, 96],
    [870, 260, 150],
    [1100, 278, 188],
  ]) {
    path(
      'M' + (x - r) + ' ' + y + ' q' + r + ' -12 ' + r * 2 + ' -2 q-' + r + ' 6 -' + r * 2 + ' 2',
      '#ffdbb967',
    );
  }
  path(
    'M0 135L100 176 167 196 229 220 288 223 407 269 504 260 687 329 820 346 865 359H0Z',
    '#b46b9c',
  );
  path('M0 171L145 195 262 263 315 262 388 306 565 345 610 365H0Z', '#744e91');
  path('M0 201L92 238 168 246 231 297 327 334 353 364H0Z', '#493c76');
  path('M1440 202L1326 250 1271 314 1160 342 1130 365H1440Z', '#a76296');
  path('M1440 244L1326 313 1259 334 1224 365H1440Z', '#59417f');
  box(0, 360, 1440, 202, 0, grad(360, 173, '#9971a6', '#63509a', '#433b79'));
  for (let j = 0; j < 78; j++) {
    const y = 361 + j * 1.78,
      x = 990 + Math.sin(j * 153.3) * (33 + j);
    const len = (1 + Math.cos(j * 79)) * 59 + 14;
    box(x - len / 2, y, len, 1 + (j % 3), 1, j % 3 ? '#ffd398b0' : '#fa9e99d6');
    box((j * 301) % 1440, y, 16 + (j % 17) * 5, 1, 0, '#ffe1e23d');
  }
  path('M0 282L146 338 183 354 226 425 336 466 485 496V565H0Z', '#302957');
  for (const [x, y, s] of [
    [593, 150, 1],
    [660, 107, 0.7],
    [714, 151, 0.6],
    [546, 190, 0.6],
  ]) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    path('M-24 -10 Q-3 -7 0 0 Q10 -11 24 -12 Q7 -5 0 5 Q-8 -5 -24 -10', '#43336c');
    c.restore();
  }
  box(0, 510, 1440, 300, 0, grad(510, 295, '#4a406a', '#302948', '#201d38'));
  box(0, 546, 1440, 5, 0, '#e59d87');
  box(0, 556, 1440, 2, 0, '#ecb292');
  box(0, 777, 1440, 9, 0, '#dd9589');
  // A repeatable grain on the static sky and road gives the gradients texture.
  const pixels = c.getImageData(0, 0, 1440, 810);
  let seed = 827;
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = (seed / 4294967296 - 0.5) * 6;
    for (let j = 0; j < 3; j++) pixels.data[i + j] += noise;
  }
  c.putImageData(pixels, 0, 0);
  return layer;
}
function drawCoupe() {
  const layer = canvas(740, 338),
    c = layer.getContext('2d');
  const { box, ellipse, grad, path } = art(c);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  path('M45 225L78 291 350 300 657 258 700 160 574 130 164 155Z', '#150f27');
  // Roofline and continuous rear quarter reflection.
  path(
    'M40 126L45 100 120 78Q168 11 231 7Q304 -1 425 12Q475 15 584 91L673 109Q703 119 707 151L713 216 701 235 664 241Q654 149 605 158Q564 163 557 258L463 273Q458 174 402 182Q350 183 341 278L66 277 18 241 15 160Z',
    grad(4, 259, '#ffcd75', '#ff8033', '#fe601d', '#c93522', '#90203b'),
    '#602240',
    3,
  );
  path(
    'M105 99L157 51Q187 22 221 20Q342 16 392 29L340 99Z',
    grad(22, 83, '#fab09c', '#724c79', '#2c2448'),
    '#431f3f',
    6,
  );
  path('M129 90L211 26H282L187 93Z', '#fff4cc39');
  path('M244 97L322 22 355 26 292 95Z', '#ffcfbb30');
  path('M135 99L345 92 336 108 96 108Z', '#281933');
  path(
    'M408 34L442 28Q488 39 568 92L370 100Z',
    grad(24, 76, '#ffbf94', '#875477', '#392c53'),
    '#47213c',
    6,
  );
  path('M448 28L459 98 472 96 461 33Z', '#2f233e');
  path('M479 45L523 66 546 88 502 83Z', '#ffe2b665');
  path('M377 107L577 99 680 115 411 146 359 144Z', '#ffad45');
  path('M430 141L698 120 705 140 500 169Z', '#ed5415');
  path('M478 164L567 150 535 230 472 250Z', '#f9691f');
  path('M472 229L545 211 521 249 471 259Z', '#a22c32');
  path('M459 270L549 255 556 264 451 280Z', '#ff8750');
  path('M565 111L552 148 528 222 473 237', null, '#aa3622', 2);
  path('M412 161L446 166Q468 185 471 259', null, '#ff9055', 4);
  box(469, 135, 33, 7, 3, '#752744');
  path('M531 104L549 80 573 77Q587 78 583 92L554 102Z', '#2b1f36');
  path('M547 86L555 78 576 76 581 84Z', '#ff9550');
  // Rear deck, light bar, diffuser and fictional registration.
  path('M26 120L59 97 343 97 407 119 350 164 19 157Z', grad(96, 60, '#ffab45', '#fc6527'));
  path('M15 155L348 151 346 274 56 275 17 242Z', grad(148, 128, '#fc5d25', '#d43c25', '#822239'));
  path('M25 125L387 119 368 167 20 170Z', '#371936');
  path('M28 131L372 125 359 156 28 161Z', '#a12639');
  for (let i = 0; i < 3; i++) {
    box(34 + i * 25, 136, 19, 20, 5, '#ff4257');
    box(34 + i * 25, 137, 18, 7, 3, '#ffd397');
    box(279 + i * 26, 131, 20, 20, 5, '#ff4052');
    box(279 + i * 26, 132, 19, 7, 3, '#ffd397');
  }
  path('M115 141L266 138', null, '#ff7957', 3);
  path('M34 109L385 104 395 113 23 122Z', '#411f38');
  path('M38 105L385 101', null, '#ffdc82', 4);
  box(94, 159, 192, 65, 8, '#452135');
  box(101, 165, 178, 53, 5, '#fff0bd');
  c.font = 'bold 36px monospace';
  c.fillStyle = '#24182f';
  c.textAlign = 'center';
  c.fillText('MT 042', 190, 204);
  path('M15 230L360 227 341 274 52 279 14 252Z', '#281b33');
  path('M21 228L355 225', null, '#f57842', 5);
  for (const x of [51, 278]) {
    ellipse(x + 14, 250, 25, 11, '#9b7086');
    ellipse(x + 14, 251, 21, 8, '#120e22');
  }
  for (let x = 102; x < 255; x += 23) path('M' + x + ' 244l-9 26h8l10-26Z', '#48304b');
  return layer;
}
function palm(c, x, y, s) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  const { path } = art(c);
  path('M-13 0Q-2 -175 39 -329L46 -331Q11 -133 14 0Z', '#272042');
  c.translate(42, -328);
  for (const [angle, size] of [
    [-3.28, 0.81],
    [-2.64, 0.93],
    [-1.93, 0.71],
    [-1.12, 0.94],
    [-0.55, 0.93],
    [0.04, 0.83],
    [0.66, 0.75],
    [1.17, 0.64],
    [2.44, 0.94],
  ]) {
    c.save();
    c.rotate(angle);
    c.scale(size, size);
    path(
      'M0 0Q76 -62 163 35Q131 13 114 12L99 -1 104 10 83 5 67 -6 70 5 44 1 26 -5 32 2Z',
      '#272042',
    );
    c.restore();
  }
  c.restore();
}
function coastScene(c, t) {
  coastSky ||= backdrop();
  coupe ||= drawCoupe();
  c.save();
  c.scale(c.canvas.width / 1440, c.canvas.height / 810);
  const { box, ellipse, path } = art(c);
  c.drawImage(coastSky, 0, 0);
  for (let i = 0; i < 6; i++) palm(c, 190 + 764 * i - t * 315, 532, i % 2 ? 0.81 : 1.23);
  for (let i = 0; i < 12; i++) box(194 * i - ((t * 543) % 194), 458, 17, 73, 2, '#211d3b');
  box(0, 455, 1440, 22, 0, '#32264e');
  box(0, 454, 1440, 4, 0, '#f39897');
  box(0, 509, 1440, 20, 0, '#231e40');
  for (let i = -1; i < 5; i++) box(i * 490 - ((t * 897) % 490), 708, 232, 13, 2, '#f5b998');
  const { x, y } = coastPose(t);
  c.translate(x, y);
  ellipse(347, 284, 345, 32, '#18162e99');
  ellipse(350, 280, 313, 20, '#181127');
  box(65, 224, 76, 78, 23, '#171427');
  c.drawImage(coupe, 0, 0);
  for (const [cx, cy, rx, ry] of [
    [405, 249, 57, 69],
    [608, 221, 46, 61],
  ]) {
    c.save();
    c.translate(cx, cy);
    c.scale(rx / 60, ry / 60);
    ellipse(-13, 0, 61, 61, '#120e22');
    ellipse(0, 0, 60, 60, '#211a30');
    ellipse(0, 0, 44, 44, '#a6828e');
    ellipse(0, 0, 39, 39, '#352d4b');
    c.rotate(13 * t);
    for (let i = 0; i < 7; i++) {
      c.rotate((2 * Math.PI) / 7);
      path('M-6 1L-10 -40H1L7 -1Z', '#e7b7a3');
    }
    ellipse(0, 0, 12, 12, '#291f38');
    ellipse(0, 0, 6, 6, '#ff8a49');
    c.restore();
  }
  c.restore();
}

// dispatch.js
// A fictional courier dashboard. The scanner reads the rendered pixels just
// like an imported clip. No recognition results are bundled with the demo.
function dispatchScene(c, t) {
  const white = '#f5f9ff',
    mint = '#6ef4cb',
    blue = '#9b94ff';
  const phase = Math.min(2, Math.floor(t / 2));
  function box(x, y, w, h, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  }
  function text(s, x, y, size, color = white, weight = 600) {
    c.fillStyle = color;
    c.font = weight + ' ' + size + 'px Arial, sans-serif';
    c.fillText(s, x, y);
  }
  function dot(x, y, r, color) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
  }
  function line(points, width, color) {
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  c.save();
  c.scale(c.canvas.width / 1440, c.canvas.height / 810);
  c.lineCap = c.lineJoin = 'round';
  c.fillStyle = '#0e1429';
  c.fillRect(0, 0, 1440, 810);
  c.save();
  c.translate(1010, 364);
  c.rotate(-0.38);
  for (let i = -13; i < 9; i++)
    for (let j = -10; j < 11; j++) {
      const x = i * 118,
        y = j * 76;
      const k = Math.abs(i * 7 + j * 11) % 9;
      box(x, y, 110, 68, 6, k === 1 ? '#174241' : k === 6 ? '#283256' : '#202b49');
      box(x + 6, y + 6, 26 + k * 4, 56, 4, '#ffffff09');
      box(x + 42 + k * 4, y + 6, 62 - k * 4, 22, 3, '#ffffff09');
      box(x + 42 + k * 4, y + 34, 62 - k * 4, 28, 3, '#ffffff09');
    }
  const river = [
    [-520, -700],
    [-325, -180],
    [-325, 210],
    [-142, 390],
    [-142, 720],
  ];
  line(river, 104, '#364d70');
  line(river, 95, '#12446b');
  line(river, 74, '#11385f');
  for (const y of [-144, 84, 160]) {
    line(
      [
        [-420, y],
        [-236, y],
      ],
      20,
      '#0e1429',
    );
    line(
      [
        [-420, y],
        [-236, y],
      ],
      10,
      '#455275',
    );
  }
  c.restore();
  const tint = c.createLinearGradient(0, 0, 950, 0);
  tint.addColorStop(0, '#0b1022');
  tint.addColorStop(0.46, '#0b1022ef');
  tint.addColorStop(1, '#0b102200');
  c.fillStyle = tint;
  c.fillRect(0, 0, 1440, 810);
  text('N O R T H   Q U A Y', 847, 172, 19, '#adb9db');
  text('E A S T   B A Y', 1166, 542, 18, '#adb9db');
  text('O L D   P O R T', 733, 693, 18, '#adb9db');
  const route = [
    [678, 558],
    [830, 497],
    [886, 636],
    [1105, 549],
    [1049, 408],
    [1214, 343],
    [1157, 202],
    [1266, 158],
  ];
  const lengths = route.slice(1).map(([x, y], i) => Math.hypot(x - route[i][0], y - route[i][1]));
  let remain = (lengths.reduce((a, b) => a + b, 0) * t) / 6;
  const path = [route[0]];
  let heading = 0;
  for (let i = 0; i < lengths.length; i++) {
    const [x, y] = route[i],
      [u, v] = route[i + 1];
    const f = Math.min(1, remain / lengths[i]);
    heading = Math.atan2(v - y, u - x);
    path.push([x + (u - x) * f, y + (v - y) * f]);
    remain -= lengths[i];
    if (remain <= 0) break;
  }
  line(route, 19, '#10172f');
  line(route, 9, blue);
  c.shadowColor = mint;
  c.shadowBlur = 18;
  line(path, 9, mint);
  c.shadowBlur = 0;
  for (const [x, y] of [route[0], route[3], route[5], route[7]]) {
    dot(x, y, 15, '#191d37');
    dot(x, y, 10, white);
    dot(x, y, 5, '#595cac');
  }
  const [px, py] = path.at(-1);
  dot(px, py, 46 + 9 * Math.sin(t * 5), '#70ffe335');
  dot(px, py, 31, mint);
  c.save();
  c.translate(px, py);
  c.rotate(heading);
  c.fillStyle = '#122a3d';
  c.beginPath();
  c.moveTo(18, 0);
  c.lineTo(-13, 14);
  c.lineTo(-7, 0);
  c.lineTo(-13, -14);
  c.fill();
  c.restore();
  box(1116, 684, 260, 70, 35, '#0a1226ed');
  dot(1153, 719, 10, mint);
  text('On the move', 1180, 729, 27);
  line(
    [
      [65, 83],
      [84, 53],
      [105, 83],
      [125, 53],
    ],
    10,
    mint,
  );
  text('Dispatch', 149, 86, 46);
  text('DELIVERY ACTIVITY', 67, 151, 19, '#b2c1da');
  const stages = ['Recipient email', 'Check-in IP address', 'Parcel number'];
  const data = ['nina@example.test', '192.0.2.44', '1234567890123'];
  for (let i = 0; i < 3; i++) {
    const y = 186 + i * 188,
      active = i === phase;
    box(64, y, 548, 166, 22, active ? white : '#202944');
    const color = active ? '#171d34' : '#afbed7';
    dot(102, y + 45, 10, active ? '#5a49e0' : i < phase ? mint : '#596681');
    text(stages[i], 128, y + 54, 27, active ? '#5347be' : color);
    if (active) text(data[i], 93, y + 123, 46, color, 400);
    else
      text(
        i < phase ? 'Confirmed' : 'Waiting for update',
        94,
        y + 119,
        33,
        i < phase ? mint : color,
        500,
      );
  }
  box(64, 762, 548, 5, 2, '#343c59');
  if (t > 0) box(64, 762, (548 * t) / 6, 5, 2, mint);
  c.restore();
}

// app.js
const $ = (id) => document.getElementById(id);
const icons = {
  follow: 'M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  stream: 'M11 17a5 5 0 1 1 2 0M7 20a9 9 0 1 1 10 0M12 13v9M12 12h.01',
  shield: 'M12 2 3 6v6c0 5 5 9 9 10 4-1 9-5 9-10V6zM9 10v5M15 10v5',
  output: 'M3 5h18v12H3zM12 17v4M8 21h8',
  batch: 'M3 5h14v12H3zM7 21h14V9M6 14l3-4 3 3 2-2 3 3M13 8h.1',
  check: 'M5 12l4 4L19 6',
  zoom: 'M16 9A7 7 0 1 1 2 9a7 7 0 1 1 14 0M14 14l7 7M9 6v6M6 9h6',
  eye: 'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  car: 'M3 18V11L6 5H18L21 11V18H3 M3 11H21M6 14H8M16 14H18M5 18V20M19 18V20',
  warn: 'M12 3L22 21H2L12 3ZM12 9V14M12 17H12.1',
  stepBack: 'M17 5L8 12L17 19Z M6 5V19',
  stepNext: 'M7 5L16 12L7 19Z M18 5V19',
  copy: 'M9 9H21V21H9ZM15 6V3H3V15H6',
  sliders: 'M3 7H9M13 7H21M3 17H13M17 17H21M9 4H13V10H9ZM13 14H17V20H13Z',
  unlock: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0M12 15v2',
  scan: 'M3 8V4h5M16 4h5v4M21 16v4h-5M8 20H3v-4M3 12h18',
  text: 'M4 4h16v4M12 4v16M8 20h8M4 8V4',
  lock: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3M12 15v2',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 3q-1 0-1 2M12 17h.01',
  folder: 'M3 19V5a1 1 0 0 1 1-1h5l3 3h7a2 2 0 0 1 2 2v1M3 19l3-8h16l-3 9H4z',
  record: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  film: 'M3 3h18v18H3z M7 3v18M17 3v18M3 8h4M3 16h4M17 8h4M17 16h4M3 12h18',
  undo: 'M9 5 3 11l6 6M4 11h10q7 0 7 8',
  redo: 'M15 5l6 6-6 6M20 11H10Q3 11 3 19',
  expand: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  back: 'M6 5v14M18 5 9 12l9 7z',
  next: 'M18 5v14M6 5l9 7-9 7z',
  play: 'M7 4v16l12-8z',
  pause: 'M7 5h3v14H7zM14 5h3v14h-3z',
  trim: 'M9 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0M9 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0M8 8l12 12M8 16 20 4',
  mute: 'M3 9h4l5-5v16l-5-5H3zM16 9l6 6M22 9l-6 6',
  plus: 'M12 5v14M5 12h14',
  github:
    'M9 21v-3c-4 1-4-2-6-3M15 21v-3.5q0-1.5-1-2c4-.5 7-2 7-6.5a5 5 0 0 0-1.7-4 5 5 0 0 0-.2-3s-1.5-.4-4 1.2q-3-.9-6.2 0C6.4 1.6 5 2 5 2a5 5 0 0 0-.2 3A5 5 0 0 0 3 9q0 5.8 7 6.5-1 .5-1 2',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  refresh: 'M3 4v6h6M3 10a9 9 0 1 1 1 7',
  delete: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  edit: 'M4 16 16 4l4 4L8 20l-5 1zM13 7l4 4',
};
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  for (const [k, v] of Object.entries({
    viewBox: '0 0 24 24',
    width: 18,
    height: 18,
    stroke: 'currentColor',
    'stroke-width': 1.8,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    fill: ['play', 'pause'].includes(name) ? 'currentColor' : 'none',
    'aria-hidden': true,
  }))
    svg.setAttribute(k, v);
  svg.dataset.name = name;
  path.setAttribute('d', icons[name]);
  svg.append(path);
  return svg;
}
document.querySelectorAll('[data-icon]').forEach((i) => i.replaceWith(icon(i.dataset.icon)));
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const view = $('view'),
  ctx = view.getContext('2d', { alpha: false });
const strip = $('strip'),
  thumb = strip.getContext('2d');
const progress = document.querySelector('#result progress');
const hasVideo = typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';
const buttons = (id) => Array.from($(id).querySelectorAll('button'));
for (const item of $('rate').options) {
  item.value = item.textContent;
  item.textContent += ' fps';
}
let src,
  masks = [],
  selected = -1,
  style = defaultMaskStyle,
  history = [],
  future = [],
  drag;
let time = 0,
  from = 0,
  to = 0,
  playing = false,
  raf,
  format = 'gif',
  toastTimer;
let live = null,
  busy = false,
  job = null,
  outputURL,
  thumbnails = [],
  serial = 0;
const pct = (v) => 100 * v + '%';
const clock = (s) =>
  Math.floor(Math.round(s * 10) / 600) +
  ':' +
  ((Math.round(s * 10) % 600) / 10).toFixed(1).padStart(4, '0');
function toast(msg) {
  clearTimeout(toastTimer);
  $('toast').textContent = msg;
  $('toast').hidden = false;
  toastTimer = setTimeout(() => ($('toast').hidden = true), 5500);
}
function activeMasks(at) {
  return masks.map((mask) =>
    mask.follow && live?.feed ? followCover(mask, view.width, view.height) : posed(mask, at),
  );
}
function render() {
  if (src.scene) src.scene(ctx, time);
  else if (src.el) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, view.width, view.height);
    ctx.drawImage(src.el, 0, 0, view.width, view.height);
  }
  if (!comparing || !src.demo) cover(ctx, activeMasks(time));
  outline();
}
function outline() {
  if (live?.feed) positionFollowers();
  reviewFocus();
  const m = posed(masks[selected], time),
    s = $('selection');
  s.hidden = !m || playing || streamLocked() || comparing;
  s.classList.toggle('locked', !!m?.locked);
  if (m && !$('coords').hidden) syncNumbers(m);
  if (m)
    Object.assign(s.style, { left: pct(m.x), top: pct(m.y), width: pct(m.w), height: pct(m.h) });
}
function updateClock() {
  updateKeys();
  $('now').textContent = clock(time);
  $('end').textContent = clock(src.duration);
  $('duration').textContent = (to - from).toFixed(1) + ' s';
  $('scrub').value = time;
  $('needle').style.left = pct(time / src.duration);
  $('left').style.left = $('range').style.left = pct(from / src.duration);
  $('range').style.width = pct((to - from) / src.duration);
  $('right').style.left = pct(to / src.duration);
  $('resetTrim').title = 'Reset trim (' + clock(from) + ' – ' + clock(to) + ')';
}
function filmstrip() {
  if (!src.duration || !strip.clientWidth) return;
  const total = strip.clientWidth < 540 ? 6 : 12,
    w = strip.width / total,
    h = strip.height,
    ratio = Math.min(w / view.width, h / view.height);
  thumb.fillStyle = '#2a2737';
  thumb.fillRect(0, 0, strip.width, h);
  for (let i = 0; i < total; i++) {
    thumb.save();
    thumb.translate(i * w, 0);
    const tw = view.width * ratio,
      th = view.height * ratio;
    const slot = (i * 12) / total;
    let tile = thumbnails[slot];
    if (!tile && src.scene) {
      tile = thumbnails[slot] = canvas(224, 126);
      src.scene(tile.getContext('2d'), (i / total) * src.duration);
    }
    const box = canvas(Math.round(tw * 2), Math.round(th * 2)),
      c = box.getContext('2d');
    if (tile || src.el) {
      c.drawImage(tile || src.el, 0, 0, box.width, box.height);
      cover(c, activeMasks(tile ? (slot / 12) * src.duration : (src.video?.currentTime ?? time)));
      const cellWidth = strip.clientWidth / total;
      const targetHeight = Math.min(h, (h * cellWidth * view.height) / (47 * view.width));
      const targetWidth = Math.min(w, (w * 47 * view.width) / (cellWidth * view.height));
      thumb.drawImage(
        box,
        (w - targetWidth) / 2,
        (h - targetHeight) / 2,
        targetWidth,
        targetHeight,
      );
    }
    thumb.fillStyle = '#ffffff45';
    thumb.fillRect(w - 1, 0, 1, h);
    thumb.restore();
  }
  thumb.fillStyle = 'rgba(20,20,28,.72)';
  thumb.fillRect(0, 0, (strip.width * from) / src.duration, h);
  thumb.fillRect((strip.width * to) / src.duration, 0, strip.width, h);
}
function pause() {
  playing = false;
  cancelAnimationFrame(raf);
  src?.video?.pause();
  $('play').replaceChildren(icon('play'));
  $('play').ariaLabel = 'Play';
  outline();
}
function seek(t) {
  time = clamp(t, from, to);
  if (src.video) src.video.currentTime = time;
  else render();
  updateClock();
}
function play() {
  if (playing) {
    pause();
    return;
  }
  if (!src.duration || busy || drag) return;
  if (time >= to - 0.015) seek(from);
  playing = true;
  outline();
  $('play').replaceChildren(icon('pause'));
  $('play').ariaLabel = 'Pause';
  const speed = +$('speed').value;
  if (src.video) src.video.playbackRate = speed;
  const begin = performance.now() - (time * 1000) / speed;
  if (src.video)
    src.video.play().catch(() => {
      pause();
      toast('Playback interrupted. Try again.');
    });
  function tick() {
    if (!playing) return;
    time = Math.min(
      to,
      src.video ? src.video.currentTime : ((performance.now() - begin) * speed) / 1e3,
    );
    if (time >= to - 0.001 || src.video?.ended) {
      pause();
      seek(to);
      return;
    }
    render();
    updateClock();
    raf = requestAnimationFrame(tick);
  }
  raf = requestAnimationFrame(tick);
}
$('play').onclick = play;
$('back').onclick = () => {
  pause();
  seek(from);
};
$('next').onclick = () => {
  pause();
  seek(to);
};
$('scrub').oninput = (e) => {
  pause();
  seek(+e.target.value);
};
function trim(side, n) {
  pause();
  const gap = Math.min(src.duration, 0.1);
  if (side === 'left') from = clamp(n, 0, to - gap);
  else to = clamp(n, from + gap, src.duration);
  clearVideoReport();
  syncScanPlan();
  seek(side === 'left' ? from : to);
  filmstrip();
}
for (const id of ['left', 'right']) {
  const handle = $(id);
  handle.onpointerdown = (e) => {
    handle.setPointerCapture(e.pointerId);
  };
  handle.onpointermove = (e) => {
    if (!handle.hasPointerCapture(e.pointerId)) return;
    const r = $('timeline').getBoundingClientRect();
    trim(id, ((e.clientX - r.left) / r.width) * src.duration);
  };
  handle.onkeydown = (e) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    trim(id, (id === 'left' ? from : to) + (e.key === 'ArrowLeft' ? -0.1 : 0.1));
  };
}
$('resetTrim').onclick = () => {
  if (from !== 0 || to !== src.duration) clearVideoReport();
  from = 0;
  to = src.duration;
  syncScanPlan();
  updateClock();
  filmstrip();
};
function snapshot() {
  return { masks: structuredClone(masks), selected, style };
}
function remember(before = snapshot()) {
  resetReview();
  stopComparing();
  history.push(before);
  if (history.length > 80) history.shift();
  future = [];
  syncHistory();
}
function syncHistory() {
  $('undo').disabled = !history.length || streamLocked();
  $('redo').disabled = !future.length || streamLocked();
}
function restore(stack, other) {
  if (!stack.length || drag || streamLocked()) return;
  resetReview();
  other.push(snapshot());
  ({ masks, selected, style } = stack.pop());
  refresh();
}
$('undo').onclick = () => restore(history, future);
$('redo').onclick = () => restore(future, history);
const noKeys = Object.freeze([]);
function updateKeys() {
  const mask = masks[selected];
  $('motion').hidden = !src?.duration || !mask;
  if ($('motion').hidden) {
    $('dots').replaceChildren();
    $('dots')._keys = null;
    return;
  }
  const retrack = !!mask.demoPlate && src.demo === 'car' && from === 0 && to === src.duration;
  $('track').textContent = retrack ? 'Re-track' : 'Track forward';
  $('track').title = retrack
    ? 'Run the tracker on the original sample from the start'
    : 'Follow this mask to the next keyframe or trim end';
  $('track').disabled = !!mask.locked || (!retrack && to - time < 0.04);
  $('freeze').disabled = $('pin').disabled = !!mask.locked;
  const keys = mask.keys || noKeys;
  const ms = milliseconds(time);
  $('dots').classList.toggle('dense', keys.length > 24);
  $('pin').textContent = keys.some((k) => k.ms === ms) ? 'Remove keyframe' : 'Set keyframe';
  $('keyTools').hidden = $('keyHint').hidden = !keys.length;
  $('keyCount').textContent = keys.length + (keys.length === 1 ? ' point' : ' points');
  const inside = (k) => k.ms >= milliseconds(from) && k.ms <= milliseconds(to);
  $('prevKey').disabled = !keys.some((k) => inside(k) && k.ms < ms);
  $('nextKey').disabled = !keys.some((k) => inside(k) && k.ms > ms);
  if ($('dots')._keys !== keys || $('dots')._duration !== src.duration) {
    $('dots')._keys = keys;
    $('dots')._duration = src.duration;
    $('dots').replaceChildren(
      ...keys.map((k) => {
        const dot = document.createElement('i');
        dot.style.left = pct(k.ms / 1000 / src.duration);
        return dot;
      }),
    );
  }
}
function jumpKey(dir) {
  const keys = masks[selected]?.keys || [];
  const target = (dir < 0 ? [...keys].reverse() : keys).find(
    (k) =>
      k.ms >= milliseconds(from) &&
      k.ms <= milliseconds(to) &&
      (k.ms - milliseconds(time)) * dir > 0,
  );
  if (target) {
    pause();
    seek(target.ms / 1000);
  }
}
$('prevKey').onclick = () => jumpKey(-1);
$('nextKey').onclick = () => jumpKey(1);
$('pin').onclick = () => {
  const mask = masks[selected];
  if (!mask || mask.locked || !src.duration || drag || busy) return;
  pause();
  remember();
  masks[selected] = mask.keys?.some((k) => k.ms === milliseconds(time))
    ? dropKey(mask, time)
    : putKey(mask, time);
  refresh();
};
$('freeze').onclick = () => {
  if (!masks[selected]?.keys || masks[selected].locked || drag || busy) return;
  pause();
  remember();
  masks[selected] = fixedAt(masks[selected], time);
  refresh();
};
function pick(i) {
  stopComparing();
  selected = i;
  updateKeys();
  if (masks[i]) style = masks[i].style;
  syncTools();
  if (live?.feed) syncFollow();
  syncBatch();
  syncVideoReview();
  outline();
  [...$('layers').children].forEach((el, j) => el.classList.toggle('sel', i === j));
  buttons('styles').forEach((b) => b.setAttribute('aria-pressed', b.dataset.value === style));
}
function remove(i) {
  if (!masks[i] || masks[i].locked || streamLocked()) return;
  remember();
  masks.splice(i, 1);
  selected = Math.min(i, masks.length - 1);
  refresh();
}
function rename(i) {
  if (masks[i]?.locked || streamLocked()) return;
  const name = prompt('Mask name', masks[i].name)?.trim().slice(0, 40);
  if (name) {
    remember();
    masks[i].name = name;
    refresh();
  }
}
function refresh() {
  syncHistory();
  $('count').textContent = masks.length;
  $('layers').replaceChildren();
  masks.forEach((m, i) => {
    const row = document.createElement('div');
    row.className = 'layer';
    const label = document.createElement('span');
    label.textContent = m.name;
    const tile = document.createElement('i');
    tile.className = 'tile ' + m.style;
    tile.title = m.style;
    if (m.locked) tile.append(icon('lock'));
    const select = document.createElement('button');
    select.className = 'plain';
    select.append(tile, label);
    if (m.follow) {
      const badge = document.createElement('small');
      badge.className = 'followBadge';
      badge.textContent = 'Follow';
      select.append(badge);
    }
    select.onclick = () => {
      pause();
      pick(i);
    };
    select.ondblclick = () => rename(i);
    row.append(select);
    for (const action of ['edit', 'delete']) {
      const b = document.createElement('button');
      b.className = 'plain square';
      b.title = (action === 'edit' ? 'Rename ' : 'Delete ') + m.name;
      b.ariaLabel = b.title;
      b.disabled = !!m.locked;
      b.append(icon(action));
      b.onclick = () => (action === 'edit' ? rename(i) : remove(i));
      row.append(b);
    }
    $('layers').append(row);
  });
  pick(selected);
  render();
  filmstrip();
}
for (const b of buttons('styles'))
  b.onclick = () => {
    if (masks[selected]?.locked || streamLocked()) return;
    const s = b.dataset.value;
    pause();
    if (masks[selected]) {
      remember();
      masks[selected].style = s;
    }
    style = s;
    refresh();
  };
function newMask(box) {
  masks.push({ ...box, style, strength: 48, name: 'Mask ' + ++serial });
  selected = masks.length - 1;
}
$('add').onclick = () => {
  if (streamLocked()) return;
  pause();
  remember();
  newMask({ x: 0.34, y: 0.45, w: 0.32, h: 0.1 });
  refresh();
  view.focus();
  $('layers').scrollTop = $('layers').scrollHeight;
};
function point(e) {
  const r = view.getBoundingClientRect();
  return { x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / r.height) };
}
function hit(p) {
  const m = posed(masks[selected], time),
    r = view.getBoundingClientRect();
  if (m && !m.locked)
    for (const u of [0, 1])
      for (const v of [0, 1]) {
        if (
          Math.abs(p.x - m.x - u * m.w) * r.width < 10 &&
          Math.abs(p.y - m.y - v * m.h) * r.height < 10
        )
          return {
            i: selected,
            anchor: { x: m.x + (1 - u) * m.w, y: m.y + (1 - v) * m.h },
            cursor: u === v ? 'nwse-resize' : 'nesw-resize',
          };
      }
  const i = masks.findLastIndex((mask) => {
    const m = posed(mask, time);
    return p.x >= m.x && p.x <= m.x + m.w && p.y >= m.y && p.y <= m.y + m.h;
  });
  return { i, cursor: i < 0 ? 'crosshair' : masks[i].locked ? 'not-allowed' : 'move' };
}
view.onpointerdown = (e) => {
  if (drag || streamLocked() || e.button !== 0 || busy) return;
  pause();
  stopComparing();
  const p = point(e),
    { i, anchor } = hit(p);
  if (masks[i]?.locked) {
    pick(i);
    toast('Unlock this mask to edit it.');
    return;
  }
  view.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, p, i, anchor, before: snapshot() };
  pick(i);
};
view.onpointermove = (e) => {
  if (streamLocked()) return;
  const p = point(e);
  if (!drag) {
    view.style.cursor = hit(p).cursor;
    return;
  }
  if (e.pointerId !== drag.id) return;
  const { i, anchor, before } = drag;
  if (i < 0 || anchor) {
    const box = rect(anchor || drag.p, p);
    if (box.w < 0.004 || box.h < 0.004) return;
    if (selected < 0) newMask(box);
    else masks[selected] = reposition(masks[selected], box, time);
  } else
    masks[i] = reposition(
      before.masks[i],
      move(posed(before.masks[i], time), p.x - drag.p.x, p.y - drag.p.y),
      time,
    );
  drag.changed = true;
  render();
};
view.onlostpointercapture = () => {
  if (!drag) return;
  if (drag.changed) remember(drag.before);
  drag = null;
  refresh();
};
view.onpointercancel = () => {
  if (drag) {
    ({ masks, selected, style } = drag.before);
    drag = null;
    refresh();
  }
};
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]') || busy || streamLocked() || drag) return;
  if (e.key === 'Escape') document.body.classList.remove('wide');
  if (e.target.matches('input,select')) return;
  if ((e.key === ',' || e.key === '.') && src.duration && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    stepFrame(e.key === ',' ? -1 : 1);
    return;
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd' && masks[selected] && !e.shiftKey) {
    e.preventDefault();
    $('duplicate').click();
    return;
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    $(e.shiftKey ? 'redo' : 'undo').click();
    return;
  }
  if (e.code === 'Space' && !e.target.matches('button')) {
    e.preventDefault();
    play();
  }
  if (!masks[selected] || masks[selected].locked) return;
  if (e.key === 'Delete' || e.key === 'Backspace') {
    e.preventDefault();
    remove(selected);
  }
  if (e.key.startsWith('Arrow') && !e.target.matches('#left,#right')) {
    e.preventDefault();
    remember();
    pause();
    const m = boundsOf(posed(masks[selected], time));
    const x = (((e.key === 'ArrowRight') - (e.key === 'ArrowLeft')) * 3) / view.width;
    const y = (((e.key === 'ArrowDown') - (e.key === 'ArrowUp')) * 3) / view.height;
    if (e.shiftKey) {
      m.w = clamp(m.w + x, 0.004, 1 - m.x);
      m.h = clamp(m.h + y, 0.004, 1 - m.y);
    }
    masks[selected] = reposition(masks[selected], e.shiftKey ? m : move(m, x, y), time);
    refresh();
  }
});
$('help').onclick = () => {
  pause();
  $('guide').showModal();
};
$('expand').onclick = () => document.body.classList.toggle('wide');
function ready(el, event, run) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => finish(false), 12000);
    const ok = () => finish(true),
      bad = () => finish(false);
    function finish(worked) {
      clearTimeout(timer);
      el.removeEventListener(event, ok);
      el.removeEventListener('error', bad);
      if (worked) resolve();
      else reject(new Error('Cannot decode this clip. Try a seekable WebM or MP4.'));
    }
    el.addEventListener(event, ok);
    el.addEventListener('error', bad);
    try {
      run();
    } catch {
      bad();
    }
  });
}
async function frameAt(v, t) {
  if (!v.seeking && Math.abs(v.currentTime - t) < 0.0001 && v.readyState >= 2) return;
  await ready(v, 'seeked', () => (v.currentTime = t));
}
function player() {
  return Object.assign(document.createElement('video'), {
    muted: true,
    playsInline: true,
    preload: 'auto',
  });
}
async function loadThumbs(source) {
  const v = (source.copy = player());
  try {
    await ready(v, 'loadeddata', () => (v.src = source.url));
    for (let i = 0; i < 12; i++) {
      if (src !== source) return;
      await frameAt(v, (i / 12) * source.duration);
      if (src !== source) return;
      const tile = canvas(...fit(source.w, source.h, 224));
      tile.getContext('2d').drawImage(v, 0, 0, tile.width, tile.height);
      thumbnails[i] = tile;
    }
    filmstrip();
  } catch {
    /* Keep the first-frame strip when a decoder cannot seek in parallel. */
  } finally {
    v.removeAttribute('src');
    v.load();
    source.copy = null;
  }
}
function setSource(next) {
  pause();
  resetZoom();
  strengthStart = null;
  if (src) {
    if (src.video) {
      src.video.onseeked = null;
      src.video.removeAttribute('src');
      src.video.load();
    }
    if (src.copy) {
      src.copy.removeAttribute('src');
      src.copy.load();
    }
    if (src.url) URL.revokeObjectURL(src.url);
  }
  stopComparing();
  $('speed').value = '1';
  $('coords').hidden = true;
  $('adjust').setAttribute('aria-expanded', 'false');
  $('compare').hidden = !next.demo;
  clearTimeout(toastTimer);
  $('toast').hidden = true;
  $('toast').textContent = '';
  clearVideoReport();
  src = next;
  if (!next.batchItem) batch = null;
  thumbnails = [];
  history = [];
  future = [];
  drag = null;
  from = 0;
  to = src.duration;
  time = src.demo === 'terminal' ? 2.1 : 0;
  masks = structuredClone(src.initial || []);
  serial = masks.length;
  selected = masks.length ? 0 : -1;
  style = defaultMaskStyle;
  if (next.batchItem) {
    ({ masks, selected, style, serial, history, future } = batch.items[batch.index]);
  }
  const [w, h] = next.batchItem ? [src.w, src.h] : fit(src.w, src.h, 1920);
  view.width = w;
  view.height = h;
  $('surface').style.width =
    'min(100%, ' + (h / w > 0.65 ? Math.round((70 * w) / h) + 'vh' : '100%') + ')';
  $('name').textContent = src.name;
  $('size').textContent =
    src.w +
    ' × ' +
    src.h +
    (src.excerpt ? '  ·  Redacted text' : src.sealed ? '  ·  Baked-in masks' : '');
  $('demoTag').hidden = $('examples').hidden = !src.demo;
  for (const button of buttons('examples'))
    button.setAttribute('aria-pressed', button.id === src.demo + 'Demo');
  $('scan').hidden = !!src.duration || !!live || !hasOCR;
  $('scan').disabled = false;
  $('videoTools').hidden = !src.duration || !!live || !hasOCR;
  syncScanPlan();
  $('transport').hidden = !src.duration;
  $('scrub').max = src.duration;
  $('ticks').replaceChildren();
  for (let i = 0; i <= 6; i++) {
    const tick = document.createElement('span');
    tick.textContent = Number(((i * src.duration) / 6).toFixed(1)) + 's';
    $('ticks').append(tick);
  }
  if (src.video) {
    src.video.onseeked = () => {
      if (src === next) render();
    };
    loadThumbs(src);
  }
  if (src.duration) updateClock();
  syncLive();
  refresh();
  selectFormat(src.duration ? (src.sealed && hasVideo ? 'webm' : 'gif') : 'png');
}
new ResizeObserver(() => {
  if (src?.duration) filmstrip();
}).observe(strip);
function demo() {
  setSource({
    demo: 'terminal',
    scene: sample,
    initial: sampleMasks,
    name: 'deploy-preview.webm',
    w: 1440,
    h: 810,
    duration: 6,
  });
}
function replaceOK() {
  return (
    !live &&
    !busy &&
    !drag &&
    (src.demo ||
      confirm(
        batch
          ? 'Replace this batch? Unsaved edits to all images will be lost.'
          : 'Replace this clip? Unsaved edits will be lost.',
      ))
  );
}
$('example').onclick = () => {
  if (batch) {
    if (!busy && !drag && confirm('Close this batch? Unsaved edits to all images will be lost.'))
      openCar(false);
    return;
  }
  if (!src.demo) {
    if (replaceOK()) openCar();
  } else $(src.demo + 'Demo').click();
};
$('terminalDemo').onclick = () => {
  if (replaceOK()) demo();
};
$('motionDemo').onclick = () => {
  if (replaceOK())
    setSource({
      demo: 'motion',
      scene: movingSample,
      initial: [badgeMask],
      name: 'moving-badge.webm',
      w: 1440,
      h: 810,
      duration: 5,
    });
};
$('imageDemo').onclick = () => {
  if (replaceOK())
    setSource({
      demo: 'image',
      el: exampleSheet(),
      name: 'support-ticket.png',
      w: 1440,
      h: 810,
      duration: 0,
    });
};
async function ingest(file, sealed = false, softBaked = false) {
  if (!file || (!sealed && !replaceOK())) return;
  pause();
  busy = true;
  const url = URL.createObjectURL(file);
  try {
    if (/^image\/(png|webp|jpeg)$/.test(file.type)) {
      const el = new Image();
      el.src = url;
      await el.decode();
      setSource({
        el,
        url,
        name: file.name || 'screenshot.png',
        w: el.naturalWidth,
        h: el.naturalHeight,
        duration: 0,
      });
    } else {
      const v = player();
      await ready(v, 'loadeddata', () => (v.src = url));
      if (v.duration === Infinity) {
        await ready(v, 'seeked', () => (v.currentTime = 1e9));
        await frameAt(v, 0);
      }
      if (!Number.isFinite(v.duration) || v.duration <= 0 || !v.videoWidth)
        throw new Error('Choose a video with a known duration, or a PNG, JPG or WebP image.');
      setSource({
        video: v,
        el: v,
        url,
        name: file.name || 'recording.webm',
        w: v.videoWidth,
        h: v.videoHeight,
        duration: v.duration,
        sealed,
        softBaked,
      });
      if (sealed) toast('Recording ready. Original masks are baked in. Add more or trim the clip.');
    }
  } catch (e) {
    URL.revokeObjectURL(url);
    toast(e.message);
  } finally {
    busy = false;
  }
}
$('open').onclick = () => {
  if (!busy && !live) {
    pause();
    $('file').click();
  }
};
$('file').onchange = (e) => {
  importSelection(e.target.files);
  e.target.value = '';
};
document.ondragover = (e) => e.preventDefault();
document.ondrop = (e) => {
  e.preventDefault();
  if (!document.querySelector('dialog[open]')) importSelection(e.dataTransfer.files);
};
document.onpaste = (e) => {
  if (!document.querySelector('dialog[open]')) importSelection(e.clipboardData.files);
};

function previewExcerpt() {
  const raw = $('rawText').value;
  const tooLong = raw.length > 3500;
  const clean = tooLong ? { count: 0, text: '' } : cleanExcerpt(raw);
  $('matches').textContent = tooLong ? 'Limit 3,500 characters' : clean.count + ' replaced';
  $('cleanText').textContent = clean.text;
  $('useText').disabled = !clean.text.trim() || tooLong;
}
$('log').onclick = () => {
  if (!replaceOK()) return;
  pause();
  previewExcerpt();
  $('excerpt').showModal();
  $('rawText').focus();
};
$('rawText').oninput = previewExcerpt;
$('excerpt').onclose = () => {
  $('rawText').value = '';
  previewExcerpt();
};
$('cancelText').onclick = () => $('excerpt').close();
$('useText').onclick = () => {
  const text = $('cleanText').textContent;
  const sheet = canvas(1500, 100);
  const pen = sheet.getContext('2d');
  const font = '28px "DejaVu Sans Mono",Consolas,monospace';
  pen.font = font;
  const lines = [];
  for (const line of text.replace(/\t/g, '    ').split('\n')) {
    let part = '';
    for (const ch of line) {
      if (pen.measureText(part + ch).width > 1360) {
        lines.push(part);
        part = '';
      }
      part += ch;
    }
    lines.push(part);
  }
  if (lines.length > 40) {
    $('matches').textContent = 'Shorten to 40 wrapped lines';
    return;
  }
  sheet.height = 118 + lines.length * 43;
  pen.fillStyle = '#191923';
  pen.fillRect(0, 0, sheet.width, sheet.height);
  pen.font = font;
  pen.fillStyle = '#f4f5fa';
  lines.forEach((line, n) => pen.fillText(line, 66, 90 + n * 43));
  $('excerpt').close();
  setSource({
    name: 'excerpt.png',
    el: sheet,
    w: sheet.width,
    h: sheet.height,
    duration: 0,
    excerpt: true,
    sealed: true,
  });
  $('edge').value = '1920';
  selectFormat('png');
};
function syncLive() {
  const active = !!live,
    recording = streamLocked();
  for (const id of ['open', 'log', 'capture', 'example', 'export', 'batchOpen', 'stream'])
    $(id).disabled = active;
  $('live').hidden = !active || !!live?.feed;
  $('start').textContent = recording ? 'Stop recording' : 'Start recording';
  $('discard').hidden = recording;
  $('timer').textContent = 'Live preview';
  $('hint').textContent =
    src.demo === 'scan' && hasOCR
      ? 'Choose Scan video, then click a timestamp to inspect the frame.'
      : src.demo === 'car'
        ? 'Compare the plate with Original or try Re-track.'
        : src.demo === 'motion'
          ? 'Track the badge from the start, then play the clip.'
          : !$('scan').hidden
            ? 'Look for emails, IPv4 addresses and long numbers. Check for missed text.'
            : recording
              ? 'Masks are locked until recording stops.'
              : active
                ? 'Cover private areas before starting. Keep the window layout fixed.'
                : 'Drag on the preview to cover private details.';
  for (const id of ['add', 'styles', 'layers', 'power', 'tools', 'coords', 'solidify'])
    $(id).inert = recording;
  $('add').disabled = recording;
  syncOutput();
  syncTools();
  syncHistory();
  outline();
}
function stopTracks(session) {
  clearTimeout(session.settle);
  session.pending = null;
  endOutput(session);
  session.stream?.getTracks().forEach((t) => {
    t.onended = t.onmute = null;
    t.stop();
  });
  session.reader?.cancel().catch(() => {});
}
async function finishLive(warning = '') {
  if (!live) return;
  const session = live;
  if (drag) view.onpointercancel();
  live = null;
  busy = true;
  stopTracks(session);
  try {
    if (!session.movie || !session.wrote) {
      if (session.raw) {
        if (session.feed) openCar(false);
        else demo();
      }
      if (warning) toast(warning);
      else if (session.feed) toast('Output ended. Stop your broadcast separately in OBS.');
      return;
    }
    const duration = Math.min(60, Math.max(0.1, (performance.now() - session.begin) / 1000));
    const blob = await session.movie.finish(duration);
    demo();
    await ingest(blob, true, session.softBaked);
    if (warning) toast(warning);
  } catch (e) {
    demo();
    toast('Recording failed. ' + e.message);
  } finally {
    session.movie?.close();
    busy = false;
  }
}
async function readScreen(session) {
  try {
    while (live === session) {
      const { done, value: frame } = await session.reader.read();
      if (done || live !== session) {
        frame?.close();
        break;
      }
      try {
        if (!session.raw) {
          // Some browsers deliver a frame before the sharing controls resize
          // the source. Buffer the newest frame until its size has settled.
          // Once visible, never rescale placed covers onto a changed source.
          const w = frame.displayWidth,
            h = frame.displayHeight;
          if (!session.pending || w !== session.pending.w || h !== session.pending.h) {
            clearTimeout(session.settle);
            session.pending = { w, h, el: canvas(...fit(w, h, 1920)) };
            session.settle = setTimeout(() => {
              if (live !== session || !session.pending) return;
              const { w, h, el } = session.pending;
              session.raw = el;
              session.pending = null;
              setSource({ name: 'Screen capture', el, w, h, duration: 0 });
              if (session.feed) initOutput(session);
              busy = false;
            }, 750);
          }
          const pen = session.pending.el;
          pen.getContext('2d').drawImage(frame, 0, 0, pen.width, pen.height);
          continue;
        }
        if (frame.displayWidth !== src.w || frame.displayHeight !== src.h) {
          finishLive(
            'Capture stopped because the frame changed from ' +
              src.w +
              ' × ' +
              src.h +
              ' to ' +
              frame.displayWidth +
              ' × ' +
              frame.displayHeight +
              (session.feed
                ? '. Restart Stream and check your masks.'
                : '. Review the clip before sharing.'),
          );
          return;
        }
        const raw = session.raw;
        raw.getContext('2d').drawImage(frame, 0, 0, raw.width, raw.height);
        if (session.feed) renderOutputSource(session);
        else render();
        if (session.movie) {
          const s = (performance.now() - session.begin) / 1000;
          if (s >= 60) {
            finishLive();
            return;
          }
          if (s - session.last >= 1 / 30 && session.movie.encoder.encodeQueueSize < 5) {
            session.movie.write(view, s);
            session.last = s;
          }
        }
      } finally {
        frame.close();
      }
    }
    if (live === session) finishLive();
  } catch (e) {
    if (live === session) finishLive('Screen stream ended. ' + e.message);
  }
}
$('capture').onclick = () => captureSource(false);
async function captureSource(streaming) {
  if (
    (!streaming && !hasVideo) ||
    !navigator.mediaDevices?.getDisplayMedia ||
    typeof MediaStreamTrackProcessor === 'undefined'
  ) {
    toast(
      'For screen capture, open the file in desktop Chrome or Edge. You can also import a clip.',
    );
    return;
  }
  if (!replaceOK()) return;
  pause();
  busy = true;
  let stream;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: { ideal: 24, max: 30 } },
      audio: false,
      selfBrowserSurface: 'exclude',
      surfaceSwitching: 'exclude',
    });
    const track = stream.getVideoTracks()[0];
    const reader = new MediaStreamTrackProcessor({ track }).readable.getReader();
    const session = (live = { stream, reader, feed: streaming ? newOutput() : null });
    if (streaming)
      track.onmute = () => {
        if (live === session && session.raw) {
          session.feed.interrupted = true;
          session.feed.matches = new WeakMap();
          hideOutput(session.feed);
          toast('Source interrupted. Check the preview before showing the feed again.');
        }
      };
    toast('Preparing screen preview…');
    track.onended = () => {
      if (live === session) finishLive();
    };
    setTimeout(() => {
      if (live === session && !session.raw) {
        stopTracks(session);
        live = null;
        busy = false;
        toast('No stable screen preview. Select a different window.');
      }
    }, 10000);
    readScreen(session);
  } catch (e) {
    stream?.getTracks().forEach((t) => t.stop());
    busy = false;
    toast(
      e.name === 'NotAllowedError'
        ? 'Screen selection cancelled or blocked.'
        : 'Cannot capture here. Try desktop Chrome or Edge.',
    );
  }
}
$('discard').onclick = () => finishLive();
$('start').onclick = () => {
  if (!live || live.feed || drag || busy) return;
  if (live.movie) {
    finishLive();
    return;
  }
  if (
    masks.some(cosmetic) &&
    !confirm(
      'Blur and mosaic can leave details recognizable. They will be fixed in the recording. Start recording with these effects?',
    )
  )
    return;
  if (!masks.length && !confirm('No masks are set. Record the visible window without covers?'))
    return;
  try {
    render();
    live.softBaked = masks.some(cosmetic);
    live.movie = new Movie(view.width, view.height, 30);
    live.begin = performance.now();
    live.last = 0;
    live.movie.write(view, 0);
    live.wrote = true;
    syncLive();
  } catch (e) {
    finishLive('Cannot start recording. ' + e.message);
  }
};
setInterval(() => {
  if (live?.movie) {
    const seconds = (performance.now() - live.begin) / 1000;
    $('timer').textContent = '● ' + clock(seconds) + ' / 1:00';
    if (seconds >= 60) finishLive();
    else if (live.movie.failure) finishLive('Video encoding stopped.');
  }
}, 150);
window.addEventListener('pagehide', () => {
  if (live?.feed) finishLive();
  else if (live) stopTracks(live);
});
function selectFormat(f) {
  format = f;
  buttons('formats').forEach((b) => {
    b.setAttribute('aria-pressed', b.dataset.value === format);
    b.disabled =
      (b.dataset.value !== 'png' && !src.duration) || (b.dataset.value === 'webm' && !hasVideo);
  });
  $('rateBox').hidden = f === 'png';
  $('budgetBox').hidden = f !== 'gif';
  $('exportText').textContent = 'Export ' + (f === 'webm' ? 'WebM' : f.toUpperCase());
  $('export').style.marginTop = f === 'gif' ? '0' : '20px';
  $('outSize').textContent = fit(view.width, view.height, +$('edge').value).join(' × ');
  $('note').textContent =
    f === 'png'
      ? 'Saves the current frame without handles.'
      : 'Review moving details throughout the clip.';
}
buttons('formats').forEach((b) => (b.onclick = () => selectFormat(b.dataset.value)));
$('edge').onchange = () => selectFormat(format);
const breathe = () => new Promise((resolve) => setTimeout(resolve, 0));
async function encode(task, edge, rate, limit) {
  const [w, h] = fit(view.width, view.height, edge);
  const out = canvas(w, h),
    p = out.getContext('2d', { alpha: false, willReadFrequently: format === 'gif' });
  const seconds = to - from;
  const gif = format === 'gif' ? new GifWriter(w, h) : null;
  const movie = format === 'webm' ? new Movie(w, h, rate) : null;
  const frames = format === 'png' ? [{ time: time - from }] : plan(seconds, rate);
  $('status').textContent =
    w +
    ' × ' +
    h +
    (format === 'png' ? '' : '  ·  ' + rate + ' fps') +
    (task.pass > 1 ? '  ·  Fitting under 10 MB' : '');
  try {
    for (const [i, frame] of frames.entries()) {
      if (task.cancelled) throw new Error('Cancelled');
      if (src.video) await frameAt(src.video, from + frame.time);
      if (src.video && (src.video.videoWidth !== src.w || src.video.videoHeight !== src.h))
        throw new Error(
          'Frame dimensions changed. Split the source clip and check mask positions.',
        );
      if (src.scene) src.scene(ctx, from + frame.time);
      else {
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, view.width, view.height);
        ctx.drawImage(src.el, 0, 0, view.width, view.height);
      }
      // First composite, then scale. Re-cover rounded edges at the output size.
      const atFrame = activeMasks(from + frame.time);
      cover(ctx, atFrame);
      p.drawImage(view, 0, 0, w, h);
      coverOpaque(
        p,
        atFrame.filter((m) => !cosmetic(m)),
      );
      if (gif) {
        gif.add(p.getImageData(0, 0, w, h).data, frame.delay);
        if (gif.length + 1 >= limit) return null;
        if (gif.length > 150000000)
          throw new Error('Large GIF. Reduce resolution or trim the clip.');
      } else if (movie) {
        movie.write(out, frame.time);
        if (movie.encoder.encodeQueueSize > 8) await movie.encoder.flush();
      } else
        return await new Promise((resolve, reject) =>
          out.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed.')))),
        );
      progress.value = (i + 1) / frames.length;
      if (i % 3 === 0) await breathe();
    }
    return gif ? gif.finish() : await movie.finish(seconds);
  } finally {
    movie?.close();
  }
}
let clipboardPNG = null;
$('copyImage').onclick = async () => {
  const png = clipboardPNG;
  if (!png) return;
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
    if (png === clipboardPNG) $('status').textContent = 'Edited PNG copied.';
  } catch {
    if (png === clipboardPNG) $('status').textContent = 'Clipboard unavailable. Use Save file.';
  }
};
function clearResult() {
  clipboardPNG = null;
  $('copyImage').hidden = true;
  const media = $('output').querySelector('video');
  if (media) {
    media.pause();
    media.removeAttribute('src');
    media.load();
  }
  $('output').replaceChildren();
  if (outputURL) URL.revokeObjectURL(outputURL);
  outputURL = null;
  $('save').removeAttribute('href');
}
function closeDialog() {
  if (job) {
    job.cancelled = true;
    $('status').textContent = 'Cancelling…';
    return;
  }
  clearResult();
  $('result').close();
}
$('close').onclick = closeDialog;
$('result').oncancel = (e) => {
  e.preventDefault();
  closeDialog();
};
$('export').onclick = async () => {
  if (live || busy || drag) return;
  pause();
  stopComparing();
  const limit = format === 'gif' && $('budget').checked ? 10000000 : Infinity;
  const max = format === 'gif' ? 30 : 120;
  if (format !== 'png' && to - from > max + 0.0001) {
    toast('Trim the clip to ' + max + ' seconds or less using the timeline handles.');
    return;
  }
  const task = (job = { cancelled: false, pass: 0 });
  busy = true;
  $('resultTitle').textContent = 'Rendering ' + (format === 'webm' ? 'WebM' : format.toUpperCase());
  $('close').textContent = 'Cancel';
  $('save').hidden = true;
  $('review').textContent = '';
  clearResult();
  progress.hidden = false;
  progress.value = 0;
  $('result').showModal();
  const sizes = attempts(+$('edge').value, +$('rate').value);
  try {
    for (const [edge, rate] of sizes) {
      task.pass++;
      const blob = await encode(task, edge, rate, limit);
      if (task.cancelled) break;
      if (!blob) continue;
      outputURL = URL.createObjectURL(blob);
      const preview = document.createElement(format === 'webm' ? 'video' : 'img');
      if (format === 'webm') {
        preview.controls = true;
        preview.loop = true;
        preview.muted = true;
      }
      preview.alt = 'Export preview';
      preview.src = outputURL;
      $('output').append(preview);
      if (format === 'png' && navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
        clipboardPNG = blob;
        $('copyImage').hidden = false;
      }
      $('save').href = outputURL;
      $('save').download = 'masktake.' + format;
      $('save').hidden = false;
      $('resultTitle').textContent = 'Review your export';
      $('status').textContent =
        fit(view.width, view.height, edge).join(' × ') +
        '  ·  ' +
        (format === 'png' ? 'PNG  ·  ' : rate + ' fps  ·  ') +
        (blob.size / 1e6).toFixed(3) +
        ' MB' +
        (task.pass > 1 ? '  ·  Resized to fit' : '');
      $('review').textContent =
        'Check the ' +
        (format === 'png' ? 'image' : 'entire clip') +
        ' before sharing. ' +
        (videoReport?.groups.some((group) =>
          group.hits.some((hit) => hitState(hit) === 'uncovered'),
        )
          ? 'Some scan findings are still uncovered. '
          : '') +
        (masks.some(cosmetic) || src.softBaked
          ? 'Blur and mosaic can leave details recognizable. Use opaque masks for sensitive information.'
          : !masks.length && !src.sealed
            ? 'No masks applied.'
            : '');
      break;
    }
    if (!outputURL && !task.cancelled)
      throw new Error('The GIF is still too large. Trim the clip or turn off the size limit.');
  } catch (e) {
    $('resultTitle').textContent = 'Export stopped';
    $('status').textContent = e.message;
  } finally {
    if (src.video) {
      try {
        await frameAt(src.video, time);
      } catch {
        toast('Could not restore playback position.');
      }
    }
    render();
    progress.hidden = true;
    $('close').textContent = 'Back to editor';
    busy = false;
    job = null;
    if (task.cancelled) closeDialog();
  }
};

// assist.js
// Only full release bundles include an OCR model. The small source build runs
// the same tracker and editor without asking the network for missing files.
const hasOCR = !!document.querySelector('#ocrWorker,meta[name="packaged-ocr"]');
let analysis = null;
function abortAnalysis() {
  analysis?.abort();
  $('analysisStatus').textContent = 'Stopping…';
}
$('abortAnalysis').onclick = abortAnalysis;
$('analysis').oncancel = (event) => {
  event.preventDefault();
  abortAnalysis();
};
async function analyze(title, status, action) {
  if (live || drag || busy || document.querySelector('dialog[open]')) return;
  pause();
  busy = true;
  analysis = new AbortController();
  const signal = analysis.signal;
  $('analysisTitle').textContent = title;
  $('analysisStatus').textContent = status;
  $('analysisProgress').removeAttribute('value');
  $('analysis').showModal();
  try {
    await breathe();
    signal.throwIfAborted();
    const report = await action(signal);
    if (!signal.aborted) toast(report);
  } catch (err) {
    toast(signal.aborted ? 'Cancelled. Your masks are unchanged.' : err.message);
  } finally {
    analysis = null;
    busy = false;
    $('analysis').close();
    refresh();
  }
}
function openTextReader(signal) {
  const inline = $('ocrWorker');
  const url = inline
    ? URL.createObjectURL(new Blob([inline.textContent], { type: 'text/javascript' }))
    : 'recognize.js';
  let worker;
  try {
    worker = new Worker(url);
  } catch {
    if (inline) URL.revokeObjectURL(url);
    throw Error('Cannot start local OCR. Draw masks manually.');
  }
  return {
    close() {
      worker.terminate();
      if (inline) URL.revokeObjectURL(url);
    },
    scan(png, width, height) {
      return new Promise((resolve, reject) => {
        let timer;
        function finish(result) {
          clearTimeout(timer);
          signal.removeEventListener('abort', cancel);
          worker.onmessage = worker.onerror = worker.onmessageerror = null;
          if (!result?.boxes)
            reject(Error('Scan unavailable. Draw masks manually or try a smaller image.'));
          else resolve(result);
        }
        const cancel = () => finish(null);
        if (signal.aborted) return cancel();
        signal.addEventListener('abort', cancel, { once: true });
        timer = setTimeout(cancel, 60000);
        worker.onerror = worker.onmessageerror = cancel;
        worker.onmessage = (event) => finish(event.data);
        try {
          worker.postMessage({ png, width, height }, [png]);
        } catch {
          cancel();
        }
      });
    },
  };
}
const scanLabels = { email: 'Email', ip: 'IP address', number: 'Number' };
async function findScreenshotBoxes(image, w, h, existing, signal, videoReader = null) {
  signal.throwIfAborted();
  const maxEdge = videoReader ? 1440 : 2400;
  const scale = Math.min(2, maxEdge / Math.max(w, h));
  const width = Math.max(1, Math.round(w * scale)),
    height = Math.max(1, Math.round(h * scale));
  const sheet = canvas(width, height);
  const pen = sheet.getContext('2d');
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, width, height);
  pen.drawImage(image, 0, 0, width, height);
  const blob = await new Promise((resolve) => sheet.toBlob(resolve, 'image/png'));
  if (!blob) throw Error('Cannot read this image.');
  signal.throwIfAborted();
  const reader = videoReader || openTextReader(signal);
  let boxes, partial;
  try {
    ({ boxes, partial } = await reader.scan(await blob.arrayBuffer(), width, height));
  } finally {
    if (!videoReader) reader.close();
  }
  signal.throwIfAborted();

  const fresh = boxes.filter((box) => needsScanMask(scanMaskState(existing, box), style));
  return { boxes, fresh, partial };
}
$('scan').onclick = () => {
  if (!hasOCR || src.duration) return;
  analyze(
    'Scanning this screenshot',
    'Looking for common patterns on this device. The English OCR model can miss text.',
    async (signal) => {
      const { fresh, partial, boxes } = await findScreenshotBoxes(
        src.el,
        src.w,
        src.h,
        masks,
        signal,
      );
      if (batch) {
        if (partial) resetReview();
        batch.items[batch.index].scan = partial ? 'partial' : 'scanned';
      }
      if (fresh.length) {
        remember();
        const first = masks.length;
        for (const { kind, ...box } of fresh) {
          newMask(box);
          masks[selected].name = scanLabels[kind] + ' · ' + serial;
        }
        selected = first;
      }
      return (
        (partial ? 'Scan limited to 100 matches. ' : '') +
        (fresh.length
          ? fresh.length + ' masks added.'
          : boxes.length
            ? 'Matching areas already have masks.'
            : 'No matches detected.') +
        ' Check for missed text before sharing.'
      );
    },
  );
};

function luminance(ctx) {
  const { width, height } = ctx.canvas;
  const pixels = ctx.getImageData(0, 0, width, height).data;
  const mono = new Uint8Array(width * height);
  for (let i = 0, j = 0; i < mono.length; i++, j += 4)
    mono[i] = (pixels[j] * 77 + pixels[j + 1] * 150 + pixels[j + 2] * 29) >> 8;
  return mono;
}
async function trackMask(signal) {
  const original = masks[selected];
  const retrack = original.demoPlate && src.demo === 'car' && from === 0 && to === src.duration;
  const mask = retrack ? { ...original, ...plateAt(0), keys: [] } : original;
  const begin = retrack ? 0 : milliseconds(time);
  const nextKey = mask.keys?.find((k) => k.ms > begin);
  const end = Math.min(milliseconds(to), nextKey?.ms ?? Infinity, begin + 30000);
  if (end - begin < 40) throw Error('Move earlier in the clip or choose a longer gap.');
  const [width, height] = fit(src.w, src.h, 720);
  const surface = canvas(width, height);
  const pen = surface.getContext('2d', { willReadFrequently: true });
  // Use a separate decoder so cancellation leaves the visible frame intact.
  const copy = src.video ? player() : null;
  async function read(ms) {
    signal.throwIfAborted();
    if (copy) {
      await frameAt(copy, ms / 1000);
      if (copy.videoWidth !== src.w || copy.videoHeight !== src.h)
        throw Error('Frame size changed. Use manual keyframes.');
      pen.drawImage(copy, 0, 0, width, height);
    } else src.scene(pen, ms / 1000);
    return luminance(pen);
  }
  try {
    if (copy) await ready(copy, 'loadeddata', () => (copy.src = src.url));
    const initial = boundsOf(posed(mask, begin / 1000));
    const seed = seedTracker(await read(begin), width, height, initial);
    if (!seed) throw Error('Select a larger area with distinct edges or use manual keyframes.');
    const points = [{ ms: begin, ...initial }];
    const steps = Math.ceil(((end - begin) * 12) / 1000);
    let lost = false;
    for (let i = 1; i <= steps; i++) {
      const ms = Math.round(begin + ((end - begin) * i) / steps);
      if (ms === nextKey?.ms) break;
      const box = followPatch(seed, await read(ms));
      if (!box) {
        lost = true;
        break;
      }
      points.push({ ms, ...box });
      $('analysisProgress').value = i / steps;
      if (i % 3 === 0) await breathe();
    }
    signal.throwIfAborted();
    if (points.length < 2)
      throw Error('No reliable match. Try a distinct object with some padding.');
    if (retrack && lost) throw Error('Lost the plate. Kept the previous path.');
    const rest = (mask.keys || []).filter((k) => k.ms !== begin);
    remember();
    masks[selected] = { ...mask, keys: [...rest, ...points].sort((a, b) => a.ms - b.ms) };
    const last = points.at(-1).ms / 1000;
    if (lost || (end < milliseconds(to) && end !== nextKey?.ms)) {
      seek(last);
      return (
        (lost ? 'Lost the target' : 'Reached the 30-second limit') +
        ' at ' +
        clock(last) +
        '. Correct the path here and check the remaining clip.'
      );
    }
    if (retrack) seek(0);
    return 'Added ' + points.length + ' points. Play the clip and correct any missed frames.';
  } finally {
    if (copy) {
      copy.removeAttribute('src');
      copy.load();
    }
  }
}
$('track').onclick = () => {
  stopComparing();
  if (masks[selected] && !masks[selected].locked && src.duration)
    analyze(
      'Tracking forward',
      'Following the selected area up to the next keyframe, trim end or 30 seconds.',
      trackMask,
    );
};

// batch.js
// Each entry owns an immutable source canvas and an independent edit history.
// The queue never stores filenames or serialized source data.
let batch = null;
const itemFor = (el) => ({
  el,
  masks: [],
  selected: -1,
  style: defaultMaskStyle,
  serial: 0,
  history: [],
  future: [],
  reviewed: null,
  scan: '',
});
function stashBatch() {
  if (!batch || !src?.batchItem) return;
  Object.assign(batch.items[batch.index], { masks, selected, style, serial, history, future });
}
function resetReview() {
  if (batch) batch.items[batch.index].reviewed = null;
}
function reviewed(item) {
  return item.reviewed !== null && item.reviewed === JSON.stringify(item.masks);
}
function openItem(index) {
  batch.index = index;
  const el = batch.items[index].el;
  setSource({
    batchItem: true,
    el,
    w: el.width,
    h: el.height,
    duration: 0,
    name: 'Image ' + (index + 1) + ' of ' + batch.items.length,
  });
  const current = $('batchTabs').children[index];
  const list = $('batchTabs');
  list.scrollLeft = current.offsetLeft - (list.clientWidth - current.offsetWidth) / 2;
}
function beginBatch(items, sample = false) {
  batch = { index: 0, items, sample };
  document.body.classList.remove('wide');
  openItem(0);
}
function startBatchDemo() {
  const samples = [
    {
      title: 'Support ticket',
      color: '#35345e',
      fields: ['nina@example.test', '192.0.2.44', '1234567890123'],
    },
    {
      title: 'Shipping update',
      color: '#134745',
      fields: ['maya@example.test', '192.0.2.88', '5486231970261'],
    },
    {
      title: 'Order enquiry',
      color: '#58304d',
      fields: ['omar@example.test', '192.0.2.62', '8163205179264'],
    },
  ];
  beginBatch(
    samples.map((ticket) => itemFor(exampleSheet(ticket))),
    true,
  );
}
function syncBatch() {
  const active = !!batch;
  $('queue').hidden = $('batchPanel').hidden = !active;
  document.querySelector('.panel.export').hidden = active || !!live?.feed;
  $('repeatMask').hidden = !active || !masks[selected] || batch.items.length < 2;
  $('exampleText').textContent = active ? 'Close batch' : 'Reload demo';
  if (!active) {
    $('batchTabs').replaceChildren();
    return;
  }
  stashBatch();
  const { index, items, sample } = batch;
  $('batchLabel').textContent = sample ? 'Sample batch' : 'Screenshot batch';
  $('batchScan').hidden = !hasOCR;
  $('batchRemove').disabled = items.length === 1;
  const tabs = $('batchTabs');
  if (tabs.children.length !== items.length) {
    tabs.replaceChildren();
    items.forEach((_, n) => {
      const b = document.createElement('button');
      b.className = 'mini';
      b.onclick = () => {
        if (busy || drag || n === batch.index) return;
        stashBatch();
        openItem(n);
      };
      tabs.append(b);
    });
  }
  let count = 0;
  items.forEach((item, n) => {
    const b = tabs.children[n],
      done = reviewed(item);
    if (done) count++;
    b.setAttribute('aria-pressed', n === index);
    b.classList.toggle('done', done);
    b.setAttribute('aria-label', 'Image ' + (n + 1) + (done ? ', reviewed' : ', needs review'));
    const number = String(n + 1).padStart(2, '0');
    const tag = document.createElement('span');
    tag.textContent = done
      ? 'Reviewed'
      : item.masks.length
        ? item.masks.length + (item.masks.length === 1 ? ' mask' : ' masks')
        : item.scan
          ? 'Check'
          : 'Pending';
    b.replaceChildren(icon(done ? 'check' : 'batch'), number, tag);
  });
  const current = items[index],
    done = reviewed(current),
    ready = count === items.length;
  $('batchMeter').max = items.length;
  $('batchMeter').value = count;
  $('batchCount').textContent = count + ' of ' + items.length + ' reviewed';
  $('approve').disabled = ready;
  $('approve').querySelector('span').textContent = ready
    ? 'All reviewed'
    : done
      ? 'Next unreviewed'
      : count === items.length - 1
        ? 'Approve image'
        : 'Approve and next';
  $('zipBatch').disabled = !ready;
  $('zipBatch').className = ready ? 'primary' : 'dark';
  $('batchHint').textContent = ready
    ? 'Your images are ready. The ZIP excludes original files and names.'
    : done
      ? 'Reviewed. Editing this image resets its approval.'
      : current.scan === 'partial'
        ? 'Scan limited to 100 matches. Check the whole image manually.'
        : !masks.length
          ? current.scan
            ? 'No masks. Check for missed details or draw a cover.'
            : hasOCR
              ? 'Scan all or draw masks, then review each image.'
              : 'Draw masks and review each image.'
          : masks.some(cosmetic)
            ? 'Blur and mosaic can reveal details. Choose Ink for sensitive areas.'
            : 'Check the whole image for missed details before approving.';
}
function importSelection(files) {
  if (files.length > 1) return importBatch([...files]);
  return ingest(files[0]);
}
async function importBatch(files) {
  if (!files.length) return;
  if (files.length > 20 || files.some((f) => !/^image\/(jpeg|webp|png)$/.test(f.type)))
    return toast('Select up to 20 PNG, JPEG or WebP images. Import video separately.');
  if (files.reduce((n, f) => n + f.size, 0) > 64000000)
    return toast('Choose a set of images under 64 MB.');
  if (!replaceOK()) return;
  await analyze('Preparing screenshots', 'Opening images on this device.', async (signal) => {
    const items = [];
    let pixelsUsed = 0;
    for (const [i, file] of files.entries()) {
      signal.throwIfAborted();
      $('analysisStatus').textContent = 'Opening image ' + (i + 1) + ' of ' + files.length;
      const bitmap = await createImageBitmap(file).catch(() => {
        throw Error('Cannot open image ' + (i + 1) + '. Check the file and retry.');
      });
      try {
        const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
        const w = Math.max(1, Math.round(bitmap.width * scale)),
          h = Math.max(1, Math.round(bitmap.height * scale));
        pixelsUsed += w * h;
        if (pixelsUsed > 32000000)
          throw Error('This batch exceeds 32 megapixels after resizing. Choose fewer files.');
        const el = canvas(w, h),
          pen = el.getContext('2d', { alpha: false });
        pen.fillStyle = '#fff';
        pen.fillRect(0, 0, w, h);
        pen.drawImage(bitmap, 0, 0, w, h);
        items.push(itemFor(el));
      } finally {
        bitmap.close();
      }
      $('analysisProgress').value = (i + 1) / files.length;
    }
    signal.throwIfAborted();
    beginBatch(items);
    return items.length + ' images ready. Inspect every image before sharing.';
  });
}
$('batchDemo').onclick = () => {
  if (replaceOK()) startBatchDemo();
};
$('batchOpen').onclick = () => {
  if (busy || live || drag) return;
  pause();
  $('batchDialog').showModal();
};
$('batchCancel').onclick = () => $('batchDialog').close();
$('chooseBatch').onclick = () => {
  $('batchDialog').close();
  $('batchFiles').click();
};
$('batchFiles').onchange = (e) => {
  importBatch([...e.target.files]);
  e.target.value = '';
};
$('tryBatch').onclick = () => {
  $('batchDialog').close();
  if (replaceOK()) startBatchDemo();
};
$('batchRemove').onclick = () => {
  if (
    !batch ||
    busy ||
    drag ||
    batch.items.length === 1 ||
    !confirm('Remove this image and its edits from the batch? The original file stays unchanged.')
  )
    return;
  batch.items.splice(batch.index, 1);
  openItem(Math.min(batch.index, batch.items.length - 1));
};
function appendToItem(item, additions) {
  if (!additions.length) return;
  item.history.push({
    masks: structuredClone(item.masks),
    selected: item.selected,
    style: item.style,
  });
  if (item.history.length > 80) item.history.shift();
  item.future = [];
  item.reviewed = null;
  item.selected = item.masks.length;
  for (const { label, ...fields } of additions) {
    item.masks.push({ ...fields, name: label + ' · ' + ++item.serial });
  }
}
$('repeatMask').onclick = () => {
  if (!batch || busy || drag || !masks[selected]) return;
  const chosen = masks[selected];
  if (
    !confirm(
      'Add this mask at the same relative position on every other image? Existing masks stay. Check the placement on each image, especially when layouts differ.',
    )
  )
    return;
  stashBatch();
  let changed = 0;
  for (const [i, item] of batch.items.entries()) {
    if (
      i === batch.index ||
      item.masks.some((m) =>
        ['x', 'y', 'w', 'h', 'style', 'strength'].every((k) => m[k] === chosen[k]),
      )
    )
      continue;
    appendToItem(item, [
      { ...boundsOf(chosen), style: chosen.style, strength: chosen.strength, label: 'Shared mask' },
    ]);
    changed++;
  }
  syncBatch();
  toast(
    changed
      ? 'Copied to ' +
          changed +
          ' other image' +
          (changed === 1 ? '' : 's') +
          '. Check each placement.'
      : 'This mask is already on every image.',
  );
};
$('batchScan').onclick = () => {
  if (!batch || !hasOCR || drag || busy) return;
  stashBatch();
  analyze('Scanning screenshots', 'Reading images on this device.', async (signal) => {
    const pending = [];
    for (const [n, item] of batch.items.entries()) {
      $('analysisStatus').textContent =
        'Image ' + (n + 1) + ' of ' + batch.items.length + ' · Offline English OCR';
      const result = await findScreenshotBoxes(
        item.el,
        item.el.width,
        item.el.height,
        item.masks,
        signal,
      );
      pending.push(result);
      $('analysisProgress').value = pending.length / batch.items.length;
      await breathe();
      signal.throwIfAborted();
    }
    // No edits until every scan finishes. A cancelled or failed scan leaves the queue intact.
    let count = 0;
    for (const [n, { fresh, partial }] of pending.entries()) {
      const item = batch.items[n];
      if (partial) item.reviewed = null;
      item.scan = partial ? 'partial' : 'scanned';
      count += fresh.length;
      appendToItem(
        item,
        fresh.map(({ kind, ...box }) => ({
          ...box,
          label: scanLabels[kind],
          style,
          strength: 48,
        })),
      );
    }
    openItem(batch.index);
    return count + ' new masks across ' + pending.length + ' images. Review each image.';
  });
};
$('approve').onclick = () => {
  if (!batch || busy || drag) return;
  stashBatch();
  const item = batch.items[batch.index];
  if (!reviewed(item)) {
    if (
      !masks.length &&
      !confirm('This image has no masks. Include its entire visible content in the ZIP?')
    )
      return;
    if (
      masks.some(cosmetic) &&
      !confirm(
        'Blur and mosaic can leave details recognizable. Approve this image with these effects?',
      )
    )
      return;
    item.reviewed = JSON.stringify(masks);
  }
  const next = batch.items.findIndex((x, i) => i > batch.index && !reviewed(x));
  const target = next === -1 ? batch.items.findIndex((x) => !reviewed(x)) : next;
  if (target !== -1) {
    openItem(target);
    $('queue').scrollIntoView({ block: 'nearest' });
  } else {
    syncBatch();
    $('zipBatch').focus();
  }
};
$('zipBatch').onclick = () => {
  if (!batch || drag || busy) return;
  stashBatch();
  if (!batch.items.every(reviewed)) return;
  analyze('Building ZIP', 'Painting each reviewed image.', async (signal) => {
    const pngs = [];
    for (const item of batch.items) {
      signal.throwIfAborted();
      if (!reviewed(item)) throw Error('An image changed. Review it again.');
      const out = canvas(item.el.width, item.el.height);
      const pen = out.getContext('2d', { alpha: false });
      pen.drawImage(item.el, 0, 0);
      cover(pen, item.masks);
      const blob = await new Promise((resolve) => out.toBlob(resolve, 'image/png'));
      out.width = out.height = 1;
      if (!blob) throw Error('PNG export failed. Try a smaller batch.');
      pngs.push(new Uint8Array(await blob.arrayBuffer()));
      $('analysisProgress').value = pngs.length / batch.items.length;
      await breathe();
    }
    signal.throwIfAborted();
    const link = document.createElement('a');
    link.download = 'masktake-images.zip';
    const url = (link.href = URL.createObjectURL(pngArchive(pngs)));
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    return 'ZIP prepared with ' + pngs.length + ' PNG files.';
  });
};

// review.js
let videoReport = null,
  focusedHit = null;

function reviewFocus() {
  const ring = $('scanFocus');
  ring.hidden =
    !focusedHit || playing || comparing || !!drag || Math.abs(time - focusedHit.time) > 0.0001;
  if (!ring.hidden) {
    const { x, y, w, h } = focusedHit;
    Object.assign(ring.style, { left: pct(x), top: pct(y), width: pct(w), height: pct(h) });
  }
}
function jumpToHit(hit) {
  pause();
  stopComparing();
  if (+$('zoom').value > 1) resetZoom();
  focusedHit = hit;
  seek(hit.time);
  reviewFocus();
}
function hitState(hit) {
  return scanMaskState(activeMasks(hit.time), hit);
}
function applyLocations(groups) {
  if (!videoReport || busy || live || drag) return;
  const open = groups.filter((g) => g.hits.some((hit) => needsScanMask(hitState(hit), style)));
  if (!open.length) return;
  pause();
  stopComparing();
  remember();
  focusedHit = null;
  for (const { kind, box } of open) {
    newMask(box);
    masks[selected].name = scanLabels[kind] + ' · ' + serial;
  }
  refresh();
}
function clearVideoReport() {
  videoReport = null;
  focusedHit = null;
  $('scanFocus').hidden = true;
  $('videoReview').hidden = true;
  $('locations').replaceChildren();
  $('scanMarks').replaceChildren();
  $('scanSummary').textContent = '';
}
function scanPlan() {
  return scanTimes(from, to, +$('scanDensity').value);
}
function syncScanPlan() {
  if ($('videoTools').hidden) return;
  const n = scanPlan().length;
  $('videoScan').title =
    'Sample ' +
    n +
    ' frame' +
    (n === 1 ? '' : 's') +
    ' evenly across the trim (24 maximum). Brief text can be missed.';
}
function syncVideoReview() {
  if (!videoReport) return;
  const { groups, partial, count } = videoReport;
  const rail = $('locations');
  const scroll = rail.scrollLeft;
  rail.replaceChildren();
  $('scanMarks').replaceChildren();
  $('videoReview').hidden = false;
  const markers = new Map();
  let covered = 0,
    softened = 0,
    remaining = 0;
  const action = style === 'blur' ? 'Blur' : style === 'mosaic' ? 'Pixelate' : 'Cover';
  const descriptions = {
    covered: 'Covered',
    blur: 'Blurred',
    mosaic: 'Pixelated',
    uncovered: 'Check this frame',
  };
  const frames = new Map();
  let hasMosaic = false;

  for (const group of groups) {
    const label = scanLabels[group.kind];
    const item = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = label;
    item.append(title);
    let pending = false,
      allSolid = true,
      allMasked = true;
    for (const hit of group.hits) {
      if (!frames.has(hit.time)) frames.set(hit.time, activeMasks(hit.time));
      const state = scanMaskState(frames.get(hit.time), hit);
      hasMosaic ||= state === 'mosaic';
      pending ||= needsScanMask(state, style);
      allSolid &&= state === 'covered';
      allMasked &&= state !== 'uncovered';
      // If several findings share a frame, flag any missing mask first.
      const prior = markers.get(hit.time) ?? 'covered';
      if (prior === 'covered' || state === 'uncovered') markers.set(hit.time, state);
      const stamp = document.createElement('button');
      stamp.textContent = clock(hit.time);
      stamp.title = label + ' at ' + clock(hit.time) + ' · ' + descriptions[state];
      stamp.ariaLabel = stamp.title;
      stamp.className = state === 'blur' || state === 'mosaic' ? 'soft' : state;
      if (state === 'covered') stamp.prepend(icon('check'));
      stamp.onclick = () => jumpToHit(hit);
      item.append(stamp);
    }
    if (allSolid) covered++;
    else if (allMasked) softened++;
    if (pending) {
      remaining++;
      const add = document.createElement('button');
      add.title = add.ariaLabel = action + ' ' + label + ' across the whole clip';
      add.append(icon('plus'));
      add.onclick = () => applyLocations([group]);
      item.append(add);
    }
    rail.append(item);
  }
  rail.scrollLeft = scroll;
  for (const [t, state] of markers) {
    const mark = document.createElement('i');
    mark.style.left = pct(t / src.duration);
    mark.className = state === 'blur' || state === 'mosaic' ? 'soft' : state;
    $('scanMarks').append(mark);
  }
  const tally = groups.length
    ? covered +
      ' of ' +
      groups.length +
      (groups.length === 1 ? ' location covered' : ' locations covered')
    : 'No matches found';
  $('scanSummary').textContent =
    (softened
      ? covered +
        ' solid · ' +
        softened +
        (hasMosaic ? ' with effects · ' : ' blurred · ') +
        (groups.length - covered - softened) +
        ' unmasked'
      : tally) +
    ' · ' +
    count +
    ' frame' +
    (count === 1 ? '' : 's') +
    ' sampled';
  $('scanNotice').textContent =
    (partial ? 'Partial results. Narrow the trim and rescan. ' : '') +
    'Sampling can miss text. Check the full clip.' +
    (groups.length ? ' Covers stay in place throughout.' : '');
  $('coverAll').hidden = !groups.length;
  $('coverAll').disabled = !remaining;
  $('coverAll').textContent = action + ' all';
  $('coverAll').title = action + ' detected areas throughout the clip';
}
$('coverAll').onclick = () => applyLocations(videoReport.groups);
$('clearScan').onclick = clearVideoReport;
$('scanDensity').onchange = syncScanPlan;

async function scanClip(signal) {
  const times = scanPlan(),
    frames = [];
  // Decode separately to keep playback, the user's edits and earlier findings
  // intact even if decoding fails or the user cancels halfway through.
  const copy = src.video ? player() : null;
  const scene = copy ? null : canvas(src.w, src.h);
  const reader = openTextReader(signal);
  try {
    if (copy) await ready(copy, 'loadeddata', () => (copy.src = src.url));
    for (const at of times) {
      signal.throwIfAborted();
      $('analysisStatus').textContent =
        'Frame ' +
        (frames.length + 1) +
        ' of ' +
        times.length +
        ' · ' +
        clock(at) +
        ' · Local English OCR. Short appearances may be missed.';
      if (copy) {
        await frameAt(copy, at);
        if (copy.videoWidth !== src.w || copy.videoHeight !== src.h)
          throw Error('Video dimensions changed. Check this clip manually.');
      } else src.scene(scene.getContext('2d'), at);
      const { boxes, partial } = await findScreenshotBoxes(
        copy || scene,
        src.w,
        src.h,
        [],
        signal,
        reader,
      );
      frames.push({ time: at, boxes, partial });
      $('analysisProgress').value = frames.length / times.length;
    }
    signal.throwIfAborted();
    videoReport = scanLocations(frames);
    focusedHit = null;
    $('locations').scrollLeft = 0;
    const first = videoReport.groups[0]?.hits[0];
    if (first) jumpToHit(first);
    return first
      ? 'Choose a timestamp to review it. + applies the current style.'
      : 'No matches in sampled frames. Check the whole clip.';
  } finally {
    reader.close();
    if (copy) {
      copy.removeAttribute('src');
      copy.load();
    }
  }
}
$('videoScan').onclick = () => {
  if (src.duration && hasOCR)
    analyze('Scanning video on this device', 'Preparing frames…', scanClip);
};
$('scanDemo').onclick = () => {
  if (!replaceOK()) return;
  setSource({
    demo: 'scan',
    scene: dispatchScene,
    name: 'dispatch.webm',
    w: 1440,
    h: 810,
    duration: 6,
  });
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) play();
};

// follow.js
// Only the Follow intent is part of undo history. Pixel samples belong to
// the current session. Restoring or repositioning a mask invalidates its
// reference, so stale positions must be checked before showing the feed.
const maxFollowers = 3;
function lostFollower(feed) {
  return masks.find((m) => m.follow && !feed.matches.has(m));
}
function sampleSource(session) {
  const { feed, raw } = session;
  const pen = (feed.sample ??= canvas(...fit(raw.width, raw.height, 480)).getContext('2d', {
    alpha: false,
    willReadFrequently: true,
  }));
  if (pen.isContextLost()) throw Error('Tracking preview unavailable.');
  pen.drawImage(raw, 0, 0, pen.canvas.width, pen.canvas.height);
  const data = luminance(pen);
  pen.clearRect(0, 0, pen.canvas.width, pen.canvas.height);
  return data;
}
function startFollowing(mask) {
  const feed = live.feed;
  if (feed.interrupted || mask.locked || feed.showing) return;
  if (!mask.follow && masks.filter((m) => m.follow).length >= maxFollowers) return;
  let seed;
  try {
    const data = sampleSource(live);
    const { width, height } = feed.sample.canvas;
    seed = liveReference(data, width, height, boundsOf(mask));
  } catch {
    return finishLive('Tracking unavailable. Check your source and reopen Stream.');
  }
  if (!mask.follow) {
    remember();
    mask.follow = true;
  }
  if (seed) feed.matches.set(mask, seed);
  else {
    feed.matches.delete(mask);
    toast('No unique match. Include more distinct edges or choose Make fixed.');
  }
  refresh();
}
function renderOutputSource(session) {
  const { feed } = session;
  if (feed.interrupted && !session.stream.getVideoTracks()[0].muted) {
    feed.interrupted = false;
    syncOutput();
  }
  let data, lost;
  for (const mask of masks) {
    if (!mask.follow) continue;
    const seed = feed.matches.get(mask);
    if (!seed) continue;
    data ??= sampleSource(session);
    const box = followPatch(seed, data, true);
    if (box) Object.assign(mask, box);
    else {
      feed.matches.delete(mask);
      lost ??= mask;
    }
  }
  // Decide on this exact raw frame before compositing and mirroring it.
  // Never send a frame at the last known location after a rejected match.
  if (lost) {
    hideOutput(feed);
    if (!drag) pick(masks.indexOf(lost));
  }
  render();
  sendOutputFrame(session);
}
function positionFollowers() {
  for (const mark of $('followMarks').children) {
    const m = masks[Number(mark.dataset.index)];
    if (!m?.follow) continue;
    Object.assign(mark.style, { left: pct(m.x), top: pct(m.y), width: pct(m.w), height: pct(m.h) });
    mark.classList.toggle('below', m.y < 0.12);
  }
}
function followHint(feed, current, lost, retry, full) {
  if (feed.interrupted) return 'Wait for a fresh frame, then check your masks.';
  if (lost)
    return retry
      ? 'Align the mask with the target and reacquire it. Output stays hidden.'
      : 'Select a mask marked Check to resume tracking.';
  if (feed.showing) return 'Only the editor shows tracking guides. Press Esc to hide the feed.';
  if (!current) return 'Draw a mask around a distinctive detail while it is still.';
  if (current.locked) return 'Unlock this mask to follow motion.';
  if (full) return 'Three masks are following. Make one fixed to add another.';
  if (!current.follow)
    return 'Follow the selected detail as it moves. If the match fails, the shield returns.';
  if (feed.practice)
    return 'Open output and show the feed, then test what happens if the plate disappears.';
  return 'Watch for drift. If a match fails, the shield returns.';
}
function syncFollow() {
  const feed = live?.feed;
  const panel = $('followPanel');
  panel.hidden = !feed;
  const marks = $('followMarks');
  marks.replaceChildren();
  if (!feed) return;
  const current = masks[selected];
  const lost = lostFollower(feed);
  let count = 0;
  masks.forEach((m, i) => {
    if (!m.follow) return;
    count++;
    const mark = document.createElement('div');
    mark.dataset.index = i;
    const label = document.createElement('span');
    const missing = !feed.matches.has(m);
    mark.classList.toggle('lost', missing);
    label.textContent = missing ? 'Check mask' : 'Tracking';
    mark.append(label);
    marks.append(mark);
    const badge = $('layers').children[i]?.querySelector('.followBadge');
    if (badge) {
      badge.textContent = missing ? 'Check' : 'Follow';
      badge.classList.toggle('lost', missing);
    }
  });
  positionFollowers();
  const full = count >= maxFollowers && !current?.follow;
  const retry = current?.follow && !feed.matches.has(current);
  const state = feed.interrupted
    ? 'Source paused'
    : lost
      ? 'Tracking lost'
      : count
        ? 'Following ' + count + (count === 1 ? ' mask' : ' masks')
        : 'Live Follow';
  panel.classList.toggle('lost', !!lost || !!feed.interrupted);
  panel.classList.toggle('following', count > 0);
  $('followStatus').textContent = state;
  $('followHint').textContent = followHint(feed, current, lost, retry, full);
  $('followToggle').hidden = feed.showing || !current;
  $('followToggle').disabled = !!current?.locked || full || !!feed.interrupted;
  $('followToggle').textContent = current?.follow ? 'Make fixed' : 'Follow motion';
  $('retryFollow').hidden = !retry || feed.showing || !!feed.interrupted;
  $('testLoss').hidden = !feed.practice || !count || !!lost;
  $('feedToggle').disabled = !outputReady(feed) || !!lost || !!feed.interrupted;
  $('hint').textContent = lost
    ? 'Check each flagged mask before showing the feed again.'
    : feed.showing
      ? 'Hide the feed to edit masks.'
      : 'Draw a mask, then use Follow motion for moving details.';
}
$('followToggle').onclick = () => {
  const m = masks[selected];
  if (!live?.feed || !m || m.locked || drag || busy || streamLocked()) return;
  if (!m.follow) return startFollowing(m);
  remember();
  live.feed.matches.delete(m);
  delete m.follow;
  refresh();
};
$('retryFollow').onclick = () => {
  const m = masks[selected];
  if (live?.feed && m?.follow && !drag && !busy && !streamLocked()) startFollowing(m);
};

// The demonstration supplies only the first rectangle. Every subsequent
// location comes from the same image matcher used for a real screen.
function followRehearsal() {
  if (src && !replaceOK()) return;
  const raw = canvas(1440, 810);
  const pen = raw.getContext('2d');
  const session = (live = { raw, feed: newOutput(true) });
  const feed = session.feed;
  let phase = 0;
  const draw = () => coastScene(pen, 3 + 3 * Math.sin(phase));
  feed.practice = draw;
  draw();
  setSource({
    el: raw,
    w: 1440,
    h: 810,
    duration: 0,
    name: 'Coastal drive · live demo',
    initial: [{ ...plateAt(3), name: 'License plate', style: defaultMaskStyle, strength: 48 }],
  });
  initOutput(session);
  startFollowing(masks[0]);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  feed.animation = setInterval(() => {
    if (live !== session || lostFollower(feed) || drag || (reduced.matches && !feed.showing))
      return;
    try {
      phase += 0.025;
      draw();
      renderOutputSource(session);
    } catch {
      finishLive('Rehearsal stopped.');
    }
  }, 50);
}
$('followTry').onclick = () => {
  $('streamSetup').close();
  followRehearsal();
};
$('testLoss').onclick = () => {
  const session = live;
  if (!session?.feed?.practice || drag || busy) return;
  // Obstruct the demo pixels. The normal matcher must independently reject
  // the frame. Restore the same scene for a deliberate, private retry.
  const pen = session.raw.getContext('2d');
  pen.fillStyle = '#151b30';
  pen.fillRect(0, 0, session.raw.width, session.raw.height);
  renderOutputSource(session);
  session.feed.practice();
  renderOutputSource(session);
};

// output.js
// A live output is a local presentation surface. The broadcaster captures this
// window and handles its own audio and destination. Only the composited editor
// canvas can reach the output. Never copy the input track or preview DOM.
const program = $('program');
const programPen = program.getContext('2d', { alpha: false });
const streamLocked = () => !!(live?.movie || live?.feed?.showing);
function newOutput(rehearsal = false) {
  return { rehearsal, showing: false, target: null, started: null, matches: new WeakMap() };
}
function outputReady(feed) {
  const target = feed.target;
  try {
    return (
      !!target &&
      !target.win.closed &&
      target.win.document === target.doc &&
      target.screen.isConnected &&
      !target.pen.isContextLost()
    );
  } catch {
    return false;
  }
}
function setOutputSize() {
  const size = $('profile').value;
  const [w, h] = size === 'native' ? [view.width, view.height] : size.split('x').map(Number);
  program.width = w;
  program.height = h;
  $('outputSize').textContent = w + ' × ' + h;
}
function mirrorOutput(feed) {
  const { screen, pen } = feed.target;
  if (screen.width !== program.width || screen.height !== program.height) {
    screen.width = program.width;
    screen.height = program.height;
  }
  pen.drawImage(program, 0, 0);
}
function standby(feed) {
  feed.showing = false;
  const { width: w, height: h } = program;
  const c = programPen;
  c.fillStyle = '#000';
  c.fillRect(0, 0, w, h);
  if ($('slate').value === 'pause') {
    const g = c.createRadialGradient(
      w * 0.5,
      h * 0.52,
      0,
      w * 0.5,
      h * 0.52,
      Math.max(w, h) * 0.62,
    );
    g.addColorStop(0, '#282846');
    g.addColorStop(1, '#101222');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.save();
    c.translate(w / 2, h / 2);
    const scale = Math.min(w / 730, h / 410);
    c.scale(scale, scale);
    c.fillStyle = '#bcfb61';
    c.beginPath();
    c.arc(0, -49, 28, 0, 2 * Math.PI);
    c.fill();
    c.fillStyle = '#191a29';
    c.fillRect(-10, -60, 7, 22);
    c.fillRect(3, -60, 7, 22);
    c.textAlign = 'center';
    c.fillStyle = '#fff';
    c.font = 'bold 42px Arial, sans-serif';
    c.fillText('Be right back', 0, 40);
    c.restore();
  }
  if (outputReady(feed)) mirrorOutput(feed);
}
function syncOutput() {
  const feed = live?.feed;
  $('streamBar').hidden = $('streamPanel').hidden = !feed;
  document.querySelector('.panel.export').hidden = !!feed || !!batch;
  $('stream').setAttribute('aria-pressed', !!feed);
  syncFollow();
  if (!feed) return;
  const ready = outputReady(feed);
  const showing = feed.showing;
  $('streamBar').classList.toggle('sending', showing);
  $('streamStatus').textContent = showing ? 'Feed live' : ready ? 'Shield on' : 'Standby';
  $('streamType').textContent = feed.rehearsal ? 'Rehearsal' : 'Screen';
  $('feedToggle').replaceChildren(
    icon(showing ? 'shield' : 'play'),
    showing ? 'Hide feed' : 'Show feed',
  );
  $('feedToggle').title = showing
    ? 'Hide the feed immediately (Esc)'
    : 'Show the edited video in Masktake Output';
  $('openOutput').replaceChildren(icon('output'), ready ? 'Focus output' : 'Open output');
  $('profile').disabled = $('slate').disabled = showing;
  $('monitorState').textContent = showing ? 'Live' : ready ? 'Hidden' : 'Preview';
  $('monitorState').classList.toggle('sending', showing);
  $('streamHelp').textContent = showing
    ? 'Esc in either Masktake window hides the feed. Stop the broadcast in OBS before ending here.'
    : ready
      ? 'Capture only “Masktake Output” in OBS or your call. Check the standby screen, then choose Show feed.'
      : 'Place masks, then open a separate window for OBS or a video call. It starts with the shield on.';
  updateUptime(feed);
}
function updateUptime(feed) {
  $('streamTime').textContent = elapsedOutput(
    feed.started === null ? 0 : (performance.now() - feed.started) / 1000,
  );
}
function hideOutput(feed) {
  if (live?.feed !== feed) return;
  standby(feed);
  syncLive();
}
function loseOutput(feed, target) {
  if (live?.feed !== feed || feed.target !== target) return;
  feed.target = null;
  feed.started = null;
  hideOutput(feed);
  toast('Output closed. Open a new window to resume.');
}
function endOutput(session) {
  const feed = session.feed;
  if (!feed) return;
  clearInterval(feed.animation);
  if (feed.sample) feed.sample.canvas.width = 1;
  feed.matches = new WeakMap();
  const target = feed.target;
  feed.target = null;
  feed.showing = false;
  // Disconnect the presentation window before releasing the source. It may
  // already be navigating away or its graphics context may have been lost.
  if (target && !target.win.closed) {
    try {
      if (target.win.document === target.doc) {
        target.screen.width = 1;
        target.win.close();
      }
    } catch {
      // The window has left our origin. Never write to its new document.
    }
  }
  program.width = program.height = 1;
}
function sendOutputFrame(session) {
  const feed = session.feed;
  if (!feed?.showing) return;
  if (lostFollower(feed) || feed.interrupted) return hideOutput(feed);
  if (!outputReady(feed)) return loseOutput(feed, feed.target);
  if (ctx.isContextLost() || programPen.isContextLost()) {
    finishLive('Output stopped because the preview was interrupted.');
    return;
  }
  const w = program.width,
    h = program.height;
  programPen.fillStyle = '#000';
  programPen.fillRect(0, 0, w, h);
  programPen.drawImage(view, ...outputBounds(view.width, view.height, w, h));
  mirrorOutput(feed);
}
function shieldShortcut(e) {
  if (e.key === 'Escape' && live?.feed?.showing) {
    e.preventDefault();
    e.stopImmediatePropagation();
    hideOutput(live.feed);
  }
}
document.addEventListener('keydown', shieldShortcut, true);
for (const surface of [view, program])
  surface.addEventListener('contextlost', () => {
    if (live?.feed) finishLive('Output stopped because the preview was interrupted.');
  });
$('openOutput').onclick = () => {
  const feed = live?.feed;
  if (!feed || drag || busy) return;
  if (outputReady(feed)) return feed.target.win.focus();
  standby(feed);
  const scale = Math.min(
    1,
    (window.screen.availWidth * 0.82) / program.width,
    (window.screen.availHeight * 0.78) / program.height,
  );
  let win;
  try {
    win = window.open(
      '',
      '_blank',
      'popup,width=' +
        Math.round(program.width * scale) +
        ',height=' +
        Math.round(program.height * scale),
    );
    if (!win) throw Error();
    win.opener = null;
    const doc = win.document;
    doc.title = 'Masktake Output';
    const screen = doc.createElement('canvas');
    Object.assign(doc.body.style, {
      margin: '0',
      background: '#000',
      overflow: 'hidden',
      cursor: 'none',
    });
    Object.assign(screen.style, {
      width: '100vw',
      height: '100vh',
      objectFit: 'contain',
      display: 'block',
    });
    doc.body.replaceChildren(screen);
    const target = (feed.target = {
      win,
      doc,
      screen,
      pen: screen.getContext('2d', { alpha: false }),
    });
    win.addEventListener('keydown', shieldShortcut, true);
    win.addEventListener('pagehide', () => loseOutput(feed, target), { once: true });
    screen.addEventListener('contextlost', () => loseOutput(feed, target), { once: true });
    doc.addEventListener('fullscreenchange', () => {
      if (!doc.fullscreenElement && feed.target === target && feed.showing) hideOutput(feed);
    });
    screen.ondblclick = () => {
      if (doc.fullscreenElement) doc.exitFullscreen().catch(() => {});
      else screen.requestFullscreen?.().catch(() => {});
    };
    standby(feed);
    syncLive();
  } catch {
    feed.target = null;
    win?.close();
    syncLive();
    toast('Allow pop-ups for Masktake, then open the output again.');
  }
};
$('feedToggle').onclick = () => {
  const session = live,
    feed = session?.feed;
  if (!feed || busy || drag) return;
  if (feed.showing) return hideOutput(feed);
  if (lostFollower(feed) || feed.interrupted) return;
  if (!outputReady(feed)) return loseOutput(feed, feed.target);
  if (!feed.rehearsal) {
    const track = session.stream.getVideoTracks()[0];
    if (track.muted || track.readyState !== 'live')
      return toast('Wait for the screen source to resume.');
    if (
      !masks.length &&
      !confirm('No masks are set. Show the entire visible source in the output window?')
    )
      return;
    if (
      masks.some(cosmetic) &&
      !confirm('Blur and mosaic can leave details recognizable. Show the feed with these effects?')
    )
      return;
  }
  if (live !== session || !outputReady(feed)) return;
  try {
    render();
    feed.showing = true;
    feed.started ??= performance.now();
    sendOutputFrame(session);
    syncLive();
  } catch {
    finishLive('Output stopped. Reopen Stream and check the source.');
  }
};
$('stopOutput').onclick = () => {
  if (live?.feed) finishLive();
};
$('profile').onchange = $('slate').onchange = () => {
  if (!live?.feed || live.feed.showing) return;
  setOutputSize();
  standby(live.feed);
};
function initOutput(session) {
  $('profile').value = '1280x720';
  $('slate').value = 'pause';
  setOutputSize();
  standby(session.feed);
  syncLive();
}
setInterval(() => {
  const feed = live?.feed;
  if (!feed) return;
  if (feed.target && !outputReady(feed)) return loseOutput(feed, feed.target);
  if (feed.started !== null) updateUptime(feed);
}, 500);
function streamRehearsal() {
  if (src && !replaceOK()) return;
  const el = canvas(1280, 720),
    pen = el.getContext('2d');
  const start = performance.now();
  const session = (live = { feed: newOutput(true), raw: el });
  const draw = () => dispatchScene(pen, ((performance.now() - start) / 1000) % 6);
  draw();
  const initial = ['Email', 'IP address', 'Parcel number'].map((name, i) => ({
    name,
    x: 80 / 1440,
    y: (252 + i * 188) / 810,
    w: [440, 355, 365][i] / 1440,
    h: 76 / 810,
    style: defaultMaskStyle,
    strength: 48,
  }));
  setSource({ el, w: el.width, h: el.height, duration: 0, name: 'Dispatch · live demo', initial });
  initOutput(session);
  session.feed.animation = setInterval(() => {
    if (live !== session) return;
    if (!session.feed.showing && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    try {
      draw();
      renderOutputSource(session);
    } catch {
      finishLive('Rehearsal stopped.');
    }
  }, 1000 / 20);
}
$('stream').onclick = () => {
  if (busy || drag || live) return;
  pause();
  $('streamSetup').showModal();
};
$('streamCancel').onclick = () => $('streamSetup').close();
$('streamTry').onclick = () => {
  $('streamSetup').close();
  streamRehearsal();
};
$('streamChoose').onclick = () => {
  $('streamSetup').close();
  captureSource(true);
};

// controls.js
// Comparison applies only to fictional demos. The export path never reads it.
let comparing = false;
function compare(on) {
  comparing = !!(on && src?.demo && !live);
  $('compare').setAttribute('aria-pressed', comparing);
  $('compare').querySelector('span').textContent = comparing ? 'Show edits' : 'Original';
  $('compare').setAttribute('aria-label', comparing ? 'Show edits' : 'Show original demo');
  $('beforeTag').hidden = !comparing;
  render();
}
function stopComparing() {
  if (comparing) compare(false);
}
$('compare').onclick = () => {
  if (!busy && !drag && src.demo) compare(!comparing);
};
function stepFrame(direction) {
  if (!src.duration || busy || live || drag) return;
  pause();
  seek(time + direction / Number($('rate').value));
}
$('stepBack').onclick = () => stepFrame(-1);
$('stepNext').onclick = () => stepFrame(1);
$('speed').onchange = () => {
  if (playing) {
    pause();
    play();
  }
};
const dimensions = ['x', 'y', 'w', 'h'];
const fieldFor = (axis) => $('box' + axis.toUpperCase());
function syncNumbers(m) {
  for (const axis of dimensions) {
    const field = fieldFor(axis);
    const length = axis === 'x' || axis === 'w' ? view.width : view.height;
    if (field !== document.activeElement || playing) field.value = Math.round(m[axis] * length);
    field.max = length;
    field.disabled = !!m.locked;
  }
  $('canvasSize').textContent = 'Editor pixels · ' + view.width + ' × ' + view.height;
}
function syncTools() {
  const mask = masks[selected];
  const locked = !!mask?.locked;
  $('tools').hidden = !mask;
  $('lockMask').disabled = !!mask?.follow;
  $('lockMask').title = mask?.follow ? 'Make fixed before locking this mask' : '';
  $('coords').hidden = !mask || $('adjust').getAttribute('aria-expanded') !== 'true';
  $('lockMask').replaceChildren(icon(locked ? 'unlock' : 'lock'), locked ? 'Unlock' : 'Lock');
  $('lockMask').setAttribute('aria-pressed', locked);
  $('power').hidden = !cosmetic(mask);
  $('strength').disabled = locked;
  $('strength').value = $('powerValue').value = mask?.strength ?? 48;
  for (const button of buttons('styles')) button.disabled = locked;
  const soft = masks.some(cosmetic);
  $('caution').hidden = !soft && !src.softBaked;
  $('risk').textContent = src.softBaked
    ? 'This recording contains blur or mosaic. Cover sensitive areas with ink.'
    : 'Blur and mosaic can leave details recognizable.';
  $('solidify').hidden = !soft || streamLocked();
  $('solidify').disabled = !masks.some((m) => cosmetic(m) && !m.locked);
  $('solidify').title = 'Convert unlocked effects to opaque Ink';
  if (soft && $('solidify').disabled)
    $('risk').textContent = 'Unlock blur or mosaic layers to convert them to ink.';
  if (mask && !$('coords').hidden) syncNumbers(posed(mask, time));
}
$('adjust').onclick = () => {
  pause();
  $('adjust').setAttribute('aria-expanded', String($('coords').hidden));
  syncTools();
};
for (const axis of dimensions) {
  const field = fieldFor(axis);
  field.onfocus = pause;
  field.onchange = () => {
    const m = masks[selected];
    if (!m || m.locked || streamLocked() || busy || drag) return;
    const box = exactBox(posed(m, time), axis, field.value, view.width, view.height);
    remember();
    masks[selected] = reposition(m, box, time);
    field.value = Math.round(box[axis] * (axis === 'x' || axis === 'w' ? view.width : view.height));
    refresh();
  };
}
$('lockMask').onclick = () => {
  if (!masks[selected] || streamLocked() || busy || drag) return;
  pause();
  remember();
  masks[selected].locked = !masks[selected].locked;
  refresh();
};
$('duplicate').onclick = () => {
  if (!masks[selected] || streamLocked() || busy || drag) return;
  pause();
  remember();
  const copy = duplicateMask(
    masks[selected],
    masks[selected].name.slice(0, 30) + ' copy ' + ++serial,
  );
  delete copy.demoPlate;
  delete copy.follow;
  masks.push(copy);
  selected = masks.length - 1;
  refresh();
  $('layers').scrollTop = $('layers').scrollHeight;
};
$('solidify').onclick = () => {
  if (streamLocked() || busy || drag) return;
  pause();
  remember();
  for (const m of masks) if (cosmetic(m) && !m.locked) m.style = 'ink';
  if (masks.some(cosmetic)) toast('Locked masks kept their original effects.');
  refresh();
};
let strengthStart = null;
$('strength').oninput = () => {
  const mask = masks[selected];
  if (!cosmetic(mask) || mask.locked || streamLocked() || busy || drag) return;
  pause();
  stopComparing();
  if (!strengthStart || strengthStart.mask !== mask) strengthStart = { mask, before: snapshot() };
  mask.strength = +$('strength').value;
  if (batch) {
    resetReview();
    syncBatch();
  }
  $('powerValue').value = mask.strength;
  render();
};
$('strength').onchange = () => {
  if (strengthStart && strengthStart.mask === masks[selected]) {
    remember(strengthStart.before);
    filmstrip();
  }
  strengthStart = null;
};
// The canvas keeps its working resolution. Only the preview surface scales.
let naturalWidth = '100%';
function resetZoom() {
  if ($('stage').classList.contains('zoomed')) $('surface').style.width = naturalWidth;
  $('zoom').value = '1';
  $('stage').classList.remove('zoomed');
  $('stage').style.height = '';
  $('stage').scrollTo(0, 0);
}
function updateZoom() {
  const stage = $('stage'),
    surface = $('surface');
  const factor = +$('zoom').value;
  if (factor === 1) {
    resetZoom();
    return;
  }
  if (!stage.classList.contains('zoomed')) naturalWidth = surface.style.width;
  stage.classList.remove('zoomed');
  stage.style.height = '';
  surface.style.width = naturalWidth;
  const { width, height } = surface.getBoundingClientRect();
  stage.style.height = height + 'px';
  stage.classList.add('zoomed');
  surface.style.width = width * factor + 'px';
  const focus = posed(masks[selected], time) || { x: 0.5, y: 0.5, w: 0, h: 0 };
  stage.scrollLeft = (focus.x + focus.w / 2) * surface.offsetWidth - stage.clientWidth / 2;
  stage.scrollTop = (focus.y + focus.h / 2) * surface.offsetHeight - stage.clientHeight / 2;
}
$('zoom').onchange = () => {
  pause();
  updateZoom();
};
new ResizeObserver(() => {
  if (+$('zoom').value > 1) updateZoom();
}).observe(document.querySelector('.editor'));
function openCar(autoplay = true) {
  setSource({
    demo: 'car',
    scene: coastScene,
    initial: [{ ...plateExample(), demoPlate: true }],
    name: 'coastal-drive.webm',
    w: 1440,
    h: 810,
    duration: 6,
  });
  if (autoplay && !matchMedia('(prefers-reduced-motion: reduce)').matches) play();
  else seek(3);
}
$('carDemo').onclick = () => {
  if (replaceOK()) openCar();
};
const sampleLinks = {
  '#terminal': 'terminalDemo',
  '#screenshot': 'imageDemo',
  '#scan': 'scanDemo',
  '#badge': 'motionDemo',
};
function startStudio() {
  // The fragment is a fixed sample selector. It is never interpreted as input.
  if (location.hash === '#follow') return followRehearsal();
  if (location.hash === '#stream') return streamRehearsal();
  if (location.hash === '#batch') return startBatchDemo();
  if (location.hash === '#batch-import') {
    openCar(false);
    $('batchOpen').click();
    return;
  }
  if (sampleLinks[location.hash]) {
    demo();
    $(sampleLinks[location.hash]).click();
  } else openCar();
}
startStudio();
})();
