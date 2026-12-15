// A mask is fixed unless it has one or more keyframes.
// Times stay relative to the untrimmed source when the export window moves.
export const milliseconds = (time) => Math.round(time * 1000);
export function boundsOf({ x, y, w, h }) {
  return { x, y, w, h };
}
export function posed(mask, time) {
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
export function putKey(mask, time, box = posed(mask, time)) {
  const ms = milliseconds(time);
  const keys = (mask.keys || []).filter((k) => k.ms !== ms);
  keys.push({ ms, ...boundsOf(box) });
  keys.sort((a, b) => a.ms - b.ms);
  return { ...mask, keys };
}
export function fixedAt(mask, time) {
  const fixed = { ...mask, ...boundsOf(posed(mask, time)) };
  delete fixed.keys;
  return fixed;
}
export function dropKey(mask, time) {
  const keys = mask.keys.filter((k) => k.ms !== milliseconds(time));
  return keys.length ? { ...mask, keys } : fixedAt(mask, time);
}
export function reposition(mask, box, time) {
  return mask.keys?.length ? putKey(mask, time, box) : { ...mask, ...boundsOf(box) };
}

// Copies move as a unit. Keep the same offset for every keyframe and
// preserve dimensions and timing even if an edge limits the shift.
export function duplicateMask(mask, name) {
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
export function exactBox(box, axis, value, width, height) {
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
