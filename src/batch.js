// Each entry owns an immutable source canvas and an independent edit history.
// The queue never stores filenames or serialized source data.
let batch = null;
const itemFor = (el) => ({
  el,
  masks: [],
  selected: -1,
  style: defaultMaskStyle,
  serial: 0,
  history: [],
  future: [],
  reviewed: null,
  scan: '',
});
function stashBatch() {
  if (!batch || !src?.batchItem) return;
  Object.assign(batch.items[batch.index], { masks, selected, style, serial, history, future });
}
function resetReview() {
  if (batch) batch.items[batch.index].reviewed = null;
}
function reviewed(item) {
  return item.reviewed !== null && item.reviewed === JSON.stringify(item.masks);
}
function openItem(index) {
  batch.index = index;
  const el = batch.items[index].el;
  setSource({
    batchItem: true,
    el,
    w: el.width,
    h: el.height,
    duration: 0,
    name: 'Image ' + (index + 1) + ' of ' + batch.items.length,
  });
  const current = $('batchTabs').children[index];
  const list = $('batchTabs');
  list.scrollLeft = current.offsetLeft - (list.clientWidth - current.offsetWidth) / 2;
}
function beginBatch(items, sample = false) {
  batch = { index: 0, items, sample };
  document.body.classList.remove('wide');
  openItem(0);
}
function startBatchDemo() {
  const samples = [
    {
      title: 'Support ticket',
      color: '#35345e',
      fields: ['nina@example.test', '192.0.2.44', '1234567890123'],
    },
    {
      title: 'Shipping update',
      color: '#134745',
      fields: ['maya@example.test', '192.0.2.88', '5486231970261'],
    },
    {
      title: 'Order enquiry',
      color: '#58304d',
      fields: ['omar@example.test', '192.0.2.62', '8163205179264'],
    },
  ];
  beginBatch(
    samples.map((ticket) => itemFor(exampleSheet(ticket))),
    true,
  );
}
function syncBatch() {
  const active = !!batch;
  $('queue').hidden = $('batchPanel').hidden = !active;
  document.querySelector('.panel.export').hidden = active || !!live?.feed;
  $('repeatMask').hidden = !active || !masks[selected] || batch.items.length < 2;
  $('exampleText').textContent = active ? 'Close batch' : 'Reload demo';
  if (!active) {
    $('batchTabs').replaceChildren();
    return;
  }
  stashBatch();
  const { index, items, sample } = batch;
  $('batchLabel').textContent = sample ? 'Sample batch' : 'Screenshot batch';
  $('batchScan').hidden = !hasOCR;
  $('batchRemove').disabled = items.length === 1;
  const tabs = $('batchTabs');
  if (tabs.children.length !== items.length) {
    tabs.replaceChildren();
    items.forEach((_, n) => {
      const b = document.createElement('button');
      b.className = 'mini';
      b.onclick = () => {
        if (busy || drag || n === batch.index) return;
        stashBatch();
        openItem(n);
      };
      tabs.append(b);
    });
  }
  let count = 0;
  items.forEach((item, n) => {
    const b = tabs.children[n],
      done = reviewed(item);
    if (done) count++;
    b.setAttribute('aria-pressed', n === index);
    b.classList.toggle('done', done);
    b.setAttribute('aria-label', 'Image ' + (n + 1) + (done ? ', reviewed' : ', needs review'));
    const number = String(n + 1).padStart(2, '0');
    const tag = document.createElement('span');
    tag.textContent = done
      ? 'Reviewed'
      : item.masks.length
        ? item.masks.length + (item.masks.length === 1 ? ' mask' : ' masks')
        : item.scan
          ? 'Check'
          : 'Pending';
    b.replaceChildren(icon(done ? 'check' : 'batch'), number, tag);
  });
  const current = items[index],
    done = reviewed(current),
    ready = count === items.length;
  $('batchMeter').max = items.length;
  $('batchMeter').value = count;
  $('batchCount').textContent = count + ' of ' + items.length + ' reviewed';
  $('approve').disabled = ready;
  $('approve').querySelector('span').textContent = ready
    ? 'All reviewed'
    : done
      ? 'Next unreviewed'
      : count === items.length - 1
        ? 'Approve image'
        : 'Approve and next';
  $('zipBatch').disabled = !ready;
  $('zipBatch').className = ready ? 'primary' : 'dark';
  $('batchHint').textContent = ready
    ? 'Your images are ready. The ZIP excludes original files and names.'
    : done
      ? 'Reviewed. Editing this image resets its approval.'
      : current.scan === 'partial'
        ? 'Scan limited to 100 matches. Check the whole image manually.'
        : !masks.length
          ? current.scan
            ? 'No masks. Check for missed details or draw a cover.'
            : hasOCR
              ? 'Scan all or draw masks, then review each image.'
              : 'Draw masks and review each image.'
          : masks.some(cosmetic)
            ? 'Blur and mosaic can reveal details. Choose Ink for sensitive areas.'
            : 'Check the whole image for missed details before approving.';
}
function importSelection(files) {
  if (files.length > 1) return importBatch([...files]);
  return ingest(files[0]);
}
async function importBatch(files) {
  if (!files.length) return;
  if (files.length > 20 || files.some((f) => !/^image\/(jpeg|webp|png)$/.test(f.type)))
    return toast('Select up to 20 PNG, JPEG or WebP images. Import video separately.');
  if (files.reduce((n, f) => n + f.size, 0) > 64000000)
    return toast('Choose a set of images under 64 MB.');
  if (!replaceOK()) return;
  await analyze('Preparing screenshots', 'Opening images on this device.', async (signal) => {
    const items = [];
    let pixelsUsed = 0;
    for (const [i, file] of files.entries()) {
      signal.throwIfAborted();
      $('analysisStatus').textContent = 'Opening image ' + (i + 1) + ' of ' + files.length;
      const bitmap = await createImageBitmap(file).catch(() => {
        throw Error('Cannot open image ' + (i + 1) + '. Check the file and retry.');
      });
      try {
        const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
        const w = Math.max(1, Math.round(bitmap.width * scale)),
          h = Math.max(1, Math.round(bitmap.height * scale));
        pixelsUsed += w * h;
        if (pixelsUsed > 32000000)
          throw Error('This batch exceeds 32 megapixels after resizing. Choose fewer files.');
        const el = canvas(w, h),
          pen = el.getContext('2d', { alpha: false });
        pen.fillStyle = '#fff';
        pen.fillRect(0, 0, w, h);
        pen.drawImage(bitmap, 0, 0, w, h);
        items.push(itemFor(el));
      } finally {
        bitmap.close();
      }
      $('analysisProgress').value = (i + 1) / files.length;
    }
    signal.throwIfAborted();
    beginBatch(items);
    return items.length + ' images ready. Inspect every image before sharing.';
  });
}
$('batchDemo').onclick = () => {
  if (replaceOK()) startBatchDemo();
};
$('batchOpen').onclick = () => {
  if (busy || live || drag) return;
  pause();
  $('batchDialog').showModal();
};
$('batchCancel').onclick = () => $('batchDialog').close();
$('chooseBatch').onclick = () => {
  $('batchDialog').close();
  $('batchFiles').click();
};
$('batchFiles').onchange = (e) => {
  importBatch([...e.target.files]);
  e.target.value = '';
};
$('tryBatch').onclick = () => {
  $('batchDialog').close();
  if (replaceOK()) startBatchDemo();
};
$('batchRemove').onclick = () => {
  if (
    !batch ||
    busy ||
    drag ||
    batch.items.length === 1 ||
    !confirm('Remove this image and its edits from the batch? The original file stays unchanged.')
  )
    return;
  batch.items.splice(batch.index, 1);
  openItem(Math.min(batch.index, batch.items.length - 1));
};
function appendToItem(item, additions) {
  if (!additions.length) return;
  item.history.push({
    masks: structuredClone(item.masks),
    selected: item.selected,
    style: item.style,
  });
  if (item.history.length > 80) item.history.shift();
  item.future = [];
  item.reviewed = null;
  item.selected = item.masks.length;
  for (const { label, ...fields } of additions) {
    item.masks.push({ ...fields, name: label + ' · ' + ++item.serial });
  }
}
$('repeatMask').onclick = () => {
  if (!batch || busy || drag || !masks[selected]) return;
  const chosen = masks[selected];
  if (
    !confirm(
      'Add this mask at the same relative position on every other image? Existing masks stay. Check the placement on each image, especially when layouts differ.',
    )
  )
    return;
  stashBatch();
  let changed = 0;
  for (const [i, item] of batch.items.entries()) {
    if (
      i === batch.index ||
      item.masks.some((m) =>
        ['x', 'y', 'w', 'h', 'style', 'strength'].every((k) => m[k] === chosen[k]),
      )
    )
      continue;
    appendToItem(item, [
      { ...boundsOf(chosen), style: chosen.style, strength: chosen.strength, label: 'Shared mask' },
    ]);
    changed++;
  }
  syncBatch();
  toast(
    changed
      ? 'Copied to ' +
          changed +
          ' other image' +
          (changed === 1 ? '' : 's') +
          '. Check each placement.'
      : 'This mask is already on every image.',
  );
};
$('batchScan').onclick = () => {
  if (!batch || !hasOCR || drag || busy) return;
  stashBatch();
  analyze('Scanning screenshots', 'Reading images on this device.', async (signal) => {
    const pending = [];
    for (const [n, item] of batch.items.entries()) {
      $('analysisStatus').textContent =
        'Image ' + (n + 1) + ' of ' + batch.items.length + ' · Offline English OCR';
      const result = await findScreenshotBoxes(
        item.el,
        item.el.width,
        item.el.height,
        item.masks,
        signal,
      );
      pending.push(result);
      $('analysisProgress').value = pending.length / batch.items.length;
      await breathe();
      signal.throwIfAborted();
    }
    // No edits until every scan finishes. A cancelled or failed scan leaves the queue intact.
    let count = 0;
    for (const [n, { fresh, partial }] of pending.entries()) {
      const item = batch.items[n];
      if (partial) item.reviewed = null;
      item.scan = partial ? 'partial' : 'scanned';
      count += fresh.length;
      appendToItem(
        item,
        fresh.map(({ kind, ...box }) => ({
          ...box,
          label: scanLabels[kind],
          style,
          strength: 48,
        })),
      );
    }
    openItem(batch.index);
    return count + ' new masks across ' + pending.length + ' images. Review each image.';
  });
};
$('approve').onclick = () => {
  if (!batch || busy || drag) return;
  stashBatch();
  const item = batch.items[batch.index];
  if (!reviewed(item)) {
    if (
      !masks.length &&
      !confirm('This image has no masks. Include its entire visible content in the ZIP?')
    )
      return;
    if (
      masks.some(cosmetic) &&
      !confirm(
        'Blur and mosaic can leave details recognizable. Approve this image with these effects?',
      )
    )
      return;
    item.reviewed = JSON.stringify(masks);
  }
  const next = batch.items.findIndex((x, i) => i > batch.index && !reviewed(x));
  const target = next === -1 ? batch.items.findIndex((x) => !reviewed(x)) : next;
  if (target !== -1) {
    openItem(target);
    $('queue').scrollIntoView({ block: 'nearest' });
  } else {
    syncBatch();
    $('zipBatch').focus();
  }
};
$('zipBatch').onclick = () => {
  if (!batch || drag || busy) return;
  stashBatch();
  if (!batch.items.every(reviewed)) return;
  analyze('Building ZIP', 'Painting each reviewed image.', async (signal) => {
    const pngs = [];
    for (const item of batch.items) {
      signal.throwIfAborted();
      if (!reviewed(item)) throw Error('An image changed. Review it again.');
      const out = canvas(item.el.width, item.el.height);
      const pen = out.getContext('2d', { alpha: false });
      pen.drawImage(item.el, 0, 0);
      cover(pen, item.masks);
      const blob = await new Promise((resolve) => out.toBlob(resolve, 'image/png'));
      out.width = out.height = 1;
      if (!blob) throw Error('PNG export failed. Try a smaller batch.');
      pngs.push(new Uint8Array(await blob.arrayBuffer()));
      $('analysisProgress').value = pngs.length / batch.items.length;
      await breathe();
    }
    signal.throwIfAborted();
    const link = document.createElement('a');
    link.download = 'masktake-images.zip';
    const url = (link.href = URL.createObjectURL(pngArchive(pngs)));
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    return 'ZIP prepared with ' + pngs.length + ' PNG files.';
  });
};
