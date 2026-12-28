const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;

test.describe('Blocks stay inside the page frame', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(() => typeof state !== 'undefined' && state.pages.length >= 1, null, { timeout: 30000 });
  });

  test('a new block fits a page that is narrower than its usual width', async ({ page }) => {
    const out = await page.evaluate(() => {
      const slider = document.getElementById('themeWidth');
      slider.value = '1080';
      slider.dispatchEvent(new Event('input', { bubbles: true }));
      addEl('heroImage', {});
      const el = state.els[0];
      return { cw: canvasW(), w: el.w, x: el.x, right: el.x + el.w };
    });
    expect(out.cw).toBe(1080);
    expect(out.w).toBe(1080);
    expect(out.x).toBe(0);
    expect(out.right).toBeLessThanOrEqual(1080);
  });

  test('changing the content width fits wide blocks to the new page', async ({ page }) => {
    const out = await page.evaluate(() => {
      addEl('heroImage', {});
      const el = state.els[0];
      const before = { w: el.w, x: el.x };
      const slider = document.getElementById('themeWidth');
      slider.value = '1080';
      slider.dispatchEvent(new Event('input', { bubbles: true }));
      const mid = { w: el.w, x: el.x };
      slider.value = '720';
      slider.dispatchEvent(new Event('input', { bubbles: true }));
      return { before, mid, end: { w: el.w, x: el.x, cw: canvasW() } };
    });
    expect(out.before).toEqual({ w: 1180, x: 40 });
    expect(out.mid).toEqual({ w: 1080, x: 0 });
    expect(out.end).toEqual({ w: 720, x: 0, cw: 720 });
  });

  test('the Studio+ content width action fits wide blocks too', async ({ page }) => {
    await page.waitForFunction(() => window.WFPlus && window.WFPlus.features.length > 0, null, { timeout: 30000 });
    const out = await page.evaluate(() => {
      state.pages[0].els = [];
      addEl('heroImage', {});
      const el = state.els[0];
      state.theme.width = 1440; applyTheme(); render();
      window.WFPlus.run('site-width-cycle');
      return { width: state.theme.width, w: el.w, x: el.x };
    });
    expect(out.width).toBe(1080);
    expect(out.w).toBeLessThanOrEqual(1080);
    expect(out.x).toBe(0);
  });

  test('dragging and aligning a block wider than the page keeps it inside', async ({ page }) => {
    const start = await page.evaluate(() => {
      state.pages[0].els = [];
      addEl('sectionIntro', {});
      const el = state.els[0];
      el.w = 1300; el.x = 0; el.y = 40;
      state.theme.width = 1080;
      applyTheme(); render();
      state.snap = false;
      const node = document.querySelector('.cel');
      const r = node.getBoundingClientRect();
      const cv = document.getElementById('canvas').getBoundingClientRect();
      return { sx: r.left + 60, sy: r.top + 20, tx: cv.left + 40, ty: r.top + 140 };
    });
    await page.mouse.move(start.sx, start.sy);
    await page.mouse.down();
    await page.mouse.move(start.tx, start.ty, { steps: 6 });
    await page.mouse.up();
    const dragged = await page.evaluate(() => ({ x: state.els[0].x, y: state.els[0].y }));
    expect(dragged.x).toBe(0);
    expect(dragged.y).toBeGreaterThanOrEqual(0);

    const aligned = await page.evaluate(() => {
      const el = state.els[0];
      el.x = -40; el.y = 40;
      state.sel = el.id; state.multi = [];
      const out = {};
      alignSel('cx'); out.cx = el.x;
      alignSel('r'); out.r = el.x;
      alignSel('l'); out.l = el.x;
      return out;
    });
    expect(aligned).toEqual({ cx: 0, r: 0, l: 0 });
  });

  test('dragging a normal block stops at both page edges', async ({ page }) => {
    await page.evaluate(() => {
      state.pages[0].els = [];
      addEl('container', {});
      const el = state.els[0];
      el.x = 40; el.y = 40;
      state.snap = false;
      render();
    });
    const box = await page.evaluate(() => {
      const r = document.querySelector('.cel').getBoundingClientRect();
      const cv = document.getElementById('canvas').getBoundingClientRect();
      return { sx: r.left + r.width / 2, sy: r.top + 20, left: cv.left - 300, right: cv.right + 300 };
    });
    await page.mouse.move(box.sx, box.sy);
    await page.mouse.down();
    await page.mouse.move(box.left, box.sy + 120, { steps: 6 });
    await page.mouse.up();
    expect(await page.evaluate(() => state.els[0].x)).toBe(0);

    const box2 = await page.evaluate(() => {
      const r = document.querySelector('.cel').getBoundingClientRect();
      return { sx: r.left + r.width / 2, sy: r.top + 20 };
    });
    await page.mouse.move(box2.sx, box2.sy);
    await page.mouse.down();
    await page.mouse.move(box.right, box2.sy + 120, { steps: 6 });
    await page.mouse.up();
    expect(await page.evaluate(() => state.els[0].x)).toBe(1280 - 720);
  });

  test('a template opened from the mobile screen lays out at the desktop width', async ({ page }) => {
    const out = await page.evaluate(async () => {
      await ensureTemplates();
      setViewport('m', true);
      const t = TPL.find((x) => x.els && !x.pages) || TPL[0];
      newProjectFromTemplate(t);
      const els = state.pages[0].els;
      return {
        vp: state.vp,
        width: state.theme.width,
        label: document.getElementById('vpWidth').textContent,
        on: [...document.querySelectorAll('#vpGroup button.on')].map((b) => b.dataset.vp),
        maxW: Math.max(...els.map((e) => e.w)),
        blocks: els.map((e) => ({ w: e.w, x: e.x }))
      };
    });
    expect(out.vp).toBe('d');
    expect(out.on).toEqual(['d']);
    expect(out.label).toBe(String(out.width));
    expect(out.maxW).toBe(out.width);
    for (const b of out.blocks) {
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w).toBeLessThanOrEqual(out.width);
    }
  });
});
