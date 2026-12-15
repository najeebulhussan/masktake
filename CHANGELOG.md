# Changes

## 0.8.0

- Enable **Follow motion** on up to three masks in Stream. Mix moving and fixed covers, with Blur selected by default.
- Check each incoming frame before sending it to the viewer. A rejected match activates the shield and marks the affected layer for review. Reacquiring a target leaves the viewer hidden until you choose **Show feed**.
- Try **Stream → Try Live Follow** with a fictional moving car. **Test loss** interrupts the visual match to rehearse recovery without sharing a screen.
- Keep the original pixel samples local and outside undo history. The tracker can drift. Rehearse and check the viewer before sharing.

## 0.7.0

- Use Stream to send a masked screen to a separate local window for capture by OBS or a video call. Audio and broadcast destinations stay in the broadcaster.
- Rehearse with an animated fictional screen, monitor the viewer output and choose 720p, 1080p, vertical or source-size video.
- Open behind a standby shield. Show feed locks mask edits. Hide feed or press Esc in either Masktake window to edit in private. Muting the source hides the output and a source resize stops the session.
- Keep Blur as the default and the existing extension permissions. Live output runs independently of the 60-second recorder.

## 0.6.1

- Start with Blur selected for new drawings, the Add button, live recording masks and all editor scans. Pick another style before scanning to use it for new matches.
- Use **Blur all** in video review. Purple timestamps show cosmetic effects, while green checkmarks indicate full opaque coverage of a sampled detection. Repeating a scan skips areas already blurred.
- Use **Use solid masks** to convert unlocked effects to Ink before sharing sensitive details. The extension’s temporary page covers remain opaque.

## 0.6.0

- Scan up to 24 frames of a trimmed video with the local English OCR engine. Try the six-second Dispatch demo with three fictional delivery updates.
- Click timestamps to inspect email, IPv4 and long-number detections. Group nearby repeats, add one fixed Ink mask or cover all remaining locations in a single undoable step.
- Recalculate coverage after edits, including keyframed motion. Show a reminder at export if findings remain uncovered. Blur and Mosaic never count as opaque coverage.
- Reuse a temporary OCR worker within each video scan. Cancellation preserves previous results and masks. Extension permissions are unchanged.
- Add offline checks for real WebM import, decoded export pixels, repeat detections, edit history and narrow screens.

Sampling and OCR can miss sensitive details. Review the entire output before sharing.

## 0.5.0

- Open up to 20 screenshots together, scan them locally and adjust masks per image. Try three fictional support tickets in the batch demo.
- Copy a selected mask to the same relative position across the set. Each image has its own edit history and review state.
- Export reviewed images as a ZIP of numbered, flattened PNGs. Changing a mask clears the affected approval. Original files and their names stay out of the archive.
- Open batch import directly from the Chrome popup. The displayed version now follows the manifest. Permissions are unchanged.
- Add tests for archive structure, pixels, review invalidation, cancellation, partial failures and narrow layouts.

## 0.4.0

- Wait for capture dimensions to settle before showing the preview. A later change still ends recording before any resized frame is drawn.

- A six-second coastal drive demonstrates a moving mask on a fictional car plate. Re-track recomputes 73 positions from image pixels. Original comparison is limited to the synthetic demos.
- Blur and Mosaic have independent strength controls. Use solid masks converts unlocked effects to Ink. OCR continues to create opaque covers.
- Duplicate a motion path, lock a layer, set exact pixel coordinates, zoom the preview up to 400%, adjust preview speed and step through frames at the selected output rate.
- Copy a reviewed PNG in supported browsers. The download remains available if the clipboard is unavailable.
- Added a fourth store screenshot and a sample GIF rendered with the editor.

Blur and mosaic may leave identifying information visible. Choose opaque covers and review the entire export.

## 0.3.0

- Scan still images with a bundled English Tesseract model. Common emails, IPv4 addresses and long numbers become editable, padded masks. Undo the entire scan in one step.
- Track a selected image patch for up to 30 seconds at a time. The tracker stops on ambiguous matches and produces editable keyframes.
- Try a sample screenshot and a moving badge alongside the terminal demo. The hosted demo and full offline downloads include OCR.
- Added Windows and Linux offline checks, a packaged extension with icons and a Chrome Web Store preparation kit. Distribution remains on GitHub.

Verify every export manually. OCR can miss text and the tracker can drift. Recording-time masks remain fixed.

## 0.2.0

- Move or resize a mask at different times in a clip. Keyframes follow the source timeline through trim changes, GIF and WebM exports, and PNG snapshots.
- Turn a short text excerpt into an image with common email addresses, IPv4 addresses and long numbers replaced before drawing.
- Use the optional unpacked Chrome extension to cover matching text in a selected tab as you scroll. Press **Alt + Shift + M** to open it.
- Added tests for motion, text replacement, popup controls and page updates.

Live recording masks remain fixed. Motion is manually keyed in the editor. The text matcher does not perform OCR on screenshots or video. Tested on an isolated Linux desktop with Chrome for Testing 158. Earlier test builds of Chromium may crash when stopping tab capture. Use a current Chrome version and review all exports.

## 0.1.0

Initial offline editor with pre-recording masks, video and image import, trimming, silent WebM, GIF size retries and PNG export.
