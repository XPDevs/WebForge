const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STATE = () => typeof state !== 'undefined' && state.pages.length >= 1;

async function openStudio(page) {
  await page.goto('/studio.html?new');
  await page.waitForFunction(READY, null, { timeout: 30000 });
  await page.waitForFunction(STATE, null, { timeout: 30000 });
}

/* Build a noisy, hard to compress image and add it as an image block. The
   limit is set to half its size so the resize has a clear target. */
async function heavySetup(page) {
  return page.evaluate(() => {
    try { localStorage.removeItem('webforge.imageLimitKb'); } catch (e) {}
    function noise(w, h, seed) {
      var cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      var ctx = cv.getContext('2d');
      var im = ctx.createImageData(w, h);
      var x = seed || 12345;
      for (var i = 0; i < im.data.length; i += 4) {
        x = (x * 1103515245 + 12345) & 0x7fffffff;
        im.data[i] = x & 255;
        im.data[i + 1] = (x >> 8) & 255;
        im.data[i + 2] = (x >> 16) & 255;
        im.data[i + 3] = 255;
      }
      ctx.putImageData(im, 0, 0);
      var url = cv.toDataURL('image/webp', 0.92);
      if (!/^data:image\/webp/i.test(url)) url = cv.toDataURL('image/png');
      return url;
    }
    var src = noise(720, 520, 4242);
    var bytes = WFImageWeight.dataBytes(src);
    var limit = Math.max(20, Math.min(5000, Math.round(bytes / 1024 / 2)));
    WFImageWeight.setLimitKb(limit);
    addEl('img', { src: src, alt: 'Noisy photo', name: 'Hero photo' });
    return { elId: state.els[0].id, bytes: bytes, limit: limit };
  });
}

test.describe('Image weight warnings', () => {
  test('the Weight tab warns about a heavy image and resizes it under the limit', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await openStudio(page);
    const info = await heavySetup(page);
    expect(info.bytes).toBeGreaterThan(info.limit * 1024);
    await page.evaluate(() => {
      var el = state.els[0];
      persistAsset({ id: 'a-heavy', name: 'hero.webp', type: 'image/webp', size: WFImageWeight.dataBytes(el.src), data: el.src, hash: hashStr(el.src), created: Date.now() });
    });

    await page.click('#wfWeightTab');
    await expect(page.locator('#pane-weight')).toBeVisible();
    await expect(page.locator('#wImgLimit')).toHaveValue(String(info.limit));
    await expect(page.locator('#wHeavy')).toContainText('Hero photo');
    await expect(page.locator('#wHeavy')).toContainText('above ' + info.limit + ' KB');
    await expect(page.locator('#wHeavy [data-wresize]')).toHaveCount(1);

    await page.locator('#wHeavy [data-wresize]').click();
    await expect.poll(
      () => page.evaluate((id) => WFImageWeight.dataBytes(state.els.find((e) => e.id === id).src), info.elId),
      { timeout: 20000 }
    ).toBeLessThanOrEqual(info.limit * 1024);
    await expect(page.locator('#wHeavy')).toContainText('No image is above ' + info.limit + ' KB.');

    const asset = await page.evaluate(() => {
      var a = assetsCache.find((x) => x.id === 'a-heavy');
      return { size: a.size, same: a.data === state.els[0].src, variants: a.variants };
    });
    expect(asset.size).toBeLessThanOrEqual(info.limit * 1024);
    expect(asset.same).toBe(true);
    expect(asset.variants).toBeUndefined();

    await page.locator('#wImgLimit').fill('480');
    await page.locator('#wImgLimit').dispatchEvent('change');
    const changed = await page.evaluate(() => ({
      limit: WFImageWeight.limitKb(),
      stored: localStorage.getItem('webforge.imageLimitKb'),
      text: document.getElementById('wHeavy').textContent
    }));
    expect(changed.limit).toBe(480);
    expect(changed.stored).toBe('480');
    expect(changed.text).toContain('No image is above 480 KB.');
    expect(errors).toEqual([]);
  });

  test('the site audit flags a heavy image and resizes it from the report', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await openStudio(page);
    const info = await heavySetup(page);

    const before = await page.evaluate(() => {
      var a = WFPro.audit.data();
      return { heavy: a.issues.heavyImages.length, limit: a.imageLimitKb, md: WFPro.audit.markdown(a) };
    });
    expect(before.heavy).toBe(1);
    expect(before.limit).toBe(info.limit);
    expect(before.md).toContain('Images above ' + info.limit + ' KB, 1');

    await page.evaluate(() => WFPro.audit.open());
    await expect(page.locator('#wfproAudit.open')).toBeVisible();
    await expect(page.locator('#wfproAudit')).toContainText('above the ' + info.limit + ' KB limit');
    await expect(page.locator('#wfproAudit [data-pro-resize]')).toHaveCount(1);

    await page.locator('#wfproAudit [data-pro-resize]').click();
    await expect.poll(
      () => page.evaluate((id) => WFImageWeight.dataBytes(state.els.find((e) => e.id === id).src), info.elId),
      { timeout: 20000 }
    ).toBeLessThanOrEqual(info.limit * 1024);
    await expect(page.locator('#wfproAudit.open')).toBeVisible();
    await expect(page.locator('#wfproAudit')).toContainText('No image is above the ' + info.limit + ' KB limit.');
    expect(await page.evaluate(() => WFPro.audit.data().issues.heavyImages.length)).toBe(0);
    expect(errors).toEqual([]);
  });

  test('a light image gets no warning and the limit is clamped to a sensible range', async ({ page }) => {
    await openStudio(page);
    const out = await page.evaluate(() => {
      WFImageWeight.setLimitKb(5);
      var low = WFImageWeight.limitKb();
      WFImageWeight.setLimitKb(99999);
      var high = WFImageWeight.limitKb();
      WFImageWeight.setLimitKb(300);
      var cv = document.createElement('canvas');
      cv.width = 40;
      cv.height = 40;
      var ctx = cv.getContext('2d');
      ctx.fillStyle = '#2f5bea';
      ctx.fillRect(0, 0, 40, 40);
      var src = cv.toDataURL('image/webp', 0.8);
      if (!/^data:image\/webp/i.test(src)) src = cv.toDataURL('image/png');
      addEl('img', { src: src, alt: 'Small picture' });
      return {
        low: low,
        high: high,
        bytes: WFImageWeight.dataBytes(src),
        heavy: WFImageWeight.heavyImages().length,
        audit: WFPro.audit.data().issues.heavyImages.length
      };
    });
    expect(out.low).toBe(20);
    expect(out.high).toBe(5000);
    expect(out.bytes).toBeLessThan(300 * 1024);
    expect(out.heavy).toBe(0);
    expect(out.audit).toBe(0);
    await page.click('#wfWeightTab');
    await expect(page.locator('#wHeavy')).toContainText('No image is above 300 KB.');
  });
});
