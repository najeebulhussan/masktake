// Sample the center of each interval so the last request stays inside the media.
// The cap applies to the selected range, even for very long recordings.
export function scanTimes(start, end, rate) {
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
export function scanLocations(frames) {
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

export function coversHit(mask, hit) {
  return ['ink', 'stripe', 'paper'].includes(mask.style) && containsHit(mask, hit);
}

// Keep visual effects distinct from solid coverage. An opaque layer always
// wins, even if another layer was drawn over it later.
export function scanMaskState(layers, hit) {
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
export function needsScanMask(state, style) {
  return (
    state === 'uncovered' || (state !== 'covered' && ['ink', 'stripe', 'paper'].includes(style))
  );
}
