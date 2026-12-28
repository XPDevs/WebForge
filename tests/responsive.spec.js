const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const PAGES = ['/', '/dashboard.html', '/store.html', '/guide.html', '/code-guide.html', '/changelog.html', '/privacy.html', '/terms.html', '/sitemap.html', '/404.html'];
const WIDTHS = [280, 320, 390, 768, 1024, 1440];

test.describe('Responsive layout', () => {
  test('every public page fits every screen width', async ({ page }) => {
    test.setTimeout(180000);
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
    await page.evaluate(() => ensureTemplates());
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

  test('the public headers fit narrow screens with translated labels', async ({ page }) => {
    const langs = ['de', 'fr', 'pl', 'ru', 'ar'];
    const cases = [
      ['/', [280, 320]],
      ['/dashboard.html', [280]],
      ['/guide.html', [280, 1024]],
      ['/code-guide.html', [280, 1024]],
      ['/changelog.html', [280, 1024]]
    ];
    await page.goto('/');
    for (const lang of langs) {
      await page.evaluate((code) => localStorage.setItem('webforge.studio.settings.v1', JSON.stringify({ uiLang: code })), lang);
      for (const [path, widths] of cases) {
        for (const width of widths) {
          await page.setViewportSize({ width, height: 900 });
          await page.goto(path, { waitUntil: 'load' });
          await page.waitForFunction((code) => window.WFi18n && document.documentElement.lang === code, lang);
          await page.evaluate(() => WFi18n.ready());
          await page.evaluate(() => document.fonts.ready);
          const size = await page.evaluate(() => {
            const doc = document.documentElement;
            const header = document.querySelector('.topbar, .doc-top-in');
            const bad = [];
            if (header) {
              for (const el of header.querySelectorAll('*')) {
                if (el.closest('.wf-lang-menu') || el.closest('.doc-nav')) continue;
                const rect = el.getBoundingClientRect();
                if (rect.width > 0 && (rect.left < -0.5 || rect.right > doc.clientWidth + 0.5)) {
                  bad.push((typeof el.className === 'string' ? el.className : el.tagName) + ' ' + Math.round(rect.left) + '..' + Math.round(rect.right));
                }
              }
              const nav = header.querySelector('.doc-nav');
              if (nav) {
                const rect = nav.getBoundingClientRect();
                if (rect.width > 0 && (rect.left < -0.5 || rect.right > doc.clientWidth + 0.5)) {
                  bad.push('doc nav ' + Math.round(rect.left) + '..' + Math.round(rect.right));
                }
              }
            }
            return { over: doc.scrollWidth - doc.clientWidth, width: doc.clientWidth, bad };
          });
          const label = `${path} at ${width}px in ${lang}`;
          expect(size.bad, `${label} header`).toEqual([]);
          expect(size.width, `${label} width`).toBeLessThanOrEqual(width);
          if (path === '/' || (path === '/changelog.html' && width === 280)) {
            expect(size.over, label).toBeLessThanOrEqual(1);
          }
        }
      }
    }
  });

  test('the open language menu fits narrow screens in right to left languages', async ({ page }) => {
    await page.goto('/');
    for (const lang of ['ar', 'he']) {
      await page.evaluate((code) => localStorage.setItem('webforge.studio.settings.v1', JSON.stringify({ uiLang: code })), lang);
      for (const width of [280, 320]) {
        await page.setViewportSize({ width, height: 740 });
        await page.goto('/', { waitUntil: 'load' });
        await page.waitForFunction((code) => window.WFi18n && document.documentElement.lang === code, lang);
        await page.evaluate(() => WFi18n.ready());
        await page.evaluate(() => document.fonts.ready);
        await page.locator('#wfLangBtn').click();
        await expect(page.locator('#wfLangMenu')).toBeVisible();
        const box = await page.locator('#wfLangMenu').boundingBox();
        const label = `language menu at ${width}px in ${lang}`;
        expect(box, label).toBeTruthy();
        expect(box.x, label).toBeGreaterThanOrEqual(-0.5);
        expect(box.x + box.width, label).toBeLessThanOrEqual(width + 0.5);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(over, label).toBeLessThanOrEqual(1);
        await page.keyboard.press('Escape');
        await expect(page.locator('#wfLangMenu')).toBeHidden();
      }
    }
  });
});
