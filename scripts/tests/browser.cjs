const { before, after } = require('node:test');
const { createServer } = require('node:http');
const { once } = require('node:events');
const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright-core');

const engine = process.env.BROWSER || 'chromium';
assert(['chromium', 'webkit'].includes(engine), 'Set BROWSER to chromium or webkit');
// On macOS WebKit, Option+Tab includes links and buttons.
const tab = engine === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
const hostname = '127.0.0.1';
let app, server, browser, origin;

before(async () => {
  let port = Number(process.env.PORT);
  if (!process.env.PORT) {
    const next = require('next');
    app = next({ dev: false, hostname });
    await app.prepare();
    server = createServer(app.getRequestHandler());
    server.listen(0, hostname);
    await once(server, 'listening');
    port = server.address().port;
  }
  origin = `http://${hostname}:${port}`;
  browser = await (engine === 'webkit' ? webkit : chromium).launch();
});

after(async () => {
  try {
    await browser?.close();
  } finally {
    if (server?.listening) {
      const closed = once(server, 'close');
      server.close();
      server.closeAllConnections();
      await closed;
    }
    await app?.close();
  }
});

// The Mac and the desk, which Stage keeps beside the page. Their names go by the device.
const MAC = '[class*="home_mac__"]', DESK = '[class*="home_desk__"]';

async function pageFor(t, {
  phone = false, motion = false, told = true, storage, viewport = phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
} = {}) {
  const page = await browser.newPage({ baseURL: origin, viewport, screen: viewport, isMobile: phone, hasTouch: phone, reducedMotion: motion ? 'no-preference' : 'reduce', colorScheme: 'dark' });
  const errors = [];
  // WebKit reports a link's early fetch, or the weather's, as an error when the page is left before it arrives
  page.on('pageerror', error => { if (!/(_rsc=\S+|\/api\/weather) due to access control checks/.test(error.message)) errors.push(error.message); });
  t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
  page.setDefaultTimeout(30000);
  page.setDefaultNavigationTimeout(30000);
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin || url.pathname.startsWith('/_vercel/')) return route.abort();
    // Navigation checks should not depend on the local image optimizer.
    if (url.pathname === '/_next/image') return route.abort();
    if (url.pathname === '/api/weather') return route.fulfill({ status: 502, json: {} });
    return route.continue();
  });
  await page.addInitScript(([mode, told]) => {
    localStorage.setItem('welcomed', '1');
    if (told) sessionStorage.setItem('notified', '1');   // the iPhone's first notification is over the page for a while
    if (mode === 'deny') Object.defineProperty(window, 'localStorage', {
      get() { throw new DOMException('Unavailable', 'SecurityError'); },
    });
    if (mode === 'full') Storage.prototype.setItem = () => { throw new DOMException('Full', 'QuotaExceededError'); };
  }, [storage, told]);
  return page;
}

// The initial server markup uses the light theme. With a dark system setting
// this button changes only once the client has read the preference.
// On /mac the page underneath is ready before the Mac is.
async function interactive(page) {
  const onMac = new URL(page.url()).pathname === '/mac';
  await (onMac ? page.locator(MAC) : page)
    .locator('button:is([aria-label="Switch to light mode" i], [title="Switch to light mode" i]):visible').first().waitFor();
}

// The Mac opens with Skills and Terminal; About Me is one click away in the Dock
async function openAbout(page) {
  await interactive(page);
  await page.locator('#dock-about').click();
  const about = page.locator('.mac-window[aria-label="About Me"]');
  await about.waitFor();
  return about;
}

// One finger down a path of [x, y, wait] from its first point, then up after rest ms
const finger = (page, path, rest = 0) => page.evaluate(async ([path, rest]) => {
  const on = document.elementFromPoint(path[0][0], path[0][1]);
  const send = (type, x, y) => on.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), { touches: type === 'touchend' ? [] : [{ clientX: x, clientY: y }] }));
  const wait = ms => new Promise(done => setTimeout(done, ms));
  send('touchstart', path[0][0], path[0][1]);
  let kept = false;   // whether the page would still have scrolled
  for (const [x, y, ms] of path.slice(1)) { await wait(ms); kept = send('touchmove', x, y); }
  await wait(rest);
  send('touchend');
  return kept;
}, [path, rest]);
const line = (x0, y0, x1, y1, steps, ms) => Array.from({ length: steps + 1 }, (_, i) => [x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps, ms]);

module.exports = { MAC, DESK, pageFor, interactive, openAbout, tab, finger, line };
