const fs = require('fs');
const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STATE = () => typeof state !== 'undefined' && state.pages.length >= 1;

test.describe('Publishing studio and responsive editor fixes', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STATE, null, { timeout: 30000 });
  });

  test('the site audit treats #/ as home, checks each image and flags bad headings and data-wf-page links', async ({ page }) => {
    const out = await page.evaluate(() => {
      state.name = 'Audit site';
      state.pages[0].title = 'Home';
      state.pages[0].desc = 'Home description';
      state.pages[0].els = [];
      state.els = state.pages[0].els;
      state.els.push(newEl('h3', { text: 'Starts at level three', x: 0, y: 0, w: 900 }));
      state.els.push(newEl('productCard', { text: 'Canvas Tote\nWashed cotton, 38 by 42 centimetres.' }));
      state.els.push(newEl('rawHtml', {
        html: '<a href="#/">Home</a><img src="a.png" alt="Good"><img src="b.png"><a data-wf-page="missing-page" href="x">Missing</a>',
        x: 0, y: 400, w: 900
      }));
      const a = WFPro.audit.data();
      return {
        broken: a.issues.broken.map((b) => b.href),
        alt: a.issues.alt.map((x) => x.el.type),
        heading: a.issues.heading.length
      };
    });
    expect(out.broken).not.toContain('#/');
    expect(out.broken).toContain('#/missing-page');
    expect(out.alt).toEqual(['rawHtml']);
    expect(out.heading).toBe(1);
  });

  test('store products read the current CSV and load correctly from product blocks', async ({ page }) => {
    const before = await page.evaluate(() => {
      state.pages[0].els = [];
      state.els = state.pages[0].els;
      state.els.push(newEl('productCard', { text: 'Canvas Tote\nWashed cotton, 38 by 42 centimetres.', price: 38, src: 'https://example.test/tote.jpg' }));
      state.els.push(newEl('productGrid', { text: 'Wool cap, 32|Field notebook, 18' }));
      state.els.push(newEl('stickyBuyBar', { text: 'Everyday Backpack|$148|Add to cart' }));
      state.meta.pro = { store: { currency: 'GBP', checkout: '', shipping: '', returns: '', csv: 'name,price\nDesk lamp,24\nab"cd,3\n' }, forms: {} };
      return WFPro.store.products().map((p) => ({ name: p.name, price: p.price }));
    });
    expect(before).toEqual([{ name: 'Desk lamp', price: '24' }, { name: 'ab"cd', price: '3' }]);

    await page.evaluate(() => WFPro.store.open());
    await page.locator('#wfproCsvLoad').click();
    const after = await page.evaluate(() => ({
      rows: WFPro.store.products().map((p) => ({ name: p.name, price: p.price, description: p.description })),
      saved: state.meta.pro.store.csv,
      table: document.querySelector('.wfpro-table').textContent
    }));
    expect(after.rows.map((p) => p.name)).toEqual(['Canvas Tote', 'Wool cap', 'Field notebook', 'Everyday Backpack']);
    expect(after.rows[0].price).toBe('38');
    expect(after.rows[0].description).toContain('Washed cotton');
    expect(after.rows[3].price).toBe('148');
    expect(after.saved).toContain('Canvas Tote');
    expect(after.table).toContain('not set');
    expect(after.table).not.toContain('undefined');
  });

  test('new posts take their slug from the title and rebuilt pages are tracked by generatedBy', async ({ page }) => {
    await page.evaluate(() => WFPro.blog.open());
    await page.locator('#wfproNewPost').click();
    await page.locator('[data-post-field="title"]').fill('Hello world');
    const slug = await page.evaluate(() => {
      const c = state.collections.find((x) => x.slug === 'posts');
      const p = c.items[c.items.length - 1];
      return { postSlug: p.slug, input: document.querySelector('[data-post-field="slug"]').value };
    });
    expect(slug.postSlug).toBe('hello-world');
    expect(slug.input).toBe('hello-world');

    const built = await page.evaluate(() => {
      const c = state.collections.find((x) => x.slug === 'posts');
      c.items = [{
        id: 'post-a', title: 'First', slug: 'first', date: '2026-12-01', excerpt: 'Ex', body: '<p>Hello <a href="https://example.test" title="a]]>b">link</a></p>',
        image: '', tags: 'News', author: 'A & B', status: 'Published'
      }];
      state.pages = [{ id: 'p1', name: 'Home', slug: 'home', title: 'Home', desc: 'Home page', css: '', head: '', els: [] }];
      state.pageId = 'p1';
      state.els = state.pages[0].els;
      WFPro.blog.rebuild({ force: true });
      const rss = WFPro.blog.rss();
      c.items[0].date = 'not-a-date';
      const badDate = WFPro.blog.rss();
      c.items[0].date = '2026-12-01';
      const index = state.pages.find((p) => p.slug === 'blog');
      return {
        pages: state.pages.map((p) => ({ slug: p.slug, by: p.generatedBy })),
        rss,
        badDate,
        card: index ? index.els.map((e) => e.html || '').join('') : ''
      };
    });
    const article = built.pages.find((p) => p.by === 'wfpro-blog' && p.slug !== 'blog');
    expect(article).toBeTruthy();
    expect(built.pages.find((p) => p.slug === 'blog').by).toBe('wfpro-blog');
    expect(built.pages.find((p) => p.slug === 'home').by).toBeUndefined();
    const cdata = built.rss.match(/<content:encoded><!\[CDATA\[([\s\S]*?)\]\]><\/content:encoded>/);
    expect(cdata).toBeTruthy();
    expect(cdata[1]).toContain('Hello');
    expect(cdata[1]).not.toContain(']]>');
    expect(built.badDate).not.toContain('Invalid Date');
    expect(built.card).toContain('A &amp; B');
    expect(built.card).not.toContain('&amp;amp;');

    const after = await page.evaluate(() => {
      const art = state.pages.find((p) => p.generatedBy === 'wfpro-blog' && p.slug !== 'blog');
      const oldSlug = art.slug;
      art.slug = 'news';
      WFPro.blog.rebuild({ force: true });
      return { oldSlug, slugs: state.pages.map((p) => p.slug) };
    });
    expect(after.slugs).not.toContain('news');
    expect(after.slugs).toContain(after.oldSlug);
    expect(new Set(after.slugs).size).toBe(after.slugs.length);
  });

  test('form blocks include forms whose type does not start with form', async ({ page }) => {
    const types = await page.evaluate(() => {
      state.pages[0].els = [];
      state.els = state.pages[0].els;
      state.els.push(newEl('applicationForm', {}), newEl('quoteRequest', {}), newEl('formContact', {}), newEl('multiStepForm', {}));
      return WFPro.forms.blocks().map((x) => x.el.type).sort();
    });
    expect(types).toEqual(['applicationForm', 'formContact', 'multiStepForm', 'quoteRequest']);
  });

  test('rich text sanitizes stored HTML on open and saves only the renderer allowlist', async ({ page }) => {
    await page.evaluate(() => {
      state.pages[0].els = [];
      state.els = state.pages[0].els;
      const el = newEl('h2', { text: 'Head', rich: '<img src=x onerror="window.__rx=1"><b>Bold</b><a href="java\tscript:alert(1)">Bad</a>' });
      state.els.push(el);
      select(el.id);
      WFPro.rich();
    });
    const open = await page.evaluate(() => ({
      xss: window.__rx || 0,
      html: document.querySelector('#wfproRt').innerHTML
    }));
    expect(open.xss).toBe(0);
    expect(open.html).not.toContain('<img');
    expect(open.html).toContain('<b>Bold</b>');
    expect(open.html).not.toContain('javascript');

    await page.evaluate(() => {
      document.querySelector('#wfproRt').innerHTML = '<h2>Big</h2><p>Text <b>bold</b><img data-evil="1"><a href="java\tscript:alert(1)">Bad</a></p>';
      document.querySelector('#wfproRtSave').click();
    });
    const saved = await page.evaluate(() => state.els[0]);
    expect(saved.rich).toContain('<b>bold</b>');
    expect(saved.rich).not.toMatch(/<(h2|p|img)\b/i);
    expect(saved.rich).not.toContain('javascript');
    expect(saved.rich).not.toContain('\t');
    expect(saved.rich).toContain('href="#"');
    expect(saved.text).toContain('bold');
  });

  test('handoff redirects, headers and markdown come from the project pages and escape pipes', async ({ page }) => {
    await page.evaluate(() => {
      state.pages = [
        { id: 'p1', name: 'Home', slug: 'home', title: 'Home', desc: 'd', css: '', head: '', els: [] },
        { id: 'p2', name: 'About', slug: 'about', title: 'About', desc: 'd', css: '', head: '', els: [] },
        { id: 'p3', name: 'Pricing | Plans', slug: 'pricing-plans', title: 'Pricing', desc: 'd', css: '', head: '', els: [] }
      ];
      state.pageId = 'p1';
      state.els = state.pages[0].els;
      WFPro.open('handoff');
    });
    const [dlR] = await Promise.all([page.waitForEvent('download'), page.locator('#wfproRedirects').click()]);
    const rtext = fs.readFileSync(await dlR.path(), 'utf8');
    expect(rtext).toContain('/ /index.html 200');
    expect(rtext).toContain('/about /about.html 200');
    expect(rtext).toContain('/pricing-plans /pricing-plans.html 200');
    expect(rtext).not.toContain('/store /store.html');

    const [dlH] = await Promise.all([page.waitForEvent('download'), page.locator('#wfproHeaders').click()]);
    const htext = fs.readFileSync(await dlH.path(), 'utf8');
    expect(htext).toContain('X-Frame-Options: SAMEORIGIN');

    const [dlM] = await Promise.all([page.waitForEvent('download'), page.locator('#wfproHandoffMd').click()]);
    const md = fs.readFileSync(await dlM.path(), 'utf8');
    expect(md).toContain('| Pricing \\| Plans |');
  });

  test('responsive preview scopes every font selector and keeps one store', async ({ page }) => {
    await page.evaluate(() => {
      state.pages[0].els = [];
      state.els = state.pages[0].els;
      state.els.push(newEl('button', { text: 'Go' }));
    });
    await page.click('#vpGroup [data-vp="t"]');
    const out = await page.evaluate(() => {
      const el = state.els[0];
      WFResponsive.setRule(el, 't', 'fs', 30);
      const css = document.getElementById('wfRespPreview').textContent;
      const stored = { rules: el.rules, resp: JSON.parse(JSON.stringify(el.resp)) };
      delete el.resp.t.fs;
      const afterClear = WFResponsive.getRules(el).t.fs;
      const legacy = { id: 'e-legacy', type: 'p', x: 0, y: 0, w: 300, rules: { t: { w: 40, gap: 10 } }, resp: {} };
      state.els.push(legacy);
      const migrated = { rules: WFResponsive.getRules(legacy).t, rulesGone: legacy.rules === undefined, resp: legacy.resp.t };
      const bad1 = WFResponsive.setRule(el, 'x', 'w', 50);
      const bad2 = WFResponsive.setRule(el, 't', 'bogus', 1);
      return { css, stored, afterClear, migrated, bad1, bad2 };
    });
    expect(out.css).toMatch(/^#canvas .*\[data-wf-box\]\{font-size:30px!important\}/);
    expect(out.css).toContain('{font-size:30px!important}');
    expect(out.stored.rules).toBeUndefined();
    expect(out.stored.resp.t.fs).toBe(30);
    expect(out.afterClear).toBeUndefined();
    expect(out.migrated.rules).toEqual({ w: 40, gap: 10 });
    expect(out.migrated.rulesGone).toBe(true);
    expect(out.migrated.resp).toEqual({ w: 40, gap: 10 });
    expect(out.bad1).toBe(false);
    expect(out.bad2).toBe(false);
  });

  test('CSS-only device overrides are counted and shown in the responsive panel', async ({ page }) => {
    await page.evaluate(() => {
      state.pages[0].els = [];
      state.els = state.pages[0].els;
      const el = newEl('p', { text: 'Note' });
      el.resp = { t: { css: 'color:red' } };
      state.els.push(el);
      select(el.id);
    });
    await page.click('#vpGroup [data-vp="t"]');
    const summary = await page.evaluate(() => {
      const out = { summary: WFResponsive.pageSummary(), css: WFResponsive.getRules().t.css };
      WFResponsive.open();
      return out;
    });
    expect(summary.summary.t).toBe(1);
    expect(summary.css).toBe('color:red');
    await expect(page.locator('.wfr-sel-count')).toHaveText('1 override');
    await expect(page.locator('[data-wfr-act="reset-page"]')).toHaveCount(1);
  });

  test('Alt R works with the macOS key value, the panel button exists and closing returns focus', async ({ page }) => {
    await expect(page.locator('#wfRespBtn')).toHaveCount(1);
    const out = await page.evaluate(() => {
      const btn = document.createElement('button');
      btn.id = 'focusOrigin';
      btn.textContent = 'Origin';
      document.body.appendChild(btn);
      btn.focus();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: '®', code: 'KeyR', altKey: true, bubbles: true }));
      const opened = !document.getElementById('wfRespOverlay').hidden;
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      return { opened, closed: document.getElementById('wfRespOverlay').hidden, focus: document.activeElement && document.activeElement.id };
    });
    expect(out.opened).toBe(true);
    expect(out.closed).toBe(true);
    expect(out.focus).toBe('focusOrigin');
  });

  test('reset from the style inspector clears every selected block', async ({ page }) => {
    await page.evaluate(() => {
      state.pages[0].els = [];
      state.els = state.pages[0].els;
      const a = newEl('p', { text: 'A' });
      const b = newEl('p', { text: 'B' });
      state.els.push(a, b);
      a.resp = { t: { w: 50 } };
      b.resp = { t: { w: 60 } };
      select(a.id);
      select(b.id, true);
    });
    await page.click('#vpGroup [data-vp="t"]');
    await page.evaluate(() => {
      const b = document.createElement('button');
      b.dataset.act = 'resetdev';
      document.body.appendChild(b);
      b.click();
    });
    const left = await page.evaluate(() => state.els.map((e) => (e.resp && e.resp.t) ? e.resp.t.w : undefined));
    expect(left).toEqual([undefined, undefined]);
  });
});
