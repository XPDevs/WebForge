const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;

async function boot(page, query = '/studio.html?new') {
  await page.goto(query);
  await page.waitForFunction(READY, null, { timeout: 30000 });
  await page.waitForFunction(STUDIO, null, { timeout: 30000 });
}

test.describe('Core studio bugs', () => {
  test('new pages get unique ids after a reload and after undo', async ({ page }) => {
    await boot(page);
    await page.evaluate(async () => {
      const about = newPage('About', 'about');
      state.pages.push(about); state.pageId = about.id;
      renderPages(); syncPage(); commit(); await save(true);
    });
    await page.reload();
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
    const out = await page.evaluate(() => {
      const third = newPage('Third', 'third');
      state.pages.push(third); state.pageId = third.id;
      const ids = state.pages.map((p) => p.id);
      const names = state.pages.map((p) => p.name);
      const current = curPage().name;
      const duplicate = duplicatePage();
      return { ids, names, current, after: state.pages.map((p) => p.id), dupCurrent: curPage().name };
    });
    expect(new Set(out.ids).size).toBe(out.ids.length);
    expect(out.current).toBe('Third');
    expect(new Set(out.after).size).toBe(out.after.length);
    expect(out.dupCurrent).toBe('Third copy');
  });

  test('an empty library and a plain studio load start a saved website', async ({ page }) => {
    await boot(page);
    await page.evaluate(async () => {
      const rows = await dbAll('projects');
      await dbReplace('projects', []);
      try { localStorage.removeItem(STORE); localStorage.removeItem(ACTIVE_KEY); } catch (e) {}
      void rows;
    });
    // Keep the "initialized" setting, as it stays after the last website is deleted.
    await page.goto('/studio.html');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    const out = await page.evaluate(async () => {
      addEl('h2', { text: 'Survives' });
      await save(true);
      const rows = await dbAll('projects');
      return { id: activeProjectId, list: projectList().length, rows: rows.length, draftId: JSON.parse(localStorage.getItem(STORE) || '{}').id };
    });
    expect(out.id).not.toBe('');
    expect(out.list).toBe(1);
    expect(out.rows).toBe(1);
    expect(out.draftId).toBe(out.id);
    await page.reload();
    await page.waitForFunction(READY, null, { timeout: 30000 });
    expect(await page.evaluate(() => state.els.map((e) => e.text))).toContain('Survives');
  });

  test('a single page template in a new project leaves old pages and settings behind', async ({ page }) => {
    await boot(page);
    const out = await page.evaluate(async () => {
      await ensureTemplates();
      const about = newPage('About', 'about');
      state.pages.push(about); state.pageId = about.id;
      state.meta.css = '/* old site css */'; state.meta.lang = 'fr';
      state.collections = [{ name: 'Old' }];
      const t = TPL.find((x) => x.els && !x.pages);
      newProjectFromTemplate(t);
      return {
        pages: state.pages.length,
        names: state.pages.map((p) => p.name),
        css: state.meta.css, lang: state.meta.lang, collections: state.collections.length,
        els: state.els.length
      };
    });
    expect(out.pages).toBe(1);
    expect(out.names).toEqual(['Home']);
    expect(out.css).toBe('');
    expect(out.lang).toBe('en-GB');
    expect(out.collections).toBe(0);
    expect(out.els).toBeGreaterThan(0);
  });

  test('loading a multi page template asks first when another page has work', async ({ page }) => {
    await boot(page);
    const out = await page.evaluate(async () => {
      await ensureTemplates();
      addEl('h2', { text: 'Keep me' });
      const about = newPage('About', 'about');
      state.pages.push(about); state.pageId = about.id;
      renderPages(); syncPage(); commit();
      const t = TPL.find((x) => x.pages && x.pages.length > 1);
      loadTemplate(t);
      return { open: document.getElementById('m-confirm').classList.contains('open'), pages: state.pages.length, names: state.pages.map((p) => p.name) };
    });
    expect(out.open).toBe(true);
    expect(out.pages).toBe(2);
    expect(out.names).toContain('About');
    await page.locator('#confirmYes').click();
    expect(await page.evaluate(() => state.pages.length)).toBeGreaterThan(1);
  });

  test('unsafe imported values are cleaned and escaped', async ({ page }) => {
    await boot(page);
    const out = await page.evaluate(() => {
      window.__xss = 0;
      const bad = '"><img src=x onerror="window.__xss=1">';
      const ok = applyProject({
        name: 123,
        theme: { width: 'oops', accent: 'not a colour' },
        pages: [
          { id: 'dup', name: 'Home', slug: 'home', els: [
            { id: bad, type: 'h2', text: 'One', x: 'not-a-number', y: 10, w: bad, zidx: 1, resp: { t: bad, m: { order: bad, w: bad, gap: bad } }, rules: { t: true } },
            { id: 'e1', type: 'p', text: 'Two', x: 0, y: 80, w: 300, zidx: 2 }
          ] },
          { id: 'dup', name: 'About', slug: 'about', els: [{ id: 'e1', type: 'p', text: 'Same id', x: 0, y: 0, w: 300, zidx: 1 }] },
          { id: 'p3', name: 'Copy', slug: 'home', els: [] }
        ],
        components: [{ id: 'c1" onmouseover="window.__xss=2', name: 'Bad', el: { type: 'h2', text: 'Comp', resp: { t: true }, w: 200 } }, { id: 'badtype', el: { type: 'toString' } }]
      });
      render(); renderPages(); renderLayers(); syncStyle();
      const pages = state.pages;
      const ids = pages.map((p) => p.id);
      const slugs = pages.map((p) => p.slug);
      const elIds = pages.flatMap((p) => p.els.map((e) => e.id));
      const first = pages[0].els[0];
      const comp = componentsCache[0];
      return {
        ok, name: state.name, nameType: typeof state.name,
        width: state.theme.width, accent: state.theme.accent,
        ids, slugs, elIds, firstX: first.x, firstW: first.w, firstResp: first.resp, firstRules: first.rules,
        compId: comp && comp.id, compSafe: comp ? /^[A-Za-z0-9_-]{1,64}$/.test(comp.id) : false,
        compCount: componentsCache.length,
        pageFiles: pages.map((p) => (p.id === pages[0].id ? 'index.html' : p.slug + '.html')),
        xss: window.__xss,
        injected: document.querySelectorAll('#canvas img,#styleBody img,#layerList img,#pagesList img').length,
        layer: document.getElementById('layerList').innerHTML.includes('<img src=x')
      };
    });
    expect(out.ok).toBe(true);
    expect(out.nameType).toBe('string');
    expect(out.width).toBe(1280);
    expect(out.accent).toBe('#2f5bea');
    expect(new Set(out.ids).size).toBe(3);
    expect(new Set(out.slugs).size).toBe(3);
    expect(out.slugs[0]).toBe('home');
    expect(out.slugs[2]).not.toBe('home');
    expect(new Set(out.elIds).size).toBe(out.elIds.length);
    expect(out.firstX).toBe(0);
    expect(out.firstW).toBeLessThanOrEqual(1280);
    expect(out.firstRules).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(out.firstResp || {}, 't')).toBe(false);
    expect(out.compSafe).toBe(true);
    expect(out.compCount).toBe(1);
    expect(out.xss).toBe(0);
    expect(out.injected).toBe(0);
    expect(out.layer).toBe(false);
  });

  test('preset markup is escaped and finish/replace treat dollar signs literally', async ({ page }) => {
    await boot(page);
    const out = await page.evaluate(async () => {
      window.__presetXss = 0;
      saveSetting('presets', [{ name: 'Bad', theme: { head: '"><img src=x onerror="window.__presetXss=1">', accent: '#ff0000' } }]);
      renderPresets();
      addEl('h1', { text: 'Price 10' });
      state.sel = state.els[0].id; state.multi = [];
      applyMatch({ page: state.pages[0].id, el: state.els[0].id, key: 'text' }, '10', '$$5', false);
      state.pages[0].slug = 'home';
      const about = newPage('About', 'about'); state.pages.push(about);
      applyMatch({ page: about.id, key: 'pageSlug' }, 'about', 'home', false);
      return {
        presetXss: window.__presetXss,
        presetImgs: document.querySelectorAll('#stylePresets img').length,
        text: state.els[0].text,
        aboutSlug: about.slug
      };
    });
    expect(out.presetXss).toBe(0);
    expect(out.presetImgs).toBe(0);
    expect(out.text).toBe('Price $$5');
    expect(out.aboutSlug).not.toBe('home');
  });

  test('table builder writes to its own table after the selection moves', async ({ page }) => {
    await boot(page);
    const out = await page.evaluate(async () => {
      addEl('table', { text: 'H1|H2\nA|B' });
      addEl('h2', { text: 'Other block' });
      const table = state.els[0];
      openTableBuilder(table);
      const other = state.els[1];
      select(other.id);
      const cell = document.querySelector('#tbGrid input[data-r="1"][data-c="0"]');
      cell.value = 'NEW';
      document.getElementById('tbInsert').click();
      return {
        tableText: table.text,
        otherText: other.text,
        rows: +document.getElementById('tbGrid').dataset.rows
      };
    });
    expect(out.tableText).toContain('NEW|B');
    expect(out.otherText).toBe('Other block');
  });

  test('table builder focuses at once and single line CSV fills columns', async ({ page }) => {
    await boot(page);
    const out = await page.evaluate(async () => {
      addEl('table', {});
      openTableBuilder(state.els[0]);
      const active = document.activeElement && document.activeElement.dataset;
      const mat = tbClipboardMatrix('', 'a,b,c');
      const one = tbClipboardMatrix('', 'plain text');
      return { focusR: active ? active.r : null, focusC: active ? active.c : null, mat, one };
    });
    expect(out.focusR).toBe('0');
    expect(out.focusC).toBe('0');
    expect(out.mat).toEqual([['a', 'b', 'c']]);
    expect(out.one).toEqual([['plain text']]);
  });

  test('local storage fallback keeps components, assets and settings', async ({ page }) => {
    await page.addInitScript(() => {
      try { Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true }); } catch (e) {}
    });
    await boot(page);
    await page.evaluate(() => {
      persistAsset({ id: 'a-test', name: 'Dot', type: 'image/png', size: 10, data: 'data:image/png;base64,AA==', hash: 'h1', created: Date.now() });
      persistComponent({ id: 'c-test', name: 'Box', el: { type: 'h2', text: 'Box', w: 300, x: 0, y: 0, zidx: 1 }, created: Date.now() });
      saveSetting('presets', [{ name: 'Mine', theme: { accent: '#112233', head: 'Georgia,serif', body: 'Inter,sans-serif', radius: 6, bg: '#ffffff' } }]);
      save(true);
    });
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => storeMode)).toBe('local');
    await page.reload();
    await page.waitForFunction(READY, null, { timeout: 30000 });
    const after = await page.evaluate(() => ({
      assets: assetsCache.map((a) => a.id),
      comps: componentsCache.map((c) => c.id),
      presets: getPresets().map((p) => p.name),
      store: storeMode
    }));
    expect(after.store).toBe('local');
    expect(after.assets).toContain('a-test');
    expect(after.comps).toContain('c-test');
    expect(after.presets).toContain('Mine');
  });

  test('saveNow waits for the database result before it reports success', async ({ page }) => {
    await boot(page);
    const out = await page.evaluate(async () => {
      await save(true);
      const orig = window.dbWriteProjects;
      window.dbWriteProjects = () => new Promise((_, reject) => setTimeout(() => reject(new Error('busy')), 200));
      addEl('h2', { text: 'Slow fail' });
      const pending = saveNow();
      const immediate = { tip: document.getElementById('saveTip').textContent, state: document.getElementById('saveState').textContent };
      await pending;
      const after = { tip: document.getElementById('saveTip').textContent, state: document.getElementById('saveState').textContent };
      window.dbWriteProjects = orig;
      addEl('h2', { text: 'Works again' });
      await saveNow();
      const ok = { tip: document.getElementById('saveTip').textContent, state: document.getElementById('saveState').textContent };
      return { immediate, after, ok };
    });
    expect(out.immediate.tip).not.toContain('Saved.');
    expect(out.immediate.state).not.toBe('Saved locally');
    expect(out.after.tip).toContain('Could not save');
    expect(out.after.state).toBe('Retrying save');
    expect(out.ok.tip).toContain('Saved.');
    expect(out.ok.state).toBe('Saved locally');
  });

  test('theme edits join the undo history and the width label stays current', async ({ page }) => {
    await boot(page);
    const out = await page.evaluate(async () => {
      addEl('h2', { text: 'One' });
      const before = state.theme.accent;
      const hist0 = hist.length;
      const hex = document.getElementById('themeAccentHex');
      hex.value = '#ff0000';
      hex.dispatchEvent(new Event('change', { bubbles: true }));
      const changed = state.theme.accent;
      const hist1 = hist.length;
      undo();
      const afterUndo = state.theme.accent;
      redo();
      const afterRedo = state.theme.accent;
      const width = document.getElementById('themeWidth');
      width.value = '1080';
      width.dispatchEvent(new Event('input', { bubbles: true }));
      const label1 = document.getElementById('vpWidth').textContent;
      const setW = document.getElementById('setWidth');
      setW.value = '1000';
      setW.dispatchEvent(new Event('input', { bubbles: true }));
      const label2 = document.getElementById('vpWidth').textContent;
      await new Promise((r) => setTimeout(r, 650));
      const hist2 = hist.length;
      undo();
      const widthUndo = state.theme.width;
      return { before, changed, hist0, hist1, afterUndo, afterRedo, label1, label2, hist2, widthUndo, accentNow: state.theme.accent, blocks: state.els.length };
    });
    expect(out.before).toBe('#2f5bea');
    expect(out.changed).toBe('#ff0000');
    expect(out.hist1).toBeGreaterThan(out.hist0);
    expect(out.afterUndo).toBe('#2f5bea');
    expect(out.afterRedo).toBe('#ff0000');
    expect(out.label1).toBe('1080');
    expect(out.label2).toBe('1000');
    expect(out.hist2).toBeGreaterThan(out.hist1);
    expect(out.widthUndo).toBe(1280);
    expect(out.accentNow).toBe('#ff0000');
    expect(out.blocks).toBe(1);
  });

  test('inspector fields and arrow keys keep blocks inside the page', async ({ page }) => {
    await boot(page);
    const out = await page.evaluate(() => {
      addEl('h2', { text: 'Clamp' });
      const el = state.els[0];
      select(el.id);
      applyProp('x', '5000');
      applyProp('w', '9000');
      const wide = { x: el.x, w: el.w };
      applyProp('w', '600');
      applyProp('x', '5000');
      const restored = { x: el.x, w: el.w };
      applyProp('h', '-5');
      applyProp('y', '-20');
      const yh = { y: el.y, h: el.h };
      applyProp('x', '980');
      state.snap = false;
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      const nudged = { x: el.x, right: el.x + el.w };
      return { wide, restored, yh, nudged, pageW: state.theme.width };
    });
    expect(out.wide).toEqual({ x: 0, w: out.pageW });
    expect(out.restored).toEqual({ x: out.pageW - 600, w: 600 });
    expect(out.yh).toEqual({ y: 0, h: 1 });
    expect(out.nudged.right).toBeLessThanOrEqual(out.pageW);
  });

  test('component instance style actions reach the master', async ({ page }) => {
    await boot(page);
    const out = await page.evaluate(() => {
      addEl('h2', { text: 'Shared' });
      const el = state.els[0];
      select(el.id);
      const m = createComponentFrom(el, 'Heading');
      insertComponent(m.id);
      const inst = state.els[1];
      styleClip = { col: '#ff0000', fs: 30 };
      select(inst.id);
      pasteElementStyle();
      const pasted = { master: compById(m.id).el.col, resolved: resolveEl(inst).col };
      resetElementStyle();
      const reset = resolveEl(inst).col;
      select(inst.id);
      changeBlockType('h3');
      return { pasted, reset, type: compById(m.id).el.type, instType: resolveEl(inst).type };
    });
    expect(out.pasted).toEqual({ master: '#ff0000', resolved: '#ff0000' });
    expect(out.reset).not.toBe('#ff0000');
    expect(out.type).toBe('h3');
    expect(out.instType).toBe('h3');
  });

  test('code builder preview choice is saved and data-src is not a real src', async ({ page }) => {
    await boot(page);
    const out = await page.evaluate(async () => {
      state.code.files.push({ name: 'about.html', text: '<!DOCTYPE html><html><body><p>About</p></body></html>' });
      state.code.files[0].text = '<!DOCTYPE html><html><head><script data-src="script.js"></script></head><body><img data-src="pic.svg" alt=""><script data-src="script.js">FALLBACK</script></body></html>';
      cbRenderFiles(); cbSyncPreviewControls();
      const sel = document.getElementById('cbPage');
      sel.value = 'about.html';
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 900));
      const draft = JSON.parse(localStorage.getItem(STORE) || '{}');
      const previewDoc = cbPreviewDoc('index.html');
      return {
        saved: draft.code && draft.code.preview,
        attr: cbAttr(' data-src="app.js"', 'src'),
        real: cbAttr(' src="app.js"', 'src'),
        keptDataSrc: previewDoc.includes('data-src="script.js"'),
        keptFallback: previewDoc.includes('FALLBACK'),
        inlinedScript: previewDoc.includes('const button'),
        imgUntouched: /data-src="pic\.svg"/.test(previewDoc)
      };
    });
    expect(out.saved).toBe('about.html');
    expect(out.attr).toBe('');
    expect(out.real).toBe('app.js');
    expect(out.keptDataSrc).toBe(true);
    expect(out.keptFallback).toBe(true);
    expect(out.inlinedScript).toBe(false);
    expect(out.imgUntouched).toBe(true);
  });

  test('asset usage counts pictures inside gradients', async ({ page }) => {
    await boot(page);
    const out = await page.evaluate(() => {
      const data = 'data:image/png;base64,AA==';
      addEl('container', { gr: 'linear-gradient(90deg, rgba(0,0,0,.2), rgba(0,0,0,.2)), url("' + data + '")' });
      const uses = assetUsage();
      return { count: uses[data] ? uses[data].count : 0 };
    });
    expect(out.count).toBe(1);
  });

  test('minifyCss keeps quoted semicolons and fmtWhen uses singular units', async ({ page }) => {
    await boot(page);
    const out = await page.evaluate(() => ({
      css: minifyCss('a::after{content:";}"}'),
      hour: fmtWhen(Date.now() - 3600 * 1000 - 1000),
      day: fmtWhen(Date.now() - 86400 * 1000 - 1000)
    }));
    expect(out.css).toBe('a::after{content:";}"}');
    expect(out.hour).toBe('1 hour ago');
    expect(out.day).toBe('1 day ago');
  });
});
