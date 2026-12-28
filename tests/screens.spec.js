const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;

test.describe('Screens across pages and websites', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(() => typeof state !== 'undefined' && state.pages.length >= 1, null, { timeout: 30000 });
  });

  test('the chosen screen stays when you change page', async ({ page }) => {
    await page.evaluate(async () => {
      await ensureTemplates();
      const t = TPL.find((x) => x.pages && x.pages.length > 2) || TPL[0];
      newProjectFromTemplate(t);
    });
    await page.click('#vpGroup [data-vp="t"]');
    await page.selectOption('#pageSelect', { index: 1 });

    const out = await page.evaluate(() => ({
      vp: state.vp,
      width: document.getElementById('canvas').style.width,
      tablet: document.querySelector('#vpGroup [data-vp="t"]').classList.contains('on'),
      label: document.getElementById('vpWidth').textContent
    }));
    expect(out.vp).toBe('t');
    expect(out.width).toBe('834px');
    expect(out.tablet).toBe(true);
    expect(out.label).toBe('834');
  });

  test('a new website puts the screen controls back on desktop', async ({ page }) => {
    await page.click('#vpGroup [data-vp="m"]');
    await page.evaluate(() => newBlankProject());

    const out = await page.evaluate(() => ({
      vp: state.vp,
      width: document.getElementById('canvas').style.width,
      desktop: document.querySelector('#vpGroup [data-vp="d"]').classList.contains('on'),
      mobile: document.querySelector('#vpGroup [data-vp="m"]').classList.contains('on'),
      label: document.getElementById('vpWidth').textContent
    }));
    expect(out.vp).toBe('d');
    expect(out.width).toBe('1280px');
    expect(out.desktop).toBe(true);
    expect(out.mobile).toBe(false);
    expect(out.label).toBe('1280');
  });

  test('the responsive panel can change the screen after a new website', async ({ page }) => {
    await page.evaluate(() => newBlankProject());
    await page.evaluate(() => WFResponsive.open());
    await page.locator('[data-wfr-dev="m"]').first().click();

    const out = await page.evaluate(() => ({
      vp: state.vp,
      width: document.getElementById('canvas').style.width,
      mobile: document.querySelector('#vpGroup [data-vp="m"]').classList.contains('on')
    }));
    expect(out.vp).toBe('m');
    expect(out.width).toBe('390px');
    expect(out.mobile).toBe(true);
  });
});
