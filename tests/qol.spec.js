const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;

async function openStudio(page, url = '/studio.html?new') {
  await page.goto(url);
  await page.waitForFunction(READY, null, { timeout: 30000 });
  await page.waitForFunction(STUDIO, null, { timeout: 30000 });
}

test.describe('Studio quality-of-life features', () => {
  test('a deleted page goes to Trash and comes back after a reload', async ({ page }) => {
    await openStudio(page);
    await page.evaluate(() => document.getElementById('addPage').click());
    await page.waitForSelector('#m-confirm.open');
    await page.fill('#confirmInput', 'About');
    await page.click('#confirmYes');
    await expect.poll(() => page.evaluate(() => state.pages.length)).toBe(2);
    await page.evaluate(() => addEl('h2', { text: 'About block' }));
    const aboutId = await page.evaluate(() => curPage().id);
    await page.evaluate((id) => document.querySelector('[data-del-page="' + id + '"]').click(), aboutId);
    await page.waitForSelector('#m-confirm.open');
    await expect(page.locator('#confirmMsg')).toContainText('Trash');
    await page.click('#confirmYes');
    await expect.poll(() => page.evaluate(() => state.pages.length)).toBe(1);

    await page.click('.ptab[data-rpane="pages"]');
    await expect(page.locator('#pagesTrashWrap')).toBeVisible();
    await expect(page.locator('#pagesTrashWrap')).toContainText('Deleted pages');
    await expect(page.locator('#pagesTrashList')).toContainText('About');
    await expect.poll(async () => page.evaluate(async () => {
      const rows = await dbAll('settings');
      const row = rows.find((r) => r.key === 'pagesTrash.' + activeProjectId);
      return !!(row && Array.isArray(row.value) && row.value.length);
    }), { timeout: 5000 }).toBe(true);

    await page.reload();
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
    await page.click('.ptab[data-rpane="pages"]');
    await expect(page.locator('#pagesTrashList')).toContainText('About');
    await page.locator('#pagesTrashList [data-restore-page]').first().click();
    await expect.poll(() => page.evaluate(() => state.pages.map((p) => p.name))).toContain('About');
    expect(await page.evaluate(() => curPage().name)).toBe('About');
    expect(await page.evaluate(() => state.els.map((e) => e.text))).toContain('About block');
    await expect(page.locator('#pagesTrashWrap')).toBeHidden();
    expect(await page.evaluate(() => state.pages.every((p, i, a) => a.findIndex((x) => x.slug === p.slug) === i))).toBe(true);

    await page.evaluate((id) => document.querySelector('[data-del-page="' + id + '"]').click(), aboutId);
    await page.waitForSelector('#m-confirm.open');
    await page.click('#confirmYes');
    await expect(page.locator('#pagesTrashList')).toContainText('About');
    await page.locator('#pagesTrashList [data-forget-page]').first().click();
    await expect(page.locator('#pagesTrashWrap')).toBeHidden();
    expect(await page.evaluate(() => state.pages.length)).toBe(1);
  });

  test('the studio records the last open website and page for the dashboard', async ({ page }) => {
    await openStudio(page);
    await page.evaluate(() => {
      state.name = 'Resume site';
      document.getElementById('addPage').click();
    });
    await page.waitForSelector('#m-confirm.open');
    await page.fill('#confirmInput', 'Work');
    await page.click('#confirmYes');
    await expect.poll(() => page.evaluate(() => curPage().name)).toBe('Work');
    const expected = await page.evaluate(() => ({
      id: activeProjectId, pageId: curPage().id, name: 'Resume site', pageName: 'Work'
    }));
    await expect.poll(async () => page.evaluate(() => {
      const r = JSON.parse(localStorage.getItem('webforge.lastOpened') || 'null');
      return r ? { id: r.id, pageId: r.pageId, name: r.name, pageName: r.pageName } : null;
    })).toEqual(expected);

    await page.evaluate(() => save(true));
    await page.goto('/dashboard.html');
    await expect(page.locator('#continueCard')).toBeVisible();
    await expect(page.locator('#continueCard')).toContainText('Resume site');
    await expect(page.locator('#continueCard')).toContainText('Work');
    const href = await page.locator('#continueLink').getAttribute('href');
    expect(href).toMatch(/^studio#\/project\/\d+\/page\/\d+$/);
  });

  test('templates load only when needed and a template link still opens', async ({ page }) => {
    const requests = [];
    page.on('request', (r) => { if (/studio-templates\.js/.test(r.url())) requests.push(r.url()); });
    await openStudio(page);
    const before = await page.evaluate(() => ({
      loaded: !!window.__wfTplLoaded, count: StudioData.TPL.length, ensure: typeof window.ensureTemplates
    }));
    expect(before.ensure).toBe('function');
    expect(before.loaded).toBe(false);
    expect(before.count).toBeLessThan(120);
    expect(requests.length).toBe(0);
    const after = await page.evaluate(async () => {
      await ensureTemplates();
      return {
        loaded: !!window.__wfTplLoaded,
        count: StudioData.TPL.length,
        label: document.getElementById('tplCount').textContent
      };
    });
    expect(after.loaded).toBe(true);
    expect(after.count).toBeGreaterThan(250);
    expect(after.label).toBe(String(after.count));
    await expect.poll(() => page.locator('.el-card[data-type]').count(), { timeout: 5000 })
      .toBeGreaterThanOrEqual(await page.evaluate(() => Object.keys(REG).length));

    await page.goto('/studio.html?tpl=' + encodeURIComponent('College project'));
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
    await expect.poll(() => page.evaluate(() => state.name)).toBe('College project');
    expect(await page.evaluate(() => state.pages.length)).toBeGreaterThan(1);
  });

  test('large ZIP exports show progress, finish and can be cancelled', async ({ page }) => {
    await openStudio(page);
    const download = page.waitForEvent('download');
    const ok = await page.evaluate(() => window.wfDownloadZip(
      [{ name: 'big.txt', text: 'x'.repeat(6 * 1024 * 1024) }], 'big.zip'));
    expect(ok).toBe(true);
    expect((await download).suggestedFilename()).toBe('big.zip');
    await expect(page.locator('#wfProgress')).toHaveCount(0);

    await page.evaluate(() => {
      const files = [];
      for (let i = 0; i < 24; i++) files.push({ name: 'part' + i + '.txt', text: 'y'.repeat(1024 * 1024) });
      window.__wfDl = window.wfDownloadZip(files, 'cancel.zip');
    });
    await expect(page.locator('#wfProgress')).toBeVisible();
    await expect(page.locator('#wfProgressTitle')).toHaveText('Building ZIP');
    await expect(page.locator('#wfProgressCancel')).toBeVisible();
    await page.locator('#wfProgressCancel').click();
    await expect(page.locator('#wfProgress')).toHaveCount(0, { timeout: 5000 });
    expect(await page.evaluate(() => window.__wfDl)).toBe(false);
  });

  test('a large upload checks free space and a pending upload can be cancelled', async ({ page }) => {
    await openStudio(page);
    await page.evaluate(() => {
      document.querySelector('.ptab[data-rpane="assets"]').click();
      openPanel('right');
    });
    await expect(page.locator('#pane-assets')).toBeVisible();
    const before = await page.evaluate(() => {
      window.__wfCheck = window.WFStorageGuard.checkWrite;
      window.WFStorageGuard.checkWrite = async () => ({ ok: false, remaining: 0, usage: 1, quota: 1 });
      return assetsCache.length;
    });
    await page.setInputFiles('#assetInput', {
      name: 'big-photo.png', mimeType: 'image/png', buffer: Buffer.alloc(600 * 1024, 7)
    });
    await expect(page.locator('#assetProgress')).toContainText('Not enough browser storage for big-photo.png');
    expect(await page.evaluate(() => assetsCache.length)).toBe(before);

    await page.evaluate(() => {
      window.WFStorageGuard.checkWrite = window.__wfCheck;
      window.WFMedia = Object.assign({}, window.WFMedia, {
        check: () => new Promise((resolve) => setTimeout(() => resolve(null), 1500))
      });
    });
    const assetsNow = await page.evaluate(() => assetsCache.length);
    await page.setInputFiles('#assetInput', {
      name: 'clip.mp4', mimeType: 'video/mp4', buffer: Buffer.from([0, 0, 0, 24, 102, 116, 121, 112])
    });
    await expect(page.locator('#assetProgress')).toContainText('Checking clip.mp4');
    await expect(page.locator('#assetCancel')).toBeVisible();
    await page.locator('#assetCancel').click();
    await expect(page.locator('#assetProgressText')).toHaveText('Import cancelled', { timeout: 5000 });
    await expect(page.locator('#assetCancel')).toBeHidden();
    expect(await page.evaluate(() => assetsCache.length)).toBe(assetsNow);
  });

  test('the new and remaining studio strings are translated in every language', async ({ page }) => {
    await openStudio(page);
    const problems = await page.evaluate(() => {
      const keys = [
        'Storage is almost full. Export a backup now to keep your work safe.',
        'This website is open in another tab. Changes in the older tab can overwrite newer work. Close one tab.',
        'Deleted pages', 'Deleted pages stay here until you restore them.', 'Page moved to Trash', 'Page restored',
        'Restore', 'Delete forever', 'Building ZIP', 'ZIP export cancelled', 'Import cancelled',
        'Reading backup ZIP', 'That ZIP does not hold a WebForge backup', 'Back up all websites',
        'The last save did not finish. Your work is still open in this tab. Export a project file now.',
        'Assets are read in this browser and kept in its database. Upload images, video, audio and fonts. Insert or replace pictures, video and audio on matching blocks, check size and usage, and remove what you do not need. The export carries the file data itself. Images, SVG and fonts can be up to 25 MB each. Video and audio files can be up to 1 GB each. Files above 2 MB are saved in 8 MB chunks, so large media does not slow the studio or the browser. Video plays in MP4, WebM and M4V. Audio plays in MP3, WAV, OGG, M4A, FLAC and WebM. Other formats are checked on import: files that do not play are not added, and playable files outside the list offer a conversion when the browser can do it.'
      ];
      const out = [];
      for (const l of WFi18n.langs) {
        if (l.code === 'en-GB') continue;
        WFi18n.setLang(l.code);
        for (const k of keys) {
          const v = WFi18n.t(k);
          if (!v || !v.trim()) out.push(l.code + ':blank:' + k.slice(0, 24));
          else if (l.code !== 'en-US' && v === k) out.push(l.code + ':same:' + k.slice(0, 24));
        }
      }
      WFi18n.setLang('en-GB');
      return out;
    });
    expect(problems).toEqual([]);
  });

  test('the French dashboard translates the new trash and backup controls', async ({ page }) => {
    await openStudio(page);
    await page.evaluate(() => {
      localStorage.setItem('webforge.studio.settings.v1', JSON.stringify({ uiLang: 'fr' }));
    });
    await page.goto('/dashboard.html');
    await page.waitForFunction(() => window.WFRoutes !== undefined, null, { timeout: 30000 });
    await expect.poll(async () => page.evaluate(() => document.getElementById('backupAllBtn') && document.getElementById('backupAllBtn').textContent.trim()), { timeout: 5000 }).not.toBe('Back up all websites');
    const out = await page.evaluate(() => ({
      lang: document.documentElement.lang,
      trash: document.getElementById('trashToggle').textContent.trim(),
      backup: document.getElementById('backupAllBtn').textContent.trim()
    }));
    expect(out.lang).toBe('fr');
    expect(out.trash).not.toContain('Trash');
    expect(out.backup).not.toBe('Back up all websites');
  });
});
