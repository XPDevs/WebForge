const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;

test.describe('Import engine fixes', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
  });

  test('accepts [type, props] pair lists and single pairs, and nested wrappers', async ({ page }) => {
    const r = await page.evaluate(() => {
      const pairs = WFImport.normaliseProject([['h1', { text: 'Hello' }], ['p', { text: 'Body' }]]);
      const pair = WFImport.normaliseProject(['h1', { text: 'Solo' }]);
      const nested = WFImport.normaliseProject({ project: { project: { pages: [{ name: 'Home', slug: 'home', els: [['p', { text: 'Deep' }]] }] } } });
      const site = WFImport.normaliseProject({ project: { site: { pages: [{ name: 'Home', els: [['p', { text: 'S1' }]] }] } } });
      const multi = WFImport.normaliseProject([{ pages: [{ name: 'A', els: [['p', { text: 'First' }]] }] }, { pages: [{ name: 'B', els: [['p', { text: 'Second' }]] }] }]);
      return {
        pairsOk: pairs.ok,
        pairsTypes: pairs.ok ? pairs.project.pages[0].els.map((e) => e.type) : [],
        pairsTexts: pairs.ok ? pairs.project.pages[0].els.map((e) => e.text) : [],
        pairOk: pair.ok,
        pairText: pair.ok ? pair.project.pages[0].els[0].text : '',
        nestedOk: nested.ok,
        siteOk: site.ok,
        multiName: multi.ok ? multi.project.pages[0].name : '',
        multiWarn: multi.ok ? multi.stats.warnings.join(' ') : ''
      };
    });
    expect(r.pairsOk).toBe(true);
    expect(r.pairsTypes).toEqual(['h1', 'p']);
    expect(r.pairsTexts).toEqual(['Hello', 'Body']);
    expect(r.pairOk).toBe(true);
    expect(r.pairText).toBe('Solo');
    expect(r.nestedOk).toBe(true);
    expect(r.siteOk).toBe(true);
    expect(r.multiName).toBe('A');
    expect(r.multiWarn).toContain('2 projects');
  });

  test('HTML wrapped in a project file returns a project and loads it', async ({ page }) => {
    const raw = { html: '<!doctype html><html><head><title>Wrapped page</title></head><body><h1>Wrapped heading</h1><p>Body copy</p></body></html>' };
    const r = await page.evaluate((raw) => {
      const n = WFImport.normaliseProject(raw);
      const loaded = WFImport.loadProject(raw, { mode: 'new' });
      return {
        ok: n.ok,
        hasProject: !!(n.project && n.project.pages),
        pages: n.project ? n.project.pages.length : 0,
        elements: n.stats ? n.stats.elements : -1,
        name: n.project ? n.project.name : '',
        types: n.project ? n.project.pages[0].els.map((e) => e.type) : [],
        loadedOk: loaded.ok,
        stateName: state.name,
        stateTypes: state.els.map((e) => e.type)
      };
    }, raw);
    expect(r.ok).toBe(true);
    expect(r.hasProject).toBe(true);
    expect(r.pages).toBe(1);
    expect(r.elements).toBe(2);
    expect(r.name).toBe('Wrapped page');
    expect(r.types).toEqual(['h1', 'p']);
    expect(r.loadedOk).toBe(true);
    expect(r.stateName).toBe('Wrapped page');
    expect(r.stateTypes).toEqual(['h1', 'p']);
  });

  test('a failed apply is reported as a failed import', async ({ page }) => {
    const r = await page.evaluate(() => {
      const orig = window.applyProject;
      window.applyProject = function () { return false; };
      const project = WFImport.loadProject({ pages: [{ name: 'X', els: [['p', { text: 'Y' }]] }] });
      const html = WFImport.loadHtml([{ name: 'page', text: '<html><body><p>Y</p></body></html>' }]);
      window.applyProject = orig;
      return { projectOk: project.ok, projectError: project.error, htmlOk: html.ok, htmlError: html.error };
    });
    expect(r.projectOk).toBe(false);
    expect(r.projectError).toBeTruthy();
    expect(r.htmlOk).toBe(false);
    expect(r.htmlError).toBeTruthy();
  });

  test('missing props keep block defaults and do not drop blocks', async ({ page }) => {
    const r = await page.evaluate(() => {
      const h1Default = StudioData.elFromTemplate('h1', {}).text;
      const faqDefault = StudioData.elFromTemplate('faqBlock', {}).text;
      const n = WFImport.normaliseProject({ name: 't', els: [['h1', {}], ['faqBlock', {}]] });
      const els = n.ok ? n.project.pages[0].els : [];
      return {
        ok: n.ok,
        count: els.length,
        types: els.map((e) => e.type),
        texts: els.map((e) => e.text),
        h1Default,
        faqDefault
      };
    });
    expect(r.ok).toBe(true);
    expect(r.count).toBe(2);
    expect(r.types).toEqual(['h1', 'faqBlock']);
    expect(r.texts[0]).toBe(r.h1Default);
    expect(r.texts[1]).toBe(r.faqDefault);
  });

  test('prototype names are not treated as known blocks', async ({ page }) => {
    const r = await page.evaluate(() => {
      const n = WFImport.normaliseProject({ els: [
        { type: 'constructor', text: '<p>one</p>' },
        { type: 'toString' },
        { type: '__proto__', text: '<b>two</b>' }
      ] });
      return { ok: n.ok, els: n.ok ? n.project.pages[0].els.map((e) => ({ type: e.type, name: e.name, html: e.html })) : [] };
    });
    expect(r.ok).toBe(true);
    expect(r.els.length).toBe(2);
    for (const el of r.els) {
      expect(el.type).toBe('rawHtml');
      expect(el.name).not.toMatch(/^undefined/);
    }
    expect(r.els.map((e) => e.html).join('')).toContain('one');
    expect(r.els.map((e) => e.html).join('')).toContain('two');
  });

  test('HTML import keeps containers without split and keeps mixed text nodes', async ({ page }) => {
    const html = '<!doctype html><html><body><div class="wrap"><p>Inside wrapper</p></div><div class="mixed">Lead text<p>Second</p></div></body></html>';
    const r = await page.evaluate((html) => {
      const off = WFImport.parseHtml(html, 'split-off', { split: false });
      const on = WFImport.parseHtml(html, 'split-on', { split: true });
      const offHtml = off.page.els.map((e) => e.html || e.text).join('\n');
      return {
        offHasWrap: offHtml.includes('Inside wrapper'),
        offHasMixed: offHtml.includes('Lead text') && offHtml.includes('Second'),
        onTexts: on.page.els.map((e) => (e.text || '').trim())
      };
    }, html);
    expect(r.offHasWrap).toBe(true);
    expect(r.offHasMixed).toBe(true);
    expect(r.onTexts).toEqual(['Inside wrapper', 'Lead text', 'Second']);
  });

  test('internal links are rewritten for hyphenated file names and raw HTML lists', async ({ page }) => {
    const r = await page.evaluate(() => {
      const out = WFImport.loadHtml([
        { name: 'index', text: '<html><body><a href="about-us.html">About us</a><ul><li><a href="about-us.html">Team</a></li></ul></body></html>' },
        { name: 'about-us', text: '<html><body><h1>About</h1></body></html>' }
      ], { mode: 'new' });
      const els = state.pages[0].els;
      return {
        ok: out.ok,
        slugs: state.pages.map((p) => p.slug),
        hrefs: els.filter((e) => e.type === 'link').map((e) => e.href),
        raw: els.filter((e) => e.type === 'rawHtml').map((e) => e.html).join('\n')
      };
    });
    expect(r.ok).toBe(true);
    expect(r.slugs).toEqual(['index', 'aboutus']);
    expect(r.hrefs).toEqual(['#/aboutus']);
    expect(r.raw).toContain('href="#/aboutus"');
    expect(r.raw).not.toContain('about-us.html');
  });

  test('Keep scripts strips event handlers, keeps attributes and keeps body scripts in place', async ({ page }) => {
    const html = '<!doctype html><html><head><title>Scripts</title>' +
      '<script defer src="app.js" onload="evil()"></script>' +
      '<script type="application/ld+json">{"a":1}</script>' +
      '</head><body><h1>Hi</h1><button onclick="alert(1)">Go</button>' +
      '<script type="module">console.log("module ran")</script>' +
      '<form onsubmit="evil()"><input name="q"></form></body></html>';
    const r = await page.evaluate((html) => {
      const on = WFImport.parseHtml(html, 'scripts', { keep: true });
      const off = WFImport.parseHtml(html, 'scripts-off', {});
      const allHtml = on.page.els.map((e) => e.html || e.text || '').join('\n');
      return {
        head: on.page.head,
        els: on.page.els.map((e) => ({ type: e.type, html: e.html || '', text: e.text || '' })),
        allHtml,
        offHead: off.page.head,
        offCount: off.page.els.length,
        offHtml: off.page.els.map((e) => e.html || e.text || '').join('\n')
      };
    }, html);
    expect(r.head).toContain('src="app.js"');
    expect(r.head).toMatch(/defer/);
    expect(r.head).toContain('type="application/ld+json"');
    expect(r.head).toContain('{"a":1}');
    expect(r.head).not.toContain('onload');
    expect(r.head).not.toContain('module ran');
    const types = r.els.map((e) => e.type);
    const buttonAt = types.indexOf('button');
    const scriptAt = types.findIndex((t, i) => t === 'rawHtml' && r.els[i].html.includes('type="module"'));
    expect(buttonAt).toBeGreaterThan(-1);
    expect(scriptAt).toBeGreaterThan(buttonAt);
    expect(r.els[scriptAt].html).toContain('console.log("module ran")');
    expect(r.allHtml).not.toMatch(/onclick|onsubmit|onload/);
    expect(r.offHead).toBe('');
    expect(r.offHtml).not.toMatch(/<script|onclick|onsubmit/);
  });

  test('scopeCss keeps keyframe selector lists and scopes html body chains', async ({ page }) => {
    const r = await page.evaluate(() => ({
      kf: WFImport.scopeCss('@keyframes spin{from,to{opacity:0}50%{opacity:1}}', '#canvas'),
      hb: WFImport.scopeCss('html body .x{color:red} body > .y{color:blue}', '#canvas')
    }));
    expect(r.kf).toContain('from,to{opacity:0}');
    expect(r.kf).toContain('50%{opacity:1}');
    expect(r.kf).not.toContain('#canvas from');
    expect(r.hb).toContain('#canvas .x{color:red}');
    expect(r.hb).toContain('#canvas > .y{color:blue}');
    expect(r.hb).not.toContain('#canvas body');
  });

  test('local stylesheets are imported once and external links stay in head', async ({ page }) => {
    const html = '<html><head>' +
      '<link rel="stylesheet" href="local.css">' +
      '<link rel="stylesheet" href="https://cdn.example/x.css">' +
      '<link rel="stylesheet" href=\'a"b.css\'>' +
      '<style>*{box-sizing:border-box}</style></head><body><p>Hi</p></body></html>';
    const r = await page.evaluate((html) => {
      const p = WFImport.parseHtml(html, 'styles', {});
      return { css: p.page.css, head: p.page.head };
    }, html);
    expect(r.css).toContain('@import url("local.css")');
    expect(r.css).toContain('@import url("a\\"b.css")');
    expect(r.css).not.toContain('cdn.example');
    expect(r.head).toContain('https://cdn.example/x.css');
    expect(r.head).not.toContain('local.css');
    expect(r.head).not.toContain('a&quot;b.css');
  });

  test('malformed resp, rules and theme values are sanitised on import', async ({ page }) => {
    const r = await page.evaluate(() => {
      const n = WFImport.normaliseProject({
        theme: { width: 'oops', radius: 12, evil: 'x' },
        pages: [{ name: 'Home', slug: 'home', els: [
          { type: 'p', text: 'A', resp: { t: true, m: { w: '50', gap: 'bad', hide: 'yes', align: 'center', order: '2' } }, rules: { t: { w: '80', css: 'color:red' } } },
          { type: 'p', text: 'B', rules: true, resp: null }
        ] }]
      });
      const els = n.project.pages[0].els;
      const a = els.find((e) => e.text === 'A');
      const b = els.find((e) => e.text === 'B');
      WFImport.loadProject({ theme: { width: 'oops' }, pages: [{ name: 'Home', slug: 'home', els: [{ type: 'p', text: 'A', resp: { t: true } }] }] }, { mode: 'new' });
      const el = state.pages[0].els[0];
      const beforeResp = el.resp;
      let assignError = null;
      try {
        if (!el.resp || typeof el.resp.t !== 'object') { el.resp = el.resp || {}; el.resp.t = {}; }
        el.resp.t.w = 40;
      } catch (e) { assignError = e.message; }
      return {
        width: n.project.theme.width,
        radius: n.project.theme.radius,
        hasEvil: Object.prototype.hasOwnProperty.call(n.project.theme, 'evil'),
        aResp: a.resp,
        aRules: a.rules,
        bResp: b.resp,
        bRules: b.rules,
        canvasWidth: canvasW(),
        stateResp: beforeResp,
        assignError
      };
    });
    expect(r.width).toBe(1280);
    expect(r.radius).toBe(12);
    expect(r.hasEvil).toBe(false);
    expect(r.aResp).toEqual({ m: { w: 50, align: 'center', order: 2 } });
    expect(r.aRules).toEqual({ t: { w: 80, css: 'color:red' } });
    expect(r.bResp).toBeUndefined();
    expect(r.bRules).toBeUndefined();
    expect(r.canvasWidth).toBe(1280);
    expect(r.stateResp).toBeUndefined();
    expect(r.assignError).toBeNull();
  });

  test('multi-file HTML import keeps non-empty favicon and social image', async ({ page }) => {
    const r = await page.evaluate(() => {
      const res = WFImport.loadHtml([
        { name: 'one', text: '<html><head><link rel="icon" href="fav.ico"><meta property="og:image" content="og.png"><title>One</title></head><body><p>One</p></body></html>' },
        { name: 'two', text: '<html><head><title>Two</title></head><body><p>Two</p></body></html>' }
      ], { mode: 'new' });
      return { ok: res.ok, favicon: state.meta.favicon, og: state.meta.og };
    });
    expect(r.ok).toBe(true);
    expect(r.favicon).toBe('fav.ico');
    expect(r.og).toBe('og.png');
  });

  test('__proto__ keys in imported JSON do not change prototypes', async ({ page }) => {
    const r = await page.evaluate(() => {
      const raw = JSON.parse('{"pages":[{"name":"P","slug":"p","els":[{"type":"p","text":"Hi","__proto__":{"polluted":"yes"}},["p",{"text":"Pair","__proto__":{"pairPolluted":"yes"}}]]}],"meta":{"lang":"en","__proto__":{"x":1}},"theme":{"width":1000,"__proto__":{"y":1}}}');
      const n = WFImport.normaliseProject(raw);
      const els = n.project.pages[0].els;
      return {
        ok: n.ok,
        proto: els.every((el) => Object.getPrototypeOf(el) === Object.prototype),
        polluted: els.some((el) => 'polluted' in el || 'pairPolluted' in el),
        metaProto: Object.prototype.hasOwnProperty.call(Object.prototype, 'x'),
        themeProto: Object.getPrototypeOf(n.project.theme) === Object.prototype,
        width: n.project.theme.width,
        lang: n.project.meta.lang
      };
    });
    expect(r.ok).toBe(true);
    expect(r.proto).toBe(true);
    expect(r.polluted).toBe(false);
    expect(r.metaProto).toBe(false);
    expect(r.themeProto).toBe(true);
    expect(r.width).toBe(1000);
    expect(r.lang).toBe('en');
  });

  test('the import sheet handles a dropped file once and closes cleanly', async ({ page }) => {
    await page.evaluate(() => WFImport.openProject());
    await expect(page.locator('#wfImpSheet')).toHaveAttribute('id', 'wfImpSheet');
    const same = await page.evaluate(async () => {
      window.__sheetRef = document.getElementById('wfImpSheet');
      const dt = new DataTransfer();
      dt.items.add(new File([JSON.stringify({ name: 'Dropped', pages: [{ name: 'Home', slug: 'home', els: [['p', { text: 'Dropped copy' }]] }] })], 'drop.json', { type: 'application/json' }));
      const drop = document.querySelector('#wfImpSheet .imp-drop');
      drop.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
      await new Promise((r) => setTimeout(r, 400));
      return document.getElementById('wfImpSheet') === window.__sheetRef;
    });
    expect(same).toBe(true);
    const text = await page.locator('#wfImpSheet textarea').inputValue();
    expect(text).toContain('Dropped copy');

    await page.keyboard.press('Escape');
    await expect(page.locator('#wfImpSheet')).toHaveCount(0);

    await page.evaluate(() => WFImport.openHtml());
    await expect(page.locator('#wfImpSheet')).toBeVisible();
    await page.locator('#wfImpSheet [data-imp-close]').last().click();
    await expect(page.locator('#wfImpSheet')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await page.evaluate(() => WFImport.openHtml());
    await expect(page.locator('#wfImpSheet')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#wfImpSheet')).toHaveCount(0);
  });
});
