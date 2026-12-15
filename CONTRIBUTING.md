# Contributing to Masktake

Please use fictional data in bug reports and test clips. Include the browser, OS, input format, steps and expected result. A small synthetic reproduction is more useful than a private screen recording.

## Local development

Edit the files in `src/`, then run `node build.mjs` and `npm test`. Commit the regenerated `Masktake.html` with the source. The build concatenates modules in a fixed order, strips top-level export keywords and embeds the styles and script. Keep the artifact usable by double-clicking it without a server.

| File | Responsibility |
| --- | --- |
| `src/core.js` | Geometry, rendering covers, timing and size retries |
| `src/controls.js` | Precision inputs, preview comparison, layer controls, zoom and demo startup |
| `src/coast.js` | Synthetic coastal drive and its reference plate trajectory |
| `src/tracker.js` | Patch sampling and ambiguity checks |
| `src/motion.js` | Keyframe interpolation in the source clip’s time coordinates |
| `src/privacy.js` | Shared, local text patterns |
| `src/page.js` | Page scanning and highlight lifecycle |
| `extension/` | Chrome manifest, popup and generated editor and page scripts |
| `src/gif.js` | Palette, changed regions and GIF89a LZW compression |
| `src/webm.js` | WebCodecs integration and VP8 container |
| `src/sample.js` | Synthetic example clip |
| `src/video-scan.js`, `src/review.js` | Sampling plan, location grouping, timestamp review and opaque coverage |
| `src/dispatch.js` | Synthetic delivery scene rendered at the editor, thumbnail and output sizes |
| `src/batch.js` | Per-image history, offline scanning, review and flattened export |
| `src/archive.js` | ZIP32 writer with fixed names, CRC32 and stored PNG entries |
| `src/follow.js` | Local patch matching, reference lifetime, movement and shield on loss |
| `src/output.js`, `src/presentation.js` | Shielded live output, rehearsal, frame sizing and elapsed time |
| `src/app.js` | Editor, media import, live capture and output review |
| `src/shell.html`, `src/studio.css` | Accessible controls and responsive layout |

## Verify a change

1. Run `node tests/make-browser-test.mjs` and open `browser-test.html` in Chrome or Edge. The synthetic stream checks audio exclusion, locked masks, a decoded covered pixel and all three exports. Details appear in the developer console.
2. For recording changes, use a **dummy** window with moving content. Start a masked recording, stop, seek the review clip and verify the original covers stay in place. Test cancellation, ending sharing from the browser, and resizing the captured window.
3. For export changes, decode the outputs and check pixels in the covered regions, including the first and last frames. Check narrow and wide layouts. Verify that no external resource is loaded.
4. Keep `npm run check` green. It also checks the tracked build for drift.

Please keep new features usable offline. For a suspected privacy issue, do not post sensitive details in a public issue. Use GitHub private vulnerability reporting if the repository offers it, or request a private contact without including affected material.

## Chrome development

Edit the source files in `src/` or the popup, stylesheet and manifest in `extension/`. The build regenerates `extension/editor.html`, `extension/editor.js` and `extension/page.js`. Keep these files in sync. Reload the unpacked extension after rebuilding. The popup tests use a mock Chrome API. For release testing, use the [manual installation steps](extension/README.md), verify activation on a normal test page and check a restricted page as well.

## Desktop integration tests

The [browser workflow](.github/workflows/browser.yml) runs on pull requests and pushes to main. It creates a disposable virtual display and a fresh Chromium profile. A loopback-only page with fictional data is the capture target. The application is unmodified. The test browser selects the fixture by title, so this check does not test a person interacting with the platform picker.

- The extension test opens the actual popup and checks the rendered pixels after activation, scrolling, text edits, removal and reload. It also opens the packaged editor from a restricted page.
- The media tests use a browser tab at 100% scaling and a separate window at 125%. They sample both a covered region and a visible region in a decoded export.
- The test dependencies and lockfile are under `tests/integration/`. The distributed app and extension contain none of these dependencies.

The hosted desktop job is deliberately isolated. For testing on your own machine, use the interactive instructions above with fictional data.

## Full build and submission assets

Node.js 24 is recommended. Use a fresh checkout. The source editor omits the OCR runtime. Run the following from the repository root for the complete package.

```sh
npm ci --prefix tools/ocr --ignore-scripts
npm ci --prefix tests/integration --ignore-scripts
npm run package
node tests/integration/node_modules/playwright/cli.js install chromium --only-shell
node tests/integration/release.mjs --store
node tests/integration/studio.mjs --store
python tools/archives.py
```

The packaging script embeds Tesseract and the compressed English model in the standalone HTML, and creates a separate local worker inside the extension ZIP. The editor does not download assets at scan time. The packaged extension allows WebAssembly for that worker. Keep the OCR dependencies pinned and update the notices when changing them.

The offline test runs in an isolated browser. Live output tests check that the viewer opens shielded, stays hidden through edits and receives moving composited frames. A second video consumer checks the masked pixels. Three moving patterns exercise the capture reader and check that a rejected frame never reaches the viewer. Tests cover the car rehearsal, lost references, manual recovery, source mute, resize, output closure and reopening. The isolated desktop job also exercises a real selected test tab. Use fictional data and keep all tests off public streaming services. It checks cancellation, OCR results, exported PNG pixels, motion keyframes, video OCR timestamps, coverage invalidation, decoded WebM pixels, reimport and narrow layouts. Store materials are generated from the common editor and the project’s branded artwork. No step submits anything to the Chrome Web Store.

The offline release test also scans three example tickets, verifies edit and approval state, inspects both ZIPs, decodes their PNGs, checks covered pixels and tests a failed import.

The release pipeline packages files with read-only repository permissions. Only the job that attaches the verified archives to an existing GitHub release can write repository contents. The Pages job deploys the built site on main.
