# Masktake · Chrome Web Store submission kit

This kit is for a future submission. The extension is currently distributed through GitHub. Upload only **Masktake-Chrome.zip** as the extension package. The other files are listing materials.

## Listing copy

**Name**
Masktake

**Short description**
Cover common private text in your current tab and open the offline Masktake recorder.

**Category**
Productivity. Choose the Developer Tools subcategory if offered.

**Language**
English

**Detailed description**

Cover private details before sharing a bug report, tutorial or screen recording. Masktake works on your device and includes a local editor.

Open Masktake on a web page and select “Mask this tab” to cover common email addresses, IPv4 addresses and long numbers. The extension updates its covers as the page changes. Select “Remove page masks” or reload the page to clear them.

Open the editor to import a screenshot, edit a video or record a tab or window. New masks start with adjustable blur. Choose an opaque style for private information. You can draw covers, apply mosaic, scan a still screenshot for common text patterns, or track a selected detail in a clip. You can adjust the resulting masks and keyframes before exporting a PNG, GIF or silent WebM.

Choose Batch screenshots to check up to 20 still images. Scan the set locally, apply a recurring cover at the same relative position and review each image before saving a ZIP of numbered PNGs.

In the video editor, choose Scan video to check up to 24 frames of the trimmed selection on your device. Jump to a timestamp and add fixed Ink masks for individual locations or the whole set. Review every frame before sharing. Text may appear between samples.

Use Stream to present a masked screen to OBS or a video call through a separate local output window. The window starts with a standby screen. Hide the feed before editing. Configure sound and publishing in your broadcaster. Choose Follow motion to track up to three distinctive details locally. A rejected match hides the output until you check the target and resume. Tracking can drift.

Try all eight built-in examples without granting screen access. No account, cloud OCR or subscription is required.

Check the entire export before sharing. Use opaque masks for sensitive details. Blur and mosaic can leave information recognizable. Page covers affect appearance only. Original text can still be copied. Matches may be missed and moving covers can drift. Live recording masks stay in fixed positions. The extension skips form fields, embedded frames and browser settings pages.

**Homepage**
https://najeebulhussan.github.io/masktake/

**Support**
https://github.com/najeebulhussan/masktake/issues

**Privacy policy**
https://najeebulhussan.github.io/masktake/privacy.txt

## Privacy and permissions for reviewer verification

**Single purpose**
Help users cover private details in screenshots, recordings and live screen presentations before sharing them.

**activeTab**
On a user action, access the active page to add or remove temporary visual covers. No ongoing access to all sites is requested.

**scripting**
Insert the bundled script and stylesheet into the active page to locate matching text and position covers. No remotely hosted script is injected.

**Remote code**
None. The ZIP includes the Tesseract WebAssembly engine, its English model and worker. The worker runs only on request. The extension policy permits local WebAssembly compilation and blocks external connections.

**Handling of user data**
The extension temporarily processes website text, images, pasted excerpts and selected screen pixels on the device. It returns a count and partial-scan flag to its popup. The editor processes media in local browser memory. It neither transmits those inputs to the publisher nor sells them, stores usage analytics or maintains a user account. The optional Copy PNG button writes the reviewed image to the system clipboard on a user action. Files saved by the user stay under their control. Opening an external GitHub link is optional. Check these answers against the final binary and dashboard definitions before making certifications.

## Review instructions

1. Extract the enclosed Chrome ZIP, load its folder as an unpacked extension and open a regular web page with fictional sample text. No login is required.
2. Press Alt + Shift + M. Choose “Mask this tab”, scroll and verify the temporary covers. Remove the covers using the popup.
3. Choose “Open Masktake editor”. The moving car example opens with a prepared path. Use Original to compare the plate, then Re-track to recompute its motion from the frames. In Screenshot, choose “Scan text” and inspect the three editable masks. Select Export PNG to review the result.
4. Choose Moving badge and Track forward. Press Play and check the position across the clip. No camera, microphone or screen access is needed to try these examples.
5. Choose Batch screenshots in the popup, select Try 3 samples, then Scan all. Review all images and download the ZIP. Confirm it contains three numbered PNGs.
6. Open Video scan and select Scan video. Jump to the check-in IP address, blur one location with + and choose Blur all. Verify the purple timestamps. Choose Use solid masks and verify the checkmarks.
7. Choose Stream and Try live demo. Open output and verify the standby screen. Choose Show feed. Press Esc in the output window and verify the shield returns. End the session. No streaming account is required.
8. Choose Stream and Try Live Follow. Open output and choose Show feed. Click Test loss to obscure the moving plate. Verify the viewer returns to standby. Choose Reacquire and verify the viewer stays hidden until Show feed. End the session.
9. For the optional recorder, choose a test tab in the browser picker, draw a cover and click Start recording. Stop the recording before exporting.

## Assets and final checks

- **icon-128.png** is the product icon. Smaller icons are included inside the extension.
- **01-editor.png**, **02-screenshot.png**, **03-tracking.png**, **04-moving-car.png** and **05-batch.png** are 1280 × 800 captures of the shared editor with fictional data.
- **06-video-scan.png** is an alternative 1280 × 800 screenshot of the timestamp review. Swap it for a previous capture if you want to feature video scanning.
- **07-live-output.png** is an alternative 1280 × 800 capture of the live rehearsal with fictional data.
- **08-live-follow.png** shows the editor tracking the fictional license plate and the separate viewer preview at 1280 × 800.
- **promo-440x280.png** is the small promotional tile. **promo-1400x560.png** is the optional marquee.
- Confirm the publisher, public contact, distribution regions, privacy declarations and current listing rules in the developer dashboard. Verify the public policy link. The publisher must complete any required account checks and certifications.

[Listing guidance](https://developer.chrome.com/docs/webstore/cws-dashboard-listing) · [Image guidance](https://developer.chrome.com/docs/webstore/images) · [Privacy guidance](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy)
