const { test, expect } = require('@playwright/test');
const fs = require('fs');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages && state.pages.length >= 1;

async function boot(page, path = '/studio.html') {
  await page.goto(path);
  await page.waitForFunction(READY, null, { timeout: 30000 });
  await page.waitForFunction(STUDIO, null, { timeout: 30000 });
}

async function openCode(page, path = '/studio.html') {
  await boot(page, path);
  if (!(await page.locator('#codeView').isVisible())) {
    await page.locator('#modeSwitch [data-workmode="code"]').click();
  }
  await expect(page.locator('#codeView')).toBeVisible();
}

async function openFile(page, name) {
  await page.locator(`#cbFileList [data-cb-open="${name}"]`).click();
  await expect(page.locator('#cbFileName')).toHaveText(name);
}

async function confirmInput(page, value) {
  await expect(page.locator('#m-confirm.open')).toBeVisible();
  await page.locator('#confirmInput').fill(value);
  await page.locator('#confirmYes').click();
}

test.describe('Code builder', () => {
  test('switches between visual and code, and opens directly with ?mode=code', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await boot(page);
    await expect(page.locator('#modeSwitch [data-workmode="visual"]')).toHaveClass(/on/);
    await page.locator('#modeSwitch [data-workmode="code"]').click();

    await expect(page.locator('#codeView')).toBeVisible();
    await expect(page.locator('#workspace')).toBeHidden();
    await expect(page.locator('.cb-file-open')).toHaveCount(3);
    await expect(page.locator('#cbFileList')).toContainText('index.html');
    await expect(page.locator('#cbFileList')).toContainText('styles.css');
    await expect(page.locator('#cbFileList')).toContainText('script.js');
    await expect(page.locator('#cbFileName')).toHaveText('index.html');
    await expect(page.locator('#cbInput')).toHaveValue(/<!DOCTYPE html>/);
    await expect(page.locator('#cbGutter')).toContainText('10');
    expect(await page.locator('#cbHighlight .cb-k').count()).toBeGreaterThan(0);

    const frame = page.frameLocator('#cbFrame');
    await expect(frame.locator('h1')).toHaveText('Build a page one line at a time.');

    await page.locator('#modeSwitch [data-workmode="visual"]').click();
    await expect(page.locator('#codeView')).toBeHidden();
    await expect(page.locator('#workspace')).toBeVisible();

    await page.goto('/studio.html?mode=code');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await expect(page.locator('#codeView')).toBeVisible();
    await expect(page.locator('#modeSwitch [data-workmode="code"]')).toHaveClass(/on/);
    await expect(page.locator('#cbFrame')).toHaveAttribute('src', /^data:text\/html/);
    await expect(page.frameLocator('#cbFrame').locator('h1')).toHaveText('Build a page one line at a time.');
    expect(errors).toEqual([]);
  });

  test('editing HTML, CSS and JS updates the live preview', async ({ page }) => {
    await openCode(page, '/studio.html?new&mode=code');

    await openFile(page, 'styles.css');
    await expect(page.locator('#cbType')).toHaveText('CSS');
    await page.locator('#cbInput').fill('body { background: rgb(1, 2, 3); }');
    await page.locator('#cbReload').click();
    const frame = page.frameLocator('#cbFrame');
    await expect.poll(async () => frame.locator('body').evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(1, 2, 3)');

    await openFile(page, 'script.js');
    await expect(page.locator('#cbType')).toHaveText('JS');
    await page.locator('#cbInput').fill("document.getElementById('out').textContent = 'Script ran from the virtual file';");
    await page.locator('#cbReload').click();
    await expect(frame.locator('#out')).toHaveText('Script ran from the virtual file');

    await openFile(page, 'index.html');
    await page.locator('#cbInput').fill('<!DOCTYPE html><html><head><link rel="stylesheet" href="styles.css"></head><body><h1 id="t">Edited page</h1><script src="script.js"><\/script></body></html>');
    await page.locator('#cbReload').click();
    await expect(frame.locator('#t')).toHaveText('Edited page');
    const bg = await frame.locator('body').evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(bg).toBe('rgb(1, 2, 3)');
  });

  test('adds, renames and navigates between virtual files', async ({ page }) => {
    await openCode(page, '/studio.html?new&mode=code');

    await page.locator('#cbAddFile').click();
    await confirmInput(page, 'about.html');
    await expect(page.locator('#cbFileList')).toContainText('about.html');
    await expect(page.locator('#cbFileName')).toHaveText('about.html');
    await expect(page.locator('#cbPage')).toHaveValue('about.html');
    await expect(page.frameLocator('#cbFrame').locator('h1')).toHaveText('about');

    await openFile(page, 'index.html');
    await page.locator('#cbInput').fill('<!DOCTYPE html><html><head><link rel="stylesheet" href="styles.css"></head><body><h1>Home page</h1><a href="about.html">Go to about</a></body></html>');
    await page.locator('#cbReload').click();
    const frame = page.frameLocator('#cbFrame');
    /* WebKit on Linux can report a zero height box for inline links. Trigger
       the click on the element so the navigation handler is tested everywhere. */
    await frame.locator('a').evaluate((el) => el.click());
    await expect(page.locator('#cbPage')).toHaveValue('about.html');
    await expect(frame.locator('h1')).toHaveText('about');

    await page.locator('#cbFileList [data-cb-rename="about.html"]').click();
    await confirmInput(page, 'pages/about.html');
    await expect(page.locator('#cbFileList')).toContainText('pages/about.html');
    await expect(page.locator('#cbFileList [data-cb-open="about.html"]')).toHaveCount(0);
    await openFile(page, 'pages/about.html');
    await expect(page.locator('#cbFileName')).toHaveText('pages/about.html');

    await openFile(page, 'styles.css');
    await page.locator('#cbInput').fill('body { color: rgb(9, 8, 7); }');
    await page.locator('#cbReload').click();
    await openFile(page, 'index.html');
    await page.locator('#cbReload').click();
    await expect.poll(async () => page.frameLocator('#cbFrame').locator('body').evaluate((el) => getComputedStyle(el).color)).toBe('rgb(9, 8, 7)');
  });

  test('switches layouts, device widths and full screen', async ({ page }) => {
    await openCode(page, '/studio.html?new&mode=code');

    await page.locator('#cbLayouts [data-cbl="code"]').click();
    await expect(page.locator('body')).toHaveClass(/cb-layout-code/);
    await expect(page.locator('.cb-preview')).toBeHidden();
    await expect(page.locator('#cbInput')).toBeVisible();

    await page.locator('#cbLayouts [data-cbl="preview"]').click();
    await expect(page.locator('body')).toHaveClass(/cb-layout-preview/);
    await expect(page.locator('.cb-edit')).toBeHidden();
    await expect(page.locator('#cbFrame')).toBeVisible();

    await page.locator('#cbLayouts [data-cbl="split"]').click();
    await page.locator('#cbDevices [data-cbdev="m"]').click();
    await expect(page.locator('#cbFrameWrap')).toHaveAttribute('data-cbdev', 'm');
    await expect.poll(async () => Math.round(await page.locator('#cbFrame').evaluate((el) => el.getBoundingClientRect().width))).toBeLessThanOrEqual(390);

    await page.locator('#cbFull').click();
    await expect(page.locator('#codeView')).toHaveClass(/cb-full/);
    await expect(page.locator('#cbFull')).toHaveAttribute('aria-pressed', 'true');
    const box = await page.locator('#codeView').boundingBox();
    const view = page.viewportSize();
    expect(Math.round(box.width)).toBe(view.width);
    expect(Math.round(box.height)).toBe(view.height);
    await page.keyboard.press('Escape');
    await expect(page.locator('#codeView')).not.toHaveClass(/cb-full/);

    await page.locator('#cbPreviewFull').click();
    await expect(page.locator('body')).toHaveClass(/cb-layout-preview/);
    await expect(page.locator('#codeView')).toHaveClass(/cb-full/);
    await page.keyboard.press('Escape');
    await page.locator('#cbLayouts [data-cbl="split"]').click();
  });

  test('exports single HTML and a ZIP of virtual files', async ({ page }) => {
    await openCode(page, '/studio.html?new&mode=code');

    const single = await page.evaluate(() => cbSingleHtml());
    expect(single).toContain('<!DOCTYPE html>');
    expect(single).toContain('<style');
    expect(single).not.toContain('href="styles.css"');
    expect(single).not.toContain('src="script.js"');
    expect(single).toContain('Say hello');

    const htmlDownload = page.waitForEvent('download');
    await page.locator('#cbExportHtml').click();
    const html = await htmlDownload;
    expect(html.suggestedFilename()).toBe('index.html');
    const htmlPath = await html.path();
    const htmlText = fs.readFileSync(htmlPath, 'utf8');
    expect(htmlText).toContain('Build a page one line at a time.');
    expect(htmlText).toContain('document.getElementById');
    expect(htmlText).toContain('--accent: #2f5bea');

    const zipDownload = page.waitForEvent('download');
    await page.locator('#cbExportZip').click();
    const zip = await zipDownload;
    expect(zip.suggestedFilename()).toMatch(/\.zip$/);
    const zipPath = await zip.path();
    const bytes = fs.readFileSync(zipPath);
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
    for (const name of ['index.html', 'styles.css', 'script.js']) {
      expect(bytes.includes(Buffer.from(name))).toBe(true);
    }
  });

  test('keeps virtual files and code mode after a reload', async ({ page }) => {
    await openCode(page, '/studio.html?new&mode=code');
    // Switch through the top bar so the chosen mode is saved in settings.
    await page.locator('#modeSwitch [data-workmode="visual"]').click();
    await page.locator('#modeSwitch [data-workmode="code"]').click();
    await openFile(page, 'styles.css');
    await page.locator('#cbInput').fill('/* marker-310 */\nbody { background: rgb(10, 20, 30); }');
    await page.waitForTimeout(800);
    await page.evaluate(() => persistNow());

    await page.reload();
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await expect(page.locator('#codeView')).toBeVisible();
    await expect(page.locator('#modeSwitch [data-workmode="code"]')).toHaveClass(/on/);
    await openFile(page, 'styles.css');
    await expect(page.locator('#cbInput')).toHaveValue(/marker-310/);
    await page.locator('#cbReload').click();
    await expect.poll(async () => page.frameLocator('#cbFrame').locator('body').evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(10, 20, 30)');
  });
});
