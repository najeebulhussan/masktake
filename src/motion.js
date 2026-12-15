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
