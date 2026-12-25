const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages && state.pages.length >= 1;
const PAGES = ['/', '/dashboard.html', '/store.html', '/guide.html', '/code-guide.html', '/changelog.html', '/privacy.html', '/terms.html', '/sitemap.html', '/404.html'];

async function waitLang(page, code) {
  await page.waitForFunction((c) => window.WFi18n && WFi18n.getLang() === c, code, { timeout: 15000 });
  await page.evaluate(() => (window.WFi18n && WFi18n.ready ? WFi18n.ready() : null));
  await page.waitForTimeout(150);
}

test.describe('Public page language and code tab sync', () => {
  test('browser language sets the default and English browsers start on EN-GB', async ({ browser }) => {
    const fr = await browser.newContext({ locale: 'fr-FR' });
    const page = await fr.newPage();
    await page.goto('/index.html');
    await waitLang(page, 'fr');
    await expect(page.locator('#wfLangBtn')).toBeVisible();
    await expect(page.locator('#wfLangBtn .wf-lang-code')).toHaveText('FR');
    await expect(page.locator('#title')).not.toHaveText('Build a website in your browser.');
    expect(await page.evaluate(() => document.documentElement.lang)).toBe('fr');
    await expect(page.locator('#wfSettingsLink')).toHaveCount(0);
    await expect(page.locator('.wf-top-tools .wf-settings-link')).toHaveCount(0);
    await expect(page.locator('#wfSettingsModal')).toHaveCount(0);
    await fr.close();

    const en = await browser.newContext({ locale: 'en-US' });
    const us = await en.newPage();
    await us.goto('/index.html');
    await waitLang(us, 'en-GB');
    await expect(us.locator('#wfLangBtn .wf-lang-code')).toHaveText('EN-GB');
    await expect(us.locator('#title')).toHaveText('Build a website in your browser.');
    await en.close();
  });

  test('a language chosen on one page carries to every public page', async ({ page }) => {
    await page.goto('/index.html');
    await page.locator('#wfLangBtn').click();
    await page.locator('[data-wf-lang="es"]').click();
    await waitLang(page, 'es');
    await expect(page.locator('#wfLangBtn .wf-lang-code')).toHaveText('ES');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('webforge.studio.settings.v1') || '{}').uiLang);
    expect(saved).toBe('es');

    for (const path of PAGES) {
      await page.goto(path, { waitUntil: 'load' });
      await waitLang(page, 'es');
      await expect(page.locator('#wfLangBtn'), path).toBeVisible();
      await expect(page.locator('#wfLangBtn .wf-lang-code'), path).toHaveText('ES');
      expect(await page.evaluate(() => document.documentElement.lang), path).toBe('es');
      const text = await page.locator('h1, #headline').first().textContent();
      expect(text, path).not.toMatch(/Build a website in your browser|Your websites|Changelog|Privacy Policy|Terms of Service|That page is not here/);
      await expect(page.locator('#wfSettingsLink'), path).toHaveCount(0);
      await expect(page.locator('.wf-top-tools .wf-settings-link'), path).toHaveCount(0);
      await expect(page.locator('#wfSettingsModal'), path).toHaveCount(0);
      const before = page.url();
      await page.locator('#wfLangBtn').click();
      await expect(page.locator('#wfLangMenu'), path).toBeVisible();
      await expect(page.locator('#wfLangMenu [data-wf-lang="es"]'), path).toHaveAttribute('aria-selected', 'true');
      await page.keyboard.press('Escape');
      await expect(page.locator('#wfLangMenu'), path).toBeHidden();
      expect(page.url(), path).toBe(before);
    }
  });

  test('all 27 languages translate public pages and keep right to left direction', async ({ page }) => {
    await page.goto('/index.html');
    await waitLang(page, 'en-GB');
    const out = await page.evaluate(async () => {
      const res = {};
      for (const l of WFi18n.langs) {
        WFi18n.setLang(l.code, { persist: false });
        await WFi18n.ready();
        res[l.code] = {
          lang: document.documentElement.lang,
          dir: document.documentElement.dir,
          title: WFi18n.t('Build a website in your browser.'),
          label: WFi18n.t('Language')
        };
      }
      WFi18n.setLang('en-GB', { persist: false });
      return res;
    });
    expect(Object.keys(out).length).toBe(27);
    for (const code of Object.keys(out)) {
      expect(out[code].lang, code).toBe(code);
      expect(out[code].dir, code).toBe(['ar', 'he'].includes(code) ? 'rtl' : 'ltr');
      if (code !== 'en-GB' && code !== 'en-US') {
        expect(out[code].title, code).not.toBe('Build a website in your browser.');
        expect(out[code].label, code).not.toBe('Language');
      }
    }
  });

  test('mobile shows the language dropdown with no settings icon on public pages', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    for (const path of PAGES) {
      await page.goto(path, { waitUntil: 'load' });
      await waitLang(page, 'en-GB');
      await expect(page.locator('#wfLangBtn'), path).toBeVisible();
      const box = await page.locator('#wfLangBtn').boundingBox();
      expect(box, path).toBeTruthy();
      expect(box.x, path).toBeGreaterThan(0);
      expect(box.x + box.width, path).toBeLessThanOrEqual(376);
      await expect(page.locator('#wfSettingsLink'), path).toHaveCount(0);
      await expect(page.locator('.wf-settings-link'), path).toHaveCount(0);
      await expect(page.locator('#wfSettingsModal'), path).toHaveCount(0);
    }
    await page.goto('/guide.html');
    await waitLang(page, 'en-GB');
    const before = page.url();
    await page.locator('#wfLangBtn').click();
    await expect(page.locator('#wfLangMenu')).toBeVisible();
    await page.locator('[data-wf-lang="fr"]').click();
    await waitLang(page, 'fr');
    await expect(page.locator('#wfLangBtn .wf-lang-code')).toHaveText('FR');
    await expect(page.locator('#wfLangMenu')).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.lang)).toBe('fr');
    expect(page.url()).toBe(before);
  });

  test('the studio keeps its settings icon and language dropdown', async ({ page }) => {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await expect(page.locator('#studioTopTools .wf-lang-btn')).toBeVisible();
    await expect(page.locator('#settingsBtn')).toBeVisible();
    await expect(page.locator('#studioTopTools .wf-settings-link')).toHaveCount(0);
    await page.evaluate(() => document.getElementById('settingsBtn').click());
    await expect(page.locator('#m-settings')).toHaveClass(/open/);
  });

  test('the studio phone view keeps its settings gear and language dropdown', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await expect(page.locator('#phoneView')).toBeVisible();
    await expect(page.locator('#phoneTools .wf-lang-btn')).toBeVisible();
    const gear = page.locator('#phoneTools .wf-settings-link');
    await expect(gear).toBeVisible();
    await gear.click();
    await expect(page.locator('#m-settings')).toHaveClass(/open/);
    await expect(page.locator('#settingsNav [data-set-tab="language"]')).toHaveClass(/on/);
    await expect(page.locator('#m-settings [data-set-pane="language"]')).toBeVisible();
  });

  test('a failed language download retries when selected again', async ({ page }) => {
    await page.route('**/i18n/fr.json', (route) => route.abort());
    await page.addInitScript(() => localStorage.setItem('webforge.studio.settings.v1', JSON.stringify({ uiLang: 'fr' })));
    await page.goto('/index.html');
    await page.waitForFunction(() => window.WFi18n && WFi18n.getLang() === 'fr');
    await page.evaluate(() => WFi18n.ready());
    await expect(page.locator('#title')).toHaveText('Build a website in your browser.');
    await page.unroute('**/i18n/fr.json');
    await page.evaluate(() => WFi18n.setLang('fr', { persist: false }));
    await page.evaluate(() => WFi18n.ready());
    await expect(page.locator('#title')).not.toHaveText('Build a website in your browser.');
    await expect(page.locator('#wfLangBtn .wf-lang-code')).toHaveText('FR');
  });

  test('an open studio follows a language change made on a public page', async ({ context, page }) => {
    await page.goto('/index.html');
    await waitLang(page, 'en-GB');
    const studio = await context.newPage();
    await studio.goto('/studio.html?new');
    await studio.waitForFunction(() => window.__wfReady === true && typeof state !== 'undefined' && state.pages, null, { timeout: 30000 });
    expect(await studio.evaluate(() => prefs.uiLang)).toBe('en-GB');
    await page.locator('#wfLangBtn').click();
    await page.locator('[data-wf-lang="fr"]').click();
    await studio.waitForFunction(() => prefs.uiLang === 'fr' && WFi18n.getLang() === 'fr', null, { timeout: 10000 });
    await studio.evaluate(() => savePrefs());
    await page.reload();
    await waitLang(page, 'fr');
    await expect(page.locator('#wfLangBtn .wf-lang-code')).toHaveText('FR');
    await studio.close();
  });

  test('code tab edits the visual builder output and stays in sync', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
    await page.evaluate(() => {
      addEl('h1', { text: 'Visual heading' });
      addEl('p', { text: 'Visual copy' });
      const about = newPage('About', 'about', []);
      state.pages.push(about);
      state.pageId = about.id;
      addEl('h1', { text: 'Second page heading' });
      syncPage(); render(); save(true);
    });

    await page.locator('#modeSwitch [data-workmode="code"]').click();
    await expect(page.locator('#codeView')).toBeVisible();
    const files = await page.evaluate(() => state.code.files.map((f) => f.name));
    expect(files).toContain('index.html');
    expect(files).toContain('about.html');
    expect(files).toContain('styles.css');
    expect(files).toContain('script.js');
    await expect(page.locator('#cbInput')).toHaveValue(/Visual heading/);

    await page.evaluate(() => {
      const f = cbFile('index.html');
      const value = f.text.replace('Visual heading', 'Edited in code');
      document.getElementById('cbInput').value = value;
      state.code.active = 'index.html';
      cbOnInput();
    });
    await page.locator('#modeSwitch [data-workmode="visual"]').click();
    await expect(page.locator('#codeView')).toBeHidden();
    const out = await page.evaluate(() => ({
      text: state.pages[0].els.find((e) => e.type === 'h1').text,
      exported: buildHtml().includes('Edited in code')
    }));
    expect(out).toEqual({ text: 'Edited in code', exported: true });

    await page.locator('#modeSwitch [data-workmode="code"]').click();
    await page.locator(`#cbFileList [data-cb-open="styles.css"]`).click();
    await page.evaluate(() => {
      const f = cbFile('styles.css');
      document.getElementById('cbInput').value = f.text + '\nbody { background: rgb(12, 34, 56); }';
      cbOnInput();
    });
    await page.locator('#modeSwitch [data-workmode="visual"]').click();
    expect(await page.evaluate(() => buildHtml().includes('rgb(12, 34, 56)'))).toBe(true);
    expect(errors).toEqual([]);
  });
});
