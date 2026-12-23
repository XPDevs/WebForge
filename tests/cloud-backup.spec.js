const crypto = require('crypto');
const { test, expect } = require('@playwright/test');

/* The studio registers a service worker that can hold cached copies of the
   studio files. These tests replace the public cloud config and mock the
   provider endpoints, so they must load the files fresh. */
test.use({ serviceWorkers: 'block' });

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages && state.pages.length >= 1;
const BASE_URL = 'http://127.0.0.1:' + (process.env.WF_TEST_PORT || 3100);
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Expose-Headers': 'Location',
  'Access-Control-Max-Age': '600'
};
const TEST_CONFIG = {
  googleClientId: 'google-test-client',
  scope: 'https://www.googleapis.com/auth/drive.file',
  microsoftClientId: 'ms-test-client',
  microsoftTenant: 'common',
  microsoftScope: 'offline_access Files.ReadWrite',
  folder: 'WebForge'
};
const CLOUD_KEYS = [
  'Cloud backup',
  'Save copies of your websites to a folder in your own OneDrive or Google Drive. It is off by default.',
  'Use cloud backup',
  'Nothing is sent to the cloud while this is off.',
  'Provider',
  'Microsoft OneDrive',
  'Google Drive',
  'Restore latest',
  'Cloud backup writes dated JSON files with your websites, media and components to a folder named WebForge in your own drive. WebForge has no server and keeps no copy. The files are not encrypted, so your provider can read them.',
  'Sign-in stays in this browser tab. Turn cloud backup off to forget it. Files already in your drive stay there.',
  'While cloud backup is on, the studio backs up after changes, at most every 5 minutes. Restore latest adds the websites and media from the newest backup and keeps newer local work.',
  'Both providers use a public client ID. A browser cannot keep a client secret. See CLOUD.md for setup steps.',
  'Off. Nothing is sent to the cloud.',
  'Cloud backup on. Last backup: {time}.',
  'Cloud backup on. First backup...',
  'Cloud backup on. Press Back up now to continue.',
  'Choose Microsoft or Google first.',
  'Finish sign-in in the provider window.',
  'Sign-in is not set up in this copy. See CLOUD.md.',
  'Allow pop-ups for this site, then try again.',
  'Sign-in did not finish. Try again.',
  'The sign-in has expired. Press Back up now to sign in again.',
  'No connection to the cloud provider. Check your connection and try again.',
  'The cloud provider returned an error. Try again later.',
  'Microsoft sign-in needs a secure page. Use https or localhost.',
  'The cloud backup file is not a WebForge backup.',
  'There is no cloud backup to restore yet.',
  'Cloud backup did not finish. Try again.'
];
const CLOUD_BRANDS = [5, 6];
const GIS_STUB = `window.google = { accounts: { oauth2: { initTokenClient: function (cfg) {
  window.__gisConfigs = window.__gisConfigs || [];
  window.__gisConfigs.push(cfg);
  return { requestAccessToken: function (opts) {
    window.__gisPrompts = window.__gisPrompts || [];
    window.__gisPrompts.push(opts || {});
    setTimeout(function () { cfg.callback({ access_token: 'g-token-1', expires_in: 3600 }); }, 5);
  } };
} } } };`;

async function openStudio(page, options) {
  options = options || {};
  const config = options.config || TEST_CONFIG;
  await page.route('**/js/wf-cloud-config.js', (route) => route.fulfill({
    status: 200,
    contentType: 'text/javascript; charset=utf-8',
    body: 'window.WF_CLOUD = ' + JSON.stringify(config) + ';'
  }));
  await page.goto('/studio.html?new');
  await page.waitForFunction(READY, null, { timeout: 30000 });
  await page.waitForFunction(STUDIO, null, { timeout: 30000 });
}

function makeBackup(projects) {
  return JSON.stringify({
    app: 'WebForge Studio',
    version: '3.11.0',
    created: new Date().toISOString(),
    projects: projects || [],
    components: [],
    assets: []
  });
}

function watchExternal(context) {
  const hits = [];
  const pattern = /googleapis\.com|accounts\.google\.com|microsoftonline\.com|graph\.microsoft\.com|upload\.example\.test/;
  context.on('request', (req) => { if (pattern.test(req.url())) hits.push(req.url()); });
  return hits;
}

async function mockGoogle(context) {
  const state = {
    folder: '',
    files: [],
    gisLoads: 0,
    uploads: [],
    revokes: [],
    folderRequests: [],
    authHeaders: [],
    failUpload: null,
    did401: false,
    sessionMeta: null,
    holdUpload: null,
    holdWaiting: false,
    nextId: 1
  };
  await context.route('https://accounts.google.com/**', (route) => {
    state.gisLoads++;
    return route.fulfill({ status: 200, headers: CORS, contentType: 'text/javascript; charset=utf-8', body: GIS_STUB });
  });
  await context.route('https://oauth2.googleapis.com/**', (route) => {
    state.revokes.push(route.request().url());
    return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: '{}' });
  });
  await context.route('https://www.googleapis.com/**', (route) => {
    const req = route.request();
    const method = req.method();
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS, body: '' });
    const url = new URL(req.url());
    const path = url.pathname;
    const auth = req.headers()['authorization'] || '';
    const json = (data, status) => route.fulfill({
      status: status || 200,
      headers: { ...CORS, 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (path === '/upload/drive/v3/files') {
      if (method === 'POST' && url.searchParams.get('uploadType') === 'resumable') {
        state.authHeaders.push(auth);
        const meta = req.postDataJSON();
        state.sessionMeta = meta;
        if (state.failUpload === 'http500') { state.failUpload = null; return json({ error: { code: 500 } }, 500); }
        if (state.failUpload === 'network') { state.failUpload = null; return route.abort('failed'); }
        if (state.failUpload === '401-once') {
          state.failUpload = null;
          if (!state.did401) { state.did401 = true; return json({ error: { code: 401 } }, 401); }
        }
        return route.fulfill({
          status: 200,
          headers: { ...CORS, Location: 'https://www.googleapis.com/upload/drive/v3/files?upload_id=sess-' + (state.nextId++) },
          body: ''
        });
      }
      if (method === 'PUT') {
        const text = req.postData() || '';
        const meta = state.sessionMeta || {};
        const finish = () => {
          const id = 'gfile-' + (state.nextId++);
          const file = {
            id,
            name: meta.name || 'backup.json',
            text,
            modifiedTime: new Date(Date.now() + state.nextId * 1000).toISOString(),
            size: String(text.length)
          };
          state.files.push(file);
          state.uploads.push({ meta, name: file.name, text });
          return json({ id: file.id, name: file.name, modifiedTime: file.modifiedTime, size: file.size });
        };
        if (state.holdUpload) {
          const gate = state.holdUpload;
          state.holdUpload = null;
          state.holdWaiting = true;
          return gate.then(finish);
        }
        return finish();
      }
    }
    if (path === '/drive/v3/files') {
      if (method === 'GET') {
        state.authHeaders.push(auth);
        const q = url.searchParams.get('q') || '';
        if (q.indexOf('webforge-backup-') !== -1) {
          return json({ files: state.files.map((f) => ({ id: f.id, name: f.name, modifiedTime: f.modifiedTime, size: f.size })) });
        }
        if (q.indexOf('application/vnd.google-apps.folder') !== -1) {
          return json({ files: state.folder ? [{ id: state.folder, name: 'WebForge' }] : [] });
        }
        return json({ files: [] });
      }
      if (method === 'POST') {
        const meta = req.postDataJSON();
        state.folderRequests.push({ method, url: req.url(), meta });
        state.folder = 'g-folder-1';
        return json({ id: state.folder });
      }
    }
    const one = path.match(/^\/drive\/v3\/files\/([^/]+)$/);
    if (one && method === 'GET') {
      state.authHeaders.push(auth);
      if (url.searchParams.get('alt') === 'media') {
        const file = state.files.find((f) => f.id === one[1]);
        if (!file) return json({ error: { code: 404 } }, 404);
        return route.fulfill({ status: 200, headers: { ...CORS, 'Content-Type': 'application/json' }, body: file.text });
      }
      return json({ id: one[1], trashed: !state.folder || one[1] !== state.folder });
    }
    return json({ error: { code: 404, message: 'unmocked ' + method + ' ' + req.url() } }, 404);
  });
  return state;
}

async function mockMicrosoft(context) {
  const state = {
    folder: '',
    files: [],
    authorizes: [],
    tokens: [],
    graphAuth: [],
    graphCalls: [],
    folderCreates: [],
    uploads: [],
    sessions: {},
    authorizeMode: 'code',
    simpleMode: '',
    refreshMode: '',
    did401: false,
    nextId: 1
  };
  await context.route('https://login.microsoftonline.com/**', (route) => {
    const req = route.request();
    const method = req.method();
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS, body: '' });
    const url = new URL(req.url());
    const json = (data, status) => route.fulfill({
      status: status || 200,
      headers: { ...CORS, 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (url.pathname.indexOf('/authorize') !== -1) {
      state.authorizes.push(Object.fromEntries(url.searchParams));
      const stateParam = url.searchParams.get('state');
      if (state.authorizeMode === 'denied') {
        return route.fulfill({
          status: 302,
          headers: { ...CORS, Location: BASE_URL + '/cloud-callback.html?error=access_denied&state=' + encodeURIComponent(stateParam) }
        });
      }
      return route.fulfill({
        status: 302,
        headers: { ...CORS, Location: BASE_URL + '/cloud-callback.html?code=ms-code-1&state=' + encodeURIComponent(stateParam) }
      });
    }
    if (url.pathname.indexOf('/token') !== -1) {
      const params = Object.fromEntries(new URLSearchParams(req.postData() || ''));
      state.tokens.push(params);
      if (params.grant_type === 'refresh_token') {
        if (state.refreshMode === 'invalid_grant') {
          return json({ error: 'invalid_grant', error_description: 'The refresh token has expired.' }, 400);
        }
        return json({ access_token: 'ms-token-2', refresh_token: 'ms-refresh-2', expires_in: 3600, token_type: 'Bearer' });
      }
      return json({ access_token: 'ms-token-1', refresh_token: 'ms-refresh-1', expires_in: 3600, token_type: 'Bearer' });
    }
    return json({ error: 'unmocked' }, 404);
  });
  await context.route('https://graph.microsoft.com/**', (route) => {
    const req = route.request();
    const method = req.method();
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS, body: '' });
    const url = new URL(req.url());
    const path = url.pathname;
    const auth = req.headers()['authorization'] || '';
    const json = (data, status) => route.fulfill({
      status: status || 200,
      headers: { ...CORS, 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (auth.indexOf('Bearer ') === 0) state.graphAuth.push(auth);
    state.graphCalls.push({ method, url: req.url() });
    if (path === '/v1.0/me/drive/root:/WebForge' && method === 'GET') {
      if (state.folder) return json({ id: state.folder, name: 'WebForge', folder: { childCount: state.files.length } });
      return json({ error: { code: 'itemNotFound', message: 'Not found' } }, 404);
    }
    if (path === '/v1.0/me/drive/root/children' && method === 'POST') {
      const meta = req.postDataJSON();
      state.folderCreates.push(meta);
      state.folder = 'ms-folder-1';
      return json({ id: state.folder, name: meta.name, folder: {} }, 201);
    }
    if (path.indexOf('/v1.0/me/drive/root:/WebForge/') === 0 && path.endsWith(':/createUploadSession') && method === 'POST') {
      const name = decodeURIComponent(path.slice('/v1.0/me/drive/root:/WebForge/'.length, -':/createUploadSession'.length));
      const sid = 'ms-session-' + (state.nextId++);
      state.sessions[sid] = { name, chunks: [] };
      return json({ uploadUrl: 'https://upload.example.test/' + sid });
    }
    if (path.indexOf('/v1.0/me/drive/root:/WebForge/') === 0 && path.endsWith(':/content') && method === 'PUT') {
      if (state.simpleMode === '401-once' && !state.did401) {
        state.did401 = true;
        return json({ error: { code: 'InvalidAuthenticationToken' } }, 401);
      }
      const name = decodeURIComponent(path.slice('/v1.0/me/drive/root:/WebForge/'.length, -':/content'.length));
      const text = req.postData() || '';
      const id = 'mfile-' + (state.nextId++);
      const item = { id, name, text, size: String(text.length), lastModifiedDateTime: new Date(Date.now() + state.nextId * 1000).toISOString() };
      state.files.push(item);
      state.uploads.push({ name, text });
      return json({ id, name, size: item.size, lastModifiedDateTime: item.lastModifiedDateTime }, 201);
    }
    if (path === '/v1.0/me/drive/root:/WebForge:/children' && method === 'GET') {
      return json({
        value: state.files.map((f) => ({ id: f.id, name: f.name, size: f.size, lastModifiedDateTime: f.lastModifiedDateTime }))
      });
    }
    const dl = path.match(/^\/v1\.0\/me\/drive\/items\/([^/]+)\/content$/);
    if (dl && method === 'GET') {
      const file = state.files.find((f) => f.id === dl[1]);
      if (!file) return json({ error: { code: 'itemNotFound' } }, 404);
      return route.fulfill({ status: 200, headers: { ...CORS, 'Content-Type': 'application/json' }, body: file.text });
    }
    return json({ error: { code: 'unmocked', message: method + ' ' + req.url() } }, 404);
  });
  await context.route('https://upload.example.test/**', (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS, body: '' });
    const sid = new URL(req.url()).pathname.replace(/^\//, '');
    const session = state.sessions[sid];
    if (!session) return route.fulfill({ status: 404, headers: CORS, body: '' });
    const range = req.headers()['content-range'] || '';
    const m = range.match(/^bytes (\d+)-(\d+)\/(\d+)$/);
    session.chunks.push(req.postDataBuffer() || Buffer.alloc(0));
    const end = m ? Number(m[2]) + 1 : 0;
    const total = m ? Number(m[3]) : 0;
    if (m && end >= total) {
      const text = Buffer.concat(session.chunks).toString('utf8');
      const id = 'mfile-' + (state.nextId++);
      const item = { id, name: session.name, text, size: String(text.length), lastModifiedDateTime: new Date(Date.now() + state.nextId * 1000).toISOString() };
      state.files.push(item);
      state.uploads.push({ name: session.name, text });
      return route.fulfill({
        status: 201,
        headers: { ...CORS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, name: item.name, size: item.size, lastModifiedDateTime: item.lastModifiedDateTime })
      });
    }
    return route.fulfill({
      status: 202,
      headers: { ...CORS, 'Content-Type': 'application/json' },
      body: JSON.stringify({ nextExpectedRanges: ['bytes ' + end + '-'] })
    });
  });
  return state;
}

test.describe('Opt-in cloud backup', () => {
  test('cloud backup is off by default, sends nothing and loads no sign-in code', async ({ page, context }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const hits = watchExternal(context);
    await openStudio(page);

    const before = await page.evaluate(() => ({
      module: !!window.WFCloudBackup,
      read: WFCloudBackup.read(),
      stored: localStorage.getItem('wf.cloud.v1'),
      token: sessionStorage.getItem('wf.cloud.v1.token'),
      scripts: Array.from(document.scripts).map((s) => s.src).filter((s) => /accounts\.google|microsoftonline|graph\.microsoft/.test(s))
    }));
    expect(before.module).toBe(true);
    expect(before.read).toEqual({ on: false, provider: '', last: 0 });
    expect(before.stored).toBeNull();
    expect(before.token).toBeNull();
    expect(before.scripts).toEqual([]);

    await page.evaluate(() => openSettings('cloud'));
    await expect(page.locator('#m-settings')).toHaveClass(/open/);
    await expect(page.locator('#settingsNav [data-set-tab="cloud"]')).toHaveClass(/on/);
    await expect(page.locator('#settingsNav [data-set-tab="cloud"]')).toHaveText('Cloud backup');
    await expect(page.locator('[data-set-pane="cloud"] .set-title')).toContainText('Experimental');
    await expect(page.locator('#setCloudOn')).toHaveAttribute('aria-checked', 'false');
    await expect(page.locator('#setCloudProvider button.on')).toHaveCount(0);
    await expect(page.locator('#setCloudProvider button')).toHaveCount(2);
    await expect(page.locator('#setCloudNote')).toHaveText('Off. Nothing is sent to the cloud.');
    await expect(page.locator('#setCloudActions')).toBeHidden();
    await expect(page.locator('#setCloudBackup')).toBeHidden();
    await expect(page.locator('#setCloudRestore')).toBeHidden();
    expect(hits).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('a provider choice saves locally and sign-in needs a configured client', async ({ page, context }) => {
    const hits = watchExternal(context);
    await openStudio(page, { config: { ...TEST_CONFIG, microsoftClientId: '' } });
    await page.evaluate(() => openSettings('cloud'));

    await page.locator('#setCloudOn').click();
    await expect(page.locator('#setCloudNote')).toHaveText('Choose Microsoft or Google first.');
    await expect(page.locator('#setCloudOn')).toHaveAttribute('aria-checked', 'false');
    expect(await page.evaluate(() => WFCloudBackup.read())).toEqual({ on: false, provider: '', last: 0 });

    const ms = page.locator('#setCloudProvider [data-set-cloud-provider="microsoft"]');
    const google = page.locator('#setCloudProvider [data-set-cloud-provider="google"]');
    await ms.click();
    await expect(ms).toHaveClass(/on/);
    await expect(ms).toHaveAttribute('aria-pressed', 'true');
    await expect(google).toHaveAttribute('aria-pressed', 'false');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('wf.cloud.v1')))).toEqual({ on: false, provider: 'microsoft' });

    await page.locator('#setCloudOn').click();
    await expect(page.locator('#setCloudNote')).toHaveText('Sign-in is not set up in this copy. See CLOUD.md.');
    await expect(page.locator('#setCloudOn')).toHaveAttribute('aria-checked', 'false');
    await expect(ms).toBeEnabled();
    expect(await page.evaluate(() => WFCloudBackup.read())).toEqual({ on: false, provider: 'microsoft', last: 0 });

    await google.click();
    await expect(google).toHaveClass(/on/);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('wf.cloud.v1')))).toEqual({ on: false, provider: 'google' });
    expect(hits).toEqual([]);
  });

  test('Google sign-in creates the WebForge folder, uploads a full backup and turn off revokes the token', async ({ page, context }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const google = await mockGoogle(context);
    await openStudio(page);
    await page.evaluate(async () => {
      state.name = 'Cloud site';
      state.pages[0].els = [];
      state.els = state.pages[0].els;
      addEl('h2', { text: 'Backed up' });
      commit();
      await save(true);
    });
    await page.evaluate(() => openSettings('cloud'));
    await page.locator('#setCloudProvider [data-set-cloud-provider="google"]').click();
    await page.locator('#setCloudOn').click();

    await expect(page.locator('#setCloudNote')).toContainText('Cloud backup on. Last backup:');
    await expect(page.locator('#setCloudOn')).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('#setCloudActions')).toBeVisible();
    await expect(page.locator('#setCloudBackup')).toBeVisible();
    await expect(page.locator('#setCloudRestore')).toBeVisible();
    await expect(page.locator('#setCloudProvider button:disabled')).toHaveCount(2);

    expect(google.gisLoads).toBe(1);
    expect(await page.evaluate(() => window.__gisPrompts)).toEqual([{ prompt: 'consent' }]);
    expect(google.folderRequests.some((r) => r.method === 'POST' && r.meta.name === 'WebForge' && r.meta.mimeType === 'application/vnd.google-apps.folder')).toBe(true);
    expect(google.uploads).toHaveLength(1);
    const up = google.uploads[0];
    expect(up.meta.name).toMatch(/^webforge-backup-\d{4}-\d{2}-\d{2}-\d{6}-\d{3}\.json$/);
    expect(up.meta.mimeType).toBe('application/json');
    expect(up.meta.parents).toEqual(['g-folder-1']);
    const payload = JSON.parse(up.text);
    expect(payload.app).toBe('WebForge Studio');
    expect(payload.projects).toHaveLength(1);
    expect(payload.projects[0].name).toBe('Cloud site');
    expect(payload.projects[0].pages[0].els.some((e) => e.text === 'Backed up')).toBe(true);
    expect(Array.isArray(payload.components)).toBe(true);
    expect(Array.isArray(payload.assets)).toBe(true);
    expect(google.authHeaders.length).toBeGreaterThan(0);
    expect(google.authHeaders.every((h) => h === 'Bearer g-token-1')).toBe(true);

    const stored = await page.evaluate(() => ({
      cfg: JSON.parse(localStorage.getItem('wf.cloud.v1')),
      token: JSON.parse(sessionStorage.getItem('wf.cloud.v1.token'))
    }));
    expect(stored.cfg.on).toBe(true);
    expect(stored.cfg.provider).toBe('google');
    expect(stored.cfg.last).toBeGreaterThan(0);
    expect(stored.token.provider).toBe('google');
    expect(stored.token.access).toBe('g-token-1');
    expect(stored.token.refresh).toBe('');

    await page.locator('#setCloudOn').click();
    await expect(page.locator('#setCloudNote')).toHaveText('Off. Nothing is sent to the cloud.');
    await expect(page.locator('#setCloudOn')).toHaveAttribute('aria-checked', 'false');
    await expect(page.locator('#setCloudActions')).toBeHidden();
    await expect(page.locator('#setCloudProvider button:disabled')).toHaveCount(0);
    const after = await page.evaluate(() => ({
      cfg: JSON.parse(localStorage.getItem('wf.cloud.v1')),
      token: sessionStorage.getItem('wf.cloud.v1.token')
    }));
    expect(after.cfg.on).toBe(false);
    expect(after.cfg.provider).toBe('google');
    expect(after.token).toBeNull();
    await expect.poll(() => google.revokes.length).toBe(1);
    expect(google.revokes[0]).toContain('token=g-token-1');
    expect(await page.evaluate(() => WFCloudBackup.backupNow())).toBe(false);
    expect(google.uploads).toHaveLength(1);
    expect(errors).toEqual([]);
  });

  test('Google errors show clear messages and Back up now signs in again after an expired token', async ({ page, context }) => {
    const google = await mockGoogle(context);
    await openStudio(page);
    await page.evaluate(() => openSettings('cloud'));
    await page.locator('#setCloudProvider [data-set-cloud-provider="google"]').click();
    await page.locator('#setCloudOn').click();
    await expect(page.locator('#setCloudNote')).toContainText('Cloud backup on. Last backup:');
    expect(google.uploads).toHaveLength(1);

    google.failUpload = 'http500';
    await page.locator('#setCloudBackup').click();
    await expect(page.locator('#setCloudNote')).toHaveText('The cloud provider returned an error. Try again later.');
    expect(google.uploads).toHaveLength(1);

    google.failUpload = 'network';
    await page.locator('#setCloudBackup').click();
    await expect(page.locator('#setCloudNote')).toHaveText('No connection to the cloud provider. Check your connection and try again.');
    expect(google.uploads).toHaveLength(1);

    google.failUpload = '401-once';
    await page.locator('#setCloudBackup').click();
    await expect(page.locator('#setCloudNote')).toHaveText('The sign-in has expired. Press Back up now to sign in again.');
    expect(google.uploads).toHaveLength(1);
    expect(await page.evaluate(() => sessionStorage.getItem('wf.cloud.v1.token'))).toBeNull();
    await expect(page.locator('#setCloudOn')).toHaveAttribute('aria-checked', 'true');

    await page.locator('#setCloudBackup').click();
    await expect(page.locator('#setCloudNote')).toContainText('Cloud backup on. Last backup:');
    expect(google.uploads).toHaveLength(2);
    expect(google.gisLoads).toBe(1);
    expect(await page.evaluate(() => window.__gisPrompts.length)).toBe(2);
    expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('wf.cloud.v1.token')).access)).toBe('g-token-1');
  });

  test('Restore latest reads the newest backup, asks first and rejects bad or missing files', async ({ page, context }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const google = await mockGoogle(context);
    await openStudio(page);
    await page.evaluate(() => openSettings('cloud'));
    await page.locator('#setCloudProvider [data-set-cloud-provider="google"]').click();
    await page.locator('#setCloudOn').click();
    await expect(page.locator('#setCloudNote')).toContainText('Cloud backup on. Last backup:');
    expect(google.files).toHaveLength(1);
    const backupFile = google.files[0];

    google.files.length = 0;
    await page.locator('#setCloudRestore').click();
    await expect(page.locator('#setCloudNote')).toHaveText('There is no cloud backup to restore yet.');
    await expect(page.locator('#m-confirm')).not.toHaveClass(/open/);

    google.files.push(backupFile);
    backupFile.text = 'not a backup';
    await page.locator('#setCloudRestore').click();
    await expect(page.locator('#setCloudNote')).toHaveText('The cloud backup file is not a WebForge backup.');
    await expect(page.locator('#m-confirm')).not.toHaveClass(/open/);

    const extra = { id: 'cloud-extra', name: 'From the cloud', updated: Date.now() + 5000, pages: [{ id: 'p1', name: 'Home', slug: 'home', els: [] }] };
    backupFile.text = makeBackup([extra]);
    backupFile.modifiedTime = '2026-12-23T10:00:00.000Z';
    google.files.push({
      id: 'gfile-old',
      name: 'webforge-backup-2025-01-01-000000-000.json',
      text: makeBackup([{ id: 'old-extra', name: 'Old cloud', updated: 1, pages: [] }]),
      modifiedTime: '2025-01-01T00:00:00.000Z',
      size: '10'
    });
    await page.locator('#setCloudRestore').click();
    await expect(page.locator('#m-confirm')).toHaveClass(/open/);
    await expect(page.locator('#confirmTitle')).toHaveText('Restore cloud backup');
    await expect(page.locator('#confirmMsg')).toContainText('Adds 1 project');
    await expect(page.locator('#confirmMsg')).toContainText('newest backup');
    await Promise.all([
      page.waitForNavigation({ timeout: 20000 }),
      page.locator('#confirmYes').click()
    ]);
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
    const names = await page.evaluate(() => projectList().map((p) => p.name));
    expect(names).toContain('From the cloud');
    expect(names).not.toContain('Old cloud');
    expect(errors).toEqual([]);
  });

  test('turning cloud backup off during an upload keeps it off and drops the token', async ({ page, context }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const google = await mockGoogle(context);
    let release;
    google.holdUpload = new Promise((resolve) => { release = resolve; });
    await openStudio(page);
    await page.evaluate(() => openSettings('cloud'));
    await page.locator('#setCloudProvider [data-set-cloud-provider="google"]').click();
    await page.locator('#setCloudOn').click();
    await expect.poll(() => google.holdWaiting).toBe(true);
    await expect(page.locator('#setCloudOn')).toBeEnabled();
    await page.locator('#setCloudOn').click();
    await expect(page.locator('#setCloudNote')).toHaveText('Off. Nothing is sent to the cloud.');
    await expect(page.locator('#setCloudOn')).toHaveAttribute('aria-checked', 'false');
    release();
    await expect.poll(() => google.uploads.length).toBe(1);
    await page.waitForTimeout(250);
    expect(await page.evaluate(() => WFCloudBackup.read())).toEqual({ on: false, provider: 'google', last: 0 });
    await expect(page.locator('#setCloudOn')).toHaveAttribute('aria-checked', 'false');
    await expect(page.locator('#setCloudNote')).toHaveText('Off. Nothing is sent to the cloud.');
    await expect(page.locator('#setCloudActions')).toBeHidden();
    expect(await page.evaluate(() => sessionStorage.getItem('wf.cloud.v1.token'))).toBeNull();
    await expect.poll(() => google.revokes.length).toBe(1);
    expect(google.revokes[0]).toContain('token=g-token-1');
    expect(errors).toEqual([]);
  });

  test('a failed Microsoft refresh during an automatic backup asks the user to press Back up now', async ({ page, context }) => {
    const ms = await mockMicrosoft(context);
    ms.refreshMode = 'invalid_grant';
    await openStudio(page);
    await page.evaluate(() => {
      localStorage.setItem('wf.cloud.v1', JSON.stringify({ on: true, provider: 'microsoft', last: Date.now() - 6 * 60 * 1000 }));
      sessionStorage.setItem('wf.cloud.v1.token', JSON.stringify({ provider: 'microsoft', access: 'ms-token-2', exp: Date.now() - 1000, refresh: 'ms-refresh-1' }));
    });
    await page.reload();
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
    await page.evaluate(() => openSettings('cloud'));
    await expect(page.locator('#setCloudOn')).toHaveAttribute('aria-checked', 'true');
    await page.evaluate(() => { addEl('p', { text: 'Changed' }); commit(); save(); });
    await expect(page.locator('#setCloudNote')).toHaveText('The sign-in has expired. Press Back up now to sign in again.', { timeout: 10000 });
    expect(ms.authorizes).toHaveLength(0);
    expect(ms.uploads).toHaveLength(0);
    expect(ms.tokens).toHaveLength(1);
    expect(ms.tokens[0].grant_type).toBe('refresh_token');
    await expect(page.locator('#setCloudOn')).toHaveAttribute('aria-checked', 'true');
  });

  test('Microsoft sign-in uses PKCE in a popup, creates the WebForge folder and refreshes an expired token', async ({ page, context }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const ms = await mockMicrosoft(context);
    await openStudio(page);
    await page.evaluate(async () => {
      state.name = 'OneDrive site';
      commit();
      await save(true);
    });
    await page.evaluate(() => openSettings('cloud'));
    await page.locator('#setCloudProvider [data-set-cloud-provider="microsoft"]').click();
    const popupPromise = context.waitForEvent('page');
    await page.locator('#setCloudOn').click();
    const popup = await popupPromise;
    await expect(page.locator('#setCloudNote')).toContainText('Cloud backup on. Last backup:', { timeout: 20000 });
    expect(popup.isClosed()).toBe(true);

    expect(ms.authorizes).toHaveLength(1);
    const auth = ms.authorizes[0];
    expect(auth.client_id).toBe('ms-test-client');
    expect(auth.response_type).toBe('code');
    expect(auth.code_challenge_method).toBe('S256');
    expect(auth.scope).toContain('Files.ReadWrite');
    expect(auth.redirect_uri).toBe(BASE_URL + '/cloud-callback.html');
    expect(auth.state).toMatch(/^[A-Za-z0-9_-]{16,}$/);
    expect(auth.code_challenge).toMatch(/^[A-Za-z0-9_-]{40,}$/);

    expect(ms.tokens).toHaveLength(1);
    const tok = ms.tokens[0];
    expect(tok.grant_type).toBe('authorization_code');
    expect(tok.client_id).toBe('ms-test-client');
    expect(tok.code).toBe('ms-code-1');
    expect(tok.redirect_uri).toBe(BASE_URL + '/cloud-callback.html');
    expect(tok.code_verifier).toMatch(/^[A-Za-z0-9_-]{40,}$/);
    expect(crypto.createHash('sha256').update(tok.code_verifier).digest('base64url')).toBe(auth.code_challenge);

    expect(ms.folderCreates).toHaveLength(1);
    expect(ms.folderCreates[0].name).toBe('WebForge');
    expect(ms.folderCreates[0].folder).toEqual({});
    expect(ms.uploads).toHaveLength(1);
    const up = ms.uploads[0];
    expect(up.name).toMatch(/^webforge-backup-\d{4}-\d{2}-\d{2}-\d{6}-\d{3}\.json$/);
    const payload = JSON.parse(up.text);
    expect(payload.app).toBe('WebForge Studio');
    expect(payload.projects[0].name).toBe('OneDrive site');
    expect(ms.graphAuth.length).toBeGreaterThan(0);
    expect(ms.graphAuth.every((h) => h === 'Bearer ms-token-1')).toBe(true);
    const stored = await page.evaluate(() => ({
      cfg: JSON.parse(localStorage.getItem('wf.cloud.v1')),
      token: JSON.parse(sessionStorage.getItem('wf.cloud.v1.token'))
    }));
    expect(stored.cfg.on).toBe(true);
    expect(stored.cfg.provider).toBe('microsoft');
    expect(stored.token.refresh).toBe('ms-refresh-1');
    expect(stored.token.access).toBe('ms-token-1');

    ms.simpleMode = '401-once';
    await page.locator('#setCloudBackup').click();
    await expect.poll(() => ms.uploads.length, { timeout: 10000 }).toBe(2);
    await expect(page.locator('#setCloudNote')).toContainText('Cloud backup on. Last backup:');
    expect(ms.tokens).toHaveLength(2);
    expect(ms.tokens[1].grant_type).toBe('refresh_token');
    expect(ms.tokens[1].client_id).toBe('ms-test-client');
    expect(ms.tokens[1].refresh_token).toBe('ms-refresh-1');
    expect(ms.graphAuth).toContain('Bearer ms-token-2');
    expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('wf.cloud.v1.token')).refresh)).toBe('ms-refresh-2');
    expect(errors).toEqual([]);
  });

  test('blocked, closed or refused Microsoft sign-in leaves cloud backup off and sends nothing', async ({ page, context }) => {
    const ms = await mockMicrosoft(context);
    await openStudio(page);
    await page.evaluate(() => openSettings('cloud'));
    await page.locator('#setCloudProvider [data-set-cloud-provider="microsoft"]').click();
    await page.evaluate(() => {
      window.__origOpen = window.open;
      window.open = function () { return null; };
    });
    await page.locator('#setCloudOn').click();
    await expect(page.locator('#setCloudNote')).toHaveText('Allow pop-ups for this site, then try again.');
    await expect(page.locator('#setCloudOn')).toHaveAttribute('aria-checked', 'false');
    expect(await page.evaluate(() => WFCloudBackup.read().on)).toBe(false);
    expect(ms.authorizes).toHaveLength(0);

    await page.evaluate(() => { window.open = function () { return { closed: true, location: { href: '' }, close: function () {} }; }; });
    await page.locator('#setCloudOn').click();
    await expect(page.locator('#setCloudNote')).toHaveText('Sign-in did not finish. Try again.', { timeout: 8000 });
    await expect(page.locator('#setCloudOn')).toHaveAttribute('aria-checked', 'false');
    expect(ms.authorizes).toHaveLength(0);

    await page.evaluate(() => { window.open = window.__origOpen; });
    ms.authorizeMode = 'denied';
    await page.locator('#setCloudOn').click();
    await expect(page.locator('#setCloudNote')).toHaveText('Sign-in did not finish. Try again.', { timeout: 10000 });
    await expect(page.locator('#setCloudOn')).toHaveAttribute('aria-checked', 'false');
    expect(await page.evaluate(() => WFCloudBackup.read().on)).toBe(false);
    expect(await page.evaluate(() => sessionStorage.getItem('wf.cloud.v1.token'))).toBeNull();
    expect(ms.tokens).toHaveLength(0);
    expect(ms.uploads).toHaveLength(0);
    expect(ms.folderCreates).toHaveLength(0);
  });

  test('cloud backup runs after a change at most every 5 minutes and stops when turned off', async ({ page, context }) => {
    const google = await mockGoogle(context);
    await openStudio(page);
    await page.evaluate(() => openSettings('cloud'));
    await page.locator('#setCloudProvider [data-set-cloud-provider="google"]').click();
    await page.locator('#setCloudOn').click();
    await expect(page.locator('#setCloudNote')).toContainText('Cloud backup on. Last backup:');
    expect(google.uploads).toHaveLength(1);

    await page.evaluate(() => { addEl('p', { text: 'Small change' }); commit(); save(); });
    await page.waitForTimeout(2600);
    expect(google.uploads).toHaveLength(1);

    await page.evaluate(() => {
      const cfg = JSON.parse(localStorage.getItem('wf.cloud.v1'));
      cfg.last = Date.now() - 6 * 60 * 1000;
      localStorage.setItem('wf.cloud.v1', JSON.stringify(cfg));
    });
    await page.reload();
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
    await page.evaluate(() => { addEl('p', { text: 'Auto backup edit' }); commit(); save(); });
    await expect.poll(() => google.uploads.length, { timeout: 10000 }).toBe(2);
    const payload = JSON.parse(google.uploads[1].text);
    expect(payload.projects[0].pages[0].els.some((e) => e.text === 'Auto backup edit')).toBe(true);
    await expect(page.locator('#setCloudNote')).toContainText('Cloud backup on. Last backup:');

    await page.evaluate(() => openSettings('cloud'));
    await page.locator('#setCloudOn').click();
    await expect(page.locator('#setCloudOn')).toHaveAttribute('aria-checked', 'false');
    await page.evaluate(() => { addEl('p', { text: 'After off' }); commit(); save(); });
    await page.waitForTimeout(2600);
    expect(google.uploads).toHaveLength(2);
  });

  test('a Microsoft cloud backup over 4 MB uses an upload session', async ({ page, context }) => {
    const ms = await mockMicrosoft(context);
    await openStudio(page);
    await page.evaluate(async () => {
      assetsCache.push({
        id: 'big-asset',
        name: 'big.txt',
        type: 'text/plain',
        size: 4500000,
        data: 'data:text/plain;base64,' + 'A'.repeat(4400000),
        hash: 'big1',
        created: Date.now()
      });
      await save(true);
    });
    await page.evaluate(() => openSettings('cloud'));
    await page.locator('#setCloudProvider [data-set-cloud-provider="microsoft"]').click();
    const popupPromise = context.waitForEvent('page');
    await page.locator('#setCloudOn').click();
    await popupPromise;
    await expect(page.locator('#setCloudNote')).toContainText('Cloud backup on. Last backup:', { timeout: 25000 });
    expect(Object.keys(ms.sessions)).toHaveLength(1);
    expect(ms.uploads).toHaveLength(1);
    const payload = JSON.parse(ms.uploads[0].text);
    expect(ms.uploads[0].text.length).toBeGreaterThan(4 * 1024 * 1024);
    expect(payload.assets[0].id).toBe('big-asset');
    expect(payload.assets[0].data.length).toBeGreaterThan(4400000);
  });

  test('the cloud backup pane and its messages are translated in all 27 languages', async ({ page }) => {
    await openStudio(page);
    const out = await page.evaluate((keys) => {
      const res = {};
      for (const l of WFi18n.langs) {
        WFi18n.setLang(l.code);
        res[l.code] = keys.map((k) => WFi18n.t(k));
      }
      WFi18n.setLang('en-GB');
      return res;
    }, CLOUD_KEYS);
    for (const code of Object.keys(out)) {
      expect(out[code], code).toHaveLength(CLOUD_KEYS.length);
      out[code].forEach((value, i) => {
        expect(value, code + ' key ' + i).toMatch(/\S/);
        if (code !== 'en-GB' && code !== 'en-US' && !CLOUD_BRANDS.includes(i)) {
          expect(value, code + ' key ' + i).not.toBe(CLOUD_KEYS[i]);
        }
      });
    }
    await page.evaluate(() => { WFi18n.setLang('fr'); openSettings('cloud'); });
    await expect(page.locator('#settingsNav [data-set-tab="cloud"]')).toHaveText('Sauvegarde cloud');
    await expect(page.locator('[data-set-pane="cloud"] .set-title')).toContainText('Expérimental');
    await expect(page.locator('#setCloudOn')).toHaveAttribute('aria-label', 'Utiliser la sauvegarde cloud');
    await expect(page.locator('#setCloudNote')).toHaveText("Désactivé. Rien n'est envoyé au cloud.");
    await expect(page.locator('[data-set-pane="cloud"] .set-note').nth(0)).toContainText('La sauvegarde cloud écrit des fichiers JSON datés');
    await expect(page.locator('[data-set-pane="cloud"] .set-note').nth(1)).toContainText('La connexion reste dans cet onglet');
    await expect(page.locator('[data-set-pane="cloud"] .set-note').nth(2)).toContainText('Restaurer la dernière');
    await expect(page.locator('[data-set-pane="cloud"] .set-note').nth(3)).toContainText('Consultez CLOUD.md');
    await page.evaluate(() => WFi18n.setLang('de'));
    await expect(page.locator('#setCloudNote')).toHaveText('Aus. Nichts wird in die Cloud gesendet.');
    await expect(page.locator('#settingsNav [data-set-tab="cloud"]')).toHaveText('Cloud-Sicherung');
    await page.evaluate(() => WFi18n.setLang('en-GB'));
  });
});
