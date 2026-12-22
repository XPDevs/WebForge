const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;

test.describe('Recovery, review and images', () => {
  test('review mode opens the built site and closes with Escape', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });

    await page.evaluate(() => { addEl('h2', { text: 'Review block' }); });
    await page.evaluate(() => openReview());

    await expect(page.locator('#review')).toHaveClass(/open/);
    await expect(page.locator('#rvPage option')).toHaveCount(1);
    await expect(page.locator('#rvFrame').contentFrame().locator('body')).toContainText('Review block');

    await page.keyboard.press('Escape');
    await expect(page.locator('#review')).not.toHaveClass(/open/);
    expect(errors).toEqual([]);
  });

  test('undo history survives a reload', async ({ page }) => {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });

    await page.evaluate(() => { addEl('h2', { text: 'Persist me' }); });
    await expect.poll(() => page.evaluate(() => state.els.length)).toBe(1);
    await page.waitForTimeout(1600);

    const before = await page.evaluate(() => ({ id: activeProjectId, hist: hist.length }));
    expect(before.hist).toBeGreaterThan(1);

    await page.reload();
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
    await page.waitForTimeout(900);

    const after = await page.evaluate(() => ({
      id: activeProjectId,
      hist: typeof hist !== 'undefined' ? hist.length : 0,
      blocks: state.els.length
    }));

    expect(after.id).toBe(before.id);
    expect(after.blocks).toBe(1);
    expect(after.hist).toBeGreaterThan(1);
  });

  test('large photos are resized and exported with lazy images', async ({ page }) => {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });

    const result = await page.evaluate(async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 2400;
      canvas.height = 1200;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#2f5bea';
      ctx.fillRect(0, 0, 2400, 1200);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      const file = new File([blob], 'large.png', { type: 'image/png' });
      const opt = await optimiseImage(file);
      addEl('img', { src: opt.data, alt: 'Large photo' });
      const width = await new Promise((resolve) => {
        const image = new Image();
        image.onload = () => resolve(image.width);
        image.src = opt.data;
      });
      return { type: opt.type, width, lazy: buildHtml().includes('loading="lazy"') };
    });

    expect(result.type).toBe('image/webp');
    expect(result.width).toBeLessThanOrEqual(1600);
    expect(result.lazy).toBe(true);
  });

  test('paste from the clipboard adds an image block', async ({ page }) => {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });

    const result = await page.evaluate(async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 400;
      canvas.height = 300;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#0b7a4b';
      ctx.fillRect(0, 0, 400, 300);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      const data = new DataTransfer();
      data.items.add(new File([blob], 'paste.png', { type: 'image/png' }));
      /* Firefox ignores clipboardData in the ClipboardEvent constructor. */
      const event = new Event('paste', { bubbles: true, cancelable: true });
      Object.defineProperty(event, 'clipboardData', { value: data });
      document.body.dispatchEvent(event);
      await new Promise((resolve) => setTimeout(resolve, 900));
      return { assets: assetsCache.length, blocks: state.els.length, types: state.els.map((e) => e.type) };
    });

    expect(result.assets).toBeGreaterThanOrEqual(1);
    expect(result.blocks).toBe(1);
    expect(result.types[0]).toBe('img');
  });

  test('several selected blocks copy to another page with their layout and style', async ({ page }) => {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });

    const result = await page.evaluate(() => {
      addEl('h2', { text: 'First block', x: 10, y: 10 });
      addEl('p', { text: 'Second block', x: 10, y: 90 });
      const ids = state.els.map((e) => e.id);
      select(ids[0]);
      select(ids[1], true);
      const selected = selIds().length;
      copySel();
      const second = newPage('Second page', 'second');
      state.pages.push(second);
      switchPage(second.id);
      const pageName = curPage().name;
      const before = state.els.length;
      pasteSel();
      const after = state.els.length;
      const types = state.els.map((e) => e.type);
      const xs = state.els.map((e) => e.x);
      const pasted = selIds().length;
      applyProp('fs', '22px');
      const sizes = state.els.map((e) => e.fs);
      return { selected, pageName, before, after, types, xs, pasted, sizes };
    });

    expect(result.selected).toBe(2);
    expect(result.pageName).toBe('Second page');
    expect(result.before).toBe(0);
    expect(result.after).toBe(2);
    expect(result.types).toEqual(['h2', 'p']);
    expect(result.xs).toEqual([34, 34]);
    expect(result.pasted).toBe(2);
    expect(result.sizes).toEqual([22, 22]);
  });

  test('the block toolbar and the layer name act on the whole selection', async ({ page }) => {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });

    await page.evaluate(() => {
      addEl('h2', { text: 'One', x: 40, y: 40 });
      addEl('p', { text: 'Two', x: 40, y: 140 });
      const ids = state.els.map((e) => e.id);
      select(ids[0]);
      select(ids[1], true);
    });

    await expect(page.locator('#styleBody .sel-head h3')).toHaveText('2 blocks selected');
    await page.locator('.cel.multi.primary .el-tools button[title="Duplicate"]').dispatchEvent('click');
    await expect.poll(() => page.evaluate(() => state.els.length)).toBe(4);
    await expect.poll(() => page.evaluate(() => selIds().length)).toBe(2);

    await page.locator('#styleBody .sec-h', { hasText: 'Layer' }).click();
    await page.locator('#styleBody [data-k="name"]').fill('Group block');
    await expect.poll(() => page.evaluate(() => selectedEls().map((e) => e.name))).toEqual(['Group block', 'Group block']);

    await page.locator('.cel.multi.primary .el-tools button[title="Delete"]').dispatchEvent('click');
    await expect.poll(() => page.evaluate(() => state.els.length)).toBe(2);
  });

  test('exported pages carry the local fonts', async ({ page }) => {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });

    const html = await page.evaluate(() => {
      addEl('p', { text: 'Local fonts stay in the export.' });
      return buildHtml();
    });
    expect(html).not.toContain('fonts.googleapis.com');
    expect(html).not.toContain('fonts.gstatic.com');
    expect(html).toContain('@font-face');
    expect(html).toContain('data:font/woff2;base64,');
    expect(html).toContain("font-family:'Inter'");
  });

  test('the site loads no Google font request', async ({ page }) => {
    const fonts = [];
    page.on('request', (request) => {
      if (/fonts\.(googleapis|gstatic)\.com/.test(request.url())) fonts.push(request.url());
    });
    await page.goto('/studio.html');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForTimeout(700);
    expect(fonts).toEqual([]);
  });

  test('backup and storage controls are in the data settings', async ({ page }) => {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });

    await expect(page.locator('#setBackupDir')).toHaveCount(1);
    await expect(page.locator('#setBackupNow')).toHaveCount(1);
    await expect(page.locator('#setRestoreBackup')).toHaveCount(1);
    await expect(page.locator('#setPersistBtn')).toHaveCount(1);
    await expect(page.locator('#backupFileInput')).toHaveCount(1);
  });
});
