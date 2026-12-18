const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;

async function seed(page, count) {
  for (let i = 0; i < count; i++) {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
    await page.evaluate(() => persistNow());
  }
}

test.describe('Home page and dashboard', () => {
  test('the home page welcomes a new user', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto('/');
    await expect(page).toHaveTitle(/build a website/i);
    await expect(page.locator('#title')).toHaveText('Build a website in your browser.');
    await expect(page.locator('a[href="studio.html#/new"]').first()).toBeVisible();
    await expect(page.locator('a[href="dashboard.html"]').first()).toBeVisible();
    await expect(page.locator('a[href="store.html"]').first()).toBeVisible();
    await expect(page.locator('header a[href="changelog.html"]')).toBeVisible();
    await expect(page.locator('a[href="code-guide.html"]').first()).toBeVisible();
    await expect(page.locator('.release')).toHaveCount(0);
    await expect(page.locator('.feature-shot figcaption')).toHaveCount(0);
    await expect(page.locator('.faq details[open]')).toContainText('Can I use my own domain?');
    await expect(page.locator('.faq details[open]')).toContainText('does not include hosting');
    await expect(page.locator('.browsers')).toContainText('Firefox');
    await expect(page.locator('#mine')).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('the changelog page lists releases in the shared page style', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto('/changelog.html');
    await expect(page).toHaveTitle(/changelog/i);
    await expect(page.locator('h1')).toHaveText('Changelog');
    await expect(page.locator('.release-entry').first()).toContainText('3.10.0');
    await expect(page.locator('.release-entry').first()).toContainText('Manual code builder');
    await expect(page.locator('.release-entry').first()).toContainText('Code guide');
    await expect(page.locator('.site-footer')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('the clean address list matches the fallback router and the service worker', async ({ page }) => {
    await page.goto('/404.html');
    const lists = await page.evaluate(async () => {
      const sw = await (await fetch('/sw.js')).text();
      const html = await (await fetch('/404.html')).text();
      const cleanBlock = sw.match(/const CLEAN = \{([\s\S]*?)\};/);
      const pagesLine = html.match(/var pages = \{([^}]*)\};/);
      const pick = (text) => [...text.matchAll(/(?:'([\w-]+)'|([\w-]+)):\s*'(?:\.\/)?[^']+\.html'/g)]
        .map((m) => m[1] || m[2]).sort();
      return {
        worker: cleanBlock ? pick(cleanBlock[1]) : [],
        router: pagesLine ? pick(pagesLine[1]) : []
      };
    });
    expect(lists.worker).toContain('changelog');
    expect(lists.router).toEqual(lists.worker);
  });

  test('the dashboard renames a website and filters by status', async ({ page }) => {
    await seed(page, 2);
    await page.goto('/dashboard.html');
    await expect(page.locator('.site')).toHaveCount(2);

    const first = page.locator('.site').first();
    await first.locator('.menu summary').click();
    await first.locator('[data-act="rename"]').click();
    await expect(page.locator('#dlg')).toBeVisible();
    await page.fill('#dlgInput', 'Harbour Walk');
    await page.click('#dlgOk');
    await expect(page.locator('.site h3').first()).toHaveText('Harbour Walk');

    await first.locator('.menu summary').click();
    await first.locator('[data-act="ready"]').click();
    await expect(first.locator('.status')).toHaveText('Ready');

    await page.click('[data-f="ready"]');
    await expect(page.locator('.site')).toHaveCount(1);
    await expect(page.locator('.site h3')).toHaveText('Harbour Walk');
    await page.click('[data-f="draft"]');
    await expect(page.locator('.site')).toHaveCount(1);
    await expect(page.locator('.site h3')).not.toHaveText('Harbour Walk');

    await page.click('[data-f="all"]');
    await page.reload();
    await expect(page.locator('.site')).toHaveCount(2);
    await expect(page.locator('.site h3').first()).toHaveText('Harbour Walk');
    await expect(page.locator('.site .status').first()).toHaveText('Ready');
  });

  test('the dashboard deletes only the chosen website', async ({ page }) => {
    await seed(page, 2);
    await page.goto('/dashboard.html');
    await expect(page.locator('.site')).toHaveCount(2);
    const removed = await page.locator('.site').first().getAttribute('data-id');

    await page.locator('.site').first().locator('.menu summary').click();
    await page.locator('.site').first().locator('[data-act="del"]').click();
    await expect(page.locator('#dlg')).toBeVisible();
    await page.click('#dlgOk');
    await expect(page.locator('.site')).toHaveCount(1);
    expect(await page.locator('.site[data-id="' + removed + '"]').count()).toBe(0);
  });
});
