const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;

test.describe('History panel', () => {
  test('lists restore points with action names and restores them', async ({ page }) => {
    test.setTimeout(90000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });

    await page.locator('.ptab[data-rpane="history"]').click();
    await expect(page.locator('#pane-history')).toBeVisible();
    await expect(page.locator('#pane-layers')).toBeHidden();
    const startCount = await page.locator('#histPanelList .hist-row').count();
    expect(startCount).toBeGreaterThanOrEqual(1);

    await page.evaluate(() => {
      addEl('h1', { text: 'History headline' });
      commit();
    });
    await expect(page.locator('#histPanelList .hist-row')).toHaveCount(startCount + 1);
    await expect(page.locator('#histPanelList .hist-row').first()).toContainText('Added');
    await expect(page.locator('#histList .hist-row').first()).toContainText('Added');

    await page.evaluate(() => {
      state.els[0].text = 'Changed words';
      commit();
    });
    await expect(page.locator('#histPanelList .hist-row')).toHaveCount(startCount + 2);
    await expect(page.locator('#histPanelList .hist-row').first()).toContainText('Edited text');
    await expect(page.locator('#histPanelUndo')).toBeEnabled();
    await page.locator('#histPanelUndo').click();
    await expect.poll(() => page.evaluate(() => state.els[0].text)).toBe('History headline');
    await expect(page.locator('#histPanelList .hist-row')).toHaveCount(startCount + 2);
    await expect(page.locator('#histPanelRedo')).toBeEnabled();

    await page.locator('#histPanelList .hist-row').first().click();
    await expect.poll(() => page.evaluate(() => state.els[0].text)).toBe('Changed words');

    await page.locator('.ptab[data-rpane="pages"]').click();
    await page.locator('#addPage').click();
    await page.locator('#m-confirm.open #confirmInput').fill('About');
    await page.locator('#m-confirm.open #confirmYes').click();
    await page.locator('.ptab[data-rpane="history"]').click();
    await expect(page.locator('#histPanelList .hist-row').first()).toContainText('Added a page');

    await page.evaluate(() => {
      state.theme.accent = '#0b7a4b';
      applyTheme();
      commit();
    });
    await expect(page.locator('#histPanelList .hist-row').first()).toContainText('Changed the theme');

    await page.locator('.ptab[data-rpane="page"]').click();
    await expect(page.locator('#histList .hist-row').first()).toContainText('Changed the theme');
    await page.locator('#histList .hist-row').last().click();
    await expect.poll(() => page.evaluate(() => state.pages.length)).toBe(1);
    expect(errors).toEqual([]);
  });
});
