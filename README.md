<img src="docs/logo.svg" width="96" alt="">

# Bindle

A small Chrome extension that packs the O'Reilly book you have open into an EPUB or PDF for your own e-reader. It has no dependencies and no build step.

You need an active O'Reilly subscription. O'Reilly's terms may not allow this, and automated downloading could put your account at risk, so check them first. Keep the files to yourself.

Bindle is an independent project and is not affiliated with or endorsed by O'Reilly Media.

## Install

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose the `extension` folder.
3. Pin Bindle so its button is visible.

Chrome runs the extension from that folder, so keep it where it is.

## Use

Sign in to learning.oreilly.com, open a book, and press the Bindle button.

- **EPUB** goes straight to your downloads. Best for e-readers.
- **PDF** opens Chrome's print window. Choose **Save as PDF** as the destination.

If any file fails or comes back cut short, nothing is saved and you see the reason.

## How it works

O'Reilly's API lists a book's original EPUB files. `extension/bindle.js` runs in the open tab, so it uses your sign-in and never reads or stores cookies. It downloads the files and points the links between chapters at the local copies. For an EPUB it converts the chapters to XHTML and zips everything. For a PDF it lays the chapters out in a hidden frame and prints it.

It only works in Chromium browsers, one book at a time.

## Test

Needs Node, Google Chrome, `unzip` and `xmllint`. It uses a made-up book and a local server.

```bash
node test.mjs
```

Set `CHROME` to the browser's path if it is not in `/Applications`.

The project page is `docs/index.html`.
