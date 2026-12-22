const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;

test.describe('Clean, minimal export', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
    await page.evaluate(() => {
      addEl('h2', { text: 'Clean export' });
      addEl('p', { text: 'A short page.' });
      save(true);
      commit();
    });
  });

  test('clean code is on by default and the ZIP stores fonts once, in a folder', async ({ page }) => {
    const out = await page.evaluate(() => {
      const files = exportZipFiles();
      const pageFile = files.find((f) => f.name === 'index.html');
      const cssFiles = files.filter((f) => f.name === 'styles.css');
      const style = (pageFile.text.match(/<style>([\s\S]*?)<\/style>/) || ['', ''])[1];
      const fonts = files.filter((f) => /^fonts\//.test(f.name)).map((f) => ({
        name: f.name,
        size: f.bytes ? f.bytes.length : 0,
        isBytes: f.bytes instanceof Uint8Array
      }));
      const zip = zipStore(files);
      return {
        on: optimiseOn(),
        min: prefs.expMin,
        checked: document.getElementById('optMin').checked,
        names: files.map((f) => f.name),
        htmlLen: pageFile.text.length,
        fonts,
        cssFiles: cssFiles.length,
        hasDataFont: pageFile.text.includes('data:font/woff2'),
        hasFontUrl: /@font-face\{[^}]*url\(fonts\/[a-z-]+\.woff2\)/.test(pageFile.text),
        hasDataE: pageFile.text.includes('data-e="'),
        hasWfId: pageFile.text.includes('data-wf-id="e1"'),
        emptyStyle: pageFile.text.includes('style=""'),
        styleLen: style.length,
        styleComment: style.includes('/*'),
        styleNewline: /\n/.test(style),
        zipOk: zip instanceof Uint8Array && zip.length > 10000 && zip[0] === 0x50 && zip[1] === 0x4b
      };
    });
    expect(out.on).toBe(true);
    expect(out.min).toBe(true);
    expect(out.checked).toBe(true);
    expect(out.names).toContain('robots.txt');
    expect(out.names).toContain('sitemap.xml');
    expect(out.cssFiles).toBe(0);
    expect(out.fonts.length).toBeGreaterThan(0);
    for (const f of out.fonts) {
      expect(f.name).toMatch(/^fonts\/[a-z-]+\.woff2$/);
      expect(f.isBytes).toBe(true);
      expect(f.size).toBeGreaterThan(10000);
    }
    expect(out.hasDataFont).toBe(false);
    expect(out.hasFontUrl).toBe(true);
    expect(out.hasDataE).toBe(false);
    expect(out.hasWfId).toBe(true);
    expect(out.emptyStyle).toBe(false);
    // The page is a few kilobytes, not a 120 KB font bundle.
    expect(out.htmlLen).toBeLessThan(30000);
    expect(out.styleLen).toBeLessThan(20000);
    expect(out.styleComment).toBe(false);
    expect(out.styleNewline).toBe(false);
    expect(out.zipOk).toBe(true);
  });

  test('the single website file keeps its fonts inside the one file', async ({ page }) => {
    const out = await page.evaluate(() => {
      const box = document.getElementById('optSingle');
      box.checked = true;
      try {
        const files = exportZipFiles();
        const page = files.find((f) => f.name === 'index.html');
        return {
          names: files.map((f) => f.name),
          dataFont: page.text.includes('data:font/woff2;base64,'),
          fontFiles: files.filter((f) => f.name.startsWith('fonts/')).length,
          size: page.text.length
        };
      } finally { box.checked = false; }
    });
    expect(out.dataFont).toBe(true);
    expect(out.fontFiles).toBe(0);
    expect(out.names).toContain('index.html');
    expect(out.names.some((n) => n.startsWith('fonts/'))).toBe(false);
    expect(out.size).toBeGreaterThan(30000);
  });

  test('turning clean code off gives the old embedded pages', async ({ page }) => {
    const out = await page.evaluate(() => {
      window.wfExportMin(false);
      try {
        const files = exportZipFiles();
        const page = files.find((f) => f.name === 'index.html');
        return {
          on: optimiseOn(),
          fontFiles: files.filter((f) => f.name.startsWith('fonts/')).length,
          dataFont: page.text.includes('data:font/woff2;base64,'),
          size: page.text.length,
          styleHasNewline: /\n/.test((page.text.match(/<style>([\s\S]*?)<\/style>/) || ['', ''])[1])
        };
      } finally { window.wfExportMin(true); }
    });
    expect(out.on).toBe(false);
    expect(out.fontFiles).toBe(0);
    expect(out.dataFont).toBe(true);
    expect(out.size).toBeGreaterThan(80000);
    expect(out.styleHasNewline).toBe(true);
  });

  test('separate files share the font folder and keep fonts out of the stylesheet', async ({ page }) => {
    const out = await page.evaluate(() => {
      const box = document.getElementById('optSplit');
      box.checked = true;
      try {
        const files = exportZipFiles();
        const css = files.find((f) => f.name === 'styles.css');
        const html = files.find((f) => f.name === 'index.html');
        return {
          names: files.map((f) => f.name),
          cssFonts: css ? (css.text.match(/url\(fonts\//g) || []).length : 0,
          cssData: css ? css.text.includes('data:font/woff2') : null,
          cssLen: css ? css.text.length : 0,
          htmlLinks: html.text.includes('styles.css'),
          htmlDataFont: html.text.includes('data:font/woff2'),
          fontFiles: files.filter((f) => f.name.startsWith('fonts/')).length
        };
      } finally { box.checked = false; }
    });
    expect(out.names).toContain('styles.css');
    expect(out.htmlLinks).toBe(true);
    expect(out.htmlDataFont).toBe(false);
    expect(out.cssData).toBe(false);
    expect(out.cssFonts).toBeGreaterThan(0);
    expect(out.fontFiles).toBeGreaterThan(0);
    expect(out.cssLen).toBeLessThan(30000);
  });

  test('the clean pass removes comments, empty attributes and spare spaces without touching scripts', async ({ page }) => {
    const res = await page.evaluate(() => optimiseDoc(
      '<!DOCTYPE html><html><head><!-- note --><style>/* c */ .a { color : red ; }</style></head>' +
      '<body><div  class="a"   style=""  title="a  b" ><p   class=""  >Hi</p></div>' +
      '<script>var s = \' style="" \'; if (a > b) { x = 1; }</script></body></html>'
    ));
    expect(res).not.toContain('<!--');
    expect(res).not.toContain('/* c */');
    expect(res).toContain('.a{color:red}');
    expect(res).toContain('<div class="a" title="a  b"><p>Hi</p></div>');
    expect(res.split('<script>')[0]).not.toContain('style=""');
    // The inline script keeps its exact text, including a literal style="" and a greater-than sign.
    const script = res.match(/<script>([\s\S]*?)<\/script>/)[1];
    expect(script).toBe('var s = \' style="" \'; if (a > b) { x = 1; }');
  });

  test('the export dialog shows the clean option, the font folder and the smaller size', async ({ page }) => {
    await page.evaluate(() => openModal('m-export'));
    await expect(page.locator('#m-export.open')).toBeVisible();
    await expect(page.locator('#optMin')).toBeChecked();
    await expect(page.locator('#optMin').locator('..')).toContainText('Clean, minimal code');
    await expect(page.locator('#optHost')).not.toBeChecked();
    await expect(page.locator('#optHost').locator('..')).toContainText('Include hosting files');
    await expect(page.locator('#zipPrev')).not.toContainText('vercel.json');
    await page.locator('#optHost').check();
    await expect(page.locator('#zipPrev')).toContainText('vercel.json');
    await page.locator('#optHost').uncheck();
    await expect(page.locator('#zipPrev')).not.toContainText('vercel.json');
    const prev = await page.locator('#zipPrev').textContent();
    expect(prev).toContain('fonts/');
    expect(prev).toContain('index.html');
    const size = await page.locator('#expSize').textContent();
    const kb = parseInt(size, 10);
    expect(kb).toBeGreaterThan(0);
    expect(kb).toBeLessThan(250);
  });
});
