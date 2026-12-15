const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;

test.describe('Editable tables', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
  });

  test('table rows come from the text field', async ({ page }) => {
    await page.evaluate(() => { addEl('table', {}); });
    await page.locator('.ptab[data-pane="style"]').click();
    const area = page.locator('.fg textarea[data-k="text"]');
    await expect(area).toHaveValue(/^Customer\|Plan\|Status\|Spend/);
    await expect(page.locator('.stroke-note', { hasText: 'Table: one row on each line' })).toBeVisible();
    await area.fill('Name|Team|Score\nAda|Blue|10\nGrace|Red|20');
    await expect.poll(() => page.evaluate(() => state.els[0].text)).toContain('Grace|Red|20');

    const out = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('.cel-content table tr')].map((tr) => [...tr.children].map((c) => c.textContent.trim()));
      return { rows, html: SD.blockHtml(state.els[0]) };
    });
    expect(out.rows).toEqual([['Name', 'Team', 'Score'], ['Ada', 'Blue', '10'], ['Grace', 'Red', '20']]);
    expect(out.html).toContain('<th>Name</th>');
    expect(out.html).toContain('<td>Grace</td>');
    expect(out.html).not.toContain('Northwind');
  });

  test('table styles keep their look and escape cell text', async ({ page }) => {
    const out = await page.evaluate(() => {
      const html = (type, text) => SD.blockHtml(Object.assign({}, REG[type].d, { type, text }));
      return {
        specs: html('tableSpecs', ''),
        specsText: html('tableSpecs', 'Size|Large\nWeight|2 kg'),
        users: html('tableUsers', ''),
        pricing: html('tablePricing', 'Plan|Monthly|Yearly|Pick\nBasic|$5|$50|Buy\nPlus|$9|$90|Take'),
        invoice: html('tableInvoice', 'Item|Cost\nWork|$10\nTotal|$10'),
        escape: html('table', 'A|B\n<b>bold</b>|<script>x</script>'),
        badges: html('table', 'Name|Note|Status\nOne|x|Active\nTwo|x|Pending\nThree|x|Other')
      };
    });
    expect(out.specs).toContain('<td class="w600">Dimensions</td>');
    expect(out.specs).not.toContain('<thead>');
    expect(out.specsText).toContain('<td class="w600">Size</td>');
    expect(out.specsText).toContain('<td>Large</td>');
    expect(out.users.match(/avatar-cell/g).length).toBe(4);
    expect(out.users).toContain('https://i.pravatar.cc/48?img=21');
    expect(out.pricing).toContain('<a class="btn ghost sm" href="#">Buy</a>');
    expect(out.pricing).toContain('<a class="btn sm" href="#">Take</a>');
    expect(out.invoice).toContain('<td class="w600">Total</td><td class="w600">$10</td>');
    expect(out.escape).toContain('&lt;b&gt;bold&lt;/b&gt;');
    expect(out.escape).toContain('&lt;script&gt;x&lt;/script&gt;');
    expect(out.escape).not.toContain('<b>bold</b>');
    expect(out.escape).not.toContain('<script>');
    expect(out.badges).toContain('<span class="badge ok">Active</span>');
    expect(out.badges).toContain('<span class="badge warn">Pending</span>');
    expect(out.badges).toContain('<td>Other</td>');
  });

  test('old table blocks get sample rows and edits survive a reload', async ({ page }) => {
    const migrated = await page.evaluate(() => {
      const ok = applyProject({
        name: 'Old',
        pages: [{
          id: 'p1', name: 'Home', slug: 'home',
          els: [
            { id: 'e9', type: 'tableSchedule', x: 0, y: 0, w: 720, h: 'auto' },
            { id: 'e10', type: 'table', x: 0, y: 300, w: 820, h: 'auto', text: 'A|B\n1|2' }
          ]
        }]
      });
      return { ok, txt: state.els[0].text, kept: state.els[1].text };
    });
    expect(migrated.ok).toBe(true);
    expect(migrated.txt).toContain('Time|Session|Room');
    expect(migrated.kept).toBe('A|B\n1|2');

    await page.evaluate(() => {
      state.els[0].text = 'Time|Talk\n10:00|Hello';
      commit();
      save(true);
    });
    await page.waitForTimeout(400);
    await page.reload();
    await page.waitForFunction(READY, null, { timeout: 30000 });
    const after = await page.evaluate(() => ({ text: state.els[0].text, html: SD.blockHtml(state.els[0]) }));
    expect(after.text).toBe('Time|Talk\n10:00|Hello');
    expect(after.html).toContain('<td class="w600">Hello</td>');
  });
});
