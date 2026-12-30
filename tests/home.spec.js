const { test, expect } = require('@playwright/test');

/* The studio registers a service worker on load. Firefox can stall the first
   navigation after the worker claims the page, and these tests do not test
   offline mode. Block the worker so page changes stay reliable, and open the
   dashboard in a new tab instead of leaving a just loaded studio. */
test.use({ serviceWorkers: 'block' });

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
    await expect(page.locator('a[href="studio#/new"]').first()).toBeVisible();
    await expect(page.locator('a[href="dashboard"]').first()).toBeVisible();
    await expect(page.locator('a[href="store"]').first()).toBeVisible();
    await expect(page.locator('header a[href="changelog"]')).toBeVisible();
    await expect(page.locator('a[href="code-guide"]').first()).toBeVisible();
    await expect(page.locator('.trusted')).toHaveCount(0);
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
    await expect.poll(() => new URL(page.url()).pathname).toBe('/changelog');
    await expect(page).toHaveTitle(/changelog/i);
    await expect(page.locator('h1')).toHaveText('Changelog');
    await expect(page.locator('.release-entry').first()).toContainText('3.13.0');
    await expect(page.locator('.release-entry').first()).toContainText('Drag and drop');
    await expect(page.locator('.release-entry').first()).toContainText('Trash for websites and pages');
    await expect(page.locator('.release-entry').first()).toContainText('version 47');
    await expect(page.locator('.release-entry').nth(1)).toContainText('3.12.4');
    await expect(page.locator('.release-entry').nth(1)).toContainText('Format check on import');
    await expect(page.locator('.release-entry').nth(1)).toContainText('Video and audio playback');
    await expect(page.locator('.release-entry').nth(1)).toContainText('version 46');
    await expect(page.locator('.release-entry').nth(2)).toContainText('3.12.3');
    await expect(page.locator('.release-entry').nth(2)).toContainText('My Templates');
    await expect(page.locator('.release-entry').nth(2)).toContainText('History panel');
    await expect(page.locator('.release-entry').nth(2)).toContainText('up to 1 GB');
    await expect(page.locator('.release-entry').nth(3)).toContainText('3.12.0');
    await expect(page.locator('.release-entry').nth(3)).toContainText('Full editing at each screen size');
    await expect(page.locator('.release-entry').nth(3)).toContainText('Drag and resize on each screen');
    await expect(page.locator('.release-entry').nth(4)).toContainText('3.11.0');
    await expect(page.locator('.release-entry').nth(4)).toContainText('Studio language setting');
    await expect(page.locator('.release-entry').nth(4)).toContainText('Toast notifications removed');
    await expect(page.locator('.release-entry').nth(5)).toContainText('Manual code builder');
    await expect(page.locator('.release-entry').nth(5)).toContainText('Code guide');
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

  test('all public pages use clean addresses and clean links', async ({ page }) => {
    const pages = ['/', '/dashboard.html', '/store.html', '/guide.html', '/code-guide.html', '/changelog.html', '/privacy.html', '/terms.html', '/sitemap.html', '/404.html'];
    for (const path of pages) {
      await page.goto(path, { waitUntil: 'load' });
      if (path !== '/404.html') {
        await expect.poll(() => new URL(page.url()).pathname.endsWith('.html'), `${path} address`).toBe(false);
      }
      await expect.poll(async () => page.evaluate(() => [...document.querySelectorAll('a[href]')]
        .filter((a) => !a.hasAttribute('download'))
        .filter((a) => {
          const href = a.getAttribute('href') || '';
          if (href.charAt(0) === '#') return false;
          try {
            const url = new URL(href, location.href);
            return url.origin === location.origin && /\.html?$/i.test(url.pathname);
          } catch (e) { return false; }
        }).map((a) => a.getAttribute('href'))), `${path} links`).toEqual([]);
    }
  });

  test('the legal pages and the site map agree with the studio facts', async ({ page }) => {
    await page.goto('/terms.html');
    await expect(page.locator('.chapter-body')).not.toContainText('Google Fonts');
    await expect(page.locator('.chapter-body')).toContainText('serves its own fonts');
    await expect(page.locator('.chapter-body')).toContainText('GNU General Public License, version 3');
    await page.goto('/privacy.html');
    await expect(page.locator('.chapter-body')).toContainText('picsum.photos');
    await expect(page.locator('.chapter-body')).toContainText('No font request goes to Google');
    await expect(page.locator('.chapter-body')).toContainText('moves a website to Trash');
    await expect(page.locator('.chapter-body')).not.toContainText('folders, tags');
    await expect(page.locator('.kv, .chapter-kicker')).toContainText('Last updated 29 December 2026');
    await page.goto('/sitemap.html');
    await expect(page.locator('.chapter-lead')).toContainText('live at studio');
    await expect(page.locator('.legal-meta')).toContainText('10 site pages');
    const facts = await page.evaluate(async () => {
      const [sw, updates] = await Promise.all([
        fetch('/sw.js').then((r) => r.text()),
        fetch('/updates.json').then((r) => r.json())
      ]);
      const cache = (sw.match(/const CACHE = 'webforge-v(\d+)'/) || [])[1];
      return { cache, note: updates.notes.map((n) => n.text).join(' ') };
    });
    expect(facts.note).toContain('version ' + facts.cache);

    await page.goto('/studio.html?new');
    await page.waitForFunction(() => window.__wfReady === true, null, { timeout: 30000 });
    const review = await page.evaluate(() => {
      addEl('p', { text: 'Review copy.' });
      save(true);
      return reviewHtml(state.pages[0].slug);
    });
    expect(review).not.toContain('fonts.googleapis.com');
    expect(review).not.toContain('fonts.gstatic.com');
    expect(review).toContain('@font-face');
  });

  test('the dashboard renames a website and filters by status', async ({ page: studio, context }) => {
    await seed(studio, 2);
    const dashboard = await context.newPage();
    await dashboard.goto('/dashboard.html');
    await expect(dashboard.locator('.site')).toHaveCount(2);

    const first = dashboard.locator('.site').first();
    await first.locator('.menu summary').click();
    await first.locator('[data-act="rename"]').click();
    await expect(dashboard.locator('#dlg')).toBeVisible();
    await dashboard.fill('#dlgInput', 'Harbour Walk');
    await dashboard.click('#dlgOk');
    await expect(dashboard.locator('.site h3').first()).toHaveText('Harbour Walk');

    await first.locator('.menu summary').click();
    await first.locator('[data-act="ready"]').click();
    await expect(first.locator('.status')).toHaveText('Ready');

    await dashboard.click('[data-f="ready"]');
    await expect(dashboard.locator('.site')).toHaveCount(1);
    await expect(dashboard.locator('.site h3')).toHaveText('Harbour Walk');
    await dashboard.click('[data-f="draft"]');
    await expect(dashboard.locator('.site')).toHaveCount(1);
    await expect(dashboard.locator('.site h3')).not.toHaveText('Harbour Walk');

    await dashboard.click('[data-f="all"]');
    await dashboard.reload();
    await expect(dashboard.locator('.site')).toHaveCount(2);
    await expect(dashboard.locator('.site h3').first()).toHaveText('Harbour Walk');
    await expect(dashboard.locator('.site .status').first()).toHaveText('Ready');
  });

  test('the dashboard deletes only the chosen website', async ({ page: studio, context }) => {
    await seed(studio, 2);
    const dashboard = await context.newPage();
    await dashboard.goto('/dashboard.html');
    await expect(dashboard.locator('.site')).toHaveCount(2);
    const removed = await dashboard.locator('.site').first().getAttribute('data-id');

    await dashboard.locator('.site').first().locator('.menu summary').click();
    await dashboard.locator('.site').first().locator('[data-act="del"]').click();
    await expect(dashboard.locator('#dlg')).toBeVisible();
    await dashboard.click('#dlgOk');
    await expect(dashboard.locator('.site')).toHaveCount(1);
    expect(await dashboard.locator('.site[data-id="' + removed + '"]').count()).toBe(0);
  });
});
