const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;

async function boot(page) {
  await page.goto('/studio.html?new');
  await page.waitForFunction(READY, null, { timeout: 30000 });
  await page.waitForFunction(STUDIO, null, { timeout: 30000 });
}

test.describe('Lean export and host files', () => {
  test('a simple page carries no unused script or CSS and only the fonts it sets', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await boot(page);

    const out = await page.evaluate(() => {
      addEl('p', { text: 'Only a paragraph.' });
      save(true);
      commit();
      const files = exportZipFiles();
      const html = files.find((f) => f.name === 'index.html').text;
      const site = buildHtml();
      const style = (html.match(/<style>([\s\S]*?)<\/style>/) || ['', ''])[1];
      return {
        names: files.map((f) => f.name),
        fonts: files.filter((f) => /^fonts\//.test(f.name)).map((f) => f.name),
        html,
        site,
        style
      };
    });

    expect(out.names).toContain('index.html');
    expect(out.names).not.toContain('vercel.json');
    expect(out.fonts).toEqual(['fonts/inter.woff2']);
    expect(out.html).not.toMatch(/@font-face\{[^}]*Bricolage/);
    expect(out.site).not.toMatch(/@font-face\{[^}]*Bricolage/);
    expect(out.site).toContain("font-family:'Inter'");
    expect(out.html).not.toContain('<script>');
    expect(out.html).not.toContain('cartSetup');
    expect(out.html).not.toContain('data-wf-nav');
    expect(out.style).not.toContain('.wf-carousel');
    expect(out.style).not.toContain('.wf-cart');
    expect(out.style).not.toContain('.wf-nav');
    expect(out.style).not.toContain('.wf-search');
    expect(out.style).not.toContain('wf-invalid');
    expect(out.style).not.toContain('data-wf-item');
    expect(out.style).not.toContain('.page.flow');
    expect(out.style.length).toBeLessThan(4000);
    expect(errors).toEqual([]);
  });

  test('a page with one image has no fonts, no script and only image CSS', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await boot(page);
    const out = await page.evaluate(() => {
      addEl('img', { src: 'https://example.com/one.jpg', alt: 'One photo' });
      save(true);
      commit();
      const files = exportZipFiles();
      const html = files.find((f) => f.name === 'index.html').text;
      const style = (html.match(/<style>([\s\S]*?)<\/style>/) || ['', ''])[1];
      const site = buildHtml();
      return {
        names: files.map((f) => f.name),
        fonts: files.filter((f) => /^fonts\//.test(f.name)).map((f) => f.name),
        html,
        style,
        site
      };
    });

    expect(out.names).not.toContain('vercel.json');
    expect(out.names).not.toContain('netlify.toml');
    expect(out.fonts).toEqual([]);
    expect(out.html).not.toContain('@font-face');
    expect(out.html).not.toContain('fonts.googleapis.com');
    expect(out.html).not.toContain('<script>');
    expect(out.site).not.toContain('@font-face');
    expect(out.site).not.toContain('data:font/woff2');
    expect(out.site).not.toContain('fonts.googleapis.com');
    expect(out.style).toContain('.wfc .media');
    expect(out.style).toContain('.wfc .media img');
    expect(out.style).not.toContain('.nobg');
    expect(out.style).not.toContain('.wfc p');
    expect(out.style).not.toContain('.wfc a');
    expect(out.style).not.toContain('--wf-head');
    expect(out.style.length).toBeLessThan(2500);
    expect(out.site.length).toBeLessThan(4000);
    expect(errors).toEqual([]);
  });

  test('a button keeps its own rules without the unused button variants', async ({ page }) => {
    await boot(page);
    const style = await page.evaluate(() => {
      addEl('button', { text: 'Go', href: '#' });
      save(true);
      commit();
      const html = buildHtml();
      return (html.match(/<style>([\s\S]*?)<\/style>/) || ['', ''])[1];
    });
    expect(style).toContain('.wfc .btn{');
    expect(style).not.toContain('.btn.ghost');
    expect(style).not.toContain('.btn.dark');
    expect(style).not.toContain('.btn.sm');
    expect(style).not.toContain('.btn.wide');
    expect(style).not.toContain('.btn.primary');
    expect(style).not.toContain('.wf-page .card');
  });

  test('a carousel keeps its own feature and drops the other scripts and rules', async ({ page }) => {
    await boot(page);
    const out = await page.evaluate(() => {
      addEl('carousel', {});
      save(true);
      commit();
      const html = buildHtml();
      const style = (html.match(/<style>([\s\S]*?)<\/style>/) || ['', ''])[1];
      return {
        hasCarousel: html.includes('wf-carousel'),
        hasCarouselScript: html.includes('/* Carousel */'),
        hasCart: html.includes('cartSetup') || html.includes('wf-cart-drawer'),
        hasNav: html.includes('Mobile navigation'),
        hasSearch: html.includes('Site search'),
        styleHasCarousel: style.includes('.wf-carousel'),
        styleHasTabs: style.includes('.wf-tabs'),
        styleHasInvalid: style.includes('wf-invalid')
      };
    });
    expect(out.hasCarousel).toBe(true);
    expect(out.hasCarouselScript).toBe(true);
    expect(out.styleHasCarousel).toBe(true);
    expect(out.hasCart).toBe(false);
    expect(out.hasNav).toBe(false);
    expect(out.hasSearch).toBe(false);
    expect(out.styleHasTabs).toBe(false);
    expect(out.styleHasInvalid).toBe(false);
  });

  test('separate files share one script with every page feature and no router', async ({ page }) => {
    await boot(page);
    const out = await page.evaluate(() => {
      addEl('carousel', {});
      save(true);
      commit();
      const about = newPage('About', 'about');
      state.pages.push(about);
      state.pageId = about.id;
      state.sel = null;
      render();
      renderLayers();
      renderPages();
      addEl('navbarLight', {});
      save(true);
      commit();
      const splitBox = document.getElementById('optSplit');
      const readme = document.getElementById('optReadme');
      const project = document.getElementById('optProject');
      const was = [splitBox.checked, readme.checked, project.checked];
      splitBox.checked = true;
      readme.checked = false;
      project.checked = false;
      try {
        const files = exportZipFiles();
        const get = (name) => (files.find((f) => f.name === name) || {}).text || '';
        return {
          names: files.map((f) => f.name),
          js: get('script.js'),
          css: get('styles.css'),
          index: get('index.html'),
          about: get('about.html')
        };
      } finally {
        splitBox.checked = was[0];
        readme.checked = was[1];
        project.checked = was[2];
      }
    });
    expect(out.names).toEqual(expect.arrayContaining(['index.html', 'about.html', 'styles.css', 'script.js']));
    expect(out.index).toContain('href="styles.css"');
    expect(out.index).toContain('src="script.js"');
    expect(out.about).toContain('src="script.js"');
    expect(out.js).toContain('/* Carousel */');
    expect(out.js).toContain('/* Mobile navigation */');
    expect(out.js).not.toContain('/* Cart */');
    expect(out.js).not.toContain('location.hash');
    expect(out.css).toContain('.wf-carousel');
    expect(out.css).toContain('.wf-nav');
    expect(out.css).not.toContain('.btn.ghost');
    expect(out.index).not.toContain('data:font/woff2');
  });

  test('custom head CSS keeps the fonts and theme tokens it uses', async ({ page }) => {
    await boot(page);
    const out = await page.evaluate(() => {
      addEl('p', { text: 'Custom head copy.' });
      state.meta.head = '<style>.x{font-family:"Bricolage Grotesque";color:var(--wf-tint)}</style>';
      state.pages[0].head = '<style>.y{border-color:var(--wf-ac)}</style>';
      save(true);
      commit();
      const files = exportZipFiles();
      const html = files.find((f) => f.name === 'index.html').text;
      const site = buildHtml();
      const siteStyle = (site.match(/<style>([\s\S]*?)<\/style>/) || ['', ''])[1];
      return {
        fonts: files.filter((f) => /^fonts\//.test(f.name)).map((f) => f.name),
        htmlHasHead: html.includes('.x{font-family:"Bricolage Grotesque";color:var(--wf-tint)}') && html.includes('.y{border-color:var(--wf-ac)}'),
        hasFace: html.includes("font-family:'Bricolage Grotesque'"),
        root: (siteStyle.match(/:root\{([^}]*)\}/) || ['', ''])[1]
      };
    });
    expect(out.fonts).toContain('fonts/bricolage-grotesque.woff2');
    expect(out.htmlHasHead).toBe(true);
    expect(out.hasFace).toBe(true);
    expect(out.root).toContain('--wf-tint');
    expect(out.root).toContain('--wf-ac');
  });

  test('separate files list the font folder in the preview and output', async ({ page }) => {
    await boot(page);
    const out = await page.evaluate(() => {
      addEl('p', { text: 'Font folder copy.' });
      save(true);
      commit();
      const split = splitExportFiles();
      refreshSplitPreview();
      return {
        names: split.files.map((f) => f.name),
        preview: document.getElementById('splitPrev').textContent
      };
    });
    expect(out.names).toContain('fonts/inter.woff2');
    expect(out.preview).toContain('fonts/inter.woff2');
  });

  test('host config files stay out of the ZIP until the option is on and follow the page list', async ({ page }) => {
    await boot(page);
    const out = await page.evaluate(() => {
      addEl('h2', { text: 'Home' });
      save(true);
      commit();
      const about = newPage('About', 'about');
      state.pages.push(about);
      state.pageId = about.id;
      state.sel = null;
      render();
      renderLayers();
      renderPages();
      commit();
      const off = exportZipFiles().map((f) => f.name);
      const box = document.getElementById('optHost');
      const defaultChecked = box.checked;
      box.checked = true;
      const files = exportZipFiles();
      box.checked = false;
      const get = (name) => files.find((f) => f.name === name).text;
      return {
        off,
        defaultChecked,
        names: files.map((f) => f.name),
        vercel: JSON.parse(get('vercel.json')),
        redirects: get('_redirects'),
        headers: get('_headers'),
        toml: get('netlify.toml'),
        readme: get('README.txt')
      };
    });

    expect(out.defaultChecked).toBe(false);
    for (const name of ['vercel.json', 'netlify.toml', '_redirects', '_headers', '.nojekyll']) {
      expect(out.off).not.toContain(name);
    }
    expect(out.off).toEqual(expect.arrayContaining(['index.html', 'about.html', 'robots.txt', 'sitemap.xml', 'README.txt']));
    expect(out.names).toEqual(expect.arrayContaining([
      'index.html', 'about.html', 'robots.txt', 'sitemap.xml',
      'vercel.json', 'netlify.toml', '_redirects', '_headers', '.nojekyll'
    ]));
    expect(out.vercel.cleanUrls).toBe(true);
    expect(out.vercel.trailingSlash).toBe(false);
    expect(out.redirects).toContain('/ /index.html 200');
    expect(out.redirects).toContain('/index /index.html 200');
    expect(out.redirects).toContain('/about /about.html 200');
    expect(out.headers).toContain('X-Content-Type-Options: nosniff');
    expect(out.headers).toContain('Referrer-Policy: strict-origin-when-cross-origin');
    expect(out.toml).toContain('publish = "."');
    expect(out.readme).toContain('Host files');
  });

  test('host config templates live in the repository export folder', async () => {
    const root = path.join(__dirname, '..');
    for (const name of ['vercel.json', 'netlify.toml', '_redirects', '_headers', '.nojekyll']) {
      expect(fs.existsSync(path.join(root, 'export', name)), name + ' in export').toBe(true);
      expect(fs.existsSync(path.join(root, name)), name + ' stays out of root').toBe(false);
    }
    expect(JSON.parse(fs.readFileSync(path.join(root, 'export', 'vercel.json'), 'utf8')).cleanUrls).toBe(true);
  });
});
