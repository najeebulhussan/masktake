# Masktake privacy policy

Effective December 15, 2026 · Version 0.8.0

Masktake is an open-source editor and optional Chrome extension maintained by najeebulhussan. It processes your inputs on your device to cover private details for an export. The maintainer does not receive, sell or share your screen, files, recognized text or page contents. No account, tracking ID, ad service or analytics service is used.

The hosted demo is served by GitHub Pages. Loading the site involves normal web requests to GitHub, which may process connection information such as your IP address under its privacy statement at https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement. The downloaded HTML editor and unpacked extension work offline. Choosing to follow a link to GitHub opens that site separately.

For questions, contact the maintainer through https://github.com/najeebulhussan/masktake/issues using a fictional example. Issues are public. Never attach a private recording to a support request.

## Before you start

The browser shows a screen picker. The chosen screen, tab or window is visible to the editor from the moment you grant access. The preview waits for 750 ms without a frame size change before showing the selected source. Raw pixels exist in local working memory and in the live preview while you place masks. Choose the narrowest source you need. Keep other people away from the preview while sensitive information is visible.

## Live output

Stream uses the same video-only screen picker as recording. The rehearsal renders fictional data and requires no screen access. The separate Masktake Output window starts with a standby image or black screen. Show feed copies the edited canvas to that window and locks the masks. Hide feed restores the shield while the editor continues to receive the selected screen. A muted capture track hides the feed. A change of source dimensions ends the session. Closing the output leaves the local preview active until you end the session or stop screen sharing.

Live Follow is optional. It compares a small grayscale sample for each of up to three selected targets with nearby pixels on incoming frames. Samples stay in session memory and are excluded from editing history. No biometric identification or online inference is involved. Masks use a small extra margin. An unsuccessful match hides the viewer until you check the target or stop following it and explicitly resume. A false match can still leave a detail visible. Always check the output.

Only share the Masktake Output window. The editor, desktop and source can expose sensitive information. The app does not record the live output, request microphone access, connect to a streaming platform or collect stream keys. Any meeting or broadcasting app you use controls transmission, audio, recording and retention. Masktake cannot stop those apps or withdraw frames they have received. Check the broadcaster preview, use opaque masks and hide the feed before scrolling or rearranging windows. End the broadcast separately.

## During a recording

The app requests video only. The captured stream supplies frames to a local canvas. The video encoder receives a second canvas after the selected effects have been painted. Editable masks are locked while a take is in progress. If the delivered frame dimensions change, the take stops before the new frame is painted. Other changes such as zooming, switching tabs within a window or scrolling can move information out of the covered rectangles without changing those dimensions.

Covers remain fixed while recording. During review you can add keyframes manually or use Track forward. The tracker compares a selected image patch with nearby pixels. Fast motion, similar objects, occlusion and changes in scale can cause drift or a lost target. No face identification is performed. Add generous margins, especially around shadows, cursor tooltips and auto-complete panels. Masktake cannot tell whether you covered the right area. Use fake data whenever practical.

## Opaque covers, blur and mosaic

The editor starts with Blur selected for both manual masks and new scan suggestions. Choose an opaque style to conceal private information. Ink, Paper and Stripe cover the selected rectangle with an opaque base. Blur and Mosaic transform the source pixels and can leave text, faces or other information recognizable. The strength setting controls appearance and offers no guarantee of anonymity. Use opaque covers over sensitive areas. The solid mask shortcut applies to unlocked effects. Check any locked layers separately. Live effects are baked into the recording and cannot be changed afterward. You can add new solid covers on top.

The Original comparison is available only for the built-in fictional demos. Exports always use the current layers, including when the demo is displaying its original frame. Zoom and playback speed change only the editor preview.

## Imports and exports

An imported clip or image is decoded locally. Uncovered source pixels and thumbnail buffers can exist in memory during editing. You can undo the covers on an import until you export it. Recording-time masks are part of the encoded recording. Exports contain newly rendered frames without the source audio, filename, mask labels or edit history. The source file is unchanged.

Selecting Copy PNG writes the reviewed PNG to your system clipboard. Clipboard managers or device synchronization can retain copies. The editor does not read clipboard contents in the background. The editor does not upload files, use cookies, write project state to browser storage or load external code. A content security policy blocks network connections. These properties apply to the unmodified app. Operating-system caches, extensions, other recording tools, browser history and any files you save are outside its control. Closing a tab does not guarantee secure memory erasure.

Review the exported file before posting. If a real secret has already been exposed, follow your organization's incident response process. Avoid including private clips or actual secrets in public bug reports.

## Batch screenshots

When you select several images, the editor keeps working copies, masks and separate undo histories in this tab. It renders still images with a solid white background and a maximum edge of 1920 pixels. The review queue uses image numbers. Choosing Scan all runs the local English text detector on each image in sequence. Only the current batch is kept by the editor. Replacing it or closing the page discards the session.

The ZIP contains newly rendered PNG files under generated names. It excludes original files, original names, OCR text, mask names and edit history. The pictures can still reveal details you did not mask. You can explicitly approve an image without masks. Review is a human decision. Check where copied covers land if the layout or dimensions change.

## Screenshot text detection

Scan video runs on request after recording or importing a clip, or on a fictional demo. It samples up to 24 frames within the trim. The full editor examines the source before applying editable masks. Masks already baked into a recording remain part of its pixels. A temporary worker reuses the English model during the scan and closes on completion, cancellation or error. The review keeps times, pattern types and rectangles for up to 100 locations in memory. Clear, a trim change or replacing the clip removes these findings. Covers remain editable after clearing. No list of recognized values is saved. Sampling may miss entire appearances.

Scan text and Scan all run only when selected on still images. The packaged editor sends a local raster of the current image to a temporary worker that runs bundled English OCR. Recognized text is matched against common email, IPv4 and long-number patterns in the worker. It returns only box positions, pattern types and a limit flag. The worker terminates after a scan or cancellation. It never contacts an OCR service. A maximum of 100 suggestions can be added per scan. Small text, low contrast, unusual fonts and unsupported languages can cause errors.

## Text excerpts

The original excerpt is visible while editing. The text tool replaces detected patterns before drawing a fresh image. The editor clears the text fields on dialog close. The text tool does not modify your clipboard. A number or email pattern can match the wrong thing and cannot recognize every format. Personal names, credentials and identifying context can remain. Review the text and the pixels.

## Optional Chrome extension

The extension uses activeTab and scripting permissions on a user action. It scans text nodes in the main document after you request it. It never needs an account. Its injected code reports only a match count and whether the scan was partial. It does not change the underlying page text. Selections, page styles, notifications, unscanned areas and timing between text updates can defeat the visual cover. See [extension limitations](extension/README.md). The web page itself may still communicate with its normal services.
