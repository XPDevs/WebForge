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

  test('host config files travel in the export folder and follow the page list', async ({ page }) => {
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
      const files = exportZipFiles();
      const get = (name) => files.find((f) => f.name === name).text;
      return {
        names: files.map((f) => f.name),
        vercel: JSON.parse(get('vercel.json')),
        redirects: get('_redirects'),
        headers: get('_headers'),
        toml: get('netlify.toml'),
        readme: get('README.txt'),
        site: buildHtml()
      };
    });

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
});
