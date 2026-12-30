const path = require('path');
const { pathToFileURL } = require('url');
const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;

test.describe('Public pages and content', () => {
  test('the guide states the current studio counts, shortcut and studio link', async ({ page }) => {
    await page.goto('/guide.html');
    const note = page.locator('.side-note');
    await expect(note).toContainText('382 blocks');
    await expect(note).toContainText('191 actions');
    const text = await page.evaluate(() => document.body.textContent);
    expect(text).not.toContain('337 blocks');
    expect(text).not.toContain('190 Studio+');
    expect(text).not.toContain('190 local actions');
    await expect(page.locator('.shortcut-table')).toContainText('Save the website now');
    await expect(page.locator('.shortcut-table')).not.toContainText('Download the single-file HTML');
    await expect(page.locator('.doc-cta')).toHaveAttribute('href', 'studio');
    await expect(page.locator('footer a', { hasText: 'Your first site' }).first()).toHaveAttribute('href', '#first-site');
  });

  test('every footer link for Your first site opens that guide chapter', async ({ page }) => {
    const pages = ['/', '/dashboard.html', '/store.html', '/guide.html', '/changelog.html', '/privacy.html', '/terms.html', '/sitemap.html', '/404.html'];
    for (const url of pages) {
      await page.goto(url, { waitUntil: 'load' });
      const href = await page.locator('footer a', { hasText: 'Your first site' }).first().getAttribute('href');
      expect(href, url).toMatch(/(?:guide)?#first-site$/);
    }
  });

  test('the dashboard duplicate gets its own number and link', async ({ page }) => {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
    await page.evaluate(async () => { state.name = 'Alpha'; await persistNow(); });
    await page.waitForTimeout(300);

    await page.goto('/dashboard.html');
    await expect(page.locator('.site')).toHaveCount(1);
    await page.locator('.site .menu summary').first().click();
    await page.locator('.site [data-act="dup"]').first().click();
    await expect(page.locator('.site')).toHaveCount(2);

    const cards = await page.evaluate(() => [...document.querySelectorAll('.site')].map((s) => ({
      num: s.querySelector('.site-num').textContent,
      href: s.querySelector('.site-open').getAttribute('href'),
      name: s.querySelector('h3').textContent
    })));
    expect(new Set(cards.map((c) => c.num)).size).toBe(2);
    expect(new Set(cards.map((c) => c.href)).size).toBe(2);
    expect(new Set(cards.map((c) => c.name)).size).toBe(2);
  });

  test('the code guide has unique ids and its validation link opens the right chapter', async ({ page }) => {
    await page.goto('/code-guide.html');
    await page.waitForFunction(() => document.body.classList.contains('docs-ready'), null, { timeout: 15000 });
    const duplicates = await page.evaluate(() => {
      const seen = {};
      const out = [];
      document.querySelectorAll('[id]').forEach((el) => {
        if (seen[el.id]) out.push(el.id);
        else seen[el.id] = true;
      });
      return out;
    });
    expect(duplicates).toEqual([]);

    const link = page.locator('[data-section-link]').filter({ hasText: 'Validating your work' });
    await expect(link).toHaveAttribute('href', '#validating-work');
    await link.click();
    await expect(page.locator('#docArticle .doc-chapter:visible')).toHaveAttribute('data-chapter', 'debug-publish');
    await expect(page.locator('#validating-work')).toBeVisible();
  });

  test('the template store preview moves through pages with the arrow keys', async ({ page }) => {
    await page.goto('/store.html');
    const start = await page.evaluate(() => TPL.findIndex((t) => SD.tplPages(t).length >= 3));
    expect(start).toBeGreaterThanOrEqual(0);
    await page.evaluate((i) => openDetail(i), start);
    await expect(page.locator('#detail')).toHaveClass(/open/);
    await expect(page.locator('#dpages button.on')).toContainText('1. ');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#dpages button.on')).toContainText('2. ');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#dpages button.on')).toContainText('3. ');
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#dpages button.on')).toContainText('2. ');
  });

  test('deleting every website does not bring an old local list back', async ({ page }) => {
    await page.goto('/dashboard.html');
    await expect(page.locator('#storeNote')).toContainText('browser');
    await page.evaluate(() => {
      localStorage.setItem('webforge.projects.v2', JSON.stringify([{ id: 'wold', num: 1, name: 'Old site', created: 1, updated: 2, pages: [{ id: 'p1', num: 1, name: 'Home', slug: 'home', els: [] }] }]));
    });
    await page.goto('/dashboard.html');
    await expect(page.locator('.site')).toHaveCount(1);
    await page.locator('.site .menu summary').first().click();
    await page.locator('.site [data-act="del"]').first().click();
    await page.click('#dlgOk');
    await expect(page.locator('.site')).toHaveCount(0);
    await page.goto('/dashboard.html');
    await expect(page.locator('.site')).toHaveCount(0);
    await expect(page.locator('#empty')).toBeVisible();
  });

  test('404.html opened from a folder links to the .html files', async ({ page }) => {
    const file = pathToFileURL(path.join(__dirname, '..', '404.html')).href;
    await page.goto(file);
    const links = await page.evaluate(() => [...document.querySelectorAll('a[href]')]
      .filter((a) => !(a.getAttribute('href') || '').startsWith('#'))
      .filter((a) => /^file:/.test(a.href))
      .map((a) => a.getAttribute('href')));
    expect(links.length).toBeGreaterThan(0);
    for (const href of links) expect(href, href).toMatch(/\.html(?:[?#]|$)/);
  });

  test('the guide pages opened from a folder link to the .html files', async ({ page }) => {
    for (const name of ['guide.html', 'code-guide.html']) {
      const file = pathToFileURL(path.join(__dirname, '..', name)).href;
      await page.goto(file, { waitUntil: 'load' });
      const links = await page.evaluate(() => [...document.querySelectorAll('a[href]')]
        .filter((a) => /^file:/.test(a.href))
        .map((a) => a.getAttribute('href')));
      expect(links.length).toBeGreaterThan(0);
      for (const href of links) {
        if (href.startsWith('#')) continue;
        expect(href, name + ' ' + href).toMatch(/\.html(?:[?#]|$)/);
      }
    }
  });
});
