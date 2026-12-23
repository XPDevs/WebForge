const { test, expect } = require('@playwright/test');

/* The studio registers a service worker that can serve cached responses
   outside page routes. The export pages in this file use routes. */
test.use({ serviceWorkers: 'block' });

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages && state.pages.length >= 1;

async function openStudio(page) {
  await page.goto('/studio.html?new');
  await page.waitForFunction(READY, null, { timeout: 30000 });
  await page.waitForFunction(STUDIO, null, { timeout: 30000 });
}

test.describe('User-configured backend settings', () => {
  test('the backend is off by default and its settings open from studio settings', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await openStudio(page);

    const before = await page.evaluate(() => ({
      module: !!window.WFBackend,
      read: window.WFBackend ? WFBackend.read() : null,
      stored: localStorage.getItem('wf.backend.v1')
    }));
    expect(before.module).toBe(true);
    expect(before.read).toEqual({ on: false, url: '' });
    expect(before.stored).toBeNull();

    await page.evaluate(() => openSettings('backend'));
    await expect(page.locator('#m-settings')).toHaveClass(/open/);
    await expect(page.locator('#settingsNav [data-set-tab="backend"]')).toHaveClass(/on/);
    await expect(page.locator('#setBackendOn')).toHaveAttribute('aria-checked', 'false');
    await expect(page.locator('#setBackendUrl')).toHaveValue('');
    await expect(page.locator('#setBackendNote')).toContainText('Nothing is sent');
    expect(errors).toEqual([]);
  });

  test('a valid address saves locally and the toggle turns the backend on and off', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await openStudio(page);
    await page.evaluate(() => openSettings('backend'));

    const url = page.locator('#setBackendUrl');
    await url.fill('https://api.example.com/');
    await url.blur();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('wf.backend.v1')))).toEqual({ on: false, url: 'https://api.example.com' });
    await expect(url).toHaveValue('https://api.example.com');

    await page.locator('#setBackendOn').click();
    await expect(page.locator('#setBackendOn')).toHaveAttribute('aria-checked', 'true');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('wf.backend.v1')))).toEqual({ on: true, url: 'https://api.example.com' });
    await expect(page.locator('#setBackendNote')).toContainText('Requests go to your backend only');

    await page.reload();
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
    await page.evaluate(() => openSettings('backend'));
    await expect(page.locator('#setBackendOn')).toHaveAttribute('aria-checked', 'true');
    await expect(url).toHaveValue('https://api.example.com');

    await page.locator('#setBackendOn').click();
    await expect(page.locator('#setBackendOn')).toHaveAttribute('aria-checked', 'false');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('wf.backend.v1')))).toEqual({ on: false, url: 'https://api.example.com' });
    expect(errors).toEqual([]);
  });

  test('only base https addresses and local http addresses are accepted', async ({ page }) => {
    await openStudio(page);
    await page.evaluate(() => openSettings('backend'));
    const url = page.locator('#setBackendUrl');

    for (const bad of ['http://api.example.com', 'javascript:alert(1)', 'https://user:pass@api.example.com', 'https://api.example.com/path?x=1', 'ftp://api.example.com']) {
      await url.fill(bad);
      await url.blur();
      expect(await page.evaluate(() => localStorage.getItem('wf.backend.v1')), bad).toBeNull();
      await expect(page.locator('#setBackendNote')).toContainText('base https address');
    }

    await page.locator('#setBackendOn').click();
    await expect(page.locator('#setBackendOn')).toHaveAttribute('aria-checked', 'false');
    await expect(page.locator('#setBackendNote')).toContainText('Add a backend address first');
    expect(await page.evaluate(() => WFBackend.read())).toEqual({ on: false, url: '' });

    await url.fill('http://localhost:8787/api/');
    await url.blur();
    await expect(url).toHaveValue('http://localhost:8787/api');
    await page.locator('#setBackendOn').click();
    await expect(page.locator('#setBackendOn')).toHaveAttribute('aria-checked', 'true');
    expect(await page.evaluate(() => WFBackend.read())).toEqual({ on: true, url: 'http://localhost:8787/api' });

    await url.fill('');
    await url.blur();
    await expect(page.locator('#setBackendOn')).toHaveAttribute('aria-checked', 'false');
    expect(await page.evaluate(() => WFBackend.read())).toEqual({ on: false, url: '' });
  });

  test('requests stay local when off and go only to the user endpoint when on', async ({ page }) => {
    await openStudio(page);
    const res = await page.evaluate(async () => {
      const calls = [];
      const orig = window.fetch.bind(window);
      window.fetch = function (input, init) {
        const u = typeof input === 'string' ? input : (input && input.url) || String(input);
        if (u.indexOf('api.example.com') !== -1) {
          calls.push({
            url: u,
            method: (init && init.method) || 'GET',
            headers: (init && init.headers) || {},
            body: (init && init.body) || ''
          });
          return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({}) });
        }
        return orig(input, init);
      };
      let offError = '';
      try { await WFBackend.request('/orders', { body: { id: 1 } }); } catch (e) { offError = String((e && e.message) || e); }
      const badWrite = WFBackend.write({ on: true, url: 'http://api.example.com' });
      const afterBad = WFBackend.read();
      WFBackend.write({ on: true, url: 'https://api.example.com/api/' });
      await WFBackend.request('/orders', { body: { id: 1 } });
      await WFBackend.request('status');
      await WFBackend.request('//evil.example/x');
      localStorage.setItem('wf.backend.v1', JSON.stringify({ on: true, url: 'https://user:pass@api.example.com' }));
      const tampered = WFBackend.read();
      localStorage.setItem('wf.backend.v1', 'not json');
      const broken = WFBackend.read();
      return { calls, offError, badWrite, afterBad, tampered, broken };
    });

    expect(res.offError).toMatch(/off/i);
    expect(res.badWrite).toBeNull();
    expect(res.afterBad).toEqual({ on: false, url: '' });
    expect(res.calls.length).toBe(3);
    expect(res.calls[0].url).toBe('https://api.example.com/api/orders');
    expect(res.calls[0].method).toBe('POST');
    expect(res.calls[0].body).toBe('{"id":1}');
    expect(res.calls[0].headers['Content-Type']).toBe('application/json');
    expect(res.calls[0].headers.Accept).toBe('application/json');
    expect(res.calls[1].url).toBe('https://api.example.com/api/status');
    expect(res.calls[1].method).toBe('GET');
    expect(res.calls[2].url).toBe('https://api.example.com/api/evil.example/x');
    expect(res.tampered).toEqual({ on: false, url: '' });
    expect(res.broken).toEqual({ on: false, url: '' });
  });

  test('the timeout aborts a slow request and blocked storage reports a failed save', async ({ page }) => {
    await openStudio(page);
    const res = await page.evaluate(async () => {
      const calls = [];
      window.fetch = function (input, init) {
        calls.push(String(input));
        return new Promise(function (resolve, reject) {
          if (init && init.signal) init.signal.addEventListener('abort', function () { reject(new DOMException('Aborted', 'AbortError')); });
        });
      };
      WFBackend.write({ on: true, url: 'https://api.example.com' });
      let timedOut = '';
      try { await WFBackend.request('/slow', { timeout: 40 }); } catch (e) { timedOut = String((e && e.name) || e); }
      const orig = Storage.prototype.setItem;
      Storage.prototype.setItem = function () { throw new Error('blocked'); };
      const blocked = WFBackend.write({ on: true, url: 'https://other.example.com' });
      Storage.prototype.setItem = orig;
      return { calls, timedOut, blocked, state: WFBackend.read() };
    });
    expect(res.calls).toEqual(['https://api.example.com/slow']);
    expect(res.timedOut).toBe('AbortError');
    expect(res.blocked).toBeNull();
    expect(res.state).toEqual({ on: true, url: 'https://api.example.com' });
  });

  test('clearing the address reports blocked local storage and keeps the saved state', async ({ page }) => {
    await openStudio(page);
    await page.evaluate(() => {
      localStorage.setItem('wf.backend.v1', JSON.stringify({ on: true, url: 'https://api.example.com' }));
      openSettings('backend');
      window.__origSetItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function () { throw new Error('blocked'); };
    });
    const url = page.locator('#setBackendUrl');
    await url.fill('');
    await url.blur();
    await expect(page.locator('#setBackendNote')).toContainText('blocked local storage');
    await expect(page.locator('#setBackendOn')).toHaveAttribute('aria-checked', 'true');
    await expect(url).toHaveValue('https://api.example.com');
    await page.evaluate(() => { Storage.prototype.setItem = window.__origSetItem; });
    expect(await page.evaluate(() => WFBackend.read())).toEqual({ on: true, url: 'https://api.example.com' });
  });

  test('all studio languages translate the backend pane', async ({ page }) => {
    await openStudio(page);
    const keys = [
      'Backend',
      'Experimental',
      'Connect your own backend for features that need a server, such as purchase elements. It is off by default.',
      'Use my backend',
      'Requests go only to the address you set. WebForge has no server.',
      'Backend address',
      'Off. Nothing is sent to a server.',
      'Saved in this browser only. Nothing is sent until you turn the backend on.',
      'On. Requests go to your backend only.',
      'Off. Your address is saved but nothing is sent.',
      'Use a base https address, such as https://api.example.com. For local testing, http://localhost works.',
      'Add a backend address first.',
      'This browser blocked local storage. The setting was not saved.',
      'Purchase checkout sends a POST request to /checkout on this address with the cart items and total as JSON. Reply with JSON that has a url field for the payment page. The backend must allow cross-origin requests (CORS) from your site.',
      'Previews and exports include this address only when the backend is on and the site has purchase elements.'
    ];
    const out = await page.evaluate((list) => {
      const res = {};
      for (const l of WFi18n.langs) {
        WFi18n.setLang(l.code);
        res[l.code] = list.map((k) => WFi18n.t(k));
      }
      WFi18n.setLang('en-GB');
      return res;
    }, keys);
    const longKeys = [2, 4, 7, 8, 9, 10, 11, 12, 13, 14];
    for (const code of Object.keys(out)) {
      expect(out[code], code).toHaveLength(keys.length);
      out[code].forEach((value, i) => {
        expect(value, code + ' key ' + i).toMatch(/\S/);
        if (code !== 'en-GB' && code !== 'en-US' && longKeys.includes(i)) expect(value, code + ' key ' + i).not.toBe(keys[i]);
      });
    }
    await page.evaluate(() => { WFi18n.setLang('fr'); openSettings('backend'); });
    await expect(page.locator('#settingsNav [data-set-tab="backend"]')).toHaveText('Backend');
    await expect(page.locator('[data-set-pane="backend"] .set-title')).toContainText('Expérimental');
    await expect(page.locator('#setBackendOn')).toHaveAttribute('aria-label', 'Utiliser mon backend');
    await expect(page.locator('[data-set-pane="backend"] .set-note').nth(1)).toContainText('Le paiement des achats envoie une requête POST');
    await expect(page.locator('[data-set-pane="backend"] .set-note').nth(2)).toContainText('Les aperçus et les exports incluent cette adresse');
    await page.evaluate(() => WFi18n.setLang('en-GB'));
  });
});

const BASE_URL = 'http://127.0.0.1:' + (process.env.WF_TEST_PORT || 3100);
const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type'
};

async function buildShop(page, backendUrl) {
  return page.evaluate(({ backendUrl, pixel }) => {
    if (backendUrl) WFBackend.write({ on: true, url: backendUrl });
    state.name = 'Backend shop';
    state.pages[0].els = [];
    state.els = state.pages[0].els;
    state.els.push(newEl('productCard', {
      text: 'Canvas tote\nWashed cotton bag',
      price: 38,
      currency: '£',
      checkout: 'https://pay.example.test/static-link',
      src: pixel
    }));
    save(true);
    commit();
    return buildHtml();
  }, { backendUrl, pixel: PIXEL });
}

async function openExport(context, html, path) {
  const site = await context.newPage();
  const errors = [];
  site.on('pageerror', (e) => errors.push(e.message));
  await site.route('**' + path, (route) => route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html }));
  await site.goto(BASE_URL + path);
  return { site, errors };
}

test.describe('Purchase elements and the user backend', () => {
  test('purchase checkout keeps the payment link handoff while the backend is off', async ({ page, context }) => {
    await openStudio(page);
    const html = await buildShop(page);
    expect(html).toContain('var BACKEND="";');
    expect(html).not.toContain('api.example.test');

    const { site, errors } = await openExport(context, html, '/export-shop.html');
    const calls = { api: [], pay: [] };
    await site.route('https://api.example.test/**', (route) => {
      calls.api.push(route.request().url());
      return route.fulfill({ status: 500, headers: CORS });
    });
    await site.route('https://pay.example.test/**', (route) => {
      calls.pay.push(route.request().url());
      return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Pay</title><p>Payment page</p>' });
    });

    await site.locator('[data-wf-add]').click();
    await expect(site.locator('.wf-cart-drawer')).toHaveClass(/wf-cart-open/);
    await expect(site.locator('.wf-cart-note')).toContainText('Checkout opens your configured payment link.');
    await site.locator('[data-wf-cart-checkout]').click();
    await site.waitForURL('https://pay.example.test/static-link');
    expect(calls.pay).toEqual(['https://pay.example.test/static-link']);
    expect(calls.api).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('with the backend on, purchase checkout posts the cart to the backend and opens its payment link', async ({ page, context }) => {
    await openStudio(page);
    const html = await buildShop(page, 'https://api.example.test');
    expect(html).toContain('var BACKEND="https://api.example.test";');

    const { site, errors } = await openExport(context, html, '/export-shop.html');
    /* The export carries the address, so it works after the local setting is gone. */
    await site.evaluate(() => localStorage.removeItem('wf.backend.v1'));
    const calls = { api: [], pay: [] };
    await site.route('https://api.example.test/**', (route) => {
      const req = route.request();
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
      calls.api.push({ method: req.method(), url: req.url(), headers: req.headers(), body: req.postDataJSON() });
      return route.fulfill({
        status: 200,
        headers: { ...CORS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: 'https://pay.example.test/backend-session' })
      });
    });
    await site.route('https://pay.example.test/**', (route) => {
      calls.pay.push(route.request().url());
      return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Pay</title><p>Payment page</p>' });
    });

    await site.locator('[data-wf-add]').click();
    await expect(site.locator('.wf-cart-note')).toContainText('Checkout sends your cart to your backend.');
    await site.locator('[data-wf-cart-checkout]').click();
    await site.waitForURL('https://pay.example.test/backend-session');

    expect(calls.api).toHaveLength(1);
    expect(calls.api[0].method).toBe('POST');
    expect(calls.api[0].url).toBe('https://api.example.test/checkout');
    expect(calls.api[0].headers['content-type']).toContain('application/json');
    expect(calls.api[0].headers['accept']).toContain('application/json');
    expect(calls.api[0].body.total).toBe(38);
    expect(calls.api[0].body.currency).toBe('£');
    expect(calls.api[0].body.items).toHaveLength(1);
    expect(calls.api[0].body.items[0]).toEqual(expect.objectContaining({
      name: 'Canvas tote',
      price: 38,
      currency: '£',
      quantity: 1
    }));
    expect(calls.pay).toEqual(['https://pay.example.test/backend-session']);
    expect(errors).toEqual([]);
  });

  test('a backend reply without a safe checkout link keeps the cart open with a message', async ({ page, context }) => {
    await openStudio(page);
    const html = await buildShop(page, 'https://api.example.test');
    const { site } = await openExport(context, html, '/export-shop.html');
    let reply = { status: 200, body: {} };
    let abort = false;
    let posts = 0;
    await site.route('https://api.example.test/**', (route) => {
      const req = route.request();
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
      posts++;
      if (abort) return route.abort();
      return route.fulfill({
        status: reply.status,
        headers: { ...CORS, 'Content-Type': 'application/json' },
        body: JSON.stringify(reply.body)
      });
    });
    await site.route('https://pay.example.test/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><p>Pay</p>' }));

    await site.locator('[data-wf-add]').click();
    const checkout = site.locator('[data-wf-cart-checkout]');
    const note = site.locator('.wf-cart-note');

    await checkout.click();
    await expect(note).toContainText('The backend did not return a checkout link.');
    expect(site.url()).toBe(BASE_URL + '/export-shop.html');
    expect(await checkout.getAttribute('data-busy')).toBeNull();

    reply = { status: 500, body: {} };
    await checkout.click();
    await expect(note).toContainText('The backend could not start checkout. Try again.');
    expect(site.url()).toBe(BASE_URL + '/export-shop.html');

    reply = { status: 200, body: { url: 'javascript:alert(1)' } };
    await checkout.click();
    await expect(note).toContainText('The backend did not return a checkout link.');
    expect(site.url()).toBe(BASE_URL + '/export-shop.html');

    abort = true;
    await checkout.click();
    await expect(note).toContainText('Could not reach your backend. Check that it is online and allows this site (CORS).');
    expect(site.url()).toBe(BASE_URL + '/export-shop.html');
    expect(await checkout.getAttribute('data-busy')).toBeNull();
    expect(posts).toBe(4);
  });

  test('a slow backend times out and keeps the cart open', async ({ page, context }) => {
    await openStudio(page);
    const html = await buildShop(page, 'https://api.example.test');
    const { site } = await openExport(context, html, '/export-shop.html');
    /* Shorten the 20 second checkout timeout for this test only. */
    await site.addInitScript(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms) {
        return real(fn, ms === 20000 ? 60 : ms);
      };
    });
    await site.reload();
    let posted = 0;
    let replied = false;
    await site.route('https://api.example.test/**', async (route) => {
      const req = route.request();
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
      posted++;
      await new Promise((resolve) => setTimeout(resolve, 2500));
      replied = true;
      try {
        await route.fulfill({
          status: 200,
          headers: { ...CORS, 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: 'https://pay.example.test/late' })
        });
      } catch (e) {}
    });
    await site.locator('[data-wf-add]').click();
    const checkout = site.locator('[data-wf-cart-checkout]');
    await checkout.click();
    await expect(site.locator('.wf-cart-note')).toContainText('Could not reach your backend. Check that it is online and allows this site (CORS).');
    expect(posted).toBe(1);
    expect(replied).toBe(false);
    expect(site.url()).toBe(BASE_URL + '/export-shop.html');
    expect(await checkout.getAttribute('data-busy')).toBeNull();
  });

  test('the backend address stays out of pages without purchase elements', async ({ page }) => {
    await openStudio(page);
    const out = await page.evaluate(() => {
      WFBackend.write({ on: true, url: 'https://api.example.test' });
      state.pages[0].els = [];
      state.els = state.pages[0].els;
      state.els.push(newEl('p', { text: 'A plain page with no products.' }));
      save(true);
      commit();
      const plain = buildHtml();
      /* A cart count in a navigation bar is not a purchase control. */
      state.els.push(newEl('navbarMinimal', { text: 'Forge|Shop|About' }));
      const navOnly = buildHtml();
      state.els.push(newEl('productCard', {
        text: 'Canvas tote\nWashed cotton bag',
        price: 38,
        currency: '£',
        checkout: 'https://pay.example.test/static-link',
        src: 'data:image/gif;base64,R0lGODlhAQABAAAAACw='
      }));
      return { plain, navOnly, withProduct: buildHtml() };
    });
    expect(out.plain).not.toContain('api.example.test');
    expect(out.plain).not.toContain('<script>');
    expect(out.navOnly).not.toContain('api.example.test');
    expect(out.withProduct).toContain('var BACKEND="https://api.example.test";');
  });

  test('the open preview switches purchase checkout to the backend when it is turned on', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await openStudio(page);
    const calls = { api: [], pay: [] };
    await page.route('https://api.example.test/**', (route) => {
      const req = route.request();
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
      calls.api.push({ url: req.url(), body: req.postDataJSON() });
      return route.fulfill({
        status: 200,
        headers: { ...CORS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: 'https://pay.example.test/preview-session' })
      });
    });
    await page.route('https://pay.example.test/**', (route) => {
      calls.pay.push(route.request().url());
      return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Pay</title><p>Payment page</p>' });
    });

    await page.evaluate(() => {
      state.pages[0].els = [];
      state.els = state.pages[0].els;
      state.els.push(newEl('productCard', {
        text: 'Canvas tote\nWashed cotton bag',
        price: 38,
        currency: '£',
        checkout: 'https://pay.example.test/static-link',
        src: 'data:image/gif;base64,R0lGODlhAQABAAAAACw='
      }));
      openPreview(1280);
    });
    const frame = page.frameLocator('#pvFrame');
    await frame.locator('[data-wf-add]').click();
    await expect(frame.locator('.wf-cart-note')).toContainText('Checkout opens your configured payment link.');

    await page.evaluate(() => openSettings('backend'));
    await page.locator('#setBackendUrl').fill('https://api.example.test');
    await page.locator('#setBackendUrl').blur();
    await page.locator('#setBackendOn').click();
    await expect(page.locator('#setBackendOn')).toHaveAttribute('aria-checked', 'true');
    await page.evaluate(() => closeModal('m-settings'));

    await frame.locator('[data-wf-add]').click();
    await expect(frame.locator('.wf-cart-note')).toContainText('Checkout sends your cart to your backend.');
    await frame.locator('[data-wf-cart-checkout]').click();
    await expect.poll(() => page.frames().map((f) => f.url())).toContain('https://pay.example.test/preview-session');
    expect(calls.api).toHaveLength(1);
    expect(calls.api[0].url).toBe('https://api.example.test/checkout');
    expect(calls.api[0].body.total).toBe(38);
    expect(calls.pay).toEqual(['https://pay.example.test/preview-session']);
    expect(errors).toEqual([]);
  });
});
