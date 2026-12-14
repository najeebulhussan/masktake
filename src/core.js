export const clamp = (n, min = 0, max = 1) => Math.max(min, Math.min(n, max));
export const types = ['ink', 'paper', 'stripe'];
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
export function cover(ctx, masks) {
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
