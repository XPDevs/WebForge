const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;

async function boot(page) {
  await page.goto('/studio.html?new');
  await page.waitForFunction(READY, null, { timeout: 30000 });
  await page.waitForFunction(STUDIO, null, { timeout: 30000 });
}

async function answer(page, value) {
  await expect(page.locator('#m-confirm')).toHaveClass(/open/);
  await page.locator('#m-confirm.open #confirmInput').fill(value);
  await page.locator('#m-confirm.open #confirmYes').click();
  await expect(page.locator('#m-confirm')).not.toHaveClass(/open/);
}

async function seedImageAsset(page, w, h, color) {
  const id = 'atest' + w + 'x' + h;
  await page.evaluate(async ({ id, w, h, color }) => {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const x = cv.getContext('2d');
    x.fillStyle = color;
    x.fillRect(0, 0, w, h);
    const data = cv.toDataURL('image/png');
    persistAsset({ id, name: id + '.png', type: 'image/png', size: data.length, data, created: Date.now() });
  }, { id, w, h, color });
  return id;
}

test.describe('Studio tools bug fixes', () => {
  test('collection delete keeps the list in sync and new collections persist', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => WFTools.content());

    await page.locator('#cmsNew').click();
    await answer(page, 'Alpha');
    await page.locator('#cmsNew').click();
    await answer(page, 'Beta');
    await expect(page.locator('#cmsSide [data-cms]')).toHaveCount(2);

    await page.locator('#cmsSide [data-cms]').filter({ hasText: 'Alpha' }).click();
    await page.locator('#cmsDel').click();
    await page.locator('#m-confirm.open #confirmYes').click();
    await expect(page.locator('#cmsSide [data-cms]')).toHaveCount(1);
    expect(await page.evaluate(() => state.collections.map((c) => c.name))).toEqual(['Beta']);

    await page.locator('#cmsNew').click();
    await answer(page, 'Gamma');
    await expect(page.locator('#cmsSide [data-cms]')).toHaveCount(2);
    expect(await page.evaluate(() => state.collections.map((c) => c.name))).toEqual(['Beta', 'Gamma']);

    await page.evaluate(() => save(true));
    await page.waitForTimeout(400);
    await page.reload();
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
    expect(await page.evaluate(() => state.collections.map((c) => c.name))).toEqual(['Beta', 'Gamma']);

    await page.evaluate(() => WFTools.content());
    await expect(page.locator('#cmsSide [data-cms]')).toHaveCount(2);
    await expect(page.locator('#cmsSide')).toContainText('Gamma');
    await expect(page.locator('#cmsSide')).not.toContainText('Alpha');
  });

  test('collection fields stay unique, slugs stay stable and list blocks follow the items', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => {
      addEl('rawHtml', { html: '<div style="height:520px">tall block</div>', y: 0, h: 'auto' });
      render();
    });
    const tallY = await page.evaluate(() => elHeight(state.els[0]));
    expect(tallY).toBeGreaterThan(480);

    await page.evaluate(() => WFTools.content());
    await page.locator('#cmsNew').click();
    await answer(page, 'Pages');
    await expect(page.locator('#cmsAddItem')).toBeDisabled();

    await page.locator('#cmsAddField').click();
    await answer(page, 'Title');
    await page.locator('#cmsAddField').click();
    await answer(page, 'Title');
    expect(await page.evaluate(() => state.collections[0].fields.map((f) => f.key))).toEqual(['title', 'title-2']);
    await expect(page.locator('[data-cmsfield]')).toHaveCount(2);

    await page.locator('#cmsMain [data-cmsfield="title-2"]').click();
    expect(await page.evaluate(() => state.collections[0].fields.map((f) => f.key))).toEqual(['title']);

    await expect(page.locator('#cmsAddItem')).toBeEnabled();
    await page.locator('#cmsAddItem').click();
    await page.locator('#cmsMain [data-cmsi="0"]').fill('Hello item');

    await page.locator('#cmsName').fill('Info');
    const slug = await page.evaluate(() => state.collections[0].slug);
    expect(slug).toBe('pages');

    await page.locator('#cmsInsert').click();
    await expect(page.locator('#wfContent')).not.toHaveClass(/open/);
    const inserted = await page.evaluate(() => {
      const els = state.els;
      const block = els[els.length - 1];
      return { cms: block.cms, y: block.y, text: document.getElementById('canvas').textContent };
    });
    expect(inserted.cms).toBe('pages');
    expect(inserted.y).toBeGreaterThanOrEqual(tallY);
    expect(inserted.text).toContain('Hello item');
  });

  test('editing a new block in a translation keeps the default text', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => WFTools.languages());
    await page.locator('#langCode').fill('fr');
    await page.locator('#langLabel').fill('French');
    await page.locator('#langAdd').click();
    await page.locator('#wfLang').evaluate((el) => el.classList.remove('open'));

    await page.evaluate(() => {
      addEl('h2', { text: 'Hello default' });
      WFTools.setLanguage('fr');
      const el = state.els[state.els.length - 1];
      select(el.id);
      applyProp('text', 'Bonjour');
    });
    const edited = await page.evaluate(() => {
      const el = state.els[state.els.length - 1];
      return { text: el.text, base: el.baseText, fr: el.i18n && el.i18n.fr };
    });
    expect(edited).toEqual({ text: 'Bonjour', base: 'Hello default', fr: 'Bonjour' });

    const back = await page.evaluate(() => {
      WFTools.setLanguage('');
      const el = state.els[state.els.length - 1];
      const base = el.text;
      WFTools.setLanguage('fr');
      return { base, fr: el.text };
    });
    expect(back).toEqual({ base: 'Hello default', fr: 'Bonjour' });
  });

  test('the active editing language is restored after a reload', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => {
      addEl('h2', { text: 'English copy' });
      state.meta.langs = [{ code: 'fr', label: 'French' }];
      const el = state.els[state.els.length - 1];
      select(el.id);
      WFTools.setLanguage('fr');
      applyProp('text', 'Copie francaise');
      save(true);
    });
    await page.waitForTimeout(400);
    await page.reload();
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
    await page.waitForFunction(() => document.getElementById('langSelect') && document.getElementById('langSelect').value === 'fr', null, { timeout: 5000 });

    const before = await page.evaluate(() => {
      const el = state.els[state.els.length - 1];
      select(el.id);
      applyProp('text', 'Nouvelle copie');
      WFTools.setLanguage('');
      const back = el.text;
      WFTools.setLanguage('fr');
      return { back, fr: el.text, i18n: el.i18n && el.i18n.fr };
    });
    expect(before).toEqual({ back: 'English copy', fr: 'Nouvelle copie', i18n: 'Nouvelle copie' });
  });

  test('the language export resolves components and uses hash links in a single file', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => {
      addEl('h2', { text: 'Instance copy' });
      const el = state.els[state.els.length - 1];
      select(el.id);
      createComponentFrom(el, 'Heading');
      applyProp('text', 'Master copy');
      const about = newPage('About', 'about');
      state.pages.push(about);
      state.pages[0].els.push(newEl('pagenav', {}));
      state.meta.langs = [{ code: 'fr', label: 'French' }];
      render();
    });

    const single = await page.evaluate(() => {
      document.getElementById('optSingle').checked = true;
      const files = exportZipFiles();
      const fr = files.find((f) => f.name === 'fr/index.html');
      return { html: fr ? fr.text : '', hasFr: !!fr };
    });
    expect(single.hasFr).toBe(true);
    expect(single.html).toContain('Master copy');
    expect(single.html).toContain('href="#/about"');
    expect(single.html).not.toContain('href="about.html"');

    const folder = await page.evaluate(() => {
      document.getElementById('optSingle').checked = false;
      const files = exportZipFiles();
      const fr = files.find((f) => f.name === 'fr/index.html');
      const about = files.find((f) => f.name === 'fr/about.html');
      return { html: fr ? fr.text : '', hasAbout: !!about };
    });
    expect(folder.hasAbout).toBe(true);
    expect(folder.html).toContain('Master copy');
    expect(folder.html).toContain('href="about.html"');
  });

  test('form endpoint tools include every form block', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => {
      addEl('applicationForm', {});
      addEl('multiStepForm', {});
      WFTools.forms();
    });
    await expect(page.locator('#formRows .form-row')).toHaveCount(2);

    for (const key of ['0:0', '0:1']) {
      const input = page.locator(`[data-fep="${key}"]`);
      await input.fill('https://forms.example/send');
      await input.dispatchEvent('change');
    }
    await expect.poll(() => page.evaluate(() => state.els.map((e) => e.endpoint))).toEqual(['https://forms.example/send', 'https://forms.example/send']);
    const html = await page.evaluate(() => buildHtml());
    expect((html.match(/action="https:\/\/forms\.example\/send"/g) || []).length).toBe(2);
    expect((html.match(/<input type="text" name="_company"/g) || []).length).toBe(2);
  });

  test('image studio keeps focus inside the frame, fills JPEG backgrounds and swaps the aspect on rotation', async ({ page }) => {
    await boot(page);
    const square = await seedImageAsset(page, 200, 200, '#ff8800');
    const wide = await seedImageAsset(page, 200, 100, '#ff8800');
    await page.evaluate(() => WFTools.image());
    await page.locator('#imAsset').selectOption(square);
    await expect(page.locator('#imInfo')).toHaveText('200 by 200 pixels');

    await page.locator('#imCrop').selectOption('1');
    await page.locator('#imFocus').selectOption('0.8');
    await page.locator('#imWidth').fill('200');
    await page.waitForTimeout(100);
    const preview = await page.evaluate(() => {
      const cv = document.getElementById('imCanvas');
      const d = cv.getContext('2d').getImageData(Math.floor(cv.width / 2), 2, 1, 1).data;
      return { w: cv.width, h: cv.height, pixel: Array.from(d) };
    });
    expect(preview.w).toBe(200);
    expect(preview.h).toBe(200);
    expect(preview.pixel[3]).toBe(255);
    expect(preview.pixel[0]).toBeGreaterThan(200);
    expect(preview.pixel[2]).toBeLessThan(100);

    await page.locator('#imInsert').click();
    const squareOut = await page.evaluate(async () => {
      const el = state.els[state.els.length - 1];
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = el.src; });
      const cv = document.createElement('canvas');
      cv.width = img.width; cv.height = img.height;
      const x = cv.getContext('2d');
      x.drawImage(img, 0, 0);
      return { w: img.width, h: img.height, pixel: Array.from(x.getImageData(4, 4, 1, 1).data) };
    });
    expect(squareOut.w).toBe(200);
    expect(squareOut.h).toBe(200);
    expect(squareOut.pixel[0]).toBeGreaterThan(200);
    expect(squareOut.pixel[2]).toBeLessThan(100);

    await page.locator('#imAsset').selectOption(wide);
    await expect(page.locator('#imInfo')).toHaveText('200 by 100 pixels');
    await page.locator('#imCrop').selectOption('');
    await page.locator('#imWidth').fill('200');
    await page.locator('#imFocus').selectOption('0.5');
    await page.locator('#imRotate').click();
    await page.waitForTimeout(100);
    await page.locator('#imInsert').click();
    const rotated = await page.evaluate(async () => {
      const el = state.els[state.els.length - 1];
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = el.src; });
      const cv = document.createElement('canvas');
      cv.width = img.width; cv.height = img.height;
      const x = cv.getContext('2d');
      x.drawImage(img, 0, 0);
      return { w: img.width, h: img.height, blockW: el.w, blockH: el.h, pixel: Array.from(x.getImageData(4, 4, 1, 1).data) };
    });
    expect(rotated.w).toBe(200);
    expect(rotated.h).toBe(400);
    expect(rotated.blockW).toBe(200);
    expect(rotated.blockH).toBe(400);
    expect(rotated.pixel[0]).toBeGreaterThan(200);
    expect(rotated.pixel[2]).toBeLessThan(100);
  });

  test('deployment files come from the shared host templates', async ({ page }) => {
    await boot(page);
    const out = await page.evaluate(() => {
      document.getElementById('optHost').checked = false;
      localStorage.setItem('webforge.deploy', JSON.stringify({ host: 'cloudflare' }));
      const cf = WFTools.deployFiles();
      localStorage.setItem('webforge.deploy', JSON.stringify({ host: 'netlify' }));
      const nl = WFTools.deployFiles();
      localStorage.setItem('webforge.deploy', JSON.stringify({ host: 'github', domain: 'example.com' }));
      const gh = WFTools.deployFiles();
      localStorage.removeItem('webforge.deploy');
      const base = siteHostFiles();
      return {
        cfNames: cf.map((f) => f.name),
        cfHeaders: (cf.find((f) => f.name === '_headers') || {}).text || '',
        baseHeaders: base.find((f) => f.name === '_headers').text,
        nlNames: nl.map((f) => f.name),
        ghNames: gh.map((f) => f.name)
      };
    });
    expect(out.cfNames).toEqual(expect.arrayContaining(['_redirects', '_headers']));
    expect(out.cfHeaders).toBe(out.baseHeaders);
    expect(out.cfHeaders).toContain('X-Frame-Options: SAMEORIGIN');
    expect(out.nlNames).toEqual(expect.arrayContaining(['netlify.toml', '_redirects']));
    expect(out.ghNames).toEqual(expect.arrayContaining(['.nojekyll', 'CNAME']));
  });

  test('deployment defaults are saved and corrupted preferences are ignored', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await boot(page);
    await page.evaluate(() => localStorage.removeItem('webforge.deploy'));
    await page.evaluate(() => WFTools.deploy());
    await expect(page.locator('#depFiles')).toContainText('.nojekyll');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('webforge.deploy')).host)).toBe('github');
    expect(await page.evaluate(() => exportZipFiles().some((f) => f.name === '.nojekyll'))).toBe(false);
    expect(await page.evaluate(() => WFTools.deployFiles().some((f) => f.name === '.nojekyll'))).toBe(true);
    expect(await page.evaluate(() => WFTools.deployFiles().some((f) => f.name === 'vercel.json'))).toBe(false);

    await page.evaluate(() => {
      localStorage.setItem('webforge.deploy', 'null');
      localStorage.setItem('webforge.layouts', 'null');
      WFTools.deploy();
    });
    await expect(page.locator('#depFiles')).toContainText('.nojekyll');
    await page.evaluate(() => WFTools.layout());
    await expect(page.locator('#layList')).toContainText('No saved layouts yet.');
    await page.locator('#laySave').click();
    await answer(page, 'Saved layout');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('webforge.layouts')).length)).toBe(1);

    await page.evaluate(() => {
      localStorage.setItem('webforge.layouts', '[null,{"name":"Bad"},{"name":"Good","page":"Home","rows":[]}]');
      WFTools.layout();
    });
    await expect(page.locator('#layList')).toContainText('Good');
    await expect(page.locator('#layList')).not.toContainText('Bad');
    expect(errors).toEqual([]);
  });

  test('SVG studio sanitises previews, keeps hand edits and stacks below tall blocks', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await boot(page);
    const tall = await page.evaluate(() => {
      addEl('rawHtml', { html: '<div style="height:600px">tall block</div>', y: 0, h: 'auto' });
      render();
      return elHeight(state.els[0]);
    });
    expect(tall).toBeGreaterThan(560);

    await page.evaluate(() => WFTools.svg());
    await expect(page.locator('#svPrev img')).toHaveCount(1);
    const hostile = '<svg xmlns="http://www.w3.org/2000/svg" onload="window.__svgxss=1"><script>window.__svgxss=2</script><circle cx="50" cy="50" r="40"/></svg>';
    await page.locator('#svSource').fill(hostile);
    await page.waitForTimeout(100);
    expect(await page.evaluate(() => window.__svgxss)).toBeUndefined();
    await expect(page.locator('#svPrev img')).toHaveCount(1);
    await expect(page.locator('#svPrev circle')).toHaveCount(0);

    await page.locator('#svSize').fill('300');
    await page.locator('#svSize').dispatchEvent('change');
    await expect(page.locator('#m-confirm.open')).toBeVisible();
    await expect(page.locator('#m-confirm.open #confirmTitle')).toContainText('Replace the edited source');
    expect(await page.locator('#svSource').inputValue()).toContain('<circle');
    await page.locator('#m-confirm.open #confirmYes').click();
    const generated = await page.locator('#svSource').inputValue();
    expect(generated).toContain('width="300"');
    expect(generated).not.toContain('<circle');

    await page.locator('#svSource').fill(hostile);
    await page.locator('#svInsert').click();
    const inserted = await page.evaluate(() => {
      const els = state.els;
      const block = els[els.length - 1];
      return { y: block.y, html: block.html };
    });
    expect(inserted.y).toBeGreaterThanOrEqual(tall);
    expect(inserted.html).toContain('<circle');
    expect(inserted.html).not.toContain('onload');
    expect(inserted.html).not.toContain('<script');
    expect(await page.evaluate(() => window.__svgxss)).toBeUndefined();
    expect(errors).toEqual([]);
  });

  test('code editor Tab indents, Shift+Tab outdents, keeps the selection and saves', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => WFTools.code());
    const area = page.locator('#codeArea');
    await area.fill('a\nb');
    await page.waitForTimeout(900);

    await area.evaluate((el) => { el.focus(); el.setSelectionRange(0, 3); });
    await area.press('Tab');
    await expect(area).toHaveValue('  a\n  b');
    expect(await page.evaluate(() => state.meta.css)).toBe('  a\n  b');
    expect(await page.evaluate(() => {
      const el = document.getElementById('codeArea');
      return [el.selectionStart, el.selectionEnd];
    })).toEqual([0, 7]);

    await area.press('Shift+Tab');
    await expect(area).toHaveValue('a\nb');
    expect(await page.evaluate(() => state.meta.css)).toBe('a\nb');

    await area.evaluate((el) => { el.focus(); el.setSelectionRange(0, 0); });
    await area.press('Tab');
    await expect(area).toHaveValue('  a\nb');
    const count = await page.evaluate(() => document.getElementById('codeCount').textContent);
    expect(count).toBe('5 characters');
    await page.waitForTimeout(900);
    const draft = await page.evaluate(() => JSON.parse(localStorage.getItem(STORE)).meta.css);
    expect(draft).toBe('  a\nb');
  });

  test('the HTML import tool starts a clean new website and updates the address', async ({ page }) => {
    await boot(page);
    const before = await page.evaluate(() => {
      addEl('h2', { text: 'Old block' });
      state.code = { files: [{ name: 'old.html', text: '<p>old virtual</p>' }], active: 'old.html', preview: 'old.html' };
      setViewport('m', true);
      state.multi = ['stale'];
      save(true);
      return activeProjectId;
    });

    await page.evaluate(() => WFTools.importHtml());
    await page.locator('#impText').fill('<!doctype html><html><head><title>Imported site</title></head><body><main><h1>Imported page</h1></main></body></html>');
    await page.locator('#impRun').click();
    await expect.poll(() => page.evaluate(() => state.name), { timeout: 10000 }).toBe('Imported site');

    const after = await page.evaluate(() => ({
      id: activeProjectId,
      pages: state.pages.map((p) => ({ name: p.name, num: p.num, blocks: p.els.length })),
      files: state.code.files.map((f) => f.name),
      vp: state.vp,
      multi: state.multi,
      hash: location.hash,
      list: projectList().map((p) => ({ id: p.id, num: p.num, name: p.name, old: p.pages && p.pages[0] && p.pages[0].els && p.pages[0].els[0] && p.pages[0].els[0].text }))
    }));
    expect(after.id).not.toBe(before);
    expect(after.pages).toEqual([{ name: 'Imported site', num: 1, blocks: 1 }]);
    expect(after.files).toEqual(['index.html', 'styles.css', 'script.js']);
    expect(after.vp).toBe('d');
    expect(after.multi).toEqual([]);
    expect(after.hash).toMatch(/^#\/project\/\d+\/page\/1$/);
    const old = after.list.find((p) => p.id === before);
    expect(old).toBeTruthy();
    expect(old.old).toBe('Old block');
    const fresh = after.list.find((p) => p.id === after.id);
    expect(fresh).toBeTruthy();
    expect(fresh.num).toBeGreaterThan(0);
  });
});
