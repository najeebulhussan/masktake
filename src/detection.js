// Match whole OCR words. Raw text stays inside the disposable OCR worker.
// Keep the geometry in normalized coordinates for all output sizes.
export function detectedBoxes(tsv, width, height, detect) {
  const lines = new Map();
  for (const row of tsv.split('\n')) {
    const fields = row.split('\t');
    if (fields[0] !== '5' || fields.length < 12) continue;
    const [x, y, w, h] = fields.slice(6, 10).map(Number);
    const text = fields[11].trim();
    if (!text || !(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= width && y + h <= height))
      continue;
    const id = fields.slice(1, 5).join('.');
    if (!lines.has(id)) lines.set(id, []);
    lines.get(id).push({ x, y, w, h, text });
  }
  const boxes = [];
  for (const words of lines.values()) {
    let line = '';
    for (const word of words) {
      if (line) line += ' ';
      word.start = line.length;
      line += word.text;
      word.end = line.length;
    }
    // OCR sometimes inserts spaces beside a dot or @. Map the cleaned
    // character positions back to the original bounding boxes.
    const offsets = [];
    const clean = line.replace(/[\s\S]/g, (ch, i) => {
      if (ch === ' ' && (/[.@]/.test(line[i - 1]) || /[.@]/.test(line[i + 1]))) return '';
      offsets.push(i);
      return ch;
    });
    for (const match of detect(clean)) {
      const set = words.filter(
        (w) => w.start <= offsets[match.end - 1] && w.end > offsets[match.start],
      );
      if (!set.length) continue;
      const pad = Math.max(5, Math.ceil(Math.max(...set.map((w) => w.h)) * 0.35));
      const x = Math.max(0, Math.min(...set.map((w) => w.x)) - pad);
      const y = Math.max(0, Math.min(...set.map((w) => w.y)) - pad);
      const r = Math.min(width, Math.max(...set.map((w) => w.x + w.w)) + pad);
      const b = Math.min(height, Math.max(...set.map((w) => w.y + w.h)) + pad);
      if (boxes.length === 100) return { boxes, partial: true };
      boxes.push({
        x: x / width,
        y: y / height,
        w: (r - x) / width,
        h: (b - y) / height,
        kind: match.kind,
      });
    }
  }
  return { boxes, partial: false };
}
