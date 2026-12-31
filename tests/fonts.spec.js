const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;
const FONT_FILES = [
  'inter.woff2',
  'bricolage-grotesque.woff2',
  'jetbrains-mono.woff2',
  'plus-jakarta-sans.woff2',
  'dm-sans.woff2',
  'space-grotesk.woff2',
  'playfair-display.woff2',
  'lora.woff2',
  'oswald.woff2'
];

async function boot(page) {
  await page.goto('/studio.html?new');
  await page.waitForFunction(READY, null, { timeout: 30000 });
  await page.waitForFunction(STUDIO, null, { timeout: 30000 });
}

test.describe('Bundled and uploaded fonts', () => {
  test('bundled fonts load from assets/fonts and exports include only the fonts in use', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const loaderSource = fs.readFileSync(path.join(__dirname, '..', 'js', 'studio-fonts.js'), 'utf8');
    expect(loaderSource.length).toBeLessThan(20000);
    expect(loaderSource).not.toMatch(/data:font\/[a-z0-9+-]+;base64,[A-Za-z0-9+/]{500,}/);

    await boot(page);
    const loaded = await page.evaluate(async () => {
      const calls = [];
      const originalFetch = window.fetch;
      window.fetch = function (url, options) {
        calls.push(String(url));
        return originalFetch.call(this, url, options);
      };
      window.WFFontData = {};
      await window.WFFonts.loadBuiltins();
      window.fetch = originalFetch;
      return {
        calls,
        keys: Object.keys(window.WFFontData || {}).sort(),
        playfairMagic: String.fromCharCode.apply(null, fontBytes('playfair').slice(0, 4)),
        sizes: Object.fromEntries(Object.entries(window.WFFontData || {}).map(([k, v]) => [k, v.length])),
        fontSelectOptions: Array.from(document.querySelectorAll('#setHeadFont option')).map((o) => o.textContent)
      };
    });
    const requested = loaded.calls.filter((url) => url.includes('assets/fonts/')).map((url) => url.split('/').pop()).sort();
    expect(requested).toEqual([...FONT_FILES].sort());
    expect(loaded.keys).toEqual(['bricolage', 'dmsans', 'inter', 'jakarta', 'lora', 'mono', 'oswald', 'playfair', 'spacegrotesk']);
    for (const key of loaded.keys) expect(loaded.sizes[key]).toBeGreaterThan(10000);
    expect(loaded.playfairMagic).toBe('wOF2');
    expect(loaded.fontSelectOptions).toEqual(expect.arrayContaining(['Plus Jakarta Sans', 'DM Sans', 'Space Grotesk', 'Playfair Display', 'Lora', 'Oswald']));

    await page.evaluate(() => {
      state.theme.head = "'Playfair Display',Georgia,serif";
      state.theme.body = "'DM Sans',system-ui,sans-serif";
      addEl('h1', { text: 'Heading sample' });
      addEl('p', { text: 'Body sample text' });
      applyTheme();
      render();
      save(true);
      commit();
    });

    const out = await page.evaluate(() => {
      const zip = exportZipFiles();
      const fonts = zip.filter((f) => /^fonts\//.test(f.name)).map((f) => ({
        name: f.name,
        size: f.bytes ? f.bytes.length : 0,
        magic: f.bytes ? String.fromCharCode.apply(null, f.bytes.slice(0, 4)) : ''
      }));
      const single = buildHtml();
      const folder = buildPageDoc(curPage(), 'files');
      return {
        fonts,
        singleDataFonts: (single.match(/data:font\/woff2;base64,/g) || []).length,
        singlePlayfair: single.includes("@font-face{font-family:'Playfair Display'"),
        singleDmSans: single.includes("@font-face{font-family:'DM Sans'"),
        singleInter: single.includes("@font-face{font-family:'Inter'"),
        folderPlayfair: folder.includes('fonts/playfair-display.woff2'),
        folderDmSans: folder.includes('fonts/dm-sans.woff2')
      };
    });
    expect(out.fonts.map((f) => f.name).sort()).toEqual(['fonts/dm-sans.woff2', 'fonts/playfair-display.woff2']);
    for (const f of out.fonts) {
      expect(f.size).toBeGreaterThan(10000);
      expect(f.magic).toBe('wOF2');
    }
    expect(out.singleDataFonts).toBe(2);
    expect(out.singlePlayfair).toBe(true);
    expect(out.singleDmSans).toBe(true);
    expect(out.singleInter).toBe(false);
    expect(out.folderPlayfair).toBe(true);
    expect(out.folderDmSans).toBe(true);
    expect(errors).toEqual([]);
  });

  test('a custom font joins the font menus, stays after reload and is included in exports', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const fontBuffer = fs.readFileSync(path.join(__dirname, '..', 'assets', 'fonts', 'lora.woff2'));
    await boot(page);

    await page.evaluate(() => openSettings('site'));
    await expect(page.locator('#setFontUpload')).toBeVisible();
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.locator('#setFontUpload').click()
    ]);
    await chooser.setFiles({ name: 'Studio Test.woff2', mimeType: 'font/woff2', buffer: fontBuffer });

    await expect.poll(() => page.evaluate(() => (window.WFCustomFonts || []).length)).toBe(1);
    await expect.poll(() => page.evaluate(async () => (await dbAll('assets')).some((a) => a.fontFamily === 'Studio Test'))).toBe(true);

    const info = await page.evaluate(() => {
      const f = window.WFCustomFonts[0];
      const asset = assetsCache.find((a) => a.fontFamily === 'Studio Test');
      const item = Array.from(document.querySelectorAll('#libList .lib-item')).find((el) => el.textContent.includes('Studio Test'));
      const face = (document.getElementById('wfCustomFonts') || {}).textContent || '';
      return {
        family: f.family,
        file: f.file,
        assetType: asset.type,
        libraryText: item ? item.textContent.replace(/\s+/g, ' ').trim() : '',
        insertButtons: item ? item.querySelectorAll('[data-ains]').length : -1,
        faceHasFont: face.includes("font-family:'Studio Test'"),
        bodyOption: Array.from(document.querySelectorAll('#setBodyFont option')).find((o) => o.textContent === 'Studio Test')?.value || '',
        inspectorHasFont: SECTIONS.find((s) => s.t === 'Typography').f.find((f) => f.k === 'ff').opts().some((o) => o[1] === 'Studio Test')
      };
    });
    expect(info.family).toBe('Studio Test');
    expect(info.file).toBe('custom-studio-test.woff2');
    expect(info.assetType).toBe('font/woff2');
    expect(info.libraryText).toContain('Font');
    expect(info.insertButtons).toBe(0);
    expect(info.faceHasFont).toBe(true);
    expect(info.bodyOption).toContain('Studio Test');
    expect(info.inspectorHasFont).toBe(true);

    await page.evaluate((bodyFont) => {
      state.theme.head = 'Inter,system-ui,sans-serif';
      state.theme.body = bodyFont;
      addEl('h1', { text: 'Heading sample' });
      addEl('p', { text: 'Body sample text' });
      applyTheme();
      render();
      save(true);
      commit();
    }, info.bodyOption);

    const exported = await page.evaluate(() => {
      const zip = exportZipFiles();
      const fonts = zip.filter((f) => /^fonts\//.test(f.name)).map((f) => ({
        name: f.name,
        size: f.bytes ? f.bytes.length : 0
      }));
      const single = buildHtml();
      const folder = buildPageDoc(curPage(), 'files');
      return {
        fonts,
        singleCustom: single.includes("@font-face{font-family:'Studio Test'"),
        singleDataFonts: (single.match(/data:font\/woff2;base64,/g) || []).length,
        folderCustom: folder.includes('fonts/custom-studio-test.woff2'),
        folderFace: /@font-face\{[^}]*Studio Test[^}]*custom-studio-test\.woff2/.test(folder)
      };
    });
    const custom = exported.fonts.find((f) => f.name === 'fonts/custom-studio-test.woff2');
    expect(custom).toBeTruthy();
    expect(custom.size).toBe(fontBuffer.length);
    expect(exported.singleCustom).toBe(true);
    expect(exported.singleDataFonts).toBe(2);
    expect(exported.folderCustom).toBe(true);
    expect(exported.folderFace).toBe(true);

    await expect.poll(() => page.evaluate(async () => JSON.stringify(await dbAll('projects')))).toContain('Studio Test');
    await page.goto('/studio.html');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });

    const reloaded = await page.evaluate(() => ({
      custom: (window.WFCustomFonts || []).map((f) => f.family),
      bodyOption: Array.from(document.querySelectorAll('#setBodyFont option')).some((o) => o.textContent === 'Studio Test'),
      body: state.theme.body,
      faceHasFont: ((document.getElementById('wfCustomFonts') || {}).textContent || '').includes('Studio Test'),
      singleCustom: buildHtml().includes("@font-face{font-family:'Studio Test'")
    }));
    expect(reloaded.custom).toEqual(['Studio Test']);
    expect(reloaded.bodyOption).toBe(true);
    expect(reloaded.body).toContain('Studio Test');
    expect(reloaded.faceHasFont).toBe(true);
    expect(reloaded.singleCustom).toBe(true);
    expect(errors).toEqual([]);
  });

  test('every bundled font has attribution and a licence file', async () => {
    const fontDir = path.join(__dirname, '..', 'assets', 'fonts');
    const readme = fs.readFileSync(path.join(fontDir, 'README.md'), 'utf8');
    const fonts = [
      ['Inter', 'inter.woff2', 'The Inter Project Authors', 'inter-OFL.txt'],
      ['Bricolage Grotesque', 'bricolage-grotesque.woff2', 'The Bricolage Grotesque Project Authors', 'bricolage-grotesque-OFL.txt'],
      ['JetBrains Mono', 'jetbrains-mono.woff2', 'The JetBrains Mono Project Authors', 'jetbrains-mono-OFL.txt'],
      ['Plus Jakarta Sans', 'plus-jakarta-sans.woff2', 'The Plus Jakarta Sans Project Authors', 'plus-jakarta-sans-OFL.txt'],
      ['DM Sans', 'dm-sans.woff2', 'The DM Sans Project Authors', 'dm-sans-OFL.txt'],
      ['Space Grotesk', 'space-grotesk.woff2', 'The Space Grotesk Project Authors', 'space-grotesk-OFL.txt'],
      ['Playfair Display', 'playfair-display.woff2', 'The Playfair Display Project Authors', 'playfair-display-OFL.txt'],
      ['Lora', 'lora.woff2', 'The Lora Project Authors', 'lora-OFL.txt'],
      ['Oswald', 'oswald.woff2', 'The Oswald Project Authors', 'oswald-OFL.txt']
    ];
    for (const [family, file, holder, licenseFile] of fonts) {
      expect(fs.existsSync(path.join(fontDir, file))).toBe(true);
      expect(readme).toContain(family);
      expect(readme).toContain(file);
      expect(readme).toContain(holder);
      const license = fs.readFileSync(path.join(fontDir, 'licenses', licenseFile), 'utf8');
      expect(license).toContain(holder);
      expect(license).toContain('SIL Open Font License, Version 1.1');
    }
    expect(fs.readFileSync(path.join(fontDir, 'licenses', 'playfair-display-OFL.txt'), 'utf8')).toContain('Reserved Font Name "Playfair Display"');
    expect(fs.readFileSync(path.join(fontDir, 'licenses', 'lora-OFL.txt'), 'utf8')).toContain('Reserved Font Name "Lora"');
  });
});
