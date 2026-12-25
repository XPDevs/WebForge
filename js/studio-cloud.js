/* WebForge Studio cloud copy, experimental.
   Saves a JSON copy of the library to a folder in the user's own Google Drive.
   Off by default. The Google script loads only after a click.
   No client secret is used, because the browser flow sends only the public
   client ID. See CLOUD.md. */
(function () {
  'use strict';

  var CFG = window.WF_CLOUD || {};
  var CLIENT_ID = String(CFG.googleClientId || '');
  var SCOPE = CFG.scope || 'https://www.googleapis.com/auth/drive.file';
  var FOLDER_NAME = CFG.folder || 'WebForge';
  var MANIFEST = 'webforge-manifest.json';
  var DB_NAME = 'webforge.studio';
  var PROJ_KEY = 'webforge.projects.v2';
  var K_ON = 'wf.cloud.on';
  var K_TOKEN = 'wf.cloud.token';
  var K_FOLDER = 'wf.cloud.folder';
  var K_BASE = 'wf.cloud.base';
  var K_DEL = 'wf.cloud.deleted';
  var FORMAT = 1;
  var MAX_UPLOAD = 4.7 * 1024 * 1024;
  var TOMBSTONE_DAYS = 30;

  var S = { on: false, busy: null, token: '', exp: 0, folderId: '', last: 0, gis: null, timer: 0 };

  function $(id) { return document.getElementById(id); }
  function isStudio() { return typeof window.projectList === 'function'; }

  function lsGet(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function lsSet(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }
  function clock() {
    return new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  }
  function newId() {
    return 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }
  function safeId(id) {
    return String(id).replace(/[^a-z0-9_-]/gi, '');
  }
  function toast(message) {
    if (typeof window.toast === 'function') { window.toast(message); return; }
    console.log(message);
  }
  function note(message, bad) {
    var studio = $('wfCloudNote');
    if (studio) {
      studio.textContent = message;
      studio.style.color = bad ? '#c02b2b' : '';
    }
    var dash = $('wfCloudDashNote');
    if (dash) {
      dash.textContent = message;
      dash.style.display = message ? 'block' : 'none';
      dash.style.color = bad ? '#c02b2b' : '';
    }
  }

  /* ---------- small modal ---------- */
  function injectCss() {
    if ($('wfCloudCss')) return;
    var style = document.createElement('style');
    style.id = 'wfCloudCss';
    style.textContent =
      '.wf-cloud-ov{position:fixed;inset:0;z-index:9999;background:rgba(16,19,24,.52);display:flex;align-items:center;justify-content:center;padding:18px}' +
      '.wf-cloud-box{width:100%;max-width:470px;background:#fff;color:#101318;border-radius:14px;box-shadow:0 24px 60px rgba(16,24,40,.32);padding:22px 22px 18px;font:14px/1.55 Inter,system-ui,-apple-system,sans-serif;color-scheme:light;max-height:92vh;overflow:auto}' +
      '.wf-cloud-box h2{font-family:"Bricolage Grotesque",Georgia,serif;font-size:23px;font-weight:800;letter-spacing:-.02em;margin:8px 0 8px}' +
      '.wf-cloud-box p{margin:0 0 10px;color:#3d444f}' +
      '.wf-cloud-box ul{margin:0 0 12px;padding-left:18px;color:#3d444f}' +
      '.wf-cloud-box li{margin:0 0 6px}' +
      '.wf-cloud-box b{color:#101318}' +
      '.wf-cloud-tag{display:inline-block;font-size:9.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#96590a;background:#fdf6e9;border:1px solid #f0dcb4;border-radius:99px;padding:2px 8px}' +
      '.wf-cloud-fine{font-size:11.5px;color:#6d7480;margin-top:2px}' +
      '.wf-cloud-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:16px;flex-wrap:wrap}' +
      '.wf-cloud-btn{height:34px;padding:0 14px;border:1px solid #d3d8e0;border-radius:7px;background:#fff;font:600 12.5px Inter,system-ui,sans-serif;color:#101318;cursor:pointer}' +
      '.wf-cloud-btn:hover{background:#f8f9fb}' +
      '.wf-cloud-btn.primary{background:#2f5bea;border-color:#2f5bea;color:#fff}' +
      '.wf-cloud-btn.primary:hover{background:#2447c8}' +
      '.wf-cloud-btn[disabled]{opacity:.55;cursor:default}' +
      '.wf-cloud-err{margin-top:10px;font-size:11.5px;color:#c02b2b}';
    document.head.appendChild(style);
  }

  function explain() {
    return new Promise(function (resolve) {
      injectCss();
      var ov = document.createElement('div');
      ov.className = 'wf-cloud-ov';
      ov.innerHTML =
        '<div class="wf-cloud-box" role="dialog" aria-modal="true" aria-labelledby="wfCloudTitle">' +
          '<span class="wf-cloud-tag">Experimental</span>' +
          '<h2 id="wfCloudTitle">Cloud copy</h2>' +
          '<p>This saves a copy of your websites to a folder in <b>your own Google Drive</b>. It is off until you turn it on.</p>' +
          '<ul>' +
            '<li>Google can read the files in that folder. They are not encrypted.</li>' +
            '<li>Sign-in lasts about one hour. After that, press Connect again.</li>' +
            '<li>Your work still saves in this browser. The cloud copy is extra.</li>' +
            '<li>If you lose access to that Google account, the cloud copy goes with it.</li>' +
            '<li>Deleting a website here also removes its cloud copy.</li>' +
          '</ul>' +
          '<p class="wf-cloud-fine">This is an early test. Keep an exported project file for work that matters.</p>' +
          '<div class="wf-cloud-actions">' +
            '<button type="button" class="wf-cloud-btn" data-wf="no">Not now</button>' +
            '<button type="button" class="wf-cloud-btn primary" data-wf="yes" disabled>Loading Google...</button>' +
          '</div>' +
          '<div class="wf-cloud-err" id="wfCloudErr" hidden></div>' +
        '</div>';
      document.body.appendChild(ov);

      var yes = ov.querySelector('[data-wf="yes"]');
      var err = ov.querySelector('#wfCloudErr');
      var closed = false;

      function onKey(ev) {
        if (ev.key === 'Escape') { ev.preventDefault(); close(false); }
      }
      function close(answer) {
        if (closed) return;
        closed = true;
        document.removeEventListener('keydown', onKey);
        ov.remove();
        resolve(answer);
      }
      function fail(message) {
        err.textContent = message;
        err.hidden = false;
        yes.disabled = true;
        yes.textContent = 'Cannot connect';
      }

      if (!CLIENT_ID) {
        fail('No Google client ID is set. See CLOUD.md.');
      } else {
        loadGis().then(function () {
          if (closed) return;
          yes.disabled = false;
          yes.textContent = 'Continue with Google';
        }).catch(function (e) {
          if (!closed) fail(friendly(e));
        });
      }

      yes.addEventListener('click', function () { close(true); });
      ov.querySelector('[data-wf="no"]').addEventListener('click', function () { close(false); });
      ov.addEventListener('mousedown', function (ev) {
        if (ev.target === ov) close(false);
      });
      document.addEventListener('keydown', onKey);
    });
  }

  /* ---------- Google sign-in ---------- */
  function loadGis() {
    if (window.google && window.google.accounts && window.google.accounts.oauth2) return Promise.resolve();
    if (S.gis) return S.gis;
    S.gis = new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = function () { resolve(); };
      script.onerror = function () {
        S.gis = null;
        reject(new Error('gis'));
      };
      document.head.appendChild(script);
    });
    return S.gis;
  }

  function restoreToken() {
    try {
      var saved = JSON.parse(sessionStorage.getItem(K_TOKEN) || 'null');
      if (saved && saved.t && saved.e > Date.now() + 30000) {
        S.token = saved.t;
        S.exp = saved.e;
      }
    } catch (e) {}
  }
  function saveToken(token, exp) {
    S.token = token;
    S.exp = exp;
    try { sessionStorage.setItem(K_TOKEN, JSON.stringify({ t: token, e: exp })); } catch (e) {}
  }
  function dropToken() {
    S.token = '';
    S.exp = 0;
    try { sessionStorage.removeItem(K_TOKEN); } catch (e) {}
  }

  function requestToken(interactive, askAgain) {
    if (!CLIENT_ID) return Promise.reject(new Error('no_client'));
    return loadGis().then(function () {
      return new Promise(function (resolve, reject) {
        var settled = false;
        var ok = function () { if (!settled) { settled = true; resolve(); } };
        var no = function (err) { if (!settled) { settled = true; reject(err); } };
        try {
          var client = window.google.accounts.oauth2.initTokenClient({
            client_id: CLIENT_ID,
            scope: SCOPE,
            callback: function (resp) {
              if (resp && resp.error) return no(new Error(resp.error));
              if (!resp || !resp.access_token) return no(new Error('no_token'));
              var exp = Date.now() + ((Number(resp.expires_in) || 3600) * 1000) - 60000;
              saveToken(resp.access_token, exp);
              ok();
            },
            error_callback: function (err) {
              no(new Error((err && (err.type || err.message)) || 'denied'));
            }
          });
          client.requestAccessToken(minuteSafe(interactive, askAgain));
        } catch (e) { no(e); }
      });
    });
  }
  function minuteSafe(interactive, askAgain) {
    if (!interactive) return {};
    return askAgain ? { prompt: 'consent' } : {};
  }

  /* ---------- Drive API ---------- */
  function api(url, opts, retried) {
    opts = opts || {};
    if (!S.token) return Promise.reject(new Error('signin'));
    var headers = Object.assign({}, opts.headers || {});
    headers.Authorization = 'Bearer ' + S.token;
    var init = { method: opts.method || 'GET', headers: headers, cache: 'no-store' };
    if (opts.body != null) init.body = opts.body;
    return fetch(url, init).then(function (res) {
      if (res.status === 401 && !retried) {
        return requestToken(false, false).then(function () { return api(url, opts, true); });
      }
      if (!res.ok) {
        return res.text().then(function (text) {
          throw new Error('http_' + res.status + (text ? ':' + text.slice(0, 160) : ''));
        });
      }
      return res;
    });
  }

  function friendly(err) {
    var raw = String((err && err.message) || err || '');
    var code = raw.split(':')[0];
    if (raw === 'no_client') return 'No Google client ID is set. See CLOUD.md.';
    if (raw === 'signin') return 'The Google sign-in expired. Press Connect again.';
    if (raw === 'no_token') return 'Google did not return a sign-in token. Try again.';
    if (raw === 'popup_closed') return 'The Google window was closed before sign-in finished.';
    if (raw === 'popup_failed_to_open') return 'The browser blocked the Google window. Allow pop-ups for this site.';
    if (raw === 'access_denied' || raw === 'denied') return 'Google did not give permission to the WebForge folder.';
    if (raw === 'invalid_scope' || raw === 'invalid_client' || raw === 'unauthorized_client') return 'The Google client is not set up for Drive. See CLOUD.md.';
    if (raw === 'gis') return 'The Google sign-in script did not load. Check the connection or a blocker.';
    if (raw === 'too_big') return 'This website is over 5 MB. Export it as a file instead.';
    if (raw === 'bad_project') return 'One cloud file is not a WebForge website.';
    if (code === 'http_404') return 'A cloud file is missing. It may have been deleted in Drive.';
    if (code === 'http_403') return 'Google refused the request. The Drive may be full, or the client is wrong.';
    if (code === 'http_429') return 'Google is busy. Try again in a minute.';
    if (/^http_5/.test(code)) return 'Google had a problem. Try again later.';
    if (/Failed to fetch|NetworkError|Load failed/i.test(raw)) return 'No connection to Google. Try again online.';
    if (code.indexOf('http_') === 0) return 'Google returned an error. Try again.';
    return raw || 'The cloud copy did not finish.';
  }

  function ensureFolder() {
    if (!S.folderId) S.folderId = lsGet(K_FOLDER, '');
    if (S.folderId) {
      return api('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(S.folderId) + '?fields=id,trashed')
        .then(function (res) { return res.json(); })
        .then(function (file) {
          if (file && file.id && !file.trashed) return file.id;
          S.folderId = '';
          return findFolder();
        })
        .catch(function () {
          S.folderId = '';
          return findFolder();
        });
    }
    return findFolder();
  }

  function findFolder() {
    var q = "name='" + FOLDER_NAME.replace(/'/g, "\\'") + "' and mimeType='application/vnd.google-apps.folder' and trashed=false";
    var url = 'https://www.googleapis.com/drive/v3/files?pageSize=10&fields=files(id,name)&q=' + encodeURIComponent(q);
    return api(url).then(function (res) { return res.json(); }).then(function (data) {
      var hit = (data.files || [])[0];
      if (hit) {
        S.folderId = hit.id;
        lsSet(K_FOLDER, hit.id);
        return hit.id;
      }
      return api('https://www.googleapis.com/drive/v3/files?fields=id', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=UTF-8' },
        body: JSON.stringify({ name: FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' })
      }).then(function (res) { return res.json(); }).then(function (file) {
        S.folderId = file.id;
        lsSet(K_FOLDER, file.id);
        return file.id;
      });
    });
  }

  function listFolder(folderId) {
    var q = "'" + folderId + "' in parents and trashed=false";
    var all = [];
    function page(token) {
      var url = 'https://www.googleapis.com/drive/v3/files?pageSize=1000&fields=nextPageToken,files(id,name,modifiedTime,size)&q=' + encodeURIComponent(q) +
        (token ? '&pageToken=' + encodeURIComponent(token) : '');
      return api(url).then(function (res) { return res.json(); }).then(function (data) {
        all = all.concat((data && data.files) || []);
        if (data && data.nextPageToken) return page(data.nextPageToken);
        return all;
      });
    }
    return page('');
  }

  function download(fileId) {
    return api('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fileId) + '?alt=media')
      .then(function (res) { return res.text(); });
  }

  function upload(name, text, fileId, folderId) {
    var boundary = 'wf' + Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
    /* New files go inside the WebForge folder. Without parents Drive puts
       them in My Drive root, where the folder listing never finds them. */
    var info = { name: name, mimeType: 'application/json' };
    if (!fileId && folderId) info.parents = [folderId];
    var meta = JSON.stringify(info);
    var body = '--' + boundary + '\r\n' +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' + meta + '\r\n' +
      '--' + boundary + '\r\n' +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' + text + '\r\n' +
      '--' + boundary + '--';
    if (new Blob([body]).size > MAX_UPLOAD) return Promise.reject(new Error('too_big'));
    var url = 'https://www.googleapis.com/upload/drive/v3/files' +
      (fileId ? '/' + encodeURIComponent(fileId) : '') +
      '?uploadType=multipart&fields=id,name,modifiedTime';
    return api(url, {
      method: fileId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'multipart/related; boundary=' + boundary },
      body: body
    }).then(function (res) { return res.json(); });
  }

  function removeFile(fileId) {
    return api('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fileId), { method: 'DELETE' });
  }

  /* ---------- local rows ---------- */
  function rowsLocal() {
    if (isStudio()) {
      try { return Promise.resolve(window.projectList().slice()); } catch (e) {}
    }
    return dbRead();
  }

  function dbOpen() {
    return new Promise(function (resolve, reject) {
      if (!('indexedDB' in window)) return reject(new Error('no_db'));
      var req;
      try { req = indexedDB.open(DB_NAME, 3); } catch (e) { return reject(e); }
      var settled = false;
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains('projects')) db.createObjectStore('projects', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'key' });
        if (!db.objectStoreNames.contains('components')) db.createObjectStore('components', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('assets')) db.createObjectStore('assets', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('media')) db.createObjectStore('media', { keyPath: 'id' });
      };
      req.onsuccess = function () {
        if (settled) { try { req.result.close(); } catch (e) {} return; }
        settled = true;
        resolve(req.result);
      };
      req.onerror = function () { if (!settled) { settled = true; reject(req.error || new Error('no_db')); } };
      req.onblocked = function () { if (!settled) { settled = true; reject(new Error('no_db')); } };
      setTimeout(function () { if (!settled) { settled = true; reject(new Error('no_db')); } }, 4000);
    });
  }

  function dbRead() {
    return dbOpen().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction('projects', 'readonly');
        var req = tx.objectStore('projects').getAll();
        req.onsuccess = function () { db.close(); resolve(req.result || []); };
        req.onerror = function () { db.close(); reject(req.error); };
      });
    }).catch(function () { return lsGet(PROJ_KEY, []); });
  }

  function dbApply(rows, removals) {
    return dbOpen().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction('projects', 'readwrite');
        var store = tx.objectStore('projects');
        rows.forEach(function (row) { store.put(row); });
        removals.forEach(function (id) { store.delete(id); });
        tx.oncomplete = function () { db.close(); resolve(true); };
        tx.onerror = function () { db.close(); reject(tx.error); };
      });
    }).catch(function () {
      var list = lsGet(PROJ_KEY, []);
      var map = {};
      (list || []).forEach(function (p) { if (p && p.id) map[p.id] = p; });
      removals.forEach(function (id) { delete map[id]; });
      rows.forEach(function (row) { if (row && row.id) map[row.id] = row; });
      lsSet(PROJ_KEY, Object.keys(map).map(function (key) { return map[key]; }));
    });
  }

  function applyRows(rows, removals) {
    if (isStudio() && typeof window.writeProjects === 'function') {
      var list = window.projectList().slice();
      var map = {};
      list.forEach(function (p) { if (p && p.id) map[p.id] = p; });
      removals.forEach(function (id) { delete map[id]; });
      rows.forEach(function (row) { if (row && row.id) map[row.id] = row; });
      var next = Object.keys(map).map(function (key) { return map[key]; });
      try {
        if (window.WFRoutes && window.WFRoutes.ensureProjectNums) window.WFRoutes.ensureProjectNums(next);
      } catch (e) {}
      window.writeProjects(next);
      var flushing = window.persistNow ? window.persistNow() : null;
      return Promise.resolve(flushing).then(function () { return true; });
    }
    /* The dashboard writes straight to the database. Merge with the stored
       rows first so project numbers stay unique after a pull. */
    return dbRead().then(function (local) {
      var map = {};
      (local || []).forEach(function (p) { if (p && p.id) map[p.id] = p; });
      (removals || []).forEach(function (id) { delete map[id]; });
      (rows || []).forEach(function (row) { if (row && row.id) map[row.id] = row; });
      var merged = Object.keys(map).map(function (key) { return map[key]; });
      try {
        if (window.WFRoutes && window.WFRoutes.ensureProjectNums) window.WFRoutes.ensureProjectNums(merged);
      } catch (e) {}
      return dbApply(merged, removals);
    });
  }

  /* ---------- sync ---------- */
  function readManifest(files) {
    var hit = (files || []).filter(function (f) { return f.name === MANIFEST; })[0];
    if (!hit) {
      return Promise.resolve({
        fileId: '',
        data: { app: 'WebForge Studio', format: FORMAT, updated: 0, projects: [] }
      });
    }
    return download(hit.id).then(function (text) {
      var data;
      try { data = JSON.parse(text); } catch (e) { throw new Error('The cloud manifest is not valid JSON.'); }
      if (!data || data.format !== FORMAT || !Array.isArray(data.projects)) {
        throw new Error('The cloud manifest is not a WebForge file.');
      }
      return { fileId: hit.id, data: data };
    });
  }

  function parseProject(text) {
    var data = JSON.parse(text);
    if (data && data.app === 'WebForge' && data.project && data.project.id) return data.project;
    if (data && data.id && Array.isArray(data.pages)) return data;
    throw new Error('bad_project');
  }

  function pull() {
    return ensureFolder().then(listFolder).then(function (files) {
      return readManifest(files).then(function (manifest) {
        var base = lsGet(K_BASE, {});
        return rowsLocal().then(function (local) {
          var byId = {};
          (local || []).forEach(function (p) { if (p && p.id) byId[p.id] = p; });
          var adds = [], puts = [], removals = [], jobs = [];
          var now = Date.now();
          var conflicts = 0;

          (manifest.data.projects || []).forEach(function (entry) {
            if (!entry || !entry.id) return;
            var mine = byId[entry.id];

            if (entry.deleted) {
              if (mine && (Number(mine.updated) || 0) <= (Number(entry.deletedAt) || 0)) removals.push(entry.id);
              return;
            }
            if (!mine) {
              if (!entry.fileId) return;
              jobs.push(download(entry.fileId).then(function (text) {
                var row = parseProject(text);
                row.id = entry.id;
                if (!row.updated) row.updated = Number(entry.updated) || now;
                adds.push(row);
                base[row.id] = row.updated;
              }).catch(function () {}));
              return;
            }
            if ((Number(entry.updated) || 0) > (Number(mine.updated) || 0) && entry.fileId) {
              jobs.push(download(entry.fileId).then(function (text) {
                var row = parseProject(text);
                row.id = entry.id;
                if (!row.updated) row.updated = Number(entry.updated) || now;
                var last = Number(base[entry.id] || 0);
                var localChanged = (Number(mine.updated) || 0) > last;
                if (localChanged) {
                  var copy = JSON.parse(JSON.stringify(mine));
                  copy.id = newId();
                  copy.name = (copy.name || 'Website') + ' (this device)';
                  copy.updated = now;
                  copy.num = 0;
                  adds.push(copy);
                  conflicts++;
                }
                puts.push(row);
                base[row.id] = row.updated;
              }).catch(function () {}));
            }
          });

          return Promise.all(jobs).then(function () {
            if (!adds.length && !puts.length && !removals.length) {
              return { added: 0, changed: 0, removed: 0, conflicts: 0, ids: [] };
            }
            lsSet(K_BASE, base);
            var changedIds = adds.concat(puts).map(function (row) { return row.id; });
            return applyRows(adds.concat(puts), removals).then(function () {
              return {
                added: adds.length,
                changed: puts.length,
                removed: removals.length,
                conflicts: conflicts,
                ids: changedIds
              };
            });
          });
        });
      });
    });
  }

  function collectDeletes(list, base) {
    var deleted = lsGet(K_DEL, {});
    /* An empty list is far more likely to be a failed read than a user who
       deleted every website. Never turn that into a mass delete in Drive. */
    if (!list || !list.length) return deleted;
    var here = {};
    (list || []).forEach(function (p) { if (p && p.id) here[p.id] = 1; });
    Object.keys(base).forEach(function (id) {
      if (!here[id] && !deleted[id]) deleted[id] = Date.now();
    });
    lsSet(K_DEL, deleted);
    return deleted;
  }

  function push() {
    var tooBig = [];
    return ensureFolder().then(function (folderId) {
      return rowsLocal().then(function (list) {
        var base = lsGet(K_BASE, {});
        var deleted = collectDeletes(list, base);
        return listFolder(folderId).then(readManifest).then(function (manifest) {
          var entries = {};
          (manifest.data.projects || []).forEach(function (entry) {
            if (entry && entry.id) entries[entry.id] = entry;
          });
          var jobs = [];
          var didWork = false;

          var failedDeletes = {};

          (list || []).forEach(function (project) {
            if (!project || !project.id) return;
            /* A website with a pending delete that exists here again is a
               recreated website: cancel the delete and upload it. */
            if (deleted[project.id]) { delete deleted[project.id]; lsSet(K_DEL, deleted); }
            var entry = entries[project.id];
            if (entry && !entry.deleted && (Number(entry.updated) || 0) >= (Number(project.updated) || 0)) return;
            var stamp = Number(project.updated) || Date.now();
            jobs.push(upload('wf-' + safeId(project.id) + '.json', JSON.stringify({
              app: 'WebForge', format: FORMAT, project: project
            }), entry && entry.fileId, folderId).then(function (file) {
              entries[project.id] = {
                id: project.id,
                name: project.name || '',
                updated: stamp,
                fileId: file.id,
                deleted: false
              };
              base[project.id] = stamp;
              didWork = true;
            }).catch(function (err) {
              if (err && err.message === 'too_big') tooBig.push(project.name || 'A website');
            }));
          });

          Object.keys(deleted).forEach(function (id) {
            var entry = entries[id];
            if (!entry || !entry.fileId) { delete deleted[id]; return; }
            jobs.push(removeFile(entry.fileId).then(function () {
              entries[id] = {
                id: id,
                name: entry.name || '',
                updated: 0,
                fileId: '',
                deleted: true,
                deletedAt: deleted[id]
              };
              didWork = true;
            }).catch(function () {
              /* Keep the tombstone so the next sync tries the delete again. */
              failedDeletes[id] = deleted[id];
            }));
          });

          return Promise.all(jobs).then(function () {
            var nothing = { added: 0, changed: 0, removed: 0, conflicts: 0, ids: [] };
            if (tooBig.length) nothing.tooBig = tooBig;
            /* Do not rewrite the manifest when nothing changed. It saves a
               write and leaves the other device's manifest alone. */
            if (!didWork && manifest.fileId) { lsSet(K_DEL, deleted); return nothing; }
            var now = Date.now();
            var cutoff = now - TOMBSTONE_DAYS * 24 * 60 * 60 * 1000;
            var rows = Object.keys(entries).map(function (key) { return entries[key]; }).filter(function (entry) {
              if (!entry || !entry.id) return false;
              if (entry.deleted) return (Number(entry.deletedAt) || 0) > cutoff;
              return !!entry.fileId;
            });
            return upload(MANIFEST, JSON.stringify({
              app: 'WebForge Studio', format: FORMAT, updated: now, projects: rows
            }), manifest.fileId, folderId).then(function () {
              lsSet(K_BASE, base);
              lsSet(K_DEL, failedDeletes);
              S.last = now;
              if (tooBig.length) {
                return { added: 0, changed: 0, removed: 0, conflicts: 0, ids: [], tooBig: tooBig };
              }
              return { added: 0, changed: 0, removed: 0, conflicts: 0, ids: [] };
            });
          });
        });
      });
    });
  }

  function describe(result) {
    var bits = [];
    if (result.added) bits.push(result.added + ' from the cloud');
    if (result.changed) bits.push(result.changed + ' updated');
    if (result.removed) bits.push(result.removed + ' removed');
    return bits.length ? bits.join(', ') + '.' : 'Up to date.';
  }

  function sync(full) {
    if (!S.on) return Promise.reject(new Error('off'));
    if (S.busy) return S.busy;
    if (!S.token || Date.now() >= S.exp) {
      note('Cloud copy on. Press Connect to sign in again.');
      return Promise.reject(new Error('signin'));
    }
    note('Cloud copy on. Syncing...');
    /* Send local changes and deletes first, then pull. A pull first would
       re-download a website that was just deleted here. The push still
       skips a website when the cloud copy is newer. */
    S.busy = (full
      ? push().then(function () { return pull(); })
      : push())
      .then(function (result) {
        S.busy = null;
        S.last = Date.now();
        if (result && result.tooBig) {
          note('Cloud copy on, but ' + result.tooBig.join(', ') + ' is over 5 MB. Export that one instead.', true);
        } else if (result && (result.added || result.changed || result.removed)) {
          note('Cloud copy on. ' + describe(result));
        } else {
          note('Cloud copy on. Last sync ' + clock() + '.');
        }
        return result || { added: 0, changed: 0, removed: 0, conflicts: 0, ids: [] };
      })
      .catch(function (err) {
        S.busy = null;
        note('Cloud copy on. ' + friendly(err), true);
        throw err;
      });
    return S.busy;
  }

  function enable() {
    return requestToken(true, true).then(function () {
      return ensureFolder();
    }).then(function () {
      S.on = true;
      lsSet(K_ON, true);
      note('Cloud copy on. First sync...');
      return sync(true).catch(function (err) {
        note('Cloud copy on, but the first sync failed. ' + friendly(err), true);
        return null;
      });
    });
  }

  function disable() {
    var token = S.token;
    S.on = false;
    lsSet(K_ON, false);
    dropToken();
    updateButtons();
    note('Cloud copy off. The files stay in your Google Drive.');
    if (token) {
      try {
        fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(token), {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
        }).catch(function () {});
      } catch (e) {}
    }
  }

  function afterSync(result) {
    if (!result) return;
    if (result.tooBig && result.tooBig.length) {
      toast('Cloud copy: ' + result.tooBig.join(', ') + ' is over 5 MB');
      if (!(result.added || result.changed || result.removed)) return;
    }
    if (!(result.added || result.changed || result.removed)) {
      toast('Cloud copy is up to date');
      return;
    }
    if (isStudio()) {
      var active = window.wfActiveProject ? window.wfActiveProject() : '';
      var touched = active && result.ids && result.ids.indexOf(active) >= 0;
      if (touched && typeof window.askConfirm === 'function') {
        window.askConfirm({
          title: 'Cloud copy updated',
          msg: 'A newer copy of this website came from the cloud. Reload to open it. Your current edits were saved first.',
          ok: 'Reload',
          onOk: function () { location.reload(); }
        });
      } else {
        toast('Cloud copy: ' + describe(result));
      }
      return;
    }
    location.reload();
  }

  function connectFlow() {
    var task;
    if (!S.on) {
      task = explain().then(function (answer) {
        if (!answer) return null;
        return enable();
      });
    } else {
      var ready = S.token && Date.now() < S.exp;
      task = (ready ? Promise.resolve() : requestToken(true, false)).then(function () { return sync(true); });
    }
    Promise.resolve(task).then(function (result) {
      updateButtons();
      if (result) afterSync(result);
    }).catch(function (err) {
      updateButtons();
      if (err && err.message === 'off') return;
      toast('Cloud copy: ' + friendly(err));
    });
  }

  function updateButtons() {
    var setup = $('wfCloudSetup');
    var syncBtn = $('wfCloudSync');
    var off = $('wfCloudOff');
    var dash = $('wfCloudDash');
    if (setup) setup.textContent = S.on ? 'Reconnect' : 'Turn on';
    if (syncBtn) syncBtn.style.display = S.on ? '' : 'none';
    if (off) off.style.display = S.on ? '' : 'none';
    if (dash) dash.textContent = S.on ? 'Cloud copy on' : 'Cloud copy (experimental)';
  }

  function armPush(delay) {
    clearTimeout(S.timer);
    S.timer = setTimeout(function () {
      if (!S.on || !S.token || Date.now() >= S.exp) return;
      sync(false).catch(function () {});
    }, delay || 5000);
  }

  function hookSave() {
    if (!isStudio() || typeof window.save !== 'function') return;
    var previous = window.save;
    if (previous.__wfCloudHooked) return;
    var wrapped = function (now) {
      if (S.on) armPush(now ? 1500 : 5000);
      return previous.apply(this, arguments);
    };
    wrapped.__wfCloudHooked = true;
    window.save = wrapped;
  }

  function init() {
    injectCss();
    restoreToken();
    S.on = lsGet(K_ON, false) === true;

    var setup = $('wfCloudSetup');
    var syncBtn = $('wfCloudSync');
    var off = $('wfCloudOff');
    var dash = $('wfCloudDash');
    if (!setup && !dash) return;

    if (setup) setup.addEventListener('click', connectFlow);
    if (dash) dash.addEventListener('click', connectFlow);
    if (syncBtn) syncBtn.addEventListener('click', connectFlow);
    if (off) off.addEventListener('click', disable);

    updateButtons();
    if (!S.on) {
      note('Off. Your work stays in this browser.');
    } else if (S.token) {
      note('Cloud copy on. Last sync ' + clock() + '.');
    } else {
      note('Cloud copy on. Press Connect to sign in.');
    }

    hookSave();

    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState !== 'hidden') return;
      if (S.on && S.timer) {
        clearTimeout(S.timer);
        S.timer = 0;
        if (S.token && Date.now() < S.exp) sync(false).catch(function () {});
      }
    });

    /* The studio sends after a save. It does not pull on boot, so the page
       that is open is never replaced under the user. A pull runs when the
       user connects or presses Sync now. */
    if (S.on && S.token && isStudio()) {
      setTimeout(function () { sync(false).catch(function () {}); }, 2500);
    }

    /* The dashboard is a list, so it can refresh itself. */
    if (S.on && S.token && !isStudio()) {
      setTimeout(function () {
        pull().then(function (result) {
          if (result.added || result.changed || result.removed) location.reload();
        }).catch(function () {});
      }, 700);
    }
  }

  window.WFCloud = {
    open: connectFlow,
    syncNow: function () { return sync(true); },
    pull: pull,
    push: push,
    isOn: function () { return S.on; },
    disable: disable,
    explain: explain
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
