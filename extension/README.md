# Masktake for Chrome

This optional Manifest V3 extension opens the offline editor and adds temporary visual covers to the current web page. It is distributed as an unpacked extension. The standalone HTML editor also works without it.

## Try it

1. Download [Masktake-Chrome.zip](https://github.com/najeebulhussan/masktake/releases/latest/download/Masktake-Chrome.zip) and extract it. In Chrome, open `chrome://extensions`, enable **Developer mode** and choose **Load unpacked**.
2. Select the directory containing `manifest.json`. For a complete build from a source checkout use `dist/extension` after following the main README. The smaller `extension` directory omits OCR. Keep the extracted files in place.
3. On a regular HTTP or HTTPS page with fictional test data, open **Masktake** from the extensions menu or press **Alt + Shift + M** and select **Mask this tab**.
4. Check the result, scroll and verify it again before you capture. Select **Open Masktake editor** to open the recorder. Choose the original tab as your source.
5. Click **Remove page masks** on the original tab or reload that page to remove its covers. To uninstall, use **Remove** in the extensions manager.

## Live stream

Open the extension editor and choose **Stream → Try live demo**. Click **Open output** and check the standby window. Capture only **Masktake Output** in OBS or a call, then choose **Show feed**. Press **Esc** in either Masktake window to hide the feed. End the rehearsal before choosing your own source. [Read the live output guide](https://github.com/najeebulhussan/masktake#live-output-for-obs-and-video-calls) before going live. Manage audio and publishing in your broadcaster. The editor needs no new extension permissions.

## Live Follow

Select **Stream → Try Live Follow**. Choose **Open output**, **Show feed**, then **Test loss** to see the shield when the moving plate disappears. Choose **Reacquire**, check the mask and show the feed again. In a real Stream session, draw around a distinctive object and choose **Follow motion**. Up to three masks can follow movement. Inspect for drift and use opaque masks for sensitive details. [Live Follow guide](https://github.com/najeebulhussan/masktake#live-follow)

## Scan a video

Open the Masktake editor and choose **Video scan** to try a fictional dispatch recording. **Scan video** uses local English OCR to check up to 24 evenly spaced frames of your trim. Select a timestamp to inspect a finding. Use **+** for one location or **Blur all** for the rest. Blur is the default for new editor masks. Choose Ink before applying masks for opaque covers or click **Use solid masks** to convert unlocked effects. Temporary page covers remain opaque. This works with imported clips and finished recordings. Review the entire output because sampling can miss brief details. The feature uses the current extension permissions.

## Batch screenshots

Choose **Batch screenshots** to open a local image picker in the extension editor. Try the three sample tickets or choose a set of up to 20 images. Click **Scan all**, inspect each image and approve it. Use **Download ZIP** to save numbered, flattened PNGs. The shortcut opens only the editor and never captures a tab. For sensitive data use Ink, Stripe or Paper and inspect every image.

To update an existing unpacked install, replace its files with the contents of the new ZIP and select **Reload** on the Masktake card in `chrome://extensions`. The popup version follows the installed manifest.

## Editor tools

The GitHub release includes a local English OCR worker and an image patch tracker. The moving car sample opens with an adjustable blur. Use Re-track to follow the plate from the first frame. Choose an opaque mask for private information. In the editor, select Screenshot and Scan text to see three editable examples. Select Moving badge and Track forward to see tracking. The editor can miss sensitive fields. Check every result.

## What it covers

The page script looks for common email addresses, IPv4 addresses and sequences of nine or more digits, including many phone formats. It highlights matching text ranges, draws opaque rectangles over them and rescans when text changes. Fast scrolling or a layout change can temporarily move a rectangle away from its target. A cover may also overlap nearby content. The popup sees only a count and a partial-scan flag. The count can include hidden page text.

The covers affect appearance only. Selecting, copying, printing, translating or using assistive technology may reveal the underlying text. New text can appear before a scan finishes. Matches can be missed or incorrect. Forms, iframes, shadow DOM, images, video, text split across nodes and privileged pages are outside the supported scope.

The scan stops at bounded work limits on large pages. Check the partial-scan message when opening the popup. Test with synthetic data, add fixed covers in the recorder, and review every export.

## Permissions

- `activeTab` limits access to the tab where you invoke the extension.
- `scripting` inserts the local highlighting script and stylesheet on request.

There is no persistent host permission, background worker, clipboard reader, analytics or upload code. Opening the editor does not start a recording. The screen picker remains under your control.
