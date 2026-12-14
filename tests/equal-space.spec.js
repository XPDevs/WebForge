const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;

test.describe('Equal space between blocks', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(() => typeof state !== 'undefined' && state.pages.length >= 1, null, { timeout: 30000 });
  });

  test('the button adds one spacer per gap and every gap becomes equal', async ({ page }) => {
    const result = await page.evaluate(() => {
      state.pages[0].els = [];
      state.sel = null;
      state.multi = [];
      addEl('h2', { text: 'One' });
      addEl('p', { text: 'Two' });
      addEl('p', { text: 'Three' });
      const blocks = state.els.slice();
      blocks[0].y = 0;
      blocks[1].y = 140;
      blocks[2].y = 420;
      state.sel = blocks[2].id;
      state.multi = [blocks[0].id, blocks[1].id];

      const button = document.querySelector('#alignTools [data-space]');
      equalSpace();

      const spacers = state.els.filter((e) => e.type === 'spacer');
      const sorted = state.els.filter((e) => e.type !== 'spacer').sort((a, b) => a.y - b.y);
      const gaps = [];
      for (let i = 1; i < sorted.length; i++) {
        gaps.push(sorted[i].y - (sorted[i - 1].y + elHeight(sorted[i - 1])));
      }
      return {
        button: !!button,
        blocks: state.els.filter((e) => e.type !== 'spacer').length,
        spacers: spacers.length,
        heights: spacers.map((e) => e.h),
        gaps
      };
    });

    expect(result.button).toBe(true);
    expect(result.blocks).toBe(3);
    expect(result.spacers).toBe(2);
    expect(result.gaps[0]).toBe(result.gaps[1]);
    expect(result.heights).toEqual([result.gaps[0], result.gaps[0]]);
  });

  test('the spacers are saved with the page and undo removes them', async ({ page }) => {
    await page.evaluate(() => {
      state.pages[0].els = [];
      state.sel = null;
      state.multi = [];
      addEl('h2', { text: 'One' });
      addEl('p', { text: 'Two' });
      state.els[0].y = 0;
      state.els[1].y = 300;
      state.sel = state.els[1].id;
      state.multi = [state.els[0].id];
      equalSpace();
    });

    const saved = await page.evaluate(() => JSON.parse(projectJson()).pages[0].els.filter((e) => e.type === 'spacer').length);
    expect(saved).toBe(1);

    await page.evaluate(() => undo());
    expect(await page.evaluate(() => state.els.filter((e) => e.type === 'spacer').length)).toBe(0);
  });
});
