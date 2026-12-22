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
    await expect(page.locator('#phoneList')).toContainText('This page is empty');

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
      await page.evaluate(() => {
        addEl('h2', { text: 'Fits on a phone' });
        addEl('p', { text: 'A short line that wraps on narrow screens.' });
        addEl('img', { src: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', alt: 'Test picture' });
        addEl('button', { text: 'Go', href: '#' });
      });
      const size = await page.evaluate(() => {
        const btn = document.getElementById('saveBtn').getBoundingClientRect();
        const doc = document.documentElement;
        const addBar = document.getElementById('phoneAddBar');
        const chips = Array.from(addBar.querySelectorAll('.ph-chip')).map((el) => {
          const r = el.getBoundingClientRect();
          return { text: el.textContent, left: r.left, right: r.right };
        });
        const small = [];
        document.querySelectorAll('#phoneView button, #phoneView select, #phoneView input:not(.ph-file), #phoneView textarea').forEach((el) => {
          if (!el.offsetParent) return;
          const r = el.getBoundingClientRect();
          if (r.width < 44 || r.height < 44) small.push((el.id || el.className || el.tagName) + ' ' + r.width.toFixed(1) + 'x' + r.height.toFixed(1));
        });
        return {
          width: btn.width,
          height: btn.height,
          right: btn.right,
          over: doc.scrollWidth - doc.clientWidth,
          addOver: addBar.scrollWidth - addBar.clientWidth,
          chips,
          small
        };
      });
      expect(size.width, `save button width at ${width}px`).toBeGreaterThanOrEqual(44);
      expect(size.height, `save button height at ${width}px`).toBeGreaterThanOrEqual(44);
      expect(size.right, `save button right edge at ${width}px`).toBeLessThanOrEqual(width);
      expect(size.over, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(1);
      expect(size.addOver, `add bar overflow at ${width}px`).toBeLessThanOrEqual(1);
      for (const chip of size.chips) {
        expect(chip.left, `${chip.text} chip left at ${width}px`).toBeGreaterThanOrEqual(0);
        expect(chip.right, `${chip.text} chip right at ${width}px`).toBeLessThanOrEqual(width);
      }
      expect(size.small, `tap targets under 44px at ${width}px`).toEqual([]);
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
    await expect(page.locator('#phoneList')).toContainText('This page is empty');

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

  test('blocks can be added, edited, removed and pages added on the phone', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await bootPhone(page);

    await page.locator('[data-ph-add="h2"]').click();
    await page.locator('[data-ph-add="p"]').click();
    await page.locator('[data-ph-add="button"]').click();
    await page.locator('[data-ph-add="quote"]').click();
    await expect(page.locator('#phoneList .ph-card')).toHaveCount(4);
    await expect(page.locator('#phoneList textarea')).toHaveCount(4);

    const first = page.locator('#phoneList textarea').first();
    await first.fill('A phone heading');
    await first.blur();
    const link = page.locator('#phoneList [data-ph-href]');
    await expect(link).toHaveValue('#');
    await link.fill('https://example.com');
    await link.blur();

    const saved = await page.evaluate(() => ({
      types: state.els.map((e) => e.type),
      heading: state.els.find((e) => e.type === 'h2').text,
      href: state.els.find((e) => e.type === 'button').href
    }));
    expect(saved.types).toEqual(['h2', 'p', 'button', 'quote']);
    expect(saved.heading).toBe('A phone heading');
    expect(saved.href).toBe('https://example.com');

    await page.locator('#phoneList .ph-card').last().locator('[data-ph-del]').click();
    await expect(page.locator('#phoneList .ph-card')).toHaveCount(3);
    expect(await page.evaluate(() => state.els.map((e) => e.type))).toEqual(['h2', 'p', 'button']);

    await page.locator('#phoneAddPage').click();
    await expect(page.locator('#m-confirm.open')).toBeVisible();
    await page.locator('#confirmInput').fill('About');
    await page.locator('#confirmYes').click();
    await expect(page.locator('#phonePage option')).toHaveCount(2);
    await expect(page.locator('#phoneList')).toContainText('This page is empty');
    expect(errors).toEqual([]);
  });

  test('an image can be added, described and replaced on the phone', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await bootPhone(page);

    const makePng = async (colour) => Buffer.from((await page.evaluate((fill) => {
      const c = document.createElement('canvas');
      c.width = 2; c.height = 2;
      const x = c.getContext('2d');
      x.fillStyle = fill;
      x.fillRect(0, 0, 2, 2);
      return c.toDataURL('image/png');
    }, colour)).split(',')[1], 'base64');

    const red = await makePng('#ff0000');
    await page.locator('#phoneImgInput').setInputFiles({ name: 'little-dot.png', mimeType: 'image/png', buffer: red });
    await page.waitForFunction(() => state.els.some((e) => e.type === 'img'), null, { timeout: 10000 });
    const card = page.locator('#phoneList .ph-card').last();
    await expect(card.locator('.ph-thumb')).toBeVisible();
    await expect(card.locator('[data-ph-alt]')).toHaveValue('little dot');
    await card.locator('[data-ph-alt]').fill('A small red square');
    await card.locator('[data-ph-alt]').blur();

    const first = await page.evaluate(() => {
      const e = state.els.find((x) => x.type === 'img');
      return { alt: e.alt, src: e.src, count: state.els.filter((x) => x.type === 'img').length };
    });
    expect(first.alt).toBe('A small red square');
    expect(first.src).toMatch(/^data:image\//);
    expect(first.count).toBe(1);

    const blue = await makePng('#0000ff');
    const oldSrc = first.src;
    await page.evaluate(() => {
      const cards = document.querySelectorAll('#phoneList .ph-card');
      cards[cards.length - 1].querySelector('[data-ph-replace]').click();
    });
    await page.locator('#phoneImgInput').setInputFiles({ name: 'replacement.png', mimeType: 'image/png', buffer: blue });
    await page.waitForFunction((src) => {
      const e = state.els.find((x) => x.type === 'img');
      return e && e.src !== src;
    }, oldSrc, { timeout: 10000 });
    const after = await page.evaluate(() => {
      const e = state.els.find((x) => x.type === 'img');
      return { alt: e.alt, count: state.els.filter((x) => x.type === 'img').length };
    });
    expect(after.count).toBe(1);
    expect(after.alt).toBe('A small red square');
    expect(errors).toEqual([]);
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
