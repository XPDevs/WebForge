const fs = require('fs');
const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;

async function makeSite(page, name) {
  await page.goto('/studio.html?new');
  await page.waitForFunction(READY, null, { timeout: 30000 });
  await page.waitForFunction(STUDIO, null, { timeout: 30000 });
  await page.evaluate(async (n) => {
    state.name = n;
    addEl('h2', { text: 'Hello from ' + n });
    commit();
    await save(true);
    await persistNow();
  }, name);
  return page.evaluate(() => ({
    id: activeProjectId,
    num: projectNumNow(),
    pageId: state.pageId,
    pageNum: curPage().num,
    name: state.name
  }));
}

function readStoreOnlyZip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  expect(eocd, 'end of central directory').toBeGreaterThanOrEqual(0);
  const count = buf.readUInt16LE(eocd + 10);
  const cdOffset = buf.readUInt32LE(eocd + 16);
  const out = {};
  let p = cdOffset;
  for (let i = 0; i < count; i++) {
    expect(buf.readUInt32LE(p), 'central header signature').toBe(0x02014b50);
    expect(buf.readUInt16LE(p + 10), 'store method').toBe(0);
    const size = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const offset = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nameLen).toString('utf8');
    expect(buf.readUInt32LE(offset), 'local header signature').toBe(0x04034b50);
    const localName = buf.readUInt16LE(offset + 26);
    const localExtra = buf.readUInt16LE(offset + 28);
    const start = offset + 30 + localName + localExtra;
    out[name] = buf.slice(start, start + size);
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

test.describe('Dashboard trash, backup and continue', () => {
  test('deleting a website moves it to Trash and Restore brings it back', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const site = await makeSite(page, 'Trash restore site');
    await page.goto('/dashboard.html');
    await expect(page.locator('.site')).toHaveCount(1);
    await expect(page.locator('.site h3')).toHaveText('Trash restore site');

    await page.locator('.site .menu summary').first().click();
    await page.locator('.site [data-act="del"]').first().click();
    await expect(page.locator('#dlg')).toBeVisible();
    await expect(page.locator('#dlgMsg')).toContainText('move to Trash');
    await page.click('#dlgOk');

    await expect(page.locator('.site')).toHaveCount(0);
    await expect(page.locator('#empty')).toBeVisible();
    await expect(page.locator('#trashCount')).toHaveText('1');
    await expect(page.locator('#trashSection')).toBeHidden();

    await page.locator('#trashToggle').click();
    await expect(page.locator('#trashSection')).toBeVisible();
    await expect(page.locator('#trashGrid .trash-card')).toHaveCount(1);
    await expect(page.locator('#trashGrid .trash-card')).toContainText('Trash restore site');
    await page.locator('#trashGrid [data-tact="restore"]').click();

    await expect(page.locator('.site')).toHaveCount(1);
    await expect(page.locator('.site h3')).toHaveText('Trash restore site');
    await expect(page.locator('#trashCount')).toHaveText('0');
    await expect(page.locator('#message')).toContainText('restored');

    await page.reload();
    await expect(page.locator('.site')).toHaveCount(1);
    await expect(page.locator('.site h3')).toHaveText('Trash restore site');
    expect(await page.evaluate(() => document.querySelector('.site').getAttribute('data-id'))).toBe(site.id);
    expect(errors).toEqual([]);
  });

  test('Delete forever and Empty Trash remove websites from the trash for good', async ({ page }) => {
    await makeSite(page, 'Purge one');
    await page.goto('/dashboard.html');
    await expect(page.locator('.site')).toHaveCount(1);
    await page.locator('.site .menu summary').first().click();
    await page.locator('.site [data-act="del"]').first().click();
    await page.click('#dlgOk');
    await expect(page.locator('.site')).toHaveCount(0);

    await page.locator('#trashToggle').click();
    await page.locator('#trashGrid [data-tact="purge"]').click();
    await expect(page.locator('#dlgOk')).toHaveClass(/danger/);
    await page.click('#dlgOk');
    await expect(page.locator('#trashCount')).toHaveText('0');
    await expect(page.locator('#trashGrid .trash-card')).toHaveCount(0);
    await expect(page.locator('#trashGrid')).toContainText('Trash is empty');

    // A second website for the Empty Trash path.
    const second = await makeSite(page, 'Purge all');
    await page.goto('/dashboard.html');
    await expect(page.locator('.site')).toHaveCount(1);
    await page.locator('.site .menu summary').first().click();
    await page.locator('.site [data-act="del"]').first().click();
    await page.click('#dlgOk');
    await expect(page.locator('.site')).toHaveCount(0);
    await page.locator('#trashToggle').click();
    await page.locator('#trashEmptyBtn').click();
    await expect(page.locator('#dlgTitle')).toContainText('Empty Trash');
    await page.click('#dlgOk');
    await expect(page.locator('#trashCount')).toHaveText('0');
    await expect(page.locator('#trashSection')).toBeHidden();
    const trash = await page.evaluate(() => new Promise((resolve) => {
      const req = indexedDB.open('webforge.studio', 3);
      req.onsuccess = () => {
        const d = req.result;
        const r = d.transaction('settings', 'readonly').objectStore('settings').get('trash');
        r.onsuccess = () => { d.close(); resolve(r.result && r.result.value); };
      };
    }));
    expect(trash).toEqual([]);
    expect(second.id).toBeTruthy();
  });

  test('Back up all websites downloads one ZIP with the library backup and each website', async ({ page }) => {
    await makeSite(page, 'Backup One');
    await makeSite(page, 'Backup Two');
    await page.goto('/dashboard.html');
    await expect(page.locator('.site')).toHaveCount(2);
    await expect(page.locator('#backupBar')).toHaveClass(/remind/);
    await expect(page.locator('#backupNote')).toContainText('have not backed up');

    const downloadPromise = page.waitForEvent('download');
    await page.locator('#backupAllBtn').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^webforge-backup-\d{4}-\d{2}-\d{2}\.zip$/);
    const file = await download.path();
    const buf = fs.readFileSync(file);
    const entries = readStoreOnlyZip(buf);
    const names = Object.keys(entries).sort();
    expect(names).toContain('webforge-backup.json');
    expect(names).toContain('README.txt');
    const siteFiles = names.filter((n) => /^websites\/\d{2}-.+\.forge\.json$/.test(n));
    expect(siteFiles.length).toBe(2);

    const backup = JSON.parse(entries['webforge-backup.json'].toString('utf8'));
    expect(backup.app).toBe('WebForge Studio');
    expect(backup.version).toBe('3.12.4');
    expect(Number.isNaN(Date.parse(backup.created))).toBe(false);
    expect(Array.isArray(backup.projects)).toBe(true);
    expect(backup.projects.length).toBe(2);
    expect(backup.projects.map((p) => p.name).sort()).toEqual(['Backup One', 'Backup Two']);
    expect(Array.isArray(backup.components)).toBe(true);
    expect(Array.isArray(backup.assets)).toBe(true);
    expect(Array.isArray(backup.myTemplates)).toBe(true);
    expect(entries['README.txt'].toString('utf8')).toContain('Restore file');

    const first = JSON.parse(entries[siteFiles.sort()[0]].toString('utf8'));
    expect(typeof first.name).toBe('string');
    expect(Array.isArray(first.pages)).toBe(true);
    expect(first.pages.length).toBe(1);
    expect(first.pages[0].els.length).toBe(1);
    expect(typeof first.pageId).toBe('string');
    expect(first.theme && typeof first.theme).toBe('object');
    expect(first.meta && typeof first.meta).toBe('object');

    await expect(page.locator('#backupBar')).not.toHaveClass(/remind/);
    await expect(page.locator('#backupNote')).toContainText('Last backup');
    await expect(page.locator('#message')).toContainText('Backup downloaded with 2 websites');
    const last = await page.evaluate(() => Number(localStorage.getItem('webforge.backup.last')));
    expect(last).toBeGreaterThan(0);
  });

  test('Continue where you left off opens the last website and page', async ({ page }) => {
    const site = await makeSite(page, 'Continue test site');
    await page.evaluate((s) => {
      localStorage.setItem('webforge.lastOpened', JSON.stringify({
        id: s.id, projectNum: s.num, pageId: s.pageId, pageNum: s.pageNum,
        name: s.name, pageName: 'Home', at: Date.now()
      }));
    }, site);
    await page.goto('/dashboard.html');
    await expect(page.locator('.site')).toHaveCount(1);
    const card = page.locator('#continueCard');
    await expect(card).toBeVisible();
    await expect(card).toContainText('Continue where you left off');
    await expect(card.locator('#continueName')).toHaveText('Continue test site');
    await expect(card).toContainText('Home');
    await expect(card).toContainText('Last opened');
    const href = await card.locator('#continueLink').getAttribute('href');
    expect(href).toBe('studio#/project/' + site.num + '/page/' + site.pageNum);

    await card.locator('#continueLink').click();
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
    const opened = await page.evaluate(() => ({ id: activeProjectId, page: state.pageId }));
    expect(opened).toEqual({ id: site.id, page: site.pageId });

    await page.evaluate(() => {
      localStorage.setItem('webforge.lastOpened', JSON.stringify({ id: 'gone', pageId: 'gone', at: Date.now() }));
    });
    await page.goto('/dashboard.html');
    await expect(page.locator('.site')).toHaveCount(1);
    await expect(page.locator('#continueCard')).toBeHidden();
  });
});
