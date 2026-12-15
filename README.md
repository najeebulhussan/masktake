# Masktake

**Blur a moving detail on a live screen, in a recording or on a screenshot.** Share a separate masked window in OBS or a video call. Try the built-in examples without giving the editor screen access. The full editor runs offline in a single HTML file.

[**Try Live Follow**](https://najeebulhussan.github.io/masktake/#follow) · [**Try live output**](https://najeebulhussan.github.io/masktake/#stream) · [**Try video scan**](https://najeebulhussan.github.io/masktake/#scan) · [**Try batch review**](https://najeebulhussan.github.io/masktake/#batch) · [**Try the interactive demo**](https://najeebulhussan.github.io/masktake/) · [Latest release](https://github.com/najeebulhussan/masktake/releases/latest)

[**Download offline editor**](https://github.com/najeebulhussan/masktake/releases/latest/download/Masktake.html) · [Download Chrome extension](https://github.com/najeebulhussan/masktake/releases/latest/download/Masktake-Chrome.zip) · [Installation](extension/README.md) · [How it handles your data](PRIVACY.md) · [Contribute](CONTRIBUTING.md)

[![A blurred plate follows a moving orange car along a coastal road. Six-second GIF exported with Masktake.](https://najeebulhussan.github.io/masktake/moving-car.gif)](https://najeebulhussan.github.io/masktake/#car)

[**Try the moving car**](https://najeebulhussan.github.io/masktake/#car) · [Scan a screenshot](https://najeebulhussan.github.io/masktake/#screenshot) · [Practice tracking](https://najeebulhussan.github.io/masktake/#badge) · [Terminal demo](https://najeebulhussan.github.io/masktake/#terminal)

The standalone editor runs without an account, server or installation. The six-second car scene plays once unless reduced motion is enabled. It starts with a prepared mask path. Choose **Re-track** to recompute the path from the actual image frames.

## Try it in a minute

| Open a demo | Try this | What to check |
| --- | --- | --- |
| [Live Follow](https://najeebulhussan.github.io/masktake/#follow) | **Open output** → **Show feed** → **Test loss** | The blur follows the plate. When the plate disappears, the viewer returns to standby. |
| [Live output](https://najeebulhussan.github.io/masktake/#stream) | **Open output** → **Show feed** → **Esc** | Watch the separate window switch between the shield and the edited feed. Rehearsal uses fictional data. |
| [Video scan](https://najeebulhussan.github.io/masktake/#scan) | Choose **Scan video**, click a timestamp, then **Blur all** | Check all three delivery updates, undo the covers and try masking one location with **+**. |
| [Batch review](https://najeebulhussan.github.io/masktake/#batch) | Click **Scan all**, inspect each sample, approve the set and download the ZIP | The three tickets have different contact details. Check every field, including anything OCR missed. |
| Moving car | Toggle **Original** and **Show edits**, then choose **Re-track** | Check the fictional plate at half speed. Change the blur strength or select **Use solid masks**. |
| Screenshot | Select **Scan text** and then **Export PNG** | The three sample fields are blurred. Undo removes the suggested masks together. |
| Moving badge | Select **Track forward** and press Play | The cover follows the badge. Seek and adjust points if needed. |
| Terminal | Select **Export GIF** | The email and sample token are hidden in the downloaded animation. |

## Live Follow

[**Try the live car demo**](https://najeebulhussan.github.io/masktake/#follow) or choose **Stream → Try Live Follow**. The car starts with a blur over its fictional license plate. Only the starting position is supplied. The tracker finds the plate in each new frame on your device.

[![Live Follow tracking the plate of an orange car. The editor has a tracking guide and the viewer has only the blurred video.](docs/live-follow.png)](https://najeebulhussan.github.io/masktake/#follow)

**Test the shield.** Open the output, choose **Show feed**, then **Test loss**. The demo briefly blocks the camera view and holds the car still for recovery. Check that the viewer switches to standby. Choose **Reacquire** to restart tracking. The viewer stays hidden until you choose **Show feed** again.

**On your own screen**

1. Choose **Stream → Choose source**. Keep the detail still while you draw a rectangle around it. Include distinctive edges and a little space on all sides.
2. Select **Follow motion** below the preview. Repeat for up to three independent targets. Other masks stay fixed. Blur is the default. Use an opaque style for sensitive details.
3. Move the target slowly and check the editor guide. It appears only in the editor. Follow the [output setup](#live-output-for-obs-and-video-calls) to share the viewer window.
4. If a match fails, the output switches to the shield before that frame is sent. Select each layer marked **Check**, move or resize the mask if needed and choose **Reacquire**. To keep a mask in one place, choose **Make fixed**. Verify all positions before showing the feed.

The tracker compares nearby pixels with the original sample. It can follow changes in position at a similar size. Fast jumps, low contrast, repeated patterns, rotation, resizing and obstructions can cause a missed or incorrect match. An incorrect match can expose the target without triggering the shield. Repositioning a followed mask, restoring edit history or losing the source signal requires a new check. Use fictional data when possible. Live Follow works in **Stream**. **Record screen** keeps masks fixed during capture.

## Live output for OBS and video calls

[Rehearse with a fictional dispatch screen](https://najeebulhussan.github.io/masktake/#stream). Press **Open output**, allow the pop-up if asked, then choose **Show feed** in the editor. Watch the second window and press **Esc** in either Masktake window to hide it behind a standby screen. End the rehearsal before selecting a real source.

[![Masktake live rehearsal with three blurred fields, the viewer monitor and Hide feed control](docs/live-output.png)](https://najeebulhussan.github.io/masktake/#stream)

1. In desktop Chrome or Edge, choose **Stream → Choose source**. Pick the narrowest tab or window you can. The editor preview contains your source, including any areas you have yet to mask.
2. Draw masks and optionally turn on [Live Follow](#live-follow). Blur is the default. For sensitive content use Ink, Paper or Stripe. Choose a canvas and a shield, then **Open output**. The new **Masktake Output** window starts with the shield on.
3. In OBS, add a [Window Capture source](https://obsproject.com/kb/window-capture-sources) targeting **Masktake Output**. On Windows set **Window Match Priority** to **Window title must match**. Crop browser borders if needed. For a video call, share only that window. Keep the editor, source and desktop out of the broadcast.
4. Check the shield in your broadcaster preview, then click **Show feed** in Masktake. Check the edited feed before starting your broadcast. Configure audio and start streaming in OBS. **Feed live** means the local output window is showing edited video. Masktake has no platform login, stream key or direct RTMP connection.
5. Choose **Hide feed** or press **Esc** with either Masktake window focused before moving content or editing masks. The output switches to **Be right back** or black. The source continues in the editor. Recheck the masks and explicitly resume.
6. Stop your broadcast or window share first, then select **End session**. Ending the Masktake session closes the viewer window and stops source capture. It cannot stop a separate broadcasting service.

Output canvases support 1280 × 720, 1920 × 1080, vertical 720 × 1280 and the editor source size up to a 1920-pixel edge. The frame fits inside the canvas with black bars when proportions differ. The window size, device scale and broadcaster determine the actual captured resolution. Double-click the viewer for full screen. Exiting full screen activates the shield. Keep both windows open and test the result on your device. Minimizing windows or browser throttling can freeze video.

> [!IMPORTANT]
> Live output has no recording timer or saved replay. Only masks with Follow motion enabled can move. Scrolling, notifications or layout changes can reveal details. Live output does not scan text. The shield cannot recall frames already sent, hide the broadcaster’s other sources or mute its audio. Rehearse with fake data first.

## Scan a recording

The fictional [Dispatch demo](https://najeebulhussan.github.io/masktake/#scan) flashes a recipient email, a check-in IP address and a parcel number in different parts of a six-second recording. The editor finds them by reading the pixels on your device. Try it without sharing your screen.

[![The Dispatch example with one field blurred and timestamped findings for an email, IP address and parcel number.](docs/video-scan.png)](https://najeebulhussan.github.io/masktake/#scan)

1. Open the demo, import a video or finish a recording. Set the trim handles to the part you want to check. Use the hosted editor or a full release download.
2. Select **Scan video**. The default target is one frame per second. Choose ½ fps for a quick pass or 2 fps for closer spacing. The editor distributes up to 24 samples evenly across the trim. On longer clips, narrow the trim and scan again.
3. Select an amber time to jump to a finding. **+** applies the selected style to one location. **Blur all** blurs the remaining locations in one undoable step. Purple timestamps indicate visual effects. Only a fully opaque mask at that time gets a green checkmark. Choose **Ink** before applying masks for **Cover all**, or select **Use solid masks** to convert unlocked effects to Ink.
4. Check the entire export. The masks stay in place for the whole clip. If the text moves, adjust the layers, add keyframes or use **Track forward**. **Clear** and trim changes remove findings and keep your layers. Reset the trim before exporting if you want the entire recording.

English OCR can miss details, including text between samples, names, passwords and small or low-contrast characters. Each frame can return up to 100 matches. The review shows at most 100 distinct locations. A partial scan or zero findings still needs manual review.

## Batch screenshot review

[![Masktake showing a shipping ticket with three covered fields, one approved image and two waiting for review](docs/batch-review.png)](https://najeebulhussan.github.io/masktake/#batch)

Prepare multiple screenshots for a bug report, tutorial or support case without uploading them. [Try three fictional tickets](https://najeebulhussan.github.io/masktake/#batch).

1. Select **Batch → Choose images** or drop multiple PNG, JPEG or WebP images into the editor. The Chrome popup has a **Batch screenshots** shortcut.
2. Choose **Scan all** in the full build. The local English OCR model looks for common emails, IPv4 addresses and long numbers. You can also draw covers manually. A cancelled batch scan applies no new masks.
3. To cover the same area on every screenshot, select a mask and choose **Copy this mask to all images**. It uses relative coordinates. Check the placement on each layout. Each image has its own undo and redo history.
4. Inspect each image, use opaque covers for private details and choose **Approve and next**. Changing a mask clears that image’s approval. An image with no masks or a cosmetic effect requires a separate confirmation.
5. **Download ZIP** becomes available after all images are reviewed. It contains flattened, numbered PNGs such as `masktake-01.png`. Source files, original names, layer names and edit history stay out of the archive. Inspect the files before sharing them.

**Batch limits.** Up to 20 images, 64 MB of source files and 32 megapixels combined after resizing. The editor scales the long edge to at most 1920 pixels, uses a white background for transparency and treats each input as a still image. Split larger sets. Closing or replacing the batch discards its in-memory edits.

## Editing a single image or video

**Blur is the default.** New projects start with Blur selected. Drawing, Add, Scan text, Scan all and video scan actions use the current style. Choose Ink, Stripe, Paper or Mosaic to switch. Select an existing layer to edit it and reuse its style. Set the intensity of Blur and Mosaic independently for each layer. The effects are rendered into PNG, GIF and WebM files. They also work on fixed masks in live recordings.

> [!WARNING]
> Blur and Mosaic can leave information recognizable. For private text, credentials or identifying details, choose Ink, Stripe or Paper. **Use solid masks** converts unlocked cosmetic effects to Ink. Locked effects and pixels already baked into a recording are unaffected.

**Precise editing.** Use **Size** to enter X, Y, width and height in editor pixels. Choose **Duplicate** to copy an entire motion path or **Lock** to prevent edits. Set preview zoom up to 400% and scroll to inspect details. Zoom and playback speed do not affect output dimensions or speed.

**Faster review.** Step through the clip at the selected output frame rate, slow playback to ¼× or speed it up to 2×. After reviewing a PNG, use **Copy PNG** in supported browsers or save it to disk. Original comparison is available for the fictional samples only.

### Detection and tracking

**Offline screenshot OCR.** The release downloads and live demo include a local English Tesseract model. Paste or import a still image to scan for common emails, IPv4 addresses and long numbers. New masks appear as editable layers. Scans stop at 100 matches. The matcher can miss information, including names and credentials.

**Track forward.** Place a mask around a distinctive part of an object, leaving some extra space. Start tracking at the current playhead. The tracker samples up to 12 positions per second, stopping at the next existing keyframe, the trim end or 30 seconds. It follows translation only. Fast movement, repeated patterns, resizing and occlusion may break the match. Correct the path manually and check the entire export. Masks stay fixed during recording. For a live presentation, use [Live Follow](#live-follow).

### Other tools

**Move a mask with the video.** In the editor, select a mask and click **Set keyframe**. Seek to a different time and reposition or resize the mask. Masktake joins those positions with straight-line motion. Add points at turns and stops. Use the previous and next controls to review keyframes or **Make fixed** to keep one position.

**Turn a log into an image.** Select **Text**, paste a short excerpt and verify the replacements. Common emails, IPv4 addresses and long numbers are replaced before drawing. Choose **Create image** and use additional masks for any remaining personal data. This tool works on pasted text. For a screenshot, use **Scan text**.

**Cover text as a page scrolls.** The [optional Chrome extension](extension/README.md) highlights matches in the active tab. It runs on request. Underlying page text can still be selected or copied. Open it with **Alt + Shift + M** after installation.

## Make your first clip

1. Save [Masktake.html](https://github.com/najeebulhussan/masktake/releases/latest/download/Masktake.html) and open it in **desktop Chrome or Edge**.
2. Click **Record screen**, choose a window or tab, then return to Masktake. The picker starts a local preview. Recording starts separately.
3. Drag over each private area. Leave a margin around text. The default is Blur. Choose Ink, Stripe or Paper for an opaque cover before recording sensitive content.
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

The GIF option targets [GitHub's attachment limit](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/attaching-files). If the lowest settings still exceed the budget, the editor asks you to shorten the clip. Maximum output edge is 1920 pixels. Video imports depend on the codecs your browser can decode. Batch mode has its own ZIP export with one PNG per reviewed image.

## Keyboard shortcuts

| Action | Shortcut |
| --- | --- |
| Hide the feed in either Masktake window | Esc |
| Play or pause with the preview focused | Space |
| Move a selected mask | Arrow keys |
| Resize from the lower-right corner | Shift + arrow keys |
| Remove a selected mask | Delete or Backspace |
| Duplicate the selected mask | Ctrl or ⌘ + D |
| Step backward / forward | Comma / period |
| Undo / redo mask edits | Ctrl or ⌘ + Z / Shift + Ctrl or ⌘ + Z |
| Trim in 0.1-second steps | Focus a trim handle and press ← or → |

## How the recording works

The browser gives the editor a video stream. Each frame is drawn onto a canvas, composited with your chosen layers, then passed to the VP8 encoder. When a blur overlaps an opaque mask, the opaque mask is painted before sampling and again on top. The encoder reads the composited canvas. Uncovered regions remain visible. A change in captured frame dimensions ends the take. The program requests no audio, makes no network requests and has no analytics. [Details and limitations](PRIVACY.md).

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

- Test the tracker against occlusion and quick direction changes with synthetic clips.
- Test the screen picker with multiple displays and different display scaling.
- Improve GIF color handling for light-to-dark transitions using only covered pixels.

[Contribution notes](CONTRIBUTING.md) · [MIT license](LICENSE)
