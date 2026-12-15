// Only full release bundles include an OCR model. The small source build runs
// the same tracker and editor without asking the network for missing files.
const hasOCR = !!document.querySelector('#ocrWorker,meta[name="packaged-ocr"]');
let analysis = null;
function abortAnalysis() {
  analysis?.abort();
  $('analysisStatus').textContent = 'Stopping…';
}
$('abortAnalysis').onclick = abortAnalysis;
$('analysis').oncancel = (event) => {
  event.preventDefault();
  abortAnalysis();
};
async function analyze(title, status, action) {
  if (live || drag || busy || document.querySelector('dialog[open]')) return;
  pause();
  busy = true;
  analysis = new AbortController();
  const signal = analysis.signal;
  $('analysisTitle').textContent = title;
  $('analysisStatus').textContent = status;
  $('analysisProgress').removeAttribute('value');
  $('analysis').showModal();
  try {
    await breathe();
    signal.throwIfAborted();
    const report = await action(signal);
    if (!signal.aborted) toast(report);
  } catch (err) {
    toast(signal.aborted ? 'Cancelled. Your masks are unchanged.' : err.message);
  } finally {
    analysis = null;
    busy = false;
    $('analysis').close();
    refresh();
  }
}
function openTextReader(signal) {
  const inline = $('ocrWorker');
  const url = inline
    ? URL.createObjectURL(new Blob([inline.textContent], { type: 'text/javascript' }))
    : 'recognize.js';
  let worker;
  try {
    worker = new Worker(url);
  } catch {
    if (inline) URL.revokeObjectURL(url);
    throw Error('Cannot start local OCR. Draw masks manually.');
  }
  return {
    close() {
      worker.terminate();
      if (inline) URL.revokeObjectURL(url);
    },
    scan(png, width, height) {
      return new Promise((resolve, reject) => {
        let timer;
        function finish(result) {
          clearTimeout(timer);
          signal.removeEventListener('abort', cancel);
          worker.onmessage = worker.onerror = worker.onmessageerror = null;
          if (!result?.boxes)
            reject(Error('Scan unavailable. Draw masks manually or try a smaller image.'));
          else resolve(result);
        }
        const cancel = () => finish(null);
        if (signal.aborted) return cancel();
        signal.addEventListener('abort', cancel, { once: true });
        timer = setTimeout(cancel, 60000);
        worker.onerror = worker.onmessageerror = cancel;
        worker.onmessage = (event) => finish(event.data);
        try {
          worker.postMessage({ png, width, height }, [png]);
        } catch {
          cancel();
        }
      });
    },
  };
}
const scanLabels = { email: 'Email', ip: 'IP address', number: 'Number' };
async function findScreenshotBoxes(image, w, h, existing, signal, videoReader = null) {
  signal.throwIfAborted();
  const maxEdge = videoReader ? 1440 : 2400;
  const scale = Math.min(2, maxEdge / Math.max(w, h));
  const width = Math.max(1, Math.round(w * scale)),
    height = Math.max(1, Math.round(h * scale));
  const sheet = canvas(width, height);
  const pen = sheet.getContext('2d');
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, width, height);
  pen.drawImage(image, 0, 0, width, height);
  const blob = await new Promise((resolve) => sheet.toBlob(resolve, 'image/png'));
  if (!blob) throw Error('Cannot read this image.');
  signal.throwIfAborted();
  const reader = videoReader || openTextReader(signal);
  let boxes, partial;
  try {
    ({ boxes, partial } = await reader.scan(await blob.arrayBuffer(), width, height));
  } finally {
    if (!videoReader) reader.close();
  }
  signal.throwIfAborted();

  const fresh = boxes.filter(
    (b) =>
      !existing.some(
        (m) =>
          !cosmetic(m) &&
          m.x <= b.x &&
          m.y <= b.y &&
          m.x + m.w >= b.x + b.w &&
          m.y + m.h >= b.y + b.h,
      ),
  );
  return { boxes, fresh, partial };
}
$('scan').onclick = () => {
  if (!hasOCR || src.duration) return;
  analyze(
    'Scanning this screenshot',
    'Looking for common patterns on this device. The English OCR model can miss text.',
    async (signal) => {
      const { fresh, partial, boxes } = await findScreenshotBoxes(
        src.el,
        src.w,
        src.h,
        masks,
        signal,
      );
      if (batch) {
        if (partial) resetReview();
        batch.items[batch.index].scan = partial ? 'partial' : 'scanned';
      }
      if (fresh.length) {
        remember();
        const first = masks.length;
        for (const { kind, ...box } of fresh) {
          newMask(box);
          if (cosmetic(masks[selected])) masks[selected].style = 'stripe';
          masks[selected].name = scanLabels[kind] + ' · ' + serial;
        }
        selected = first;
      }
      return (
        (partial ? 'Scan limited to 100 matches. ' : '') +
        (fresh.length
          ? fresh.length + ' masks added.'
          : boxes.length
            ? 'Matches already covered.'
            : 'No matches detected.') +
        ' Check for missed text before sharing.'
      );
    },
  );
};

function luminance(ctx) {
  const { width, height } = ctx.canvas;
  const pixels = ctx.getImageData(0, 0, width, height).data;
  const mono = new Uint8Array(width * height);
  for (let i = 0, j = 0; i < mono.length; i++, j += 4)
    mono[i] = (pixels[j] * 77 + pixels[j + 1] * 150 + pixels[j + 2] * 29) >> 8;
  return mono;
}
async function trackMask(signal) {
  const original = masks[selected];
  const retrack = original.demoPlate && src.demo === 'car' && from === 0 && to === src.duration;
  const mask = retrack ? { ...original, ...plateAt(0), keys: [] } : original;
  const begin = retrack ? 0 : milliseconds(time);
  const nextKey = mask.keys?.find((k) => k.ms > begin);
  const end = Math.min(milliseconds(to), nextKey?.ms ?? Infinity, begin + 30000);
  if (end - begin < 40) throw Error('Move earlier in the clip or choose a longer gap.');
  const [width, height] = fit(src.w, src.h, 720);
  const surface = canvas(width, height);
  const pen = surface.getContext('2d', { willReadFrequently: true });
  // Use a separate decoder so cancellation leaves the visible frame intact.
  const copy = src.video ? player() : null;
  async function read(ms) {
    signal.throwIfAborted();
    if (copy) {
      await frameAt(copy, ms / 1000);
      if (copy.videoWidth !== src.w || copy.videoHeight !== src.h)
        throw Error('Frame size changed. Use manual keyframes.');
      pen.drawImage(copy, 0, 0, width, height);
    } else src.scene(pen, ms / 1000);
    return luminance(pen);
  }
  try {
    if (copy) await ready(copy, 'loadeddata', () => (copy.src = src.url));
    const initial = boundsOf(posed(mask, begin / 1000));
    const seed = seedTracker(await read(begin), width, height, initial);
    if (!seed) throw Error('Select a larger area with distinct edges or use manual keyframes.');
    const points = [{ ms: begin, ...initial }];
    const steps = Math.ceil(((end - begin) * 12) / 1000);
    let lost = false;
    for (let i = 1; i <= steps; i++) {
      const ms = Math.round(begin + ((end - begin) * i) / steps);
      if (ms === nextKey?.ms) break;
      const box = followPatch(seed, await read(ms));
      if (!box) {
        lost = true;
        break;
      }
      points.push({ ms, ...box });
      $('analysisProgress').value = i / steps;
      if (i % 3 === 0) await breathe();
    }
    signal.throwIfAborted();
    if (points.length < 2)
      throw Error('No reliable match. Try a distinct object with some padding.');
    if (retrack && lost) throw Error('Lost the plate. Kept the previous path.');
    const rest = (mask.keys || []).filter((k) => k.ms !== begin);
    remember();
    masks[selected] = { ...mask, keys: [...rest, ...points].sort((a, b) => a.ms - b.ms) };
    const last = points.at(-1).ms / 1000;
    if (lost || (end < milliseconds(to) && end !== nextKey?.ms)) {
      seek(last);
      return (
        (lost ? 'Lost the target' : 'Reached the 30-second limit') +
        ' at ' +
        clock(last) +
        '. Correct the path here and check the remaining clip.'
      );
    }
    if (retrack) seek(0);
    return 'Added ' + points.length + ' points. Play the clip and correct any missed frames.';
  } finally {
    if (copy) {
      copy.removeAttribute('src');
      copy.load();
    }
  }
}
$('track').onclick = () => {
  stopComparing();
  if (masks[selected] && !masks[selected].locked && src.duration)
    analyze(
      'Tracking forward',
      'Following the selected area up to the next keyframe, trim end or 30 seconds.',
      trackMask,
    );
};
