const { test, expect } = require('@playwright/test');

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
      'This browser blocked local storage. The setting was not saved.'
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
    const longKeys = [2, 4, 7, 8, 9, 10, 11, 12];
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
    await page.evaluate(() => WFi18n.setLang('en-GB'));
  });
});
