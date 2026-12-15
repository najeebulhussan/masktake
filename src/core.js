export const clamp = (n, min = 0, max = 1) => Math.max(min, Math.min(n, max));
export const defaultMaskStyle = 'blur';
export const types = ['ink', 'paper', 'stripe', 'blur', 'mosaic'];
export function fit(w, h, limit) {
  const s = Math.min(1, limit / Math.max(w, h));
  return [w, h].map((n) => Math.max(2, 2 * Math.round((n * s) / 2)));
}
export function rect(a, b) {
  const x = clamp(a.x),
    y = clamp(a.y),
    r = clamp(b.x),
    d = clamp(b.y);
  return { x: Math.min(x, r), y: Math.min(y, d), w: Math.abs(r - x), h: Math.abs(d - y) };
}
export function move(m, dx, dy) {
  return { ...m, x: clamp(m.x + dx, 0, 1 - m.w), y: clamp(m.y + dy, 0, 1 - m.h) };
}
export function pixels(m, W, H) {
  // Round outward. Include an extra pixel on every edge when resampling.
  const x = Math.max(0, Math.floor(m.x * W) - 1),
    y = Math.max(0, Math.floor(m.y * H) - 1);
  const r = Math.min(W, Math.ceil((m.x + m.w) * W) + 1);
  const b = Math.min(H, Math.ceil((m.y + m.h) * H) + 1);
  if (!(r > x && b > y)) throw new Error('Mask outside frame');
  return [x, y, r - x, b - y];
}
export const cosmetic = (m) => m?.style === 'blur' || m?.style === 'mosaic';

// Approximate a Gaussian with three separable box passes on a reduced image.
// Clamp at the mask edge so the filter never samples unrelated neighbours.
export function smoothRGB(pixels, width, height) {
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
export function cover(ctx, masks) {
  const hard = masks.filter((m) => !cosmetic(m));
  coverOpaque(ctx, hard);
  if (hard.length === masks.length) return;
  for (const m of masks) if (cosmetic(m)) paintEffect(ctx, m);
  coverOpaque(ctx, hard);
}
export function coverOpaque(ctx, masks) {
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
export function attempts(edge, rate) {
  const a = [[edge, rate]];
  while (edge > 320 || rate > 4) {
    edge = Math.max(Math.min(edge, 320), 2 * Math.floor((edge * 0.78) / 2));
    rate = Math.max(Math.min(rate, 4), Math.floor(rate * 0.82));
    a.push([edge, rate]);
  }
  return a;
}
export function plan(seconds, rate) {
  const n = Math.max(1, Math.round(seconds * rate));
  return Array.from({ length: n }, (_, i) => ({
    time: (i * seconds) / n,
    delay: Math.max(
      1,
      Math.round(((i + 1) * seconds * 100) / n) - Math.round((i * seconds * 100) / n),
    ),
  }));
}
