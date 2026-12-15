// One worker per scan. Keep the engine warm between sequential video frames.
// The editor terminates this worker on completion, error or cancellation.
let engine, reader;
async function initReader() {
  const compressed = Uint8Array.from(atob(englishModel), (ch) => ch.charCodeAt(0));
  const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
  const model = new Uint8Array(await new Response(stream).arrayBuffer());
  engine = await TesseractCore({ print: () => {}, printErr: () => {} });
  engine.FS.writeFile('/eng.traineddata', model);
  reader = new engine.TessBaseAPI();
  if (reader.Init('/', 'eng', 1) !== 0) throw Error();
  reader.SetPageSegMode(11); // Sparse text, including isolated fields.
}
self.onmessage = async ({ data: { png, width, height } }) => {
  try {
    if (!reader) await initReader();
    engine.FS.writeFile('/input', new Uint8Array(png));
    if (reader.SetImageFile() !== 0) throw Error();
    engine.FS.unlink('/input');
    reader.SetSourceResolution(150);
    if (reader.Recognize(null) !== 0) throw Error();
    const result = detectedBoxes(reader.GetTSVText(0), width, height, privateSpans);
    reader.Clear();
    self.postMessage(result);
  } catch {
    self.postMessage({ error: true });
    self.close();
  }
};
