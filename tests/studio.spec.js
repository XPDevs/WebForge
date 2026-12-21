const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;

test.describe('WebForge Studio smoke', () => {
  test('the dashboard loads without uncaught errors', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto('/dashboard.html');
    await expect(page).toHaveTitle(/dashboard/i);
    await expect(page.locator('#title')).toHaveText('Your websites');
    await expect(page.locator('#empty')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('the studio opens at its own address as the editor', async ({ page }) => {
    await page.goto('/studio.html');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await expect(page.locator('#home')).toHaveCount(0);
    expect(await page.evaluate(() => document.body.classList.contains('editing'))).toBe(true);
    await expect(page).toHaveURL(/\/studio#\/project\/\d+\/page\/\d+$/);
  });

  test('a blank project opens from the new query', async ({ page }) => {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(() => typeof state !== 'undefined' && state.pages.length >= 1, null, { timeout: 30000 });

    const project = await page.evaluate(() => ({
      editing: document.body.classList.contains('editing'),
      pages: state.pages.length,
      blocks: state.pages.reduce((n, p) => n + p.els.length, 0)
    }));

    expect(project.editing).toBe(true);
    expect(project.pages).toBe(1);
    expect(project.blocks).toBe(0);
  });

  test('adding a block makes a history step and undo removes it', async ({ page }) => {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(() => typeof state !== 'undefined' && state.pages.length === 1, null, { timeout: 30000 });

    const historyBefore = await page.evaluate(() => hist.length);

    await page.evaluate(() => { addEl('h2', { text: 'Smoke test' }); });
    await expect.poll(() => page.evaluate(() => state.els.length)).toBe(1);
    expect(await page.evaluate(() => state.els[0].text)).toBe('Smoke test');

    const historyAfter = await page.evaluate(() => hist.length);
    expect(historyAfter).toBeGreaterThan(historyBefore);

    await page.evaluate(() => document.body.focus());
    await page.keyboard.press('Control+z');
    await expect.poll(() => page.evaluate(() => state.els.length)).toBe(0);
  });

  test('the project JSON has a name and pages', async ({ page }) => {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(() => typeof state !== 'undefined' && state.pages.length === 1, null, { timeout: 30000 });

    const project = await page.evaluate(() => JSON.parse(projectJson()));
    expect(typeof project.name).toBe('string');
    expect(project.name.length).toBeGreaterThan(0);
    expect(Array.isArray(project.pages)).toBe(true);
    expect(project.pages.length).toBeGreaterThan(0);
    expect(Array.isArray(project.pages[0].els)).toBe(true);
  });
});
