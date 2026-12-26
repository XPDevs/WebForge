const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;

/* WebKit reports a same-origin request that a navigation cancels as a
   "due to access control checks" page error, even when the page catches the
   rejection (WebKit bug 329152, Playwright issue #43120). The studio catches
   its update check and service worker registration, so ignore only those two
   paths in WebKit. */
const CANCELLED_APP_REQUEST = /^\/(?:[^ ]*\/)?(?:updates\.json|sw\.js)(?:\?[^ ]*)? due to access control checks\.$/;

function watchErrors(page, browserName) {
  const errors = [];
  page.on('pageerror', (e) => {
    if (browserName === 'webkit' && CANCELLED_APP_REQUEST.test(e.message)) return;
    errors.push(e.message);
  });
  return errors;
}

async function openStudioNew(page) {
  await page.goto('/studio.html?new');
  await page.waitForFunction(READY, null, { timeout: 30000 });
  await page.waitForFunction(STUDIO, null, { timeout: 30000 });
}

async function saveTemplateFromStudio(page, name) {
  await page.locator('.ptab[data-rpane="page"]').click();
  await page.locator('#saveTplBtn').click();
  await expect(page.locator('#m-confirm.open')).toBeVisible();
  await page.locator('#m-confirm.open #confirmInput').fill(name);
  await page.locator('#m-confirm.open #confirmYes').click();
  await expect(page.locator('#saveTip')).toContainText('Template saved');
}

test.describe('My Templates', () => {
  test('saves a website as a template and shows it in the dashboard and the store', async ({ page, browserName }) => {
    test.setTimeout(120000);
    const errors = watchErrors(page, browserName);

    await openStudioNew(page);
    await page.locator('#projName').fill('Launch Site');
    await page.locator('#projName').dispatchEvent('change');
    await page.evaluate(() => {
      addEl('h1', { text: 'Saved hero' });
      addEl('p', { text: 'Template body copy' });
      commit();
      save(true);
    });
    await saveTemplateFromStudio(page, 'My Launch Site');

    const saved = await page.evaluate(async () => await WFMyTemplates.read());
    expect(saved.length).toBe(1);
    expect(saved[0].name).toBe('My Launch Site');
    expect(saved[0].cat).toBe('My Templates');
    expect(saved[0].pages.length).toBe(1);
    expect(saved[0].pages[0].els.length).toBe(2);
    expect(saved[0].pages[0].els[0][0]).toBe('h1');
    expect(saved[0].pages[0].els[0][1].text).toBe('Saved hero');

    await page.goto('/dashboard.html');
    await expect(page.locator('#tplSection')).toBeVisible();
    await expect(page.locator('#tplGrid .lib-card')).toHaveCount(1);
    await expect(page.locator('#tplGrid .lib-card')).toContainText('My Launch Site');
    await expect(page.locator('#tplGrid .lib-card')).toContainText('1 page');
    await expect(page.locator('#tplCount')).toContainText('1 template');
    await expect(page.locator('#newTpl')).toBeVisible();
    await expect(page.locator('#tplGrid .lib-card a.btn.primary')).toHaveAttribute('href', /\/?studio(\.html)?\?mytpl=/);

    await page.locator('#tplSection a[href*="store"]').click();
    await expect.poll(() => new URL(page.url()).pathname).toBe('/store');
    await expect(page.locator('#mineGrid .mine-card')).toHaveCount(1);
    await expect(page.locator('#mineGrid .mine-card')).toContainText('My Launch Site');
    await expect(page.locator('#cats [data-cat="My Templates"]')).toBeVisible();

    await page.locator('#q').fill('My Launch Site');
    await expect(page.locator('#grid .card')).toHaveCount(1);
    await expect(page.locator('#grid .card')).toContainText('My Launch Site');
    await page.locator('#q').fill('');

    await page.locator('#mineGrid .mine-card [data-mact="preview"]').click();
    await expect(page.locator('#detail.open')).toBeVisible();
    await expect(page.locator('#dname')).toHaveText('My Launch Site');
    await expect(page.locator('#dcat')).toHaveText('My Templates');
    await expect.poll(() => page.evaluate(() => (document.querySelector('#dframe iframe') || {}).srcdoc || '')).toContain('Saved hero');
    await page.locator('#duse').click();
    await page.waitForURL(/studio\.html\?mytpl=/, { timeout: 15000 });
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
    const opened = await page.evaluate(() => ({ name: state.name, texts: state.els.map((e) => e.text) }));
    expect(opened.name).toBe('My Launch Site');
    expect(opened.texts).toContain('Saved hero');
    expect(errors).toEqual([]);
  });

  test('New template opens a blank studio, and the dashboard can rename and delete a template', async ({ page, browserName }) => {
    test.setTimeout(120000);
    const errors = watchErrors(page, browserName);

    await page.goto('/store.html');
    await expect(page.locator('#mineGrid')).toBeVisible();
    await expect(page.locator('#mineGrid')).toContainText('No saved templates yet');
    await page.locator('#newTpl').click();
    await page.waitForURL(/studio\.html\?new&template=1/, { timeout: 15000 });
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
    await expect(page.locator('#pane-page')).toBeVisible();
    await expect(page.locator('#saveTplBtn')).toBeVisible();
    await expect(page.locator('#saveTip')).toContainText('New template');
    await expect.poll(() => page.evaluate(() => location.search)).not.toContain('template=1');
    const blank = await page.evaluate(() => ({ els: state.els.length }));
    expect(blank.els).toBe(0);

    await page.evaluate(() => {
      addEl('h2', { text: 'Brand new block' });
      commit();
      save(true);
    });
    await saveTemplateFromStudio(page, 'Second Layout');

    await page.goto('/dashboard.html');
    await expect(page.locator('#tplGrid .lib-card')).toContainText('Second Layout');
    await page.locator('#tplGrid .lib-card [data-tplact="rename"]').click();
    await expect(page.locator('#dlg')).toBeVisible();
    await page.locator('#dlgInput').fill('Renamed Layout');
    await page.locator('#dlgOk').click();
    await expect(page.locator('#tplGrid .lib-card')).toContainText('Renamed Layout');
    await expect.poll(() => page.evaluate(async () => (await WFMyTemplates.read()).map((t) => t.name))).toEqual(['Renamed Layout']);

    await page.locator('#tplGrid .lib-card [data-tplact="del"]').click();
    await expect(page.locator('#dlg')).toBeVisible();
    await page.locator('#dlgOk').click();
    await expect(page.locator('#tplGrid .lib-card')).toHaveCount(0);
    await expect(page.locator('#tplFoot')).toContainText('Save as template');
    await expect.poll(() => page.evaluate(async () => (await WFMyTemplates.read()).length)).toBe(0);

    await page.locator('#newTpl').click();
    await page.waitForURL(/studio\.html\?new&template=1/, { timeout: 15000 });
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
    await expect(page.locator('#pane-page')).toBeVisible();
    await expect(page.locator('#saveTplBtn')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('the store can rename and delete a saved template, and previews its content', async ({ page, browserName }) => {
    test.setTimeout(120000);
    const errors = watchErrors(page, browserName);

    await openStudioNew(page);
    await page.evaluate(() => {
      addEl('h2', { text: 'Store card block' });
      commit();
      save(true);
    });
    await saveTemplateFromStudio(page, 'Store Layout');

    await page.goto('/store.html');
    await expect(page.locator('#mineGrid .mine-card')).toContainText('Store Layout');
    await page.locator('#mineGrid .mine-card [data-mact="preview"]').click();
    await expect(page.locator('#detail.open')).toBeVisible();
    await expect.poll(() => page.evaluate(() => (document.querySelector('#dframe iframe') || {}).srcdoc || '')).toContain('Store card block');

    await page.locator('#drename').click();
    await expect(page.locator('#tplDlg')).toBeVisible();
    await page.locator('#tplDlgInput').fill('Store Renamed');
    await page.locator('#tplDlgOk').click();
    await expect(page.locator('#dname')).toHaveText('Store Renamed');
    await expect(page.locator('#mineGrid .mine-card')).toContainText('Store Renamed');
    await expect.poll(() => page.evaluate(async () => (await WFMyTemplates.read()).map((t) => t.name))).toEqual(['Store Renamed']);

    await page.locator('#ddel').click();
    await expect(page.locator('#tplDlg')).toBeVisible();
    await page.locator('#tplDlgOk').click();
    await expect(page.locator('#detail')).not.toHaveClass(/open/);
    await expect(page.locator('#mineGrid .mine-card')).toHaveCount(0);
    await expect(page.locator('#mineGrid')).toContainText('No saved templates yet');
    await expect.poll(() => page.evaluate(async () => (await WFMyTemplates.read()).length)).toBe(0);
    expect(errors).toEqual([]);
  });
});
