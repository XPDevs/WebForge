const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;

async function openStudio(page, query = '?new') {
  await page.goto('/studio.html' + query);
  await page.waitForFunction(READY, null, { timeout: 30000 });
  await page.waitForFunction(STUDIO, null, { timeout: 30000 });
}

test.describe('Routes, clean addresses and the service worker', () => {
  test('route numbers stay unique and relative times use singular units', async ({ page }) => {
    await openStudio(page);
    const res = await page.evaluate(() => {
      const dupes = [
        { id: 'a', num: 2, created: 1 },
        { id: 'b', num: 2, created: 2 },
        { id: 'c', created: 3 },
        { id: 'd', num: 2, created: 4 }
      ];
      WFRoutes.ensureProjectNums(dupes);
      const withNull = [{ num: 5 }, null, {}];
      WFRoutes.ensureProjectNums(withNull);
      const found = WFRoutes.findProject(dupes, 3);
      return {
        nums: dupes.map((p) => p.num),
        next: WFRoutes.nextProjectNum(withNull),
        found: found && found.id,
        hour: WFRoutes.when(Date.now() - 3600 * 1000),
        day: WFRoutes.when(Date.now() - 86400 * 1000),
        none: WFRoutes.when(0)
      };
    });
    expect(res.nums).toEqual([2, 3, 4, 5]);
    expect(res.next).toBe(7);
    expect(res.found).toBe('b');
    expect(res.hour).toBe('1 hour ago');
    expect(res.day).toBe('1 day ago');
    expect(res.none).toBe('not saved yet');
  });

  test('clean addresses keep file case and clean links whose href changes later', async ({ page }) => {
    await page.goto('/index.html');
    const paths = await page.evaluate(() => ({
      mixed: WFCleanUrls.cleanPath('/MyPage.html'),
      index: WFCleanUrls.cleanPath('/docs/index.html'),
      notFound: WFCleanUrls.cleanPath('/404.html')
    }));
    expect(paths.mixed).toBe('/MyPage');
    expect(paths.index).toBe('/docs/');
    expect(paths.notFound).toBe('/404.html');

    await page.evaluate(() => {
      const a = document.createElement('a');
      a.id = 'later-link';
      a.href = 'store.html';
      a.textContent = 'Store';
      document.body.appendChild(a);
    });
    await expect.poll(() => page.locator('#later-link').getAttribute('href')).toMatch(/\/store$/);
    await page.evaluate(() => document.getElementById('later-link').setAttribute('href', 'guide.html?x=1#y'));
    await expect.poll(() => page.locator('#later-link').getAttribute('href')).toMatch(/\/guide\?x=1#y$/);
  });

  test('guide titles keep the site name from the page head', async ({ page }) => {
    await page.goto('/guide.html');
    await page.waitForFunction(() => document.body.classList.contains('docs-ready'));
    const guideTitle = await page.title();
    expect(guideTitle).toContain('· WebForge Studio');
    expect(guideTitle).not.toContain('Studio guide');
    await page.goto('/code-guide.html');
    await page.waitForFunction(() => document.body.classList.contains('docs-ready'));
    const codeTitle = await page.title();
    expect(codeTitle).toContain('· WebForge Studio');
    expect(codeTitle).not.toContain('WebForge Studio guide');
  });

  test('service worker keeps its own caches and only maps one clean segment', async ({ page }) => {
    await page.goto('/index.html');
    const res = await page.evaluate(async () => {
      const src = await (await fetch('/sw.js')).text();
      const clean = src.match(/const CLEAN = \{[\s\S]*?\};/)[0];
      const fn = src.match(/function cleanTarget\(url\) \{[\s\S]*?\n\}/)[0];
      const scope = 'https://example.test/WebForge/';
      const run = new Function('self', clean + '\n' + fn + '\nreturn cleanTarget;')({ registration: { scope } });
      const installAt = src.indexOf("addEventListener('install'");
      const activateAt = src.indexOf("addEventListener('activate'");
      const messageAt = src.indexOf("addEventListener('message'");
      const install = src.slice(installAt, activateAt);
      const activate = src.slice(activateAt, messageAt);
      return {
        store: run(new URL('https://example.test/WebForge/store')),
        root: run(new URL('https://example.test/WebForge/')),
        query: run(new URL('https://example.test/WebForge/code-guide?x=1')),
        deep: run(new URL('https://example.test/WebForge/a/b/store')),
        outside: run(new URL('https://example.test/Other/store')),
        otherOrigin: run(new URL('https://other.test/WebForge/store')),
        installSkips: /self\.skipWaiting\(\)/.test(install),
        activateFilter: /key\.indexOf\('webforge-'\) === 0/.test(activate)
      };
    });
    expect(res.store).toBe('./store.html');
    expect(res.root).toBe('./index.html');
    expect(res.query).toBe('./code-guide.html');
    expect(res.deep).toBeNull();
    expect(res.outside).toBeNull();
    expect(res.otherOrigin).toBeNull();
    expect(res.installSkips).toBe(false);
    expect(res.activateFilter).toBe(true);
  });
});

test.describe('Recovery and versions', () => {
  test('undo history after an undo is not replaced by stale saved history', async ({ page }) => {
    await openStudio(page);
    await page.evaluate(() => {
      addEl('h2', { text: 'One' });
      addEl('h2', { text: 'Two' });
      addEl('h2', { text: 'Three' });
    });
    await expect.poll(() => page.evaluate(() => hist.length)).toBeGreaterThan(1);
    await page.waitForTimeout(1500);
    await page.evaluate(() => undo());
    await expect.poll(() => page.evaluate(() => state.els.length)).toBe(2);
    await page.waitForTimeout(150);

    await page.reload();
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
    await page.waitForTimeout(1400);
    const after = await page.evaluate(() => ({
      len: hist.length,
      hidx,
      match: hist[hidx] === snapshot(),
      els: state.els.length,
      texts: state.els.map((e) => e.text)
    }));
    expect(after.els).toBe(2);
    expect(after.match).toBe(true);
    expect(after.hidx).toBe(after.len - 1);
    expect(after.texts).toEqual(['One', 'Two']);

    await page.evaluate(() => addEl('h2', { text: 'Four' }));
    await expect.poll(() => page.evaluate(() => state.els.length)).toBe(3);
    await page.waitForTimeout(1200);
    const undone = await page.evaluate(() => {
      undo();
      return { n: state.els.length, top: hist[hidx] === snapshot(), texts: state.els.map((e) => e.text) };
    });
    expect(undone.n).toBe(2);
    expect(undone.top).toBe(true);
    expect(undone.texts).toEqual(['One', 'Two']);
  });

  test('restoring a backup replaces the active website after reload', async ({ page }) => {
    await openStudio(page);
    await page.evaluate(async () => {
      state.name = 'Old website';
      addEl('h2', { text: 'Old block' });
      await save(true);
      await persistNow();
    });
    await page.waitForTimeout(400);
    const payload = await page.evaluate(() => {
      const row = projectsCache.find((p) => p.id === activeProjectId);
      const copy = JSON.parse(JSON.stringify(row));
      copy.name = 'Restored website';
      copy.updated = Date.now() + 5000;
      copy.pages[0].els[0].text = 'Restored block';
      return { projects: [copy], components: [], assets: [] };
    });
    await page.setInputFiles('#backupFileInput', {
      name: 'backup.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(payload))
    });
    await page.waitForSelector('#m-confirm.open');
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'load', timeout: 15000 }),
      page.click('#confirmYes')
    ]);
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
    await page.waitForTimeout(600);
    const after = await page.evaluate(async () => {
      const rows = await dbAll('projects');
      const row = rows.find((p) => p.id === activeProjectId);
      return {
        name: state.name,
        text: state.els[0] && state.els[0].text,
        rowName: row && row.name,
        rowText: row && row.pages[0].els[0] && row.pages[0].els[0].text
      };
    });
    expect(after.name).toBe('Restored website');
    expect(after.text).toBe('Restored block');
    expect(after.rowName).toBe('Restored website');
    expect(after.rowText).toBe('Restored block');
  });

  test('restoring a named version keeps the code files and collections', async ({ page }) => {
    await openStudio(page);
    await page.evaluate(() => {
      state.code.files.push({ name: 'extra.html', text: '<h1>Extra</h1>' });
      state.collections = [{ id: 'c1', slug: 'posts', name: 'Posts', fields: [], items: [] }];
      addEl('h2', { text: 'Version one' });
      syncRegistry();
    });
    await page.evaluate(() => openVersions(activeProjectId));
    await expect(page.locator('#wfVersions')).toHaveClass(/open/);
    await page.fill('#vName', 'With files');
    await page.click('#vSave');
    await expect(page.locator('#vList')).toContainText('With files');
    await page.evaluate(() => document.querySelector('#wfVersions [data-vclose]').click());

    await page.evaluate(() => {
      state.code.files = state.code.files.filter((f) => f.name !== 'extra.html');
      state.collections = [];
      addEl('h2', { text: 'Later work' });
      syncRegistry();
    });
    await page.evaluate(() => openVersions(activeProjectId));
    await page.locator('#vList [data-vact="restore"]').first().click();
    await expect(page.locator('#m-confirm')).toHaveClass(/open/);
    await page.click('#confirmYes');
    await expect.poll(() => page.evaluate(() => state.code.files.map((f) => f.name))).toContain('extra.html');
    const after = await page.evaluate(() => ({
      cols: state.collections.map((c) => c.slug),
      texts: state.els.map((e) => e.text)
    }));
    expect(after.cols).toEqual(['posts']);
    expect(after.texts).toContain('Version one');
    expect(after.texts).not.toContain('Later work');
  });

  test('folder backups use a second-accurate name and ask for permission again', async ({ page }) => {
    await page.addInitScript(() => {
      window.__backupWrites = {};
      window.__permRequests = 0;
      window.showDirectoryPicker = async () => ({
        name: 'Backup folder',
        queryPermission: async () => 'prompt',
        requestPermission: async () => {
          window.__permRequests++;
          return window.__grantPerm ? 'granted' : 'denied';
        },
        getFileHandle: async (name) => ({
          createWritable: async () => ({
            write: async (text) => { window.__backupWrites[name] = text; },
            close: async () => {}
          })
        })
      });
    });
    await openStudio(page);
    await page.evaluate(() => document.getElementById('setBackupDir').click());
    await page.waitForTimeout(500);
    let res = await page.evaluate(() => ({
      note: document.getElementById('backupNote') && document.getElementById('backupNote').textContent,
      requests: window.__permRequests,
      names: Object.keys(window.__backupWrites)
    }));
    expect(res.requests).toBe(1);
    expect(res.note).toContain('Press Back up now to allow access again');
    expect(res.names).toEqual([]);

    await page.evaluate(() => {
      window.__grantPerm = true;
      document.getElementById('setBackupDir').click();
    });
    await page.waitForTimeout(500);
    res = await page.evaluate(() => {
      const names = Object.keys(window.__backupWrites);
      const payload = names.length ? JSON.parse(window.__backupWrites[names[0]]) : null;
      return { note: document.getElementById('backupNote').textContent, requests: window.__permRequests, names, payload };
    });
    expect(res.requests).toBe(2);
    expect(res.note).toContain('Folder: Backup folder. Last backup');
    expect(res.names.length).toBe(1);
    expect(res.names[0]).toMatch(/^webforge-backup-\d{4}-\d{2}-\d{2}-\d{6}\.json$/);
    expect(res.payload.app).toBe('WebForge Studio');
  });
});

test.describe('Weight, publish and updates', () => {
  test('weight tab shows alone and matches the export sizes', async ({ page }) => {
    await openStudio(page);
    await page.evaluate(() => addEl('h2', { text: 'Measure me' }));
    await page.evaluate(() => qa('.ptab[data-rpane="layers"]')[0].click());
    await expect(page.locator('#pane-layers')).toBeVisible();
    await page.click('#wfWeightTab');
    await expect(page.locator('#pane-weight')).toBeVisible();
    await expect(page.locator('#pane-layers')).toBeHidden();
    await expect(page.locator('#pane-pages')).toBeHidden();
    await expect(page.locator('#pane-check')).toBeHidden();
    const res = await page.evaluate(() => {
      const htmlAndFonts = exportZipFiles().filter((f) => /\.html$/i.test(f.name) || /^fonts\//.test(f.name));
      const total = htmlAndFonts.reduce((n, f) => n + (f.bytes ? f.bytes.length : (f.text || '').length), 0);
      function size(n) {
        if (n < 1024) return n + ' B';
        if (n < 1048576) return (n < 102400 ? (n / 1024).toFixed(1) : Math.round(n / 1024)) + ' KB';
        return (n / 1048576).toFixed(1) + ' MB';
      }
      return { expected: size(total), shown: document.querySelector('#wTotal b').textContent };
    });
    expect(res.shown).toBe(res.expected);
    await page.evaluate(() => qa('.ptab[data-rpane="layers"]')[0].click());
    await expect(page.locator('#pane-weight')).toBeHidden();
    await expect(page.locator('#pane-layers')).toBeVisible();
  });

  test('publish checklist warns about missing descriptions and the publish tab activates', async ({ page }) => {
    await openStudio(page);
    await page.evaluate(() => {
      curPage().title = 'Home';
      syncRegistry();
    });
    const first = await page.evaluate(() => WFMore.publishChecks().find((c) => c.title === 'Page titles and descriptions'));
    expect(first.sev).toBe('warn');
    expect(first.detail).toContain('1 page has no description');
    expect(first.detail).not.toContain('1 pages');

    const formCheck = await page.evaluate(() => {
      addEl('applicationForm', {});
      return WFMore.publishChecks().find((c) => c.title === 'Forms');
    });
    expect(formCheck.sev).toBe('warn');

    const media = await page.evaluate(() => {
      state.els = [];
      addEl('video', { src: 'https://example.com/clip.mp4' });
      const checks = WFMore.publishChecks();
      return {
        alt: checks.find((c) => c.title === 'Alternative text'),
        ext: checks.find((c) => c.title === 'Images from the web')
      };
    });
    expect(media.alt.detail).toBe('No images with a source yet.');
    expect(media.ext.sev).toBe('info');

    await page.evaluate(() => openModal('m-export'));
    await page.click('#wfPublishTab');
    await expect(page.locator('#wfPublishTab')).toHaveClass(/on/);
    await expect(page.locator('#expPublish')).toBeVisible();
    await expect(page.locator('#expZip')).toBeHidden();
    await expect(page.locator('#copyOut')).toBeHidden();
    await expect(page.locator('#pubSummary')).toContainText('to fix first');

    await page.evaluate(() => {
      curPage().title = 'Home';
      curPage().desc = 'A home page';
      state.els = [];
      refreshExportPreview();
    });
    await expect(page.locator('#pubSummary')).toContainText('Ready to publish');

    await page.click('[data-exp="zip"]');
    await expect(page.locator('#wfPublishTab')).not.toHaveClass(/on/);
    await expect(page.locator('#expPublish')).toBeHidden();
    await expect(page.locator('#expZip')).toBeVisible();
    await expect(page.locator('#copyOut')).toBeVisible();
  });

  test('update status settles on reload and the update chip appears', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('webforge.update.lastCheck', String(Date.now()));
      localStorage.setItem('webforge.update.lastState', JSON.stringify({
        latest: { version: '99.0.0', build: 'test-build', released: '2026-12-21', notes: [{ type: 'new', text: 'Test release' }] }
      }));
    });
    await openStudio(page, '');
    await page.waitForTimeout(1300);
    const res = await page.evaluate(() => ({
      status: WFUpdate.state().status,
      latest: WFUpdate.state().latest,
      chip: !!document.getElementById('wfUpdateChip'),
      hidden: document.getElementById('wfUpdateChip') && document.getElementById('wfUpdateChip').hidden,
      text: document.getElementById('wfUpdateChip') && document.getElementById('wfUpdateChip').textContent.trim(),
      menu: !!document.getElementById('wfTbUpdate')
    }));
    expect(res.chip).toBe(true);
    expect(res.menu).toBe(true);
    expect(res.status).toBe('available');
    expect(res.latest).toBe('99.0.0');
    expect(res.hidden).toBe(false);
    expect(res.text).toContain('Update available');
    await page.click('#wfUpdateChip');
    await expect(page.locator('#wfUpdateModal')).toBeVisible();
    await expect(page.locator('#wfuStatus')).toContainText('Version 99.0.0 is available');
  });

  test('cloud push puts new files in the folder, paginates and keeps failed deletes', async ({ page }) => {
    await openStudio(page, '');
    const res = await page.evaluate(async () => {
      localStorage.setItem('wf.cloud.on', 'true');
      localStorage.setItem('wf.cloud.folder', JSON.stringify('F1'));
      sessionStorage.setItem('wf.cloud.token', JSON.stringify({ t: 'fake-token', e: Date.now() + 3600000 }));
      localStorage.setItem('wf.cloud.base', JSON.stringify({ del1: 100, oldgone: 50 }));
      localStorage.setItem('wf.cloud.deleted', JSON.stringify({ wrecreated: Date.now(), del1: Date.now() }));
      var list = projectList();
      list.push({ id: 'wrecreated', name: 'Recreated', updated: Date.now() + 10000, pages: [] });
      writeProjects(list);

      var calls = [];
      var uploadId = 0;
      var manifest = {
        app: 'WebForge Studio', format: 1, updated: 1,
        projects: [
          { id: 'del1', name: 'Deleted', updated: 100, fileId: 'D1', deleted: false },
          { id: 'oldgone', name: 'Gone', updated: 50, fileId: 'D2', deleted: false }
        ]
      };
      var origFetch = window.fetch.bind(window);
      window.fetch = function (url, init) {
        url = String(url);
        init = init || {};
        if (url.indexOf('googleapis.com') === -1) return origFetch(url, init);
        calls.push({ url: url, method: (init.method || 'GET').toUpperCase(), body: init.body || '' });
        var json = function (obj, status) {
          return Promise.resolve({
            ok: (status || 200) < 400,
            status: status || 200,
            json: function () { return Promise.resolve(obj); },
            text: function () { return Promise.resolve(JSON.stringify(obj)); }
          });
        };
        if (/\/drive\/v3\/files\/F1\?fields=id,trashed/.test(url)) return json({ id: 'F1', trashed: false });
        if (url.indexOf('/drive/v3/files?pageSize=1000') !== -1) {
          if (url.indexOf('pageToken=P2') !== -1) return json({ files: [{ id: 'M1', name: 'webforge-manifest.json' }] });
          return json({ files: [], nextPageToken: 'P2' });
        }
        if (/\/drive\/v3\/files\/M1\?alt=media/.test(url)) {
          return Promise.resolve({ ok: true, status: 200, text: function () { return Promise.resolve(JSON.stringify(manifest)); } });
        }
        if (url.indexOf('/upload/drive/v3/files') !== -1) {
          uploadId++;
          return json({ id: 'NEW' + uploadId, name: 'x', modifiedTime: '2026-12-21T00:00:00Z' });
        }
        if (init.method === 'DELETE') {
          if (url.indexOf('/D1') !== -1) return json({ error: { message: 'nope' } }, 500);
          return json({}, 204);
        }
        return json({});
      };

      await new Promise(function (resolve, reject) {
        var s = document.createElement('script');
        s.src = 'js/studio-cloud.js';
        s.onload = resolve;
        s.onerror = reject;
        document.head.appendChild(s);
      });

      await window.WFCloud.push();

      var uploaded = calls.filter(function (c) { return c.url.indexOf('/upload/drive/v3/files') !== -1; });
      var deleted = calls.filter(function (c) { return c.method === 'DELETE'; });
      var manifestCall = uploaded.filter(function (c) { return c.url.indexOf('/M1') !== -1; })[0];
      var projectUploads = uploaded.filter(function (c) { return c.url.indexOf('/M1') === -1; });
      var recreatedUpload = projectUploads.filter(function (c) { return c.body.indexOf('"id":"wrecreated"') !== -1; })[0];
      var listCalls = calls.filter(function (c) { return c.url.indexOf('/drive/v3/files?pageSize=1000') !== -1; });
      return {
        listCalls: listCalls.length,
        paginated: listCalls.some(function (c) { return c.url.indexOf('pageToken=P2') !== -1; }),
        recreatedParents: recreatedUpload ? /"parents":\["F1"\]/.test(recreatedUpload.body) : false,
        noRecreatedDelete: !deleted.some(function (c) { return c.url.indexOf('wrecreated') !== -1; }),
        deleteTargets: deleted.map(function (c) { return c.url.split('/').pop().split('?')[0]; }).sort(),
        manifestPatched: !!manifestCall,
        manifestParents: manifestCall ? /"parents"/.test(manifestCall.body) : true,
        manifestBody: manifestCall ? manifestCall.body : '',
        tombstones: JSON.parse(localStorage.getItem('wf.cloud.deleted') || '{}')
      };
    });
    expect(res.listCalls).toBe(2);
    expect(res.paginated).toBe(true);
    expect(res.recreatedParents).toBe(true);
    expect(res.noRecreatedDelete).toBe(true);
    expect(res.deleteTargets).toEqual(['D1', 'D2']);
    expect(res.manifestPatched).toBe(true);
    expect(res.manifestParents).toBe(false);
    expect(res.manifestBody).toContain('"id":"oldgone"');
    expect(res.manifestBody).not.toContain('"fileId":"D2"');
    expect(Object.keys(res.tombstones)).toEqual(['del1']);
  });

  test('cloud explain returns its Escape listener when closed', async ({ page }) => {
    await openStudio(page, '');
    const res = await page.evaluate(async () => {
      var added = [], removed = [];
      var add = document.addEventListener.bind(document);
      var rem = document.removeEventListener.bind(document);
      document.addEventListener = function (type, fn, o) { if (type === 'keydown') added.push(fn); return add(type, fn, o); };
      document.removeEventListener = function (type, fn, o) { if (type === 'keydown') removed.push(fn); return rem(type, fn, o); };
      await new Promise(function (resolve, reject) {
        var s = document.createElement('script');
        s.src = 'js/studio-cloud.js';
        s.onload = resolve;
        s.onerror = reject;
        document.head.appendChild(s);
      });
      window.WFCloud.explain();
      await new Promise(function (r) { setTimeout(r, 50); });
      document.querySelector('.wf-cloud-ov [data-wf="no"]').click();
      await new Promise(function (r) { setTimeout(r, 50); });
      document.addEventListener = add;
      document.removeEventListener = rem;
      return { added: added.length, removed: removed.length };
    });
    expect(res.added).toBeGreaterThan(0);
    expect(res.removed).toBe(res.added);
  });

  test('a recent update check reports current instead of staying on checking', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('webforge.update.lastCheck', String(Date.now()));
      localStorage.removeItem('webforge.update.lastState');
    });
    await openStudio(page, '');
    await page.waitForTimeout(1300);
    const res = await page.evaluate(() => ({
      status: WFUpdate.state().status,
      chipHidden: document.getElementById('wfUpdateChip').hidden
    }));
    expect(res.status).toBe('current');
    expect(res.chipHidden).toBe(true);
  });
});
