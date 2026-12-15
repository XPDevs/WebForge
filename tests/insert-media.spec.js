const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const RED = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="60"><rect width="80" height="60" fill="#d33"/></svg>');
const BLUE = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="60"><rect width="80" height="60" fill="#36c"/></svg>');

test.describe('Keep formatting and replace template media', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(() => typeof state !== 'undefined' && state.pages.length >= 1 && !!document.getElementById('insUseMedia'), null, { timeout: 30000 });
  });

  test('the option is off by default and template media stays', async ({ page }) => {
    await expect(page.locator('#insUseMedia')).not.toBeChecked();
    await expect(page.locator('#insMediaNote')).toContainText('No pictures in Assets');
    const out = await page.evaluate(() => {
      addEl('gallery3', {});
      const el = state.els[0];
      const html = document.querySelector('.cel-content').innerHTML;
      return { picsum: /picsum\.photos/.test(html), swap: !!el.mediaSwap };
    });
    expect(out.picsum).toBe(true);
    expect(out.swap).toBe(false);
  });

  test('a new element keeps its formatting and uses my pictures', async ({ page }) => {
    await page.evaluate(({ RED, BLUE }) => {
      assetsCache.unshift({ id: 'a1', name: 'blue.svg', type: 'image/svg+xml', size: 100, data: BLUE });
      assetsCache.unshift({ id: 'a2', name: 'red.svg', type: 'image/svg+xml', size: 100, data: RED });
      syncInsertMediaOpt();
    }, { RED, BLUE });
    await expect(page.locator('#insMediaNote')).toHaveText('2 pictures in Assets, newest first');
    await page.locator('#insUseMedia').check();

    const out = await page.evaluate(({ RED, BLUE }) => {
      document.querySelector('.el-card[data-type="heroImage"]').click();
      const el = state.els[0];
      const html = document.querySelector('.cel-content').innerHTML;
      const markup = SD.elMarkup(el);
      return {
        type: el.type,
        text: el.text,
        defText: REG.heroImage.d.text,
        w: el.w,
        defW: REG.heroImage.d.w,
        h: el.h,
        src: el.src,
        onlyMine: el.src === RED,
        picsumHtml: /picsum\.photos/.test(html),
        picsumMarkup: /picsum\.photos/.test(markup),
        htmlHasData: html.includes('data:image/svg+xml'),
        markupHasData: markup.includes('data:image/svg+xml'),
        toast: document.getElementById('toastMsg').textContent
      };
    }, { RED, BLUE });

    expect(out.type).toBe('heroImage');
    expect(out.text).toBe(out.defText);
    expect(out.w).toBe(out.defW);
    expect(out.h).toBe('auto');
    expect(out.onlyMine).toBe(true);
    expect(out.picsumHtml).toBe(false);
    expect(out.picsumMarkup).toBe(false);
    expect(out.htmlHasData).toBe(true);
    expect(out.markupHasData).toBe(true);
    expect(out.toast).toContain('with your pictures');
  });

  test('a gallery swaps every sample picture and keeps them in the saved project', async ({ page }) => {
    await page.evaluate(({ RED, BLUE }) => {
      assetsCache.unshift({ id: 'a1', name: 'blue.svg', type: 'image/svg+xml', size: 100, data: BLUE });
      assetsCache.unshift({ id: 'a2', name: 'red.svg', type: 'image/svg+xml', size: 100, data: RED });
      syncInsertMediaOpt();
    }, { RED, BLUE });
    await page.locator('#insUseMedia').check();

    const out = await page.evaluate(({ RED, BLUE }) => {
      document.querySelector('.el-card[data-type="gallery3"]').click();
      const el = state.els[0];
      const vals = Object.values(el.mediaSwap || {});
      const exported = JSON.parse(projectJson()).pages[0].els[0];
      const markup = SD.elMarkup(el);
      return {
        mapCount: vals.length,
        distinct: new Set(vals).size,
        onlyMine: vals.every((v) => v === RED || v === BLUE),
        picsumHtml: /picsum\.photos/.test(document.querySelector('.cel-content').innerHTML),
        imgs: [...document.querySelectorAll('.cel-content img')].map((n) => n.getAttribute('src')),
        hrefs: [...document.querySelectorAll('.cel-content a')].map((n) => n.getAttribute('href')),
        savedSwap: !!exported.mediaSwap && Object.keys(exported.mediaSwap).length === vals.length,
        markupOk: !/picsum\.photos/.test(markup) && /data:image\/svg\+xml/.test(markup)
      };
    }, { RED, BLUE });

    expect(out.mapCount).toBeGreaterThanOrEqual(3);
    expect(out.distinct).toBe(2);
    expect(out.onlyMine).toBe(true);
    expect(out.picsumHtml).toBe(false);
    expect(out.imgs.length).toBeGreaterThanOrEqual(3);
    expect(out.imgs.every((s) => s === RED || s === BLUE)).toBe(true);
    expect(out.hrefs.every((s) => s === RED || s === BLUE)).toBe(true);
    expect(out.savedSwap).toBe(true);
    expect(out.markupOk).toBe(true);
  });

  test('with no pictures in Assets the element still inserts and says where to add them', async ({ page }) => {
    await page.locator('#insUseMedia').check();
    const out = await page.evaluate(() => {
      addEl('img', {});
      const el = state.els[0];
      return { src: el.src, toast: document.getElementById('toastMsg').textContent, swap: !!el.mediaSwap };
    });
    expect(out.src).toContain('picsum.photos');
    expect(out.swap).toBe(false);
    expect(out.toast).toContain('Assets tab');
  });
});
