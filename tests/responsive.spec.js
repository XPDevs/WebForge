const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const PAGES = ['/', '/dashboard.html', '/store.html', '/guide.html', '/code-guide.html', '/changelog.html', '/privacy.html', '/terms.html', '/sitemap.html', '/404.html'];
const WIDTHS = [280, 320, 390, 768, 1024, 1440];

test.describe('Responsive layout', () => {
  test('every public page fits every screen width', async ({ page }) => {
    for (const path of PAGES) {
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(path, { waitUntil: 'load' });
        await page.evaluate(() => document.fonts.ready);
        const size = await page.evaluate(() => {
          const doc = document.documentElement;
          return { over: doc.scrollWidth - doc.clientWidth, width: doc.clientWidth };
        });
        expect(size.over, `${path} at ${width}px`).toBeLessThanOrEqual(1);
        expect(size.width, `${path} at ${width}px reported width`).toBeLessThanOrEqual(width);
      }
    }
  });

  test('the app header keeps its main button on screen', async ({ page }) => {
    for (const width of [320, 390, 768, 1024, 1280, 1440, 1681, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/studio.html', { waitUntil: 'load' });
      await page.waitForFunction(READY, null, { timeout: 30000 });
      const size = await page.evaluate(() => {
        const button = document.getElementById('saveBtn').getBoundingClientRect();
        const doc = document.documentElement;
        return { right: button.right, width: button.width, over: doc.scrollWidth - doc.clientWidth };
      });
      expect(size.width, `the main button at ${width}px`).toBeGreaterThan(20);
      expect(size.right, `the main button at ${width}px`).toBeLessThanOrEqual(width);
      expect(size.over, `the page at ${width}px`).toBeLessThanOrEqual(1);
    }
  });

  test('exported template pages fit phones and tablets', async ({ page }) => {
    await page.goto('/studio.html?new', { waitUntil: 'load' });
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(() => typeof TPL !== 'undefined' && TPL.length > 0, null, { timeout: 30000 });

    const failures = await page.evaluate(async () => {
      const widths = [320, 390, 768, 1024];
      const names = ['College project', 'Bramble Barn services site'];
      const frame = document.createElement('iframe');
      frame.style.cssText = 'position:fixed;left:-3000px;top:0;border:0;height:900px';
      document.body.appendChild(frame);
      const out = [];
      for (const name of names) {
        const template = TPL.find((item) => item.name === name);
        if (!template) { out.push(`${name}: template missing`); continue; }
        const pages = (Array.isArray(template.pages) && template.pages.length)
          ? template.pages
          : [{ name: 'Home', slug: 'home', els: template.els || [] }];
        applyTemplate(Object.assign({}, template, { pages }));
        const html = buildHtml();
        const doc = frame.contentDocument;
        frame.style.width = '1440px';
        doc.open();
        doc.write(html);
        doc.close();
        await doc.fonts.ready;
        const sections = [...doc.querySelectorAll('.wf-page')];
        for (const section of sections) {
          sections.forEach((item) => item.classList.toggle('on', item === section));
          for (const width of widths) {
            frame.style.width = width + 'px';
            await new Promise((resolve) => setTimeout(resolve, 60));
            const over = doc.documentElement.scrollWidth - doc.documentElement.clientWidth;
            if (over > 1) out.push(`${name} / ${section.dataset.slug} at ${width}px: ${over}px`);
          }
        }
      }
      frame.remove();
      return out;
    });

    expect(failures).toEqual([]);
  });
});
