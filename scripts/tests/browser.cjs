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

async function pageFor(t, {
  phone = false, motion = false, storage, viewport = phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
} = {}) {
  const page = await browser.newPage({ baseURL: origin, viewport, screen: viewport, isMobile: phone, hasTouch: phone, reducedMotion: motion ? 'no-preference' : 'reduce', colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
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
  await page.addInitScript(mode => {
    localStorage.setItem('welcomed', '1');
    if (mode === 'deny') Object.defineProperty(window, 'localStorage', {
      get() { throw new DOMException('Unavailable', 'SecurityError'); },
    });
    if (mode === 'full') Storage.prototype.setItem = () => { throw new DOMException('Full', 'QuotaExceededError'); };
  }, storage);
  return page;
}

// The initial server markup uses the light theme. With a dark system setting
// this button changes only once the client has read the preference.
// On /mac the page underneath is ready before the Mac is.
async function interactive(page) {
  const onMac = new URL(page.url()).pathname === '/mac';
  await (onMac ? page.getByRole('region', { name: "Tomy's Mac" }) : page)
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

module.exports = { pageFor, interactive, openAbout, tab };
