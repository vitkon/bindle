<img src="docs/logo.svg" width="96" alt="">

# Bindle

Bindle is a small Chrome extension that packs the O'Reilly book you have open into an EPUB or PDF, so you can read it on your own e-reader. It can also add a short AI-written brief to the start of each chapter.

[Download Bindle](https://github.com/vitkon/bindle/releases/latest/download/bindle.zip) or see the [project page](https://vitkon.github.io/bindle/).

<img src="docs/popup.png" width="248" alt="Bindle's menu, with two buttons, Save as EPUB and Save as PDF, and a checkbox, Add AI chapter briefs">

## Before you use it

- You need an active O'Reilly subscription. Bindle can only save books your account can already open.
- O'Reilly's terms may not allow saving copies this way, and automated downloading could put your account at risk. Read them first and decide for yourself.
- It is for your own reading. Please don't share the files. The books belong to their authors and publishers.

Bindle is an independent project and is not affiliated with or endorsed by O'Reilly Media.

## Install

Bindle isn't in the Chrome Web Store, so you load it yourself. It takes about a minute.

1. [Download bindle.zip](https://github.com/vitkon/bindle/releases/latest/download/bindle.zip) and unzip it. You get a folder called `bindle`.
2. Move that folder somewhere it can stay. Chrome runs the extension from it, so moving or deleting it later breaks Bindle.
3. Go to `chrome://extensions` in the address bar.
4. Turn on **Developer mode** at the top right.
5. Click **Load unpacked** and choose the `bindle` folder.
6. Click the puzzle-piece icon in the toolbar and pin Bindle.

It should also work in Edge, Brave and other Chromium browsers, but it has only been tested in Chrome.

**To update,** replace the contents of the folder with the new version, then press the reload arrow on Bindle's card in `chrome://extensions`.

**To remove it,** click **Remove** on the same card and delete the folder.

## Save a book

1. Sign in at [learning.oreilly.com](https://learning.oreilly.com) and open a book.
2. Press the Bindle button and pick a format:
   - **EPUB** goes straight to your downloads. It is best for e-readers, because the text resizes to fit the screen.
   - **PDF** opens Chrome's print window. Choose **Save as PDF** as the destination. Long books can take a while to appear.
3. Keep the tab open until it finishes. The bottom right corner shows progress.

To read an EPUB on a Kindle, use Amazon's [Send to Kindle](https://www.amazon.com/sendtokindle).

## Add chapter briefs

Tick **Add AI chapter briefs** before you pick a format. Each chapter then opens with a short summary, what you'll be able to do after reading it, key terms and the reading time. Covers, indexes and very short pages don't get one.

- **The first time,** Chrome asks to download its own AI model, Gemini Nano. It is about 4 GB and comes from Google.
- **What you need:** a recent desktop Chrome, 22 GB of free disk space, and either 16 GB of memory or a graphics card with more than 4 GB. These are [Chrome's requirements](https://developer.chrome.com/docs/ai/get-started#required_hardware).
- **Languages:** English, French, German, Japanese and Spanish. The headings stay in English.
- **Time:** on a recent Mac, about 5 to 10 seconds a chapter. For long chapters the brief is based on the headings and the first lines of each section, not every word.

Briefs are written by a small AI model and can be wrong, so treat them as a preview and not a replacement for the chapter.

## If something goes wrong

If any of the book's files fails, Bindle saves nothing and tells you why. If only a brief fails, you still get the whole book, and Bindle tells you how many briefs are missing.

| Message | What to do |
| --- | --- |
| Sign in and open a book | You are signed out, or the tab isn't showing a book. |
| Cut short | O'Reilly sent a preview, not the full chapter. Check that you are signed in and your subscription is active. |
| No EPUB files for this title | O'Reilly doesn't offer this title as an EPUB, so Bindle can't save it. |
| O'Reilly returned 403 or 429 | O'Reilly refused the request. Wait before you try again. |
| Chrome's built-in AI can't write briefs | Your computer, Chrome version or the book's language isn't supported. You can save without briefs. |

For anything else, [open an issue](https://github.com/vitkon/bindle/issues) with the message and the book's link. Don't attach book files.

## Privacy

Bindle talks only to O'Reilly, from the tab you have open. It uses the sign-in you already have and never reads or stores your password or cookies. It has no analytics.

Chapter briefs are written on your computer by Chrome's own AI model, so the book's text isn't sent to an AI service. Chrome downloads the model from Google the first time.

It asks Chrome for two permissions: `activeTab`, to work in the tab where you press the button, and `scripting`, to run there. It can't see your other tabs.

## How it works

O'Reilly's API lists a book's original EPUB files. [`extension/bindle.js`](extension/bindle.js) downloads them and points the links between chapters at the local copies. For an EPUB it converts the chapters to XHTML and zips everything. For a PDF it lays the chapters out in a hidden frame and prints it. Briefs come from Chrome's built-in [Prompt API](https://developer.chrome.com/docs/ai/prompt-api). There are no dependencies and no build step.

## Test

Needs Node, Google Chrome, `unzip` and `xmllint`. It uses a made-up book and a local server.

```bash
node test.mjs
```

Set `CHROME` to the browser's path if it is not in `/Applications`.

## License

[MIT](LICENSE). It covers Bindle's own code and artwork, not the books you save with it.
