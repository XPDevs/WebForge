/* WebForge Studio cloud backup.
   Saves dated JSON copies of the library to a folder named WebForge in the
   user's own OneDrive or Google Drive. Off by default. Nothing is sent until
   the user turns cloud backup on and signs in. WebForge has no server.
   Google uses the Google Identity Services token flow with the drive.file
   scope. Microsoft uses OAuth 2.0 with PKCE and the Files.ReadWrite scope.
   Neither flow uses a client secret. See CLOUD.md. */
(function () {
  'use strict';

  var CFG = window.WF_CLOUD || {};
  var FOLDER = String(CFG.folder || 'WebForge');
  var G_CLIENT = String(CFG.googleClientId || '');
  var G_SCOPE = String(CFG.scope || 'https://www.googleapis.com/auth/drive.file');
  var MS_CLIENT = String(CFG.microsoftClientId || '');
  var MS_TENANT = String(CFG.microsoftTenant || 'common').replace(/[^a-z0-9.-]/gi, '') || 'common';
  var MS_SCOPE = String(CFG.microsoftScope || 'offline_access Files.ReadWrite');
  var K_SET = 'wf.cloud.v1';
  var K_TOKEN = 'wf.cloud.v1.token';
  var K_FOLDERS = 'wf.cloud.v1.folders';
  var AUTO_DELAY = 2000;
  var AUTO_GAP = 5 * 60 * 1000;
  var SIMPLE_UPLOAD = 4 * 1024 * 1024;

  var STATUS = {
    OFF: 'Off. Nothing is sent to the cloud.',
    ON_TIME: 'Cloud backup on. Last backup: {time}.',
    ON_FIRST: 'Cloud backup on. First backup...',
    ON_NEXT: 'Cloud backup on. Press Back up now to continue.',
    PICK: 'Choose Microsoft or Google first.',
    SIGNIN: 'Finish sign-in in the provider window.',
    NEED: 'Sign-in is not set up in this copy. See CLOUD.md.',
    POPUP: 'Allow pop-ups for this site, then try again.',
    FAILED: 'Sign-in did not finish. Try again.',
    EXPIRED: 'The sign-in has expired. Press Back up now to sign in again.',
    NET: 'No connection to the cloud provider. Check your connection and try again.',
    HTTP: 'The cloud provider returned an error. Try again later.',
    SECURE: 'Microsoft sign-in needs a secure page. Use https or localhost.',
    FILE: 'The cloud backup file is not a WebForge backup.',
    EMPTY: 'There is no cloud backup to restore yet.',
    ANY: 'Cloud backup did not finish. Try again.',
    STORE: 'This browser blocked local storage. The setting was not saved.'
  };

  var token = null;
  var busy = false;
  var attempt = 0;
  var current = null;
  var autoTimer = 0;
  var gisPromise = null;
  var folders = readFolders();
  var msFolderReady = false;

  function $(id) { return document.getElementById(id); }
  function err(code) { return new Error(code); }
  function T(text, vars) { return window.WFi18n ? window.WFi18n.t(text, vars) : String(text == null ? '' : text); }
  function isNet(e) { return /Failed to fetch|NetworkError|Load failed|abort/i.test(String((e && e.message) || e || '')); }
  function wfFetch(url, init, ms) {
    if (typeof AbortController === 'undefined') return fetch(url, init || {});
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, ms || 30000);
    var opts = Object.assign({}, init || {}, { signal: ctl.signal });
    return fetch(url, opts).then(function (res) { clearTimeout(timer); return res; }, function (e) { clearTimeout(timer); throw e; });
  }

  function lsGet(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function lsSet(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
  }
  function readFolders() {
    var raw = lsGet(K_FOLDERS, null);
    return {
      google: raw && typeof raw.google === 'string' ? raw.google : ''
    };
  }

  function read() {
    var raw = lsGet(K_SET, null);
    var provider = raw && (raw.provider === 'microsoft' || raw.provider === 'google') ? raw.provider : '';
    var on = !!(raw && raw.on === true && provider);
    var last = raw && typeof raw.last === 'number' && isFinite(raw.last) && raw.last > 0 ? raw.last : 0;
    return { on: on, provider: provider, last: last };
  }
  function write(next) {
    var cur = read();
    next = next || {};
    var provider = next.provider !== undefined
      ? (next.provider === 'microsoft' || next.provider === 'google' ? next.provider : '')
      : cur.provider;
    var on = next.on !== undefined ? !!next.on : cur.on;
    var last = next.last !== undefined ? (typeof next.last === 'number' && isFinite(next.last) && next.last > 0 ? next.last : 0) : cur.last;
    if (on && !provider) on = false;
    var obj = { on: on, provider: provider };
    if (last > 0) obj.last = last;
    return lsSet(K_SET, obj) ? obj : null;
  }

  function readToken() {
    try {
      var raw = sessionStorage.getItem(K_TOKEN);
      if (!raw) return null;
      var t = JSON.parse(raw);
      if (!t || (t.provider !== 'google' && t.provider !== 'microsoft') || typeof t.access !== 'string' || !t.access) return null;
      return { provider: t.provider, access: t.access, exp: Number(t.exp) || 0, refresh: typeof t.refresh === 'string' ? t.refresh : '' };
    } catch (e) { return null; }
  }
  function saveToken(t) {
    token = t;
    try { sessionStorage.setItem(K_TOKEN, JSON.stringify(t)); } catch (e) {}
  }
  function dropToken() {
    token = null;
    try { sessionStorage.removeItem(K_TOKEN); } catch (e) {}
  }

  function fmtTime(ts) {
    try { return new Date(ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; }
  }
  function note(key, vars, bad) {
    return { key: key, vars: vars || null, bad: !!bad };
  }
  function failNote(e) {
    var raw = String((e && e.message) || e || '');
    var code = raw.split(':')[0];
    if (code === 'pick') return note(STATUS.PICK, null, true);
    if (code === 'needs_client' || code === 'no_client' || code === 'invalid_client' || code === 'unauthorized_client' || code === 'invalid_scope') return note(STATUS.NEED, null, true);
    if (code === 'popup_blocked' || code === 'popup_failed_to_open') return note(STATUS.POPUP, null, true);
    if (code === 'popup_closed' || code === 'denied' || code === 'access_denied' || code === 'no_token' || code === 'state' || /^oauth/.test(code)) return note(STATUS.FAILED, null, true);
    if (code === 'signin') return note(STATUS.EXPIRED, null, true);
    if (code === 'insecure') return note(STATUS.SECURE, null, true);
    if (code === 'empty') return note(STATUS.EMPTY, null, true);
    if (code === 'bad_file') return note(STATUS.FILE, null, true);
    if (code === 'store') return note(STATUS.STORE, null, true);
    if (code === 'gis' || isNet(e)) return note(STATUS.NET, null, true);
    if (/^(http_|upload|folder)/.test(code)) return note(STATUS.HTTP, null, true);
    return note(STATUS.ANY, null, true);
  }
  function show(e) {
    var f = failNote(e);
    current = f;
    render();
  }

  /* ---------- Google sign-in and Drive ---------- */
  function loadGis() {
    if (window.google && window.google.accounts && window.google.accounts.oauth2) return Promise.resolve();
    if (gisPromise) return gisPromise;
    gisPromise = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      var timer = setTimeout(function () { gisPromise = null; reject(err('gis')); }, 20000);
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.defer = true;
      s.onload = function () { clearTimeout(timer); resolve(); };
      s.onerror = function () { clearTimeout(timer); gisPromise = null; reject(err('gis')); };
      document.head.appendChild(s);
    });
    return gisPromise;
  }
  function googleSignIn(askAgain) {
    if (!G_CLIENT) return Promise.reject(err('needs_client'));
    return loadGis().then(function () {
      return new Promise(function (resolve, reject) {
        var settled = false;
        function ok(t) { if (settled) return; settled = true; token = t; saveToken(t); resolve(t); }
        function no(e) { if (settled) return; settled = true; reject(e); }
        try {
          var client = window.google.accounts.oauth2.initTokenClient({
            client_id: G_CLIENT,
            scope: G_SCOPE,
            callback: function (resp) {
              if (resp && resp.error) return no(err(resp.error === 'access_denied' ? 'denied' : resp.error));
              if (!resp || !resp.access_token) return no(err('no_token'));
              ok({
                provider: 'google',
                access: resp.access_token,
                exp: Date.now() + ((Number(resp.expires_in) || 3600) * 1000) - 60000,
                refresh: ''
              });
            },
            error_callback: function (e) { no(err((e && (e.type || e.message)) || 'denied')); }
          });
          client.requestAccessToken(askAgain ? { prompt: 'consent' } : {});
        } catch (e) { no(e); }
      });
    });
  }
  function googleApi(url, opts) {
    opts = opts || {};
    if (!token || token.provider !== 'google' || token.exp <= Date.now() + 5000) {
      dropToken();
      return Promise.reject(err('signin'));
    }
    var headers = Object.assign({}, opts.headers || {}, { Authorization: 'Bearer ' + token.access });
    var init = { method: opts.method || 'GET', headers: headers, cache: 'no-store' };
    if (opts.body != null) init.body = opts.body;
    return wfFetch(url, init).then(function (res) {
      if (res.status === 401) { dropToken(); throw err('signin'); }
      if (!res.ok) throw err('http_' + res.status);
      return res;
    });
  }
  function googleFindFolder() {
    var name = FOLDER.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    var q = "name='" + name + "' and mimeType='application/vnd.google-apps.folder' and trashed=false";
    return googleApi('https://www.googleapis.com/drive/v3/files?pageSize=10&fields=files(id,name)&q=' + encodeURIComponent(q))
      .then(function (res) { return res.json(); })
      .then(function (data) {
        var hit = (data.files || [])[0];
        if (hit && hit.id) { folders.google = hit.id; lsSet(K_FOLDERS, folders); return hit.id; }
        return googleApi('https://www.googleapis.com/drive/v3/files?fields=id', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json; charset=UTF-8' },
          body: JSON.stringify({ name: FOLDER, mimeType: 'application/vnd.google-apps.folder' })
        }).then(function (r) { return r.json(); }).then(function (file) {
          if (!file || !file.id) throw err('folder');
          folders.google = file.id;
          lsSet(K_FOLDERS, folders);
          return file.id;
        });
      });
  }
  function googleFolder() {
    var cached = folders.google;
    if (!cached) return googleFindFolder();
    return googleApi('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(cached) + '?fields=id,trashed')
      .then(function (res) { return res.json(); })
      .then(function (file) {
        if (file && file.id && !file.trashed) return file.id;
        folders.google = ''; lsSet(K_FOLDERS, folders);
        return googleFindFolder();
      })
      .catch(function (e) {
        if (String(e && e.message).indexOf('http_404') === 0) {
          folders.google = ''; lsSet(K_FOLDERS, folders);
          return googleFindFolder();
        }
        throw e;
      });
  }
  function googleUpload(name, text) {
    return googleFolder().then(function (folderId) {
      return googleApi('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,modifiedTime,size', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'application/json' },
        body: JSON.stringify({ name: name, mimeType: 'application/json', parents: [folderId] })
      }).then(function (res) {
        var loc = '';
        try { loc = res.headers.get('Location') || res.headers.get('location') || ''; } catch (e) {}
        if (!loc) throw err('upload');
        return wfFetch(loc, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: text }, 120000);
      }).then(function (res) {
        if (!res.ok) throw err('http_' + res.status);
        return res.json();
      });
    });
  }
  function googleList() {
    return googleFolder().then(function (folderId) {
      var q = "'" + folderId + "' in parents and trashed=false and name contains 'webforge-backup-'";
      var url = 'https://www.googleapis.com/drive/v3/files?pageSize=100&orderBy=modifiedTime desc&fields=files(id,name,modifiedTime,size)&q=' + encodeURIComponent(q);
      return googleApi(url).then(function (res) { return res.json(); });
    }).then(function (data) {
      return (data.files || []).filter(function (f) { return isBackupName(f && f.name); }).sort(byNewest);
    });
  }
  function googleDownload(id) {
    return googleApi('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id) + '?alt=media')
      .then(function (res) { return res.text(); });
  }
  function revokeGoogle(t) {
    if (!t || t.provider !== 'google' || !t.access) return;
    try {
      fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(t.access), {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: ''
      }).catch(function () {});
    } catch (e) {}
  }

  /* ---------- Microsoft sign-in and OneDrive ---------- */
  function callbackUrl() {
    var clean = location.href.replace(/[?#].*$/, '');
    return new URL('cloud-callback.html', clean).href;
  }
  function b64url(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function randBytes(n) {
    var a = new Uint8Array(n);
    window.crypto.getRandomValues(a);
    return a;
  }
  function pkceChallenge(verifier) {
    return window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)).then(function (buf) {
      return b64url(new Uint8Array(buf));
    });
  }
  function waitForCode(popup, state) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var poll = 0;
      var timer = 0;
      function finish(e, code) {
        if (done) return;
        done = true;
        clearInterval(poll);
        clearTimeout(timer);
        window.removeEventListener('message', onMessage);
        if (e) reject(e); else resolve(code);
      }
      function onMessage(ev) {
        if (ev.origin !== location.origin) return;
        var data = ev.data;
        if (!data || data.type !== 'wf-cloud-oauth') return;
        if (data.state !== state) return finish(err('state'));
        if (data.error) return finish(err(data.error === 'access_denied' ? 'denied' : 'oauth'));
        if (!data.code) return finish(err('no_token'));
        finish(null, data.code);
      }
      window.addEventListener('message', onMessage);
      poll = setInterval(function () {
        if (popup.closed) finish(err('popup_closed'));
      }, 400);
      timer = setTimeout(function () { finish(err('popup_closed')); }, 5 * 60 * 1000);
    });
  }
  function msToken(form) {
    return wfFetch('https://login.microsoftonline.com/' + MS_TENANT + '/oauth2/v2.0/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(form).toString()
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) {
          var c = data && data.error ? String(data.error) : '';
          if (c === 'invalid_client' || c === 'unauthorized_client') throw err('needs_client');
          if (res.status === 400 || res.status === 401) throw err('oauth');
          throw err('http_' + res.status);
        }
        if (!data || !data.access_token) throw err('no_token');
        return data;
      });
    });
  }
  function microsoftSignIn() {
    if (!MS_CLIENT) return Promise.reject(err('needs_client'));
    if (!window.crypto || !window.crypto.subtle || !window.crypto.getRandomValues || typeof TextEncoder === 'undefined') {
      return Promise.reject(err('insecure'));
    }
    var redirect = callbackUrl();
    var verifier = b64url(randBytes(32));
    var state = b64url(randBytes(16));
    var popup = null;
    try { popup = window.open('about:blank', 'wfCloudSignIn', 'width=520,height=640,menubar=no,toolbar=no,status=no'); } catch (e) { popup = null; }
    if (!popup) return Promise.reject(err('popup_blocked'));
    return pkceChallenge(verifier).then(function (challenge) {
      var query = new URLSearchParams({
        client_id: MS_CLIENT,
        response_type: 'code',
        redirect_uri: redirect,
        response_mode: 'query',
        scope: MS_SCOPE,
        state: state,
        code_challenge: challenge,
        code_challenge_method: 'S256'
      }).toString();
      try { popup.location.href = 'https://login.microsoftonline.com/' + MS_TENANT + '/oauth2/v2.0/authorize?' + query; } catch (e) {}
      return waitForCode(popup, state);
    }).then(function (code) {
      try { if (popup && !popup.closed) popup.close(); } catch (e) {}
      return msToken({
        client_id: MS_CLIENT,
        grant_type: 'authorization_code',
        code: code,
        redirect_uri: redirect,
        code_verifier: verifier,
        scope: MS_SCOPE
      });
    }).then(function (data) {
      var t = {
        provider: 'microsoft',
        access: data.access_token,
        exp: Date.now() + ((Number(data.expires_in) || 3600) * 1000) - 60000,
        refresh: data.refresh_token || ''
      };
      token = t;
      saveToken(t);
      msFolderReady = false;
      return t;
    }).catch(function (e) {
      try { if (popup && !popup.closed) popup.close(); } catch (x) {}
      throw e;
    });
  }
  function msRefresh() {
    if (!token || token.provider !== 'microsoft' || !token.refresh) return Promise.reject(err('signin'));
    if (!MS_CLIENT) return Promise.reject(err('needs_client'));
    var refresh = token.refresh;
    return msToken({
      client_id: MS_CLIENT,
      grant_type: 'refresh_token',
      refresh_token: refresh,
      scope: MS_SCOPE,
      redirect_uri: callbackUrl()
    }).then(function (data) {
      var t = {
        provider: 'microsoft',
        access: data.access_token,
        exp: Date.now() + ((Number(data.expires_in) || 3600) * 1000) - 60000,
        refresh: data.refresh_token || refresh
      };
      token = t;
      saveToken(t);
      return t;
    });
  }
  function msRoot() { return 'https://graph.microsoft.com/v1.0/me/drive/root'; }
  function graph(url, opts, retried) {
    opts = opts || {};
    if (!token || token.provider !== 'microsoft') return Promise.reject(err('signin'));
    var headers = Object.assign({}, opts.headers || {}, { Authorization: 'Bearer ' + token.access });
    var init = { method: opts.method || 'GET', headers: headers, cache: 'no-store' };
    if (opts.body != null) init.body = opts.body;
    return wfFetch(url, init).then(function (res) {
      if (res.status === 401) {
        if (!retried && token && token.refresh) {
          return msRefresh().catch(function (e) {
            var m = String((e && e.message) || '');
            if (m === 'needs_client' || isNet(e)) throw e;
            dropToken();
            throw err('signin');
          }).then(function () { return graph(url, opts, true); });
        }
        dropToken();
        throw err('signin');
      }
      if (!res.ok) throw err('http_' + res.status);
      return res;
    });
  }
  function msFolder() {
    if (msFolderReady) return Promise.resolve();
    return graph(msRoot() + ':/' + encodeURIComponent(FOLDER) + '?$select=id,name,folder')
      .then(function (res) { return res.json(); })
      .then(function (item) {
        if (!item || !item.id) throw err('folder');
        msFolderReady = true;
      })
      .catch(function (e) {
        if (String(e && e.message).indexOf('http_404') !== 0) throw e;
        return graph(msRoot() + '/children', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: FOLDER, folder: {}, '@microsoft.graph.conflictBehavior': 'fail' })
        }).then(function (res) { return res.json(); }).then(function (item) {
          if (!item || !item.id) throw err('folder');
          msFolderReady = true;
        }).catch(function (e2) {
          if (e2 && e2.message === 'http_409') { msFolderReady = true; return; }
          throw e2;
        });
      });
  }
  function msUpload(name, text) {
    return msFolder().then(function () {
      var base = msRoot() + ':/' + encodeURIComponent(FOLDER) + '/' + encodeURIComponent(name);
      var bytes = new TextEncoder().encode(text);
      if (bytes.length <= SIMPLE_UPLOAD) {
        return graph(base + ':/content', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: text
        }).then(function (res) { return res.json(); });
      }
      return graph(base + ':/createUploadSession', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item: { '@microsoft.graph.conflictBehavior': 'replace' } })
      }).then(function (res) { return res.json(); }).then(function (session) {
        if (!session || !session.uploadUrl) throw err('upload');
        var chunk = 4 * 320 * 1024;
        var offset = 0;
        function nextPart() {
          var end = Math.min(offset + chunk, bytes.length);
          var part = bytes.subarray(offset, end);
          return wfFetch(session.uploadUrl, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              'Content-Range': 'bytes ' + offset + '-' + (end - 1) + '/' + bytes.length
            },
            body: part
          }, 120000).then(function (res) {
            if (res.status !== 202 && !res.ok) throw err('http_' + res.status);
            offset = end;
            if (offset < bytes.length) return nextPart();
            return res.json();
          });
        }
        return nextPart();
      });
    });
  }
  function msList() {
    return msFolder().then(function () {
      return graph(msRoot() + ':/' + encodeURIComponent(FOLDER) + ':/children?$select=id,name,size,lastModifiedDateTime&$top=200');
    }).then(function (res) { return res.json(); }).then(function (data) {
      return (data.value || []).filter(function (f) { return isBackupName(f && f.name); }).sort(byNewest);
    });
  }
  function msDownload(id) {
    return graph('https://graph.microsoft.com/v1.0/me/drive/items/' + encodeURIComponent(id) + '/content')
      .then(function (res) { return res.text(); });
  }

  /* ---------- backup, restore and status ---------- */
  function isBackupName(name) {
    return /^webforge-backup-[0-9A-Za-z._-]+\.json$/.test(String(name || ''));
  }
  function byNewest(a, b) {
    var ta = Date.parse((a && (a.lastModifiedDateTime || a.modifiedTime)) || '') || 0;
    var tb = Date.parse((b && (b.lastModifiedDateTime || b.modifiedTime)) || '') || 0;
    if (tb !== ta) return tb - ta;
    return String((b && b.name) || '').localeCompare(String((a && a.name) || ''));
  }
  function backupName() {
    var d = new Date();
    var p = function (n) { return String(n).padStart(2, '0'); };
    return 'webforge-backup-' + d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + '-' +
      p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()) + '-' + String(d.getMilliseconds()).padStart(3, '0') + '.json';
  }
  function buildPayload() {
    if (typeof window.wfBackupPayload === 'function') return window.wfBackupPayload();
    throw err('payload');
  }
  function parseBackup(text) {
    var data;
    try { data = JSON.parse(text); } catch (e) { throw err('bad_file'); }
    if (!data || data.app !== 'WebForge Studio' || !Array.isArray(data.projects)) throw err('bad_file');
    for (var i = 0; i < data.projects.length; i++) {
      var p = data.projects[i];
      if (!p || typeof p !== 'object' || !p.id) throw err('bad_file');
    }
    if (data.assets != null && !Array.isArray(data.assets)) throw err('bad_file');
    if (data.components != null && !Array.isArray(data.components)) throw err('bad_file');
    return data;
  }
  function signInWith(provider) {
    if (provider === 'google') return googleSignIn(true);
    if (provider === 'microsoft') { msFolderReady = false; return microsoftSignIn(); }
    return Promise.reject(err('pick'));
  }
  function ensureToken(cfg, interactive) {
    if (!cfg.provider) return Promise.reject(err('pick'));
    if (token && token.provider === cfg.provider && token.exp > Date.now() + 5000) return Promise.resolve(token);
    if (cfg.provider === 'microsoft' && token && token.provider === 'microsoft' && token.refresh) {
      return msRefresh().catch(function (e) {
        var m = String((e && e.message) || '');
        if (m === 'needs_client' || isNet(e)) throw e;
        if (!interactive) throw err('signin');
        return signInWith('microsoft');
      });
    }
    if (!interactive) return Promise.reject(err('signin'));
    return signInWith(cfg.provider);
  }
  function doBackup(manual, options) {
    options = options || {};
    var cfg = read();
    if (!cfg.on || !cfg.provider) return Promise.resolve(false);
    if (busy) return Promise.resolve(false);
    var id = ++attempt;
    busy = true;
    current = options.first ? note(STATUS.ON_FIRST) : null;
    render();
    var provider = cfg.provider;
    var interactive = manual || !!options.interactive;
    return ensureToken(cfg, interactive).then(function () {
      if (id !== attempt) throw err('off');
      var text;
      try { text = JSON.stringify(buildPayload()); } catch (e) { throw err('payload'); }
      var name = backupName();
      return provider === 'microsoft' ? msUpload(name, text) : googleUpload(name, text);
    }).then(function () {
      if (id !== attempt) return false;
      var cur = read();
      if (!cur.on || cur.provider !== provider) { busy = false; render(); return false; }
      var now = Date.now();
      var saved = write({ on: true, provider: provider, last: now });
      busy = false;
      if (!saved) { current = note(STATUS.STORE, null, true); render(); return false; }
      current = null;
      render();
      return true;
    }).catch(function (e) {
      if (id !== attempt) return false;
      busy = false;
      show(e);
      return false;
    });
  }
  function backupNow() {
    var cfg = read();
    if (!cfg.on || !cfg.provider) { render(); return Promise.resolve(false); }
    return doBackup(true, {});
  }
  function enable(provider) {
    if (busy) return Promise.resolve(false);
    if (!provider || (provider !== 'microsoft' && provider !== 'google')) {
      current = note(STATUS.PICK, null, true);
      render();
      return Promise.resolve(false);
    }
    if (provider === 'microsoft' && !MS_CLIENT) { current = note(STATUS.NEED, null, true); render(); return Promise.resolve(false); }
    if (provider === 'google' && !G_CLIENT) { current = note(STATUS.NEED, null, true); render(); return Promise.resolve(false); }
    var id = ++attempt;
    busy = true;
    current = note(STATUS.SIGNIN);
    render();
    if (token && token.provider !== provider) dropToken();
    return signInWith(provider).then(function () {
      if (id !== attempt) { dropToken(); return false; }
      var saved = write({ on: true, provider: provider, last: 0 });
      if (!saved) { dropToken(); throw err('store'); }
      busy = false;
      return doBackup(false, { first: true });
    }).catch(function (e) {
      if (id !== attempt) return false;
      busy = false;
      var cur = read();
      if (!(cur.on && cur.provider === provider)) dropToken();
      show(e);
      return false;
    });
  }
  function disable() {
    clearTimeout(autoTimer);
    autoTimer = 0;
    attempt++;
    var old = token || readToken();
    var cfg = read();
    dropToken();
    busy = false;
    if (!write({ on: false, provider: cfg.provider, last: cfg.last })) {
      current = note(STATUS.STORE, null, true);
      render();
      return;
    }
    if (old && old.provider === 'google') revokeGoogle(old);
    current = null;
    render();
  }
  function restoreLatest() {
    var cfg = read();
    if (!cfg.on || !cfg.provider) { render(); return Promise.resolve(false); }
    if (busy) return Promise.resolve(false);
    var id = ++attempt;
    busy = true;
    render();
    var provider = cfg.provider;
    return ensureToken(cfg, true).then(function () {
      if (id !== attempt) throw err('off');
      return provider === 'microsoft' ? msList() : googleList();
    }).then(function (files) {
      if (id !== attempt) throw err('off');
      if (!files || !files.length) throw err('empty');
      var newest = files[0];
      return provider === 'microsoft' ? msDownload(newest.id) : googleDownload(newest.id);
    }).then(function (text) {
      if (id !== attempt) return false;
      var data = parseBackup(text);
      busy = false;
      render();
      if (typeof window.askConfirm !== 'function' || typeof window.wfRestoreData !== 'function') throw err('payload');
      var p = data.projects.length;
      var a = Array.isArray(data.assets) ? data.assets.length : 0;
      window.askConfirm({
        title: 'Restore cloud backup',
        msg: 'Adds ' + p + ' project' + (p === 1 ? '' : 's') + ' and ' + a + ' media file' + (a === 1 ? '' : 's') +
          ' from the newest backup in your ' + FOLDER + ' folder. Existing websites stay unless the backup has a newer copy. The page reloads after the restore.',
        ok: 'Restore',
        onOk: function () { window.wfRestoreData(data); }
      });
      return true;
    }).catch(function (e) {
      if (id !== attempt) return false;
      busy = false;
      show(e);
      return false;
    });
  }
  function setProvider(p) {
    if (p !== 'microsoft' && p !== 'google') return;
    var cfg = read();
    if (cfg.on || busy) return;
    if (!write({ on: false, provider: p, last: cfg.last })) {
      current = note(STATUS.STORE, null, true);
      render();
      return;
    }
    current = null;
    render();
  }
  function toggle() {
    var cfg = read();
    if (cfg.on) disable();
    else enable(cfg.provider);
  }
  function scheduleAuto() {
    var cfg = read();
    if (!cfg.on || !cfg.provider) return;
    clearTimeout(autoTimer);
    autoTimer = setTimeout(function () {
      autoTimer = 0;
      autoRun();
    }, AUTO_DELAY);
  }
  function autoRun() {
    var cfg = read();
    if (!cfg.on || !cfg.provider || busy) return;
    if (cfg.last && Date.now() - cfg.last < AUTO_GAP) return;
    if (!token || token.provider !== cfg.provider || token.exp <= Date.now() + 5000) {
      if (!(cfg.provider === 'microsoft' && token && token.provider === 'microsoft' && token.refresh)) {
        current = null;
        render();
        return;
      }
    }
    doBackup(false, { interactive: false });
  }
  function hookSave() {
    if (typeof window.save !== 'function') return;
    var prev = window.save;
    if (prev.__wfCloudHooked) return;
    var wrapped = function () {
      var res = prev.apply(this, arguments);
      scheduleAuto();
      return res;
    };
    wrapped.__wfCloudHooked = true;
    window.save = wrapped;
  }

  function paintNote(cfg) {
    var el = $('setCloudNote');
    if (!el) return;
    var n = current;
    if (!n) {
      var fresh = token && token.provider === cfg.provider && token.exp > Date.now() + 5000;
      if (!cfg.on) n = note(STATUS.OFF);
      else if (fresh && cfg.last) n = note(STATUS.ON_TIME, { time: fmtTime(cfg.last) });
      else n = note(STATUS.ON_NEXT);
    }
    el.textContent = T(n.key, n.vars || null);
    el.style.color = n.bad ? '#c02b2b' : '';
  }
  function setSwitchState(id, on) {
    var b = $(id);
    if (!b) return;
    b.classList.toggle('on', !!on);
    b.setAttribute('aria-checked', on ? 'true' : 'false');
  }
  function render() {
    if (!$('setCloudOn')) return;
    var cfg = read();
    setSwitchState('setCloudOn', cfg.on);
    var sw = $('setCloudOn');
    if (sw) sw.disabled = busy && !cfg.on;
    Array.prototype.forEach.call(document.querySelectorAll('#setCloudProvider [data-set-cloud-provider]'), function (b) {
      var p = b.getAttribute('data-set-cloud-provider');
      var sel = cfg.provider === p;
      b.classList.toggle('on', sel);
      b.setAttribute('aria-pressed', sel ? 'true' : 'false');
      b.disabled = cfg.on || busy;
    });
    var actions = $('setCloudActions');
    if (actions) actions.hidden = !cfg.on;
    ['setCloudBackup', 'setCloudRestore'].forEach(function (id) {
      var b = $(id);
      if (b) b.disabled = busy;
    });
    paintNote(cfg);
  }

  function init() {
    if (!$('setCloudOn')) return;
    var cfg = read();
    token = readToken();
    if (token && token.provider !== cfg.provider) dropToken();
    if (!cfg.on && token) dropToken();
    $('setCloudOn').addEventListener('click', toggle);
    Array.prototype.forEach.call(document.querySelectorAll('#setCloudProvider [data-set-cloud-provider]'), function (b) {
      b.addEventListener('click', function () { setProvider(b.getAttribute('data-set-cloud-provider')); });
    });
    var back = $('setCloudBackup');
    if (back) back.addEventListener('click', function () { backupNow(); });
    var rest = $('setCloudRestore');
    if (rest) rest.addEventListener('click', function () { restoreLatest(); });
    window.addEventListener('wf-lang', function () { render(); });
    window.addEventListener('storage', function (ev) {
      if (ev.key !== K_SET) return;
      current = null;
      if (!read().on) dropToken();
      render();
    });
    hookSave();
    render();
  }

  window.WFCloudBackup = {
    read: read,
    isOn: function () { return read().on; },
    enable: enable,
    disable: disable,
    setProvider: setProvider,
    backupNow: backupNow,
    restoreLatest: restoreLatest,
    refresh: render,
    callbackUrl: callbackUrl
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
