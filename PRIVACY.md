# Masktake privacy policy

Effective December 15, 2026 · Version 0.3.0

Masktake is an open-source editor and optional Chrome extension maintained by najeebulhussan. It processes your inputs on your device to cover private details for an export. The maintainer does not receive, sell or share your screen, files, recognized text or page contents. No account, tracking ID, ad service or analytics service is used.

The hosted demo is served by GitHub Pages. Loading the site involves normal web requests to GitHub, which may process connection information such as your IP address under its privacy statement at https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement. The downloaded HTML editor and unpacked extension work offline. Choosing to follow a link to GitHub opens that site separately.

For questions, contact the maintainer through https://github.com/najeebulhussan/masktake/issues using a fictional example. Issues are public. Never attach a private recording to a support request.

## Before you start

The browser shows a screen picker. The chosen screen, tab or window is visible to the editor from the moment you grant access. Raw pixels exist in local working memory and in the live preview while you place masks. Choose the narrowest source you need. Keep other people away from the preview while sensitive information is visible.

## During a recording

The app requests video only. The captured stream supplies frames to a local canvas. The video encoder receives a second canvas after opaque masks have been painted. Editable masks are locked while a take is in progress. If the delivered frame dimensions change, the take stops before the new frame is painted. Other changes such as zooming, switching tabs within a window or scrolling can move information out of the covered rectangles without changing those dimensions.

Live covers remain fixed. During review you can add keyframes manually or use Track forward. The tracker compares a selected image patch with nearby pixels. Fast motion, similar objects, occlusion and changes in scale can cause drift or a lost target. No face identification is performed. Add generous margins, especially around shadows, cursor tooltips and auto-complete panels. Masktake cannot tell whether you covered the right area. Use fake data whenever practical.

## Imports and exports

An imported clip or image is decoded locally. Uncovered source pixels and thumbnail buffers can exist in memory during editing. You can undo the covers on an import until you export it. Recording-time masks are part of the encoded recording. Exports contain newly rendered frames without the source audio, filename, mask labels or edit history. The source file is unchanged.

The editor does not upload files, use cookies, write project state to browser storage or load external code. A content security policy blocks network connections. These properties apply to the unmodified app. Operating-system caches, extensions, other recording tools, browser history and any files you save are outside its control. Closing a tab does not guarantee secure memory erasure.

Review the exported file before posting. If a real secret has already been exposed, follow your organization's incident response process. Avoid including private clips or actual secrets in public bug reports.

## Screenshot text detection

Scan text runs only when selected on a still image. The packaged editor sends a local raster of the current image to a temporary worker that runs bundled English OCR. Recognized text is matched against common email, IPv4 and long-number patterns in the worker. It returns only box positions, pattern types and a limit flag. The worker terminates after a scan or cancellation. It never contacts an OCR service. A maximum of 100 suggestions can be added per scan. Small text, low contrast, unusual fonts and unsupported languages can cause errors.

## Text excerpts

The original excerpt is visible while editing. The text tool replaces detected patterns before drawing a fresh image. The editor clears the text fields on dialog close. It does not modify your clipboard. A number or email pattern can match the wrong thing and cannot recognize every format. Personal names, credentials and identifying context can remain. Review the text and the pixels.

## Optional Chrome extension

The extension uses activeTab and scripting permissions on a user action. It scans text nodes in the main document after you request it. It never needs an account. Its injected code reports only a match count and whether the scan was partial. It does not change the underlying page text. Selections, page styles, notifications, unscanned areas and timing between text updates can defeat the visual cover. See [extension limitations](extension/README.md). The web page itself may still communicate with its normal services.
