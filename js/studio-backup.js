/* WebForge Studio recovery
   Folder backups, restore, durable undo and storage protection.
   Nothing leaves the device: the page writes straight to the chosen folder. */
(function () {
  'use strict';

  var DIR_KEY = 'backupDir';
  var supported = typeof window.showDirectoryPicker === 'function';
  var dirHandle = null;
  var dirty = false;
  var saveSeq = 0;
  var lastBackup = 0;
  var undoTimer = 0;
  var restoring = false;
  var originalSave = window.save;

  function el(id) { return document.getElementById(id); }
  function note(msg) { var n = el('backupNote'); if (n) n.textContent = msg; }
  function stamp() {
    var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
  }
  function projectId() { try { return typeof activeProjectId !== 'undefined' ? activeProjectId : ''; } catch (e) { return ''; } }

  if (typeof originalSave === 'function') {
    window.save = function () {
      /* While a restore writes the database, no pending page save may write
         the old copy back over it. */
      if (restoring) return Promise.resolve(false);
      saveSeq++;
      dirty = true;
      return originalSave.apply(this, arguments);
    };
  }

  async function ensurePermission(handle, ask) {
    if (!handle || !handle.queryPermission) return false;
    var opts = { mode: 'readwrite' };
    try {
      var state = await handle.queryPermission(opts);
      if (state === 'granted') return true;
      if (state === 'prompt' && ask) state = await handle.requestPermission(opts);
      return state === 'granted';
    } catch (e) { return false; }
  }

  function backupPayload() {
    return {
      app: 'WebForge Studio',
      version: (document.querySelector('meta[name="wf-version"]') || {}).content || '',
      created: new Date().toISOString(),
      projects: typeof projectsCache !== 'undefined' ? projectsCache : [],
      components: typeof componentsCache !== 'undefined' ? componentsCache : [],
      assets: typeof assetsCache !== 'undefined' ? assetsCache : []
    };
  }

  async function refreshDirNote() {
    if (!dirHandle) return;
    var ok = await ensurePermission(dirHandle, false);
    note('Folder: ' + dirHandle.name + (ok
      ? '. Backups run while the studio is open.'
      : '. Press Back up now to allow access again.'));
  }

  async function backupNow(manual) {
    if (!supported) { if (manual) toast('This browser cannot write to a folder. Use Chrome or Edge.'); return false; }
    if (!dirHandle) { if (manual) chooseFolder(); return false; }
    if (!(await ensurePermission(dirHandle, !!manual))) {
      refreshDirNote();
      if (manual) toast('Allow access to the folder first');
      return false;
    }
    try {
      var seq = saveSeq;
      var file = await dirHandle.getFileHandle('webforge-backup-' + stamp() + '.json', { create: true });
      var writable = await file.createWritable();
      await writable.write(JSON.stringify(backupPayload()));
      await writable.close();
      lastBackup = Date.now();
      /* Keep the dirty flag when a save happened while the file was written. */
      dirty = saveSeq !== seq;
      note('Folder: ' + dirHandle.name + '. Last backup ' + new Date().toLocaleString('en-GB'));
      if (manual) toast('The library is backed up');
      return true;
    } catch (e) {
      if (manual) toast('The backup could not be written');
      return false;
    }
  }

  async function chooseFolder() {
    if (!supported) return toast('Use Chrome or Edge to back up to a folder');
    try {
      var handle = await window.showDirectoryPicker({ mode: 'readwrite', id: 'webforge-backup' });
      dirHandle = handle;
      try { saveSetting(DIR_KEY, handle); } catch (e) {}
      note('Folder: ' + handle.name + '. Writing a backup now.');
      await backupNow(true);
    } catch (e) { /* the user closed the picker */ }
  }

  function mergeById(current, incoming, newerWins) {
    var list = (current || []).slice();
    (incoming || []).forEach(function (row) {
      if (!row || !row.id) return;
      var i = list.findIndex(function (x) { return x.id === row.id; });
      if (i < 0) list.push(row);
      else if (newerWins && (row.updated || 0) > (list[i].updated || 0)) list[i] = row;
      else if (!newerWins) list[i] = row;
    });
    return list;
  }

  async function restoreData(data) {
    var projects = mergeById(typeof projectsCache !== 'undefined' ? projectsCache : [], data.projects, true);
    var assets = mergeById(typeof assetsCache !== 'undefined' ? assetsCache : [], data.assets, false);
    var components = mergeById(typeof componentsCache !== 'undefined' ? componentsCache : [], data.components, false);
    restoring = true;
    try {
      /* Let a write that was already queued finish before the replace. */
      try { if (typeof persistQueue !== 'undefined') await persistQueue; } catch (e) {}
      if (typeof storeMode !== 'undefined' && storeMode === 'indexeddb') {
        await dbReplace('projects', projects);
        await dbReplace('assets', assets);
        await dbReplace('components', components);
      } else {
        localStorage.setItem(PROJ_KEY, JSON.stringify(projects));
        try { localStorage.setItem(LOCAL_COMP_KEY, JSON.stringify(components)); } catch (e) {}
        try { localStorage.setItem(LOCAL_ASSET_KEY, JSON.stringify(assets)); } catch (e) {}
      }
      /* Keep the live library and the save bookkeeping in step with the
         restored rows, so nothing writes the old copy back before reload. */
      try { projectsCache = projects; } catch (e) {}
      try { componentsCache = components; } catch (e) {}
      try { assetsCache = assets; } catch (e) {}
      try {
        if (typeof persistedSigs !== 'undefined' && typeof projectSig === 'function') {
          persistedSigs = new Map(projects.map(function (p) { return [p.id, projectSig(p)]; }));
        }
      } catch (e) {}
      try { clearTimeout(persistTimer); } catch (e) {}
      try { savePending = false; } catch (e) {}
      /* The local draft can hold an older copy of the active website. When it
         belongs to a restored website, drop it so the reload reads the row. */
      try {
        var draft = JSON.parse(localStorage.getItem(STORE) || 'null');
        if (draft && draft.id && projects.some(function (p) { return p && p.id === draft.id; })) localStorage.removeItem(STORE);
      } catch (e) {}
      toast('Backup restored, reloading');
      setTimeout(function () { location.reload(); }, 800);
    } catch (e) {
      restoring = false;
      toast('The backup could not be restored');
    }
  }

  function restoreFile(file) {
    if (!file) return;
    file.text().then(function (text) {
      var data;
      try { data = JSON.parse(text); } catch (e) { return toast('That file is not a WebForge backup'); }
      if (!data || !Array.isArray(data.projects)) return toast('That file is not a WebForge backup');
      askConfirm({
        title: 'Restore backup',
        msg: 'Adds ' + data.projects.length + ' project' + (data.projects.length === 1 ? '' : 's') + ' from this file. Existing websites stay unless the backup has a newer copy. The page reloads after the restore.',
        ok: 'Restore',
        onOk: function () { restoreData(data); }
      });
    }).catch(function () { toast('The file could not be read'); });
  }

  function updatePersistNote() {
    var n = el('persistNote');
    if (!n) return;
    if (!navigator.storage || !navigator.storage.persisted) {
      n.textContent = 'This browser cannot report storage protection.';
      return;
    }
    navigator.storage.persisted().then(function (on) {
      n.textContent = on
        ? 'This browser keeps the library when space gets low.'
        : 'The browser may clear the library when space gets low. Choose a backup folder.';
    }).catch(function () {});
  }

  async function requestPersist() {
    if (!navigator.storage || !navigator.storage.persist) return updatePersistNote();
    try {
      if (!(await navigator.storage.persisted())) await navigator.storage.persist();
    } catch (e) {}
    updatePersistNote();
  }

  /* Undo history that survives a reload or a crash.
     A fresh boot writes a one step history. Keep the saved, richer history
     when its top step is still the state on screen. */
  /* A saved snapshot can differ from the snapshot() made after a reload by a
     cached block height (_h) or default fields the loader adds, such as an
     empty theme.tokens list. Normalise those away so the real top step still
     matches. */
  function stripHeights(data) {
    if (data && Array.isArray(data.pages)) data.pages.forEach(function (p) {
      if (p && Array.isArray(p.els)) p.els.forEach(function (e) { if (e && typeof e === 'object') delete e._h; });
    });
    return data;
  }
  function canonSnapshot(raw) {
    if (typeof raw !== 'string') return '';
    try { return JSON.stringify(stripHeights(JSON.parse(raw))); } catch (e) { return raw; }
  }
  function snapKey(raw) {
    if (typeof raw !== 'string') return '';
    try {
      var data = stripHeights(JSON.parse(raw));
      if (data && data.theme && Array.isArray(data.theme.tokens) && !data.theme.tokens.length) delete data.theme.tokens;
      return JSON.stringify(data);
    } catch (e) { return raw; }
  }
  function sameSnapshot(a, b) {
    return a === b || snapKey(a) === snapKey(b);
  }

  function applyUndo(saved, force) {
    if (!saved || !Array.isArray(saved.hist) || !saved.hist.length) return false;
    var idx = Number(saved.hidx);
    if (!isFinite(idx)) idx = saved.hist.length - 1;
    idx = Math.max(0, Math.min(saved.hist.length - 1, Math.floor(idx)));
    if (!force && !sameSnapshot(saved.hist[idx], snapshot())) return false;
    hist = saved.hist.map(canonSnapshot);
    histMeta = Array.isArray(saved.histMeta) ? saved.histMeta.slice() : [];
    hidx = idx;
    updHistButtons();
    return true;
  }

  /* Cloud backup reuses the same payload and restore path, so both keep the
     same format and merge rules. */
  window.wfBackupPayload = backupPayload;
  window.wfRestoreData = restoreData;

  window.wfPersistUndo = function () {
    clearTimeout(undoTimer);
    undoTimer = setTimeout(function () {
      var id = projectId();
      if (!id || typeof hist === 'undefined' || !Array.isArray(hist) || !hist.length) return;
      if (typeof storeMode === 'undefined' || storeMode !== 'indexeddb' || typeof dbAll !== 'function') return;
      var start = Math.max(0, hist.length - 30);
      var payload = { hist: hist.slice(start), histMeta: histMeta.slice(start), hidx: hidx - start, at: Date.now() };
      if (payload.hidx < 0 || payload.hidx >= payload.hist.length) payload.hidx = payload.hist.length - 1;
      dbAll('settings').then(function (rows) {
        var row = (rows || []).find(function (r) { return r.key === 'undo.' + id; });
        var saved = row && row.value;
        var fresh = !!(saved && Array.isArray(saved.hist) && saved.hist.length && Date.now() - (saved.at || 0) <= 7 * 24 * 60 * 60 * 1000);
        /* Only adopt a richer saved history on a fresh, untouched boot, and
           only when its top step is the state on screen now. A shorter live
           history after an undo or a branch must overwrite the old one. */
        var untouched = hist.length === 1 && hidx === 0 && hist[0] === snapshot();
        var topIndex = 0;
        if (fresh) {
          var rawIdx = Number(saved.hidx);
          topIndex = Math.max(0, Math.min(saved.hist.length - 1, isFinite(rawIdx) ? Math.floor(rawIdx) : saved.hist.length - 1));
        }
        if (untouched && fresh && saved.hist.length > payload.hist.length && sameSnapshot(saved.hist[topIndex], snapshot()) && applyUndo(saved)) return;
        dbPut('settings', { key: 'undo.' + id, value: payload }).catch(function () {});
      }).catch(function () {
        dbPut('settings', { key: 'undo.' + id, value: payload }).catch(function () {});
      });
    }, 900);
  };

  window.wfRestoreUndo = function () {
    var id = projectId();
    if (!id) return;
    if (typeof storeMode === 'undefined' || storeMode !== 'indexeddb' || typeof dbAll !== 'function') return;
    dbAll('settings').then(function (rows) {
      var row = (rows || []).find(function (r) { return r.key === 'undo.' + id; });
      if (!row || !row.value) return;
      if (Date.now() - (row.value.at || 0) > 7 * 24 * 60 * 60 * 1000) return;
      applyUndo(row.value);
    }).catch(function () {});
  };

  function init() {
    var choose = el('setBackupDir');
    var backup = el('setBackupNow');
    var restore = el('setRestoreBackup');
    var input = el('backupFileInput');
    var persist = el('setPersistBtn');

    if (choose) choose.addEventListener('click', chooseFolder);
    if (backup) backup.addEventListener('click', function () { backupNow(true); });
    if (restore) restore.addEventListener('click', function () { if (input) input.click(); });
    if (input) input.addEventListener('change', function () {
      restoreFile(input.files && input.files[0]);
      input.value = '';
    });
    if (persist) persist.addEventListener('click', requestPersist);

    try { dirHandle = (typeof settingsCache !== 'undefined' && settingsCache[DIR_KEY]) || null; } catch (e) {}
    if (dirHandle) refreshDirNote();
    else if (!supported) note('Folder backup needs Chrome or Edge. Project files still download as before.');

    updatePersistNote();
    requestPersist();

    /* The first project opens during the studio boot, before this file loads.
       The ready flag can already be set when this script arrives, so poll too.
       Restore the saved undo history once per boot. */
    var undoStarted = false;
    function autoRestoreUndo() {
      if (undoStarted) return;
      undoStarted = true;
      setTimeout(function () { window.wfRestoreUndo(); }, 300);
    }
    window.addEventListener('wf-ready', autoRestoreUndo);
    (function afterReady() {
      if (window.__wfReady) { autoRestoreUndo(); return; }
      setTimeout(afterReady, 200);
    })();

    setInterval(function () {
      if (!dirHandle || !dirty) return;
      if (Date.now() - lastBackup < 5 * 60 * 1000) return;
      backupNow(false);
    }, 60 * 1000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
