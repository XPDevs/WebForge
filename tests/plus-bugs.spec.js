const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true && window.WFPlus && window.WFPlus.features.length > 100;

async function openStudio(page) {
  await page.goto('/studio.html?new');
  await page.waitForFunction(READY, null, { timeout: 30000 });
  await page.waitForFunction(() => typeof state !== 'undefined' && state.pages.length > 0, null, { timeout: 30000 });
}

test.describe('Studio+ bug fixes', () => {
  test('paused autosave still lets a manual save write the project', async ({ page }) => {
    await openStudio(page);
    const res = await page.evaluate(() => {
      window.WFPlus.run('work-autosave');
      const paused = !!window.__wfPlusAutosavePaused;
      state.name = 'Paused edit';
      save(true);
      const draft = JSON.parse(localStorage.getItem('webforge.studio.v3') || 'null');
      window.WFPlus.run('work-autosave');
      const resumed = !window.__wfPlusAutosavePaused;
      return { paused, resumed, draftName: draft && draft.name };
    });
    expect(res.paused).toBe(true);
    expect(res.draftName).toBe('Paused edit');
    expect(res.resumed).toBe(true);
  });

  test('duplicating a website keeps its virtual code files and gets a new number', async ({ page }) => {
    await openStudio(page);
    const res = await page.evaluate(async () => {
      state.code.files.push({ name: 'about.html', kind: 'html', text: '<h1>About</h1>' });
      save(true);
      await new Promise((r) => setTimeout(r, 400));
      window.WFPlus.run('work-duplicate');
      await new Promise((r) => setTimeout(r, 400));
      const list = projectList();
      const copy = list.find((p) => /copy/.test(p.name));
      return {
        names: list.map((p) => p.name),
        nums: list.map((p) => p.num),
        hasCode: !!(copy && copy.code && copy.code.files && copy.code.files.some((f) => f.name === 'about.html'))
      };
    });
    expect(res.names.length).toBe(2);
    expect(new Set(res.nums).size).toBe(2);
    expect(res.hasCode).toBe(true);
  });

  test('accessibility CSS tools write their marker and do not duplicate rules', async ({ page }) => {
    await openStudio(page);
    const res = await page.evaluate(() => {
      state.meta.css = '';
      window.WFPlus.run('a11y-focus-css');
      window.WFPlus.run('a11y-focus-css');
      const focus = { count: (state.meta.css.match(/\/\* wf-focus \*\//g) || []).length, marker: state.meta.css.includes('/* wf-focus */') };
      state.meta.css = '';
      window.WFPlus.run('a11y-motion');
      window.WFPlus.run('a11y-motion');
      const motion = { count: (state.meta.css.match(/prefers-reduced-motion/g) || []).length, marker: state.meta.css.includes('/* wf-motion */') };
      state.meta.css = '';
      window.WFPlus.run('a11y-skip-link');
      window.WFPlus.run('a11y-skip-link');
      const skipCss = (state.meta.css.match(/wf-skip:focus/g) || []).length;
      const skipLinks = state.els.filter((e) => e.type === 'rawHtml' && String(e.html).includes('wf-skip')).length;
      return { focus, motion, skipCss, skipLinks };
    });
    expect(res.focus.marker).toBe(true);
    expect(res.focus.count).toBeLessThanOrEqual(1);
    expect(res.motion.marker).toBe(true);
    expect(res.motion.count).toBe(1);
    expect(res.skipCss).toBe(1);
    expect(res.skipLinks).toBe(1);
  });

  test('image tools ignore video, audio and iframe blocks', async ({ page }) => {
    await openStudio(page);
    const res = await page.evaluate(() => {
      state.els.length = 0;
      addEl('video', { src: 'https://example.com/a.mp4' });
      addEl('iframe', { src: 'https://example.com/embed' });
      window.WFPlus.run('content-alt-fill');
      window.WFPlus.run('seo-og');
      const altFilled = state.els.map((e) => e.alt || '');
      const og = state.meta.og || '';
      window.download = (n, t) => { window.__dl = { n, t }; };
      window.WFPlus.run('media-list');
      window.WFPlus.run('export-markdown');
      const md = window.__dl && window.__dl.t || '';
      return { altFilled, og, mdImage: md.includes('!['), reportHasVideo: /Video/.test((document.getElementById('wfpRBody') || {}).textContent || '') };
    });
    expect(res.altFilled).toEqual(['', '']);
    expect(res.og).toBe('');
    expect(res.mdImage).toBe(false);
  });

  test('layout and page tools use the site width, not the current screen width', async ({ page }) => {
    await openStudio(page);
    const res = await page.evaluate(async () => {
      state.els.length = 0;
      addEl('p', { text: 'One', x: 0, y: 0, w: 1200 });
      addEl('p', { text: 'Two', x: 0, y: 100, w: 600 });
      setViewport('t', true);
      window.WFPlus.run('layout-arrange-column');
      await new Promise((r) => setTimeout(r, 30));
      const colWidths = state.els.map((e) => e.w);
      state.els.length = 0;
      for (let i = 0; i < 16; i++) addEl('p', { text: 'B' + i, x: 0, y: i * 40, w: 300 });
      window.WFPlus.run('layout-arrange-row');
      document.getElementById('confirmYes').click();
      const overflow = state.els.some((e) => (e.x || 0) + (e.w || 0) > state.theme.width || (e.x || 0) < 0);
      const widths = state.els.map((e) => e.w);
      return { vp: state.vp, colWidths, siteW: state.theme.width, overflow, minW: Math.min.apply(null, widths) };
    });
    expect(res.colWidths).toEqual([1280, 1280]);
    expect(res.overflow).toBe(false);
    expect(res.minW).toBeGreaterThanOrEqual(40);
  });

  test('the exported site script skips hash routes and respects reduced motion', async ({ page }) => {
    await openStudio(page);
    const res = await page.evaluate(() => {
      window.download = (n, t) => { window.__dl = { n, t }; };
      window.WFPlus.run('export-js');
      return window.__dl && window.__dl.t || '';
    });
    expect(res).toContain('prefers-reduced-motion');
    expect(res).toContain('#/');
    expect(res).toMatch(/href\s*===\s*["']#["']/);
  });

  test('pastel theme restores readable ink after a dark theme', async ({ page }) => {
    await openStudio(page);
    const res = await page.evaluate(() => {
      window.WFPlus.run('colour-theme-dark');
      window.WFPlus.run('colour-theme-pastel');
      return { bg: state.theme.bg, ink: state.theme.ink, mu: state.theme.mu };
    });
    expect(res.bg).toBe('#ffffff');
    expect(res.ink).toBe('#101318');
    expect(res.mu).toBe('#6d7480');
  });

  test('typography tools leave code blocks alone', async ({ page }) => {
    await openStudio(page);
    const res = await page.evaluate(() => {
      state.els.length = 0;
      const code = newEl('codeBlock', { text: 'const a = "use strict";\n  if (a)  return;' });
      const inline = newEl('inlineCode', { text: 'run "npm ci" now' });
      const para = newEl('p', { text: 'She said "hello"  today' });
      state.els.push(code, inline, para);
      window.WFPlus.run('type-smart-quotes');
      window.WFPlus.run('type-clean-spaces');
      window.WFPlus.run('type-title');
      return { code: code.text, inline: inline.text, para: para.text };
    });
    expect(res.code).toBe('const a = "use strict";\n  if (a)  return;');
    expect(res.inline).toBe('run "npm ci" now');
    expect(res.para).not.toContain('"hello"');
  });

  test('page titles are shortened after they are generated', async ({ page }) => {
    await openStudio(page);
    const res = await page.evaluate(() => {
      state.name = 'A very long website name that keeps going and going for quite some time';
      state.meta.org = 'A very long organisation name that also keeps going forever';
      curPage().name = 'Frequently asked questions about pricing and plans';
      curPage().title = '';
      window.WFPlus.run('seo-titles');
      return { title: curPage().title, len: curPage().title.length };
    });
    expect(res.len).toBeLessThanOrEqual(60);
    expect(res.len).toBeGreaterThan(10);
  });

  test('mail and phone tools refuse blocks that cannot hold a link', async ({ page }) => {
    await openStudio(page);
    const res = await page.evaluate(() => {
      state.els.length = 0;
      const para = newEl('p', { text: 'Write to hello@example.com or call 01234 567890 today' });
      state.els.push(para);
      state.sel = para.id;
      window.WFPlus.run('content-mailto');
      window.WFPlus.run('content-tel');
      const afterPara = para.href || '';
      const btn = newEl('button', { text: 'Write to hello@example.com', href: '#' });
      state.els.push(btn);
      state.sel = btn.id;
      window.WFPlus.run('content-mailto');
      return { afterPara, buttonHref: btn.href };
    });
    expect(res.afterPara).toBe('');
    expect(res.buttonHref).toBe('mailto:hello@example.com');
  });

  test('generated page menu and skip link avoid the editor-only --bg variable', async ({ page }) => {
    await openStudio(page);
    const res = await page.evaluate(() => {
      state.els.length = 0;
      window.WFPlus.run('pages-menu');
      const menu = state.els[state.els.length - 1].html;
      state.meta.css = '';
      window.WFPlus.run('a11y-skip-link');
      const css = state.meta.css;
      return { menu, css };
    });
    expect(res.menu).not.toContain('--bg)');
    expect(res.css).not.toContain('--bg)');
  });

  test('snap grid and size reset keep blocks inside the page frame', async ({ page }) => {
    await openStudio(page);
    const res = await page.evaluate(() => {
      state.els.length = 0;
      const a = newEl('p', { text: 'x', x: 1279, y: 3, w: 1270 });
      const b = newEl('p', { text: 'y', x: 1200, y: 0, w: 900 });
      state.els.push(a, b);
      window.WFPlus.run('layout-snap-grid');
      const snap = state.els.map((e) => ({ x: e.x, w: e.w }));
      state.sel = b.id;
      b.x = 1200; b.w = 900;
      window.WFPlus.run('size-reset');
      return { snap, reset: { x: b.x, w: b.w }, W: state.theme.width };
    });
    for (const e of res.snap) {
      expect(e.x).toBeGreaterThanOrEqual(0);
      expect(e.x + e.w).toBeLessThanOrEqual(res.W);
    }
    expect(res.reset.x).toBeGreaterThanOrEqual(0);
    expect(res.reset.x + res.reset.w).toBeLessThanOrEqual(res.W);
  });

  test('Studio+ ZIP export follows the export dialog options', async ({ page }) => {
    await openStudio(page);
    const res = await page.evaluate(() => {
      window.zipStore = (files) => { window.__zipFiles = files; return new Uint8Array([1]); };
      window.download = () => {};
      document.getElementById('optSingle').checked = true;
      document.getElementById('optReadme').checked = false;
      document.getElementById('optProject').checked = false;
      document.getElementById('optHost').checked = true;
      window.WFPlus.run('export-zip');
      return (window.__zipFiles || []).map((f) => f.name);
    });
    expect(res).toEqual(expect.arrayContaining(['index.html', 'vercel.json', 'netlify.toml', '_redirects', '_headers', '.nojekyll']));
    expect(res).not.toContain('README.txt');
    expect(res.some((n) => /\.forge\.json$/.test(n))).toBe(false);
  });

  test('motion clearing tools remove the stored animation timeline too', async ({ page }) => {
    await openStudio(page);
    const res = await page.evaluate(() => {
      const make = () => {
        const e = newEl('p', { text: 'x' });
        e.an = 'fadeIn .6s ease both';
        e.anim = { preset: 'fadeIn', delay: 0, dur: 0.6, ease: 'ease' };
        return e;
      };
      state.els.length = 0;
      const one = make(), two = make(), three = make();
      state.els.push(one, two, three);
      window.WFPlus.run('a11y-motion');
      state.sel = two.id;
      window.WFPlus.run('size-reset-effects');
      state.sel = three.id;
      window.WFPlus.run('type-strip');
      return [one, two, three].map((e) => ({ an: !!e.an, anim: !!e.anim }));
    });
    for (const e of res) {
      expect(e.an).toBe(false);
      expect(e.anim).toBe(false);
    }
  });

  test('page split, merge and new page from block place content from the top', async ({ page }) => {
    await openStudio(page);
    await page.evaluate(() => {
      state.els.length = 0;
      for (let i = 0; i < 4; i++) state.els.push(newEl('p', { text: 'Block ' + i, x: 0, y: 100 * i, w: 600, h: 80 }));
      state.sel = state.els[2].id;
      window.WFPlus.run('pages-split-here');
    });
    await page.click('#confirmYes');
    const split = await page.evaluate(() => ({
      ys: curPage().els.map((e) => e.y),
      slug: curPage().slug,
      name: curPage().name
    }));
    expect(Math.min(...split.ys)).toBe(0);
    expect(split.slug).toBeTruthy();
    expect(split.slug).not.toBe('');

    const merged = await page.evaluate(() => {
      switchPage(state.pages[0].id, true);
      const before = Math.max(...curPage().els.map((e) => e.y + 80));
      window.WFPlus.run('pages-merge-next');
      return { before };
    });
    await page.click('#confirmYes');
    const merge = await page.evaluate(() => {
      const ys = curPage().els.map((e) => e.y);
      return { count: curPage().els.length, minMoved: Math.min(...ys.slice(2)), pageCount: state.pages.length };
    });
    expect(merge.count).toBe(4);
    expect(merge.pageCount).toBe(1);
    expect(merge.minMoved).toBeGreaterThanOrEqual(merged.before + 24);

    const newPageRes = await page.evaluate(() => {
      state.sel = state.els[1].id;
      window.WFPlus.run('pages-from-selection');
      return { name: curPage().name, ys: curPage().els.map((e) => e.y) };
    });
    expect(newPageRes.name).toBe('New page');
    expect(newPageRes.ys[0]).toBe(0);
  });

  test('markdown export clamps heading level and skips non-image media', async ({ page }) => {
    await openStudio(page);
    const res = await page.evaluate(() => {
      window.download = (n, t) => { window.__dl = { n, t }; };
      state.els.length = 0;
      addEl('h6', { text: 'Deep heading' });
      addEl('video', { src: 'https://example.com/v.mp4' });
      addEl('img', { src: 'https://example.com/a.png', alt: 'Photo' });
      window.WFPlus.run('export-markdown');
      return window.__dl.t || '';
    });
    expect(res).not.toMatch(/####### /);
    expect(res).toContain('###### Deep heading');
    expect(res).toContain('![Photo](https://example.com/a.png)');
    expect(res).not.toContain('v.mp4');
  });

  test('snapshotting a named version and restoring it keeps the virtual code files', async ({ page }) => {
    await openStudio(page);
    const res = await page.evaluate(async () => {
      state.code.files.push({ name: 'extra.html', kind: 'html', text: '<h1>Extra</h1>' });
      save(true);
      window.WFPlus.run('work-snapshot');
      document.getElementById('confirmYes').click();
      state.code.files.push({ name: 'later.html', kind: 'html', text: '<h1>Later</h1>' });
      window.WFPlus.run('work-versions');
      document.querySelector('[data-wfp-ver="0"]').click();
      document.getElementById('confirmYes').click();
      await new Promise((r) => setTimeout(r, 200));
      return state.code.files.map((f) => f.name);
    });
    expect(res).toContain('extra.html');
    expect(res).not.toContain('later.html');
  });
});
