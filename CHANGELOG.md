# Changes

## 0.2.0

- Move or resize a mask at different times in a clip. Keyframes follow the source timeline through trim changes, GIF and WebM exports, and PNG snapshots.
- Turn a short text excerpt into an image with common email addresses, IPv4 addresses and long numbers replaced before drawing.
- Use the optional unpacked Chrome extension to cover matching text in a selected tab as you scroll. Press **Alt + Shift + M** to open it.
- Added tests for motion, text replacement, popup controls and page updates.

Live recording masks remain fixed. Motion is manually keyed in the editor. The text matcher does not perform OCR on screenshots or video. Tested on an isolated Linux desktop with Chrome for Testing 158. Earlier test builds of Chromium may crash when stopping tab capture. Use a current Chrome version and review all exports.

## 0.1.0

Initial offline editor with pre-recording masks, video and image import, trimming, silent WebM, GIF size retries and PNG export.
