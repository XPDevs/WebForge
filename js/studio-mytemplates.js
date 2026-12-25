/* WebForge Studio, My Templates.
   Saves a normal website as a reusable template and reads the saved templates
   in the studio, dashboard and template store. Templates live in the same
   browser database as the websites, so they stay on this device. */
(function () {
  'use strict';

  var DB_NAME = 'webforge.studio', DB_VER = 3, KEY = 'myTemplates', LS_KEY = 'webforge.myTemplates.v1';

  function upgrade(d) {
    if (!d.objectStoreNames.contains('projects')) d.createObjectStore('projects', { keyPath: 'id' });
    if (!d.objectStoreNames.contains('settings')) d.createObjectStore('settings', { keyPath: 'key' });
    if (!d.objectStoreNames.contains('components')) d.createObjectStore('components', { keyPath: 'id' });
    if (!d.objectStoreNames.contains('assets')) d.createObjectStore('assets', { keyPath: 'id' });
    if (!d.objectStoreNames.contains('media')) d.createObjectStore('media', { keyPath: 'id' });
  }

  function open() {
    return new Promise(function (resolve, reject) {
      if (!('indexedDB' in window)) return reject(new Error('No database'));
      var settled = false;
      var finish = function (db) { if (!settled) { settled = true; resolve(db); } };
      var req;
      try { req = indexedDB.open(DB_NAME, DB_VER); } catch (e) { return reject(e); }
      req.onupgradeneeded = function () { upgrade(req.result); };
      req.onsuccess = function () { finish(req.result); };
      req.onerror = function () { reject(req.error || new Error('Database error')); };
      req.onblocked = function () { reject(new Error('Database blocked')); };
      setTimeout(function () { reject(new Error('Database timeout')); }, 4000);
    });
  }

  function readLocal() {
    try {
      var list = JSON.parse(localStorage.getItem(LS_KEY) || '[]');
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }
  function writeLocal(list) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(list)); return true; } catch (e) { return false; }
  }

  function cleanList(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(function (t) { return t && typeof t === 'object' && t.id && t.name; });
  }

  function read() {
    return open().then(function (db) {
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction('settings', 'readonly');
          var r = tx.objectStore('settings').get(KEY);
          r.onsuccess = function () {
            try { db.close(); } catch (e) {}
            var value = r.result && r.result.value;
            resolve(cleanList(Array.isArray(value) ? value : readLocal()));
          };
          r.onerror = function () { try { db.close(); } catch (e) {} resolve(cleanList(readLocal())); };
        } catch (e) { try { db.close(); } catch (e2) {} resolve(cleanList(readLocal())); }
      });
    }).catch(function () { return cleanList(readLocal()); });
  }

  function write(list) {
    var rows = cleanList(list);
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        try {
          var tx = db.transaction('settings', 'readwrite');
          tx.objectStore('settings').put({ key: KEY, value: rows });
          tx.oncomplete = function () { try { db.close(); } catch (e) {} writeLocal(rows); resolve(rows); };
          tx.onerror = tx.onabort = function () { try { db.close(); } catch (e) {} reject(tx.error || new Error('Database error')); };
        } catch (e) { try { db.close(); } catch (e2) {} reject(e); }
      });
    }).catch(function (e) {
      if (writeLocal(rows)) return rows;
      throw e;
    });
  }

  function newId() {
    return 'mt' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  }

  /* A saved template uses the same page and element shape as the built in
     templates, so the store preview and the studio apply path work for both. */
  function templateProps(el) {
    var props = {};
    Object.keys(el || {}).forEach(function (k) {
      if (k === 'id' || k === '_h') return;
      if (el[k] !== undefined) props[k] = el[k];
    });
    return props;
  }

  function fromProject(project, name, desc) {
    project = project || {};
    var pages = Array.isArray(project.pages) ? project.pages : [];
    var blocks = pages.reduce(function (n, p) { return n + ((p && p.els) || []).length; }, 0);
    var cleanName = String(name || project.name || 'My template').trim().slice(0, 80) || 'My template';
    var auto = 'Saved from your website. ' + pages.length + (pages.length === 1 ? ' page' : ' pages') + ', ' + blocks + (blocks === 1 ? ' block' : ' blocks') + '.';
    var now = Date.now();
    var theme = {};
    try { theme = JSON.parse(JSON.stringify(project.theme || {})); } catch (e) { theme = {}; }
    return {
      id: newId(),
      name: cleanName,
      desc: String(desc || auto).slice(0, 240),
      cat: 'My Templates',
      tags: ['Saved by you'],
      new: false,
      custom: true,
      created: now,
      updated: now,
      theme: theme,
      pages: pages.map(function (p) {
        p = p || {};
        return {
          name: String(p.name || 'Page'),
          slug: String(p.slug || 'page'),
          title: String(p.title || ''),
          desc: String(p.desc || ''),
          css: String(p.css || ''),
          head: String(p.head || ''),
          els: (p.els || []).filter(function (el) { return el && el.type; }).map(function (el) { return [el.type, templateProps(el)]; })
        };
      })
    };
  }

  function counts(t) {
    var pages = t && Array.isArray(t.pages) && t.pages.length ? t.pages : [{ els: (t && t.els) || [] }];
    return { pages: pages.length, blocks: pages.reduce(function (n, p) { return n + ((p && p.els) || []).length; }, 0) };
  }

  /* Blob URLs for saved video and audio, so store previews can play the media
     that lives in the chunked media store. */
  function mediaMap(templates) {
    var ids = [];
    (templates || []).forEach(function (t) {
      (t.pages || []).forEach(function (p) {
        ((p && p.els) || []).forEach(function (pair) {
          var props = pair && pair[1];
          var src = props && props.src;
          if (typeof src === 'string' && src.indexOf('wfasset:') === 0) {
            var id = src.slice(8);
            if (id && ids.indexOf(id) < 0) ids.push(id);
          }
        });
      });
    });
    var map = {};
    if (!ids.length) return Promise.resolve(map);
    return open().then(function (db) {
      return new Promise(function (resolve) {
        var done = false;
        var finish = function () { if (!done) { done = true; try { db.close(); } catch (e) {} resolve(map); } };
        try {
          var tx = db.transaction(['assets', 'media'], 'readonly');
          var assetsReq = tx.objectStore('assets').getAll();
          var result = { assets: [], media: [] };
          assetsReq.onsuccess = function () {
            var rows = assetsReq.result || [];
            var wanted = rows.filter(function (a) { return ids.indexOf(a.id) >= 0 && a.chunked; });
            if (!wanted.length) { finish(); return; }
            var chunks = [];
            wanted.forEach(function (a) {
              var res = tx.objectStore('media').getAll(IDBKeyRange.bound(a.id + ':', a.id + ':\uffff'));
              chunks.push({ asset: a, req: res });
            });
            tx.oncomplete = function () {
              chunks.forEach(function (c) {
                var parts = (c.req.result || []).map(function (r) { return r && (r.bytes || r.blob); }).filter(Boolean);
                if (!parts.length) return;
                try { map[c.asset.id] = URL.createObjectURL(new Blob(parts, { type: c.asset.type || 'application/octet-stream' })); } catch (e) {}
              });
              finish();
            };
            tx.onerror = tx.onabort = finish;
          };
          assetsReq.onerror = finish;
        } catch (e) { finish(); }
      });
    }).catch(function () { return map; });
  }

  window.WFMyTemplates = {
    key: KEY,
    read: read,
    write: write,
    fromProject: fromProject,
    counts: counts,
    mediaMap: mediaMap,
    newId: newId,
    version: '1.0.0'
  };
})();
