# Masktake

**Cover private details before you share a screen recording or screenshot.** Scan a screenshot, track a moving detail or mask a tab while you record. Export a GIF, PNG or silent WebM. The offline editor runs in a single HTML file.

[**Try the interactive demo**](https://najeebulhussan.github.io/masktake/) · [Latest release](https://github.com/najeebulhussan/masktake/releases/latest)

[**Download offline editor**](https://github.com/najeebulhussan/masktake/releases/latest/download/Masktake.html) · [Download Chrome extension](https://github.com/najeebulhussan/masktake/releases/latest/download/Masktake-Chrome.zip) · [Installation](extension/README.md) · [How it handles your data](PRIVACY.md) · [Contribute](CONTRIBUTING.md)

![A cursor draws a striped privacy mask across a fictional email in a terminal, then moves to Export GIF](docs/demo.gif)

The standalone editor runs without an account, server or installation. It opens with a six-second example. Try moving a mask, trimming the timeline and exporting the GIF before you give it screen access.

## Try it in a minute

| Open a demo | Try this | What to check |
| --- | --- | --- |
| Screenshot | Select **Scan text** and then **Export PNG** | The three sample fields are covered. Undo removes the suggested masks together. |
| Moving badge | Select **Track forward** and press Play | The cover follows the badge. Seek and adjust points if needed. |
| Terminal | Select **Export GIF** | The email and sample token are hidden in the downloaded animation. |

### New in 0.3.0

**Offline screenshot OCR.** The release downloads and live demo include a local English Tesseract model. Paste or import a still image to scan for common emails, IPv4 addresses and long numbers. New masks appear as editable layers. Scans stop at 100 matches. The matcher can miss information, including names and credentials.

**Track forward.** Place a mask around a distinctive part of an object, leaving some extra space. Start tracking at the current playhead. The tracker samples up to 12 positions per second, stopping at the next existing keyframe, the trim end or 30 seconds. It follows translation only. Fast movement, repeated patterns, resizing and occlusion may break the match. Correct the path manually and check the entire export. Live masks stay fixed.

### Other tools

**Move a mask with the video.** In the editor, select a mask and click **Set keyframe**. Seek to a different time and reposition or resize the mask. Masktake joins those positions with straight-line motion. Add points at turns and stops. Use the previous and next controls to review keyframes or **Make fixed** to keep one position.

**Turn a log into an image.** Select **Text**, paste a short excerpt and verify the replacements. Common emails, IPv4 addresses and long numbers are replaced before drawing. Choose **Create image** and use additional masks for any remaining personal data. This tool works on pasted text. For a screenshot, use **Scan text**.

**Cover text as a page scrolls.** The [optional Chrome extension](extension/README.md) highlights matches in the active tab. It runs on request. Underlying page text can still be selected or copied. Open it with **Alt + Shift + M** after installation.

## Make your first clip

1. Save [Masktake.html](https://github.com/najeebulhussan/masktake/releases/latest/download/Masktake.html) and open it in **desktop Chrome or Edge**.
2. Click **Record screen**, choose a window or tab, then return to Masktake. The picker starts a local preview. Recording starts separately.
3. Drag over each private area. Leave a margin around text. Pick ink, stripes or paper. All three paint an opaque base.
4. Click **Start recording**, reproduce the bug, then click **Stop recording**. Live masks are baked into this clip. You can add more covers during review.
5. Drag the timeline handles to trim. Choose an output, review it from beginning to end, then **Save file**.

Already recorded? Drop a video into the editor. You can also paste a screenshot or import a still PNG, JPEG or WebP. The original file stays unchanged.

> [!IMPORTANT]
> Live recording masks stay in fixed positions. Generated keyframes need review. Scrolling, layout changes, notifications or moving windows can expose content elsewhere. Use test accounts and dummy values where possible. Check the full output before sharing it.

## Pick an output

| Format | Use it for | Limits |
| --- | --- | --- |
| GIF | A looping README demo or bug report | Up to 30 seconds. **Fit under 10 MB** retries at a smaller size and lower frame rate if needed. |
| WebM | A longer walkthrough | VP8, silent, up to 120 seconds per export. Live recording stops at 60 seconds. |
| PNG | A screenshot of the current frame | Flattened covers without editor handles. |

The GIF option targets [GitHub's attachment limit](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/attaching-files). If the lowest settings still exceed the budget, the editor asks you to shorten the clip. Maximum output edge is 1920 pixels. Video imports depend on the codecs your browser can decode.

## Keyboard shortcuts

| Action | Shortcut |
| --- | --- |
| Play or pause with the preview focused | Space |
| Move a selected mask | Arrow keys |
| Resize from the lower-right corner | Shift + arrow keys |
| Remove a selected mask | Delete or Backspace |
| Undo / redo mask edits | Ctrl or ⌘ + Z / Shift + Ctrl or ⌘ + Z |
| Trim in 0.1-second steps | Focus a trim handle and press ← or → |

## How the recording works

The browser gives the editor a video stream. Each frame is drawn onto a canvas, covered, then passed to the VP8 encoder. The raw screen stream is never passed to the encoder. A change in captured frame dimensions ends the take. The program requests no audio, makes no network requests and has no analytics. [Details and limitations](PRIVACY.md).

The GIF writer builds its palette from the first **covered** output frame and compresses changed rectangles with LZW. This works particularly well for editors and terminals. Camera footage and colorful scene changes can show banding.

## Build and test

For the complete editor, use the release download. The small HTML file in the source tree omits the OCR engine. To change the editor and run unit tests, use Node.js 20 or later.

```sh
node build.mjs
npm test
node tests/make-browser-test.mjs
```

Open the generated `browser-test.html` in desktop Chrome or Edge for the synthetic recording tests. The tab title reports PASS or FAIL. The test page runs the extension’s highlighting code on synthetic text and checks how it handles scrolling and edits. The suite supplies a generated canvas stream and requires no real screen access.

For the full offline HTML, extension and demo, use Node.js 24 and the pinned build dependencies.

```sh
npm ci --prefix tools/ocr --ignore-scripts
npm run package
```

Open `dist/Masktake.html` or load `dist/extension`. See [development instructions](CONTRIBUTING.md) for release tests. The local model and runtime add about 8 MB. Original Masktake code is MIT licensed. The full builds include third-party notices for Tesseract and English model data.

## Where help would make a difference

- Add keyboard-only placement for a new mask at an exact pixel coordinate.
- Test the screen picker with multiple displays and different display scaling.
- Improve GIF color handling for light-to-dark transitions using only covered pixels.

[Contribution notes](CONTRIBUTING.md) · [MIT license](LICENSE)
