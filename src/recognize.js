// One job per isolated worker. The model and engine are packaged at build time.
// No pixel data, recognized strings or log messages are sent to the network.
self.onmessage = async ({ data: { png, width, height } }) => {
  try {
    const compressed = Uint8Array.from(atob(englishModel), (ch) => ch.charCodeAt(0));
    const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
    const model = new Uint8Array(await new Response(stream).arrayBuffer());
    const core = await TesseractCore({ print: () => {}, printErr: () => {} });
    core.FS.writeFile('/eng.traineddata', model);
    core.FS.writeFile('/input', new Uint8Array(png));
    const api = new core.TessBaseAPI();
    if (api.Init('/', 'eng', 1) !== 0) throw Error();
    api.SetPageSegMode(11); // Sparse text, including isolated fields in screenshots.
    if (api.SetImageFile() !== 0) throw Error();
    api.SetSourceResolution(150);
    if (api.Recognize(null) !== 0) throw Error();
    const result = detectedBoxes(api.GetTSVText(0), width, height, privateSpans);
    api.End();
    core.destroy(api);
    self.postMessage(result);
  } catch {
    self.postMessage({ error: true });
  }
  self.close();
};
