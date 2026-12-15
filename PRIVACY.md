# What Masktake can and cannot hide

## Before you start

The browser shows a screen picker. The chosen screen, tab or window is visible to the editor from the moment you grant access. Raw pixels exist in local working memory and in the live preview while you place masks. Choose the narrowest source you need. Keep other people away from the preview while sensitive information is visible.

## During a recording

The app requests video only. The captured stream supplies frames to a local canvas. The video encoder receives a second canvas after opaque masks have been painted. Editable masks are locked while a take is in progress. If the delivered frame dimensions change, the take stops before the new frame is painted. Other changes such as zooming, switching tabs within a window or scrolling can move information out of the covered rectangles without changing those dimensions.

Live covers remain fixed. During review you can add moving masks with manual keyframes. There is no OCR, face recognition or automatic tracking of objects in video. Add generous margins, especially around shadows, cursor tooltips and auto-complete panels. Masktake cannot tell whether you covered the right area. Use fake data whenever practical.

## Imports and exports

An imported clip or image is decoded locally. Uncovered source pixels and thumbnail buffers can exist in memory during editing. You can undo the covers on an import until you export it. Recording-time masks are part of the encoded recording. Exports contain newly rendered frames without the source audio, filename, mask labels or edit history. The source file is unchanged.

The editor does not upload files, use cookies, write project state to browser storage or load external code. A content security policy blocks network connections. These properties apply to the unmodified app. Operating-system caches, extensions, other recording tools, browser history and any files you save are outside its control. Closing a tab does not guarantee secure memory erasure.

Review the exported file before posting. If a real secret has already been exposed, follow your organization's incident response process. Avoid including private clips or actual secrets in public bug reports.

## Text excerpts

The original excerpt is visible while editing. The text tool replaces detected patterns before drawing a fresh image. The editor clears the text fields on dialog close. It does not modify your clipboard. A number or email pattern can match the wrong thing and cannot recognize every format. Personal names, credentials and identifying context can remain. Review the text and the pixels.

## Optional Chrome extension

The extension scans text nodes in the main document after you request it. It never needs an account. Its injected code reports only a match count and whether the scan was partial. It does not change the underlying page text. Selections, page styles, notifications, unscanned areas and timing between text updates can defeat the visual cover. See [extension limitations](extension/README.md). The web page itself may still communicate with its normal services.
