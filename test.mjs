// Runs bindle.js in headless Chrome against a fake O'Reilly API serving a made-up book.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const API = '/api/v2/epubs/urn:orm:book:123/';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const filler = '<p>Turnips &amp; radishes grow quickly.</p>'.repeat(150);

const book = {
  'content.opf': `<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">123</dc:identifier><dc:title>Turnips</dc:title><dc:language>en</dc:language></metadata><manifest><item id="nav" href="nav.html" media-type="application/xhtml+xml" properties="nav"/><item id="a" href="text/ch01.html" media-type="application/xhtml+xml"/><item id="b" href="ch02.html" media-type="application/xhtml+xml"/><item id="c" href="main.css" media-type="text/css"/><item id="i" href="assets/a b.png" media-type="image/png"/></manifest><spine><itemref idref="a"/><itemref idref="b"/></spine></package>`,
  // Full XHTML with a self-closed anchor and an injected script
  'nav.html': `<?xml version="1.0" encoding="UTF-8"?><html xmlns:epub="http://www.idpf.org/2007/ops" xmlns="http://www.w3.org/1999/xhtml"><head><title>Contents</title><link rel="stylesheet" href="main.css"/></head><body><a id="top"/><nav epub:type="toc"><ol><li><a href="text/ch01.html">One</a></li></ol></nav><script src="/tracker"></script></body></html>`,
  // HTML fragment in a subfolder
  'text/ch01.html': `<div id="sbo-rt-content"><section epub:type="chapter"><h1>One<br>é</h1><img src="${API}files/assets/a%20b.png" alt=""><a href="/library/view/turnips/123/ch02.html#x">next</a><a href="https://example.com/">out</a><a href="/library/view/other/999/ch02.html">other</a><math xmlns="http://www.w3.org/1998/Math/MathML"><mi>x</mi></math>${filler}<h2>Harvest</h2>${filler}</section></div>`,
  'ch02.html': '<div id="sbo-rt-content"><h1 id="x">Two</h1></div>',
  'main.css': 'p { margin: 0 }',
  'assets/a b.png': png,
};
const paths = Object.keys(book);
const size = (p) => Buffer.byteLength(book[p]);

async function run({ format = 'epub', ai = '', press = 0, truncate = false, broken = false, page = '/library/view/turnips/123/' } = {}) {
  let finish;
  let notice;
  const result = new Promise((resolve) => (finish = resolve));
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const path = decodeURIComponent(url.pathname);
    const json = (o) => res.setHeader('content-type', 'application/json').end(JSON.stringify(o));
    if (path === '/result') {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      res.end();
      const body = Buffer.concat(chunks);
      if (body.toString().startsWith('Your book is complete')) return (notice = body.toString()); // the file follows
      return finish({ kind: url.searchParams.get('kind'), body, notice });
    }
    if (path === '/bindle.js') return res.end(readFileSync(new URL('extension/bindle.js', import.meta.url)));
    if (broken && path.endsWith('.png')) return res.writeHead(500).end();
    if (path === API) return json({ title: 'Turnips: A/B', language: 'de-DE' });
    if (path === `${API}files/`) {
      const at = Number(url.searchParams.get('offset') ?? 0); // two pages, to cover pagination
      return json({
        next: at ? null : `${url.origin}${API}files/?offset=3`,
        results: paths.slice(at, at + 3).map((p) => ({ full_path: p, file_size: size(p), url: `${url.origin}${API}files/${encodeURI(p)}` })),
      });
    }
    if (path.startsWith(`${API}files/`)) {
      const data = Buffer.from(book[path.slice(`${API}files/`.length)]);
      return res.end(truncate && path.endsWith('ch01.html') ? data.subarray(0, 2000) : data);
    }
    if (path === page) {
      return res.setHeader('content-type', 'text/html').end(`<body><script>
        const send = (kind, body) => fetch('/result?kind=' + kind, { method: 'POST', body });
        window.alert = (m) => send('alert', m);
        HTMLAnchorElement.prototype.click = async function () { send(encodeURIComponent(this.download), await (await fetch(this.href)).blob()); };
        // Capture what would be printed instead of opening the print window
        const real = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'contentWindow').get;
        Object.defineProperty(HTMLIFrameElement.prototype, 'contentWindow', { get() {
          const win = real.call(this);
          win.print = () => { send('print', win.document.documentElement.outerHTML); win.dispatchEvent(new Event('afterprint')); };
          return win;
        } });
        globalThis.bindleOptions = { format: '${format}', briefs: ${Boolean(ai)} };
        const { timeout } = AbortSignal;
        AbortSignal.timeout = () => timeout.call(AbortSignal, 50);
        // A stand-in for Chrome's built-in model
        globalThis.LanguageModel = class LanguageModel {
          contextWindow = 3000; // small enough that ch01 has to be shortened
          static availability = async () => '${ai}'.replace(/broken|stuck/, 'available');
          static async create({ monitor, initialPrompts: [{ content }] }) {
            if (!content.includes('answer in German')) throw new Error('wrong language');
            if ('${ai}' === 'available' && monitor) throw new Error('would report a download');
            monitor?.({ addEventListener: (_, listener) => listener({ loaded: 0.5 }) });
            return new LanguageModel();
          }
          async clone() { return new LanguageModel(); }
          destroy() {}
          async measureContextUsage(text) { return text.length / 4; }
          async prompt(text, { signal }) {
            if ('${ai}' === 'stuck') return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
            if ('${ai}' === 'broken') throw new Error('model failed');
            if (text.length > 6000) throw new Error('over the context window');
            if (!text.includes('Harvest')) throw new Error('later sections are missing');
            LanguageModel.calls = (LanguageModel.calls ?? 0) + 1;
            return JSON.stringify({ summary: 'Growing <easy> turnips & more, in ' + LanguageModel.calls + ' call.', learn: ['Sow', 'Thin'], terms: ['\\x60mulch\\x60', 'bolting'] });
          }
        };
        new MutationObserver(() => document.querySelectorAll('#bindle-status button')[${press}]?.click()).observe(document, { childList: true, subtree: true });
      </script><script src="/bindle.js"></script>`);
    }
    res.writeHead(404).end();
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const chrome = spawn(CHROME, ['--headless=new', '--no-first-run', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'epub-chrome-'))}`, `http://127.0.0.1:${server.address().port}${page}`], { stdio: 'ignore' });
  const timer = setTimeout(() => finish({ kind: 'timeout' }), 30_000);
  try {
    return await result;
  } finally {
    clearTimeout(timer);
    chrome.kill();
    server.closeAllConnections();
    server.close();
  }
}

const [ok, pdf, cut, broken, wrong, briefs, briefsPdf, fetched, declined, unsupported, failing, stuck] = await Promise.all([
  run(),
  run({ format: 'pdf' }),
  run({ truncate: true }),
  run({ format: 'pdf', broken: true }),
  run({ page: '/home/' }),
  run({ ai: 'available' }),
  run({ ai: 'available', format: 'pdf' }),
  run({ ai: 'downloadable' }),
  run({ ai: 'downloadable', press: 1 }),
  run({ ai: 'unavailable' }),
  run({ ai: 'broken' }),
  run({ ai: 'stuck' }),
]);
assert.equal(ok.kind, 'Turnips- A-B.epub', ok.body?.toString().slice(0, 300));
const dir = mkdtempSync(join(tmpdir(), 'epub-out-'));
const file = join(dir, 'book.epub');
writeFileSync(file, ok.body);
execFileSync('unzip', ['-tq', file]); // checks every CRC
execFileSync('unzip', ['-q', file, '-d', join(dir, 'x')]);
const read = (p) => readFileSync(join(dir, 'x', p));

assert.equal(ok.body.subarray(30, 58).toString(), 'mimetypeapplication/epub+zip');
assert.match(read('META-INF/container.xml').toString(), /full-path="content\.opf"/);
for (const p of ['content.opf', 'main.css', 'assets/a b.png']) assert.deepEqual(read(p), Buffer.from(book[p]));
for (const p of ['nav.html', 'text/ch01.html', 'ch02.html']) execFileSync('xmllint', ['--noout', '--nonet', join(dir, 'x', p)]);

const ch1 = read('text/ch01.html').toString();
assert.match(ch1, /src="\.\.\/assets\/a%20b\.png"/);
assert.match(ch1, /href="\.\.\/ch02\.html#x"/);
assert.match(ch1, /href="https:\/\/example\.com\/"/);
assert.match(ch1, /href="http:\/\/127\.0\.0\.1:\d+\/library\/view\/other\/999\/ch02\.html"/);
assert.match(ch1, /href="\.\.\/main\.css"/);
assert.match(ch1, /<title>Oneé<\/title>/);
const nav = read('nav.html').toString();
assert.match(nav, /epub:type="toc"/);
assert.doesNotMatch(nav, /<script/);

assert.equal(cut.kind, 'alert');
assert.match(cut.body.toString(), /cut short/);

assert.equal(pdf.kind, 'print', pdf.body?.toString().slice(0, 300));
const printed = pdf.body.toString();
assert.ok(printed.indexOf('id="text/ch01.html"') < printed.indexOf('id="ch02.html"'), 'chapters follow the reading order');
assert.match(printed, /src="http:[^"]+\/files\/assets\/a%20b\.png"/);
assert.match(printed, /<a href="#x">next/);
assert.match(printed, /<link rel="stylesheet" href="http:[^"]+main\.css">/);
assert.doesNotMatch(printed, /tracker/);

assert.equal(broken.kind, 'alert');
assert.match(broken.body.toString(), /a b\.png did not load/);

assert.match(wrong.body.toString(), /open a book/);

// Chapter briefs
const chapter = (result, path = 'text/ch01.html') => {
  assert.match(result.kind, /\.epub$/, result.body?.toString().slice(0, 300));
  const out = mkdtempSync(join(tmpdir(), 'epub-out-'));
  writeFileSync(join(out, 'book.epub'), result.body);
  execFileSync('unzip', ['-q', 'book.epub'], { cwd: out });
  execFileSync('xmllint', ['--noout', '--nonet', join(out, path)]);
  return readFileSync(join(out, path)).toString();
};
const briefed = chapter(briefs);
assert.match(briefed, /<body><aside class="bindle-brief"/);
assert.match(briefed, /Growing &lt;easy&gt; turnips &amp; more, in 1 call\./);
assert.match(briefed, /<li>Sow<\/li><li>Thin<\/li>/);
assert.match(briefed, /mulch, bolting/);
assert.match(briefed, /Written by AI/);
assert.doesNotMatch(chapter(briefs, 'ch02.html'), /bindle-brief/, 'short pages get no brief');
assert.match(chapter(fetched), /bindle-brief/);
for (const result of [ok, declined, unsupported, failing, stuck]) assert.doesNotMatch(chapter(result), /bindle-brief/);
for (const { notice } of [failing, stuck]) assert.match(notice, /1 chapter brief\(s\) could not be written/);
assert.equal(briefs.notice, undefined);
assert.equal(briefsPdf.kind, 'print');
assert.equal(briefsPdf.body.toString().match(/bindle-brief/g).length, 1);

console.log('ok', file);
