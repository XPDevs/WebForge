const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;

test.describe('Two-tab warning, view memory and storage guard', () => {
  test('two tabs on the same website warn, and the warning clears when one tab closes', async ({ page, context }) => {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });

    const other = await context.newPage();
    await other.goto('/studio.html');
    await other.waitForFunction(READY, null, { timeout: 30000 });
    await other.waitForFunction(STUDIO, null, { timeout: 30000 });

    await expect(page.locator('#wfTabWarn')).toBeVisible({ timeout: 8000 });
    await expect(other.locator('#wfTabWarn')).toBeVisible({ timeout: 8000 });
    await expect(page.locator('#wfTabWarn')).toContainText('This website is open in another tab.');
    const same = await page.evaluate(() => document.getElementById('wfTabWarn').closest('#wfBanners') !== null);
    expect(same).toBe(true);

    await other.close();
    await expect(page.locator('#wfTabWarn')).toBeHidden({ timeout: 12000 });
  });

  test('zoom, screen, open pane and panel state come back for the same website', async ({ page }) => {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });

    await page.click('#vpGroup [data-vp="t"]');
    await page.click('#zoomVal');
    await page.click('#zoomOut');
    await page.click('#zoomOut');
    await page.click('.ptab[data-rpane="pages"]');
    await expect.poll(() => page.evaluate(() => state.zoom), { timeout: 5000 }).toBeCloseTo(0.8, 5);

    await expect.poll(async () => page.evaluate(() => {
      const v = JSON.parse(localStorage.getItem('webforge.views.v1') || '{}')[activeProjectId];
      return v ? { zoom: v.zoom, autofit: v.autofit, vp: v.vp, rightPane: v.rightPane } : null;
    }), { timeout: 5000 }).toEqual({ zoom: 0.8, autofit: false, vp: 't', rightPane: 'pages' });

    await page.reload();
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });

    await expect.poll(async () => page.evaluate(() => ({
      zoom: Math.round(state.zoom * 100) / 100,
      autofit: state.autofit,
      vp: state.vp,
      tablet: document.querySelector('#vpGroup [data-vp="t"]').classList.contains('on'),
      rightPane: (document.querySelector('.ptab[data-rpane].on') || {}).dataset?.rpane
    })), { timeout: 6000 }).toEqual({ zoom: 0.8, autofit: false, vp: 't', tablet: true, rightPane: 'pages' });

    /* A new website keeps its normal defaults rather than the old website's view. */
    await page.evaluate(() => newBlankProject());
    await page.waitForFunction(() => activeProjectId !== '', null, { timeout: 5000 });
    await expect.poll(async () => page.evaluate(() => ({ vp: state.vp, autofit: state.autofit })), { timeout: 5000 })
      .toEqual({ vp: 'd', autofit: true });
  });

  test('the storage guard reports space, exposes its API and shows and clears save failures', async ({ page }) => {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });

    const api = await page.evaluate(async () => {
      const g = window.WFStorageGuard;
      if (!g) return { missing: true };
      const st = await g.refresh();
      const write = await g.checkWrite(1024);
      return {
        methods: ['refresh', 'getStatus', 'checkWrite', 'saveFailed', 'clearSaveFailed'].every((k) => typeof g[k] === 'function'),
        level: st.level,
        supported: st.supported,
        writeOk: write.ok
      };
    });
    expect(api.missing).toBeFalsy();
    expect(api.methods).toBe(true);
    expect(['ok', 'warn', 'critical']).toContain(api.level);
    expect(api.writeOk).toBe(true);

    /* Let the first autosave finish, so its success cannot clear the test banner. */
    await page.waitForFunction(() => {
      const el = document.getElementById('saveState');
      return el && /Saved|saved|Autosave/.test(el.textContent || '');
    }, null, { timeout: 10000 });
    await expect.poll(async () => page.evaluate(() => document.getElementById('saveState').textContent.trim()), { timeout: 5000 }).toContain('Saved');
    await page.evaluate(() => window.WFStorageGuard.saveFailed());
    await expect(page.locator('#wfStorageFail')).toBeVisible();
    await expect(page.locator('#wfStorageFail')).toContainText('The last save did not finish.');
    await page.evaluate(() => window.WFStorageGuard.clearSaveFailed());
    await expect(page.locator('#wfStorageFail')).toBeHidden();

    await page.evaluate(() => { document.getElementById('saveState').textContent = 'Not saved'; });
    await expect(page.locator('#wfStorageFail')).toBeVisible({ timeout: 3000 });
    await page.evaluate(() => { document.getElementById('saveState').textContent = 'Saved locally'; });
    await expect(page.locator('#wfStorageFail')).toBeHidden({ timeout: 3000 });

    await page.goto('/dashboard.html');
    await page.waitForFunction(() => !!window.WFRoutes, null, { timeout: 30000 });
    await expect.poll(() => page.evaluate(() => !!document.getElementById('wfDashBanners')), { timeout: 5000 }).toBe(true);
    expect(await page.evaluate(() => !!(window.WFStorageGuard && typeof window.WFStorageGuard.checkWrite === 'function'))).toBe(true);
  });
});
