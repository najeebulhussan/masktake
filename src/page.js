function applyHighlights() {
  // This file and the pattern matcher are bundled into one isolated-world script.
  // CSS Highlight ranges move with their text, including inside scrolling panels.
  const scope = globalThis;
  scope.__masktakePage?.stop();
  const key = 'masktake-local-cover';
  if (!CSS.highlights || typeof Highlight === 'undefined')
    throw new Error('CSS Highlights unavailable');
  let count = 0,
    partial = false,
    pending = 0;
  function scanPage() {
    pending = 0;
    const next = new Highlight();
    let visited = 0,
      total = 0;
    partial = false;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (++visited > 20000 || total > 450000 || next.size >= 1500) {
        partial = true;
        break;
      }
      if (
        node.parentElement?.closest('script,style,noscript,textarea,select,input,[contenteditable]')
      )
        continue;
      const value = node.data;
      if (value.length > 25000) {
        partial = true;
        continue;
      }
      total += value.length;
      if (!/[@\p{Nd}]/u.test(value)) continue;
      for (const { start, end } of privateSpans(value)) {
        const range = new Range();
        range.setStart(node, start);
        range.setEnd(node, end);
        next.add(range);
        if (next.size >= 1500) {
          partial = true;
          break;
        }
      }
    }
    count = next.size;
    CSS.highlights.set(key, next);
  }
  const changes = new MutationObserver(() => {
    if (!pending) pending = requestAnimationFrame(scanPage);
  });
  scanPage();
  changes.observe(document.documentElement, {
    childList: true,
    characterData: true,
    subtree: true,
  });
  scope.__masktakePage = {
    summary: () => ({ count, partial }),
    stop() {
      changes.disconnect();
      if (pending) cancelAnimationFrame(pending);
      CSS.highlights.delete(key);
      delete scope.__masktakePage;
    },
  };
  return scope.__masktakePage.summary();
}
