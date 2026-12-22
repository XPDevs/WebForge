const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;

async function boot(page) {
  await page.goto('/studio.html?new');
  await page.waitForFunction(READY, null, { timeout: 30000 });
  await page.waitForFunction(STUDIO, null, { timeout: 30000 });
}

test.describe('Studio language and site language', () => {
  test('the studio defaults to British English and lists 27 languages', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await boot(page);

    const info = await page.evaluate(() => {
      const sel = document.getElementById('setUiLang');
      const opts = Array.from(sel.options).map((o) => ({ code: o.value, label: o.textContent }));
      const welcome = Array.from(document.getElementById('welcomeLang').options).map((o) => o.value);
      return {
        prefs: prefs.uiLang,
        site: state.meta.lang,
        htmlLang: document.documentElement.lang,
        dir: document.documentElement.dir,
        opts,
        welcome,
        count: WFi18n.langs.length,
        toastEl: !!document.getElementById('toast'),
        toastMsgEl: !!document.getElementById('toastMsg')
      };
    });

    expect(info.prefs).toBe('en-GB');
    expect(info.site).toBe('en-GB');
    expect(info.htmlLang).toBe('en-GB');
    expect(info.dir).toBe('ltr');
    expect(info.count).toBe(27);
    expect(info.opts[0]).toEqual({ code: 'en-GB', label: 'English (United Kingdom)' });
    expect(info.opts[1].code).toBe('en-US');
    const codes = info.opts.map((o) => o.code);
    for (const code of ['fr', 'es', 'de', 'it', 'pt', 'ja', 'zh-CN', 'zh-TW', 'ko-KR', 'ko-KP', 'ar', 'he']) {
      expect(codes).toContain(code);
    }
    expect(info.welcome).toEqual(codes);
    expect(info.toastEl).toBe(false);
    expect(info.toastMsgEl).toBe(false);
    expect(errors).toEqual([]);
  });

  test('changing the studio language translates the interface and a default site follows it', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await boot(page);

    await page.evaluate(() => {
      addEl('h2', { text: 'Websites' });
      save(true);
      commit();
    });
    await page.evaluate(() => openSettings('language'));
    await page.locator('#setUiLang').selectOption('fr');

    await expect(page.locator('#homeBtn')).toHaveText('Sites');
    await expect(page.locator('#settingsNav [data-set-tab="language"]')).toContainText('Langue');
    await expect(page.locator('#addPage')).toContainText('Nouvelle page');
    await expect(page.locator('#m-settings .modal-h h2')).toHaveText('Paramètres du studio');

    // Dynamic interface text is translated as it is written.
    await page.evaluate(() => { document.getElementById('saveState').textContent = 'Saved locally'; });
    await expect(page.locator('#saveState')).toHaveText('Enregistré localement');

    // The page being built keeps its own text.
    await expect(page.locator('.cel-content')).toContainText('Websites');

    const out = await page.evaluate(() => {
      const files = exportZipFiles();
      const html = files.find((f) => f.name === 'index.html').text;
      return {
        prefs: prefs.uiLang,
        site: state.meta.lang,
        htmlLang: document.documentElement.lang,
        dir: document.documentElement.dir,
        exportLang: (html.match(/<html lang="([^"]+)"/) || [])[1],
        pgLang: document.getElementById('pgLang').value,
        settingsLang: document.getElementById('setLang').value
      };
    });
    expect(out.prefs).toBe('fr');
    expect(out.site).toBe('fr');
    expect(out.htmlLang).toBe('fr');
    expect(out.dir).toBe('ltr');
    expect(out.exportLang).toBe('fr');
    expect(out.pgLang).toBe('fr');
    expect(out.settingsLang).toBe('fr');

    await page.evaluate(() => save(true));
    await page.waitForTimeout(350);
    await page.reload();
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
    expect(await page.evaluate(() => WFi18n.getLang())).toBe('fr');
    expect(await page.evaluate(() => state.meta.lang)).toBe('fr');
    await expect(page.locator('#homeBtn')).toHaveText('Sites');
    expect(errors).toEqual([]);
  });

  test('the site language can differ from the studio language', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => {
      state.meta.lang = 'ja';
      syncPage();
      syncSettingsUI();
      openSettings('language');
    });
    await page.locator('#setUiLang').selectOption('es');
    let out = await page.evaluate(() => {
      const html = buildHtml();
      return {
        ui: prefs.uiLang,
        site: state.meta.lang,
        htmlLang: document.documentElement.lang,
        exportLang: (html.match(/<html lang="([^"]+)"/) || [])[1],
        home: document.getElementById('homeBtn').textContent
      };
    });
    expect(out.ui).toBe('es');
    expect(out.site).toBe('ja');
    expect(out.htmlLang).toBe('es');
    expect(out.exportLang).toBe('ja');
    expect(out.home).toContain('Sitios');

    await page.locator('#setUiLang').selectOption('de');
    out = await page.evaluate(() => ({ ui: prefs.uiLang, site: state.meta.lang, home: document.getElementById('homeBtn').textContent }));
    expect(out.ui).toBe('de');
    expect(out.site).toBe('ja');
    expect(out.home).toContain('Websites');

    // A site language chosen by hand also works from the page panel.
    await page.evaluate(() => {
      const pg = document.getElementById('pgLang');
      pg.value = 'ko-KP';
      pg.dispatchEvent(new Event('input', { bubbles: true }));
      save(true);
    });
    expect(await page.evaluate(() => state.meta.lang)).toBe('ko-KP');
  });

  test('the welcome screen has its own language picker', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => document.getElementById('welcome').classList.add('open'));
    await page.locator('#welcomeLang').selectOption('ja');
    await expect(page.locator('#welcomeLang')).toHaveValue('ja');
    const out = await page.evaluate(() => ({ ui: prefs.uiLang, site: state.meta.lang, htmlLang: document.documentElement.lang }));
    expect(out).toEqual({ ui: 'ja', site: 'ja', htmlLang: 'ja' });
  });

  test('every language translates the interface, sets the direction and keeps Korean variants apart', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => { addEl('h2', { text: 'Test' }); });
    const out = await page.evaluate(() => {
      const res = {};
      for (const l of WFi18n.langs) {
        WFi18n.setLang(l.code);
        res[l.code] = {
          settings: WFi18n.t('Studio settings'),
          websites: WFi18n.t('Websites'),
          themeColour: WFi18n.t('Theme colour'),
          dir: document.documentElement.dir,
          lang: document.documentElement.lang
        };
      }
      WFi18n.setLang('en-GB');
      return res;
    });
    for (const code of Object.keys(out)) {
      expect(out[code].lang, code).toBe(code);
      expect(out[code].dir, code).toBe(['ar', 'he'].includes(code) ? 'rtl' : 'ltr');
      if (code === 'en-GB' || code === 'en-US') continue;
      expect(out[code].settings, code).not.toBe('Studio settings');
    }
    expect(out['en-GB'].themeColour).toBe('Theme colour');
    expect(out['en-US'].themeColour).toBe('Theme color');
    expect(out['ko-KR'].websites).toBe('웹사이트');
    expect(out['ko-KP'].websites).toBe('웹페지');

    const us = await page.evaluate(() => {
      WFi18n.setLang('en-US');
      const res = {
        centre: WFi18n.t('Centre horizontally'),
        surface: WFi18n.t('Colour and surface'),
        text: WFi18n.t('Text colour'),
        org: WFi18n.t('Course, client or organisation')
      };
      WFi18n.setLang('en-GB');
      return res;
    });
    expect(us).toEqual({
      centre: 'Center horizontally',
      surface: 'Color and surface',
      text: 'Text color',
      org: 'Course, client or organization'
    });

    const rtl = await page.evaluate(() => {
      WFi18n.setLang('ar');
      const dir = (sel) => { const el = document.querySelector(sel); return el ? getComputedStyle(el).direction : 'missing'; };
      const res = { html: document.documentElement.dir, canvas: dir('#canvas'), cel: dir('#canvas .cel'), code: dir('#cbInput') };
      WFi18n.setLang('en-GB');
      return res;
    });
    expect(rtl).toEqual({ html: 'rtl', canvas: 'ltr', cel: 'ltr', code: 'ltr' });
  });

  test('a site language chosen by hand does not follow later studio language changes', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => openSettings('language'));
    await page.locator('#setUiLang').selectOption('fr');
    expect(await page.evaluate(() => state.meta.lang)).toBe('fr');
    await page.locator('#setLang').fill('en-GB');
    await page.locator('#setLang').dispatchEvent('change');
    expect(await page.evaluate(() => ({ site: state.meta.lang, custom: state.meta.langUser }))).toEqual({ site: 'en-GB', custom: true });
    await page.locator('#setUiLang').selectOption('de');
    const out = await page.evaluate(() => ({ ui: prefs.uiLang, site: state.meta.lang }));
    expect(out).toEqual({ ui: 'de', site: 'en-GB' });
  });

  test('the dashboard uses the studio language setting', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => {
      const k = 'webforge.studio.settings.v1';
      const p = JSON.parse(localStorage.getItem(k) || '{}');
      p.uiLang = 'ar';
      localStorage.setItem(k, JSON.stringify(p));
    });
    await page.goto('/dashboard.html');
    await page.waitForFunction(() => window.WFRoutes !== undefined, null, { timeout: 30000 });
    const out = await page.evaluate(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir }));
    expect(out).toEqual({ lang: 'ar', dir: 'rtl' });
  });

  test('toasts are gone after actions that used to announce themselves', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => {
      addEl('img', { src: 'https://example.com/one.jpg', alt: 'One' });
      addEl('h2', { text: 'Hello' });
    });
    await expect(page.locator('#toast')).toHaveCount(0);
    await page.evaluate(() => document.querySelector('.ptab[data-pane="style"]').click());
    await expect(page.locator('#styleBody')).toBeVisible();
    await expect(page.locator('#toast')).toHaveCount(0);
  });

  test('every language translates all block names and categories and the insert panel uses them', async ({ page }) => {
    await boot(page);
    await page.evaluate(() => { save(true); commit(); });
    await page.evaluate(() => openSettings('language'));
    await page.locator('#setUiLang').selectOption('fr');
    await expect(page.locator('#homeBtn')).toHaveText('Sites');
    await page.locator('#setDone').click();
    await page.locator('.ptab[data-pane="insert"]').click();
    await expect(page.locator('#catChips .chip[data-cat="All"]')).toHaveText('Tous');
    await expect(page.locator('#catChips .chip[data-cat="Layout"]')).toHaveText('Mise en page');
    await expect(page.locator('.el-card[data-type="h1"] .lb')).toHaveText('Titre 1');
    await expect(page.locator('.el-card[data-type="p"] .lb')).toHaveText('Paragraphe');
    await expect(page.locator('#elSearch')).toHaveAttribute('placeholder', 'Rechercher des blocs ' + await page.evaluate(() => Object.keys(REG).length));

    await page.evaluate(() => addEl('h1', { text: 'Bonjour' }));
    await expect(page.locator('#layerList .layer .ln').last()).toHaveText('Titre 1');
    await page.locator('.ptab[data-pane="style"]').click();
    await expect(page.locator('#styleBody .sel-head h3')).toHaveText('Titre 1');
    await expect(page.locator('#typeSwitch option:checked')).toContainText('Titre 1');
    await page.locator('.ptab[data-pane="insert"]').click();
    await page.locator('#elSearch').fill('Titre');
    await expect(page.locator('.el-card[data-type="h1"]')).toHaveCount(1);

    const missing = await page.evaluate(() => {
      const labels = [...new Set([...Object.values(REG).map((r) => r.lb), ...CATS])];
      const out = [];
      for (const l of WFi18n.langs) {
        if (l.code === 'en-GB') continue;
        WFi18n.setLang(l.code);
        for (const k of labels) {
          const v = WFi18n.t(k);
          if (!v || !/\S/.test(v)) out.push(l.code + ':blank:' + k);
        }
        for (const k of ['Heading 1', 'Paragraph', 'Feature card', 'Search {n} blocks']) {
          if (l.code !== 'en-US' && WFi18n.t(k) === k) out.push(l.code + ':same:' + k);
        }
      }
      WFi18n.setLang('en-GB');
      out.push(WFi18n.getLang());
      return out;
    });
    expect(missing).toEqual(['en-GB']);
  });

  test('changing the website language translates the studio and element names too', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await boot(page);
    await page.evaluate(() => { addEl('h1', { text: 'Hello' }); openSettings('language'); });
    await expect(page.locator('.el-card[data-type="h1"] .lb')).toHaveText('Heading 1');

    await page.locator('#setLang').fill('fr');
    await page.locator('#setLang').dispatchEvent('change');
    await expect(page.locator('#homeBtn')).toHaveText('Sites');
    await expect(page.locator('#addPage')).toContainText('Nouvelle page');
    await expect(page.locator('.el-card[data-type="h1"] .lb').first()).toHaveText('Titre 1');
    await expect(page.locator('#layerList .layer .ln').last()).toHaveText('Titre 1');
    let out = await page.evaluate(() => ({ ui: prefs.uiLang, site: state.meta.lang, siteCustom: state.meta.langUser, pgLang: document.getElementById('pgLang').value }));
    expect(out).toEqual({ ui: 'fr', site: 'fr', siteCustom: true, pgLang: 'fr' });

    // The language field inside the page panel changes the site language and the studio language.
    await page.locator('#setDone').click();
    await page.locator('.ptab[data-rpane="page"]').click();
    await page.locator('#pgLang').selectOption('es');
    await expect(page.locator('#homeBtn')).toHaveText('Sitios');
    await expect(page.locator('.el-card[data-type="h1"] .lb').first()).toHaveText('Título 1');
    await expect(page.locator('#layerList .layer .ln').last()).toHaveText('Título 1');
    out = await page.evaluate(() => ({ ui: prefs.uiLang, site: state.meta.lang, htmlLang: document.documentElement.lang }));
    expect(out).toEqual({ ui: 'es', site: 'es', htmlLang: 'es' });
    expect(errors).toEqual([]);
  });

  test('the dashboard translates dynamic counts and actions', async ({ page }) => {
    await boot(page);
    await page.evaluate(async () => {
      addEl('h1', { text: 'Hello' });
      await persistNow();
      const k = 'webforge.studio.settings.v1';
      const p = JSON.parse(localStorage.getItem(k) || '{}');
      p.uiLang = 'fr';
      localStorage.setItem(k, JSON.stringify(p));
    });
    await page.goto('/dashboard.html');
    await expect(page.locator('.site')).toHaveCount(1);
    const expected = await page.evaluate(() => ({
      count: WFi18n.t('{n} website', { n: 1 }),
      page: WFi18n.t('{n} page', { n: 1 }),
      block: WFi18n.t('{n} block', { n: 1 }),
      saved: WFi18n.t('Saved {when}', { when: WFi18n.t('just now') }),
      open: WFi18n.t('Open')
    }));
    await expect(page.locator('#count')).toHaveText(expected.count);
    await expect(page.locator('.site-meta')).toContainText(expected.page);
    await expect(page.locator('.site-meta')).toContainText(expected.block);
    await expect(page.locator('.site-meta')).toContainText(expected.saved);
    await expect(page.locator('.site-open')).toContainText(expected.open);
  });

  test('user page names stay as written while the page panel, Check tab and device controls translate', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await boot(page);
    await page.evaluate(() => { addEl('h1', { text: 'Bonjour' }); addEl('h1', { text: 'Encore' }); });
    await page.evaluate(() => openSettings('language'));
    await page.locator('#setUiLang').selectOption('fr');
    await page.locator('#setDone').click();

    const labels = await page.evaluate(() => ({
      currentPage: WFi18n.t('Current page'),
      tabletVersion: WFi18n.t('{name} version', { name: WFi18n.t('Tablet') }),
      hideOn: WFi18n.t('Hide on {name}', { name: WFi18n.t('Tablet') }),
      order: WFi18n.t('Order'),
      width: WFi18n.t('Width %'),
      space: WFi18n.t('Space above, px'),
      auditTitle: WFi18n.t('{name} has no page title', { name: 'Home' }),
      select: WFi18n.t('Select')
    }));

    await page.locator('.ptab[data-rpane="page"]').click();
    await expect(page.locator('#pageSelect')).toHaveAttribute('aria-label', labels.currentPage);
    await expect(page.locator('#pageSelect option').first()).toHaveText('Home');
    await expect(page.locator('#seoTitle')).toHaveText('Home');
    await expect(page.locator('#seoTitle')).not.toHaveText('Maison');

    await page.locator('.ptab[data-rpane="check"]').click();
    await expect(page.locator('#auditList')).toContainText(labels.auditTitle);
    await expect(page.locator('#auditList')).toContainText(labels.select);
    await expect(page.locator('#auditList')).not.toContainText('Maison');

    await page.evaluate(() => { state.vp = 't'; syncStyle(); });
    await expect(page.locator('#styleBody')).toContainText(labels.tabletVersion);
    await expect(page.locator('#styleBody')).toContainText(labels.hideOn);
    await expect(page.locator('#styleBody')).toContainText(labels.order);
    await expect(page.locator('#styleBody')).toContainText(labels.width);
    await expect(page.locator('#styleBody')).toContainText(labels.space);
    await expect(page.locator('#styleBody')).not.toContainText('Tablet version');
    expect(errors).toEqual([]);
  });
});
