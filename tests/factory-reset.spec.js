const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;

test.describe('Factory reset', () => {
  test('the data tab asks for confirmation, clears all saved data and returns to the home page', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });

    await page.evaluate(async () => {
      addEl('h2', { text: 'Old project' });
      addEl('p', { text: 'Old page' });
      commit();
      await save(true);
      const svg = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
      persistAsset({ id: 'a-img', name: 'photo.svg', type: 'image/svg+xml', size: 100, data: svg, hash: 'h1', created: Date.now() });
      persistAsset({ id: 'a-vid', name: 'clip.mp4', type: 'video/mp4', size: 400, data: 'data:video/mp4;base64,AAAA', hash: 'h2', created: Date.now() });
      persistAsset({ id: 'a-aud', name: 'sound.mp3', type: 'audio/mpeg', size: 300, data: 'data:audio/mpeg;base64,AAAA', hash: 'h3', created: Date.now() });
      persistComponent({ id: 'c1', name: 'Saved section', el: state.els[0] });
      localStorage.setItem('webforge.layouts', JSON.stringify([{ name: 'My layout', page: 'Home', rows: [] }]));
      localStorage.setItem('webforge.deploy', JSON.stringify({ host: 'netlify' }));
      localStorage.setItem('wf.cloud.on', 'true');
      localStorage.setItem('wf-cart:/studio', JSON.stringify([{ id: 'p1', qty: 2 }]));
      sessionStorage.setItem('wf.cloud.token', JSON.stringify({ t: 'tok', e: Date.now() + 1000 }));
      prefs.density = 'compact';
      savePrefs();
      const savedPrefs = JSON.parse(localStorage.getItem('webforge.studio.settings.v1') || '{}');
      savedPrefs.uiLang = 'fr';
      localStorage.setItem('webforge.studio.settings.v1', JSON.stringify(savedPrefs));
      await new Promise((r) => setTimeout(r, 400));
    });

    const before = await page.evaluate(async () => ({
      projects: (await dbAll('projects')).length,
      assets: (await dbAll('assets')).length,
      components: (await dbAll('components')).length,
      recent: JSON.parse(localStorage.getItem('webforge.recent') || '[]').length,
      ui: JSON.parse(localStorage.getItem('webforge.studio.settings.v1') || '{}').uiLang,
      density: prefs.density,
      cart: localStorage.getItem('wf-cart:/studio')
    }));
    expect(before.projects).toBe(1);
    expect(before.assets).toBe(3);
    expect(before.components).toBe(1);
    expect(before.recent).toBeGreaterThan(0);
    expect(before.ui).toBe('fr');
    expect(before.density).toBe('compact');
    expect(before.cart).toContain('p1');

    await page.evaluate(async () => {
      if ('caches' in window) {
        const cache = await caches.open('webforge-probe');
        await cache.put('/probe', new Response('probe'));
      }
    });

    await page.evaluate(() => openSettings('data'));
    await expect(page.locator('#m-settings')).toHaveClass(/open/);
    await expect(page.locator('#setFactoryReset')).toBeVisible();
    await page.locator('#setFactoryReset').click();
    await expect(page.locator('#m-confirm')).toHaveClass(/open/);
    await expect(page.locator('#confirmTitle')).toHaveText('Are you sure you want to do this?');
    await expect(page.locator('#confirmMsg')).toContainText('saved website');
    await expect(page.locator('#confirmMsg')).toContainText('images, video and audio');
    await expect(page.locator('#confirmMsg')).toContainText('recent elements');
    await expect(page.locator('#confirmMsg')).toContainText('settings');
    await expect(page.locator('#confirmNo')).toHaveText('Cancel');
    await expect(page.locator('#confirmYes')).toHaveText('Yes, I am sure');

    const red = await page.evaluate(() => {
      const b = document.getElementById('confirmYes');
      const s = getComputedStyle(b);
      return { cls: b.className, bg: s.backgroundColor };
    });
    expect(red.cls).toContain('danger');
    const rgb = red.bg.match(/\d+/g).map(Number);
    expect(rgb[0]).toBeGreaterThan(rgb[1] + 40);
    expect(rgb[0]).toBeGreaterThan(rgb[2] + 40);

    // Cancel keeps all saved data.
    await page.locator('#confirmNo').click();
    await expect(page.locator('#m-confirm')).not.toHaveClass(/open/);
    expect(await page.evaluate(async () => (await dbAll('assets')).length)).toBe(3);

    await page.locator('#setFactoryReset').click();
    await Promise.all([
      page.waitForURL((url) => url.pathname === '/' || url.pathname === '/index' || url.pathname === '/index.html', { timeout: 15000 }),
      page.locator('#confirmYes').click()
    ]);
    await page.waitForFunction(() => {
      const title = document.getElementById('title');
      return title && title.textContent.includes('Build a website');
    }, null, { timeout: 15000 });

    const after = await page.evaluate(async () => {
      const local = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (k.startsWith('webforge.') || k.startsWith('wf.'))) local.push(k);
      }
      const session = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const k = sessionStorage.key(i);
        if (k && (k.startsWith('webforge.') || k.startsWith('wf.'))) session.push(k);
      }
      const rows = await new Promise((resolve) => {
        const req = indexedDB.open('webforge.studio');
        req.onsuccess = () => {
          const d = req.result;
          const names = ['projects', 'assets', 'components', 'settings', 'media'];
          const out = {};
          let pending = names.length;
          const done = () => { if (pending === 0) { d.close(); resolve(out); } };
          names.forEach((name) => {
            if (!d.objectStoreNames.contains(name)) { out[name] = 0; pending--; done(); return; }
            const r = d.transaction(name, 'readonly').objectStore(name).count();
            r.onsuccess = () => { out[name] = r.result; pending--; done(); };
            r.onerror = () => { out[name] = -1; pending--; done(); };
          });
        };
        req.onerror = () => resolve({ error: true });
      });
      const cacheNames = ('caches' in window) ? await caches.keys() : [];
      return { local, session, rows, probe: cacheNames.includes('webforge-probe'), cart: localStorage.getItem('wf-cart:/studio') };
    });
    expect(after.local).toEqual([]);
    expect(after.session).toEqual([]);
    expect(after.rows).toEqual({ projects: 0, assets: 0, components: 0, settings: 0, media: 0 });
    expect(after.probe).toBe(false);
    expect(after.cart).toBeNull();

    await page.goto('/dashboard.html');
    await page.waitForSelector('#empty:not([hidden])');
    await expect(page.locator('#factSites')).toHaveText('0');
    await expect(page.locator('#libSection')).toBeHidden();

    await page.goto('/studio.html');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
    const fresh = await page.evaluate(() => ({
      ui: prefs.uiLang,
      density: prefs.density,
      site: state.meta.lang,
      assets: assetsCache.length,
      components: componentsCache.length,
      recent: localStorage.getItem('webforge.recent'),
      projects: projectsCache.length
    }));
    expect(fresh).toEqual({ ui: 'en-GB', density: 'comfortable', site: 'en-GB', assets: 0, components: 0, recent: null, projects: 1 });
    expect(errors).toEqual([]);
  });
});
