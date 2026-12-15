const fs = require('fs');
const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;
const RED = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="60"><rect width="80" height="60" fill="#d33"/></svg>');

test.describe('Components and the shared library', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
  });

  async function saveComponent(page, name) {
    await page.locator('.ptab[data-pane="insert"]').click();
    await page.locator('#compCreate').click();
    await page.locator('#m-confirm.open #confirmInput').fill(name);
    await page.locator('#m-confirm.open #confirmYes').click();
  }

  test('a saved component has a preview card with rename, duplicate, insert and delete', async ({ page }) => {
    await page.evaluate(() => { addEl('h2', { text: 'Shared heading' }); select(state.els[0].id); });
    await saveComponent(page, 'Section title');

    await expect(page.locator('#compCount')).toHaveText('1');
    const card = page.locator('.comp-card');
    await expect(card).toHaveCount(1);
    await expect(card).toContainText('Section title');
    await expect.poll(() => page.evaluate(() => (document.querySelector('.comp-card .el-thumb-scale') || {}).innerHTML || '')).toContain('Shared heading');

    await card.hover();
    await card.locator('[data-compren]').click();
    await page.locator('#m-confirm.open #confirmInput').fill('Big title');
    await page.locator('#m-confirm.open #confirmYes').click();
    await expect(page.locator('.comp-card')).toContainText('Big title');

    await page.locator('.comp-card').first().hover();
    await page.locator('.comp-card [data-compdup]').first().click();
    await expect(page.locator('.comp-card')).toHaveCount(2);
    await expect(page.locator('#compCount')).toHaveText('2');

    await page.locator('.comp-card').first().click();
    const inserted = await page.evaluate(() => ({ count: state.els.length, comp: state.els[1].comp || '' }));
    expect(inserted.count).toBe(2);
    expect(inserted.comp).toBeTruthy();

    await page.locator('.ptab[data-pane="insert"]').click();
    await page.locator('.comp-card').first().hover();
    await page.locator('.comp-card [data-compdel]').first().click();
    await page.locator('#m-confirm.open #confirmYes').click();
    await expect(page.locator('.comp-card')).toHaveCount(1);
    const afterDel = await page.evaluate(() => ({
      comps: componentsCache.length,
      blocks: state.els.length,
      detached: state.els.every((e) => !e.comp || !!compById(e.comp)),
      text: state.els[1].text
    }));
    expect(afterDel.comps).toBe(1);
    expect(afterDel.blocks).toBe(2);
    expect(afterDel.detached).toBe(true);
    expect(afterDel.text).toBe('Shared heading');
  });

  test('component search, export and import work', async ({ page }) => {
    await page.evaluate(() => { addEl('h2', { text: 'Hero words' }); select(state.els[0].id); });
    await saveComponent(page, 'Hero banner');
    await page.evaluate(() => { addEl('p', { text: 'Note' }); select(state.els[1].id); });
    await saveComponent(page, 'Price note');

    await page.locator('#elSearch').fill('hero');
    await expect(page.locator('.comp-card')).toHaveCount(1);
    await expect(page.locator('.comp-card')).toContainText('Hero banner');
    await page.locator('#elSearch').fill('');

    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#compExport').click()]);
    const data = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
    expect(data.kind).toBe('components');
    expect(data.components.length).toBe(2);

    await page.evaluate(() => { componentsCache.length = 0; renderComponents(); });
    await expect(page.locator('.comp-card')).toHaveCount(0);
    const payload = { name: 'webforge-components.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) };
    await page.locator('#compImport').setInputFiles(payload);
    await expect(page.locator('.comp-card')).toHaveCount(2);
    expect(await page.evaluate(() => componentsCache.length)).toBe(2);

    await page.locator('#compImport').setInputFiles(payload);
    await expect(page.locator('#toastMsg')).toContainText('already here');
    expect(await page.evaluate(() => componentsCache.length)).toBe(2);
  });

  test('Save to Assets copies block pictures into the shared library', async ({ page }) => {
    await page.evaluate((RED) => { addEl('img', { src: RED }); select(state.els[0].id); }, RED);
    await page.locator('.ptab[data-pane="style"]').click();
    await page.locator('#saveSrcAsset').click();
    await expect.poll(() => page.evaluate(() => assetsCache.length)).toBe(1);

    const asset = await page.evaluate(() => ({
      name: assetsCache[0].name,
      type: assetsCache[0].type,
      data: assetsCache[0].data,
      hash: assetsCache[0].hash,
      note: document.getElementById('insMediaNote').textContent,
      toast: document.getElementById('toastMsg').textContent
    }));
    expect(asset.type).toBe('image/svg+xml');
    expect(asset.data).toBe(RED);
    expect(asset.name).toBe('Image.svg');
    expect(asset.hash).toBeTruthy();
    expect(asset.note).toBe('1 picture in Assets, newest first');
    expect(asset.toast).toContain('saved to Assets');

    await page.locator('#saveSrcAsset').click();
    await expect.poll(() => page.evaluate(() => document.getElementById('toastMsg').textContent)).toContain('already there');
    expect(await page.evaluate(() => assetsCache.length)).toBe(1);
  });

  test('asset use counts cover every website and show on the dashboard', async ({ page }) => {
    await page.evaluate((RED) => { addEl('img', { src: RED }); select(state.els[0].id); }, RED);
    await page.locator('.ptab[data-pane="style"]').click();
    await page.locator('#saveSrcAsset').click();
    await expect.poll(() => page.evaluate(() => assetsCache.length)).toBe(1);

    await page.locator('.ptab[data-rpane="assets"]').click();
    await expect(page.locator('#libList .lib-item .lmeta')).toContainText('in use on 1 website');
    await expect(page.locator('#libSummary')).toContainText('every asset in use');

    await page.evaluate(() => { newBlankProject(); renderLibrary(); });
    const use = await page.evaluate((RED) => {
      const u = assetUsage()[RED];
      return u ? { count: u.count, sites: Object.keys(u.sites).length } : null;
    }, RED);
    expect(use).toEqual({ count: 1, sites: 1 });
    await expect(page.locator('#libList .lib-item .lmeta')).toContainText('in use on 1 website');

    await page.locator('#assetUnusedBtn').click();
    await expect(page.locator('#libList')).toContainText('Every asset is in use on a website.');
    await page.locator('#assetUnusedBtn').click();

    await page.evaluate((RED) => { addEl('img', { src: RED }); commit(); save(true); renderLibrary(); }, RED);
    await page.waitForTimeout(400);
    await expect(page.locator('#libList .lib-item .lmeta')).toContainText('in use on 2 websites');

    await page.goto('/dashboard.html');
    await page.waitForSelector('#libSection:not([hidden])');
    await expect(page.locator('#libGrid .lib-card')).toHaveCount(1);
    await expect(page.locator('#libGrid .lib-card')).toContainText('Used in 2 websites');
    await expect(page.locator('#libFoot')).toContainText('Every asset is used on a website');
  });
});
