const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;

async function bootPhone(page, width = 390, height = 844) {
  await page.setViewportSize({ width, height });
  await page.goto('/studio.html?new');
  await page.waitForFunction(READY, null, { timeout: 30000 });
  await page.waitForFunction(STUDIO, null, { timeout: 30000 });
}

test.describe('Phone editing view', () => {
  test('small screens show text editing instead of the canvas', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await bootPhone(page);

    await expect(page.locator('#phoneView')).toBeVisible();
    await expect(page.locator('#workspace')).toBeHidden();
    await expect(page.locator('#topbar')).toBeHidden();
    await expect(page.locator('#saveBtn')).toBeVisible();
    const box = await page.locator('#saveBtn').boundingBox();
    expect(box.width).toBeGreaterThan(20);
    expect(box.x + box.width).toBeLessThanOrEqual(390);

    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over).toBeLessThanOrEqual(1);
    await expect(page.locator('#phoneList')).toContainText('no text blocks');

    await page.evaluate(() => {
      addEl('h2', { text: 'Hello phone' });
      addEl('p', { text: 'A short line on the phone.' });
    });
    await expect(page.locator('#phoneList textarea')).toHaveCount(2);
    const first = page.locator('#phoneList textarea').first();
    await expect(first).toHaveValue('Hello phone');

    await first.fill('Changed on the phone');
    await first.blur();

    const saved = await page.evaluate(() => ({
      text: state.els[0].text,
      html: buildHtml()
    }));
    expect(saved.text).toBe('Changed on the phone');
    expect(saved.html).toContain('Changed on the phone');
    await expect(page.locator('#phoneList textarea').first()).toHaveValue('Changed on the phone');
    expect(errors).toEqual([]);
  });

  test('the phone view fits narrow and wide phone screens', async ({ page }) => {
    for (const width of [320, 390, 560, 700]) {
      await page.setViewportSize({ width, height: 760 });
      await page.goto('/studio.html?new');
      await page.waitForFunction(READY, null, { timeout: 30000 });
      await page.waitForFunction(STUDIO, null, { timeout: 30000 });
      await expect(page.locator('#phoneView')).toBeVisible();
      const size = await page.evaluate(() => {
        const btn = document.getElementById('saveBtn').getBoundingClientRect();
        const doc = document.documentElement;
        return { width: btn.width, right: btn.right, over: doc.scrollWidth - doc.clientWidth };
      });
      expect(size.width, `save button at ${width}px`).toBeGreaterThan(20);
      expect(size.right, `save button right edge at ${width}px`).toBeLessThanOrEqual(width);
      expect(size.over, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(1);
    }
  });

  test('page switching updates the text list', async ({ page }) => {
    await bootPhone(page);
    await page.evaluate(() => { addEl('h2', { text: 'Home headline' }); });
    await expect(page.locator('#phoneList textarea').first()).toHaveValue('Home headline');

    await page.evaluate(() => addPage());
    await expect(page.locator('#m-confirm.open')).toBeVisible();
    await page.locator('#confirmInput').fill('About');
    await page.locator('#confirmYes').click();

    await expect(page.locator('#phonePage option')).toHaveCount(2);
    await expect(page.locator('#phonePage')).toHaveValue(await page.evaluate(() => state.pageId));
    await expect(page.locator('#phoneList')).toContainText('no text blocks');

    await page.evaluate(() => { addEl('h2', { text: 'About headline' }); });
    await expect(page.locator('#phoneList textarea').first()).toHaveValue('About headline');

    const homeId = await page.evaluate(() => state.pages[0].id);
    await page.locator('#phonePage').selectOption(homeId);
    await expect(page.locator('#phoneList textarea').first()).toHaveValue('Home headline');
    expect(await page.evaluate(() => state.pages.find((p) => p.id === state.pageId).name)).toBe('Home');
  });

  test('preview and export open above the phone view', async ({ page }) => {
    await bootPhone(page);
    await page.evaluate(() => { addEl('h2', { text: 'Ready to review' }); });
    await page.locator('#phonePreview').click();
    await expect(page.locator('#review')).toHaveClass(/open/);
    await expect(page.locator('#review')).toBeVisible();
    await page.locator('#rvClose').click();
    await expect(page.locator('#review')).not.toHaveClass(/open/);

    await page.locator('#phoneExport').click();
    await expect(page.locator('#m-export')).toHaveClass(/open/);
    await expect(page.locator('#m-export')).toBeVisible();
    await expect(page.locator('#phoneView')).toBeVisible();
    await page.locator('#m-export .modal-h [data-close="m-export"]').click();
    await expect(page.locator('#m-export')).not.toHaveClass(/open/);
  });

  test('a wide screen restores the normal editor and the save button', async ({ page }) => {
    await bootPhone(page);
    await page.evaluate(() => { addEl('h2', { text: 'Wide again' }); });
    await expect(page.locator('#phoneView')).toBeVisible();

    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(page.locator('#phoneView')).toBeHidden();
    await expect(page.locator('#workspace')).toBeVisible();
    await expect(page.locator('#topbar')).toBeVisible();
    await expect(page.locator('#topbar #saveBtn')).toBeVisible();
    const parent = await page.evaluate(() => ({
      cls: document.getElementById('saveBtn').parentNode.className,
      inTopbar: !!document.getElementById('saveBtn').closest('#topbar'),
      text: state.els[0].text
    }));
    expect(parent.cls).toContain('save-wrap');
    expect(parent.inTopbar).toBe(true);
    expect(parent.text).toBe('Wide again');
  });

  test('the code builder keeps its own small screen layout', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/studio.html?new&mode=code');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await expect(page.locator('#codeView')).toBeVisible();
    await expect(page.locator('#phoneView')).toBeHidden();
    await expect(page.locator('#workspace')).toBeHidden();
  });
});
