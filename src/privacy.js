// Local patterns for short excerpts and individual text nodes. Return offsets
// only. Raw matches are never needed by the extension's popup.
export function privateSpans(text) {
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
export function cleanExcerpt(text) {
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
