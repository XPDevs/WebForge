const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;

async function openStudio(page) {
  await page.goto('/studio.html?new');
  await page.waitForFunction(READY, null, { timeout: 30000 });
  await page.waitForFunction(STUDIO, null, { timeout: 30000 });
}

test.describe('ZIP import, progress and backup restore', () => {
  test.beforeEach(async ({ page }) => {
    await openStudio(page);
  });

  test('imports a website from a ZIP project file', async ({ page }) => {
    const bytes = await page.evaluate(() => {
      const project = {
        name: 'Zip Site',
        pages: [{ name: 'Home', slug: 'home', els: [{ type: 'h1', x: 40, y: 40, w: 600, h: 'auto', zidx: 1, text: 'From zip' }] }],
        theme: {}, meta: {}
      };
      return Array.from(zipStore([
        { name: 'websites/zip-site.forge.json', text: JSON.stringify(project) },
        { name: 'README.txt', text: 'read me' }
      ]));
    });
    await page.evaluate(() => WFImport.openProject());
    await expect(page.locator('#wfImpSheet')).toBeVisible();
    await page.locator('#wfImpSheet input[type=file]').setInputFiles({
      name: 'export.zip',
      mimeType: 'application/zip',
      buffer: Buffer.from(bytes)
    });
    await expect.poll(() => page.locator('#wfImpSheet textarea').inputValue(), { timeout: 10000 }).toContain('Zip Site');
    await page.locator('#wfImpSheet .modal-f .btn.primary').click();
    await expect.poll(() => page.evaluate(() => state.name), { timeout: 10000 }).toBe('Zip Site');
    expect(await page.evaluate(() => state.els.map((e) => e.text))).toContain('From zip');
    await expect(page.locator('#wfImpSheet')).toHaveCount(0);
  });

  test('shows progress while reading a ZIP and Cancel stops the import', async ({ page }) => {
    const bytes = await page.evaluate(() => {
      window.__wfZipReadOrig = WFZipRead.read;
      WFZipRead.read = function (file, opts) {
        return new Promise(function (resolve, reject) {
          if (opts && opts.onProgress) opts.onProgress(0.3);
          if (opts && opts.signal) {
            opts.signal.addEventListener('abort', function () {
              var err = new Error('cancelled');
              err.name = 'AbortError';
              reject(err);
            });
          }
        });
      };
      const project = { name: 'Slow zip', pages: [{ name: 'Home', slug: 'home', els: [{ type: 'p', text: 'Later' }] }] };
      return Array.from(zipStore([{ name: 'slow.forge.json', text: JSON.stringify(project) }]));
    });
    await page.evaluate(() => WFImport.openProject());
    await page.locator('#wfImpSheet input[type=file]').setInputFiles({
      name: 'slow.zip',
      mimeType: 'application/zip',
      buffer: Buffer.from(bytes)
    });
    const dlg = page.locator('#wfProgress');
    await expect(dlg).toBeVisible();
    await expect(page.locator('#wfProgressTitle')).toHaveText('Reading ZIP');
    expect(await page.locator('#wfProgress [role=progressbar]').getAttribute('aria-valuenow')).toBe('30');
    await expect(page.locator('#wfProgressCancel')).toBeVisible();
    await page.locator('#wfProgressCancel').click();
    await expect(dlg).toHaveCount(0);
    await expect(page.locator('#wfImpSheet')).toBeVisible();
    await expect(page.locator('#wfImpSheet')).toContainText('ZIP import cancelled.');
    expect(await page.locator('#wfImpSheet textarea').inputValue()).toBe('');
    await expect(page.locator('#wfImpSheet .modal-f .btn.primary')).toBeDisabled();
    await page.evaluate(() => { WFZipRead.read = window.__wfZipReadOrig; });
  });

  test('a backup ZIP with several websites asks for the full restore instead of importing one', async ({ page }) => {
    const bytes = await page.evaluate(() => {
      const mk = (n) => ({ name: n, pages: [{ name: 'Home', slug: 'home', els: [{ type: 'p', text: n }] }] });
      return Array.from(zipStore([
        { name: 'webforge-backup.json', text: JSON.stringify({ projects: [mk('One'), mk('Two')] }) }
      ]));
    });
    await page.evaluate(() => WFImport.openProject());
    await page.locator('#wfImpSheet input[type=file]').setInputFiles({
      name: 'library.zip',
      mimeType: 'application/zip',
      buffer: Buffer.from(bytes)
    });
    await expect(page.locator('#wfImpSheet')).toContainText('This backup holds several websites. Restore it from Studio settings, Data to add them all.');
    await expect(page.locator('#wfImpSheet .modal-f .btn.primary')).toBeDisabled();
    await expect(page.locator('#wfImpSheet textarea')).toHaveValue('');
  });

  test('restores a backup ZIP including My Templates', async ({ page }) => {
    await page.evaluate(async () => {
      state.name = 'Old website';
      addEl('h2', { text: 'Old block' });
      await save(true);
      await persistNow();
    });
    await page.waitForTimeout(400);
    const bytes = await page.evaluate(() => {
      const row = projectsCache.find((p) => p.id === activeProjectId);
      const copy = JSON.parse(JSON.stringify(row));
      copy.name = 'Restored zip website';
      copy.updated = Date.now() + 5000;
      copy.pages[0].els[0].text = 'Restored zip block';
      const backup = {
        app: 'WebForge Studio',
        created: new Date().toISOString(),
        projects: [copy],
        components: [],
        assets: [],
        myTemplates: [{ id: 'mt-zip-test', name: 'Zip template', updated: Date.now(), pages: [{ name: 'Home', els: [] }] }]
      };
      return Array.from(zipStore([
        { name: 'webforge-backup.json', text: JSON.stringify(backup) },
        { name: 'README.txt', text: 'backup' }
      ]));
    });
    await page.setInputFiles('#backupFileInput', {
      name: 'webforge-backup-2026-12-26.zip',
      mimeType: 'application/zip',
      buffer: Buffer.from(bytes)
    });
    await page.waitForSelector('#m-confirm.open', { timeout: 10000 });
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'load', timeout: 15000 }),
      page.click('#confirmYes')
    ]);
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
    await page.waitForTimeout(600);
    const after = await page.evaluate(async () => {
      const rows = await dbAll('projects');
      const row = rows.find((p) => p.id === activeProjectId);
      const mine = await WFMyTemplates.read();
      return {
        name: state.name,
        text: state.els[0] && state.els[0].text,
        rowName: row && row.name,
        rowText: row && row.pages[0].els[0] && row.pages[0].els[0].text,
        mine: mine.map((t) => t.id)
      };
    });
    expect(after.name).toBe('Restored zip website');
    expect(after.text).toBe('Restored zip block');
    expect(after.rowName).toBe('Restored zip website');
    expect(after.rowText).toBe('Restored zip block');
    expect(after.mine).toContain('mt-zip-test');
  });
});
