const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;

/* The style fields run through the real panel inputs, so these tests also
   cover the wiring between the field and the block. */
const setField = `(k, v) => {
  const body = document.getElementById('styleBody');
  const input = body.querySelector('[data-k="' + k + '"][type="text"]');
  input.value = v;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}`;

test.describe('Buttons and block content', () => {
  test.beforeEach(async ({ page }) => {
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
    await page.goto('/?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(() => typeof state !== 'undefined' && state.pages.length >= 1, null, { timeout: 30000 });
  });

  test('a new button keeps the site theme colours', async ({ page }) => {
    const result = await page.evaluate(() => {
      state.pages[0].els = [];
      state.sel = null;
      state.multi = [];
      addEl('button');
      const a = document.querySelector('.cel-content a.btn');
      const html = buildHtml();
      return {
        text: getComputedStyle(a).color,
        fill: getComputedStyle(a).backgroundColor,
        inline: a.getAttribute('style'),
        exportedFill: /<a class="btn" href="#" [^>]*style="[^"]*background/.test(html),
        exportedMark: /class="wfx-col"/.test(html)
      };
    });
    expect(result.text).toBe('rgb(255, 255, 255)');
    expect(result.fill).toBe('rgb(47, 91, 234)');
    expect(result.inline).toBe('');
    expect(result.exportedFill).toBe(false);
    expect(result.exportedMark).toBe(false);
  });

  test('the style tab changes the button text and the button fill', async ({ page }) => {
    const result = await page.evaluate((setFieldSrc) => {
      const set = eval(setFieldSrc);
      state.pages[0].els = [];
      state.sel = null;
      state.multi = [];
      addEl('button');
      const el = state.els[0];
      select(el.id);

      set('col', '#ff0000');
      const a1 = document.querySelector('.cel-content a.btn');
      const text = getComputedStyle(a1).color;

      set('bg', '#00aa00');
      const a2 = document.querySelector('.cel-content a.btn');
      const wrap = document.querySelector('.cel-content .wfc > div');
      const html = buildHtml();
      const tag = html.match(/<a class="btn" href="#" [^>]*style="([^"]*)"/);

      return {
        text,
        fill: getComputedStyle(a2).backgroundColor,
        wrap: getComputedStyle(wrap).backgroundColor,
        forced: !!el.forceCol,
        style: tag ? tag[1] : ''
      };
    }, setField);
    expect(result.text).toBe('rgb(255, 0, 0)');
    expect(result.fill).toBe('rgb(0, 170, 0)');
    expect(result.wrap).toBe('rgba(0, 0, 0, 0)');
    expect(result.forced).toBe(true);
    expect(result.style).toContain('color:#ff0000');
    expect(result.style).toContain('background:#00aa00');
  });

  test('a button pair follows the block colours', async ({ page }) => {
    const result = await page.evaluate((setFieldSrc) => {
      const set = eval(setFieldSrc);
      state.pages[0].els = [];
      state.sel = null;
      state.multi = [];
      addEl('buttonGroup');
      select(state.els[0].id);
      set('col', '#ff0000');
      set('bg', '#00aa00');
      return [...document.querySelectorAll('.cel-content a.btn')].map((a) => ({
        text: getComputedStyle(a).color,
        fill: getComputedStyle(a).backgroundColor
      }));
    }, setField);
    expect(result).toHaveLength(2);
    result.forEach((a) => {
      expect(a.text).toBe('rgb(255, 0, 0)');
      expect(a.fill).toBe('rgb(0, 170, 0)');
    });
  });

  test('resetting the style returns the theme button', async ({ page }) => {
    const result = await page.evaluate((setFieldSrc) => {
      const set = eval(setFieldSrc);
      state.pages[0].els = [];
      state.sel = null;
      state.multi = [];
      addEl('buttonGhost');
      const el = state.els[0];
      select(el.id);
      set('col', '#ff0000');
      set('bg', '#00aa00');
      resetElementStyle();
      const a = document.querySelector('.cel-content a.btn');
      return {
        text: getComputedStyle(a).color,
        fill: getComputedStyle(a).backgroundColor,
        forced: !!el.forceCol,
        inline: a.getAttribute('style')
      };
    }, setField);
    expect(result.text).toBe('rgb(16, 19, 24)');
    expect(result.fill).toBe('rgba(0, 0, 0, 0)');
    expect(result.forced).toBe(false);
    expect(result.inline).toBe('');
  });

  test('every block shows the text you type', async ({ page }) => {
    test.setTimeout(180000);
    const missing = await page.evaluate(() => {
      const out = [];
      for (const key of Object.keys(REG)) {
        if ((REG[key].d || {}).text === undefined) continue;
        state.pages[0].els = [];
        state.sel = null;
        state.multi = [];
        addEl(key, { text: 'Edited content here' });
        const content = document.querySelector('.cel-content');
        if (!content || !content.textContent.includes('Edited content here')) out.push(key);
      }
      return out;
    });
    expect(missing).toEqual([]);
  });
});
