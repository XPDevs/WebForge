const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;

async function openStudio(page) {
  await page.goto('/studio.html?new');
  await page.waitForFunction(READY, null, { timeout: 30000 });
  await page.waitForFunction(STUDIO, null, { timeout: 30000 });
  await page.evaluate(() => persistNow());
}

test.describe('Studio pages and numbered links', () => {
  test('the dashboard lists a website and its pages with numbers', async ({ page }) => {
    await openStudio(page);

    const saved = await page.evaluate(() => ({
      project: projectNumNow(),
      page: curPage().num,
      name: state.name
    }));
    expect(saved.project).toBeGreaterThan(0);
    expect(saved.page).toBeGreaterThan(0);

    await page.goto('/dashboard.html');
    await expect(page.locator('.site')).toHaveCount(1);
    await expect(page.locator('.site-num')).toHaveText(String(saved.project).padStart(2, '0'));
    await expect(page.locator('.site h3')).toHaveText(saved.name);

    await expect.poll(() => page.locator('.site-open').getAttribute('href')).toBe('studio#/project/' + saved.project);
    await expect.poll(() => page.locator('.site .pchip').first().getAttribute('href')).toBe('studio#/project/' + saved.project + '/page/' + saved.page);
  });

  test('a numbered address opens the website and the page', async ({ page }) => {
    await openStudio(page);
    await page.evaluate(() => addEl('h2', { text: 'Deep link block' }));

    await page.evaluate(() => document.getElementById('addPage').click());
    await page.waitForSelector('#m-confirm.open');
    await page.fill('#confirmInput', 'About');
    await page.click('#confirmYes');
    await expect.poll(() => page.evaluate(() => state.pages.length)).toBe(2);

    const saved = await page.evaluate(() => ({
      project: projectNumNow(),
      home: state.pages[0].num,
      about: state.pages[1].num
    }));
    expect(saved.about).not.toBe(saved.home);
    await page.evaluate(() => persistNow());

    await page.goto('/dashboard.html');
    await page.goto('/studio.html#/project/' + saved.project + '/page/' + saved.home);
    await page.waitForFunction(READY, null, { timeout: 30000 });
    const first = await page.evaluate(() => ({
      editing: document.body.classList.contains('editing'),
      page: curPage().name,
      text: state.els[0] && state.els[0].text,
      hash: location.hash
    }));
    expect(first.editing).toBe(true);
    expect(first.page).toBe('Home');
    expect(first.text).toBe('Deep link block');
    expect(first.hash).toBe('#/project/' + saved.project + '/page/' + saved.home);

    await page.goto('/studio.html#/project/' + saved.project + '/page/' + saved.about);
    await page.waitForFunction(READY, null, { timeout: 30000 });
    expect(await page.evaluate(() => curPage().name)).toBe('About');
    expect(await page.evaluate(() => location.hash)).toBe('#/project/' + saved.project + '/page/' + saved.about);
  });

  test('the pages panel adds, renames, switches and deletes pages', async ({ page }) => {
    await openStudio(page);
    const homeId = await page.evaluate(() => state.pages[0].id);
    const homeNum = await page.evaluate(() => state.pages[0].num);

    await page.evaluate(() => document.getElementById('addPage').click());
    await page.waitForSelector('#m-confirm.open');
    await page.fill('#confirmInput', 'About');
    await page.click('#confirmYes');
    await expect.poll(() => page.evaluate(() => state.pages.length)).toBe(2);
    await expect.poll(() => page.evaluate(() => curPage().name)).toBe('About');
    const aboutNum = await page.evaluate(() => curPage().num);
    expect(aboutNum).toBeGreaterThan(homeNum);
    await expect.poll(() => page.evaluate(() => location.hash)).toContain('/page/' + aboutNum);

    await page.evaluate(() => {
      const input = document.getElementById('pgName');
      input.value = 'About us';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(await page.evaluate(() => curPage().name)).toBe('About us');

    await page.selectOption('#pageSelect', homeId);
    await expect.poll(() => page.evaluate(() => curPage().id)).toBe(homeId);
    await expect.poll(() => page.evaluate(() => location.hash)).toContain('/page/' + homeNum);

    const aboutId = await page.evaluate(() => state.pages[1].id);
    await page.evaluate((id) => document.querySelector('[data-del-page="' + id + '"]').click(), aboutId);
    await page.waitForSelector('#m-confirm.open');
    await page.click('#confirmYes');
    await expect.poll(() => page.evaluate(() => state.pages.length)).toBe(1);
    expect(await page.evaluate(() => curPage().id)).toBe(homeId);
    expect(await page.evaluate(() => location.hash)).toContain('/page/' + homeNum);
  });

  test('a new address starts a blank website', async ({ page }) => {
    await page.goto('/studio.html#/new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
    const blank = await page.evaluate(() => ({
      editing: document.body.classList.contains('editing'),
      pages: state.pages.length,
      els: state.els.length,
      hash: location.hash
    }));
    expect(blank.editing).toBe(true);
    expect(blank.pages).toBe(1);
    expect(blank.els).toBe(0);
    expect(blank.hash).toMatch(/^#\/project\/\d+\/page\/\d+$/);
  });

  test('the studio always opens the editor', async ({ page }) => {
    await page.goto('/studio.html');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
    await expect(page.locator('#home')).toHaveCount(0);
    expect(await page.evaluate(() => document.body.classList.contains('editing'))).toBe(true);
    expect(await page.evaluate(() => location.hash)).toMatch(/^#\/project\/\d+\/page\/\d+$/);
  });

  test('the studio brand goes to the dashboard', async ({ page }) => {
    await page.goto('/studio.html');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.click('#brandHome');
    await expect.poll(() => new URL(page.url()).pathname).toBe('/dashboard');
    await expect(page.locator('#title')).toHaveText('Your websites');
  });

  test('an old link to the studio opens the studio at a clean address', async ({ page }) => {
    await page.goto('/?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
    await expect.poll(() => page.evaluate(() => location.pathname)).toBe('/studio');
    expect(await page.evaluate(() => document.body.classList.contains('editing'))).toBe(true);
    expect(await page.evaluate(() => location.hash)).toMatch(/^#\/project\/\d+\/page\/\d+$/);
  });

  test('an unknown website number opens the latest website instead', async ({ page }) => {
    await page.goto('/studio.html#/project/99');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
    const opened = await page.evaluate(() => ({
      editing: document.body.classList.contains('editing'),
      hash: location.hash
    }));
    expect(opened.editing).toBe(true);
    expect(opened.hash).toMatch(/^#\/project\/\d+\/page\/\d+$/);
    expect(opened.hash).not.toContain('/project/99');
  });

  test('a template from the store opens in the studio', async ({ page }) => {
    await page.goto('/store.html');
    const name = await page.evaluate(() => TPL[0].name);
    await page.locator('[data-use]').first().click();
    await page.waitForURL(/\/studio#\/project\/\d+\/page\/\d+$/, { timeout: 30000 });
    await page.waitForFunction(READY, null, { timeout: 45000 });
    await page.waitForFunction(() => document.body.classList.contains('editing'), null, { timeout: 45000 });
    expect(new URL(page.url()).pathname).toBe('/studio');
    expect(await page.evaluate(() => state.name)).toBe(name);
    expect(await page.evaluate(() => location.search)).toBe('');
  });

  test('the store returns to the same studio page', async ({ page }) => {
    await page.goto('/store.html?from=' + encodeURIComponent('studio.html#/project/1/page/2'));
    expect(await page.locator('#studioLink').getAttribute('href')).toBe('studio#/project/1/page/2');
    await page.goto('/store.html?from=' + encodeURIComponent('studio#/project/3/page/1'));
    expect(await page.locator('#studioLink').getAttribute('href')).toBe('studio#/project/3/page/1');
  });
});
