// Preserve the whole masked frame when source and audience aspect ratios differ.
export function outputBounds(sourceWidth, sourceHeight, width, height) {
  const ratio = Math.min(width / sourceWidth, height / sourceHeight);
  const w = Math.max(1, Math.round(sourceWidth * ratio));
  const h = Math.max(1, Math.round(sourceHeight * ratio));
  return [Math.floor((width - w) / 2), Math.floor((height - h) / 2), w, h];
}
export function elapsedOutput(seconds) {
  const s = Math.floor(Math.max(0, seconds));
  const two = (n) => String(n).padStart(2, '0');
  return (
    (s >= 3600 ? two(Math.floor(s / 3600)) + ':' : '') +
    two(Math.floor(s / 60) % 60) +
    ':' +
    two(s % 60)
  );
}
