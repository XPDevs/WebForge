const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const FIX = path.join(__dirname, 'fixtures');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;
const RED = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="60"><rect width="80" height="60" fill="#d33"/></svg>');

test.describe('Components and the shared library', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
  });

  async function saveComponent(page, name) {
    await page.locator('.ptab[data-pane="insert"]').click();
    await page.locator('#compCreate').click();
    await page.locator('#m-confirm.open #confirmInput').fill(name);
    await page.locator('#m-confirm.open #confirmYes').click();
  }

  test('a saved component has a preview card with rename, duplicate, insert and delete', async ({ page }) => {
    await page.evaluate(() => { addEl('h2', { text: 'Shared heading' }); select(state.els[0].id); });
    await saveComponent(page, 'Section title');

    await expect(page.locator('#compCount')).toHaveText('1');
    const card = page.locator('.comp-card');
    await expect(card).toHaveCount(1);
    await expect(card).toContainText('Section title');
    await expect.poll(() => page.evaluate(() => (document.querySelector('.comp-card .el-thumb-scale') || {}).innerHTML || '')).toContain('Shared heading');

    await card.hover();
    await card.locator('[data-compren]').click();
    await page.locator('#m-confirm.open #confirmInput').fill('Big title');
    await page.locator('#m-confirm.open #confirmYes').click();
    await expect(page.locator('.comp-card')).toContainText('Big title');

    await page.locator('.comp-card').first().hover();
    await page.locator('.comp-card [data-compdup]').first().click();
    await expect(page.locator('.comp-card')).toHaveCount(2);
    await expect(page.locator('#compCount')).toHaveText('2');

    await page.locator('.comp-card').first().click();
    const inserted = await page.evaluate(() => ({ count: state.els.length, comp: state.els[1].comp || '' }));
    expect(inserted.count).toBe(2);
    expect(inserted.comp).toBeTruthy();

    await page.locator('.ptab[data-pane="insert"]').click();
    await page.locator('.comp-card').first().hover();
    await page.locator('.comp-card [data-compdel]').first().click();
    await page.locator('#m-confirm.open #confirmYes').click();
    await expect(page.locator('.comp-card')).toHaveCount(1);
    const afterDel = await page.evaluate(() => ({
      comps: componentsCache.length,
      blocks: state.els.length,
      detached: state.els.every((e) => !e.comp || !!compById(e.comp)),
      text: state.els[1].text
    }));
    expect(afterDel.comps).toBe(1);
    expect(afterDel.blocks).toBe(2);
    expect(afterDel.detached).toBe(true);
    expect(afterDel.text).toBe('Shared heading');
  });

  test('component search, export and import work', async ({ page }) => {
    await page.evaluate(() => { addEl('h2', { text: 'Hero words' }); select(state.els[0].id); });
    await saveComponent(page, 'Hero banner');
    await page.evaluate(() => { addEl('p', { text: 'Note' }); select(state.els[1].id); });
    await saveComponent(page, 'Price note');

    await page.locator('#elSearch').fill('hero');
    await expect(page.locator('.comp-card')).toHaveCount(1);
    await expect(page.locator('.comp-card')).toContainText('Hero banner');
    await page.locator('#elSearch').fill('');

    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#compExport').click()]);
    const data = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
    expect(data.kind).toBe('components');
    expect(data.components.length).toBe(2);

    await page.evaluate(() => { componentsCache.length = 0; renderComponents(); });
    await expect(page.locator('.comp-card')).toHaveCount(0);
    const payload = { name: 'webforge-components.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) };
    await page.locator('#compImport').setInputFiles(payload);
    await expect(page.locator('.comp-card')).toHaveCount(2);
    expect(await page.evaluate(() => componentsCache.length)).toBe(2);

    await page.locator('#compImport').setInputFiles(payload);
    expect(await page.evaluate(() => componentsCache.length)).toBe(2);
    await expect(page.locator('#toast')).toHaveCount(0);
  });

  test('Save to Assets copies block pictures into the shared library', async ({ page }) => {
    await page.evaluate((RED) => { addEl('img', { src: RED }); select(state.els[0].id); }, RED);
    await page.locator('.ptab[data-pane="style"]').click();
    await page.locator('#saveSrcAsset').click();
    await expect.poll(() => page.evaluate(() => assetsCache.length)).toBe(1);

    const asset = await page.evaluate(() => ({
      name: assetsCache[0].name,
      type: assetsCache[0].type,
      data: assetsCache[0].data,
      hash: assetsCache[0].hash,
      note: document.getElementById('insMediaNote').textContent,
      toastEl: !!document.getElementById('toast')
    }));
    expect(asset.type).toBe('image/svg+xml');
    expect(asset.data).toBe(RED);
    expect(asset.name).toBe('Image.svg');
    expect(asset.hash).toBeTruthy();
    expect(asset.note).toBe('1 picture in Assets, newest first');
    expect(asset.toastEl).toBe(false);

    await page.locator('#saveSrcAsset').click();
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => assetsCache.length)).toBe(1);
    await expect(page.locator('#toast')).toHaveCount(0);
  });

  test('asset use counts cover every website and show on the dashboard', async ({ page }) => {
    await page.evaluate((RED) => { addEl('img', { src: RED }); select(state.els[0].id); }, RED);
    await page.locator('.ptab[data-pane="style"]').click();
    await page.locator('#saveSrcAsset').click();
    await expect.poll(() => page.evaluate(() => assetsCache.length)).toBe(1);

    await page.locator('.ptab[data-rpane="assets"]').click();
    await expect(page.locator('#libList .lib-item .lmeta')).toContainText('in use on 1 website');
    await expect(page.locator('#libSummary')).toContainText('every asset in use');

    await page.evaluate(() => { newBlankProject(); renderLibrary(); });
    const use = await page.evaluate((RED) => {
      const u = assetUsage()[RED];
      return u ? { count: u.count, sites: Object.keys(u.sites).length } : null;
    }, RED);
    expect(use).toEqual({ count: 1, sites: 1 });
    await expect(page.locator('#libList .lib-item .lmeta')).toContainText('in use on 1 website');

    await page.locator('#assetUnusedBtn').click();
    await expect(page.locator('#libList')).toContainText('Every asset is in use on a website.');
    await page.locator('#assetUnusedBtn').click();

    await page.evaluate((RED) => { addEl('img', { src: RED }); commit(); save(true); renderLibrary(); }, RED);
    await page.waitForTimeout(400);
    await expect(page.locator('#libList .lib-item .lmeta')).toContainText('in use on 2 websites');

    await page.goto('/dashboard.html');
    await page.waitForSelector('#libSection:not([hidden])');
    await expect(page.locator('#libGrid .lib-card')).toHaveCount(1);
    await expect(page.locator('#libGrid .lib-card')).toContainText('Used in 2 websites');
    await expect(page.locator('#libFoot')).toContainText('Every asset is used on a website');
  });

  test('the dashboard library renames and deletes saved media', async ({ page }) => {
    await page.evaluate(async () => {
      assetsCache.length = 0;
      persistAsset({ id: 'av1', name: 'clip.mp4', type: 'video/mp4', size: 4096, data: 'data:video/mp4;base64,AAAA', hash: 'hv1', created: Date.now() });
      persistAsset({ id: 'aa1', name: 'sound.mp3', type: 'audio/mpeg', size: 2048, data: 'data:audio/mpeg;base64,AAAA', hash: 'ha1', created: Date.now() });
      await new Promise((r) => setTimeout(r, 400));
    });
    await page.goto('/dashboard.html');
    await page.waitForSelector('#libSection:not([hidden])');
    await expect(page.locator('#libGrid .lib-card')).toHaveCount(2);
    await expect(page.locator('#libGrid')).toContainText('Video');
    await expect(page.locator('#libGrid')).toContainText('Audio');
    await expect(page.locator('#libGrid')).toContainText('clip.mp4');
    await expect(page.locator('#libGrid')).toContainText('sound.mp3');

    const videoCard = page.locator('#libGrid .lib-card', { hasText: 'clip.mp4' });
    await videoCard.locator('[data-libact="rename"]').click();
    await expect(page.locator('#dlg')).toBeVisible();
    await expect(page.locator('#dlgTitle')).toHaveText('Rename media');
    await page.fill('#dlgInput', 'holiday-clip.mp4');
    await page.click('#dlgOk');
    await expect.poll(async () => (await page.locator('#libGrid .lib-meta b').allTextContents()).sort()).toEqual(['holiday-clip.mp4', 'sound.mp3']);

    await page.reload();
    await page.waitForSelector('#libSection:not([hidden])');
    expect((await page.locator('#libGrid .lib-meta b').allTextContents()).sort()).toEqual(['holiday-clip.mp4', 'sound.mp3']);

    const renamed = page.locator('#libGrid .lib-card', { hasText: 'holiday-clip.mp4' });
    await renamed.locator('[data-libact="del"]').click();
    await expect(page.locator('#dlgTitle')).toContainText('holiday-clip.mp4');
    await expect(page.locator('#dlgOk')).toHaveText('Delete media');
    await page.click('#dlgOk');
    await expect(page.locator('#libGrid .lib-card')).toHaveCount(1);
    await expect(page.locator('#libGrid .lib-card')).toContainText('sound.mp3');

    await page.reload();
    await page.waitForSelector('#libSection:not([hidden])');
    await expect(page.locator('#libGrid .lib-card')).toHaveCount(1);
    await expect(page.locator('#libGrid .lib-card')).toContainText('sound.mp3');
    const stored = await page.evaluate(() => new Promise((resolve) => {
      const req = indexedDB.open('webforge.studio');
      req.onsuccess = () => {
        const d = req.result;
        const r = d.transaction('assets', 'readonly').objectStore('assets').getAll();
        r.onsuccess = () => { d.close(); resolve(r.result.map((a) => a.name)); };
      };
    }));
    expect(stored).toEqual(['sound.mp3']);
  });

  test('the asset library stores video and audio files and places them on matching blocks', async ({ page }) => {
    await expect(page.locator('#assetInput')).toHaveAttribute('accept', /video\/\*/);
    await expect(page.locator('#assetInput')).toHaveAttribute('accept', /audio\/\*/);
    await page.locator('.ptab[data-rpane="assets"]').click();
    await page.locator('#assetInput').setInputFiles([
      { name: 'clip.mp4', mimeType: 'video/mp4', buffer: fs.readFileSync(path.join(FIX, 'clip.mp4')) },
      { name: 'sound.mp3', mimeType: 'audio/mpeg', buffer: fs.readFileSync(path.join(FIX, 'sound.mp3')) },
      { name: 'voice.ogg', mimeType: 'application/octet-stream', buffer: fs.readFileSync(path.join(FIX, 'voice.ogg')) }
    ]);
    await expect.poll(() => page.evaluate(() => assetsCache.map((a) => a.name).sort())).toEqual(['clip.mp4', 'sound.mp3', 'voice.ogg']);
    await expect(page.locator('#libList')).toContainText('Video');
    await expect(page.locator('#libList')).toContainText('Audio');
    const ids = await page.evaluate(() => assetsCache.map((a) => ({ id: a.id, name: a.name, type: a.type, data: a.data.slice(0, 40) })));
    const video = ids.find((a) => a.name === 'clip.mp4');
    const audio = ids.find((a) => a.name === 'sound.mp3');
    const voice = ids.find((a) => a.name === 'voice.ogg');
    expect(video.type).toBe('video/mp4');
    expect(audio.type).toBe('audio/mpeg');
    expect(voice.type).toBe('audio/ogg');
    expect(voice.data.startsWith('data:audio/ogg;base64,')).toBe(true);

    await page.locator(`#libList [data-ains="${video.id}"]`).click();
    const afterVideo = await page.evaluate(() => {
      const el = state.els[state.els.length - 1];
      return { id: el.id, type: el.type, src: el.src, videoType: el.videoType, html: SD.elMarkup(el) };
    });
    expect(afterVideo.type).toBe('video');
    expect(afterVideo.src.startsWith('data:video/mp4')).toBe(true);
    expect(afterVideo.videoType).toBe('video/mp4');
    expect(afterVideo.html).toContain('src="data:video/mp4;base64,');
    expect(afterVideo.html).not.toContain('type="video/mp4"');
    expect(afterVideo.html).not.toContain('w3schools');

    await page.locator('.ptab[data-rpane="assets"]').click();
    await page.locator(`#libList [data-ains="${audio.id}"]`).click();
    const afterAudio = await page.evaluate(() => {
      const el = state.els[state.els.length - 1];
      return { type: el.type, src: el.src, audioType: el.audioType, html: SD.elMarkup(el) };
    });
    expect(afterAudio.type).toBe('audio');
    expect(afterAudio.src.startsWith('data:audio/mpeg')).toBe(true);
    expect(afterAudio.audioType).toBe('audio/mpeg');
    expect(afterAudio.html).toContain('src="data:audio/mpeg;base64,');
    expect(afterAudio.html).not.toContain('type="audio/mpeg"');

    await page.evaluate((id) => { select(id); }, afterVideo.id);
    await page.locator('.ptab[data-rpane="assets"]').click();
    await page.locator(`#libList [data-arep="${video.id}"]`).click();
    const replaced = await page.evaluate((id) => {
      const el = state.els.find((e) => e.id === id);
      return { type: el.type, src: el.src, videoType: el.videoType };
    }, afterVideo.id);
    expect(replaced.type).toBe('video');
    expect(replaced.src.startsWith('data:video/mp4')).toBe(true);
    expect(replaced.videoType).toBe('video/mp4');

    await page.evaluate(() => save(true));
    const built = await page.evaluate(() => buildHtml());
    expect(built).toContain('src="data:video/mp4;base64,');
    expect(built).toContain('src="data:audio/mpeg;base64,');
    expect(built).not.toContain('mov_bbb.mp4');

    await page.goto('/studio.html');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
    const savedAgain = await page.evaluate(() => buildHtml());
    expect(savedAgain).toContain('src="data:video/mp4;base64,');
    expect(savedAgain).toContain('src="data:audio/mpeg;base64,');
    expect(savedAgain).not.toContain('mov_bbb.mp4');
  });
});
