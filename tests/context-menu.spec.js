const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;

const ITEMS = [
  'Cut', 'Copy', 'Paste', 'Duplicate', 'Delete',
  'Bring to front', 'Bring forward', 'Send backward', 'Send to back',
  'Lock', 'Hide block', 'Centre on canvas', 'Save as component…',
  'Copy style', 'Paste style', 'Reset style', 'Select all blocks'
];

const CANVAS_ITEMS = [
  'Paste', 'Select all blocks', 'Undo', 'Redo', 'Hide layout grid', 'Hide smart guides',
  'Zoom to fit', 'Table builder…', 'Add a block', 'Find and replace…', 'Preview site', 'Save now'
];

function menuItem(page, label) {
  const safe = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return page.locator('#ctxMenu .ctx-item').filter({
    has: page.locator('span:first-child', { hasText: new RegExp('^' + safe + '$') })
  });
}

async function clickItem(page, text) {
  await menuItem(page, text).first().click();
}

async function itemLabels(page) {
  return page.locator('#ctxMenu .ctx-item > span:first-child').allTextContents();
}

async function emptyCanvasMenu(page) {
  await page.evaluate(() => {
    const cv = document.getElementById('canvas');
    cv.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 80, clientY: 100 }));
  });
  await expect(page.locator('#ctxMenu')).toBeVisible();
}

test.describe('Right-click menu', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
  });

  test('right-click on a block selects it and shows the full menu', async ({ page }) => {
    await page.evaluate(() => { addEl('h2', { text: 'Alpha' }); addEl('h3', { text: 'Beta' }); });
    const ids = await page.evaluate(() => state.els.map((e) => e.id));
    const first = page.locator(`.cel[data-id="${ids[0]}"]`);
    await first.click({ button: 'right' });

    const menu = page.locator('#ctxMenu');
    await expect(menu).toBeVisible();
    const labels = await itemLabels(page);
    for (const label of ITEMS) expect(labels).toContain(label);

    const out = await page.evaluate(() => {
      const r = document.getElementById('ctxMenu').getBoundingClientRect();
      return {
        sel: state.sel,
        firstId: state.els[0].id,
        heading: document.querySelector('#ctxMenu .ctx-head').textContent,
        box: { left: r.left, top: r.top, right: r.right, bottom: r.bottom, vw: innerWidth, vh: innerHeight }
      };
    });
    expect(out.sel).toBe(out.firstId);
    expect(out.heading).toBe('Heading 2');
    expect(out.box.left).toBeGreaterThanOrEqual(0);
    expect(out.box.top).toBeGreaterThanOrEqual(0);
    expect(out.box.right).toBeLessThanOrEqual(out.box.vw);
    expect(out.box.bottom).toBeLessThanOrEqual(out.box.vh);

    // A second right-click on the other block moves the menu there.
    await page.locator(`.cel[data-id="${ids[1]}"]`).click({ button: 'right' });
    await expect(menu).toBeVisible();
    expect(await page.evaluate(() => state.sel)).toBe(ids[1]);
    await expect(page.locator('#ctxMenu .ctx-head')).toHaveText('Heading 3');
  });

  test('menu closes with Escape, an outside click, or by choosing an item', async ({ page }) => {
    await page.evaluate(() => { addEl('h2', { text: 'Alpha' }); });
    const block = page.locator('.cel[data-id]').first();
    const menu = page.locator('#ctxMenu');

    await block.click({ button: 'right' });
    await expect(menu).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    expect(await page.evaluate(() => state.els.length)).toBe(1);

    await block.click({ button: 'right' });
    await expect(menu).toBeVisible();
    await page.mouse.click(640, 160);
    await expect(menu).toBeHidden();

    await block.click({ button: 'right' });
    await expect(menu).toBeVisible();
    await clickItem(page, 'Duplicate');
    await expect(menu).toBeHidden();
    expect(await page.evaluate(() => state.els.length)).toBe(2);
  });

  test('right-click outside the canvas keeps the browser menu', async ({ page }) => {
    const out = await page.evaluate(() => {
      const t = document.querySelector('.topbar') || document.body;
      const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 });
      t.dispatchEvent(ev);
      return { prevented: ev.defaultPrevented, hidden: document.getElementById('ctxMenu').hidden };
    });
    expect(out.prevented).toBe(false);
    expect(out.hidden).toBe(true);
  });

  test('block actions work: copy, paste, duplicate, delete, layers and lock', async ({ page }) => {
    await page.evaluate(() => { addEl('h2', { text: 'One' }); addEl('p', { text: 'Two' }); });
    const menu = page.locator('#ctxMenu');

    // Copy from the first block.
    await page.locator('.cel[data-id]').first().click({ button: 'right' });
    await expect(menuItem(page, 'Paste')).toBeDisabled();
    await clickItem(page, 'Copy');
    expect(await page.evaluate(() => !!(clipboard && clipboard.els && clipboard.els.length))).toBe(true);
    await expect(page.locator('#toast')).toHaveCount(0);

    // Paste from the empty canvas menu.
    await emptyCanvasMenu(page);
    await expect(menu.locator('.ctx-head')).toContainText('page');
    await expect(menuItem(page, 'Paste')).toBeEnabled();
    await clickItem(page, 'Paste');
    expect(await page.evaluate(() => state.els.length)).toBe(3);

    // Lock then unlock from the menu.
    await page.locator('.cel[data-id]').first().click({ button: 'right' });
    await clickItem(page, 'Lock');
    expect(await page.evaluate(() => state.els[0].locked)).toBe(true);
    await page.locator('.cel[data-id]').first().click({ button: 'right' });
    await expect(menuItem(page, 'Unlock')).toBeVisible();
    await clickItem(page, 'Unlock');
    expect(await page.evaluate(() => state.els[0].locked)).toBe(false);

    // Delete from the menu.
    const before = await page.evaluate(() => state.els.length);
    await page.locator('.cel[data-id]').first().click({ button: 'right' });
    await clickItem(page, 'Delete');
    expect(await page.evaluate(() => state.els.length)).toBe(before - 1);

    // Right-click on a layer row selects that block and opens the same menu.
    await page.evaluate(() => { select(state.els[0].id); });
    await page.locator('.ptab[data-rpane="layers"]').click();
    const layer = page.locator('.layer[data-id]').last();
    const layerId = await layer.getAttribute('data-id');
    await layer.click({ button: 'right' });
    await expect(menu).toBeVisible();
    expect(await page.evaluate(() => state.sel)).toBe(layerId);
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
  });

  test('stack order, style and component actions work from the menu', async ({ page }) => {
    await page.evaluate(() => { addEl('h2', { text: 'One' }); addEl('p', { text: 'Two' }); });
    const id0 = await page.evaluate(() => state.els[0].id);
    const block0 = page.locator(`.cel[data-id="${id0}"]`);

    // Bring to front raises the stack order above every other block.
    await block0.click({ button: 'right' });
    await clickItem(page, 'Bring to front');
    let z = await page.evaluate(() => state.els.map((e) => e.zidx));
    expect(z[0]).toBeGreaterThan(z[1]);

    // Send to back drops below every other block.
    await block0.click({ button: 'right' });
    await clickItem(page, 'Send to back');
    z = await page.evaluate(() => state.els.map((e) => e.zidx));
    expect(z[0]).toBeLessThan(z[1]);

    // Bring forward and send backward move one step.
    const beforeZ = await page.evaluate(() => state.els[0].zidx);
    await block0.click({ button: 'right' });
    await clickItem(page, 'Bring forward');
    expect(await page.evaluate(() => state.els[0].zidx)).toBe(beforeZ + 1);
    await block0.click({ button: 'right' });
    await clickItem(page, 'Send backward');
    expect(await page.evaluate(() => state.els[0].zidx)).toBe(beforeZ);

    // Copy a style from one block and paste it on another.
    await page.evaluate(() => { state.els[0].bg = '#ff0000'; render(); });
    await block0.click({ button: 'right' });
    await clickItem(page, 'Copy style');
    expect(await page.evaluate(() => !!styleClip)).toBe(true);
    await expect(page.locator('#toast')).toHaveCount(0);
    await page.locator('.cel[data-id]').nth(1).click({ button: 'right' });
    await clickItem(page, 'Paste style');
    expect(await page.evaluate(() => state.els[1].bg)).toBe('#ff0000');

    // Reset style restores the block defaults.
    await page.locator('.cel[data-id]').nth(1).click({ button: 'right' });
    await clickItem(page, 'Reset style');
    expect(await page.evaluate(() => state.els[1].bg)).not.toBe('#ff0000');

    // Save as component opens the naming dialog, then the menu offers Detach.
    await block0.click({ button: 'right' });
    await clickItem(page, 'Save as component…');
    await expect(page.locator('#m-confirm.open')).toBeVisible();
    await page.locator('#m-confirm.open #confirmInput').fill('Menu card');
    await page.locator('#m-confirm.open #confirmYes').click();
    await expect(page.locator('#m-confirm.open')).toHaveCount(0);
    expect(await page.evaluate(() => !!state.els[0].comp)).toBe(true);

    await block0.click({ button: 'right' });
    await expect(menuItem(page, 'Detach from component')).toBeVisible();
    await clickItem(page, 'Detach from component');
    expect(await page.evaluate(() => !!state.els[0].comp)).toBe(false);

    // Hide block hides it; the Layers eye brings it back.
    await block0.click({ button: 'right' });
    await clickItem(page, 'Hide block');
    expect(await page.evaluate(() => state.els[0].visible)).toBe(false);
  });

  test('the empty canvas menu has page tools and they work', async ({ page }) => {
    await page.evaluate(() => { addEl('h2', { text: 'One' }); addEl('h3', { text: 'Two' }); addEl('p', { text: 'Three' }); });
    const menu = page.locator('#ctxMenu');

    await emptyCanvasMenu(page);
    const labels = await itemLabels(page);
    for (const label of CANVAS_ITEMS) expect(labels).toContain(label);
    // The canvas menu deselects blocks.
    expect(await page.evaluate(() => state.sel)).toBeNull();

    // Undo and Redo work from the menu.
    await page.evaluate(() => { addEl('h2', { text: 'Four' }); });
    const count = await page.evaluate(() => state.els.length);
    await emptyCanvasMenu(page);
    await clickItem(page, 'Undo');
    expect(await page.evaluate(() => state.els.length)).toBe(count - 1);
    await emptyCanvasMenu(page);
    await clickItem(page, 'Redo');
    expect(await page.evaluate(() => state.els.length)).toBe(count);
    await page.keyboard.press('Escape');

    // Layout grid toggle.
    await emptyCanvasMenu(page);
    const gridBefore = await page.evaluate(() => prefs.grid);
    await clickItem(page, 'Hide layout grid');
    expect(await page.evaluate(() => prefs.grid)).toBe(!gridBefore);
    await emptyCanvasMenu(page);
    await expect(menuItem(page, 'Show layout grid')).toBeVisible();
    await clickItem(page, 'Show layout grid');
    expect(await page.evaluate(() => prefs.grid)).toBe(gridBefore);

    // Select all blocks.
    await emptyCanvasMenu(page);
    await clickItem(page, 'Select all blocks');
    expect(await page.evaluate(() => selIds().length)).toBe(await page.evaluate(() => state.els.length));
    await page.keyboard.press('Escape');

    // Add a block switches to the Insert panel and focuses the search field.
    await emptyCanvasMenu(page);
    await clickItem(page, 'Add a block');
    expect(await page.evaluate(() => document.activeElement.id)).toBe('elSearch');
    expect(await page.evaluate(() => document.querySelector('.ptab[data-pane="insert"]').classList.contains('on'))).toBe(true);

    // Table builder opens from the canvas menu.
    await emptyCanvasMenu(page);
    await clickItem(page, 'Table builder…');
    await expect(page.locator('#m-table.open')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#m-table.open')).toHaveCount(0);
  });

  test('arrow keys move through menu items and Ctrl+A selects every block', async ({ page }) => {
    await page.evaluate(() => {
      addEl('h2', { text: 'One' }); addEl('p', { text: 'Two' });
      writeClipboard([Object.assign({}, REG.h2.d, { type: 'h2', text: 'Copy me' })]);
    });
    await emptyCanvasMenu(page);
    await page.keyboard.press('ArrowDown');
    const first = await page.evaluate(() => document.activeElement.textContent);
    expect(first).toContain('Paste');
    await page.keyboard.press('ArrowDown');
    const second = await page.evaluate(() => document.activeElement.textContent);
    expect(second).toContain('Select all blocks');
    await page.keyboard.press('Escape');
    await expect(page.locator('#ctxMenu')).toBeHidden();

    await page.locator('#stage').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('Control+a');
    expect(await page.evaluate(() => selIds().length)).toBe(2);
  });
});
