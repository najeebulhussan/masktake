# Contributing to Masktake

Please use fictional data in bug reports and test clips. Include the browser, OS, input format, steps and expected result. A small synthetic reproduction is more useful than a private screen recording.

## Local development

Edit the files in `src/`, then run `node build.mjs` and `npm test`. Commit the regenerated `Masktake.html` with the source. The build concatenates modules in a fixed order, strips top-level export keywords and embeds the styles and script. Keep the artifact usable by double-clicking it without a server.

| File | Responsibility |
| --- | --- |
| `src/core.js` | Geometry, rendering covers, timing and size retries |
| `src/gif.js` | Palette, changed regions and GIF89a LZW compression |
| `src/webm.js` | WebCodecs integration and VP8 container |
| `src/sample.js` | Synthetic example clip |
| `src/app.js` | Editor, media import, live capture and output review |
| `src/shell.html`, `src/studio.css` | Accessible controls and responsive layout |

## Verify a change

1. Run `node tests/make-browser-test.mjs` and open `browser-test.html` in Chrome or Edge. The synthetic stream checks audio exclusion, locked masks, a decoded covered pixel and all three exports. Details appear in the developer console.
2. For recording changes, use a **dummy** window with moving content. Start a masked recording, stop, seek the review clip and verify the original covers stay in place. Test cancellation, ending sharing from the browser, and resizing the captured window.
3. For export changes, decode the outputs and check pixels in the covered regions, including the first and last frames. Check narrow and wide layouts. Verify that no external resource is loaded.
4. Keep `npm run check` green. It also checks the tracked build for drift.

Please keep new features usable offline. For a suspected privacy issue, do not post sensitive details in a public issue. Use GitHub private vulnerability reporting if the repository offers it, or request a private contact without including affected material.
