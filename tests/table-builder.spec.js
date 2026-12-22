const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;

const gridValues = (page) => page.evaluate(() =>
  Array.from(document.querySelectorAll('#tbGrid input')).map((i) => [+i.dataset.r, +i.dataset.c, i.value])
);

const cell = (page, r, c) => page.locator(`#tbGrid input[data-r="${r}"][data-c="${c}"]`);

async function openBuilder(page) {
  await page.locator('.ptab[data-pane="insert"]').click();
  await page.locator('[data-tablebuilder]').first().click();
  await expect(page.locator('#m-table.open')).toBeVisible();
}

async function paste(page, r, c, text, html) {
  return page.evaluate(({ r, c, text, html }) => {
    const dt = new DataTransfer();
    if (html) dt.setData('text/html', html);
    if (text) dt.setData('text/plain', text);
    const input = document.querySelector(`#tbGrid input[data-r="${r}"][data-c="${c}"]`);
    input.focus();
    const ev = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(ev, 'clipboardData', { value: dt });
    input.dispatchEvent(ev);
    return ev.defaultPrevented;
  }, { r, c, text, html });
}

test.describe('Table builder', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
  });

  test('the insert panel opens a grid and the table is added to the page', async ({ page }) => {
    await openBuilder(page);
    // The default table has 5 rows and 4 columns.
    expect((await gridValues(page)).length).toBe(20);

    await page.locator('#tbRemRow').click();
    await page.locator('#tbRemRow').click();
    await page.locator('#tbRemCol').click();
    await expect(page.locator('#tbRows')).toHaveValue('3');
    await expect(page.locator('#tbCols')).toHaveValue('3');
    expect((await gridValues(page)).length).toBe(9);

    const rows = [['Name', 'Team', 'Score'], ['Ada', 'Blue', '10'], ['Grace', 'Red', '20']];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) await cell(page, r, c).fill(rows[r][c]);
    await expect(page.locator('#tbHead')).toBeChecked();
    await page.locator('#tbInsert').click();
    await expect(page.locator('#m-table.open')).toHaveCount(0);

    const out = await page.evaluate(() => ({
      count: state.els.length,
      type: state.els[0].type,
      text: state.els[0].text,
      rows: [...document.querySelectorAll('.cel-content table tr')].map((tr) => [...tr.children].map((c) => c.textContent.trim()))
    }));
    expect(out.count).toBe(1);
    expect(out.type).toBe('table');
    expect(out.text).toBe('Name|Team|Score\nAda|Blue|10\nGrace|Red|20');
    expect(out.rows).toEqual(rows);
  });

  test('paste from a spreadsheet fills cells and grows the grid', async ({ page }) => {
    await openBuilder(page);

    // Tab separated text from a spreadsheet, pasted into the first cell.
    expect(await paste(page, 0, 0, 'Plan\tPrice\nBasic\t$5\nPlus\t$9')).toBe(true);
    let vals = await gridValues(page);
    const at = (r, c) => vals.find((v) => v[0] === r && v[1] === c)[2];
    expect(at(0, 0)).toBe('Plan');
    expect(at(0, 1)).toBe('Price');
    expect(at(2, 1)).toBe('$9');

    // Make the grid small, then paste a bigger block: it expands to fit.
    await page.locator('#tbRows').fill('2');
    await page.locator('#tbRows').press('Tab');
    await page.locator('#tbCols').fill('2');
    await page.locator('#tbCols').press('Tab');
    expect((await gridValues(page)).length).toBe(4);
    expect(await paste(page, 0, 0, 'A\tB\tC\tD\n1\t2\t3\t4\n5\t6\t7\t8')).toBe(true);
    await expect(page.locator('#tbRows')).toHaveValue('3');
    await expect(page.locator('#tbCols')).toHaveValue('4');
    vals = await gridValues(page);
    expect(vals.length).toBe(12);
    expect(at(2, 3)).toBe('8');

    // Comma separated text with a header row.
    expect(await paste(page, 0, 0, 'Name,Role\nAda,Owner\nGrace,Editor')).toBe(true);
    vals = await gridValues(page);
    expect(at(0, 0)).toBe('Name');
    expect(at(0, 1)).toBe('Role');
    expect(at(1, 0)).toBe('Ada');
    expect(at(2, 1)).toBe('Editor');

    // Cells copied as an HTML table from a web page.
    expect(await paste(page, 0, 0, '', '<table><tr><th>Item</th><th>Cost</th></tr><tr><td>Hosting</td><td>$12</td></tr></table>')).toBe(true);
    vals = await gridValues(page);
    expect(at(0, 0)).toBe('Item');
    expect(at(0, 1)).toBe('Cost');
    expect(at(1, 0)).toBe('Hosting');
    expect(at(1, 1)).toBe('$12');

    // A vertical bar inside a cell becomes a broken bar so the table keeps its shape.
    await cell(page, 0, 0).fill('Left|Right');
    await page.locator('#tbInsert').click();
    const text = await page.evaluate(() => state.els[0].text);
    expect(text.split('\n')[0]).toBe('Left¦Right|Cost|C|D');
  });

  test('plain text pasted in one cell does not split the cell', async ({ page }) => {
    await openBuilder(page);
    expect(await paste(page, 0, 0, 'Hello world')).toBe(false);
    await cell(page, 0, 0).fill('Hello world');
    await cell(page, 0, 1).fill('x');
    await page.locator('#tbRemRow').click();
    await page.locator('#tbRemRow').click();
    await page.locator('#tbRemRow').click();
    await page.locator('#tbRemCol').click();
    await page.locator('#tbRemCol').click();
    await cell(page, 1, 0).fill('');
    await cell(page, 1, 1).fill('');
    await page.locator('#tbInsert').click();
    const out = await page.evaluate(() => ({
      text: state.els[0].text,
      thead: (SD.blockHtml(state.els[0]).match(/<thead>[\s\S]*?<\/thead>/) || [''])[0]
    }));
    expect(out.text).toBe('Hello world|x');
    expect(out.thead).toContain('<th>Hello world</th>');
  });

  test('edit an existing table keeps its style and its header rule', async ({ page }) => {
    await page.evaluate(() => { addEl('tableSpecs', {}); });
    await expect(page.locator('[data-open-tablebuilder]')).toBeVisible();
    await page.locator('[data-open-tablebuilder]').click();
    await expect(page.locator('#m-table.open')).toBeVisible();
    await expect(page.locator('#tbInsert')).toHaveText('Update table');
    await expect(page.locator('#tbHead')).toBeDisabled();
    await expect(page.locator('#tbHead')).not.toBeChecked();
    expect((await gridValues(page)).length).toBe(8);
    await expect(cell(page, 0, 0)).toHaveValue('Dimensions');
    await cell(page, 0, 1).fill('330 by 220 millimetres');
    await page.locator('#tbInsert').click();

    const out = await page.evaluate(() => ({
      count: state.els.length,
      type: state.els[0].type,
      text: state.els[0].text,
      html: SD.blockHtml(state.els[0]),
      canvas: document.querySelector('.cel-content table td.w600').textContent
    }));
    expect(out.count).toBe(1);
    expect(out.type).toBe('tableSpecs');
    expect(out.text).toContain('Dimensions|330 by 220 millimetres');
    expect(out.text).toContain('Warranty|Three years');
    expect(out.html).not.toContain('<thead>');
    expect(out.html).toContain('<td class="w600">Dimensions</td><td>330 by 220 millimetres</td>');
    expect(out.canvas).toBe('Dimensions');
  });

  test('the header checkbox controls the first row of a data table', async ({ page }) => {
    await openBuilder(page);
    await page.locator('#tbRemRow').click();
    await page.locator('#tbRemRow').click();
    await page.locator('#tbRemRow').click();
    await page.locator('#tbRemCol').click();
    await page.locator('#tbRemCol').click();
    await cell(page, 0, 0).fill('A');
    await cell(page, 0, 1).fill('B');
    await cell(page, 1, 0).fill('1');
    await cell(page, 1, 1).fill('2');
    await page.locator('#tbHead').uncheck();
    await expect(cell(page, 0, 0)).not.toHaveClass(/tb-h/);
    await expect(cell(page, 0, 0)).toHaveValue('A');
    await page.locator('#tbInsert').click();

    let out = await page.evaluate(() => ({
      nohead: state.els[0].nohead,
      html: SD.blockHtml(state.els[0])
    }));
    expect(out.nohead).toBe(true);
    expect(out.html).not.toContain('<thead>');
    expect(out.html).toContain('<td>A</td>');

    await page.evaluate(() => { openTableBuilder(state.els[0]); });
    await expect(page.locator('#m-table.open')).toBeVisible();
    await expect(page.locator('#tbHead')).toBeEnabled();
    await expect(page.locator('#tbHead')).not.toBeChecked();
    await page.locator('#tbHead').check();
    await page.locator('#tbInsert').click();

    out = await page.evaluate(() => ({
      nohead: !!state.els[0].nohead,
      html: SD.blockHtml(state.els[0])
    }));
    expect(out.nohead).toBe(false);
    expect(out.html).toContain('<thead><tr><th>A</th><th>B</th></tr></thead>');
  });

  test('the paste button reads the clipboard and Tab or Enter moves between cells', async ({ page }) => {
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          read: async () => [{ types: ['text/plain'], getType: async () => ({ text: async () => 'Alpha\tBeta\n1\t2' }) }],
          readText: async () => 'Alpha\tBeta\n1\t2',
          writeText: async () => {}
        }
      });
    });
    await openBuilder(page);
    await cell(page, 0, 0).focus();
    await page.locator('#tbPaste').click();
    const vals = await gridValues(page);
    const at = (r, c) => vals.find((v) => v[0] === r && v[1] === c)[2];
    expect(at(0, 0)).toBe('Alpha');
    expect(at(0, 1)).toBe('Beta');
    expect(at(1, 0)).toBe('1');
    expect(at(1, 1)).toBe('2');

    await cell(page, 0, 2).focus();
    await page.keyboard.press('Enter');
    const focused = await page.evaluate(() => {
      const a = document.activeElement;
      return a ? [a.dataset.r, a.dataset.c] : null;
    });
    expect(focused).toEqual(['1', '2']);

    // A blocked clipboard leaves the table alone and shows no notification.
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { read: async () => { throw new Error('blocked'); }, readText: async () => { throw new Error('blocked'); } }
      });
    });
    await page.locator('#tbPaste').click();
    await expect(page.locator('#toast')).toHaveCount(0);
    const after = await gridValues(page);
    expect(after.find((v) => v[0] === 0 && v[1] === 0)[2]).toBe('Alpha');
  });

  test('a table block offers the builder from its right-click menu', async ({ page }) => {
    await page.evaluate(() => { addEl('table', {}); });
    await page.locator('.cel[data-id]').click({ button: 'right' });
    await expect(page.locator('#ctxMenu')).toBeVisible();
    await page.locator('#ctxMenu .ctx-item', { hasText: 'Open in table builder' }).click();
    await expect(page.locator('#m-table.open')).toBeVisible();
    await expect(page.locator('#tbInsert')).toHaveText('Update table');
  });
});
