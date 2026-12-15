// Loaded in the synthetic test page, outside the shipped editor.
async function exercisePage(assert, until) {
  const sample = document.createElement('p');
  sample.style.marginTop = '800px';
  sample.textContent = 'memo@example.test';
  document.body.append(sample);
  const count = () => CSS.highlights.get('masktake-local-cover').size;
  const before = installTestMasks().count;
  const range = Array.from(CSS.highlights.get('masktake-local-cover')).find(
    (item) => item.startContainer === sample.firstChild,
  );
  assert(range?.toString() === 'memo@example.test', 'page text covered by a CSS Highlight');
  const paint = getComputedStyle(sample, '::highlight(masktake-local-cover)');
  assert(
    paint.color === paint.backgroundColor && paint.color === 'rgb(21, 21, 34)',
    'matching text has an opaque cover',
  );
  assert(
    document.querySelectorAll('[data-masktake-covers]').length === 1,
    'one visual overlay installed',
  );
  const start = range.getBoundingClientRect().top;
  sample.scrollIntoView();
  assert(
    range.getBoundingClientRect().top < start && range.toString() === 'memo@example.test',
    'range follows page scrolling',
  );
  sample.textContent = 'sample@example.test | 192.0.2.88 | +92 300 1234567';
  await until(() => count() === before + 2);
  assert(count() === before + 2, 'new text triggers a scan');
  sample.textContent = 'replaced';
  await until(() => count() === before - 1);
  assert(count() === before - 1, 'removed text clears stale matches');
  const form = document.createElement('textarea');
  form.textContent = 'omit@example.test';
  document.body.append(form);
  assert(installTestMasks().count === before - 1, 'form content is skipped');
  globalThis.__masktakePage.stop();
  assert(
    !CSS.highlights.has('masktake-local-cover') &&
      !globalThis.__masktakePage &&
      !document.querySelector('[data-masktake-covers]'),
    'page masks removed',
  );
  sample.remove();
  form.remove();
}
