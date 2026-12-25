/* WebForge Studio, workspace extras.
   Named versions, an export size report, a page weight panel and a publish
   checklist for the editor. Everything stays in this browser.
   Loaded after the editor and hooked into its existing functions. */
(function () {
  'use strict';

  var doc = document;
  var byId = function (id) { return doc.getElementById(id); };

  var versionPid = '';
  var installed = false;

  /* ---------- helpers ---------- */
  function clone(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }
  function txt(v) { return String(v == null ? '' : v); }
  function clean(t) { return String(t == null ? '' : t).toLowerCase().replace(/[^a-z0-9]+/g, '') || 'site'; }
  function projectOf(id) { return projectList().filter(function (p) { return p.id === id; })[0]; }
  function size(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n < 102400 ? (n / 1024).toFixed(1) : Math.round(n / 1024)) + ' KB';
    return (n / 1048576).toFixed(1) + ' MB';
  }
  function when(ts) {
    if (!ts) return 'not saved yet';
    return new Date(ts).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }
  function optimiseOn() {
    try { return localStorage.getItem('webforge.optimise') === '1'; } catch (e) { return false; }
  }
  function setOptimise(on) {
    if (typeof window.wfExportMin === 'function') window.wfExportMin(!!on);
    else { try { localStorage.setItem('webforge.optimise', on ? '1' : '0'); } catch (e) {} }
    var box = byId('optMin');
    if (box) box.checked = !!on;
    var btn = byId('wOptimise');
    if (btn) btn.textContent = on ? 'Stop reducing the size' : 'Reduce the export size';
  }

  /* ---------- image weight warnings ---------- */
  var IMG_LIMIT_KEY = 'webforge.imageLimitKb';
  var IMG_LIMIT_DEFAULT = 300;

  function clampLimit(n) {
    n = Number(n);
    if (!isFinite(n) || n <= 0) return IMG_LIMIT_DEFAULT;
    return Math.min(5000, Math.max(20, Math.round(n)));
  }
  function limitKb() {
    try {
      var raw = localStorage.getItem(IMG_LIMIT_KEY);
      if (raw === null || raw === '') return IMG_LIMIT_DEFAULT;
      return clampLimit(raw);
    } catch (e) { return IMG_LIMIT_DEFAULT; }
  }
  function setLimitKb(n) {
    var v = clampLimit(n);
    try { localStorage.setItem(IMG_LIMIT_KEY, String(v)); } catch (e) {}
    return v;
  }
  function dataBytes(src) {
    src = txt(src);
    var i = src.indexOf(',');
    return i < 0 ? src.length : Math.round((src.length - i - 1) * 0.75);
  }
  function isRasterImage(src) {
    return /^data:image\/(png|jpe?g|webp|gif|bmp|avif)[;,]/i.test(txt(src));
  }
  function blockLabel(el) {
    if (!el) return 'Image';
    try { return el.name || (typeof REG !== 'undefined' && REG[el.type] && REG[el.type].lb) || el.type || 'Image'; } catch (e) { return el.type || 'Image'; }
  }
  function heavyImages() {
    var out = [];
    var lim = limitKb() * 1024;
    try {
      if (typeof state === 'undefined' || !state || !Array.isArray(state.pages)) return out;
      state.pages.forEach(function (p) {
        (p.els || []).forEach(function (e) {
          if (!e || typeof e.src !== 'string' || !/^data:image\//i.test(e.src)) return;
          var bytes = dataBytes(e.src);
          if (bytes > lim) out.push({ page: p, el: e, bytes: bytes });
        });
      });
    } catch (e) {}
    out.sort(function (a, b) { return b.bytes - a.bytes; });
    return out;
  }
  function drawScaled(img, w, h, quality) {
    var cv = doc.createElement('canvas');
    cv.width = Math.max(1, Math.round(w));
    cv.height = Math.max(1, Math.round(h));
    var ctx = cv.getContext('2d');
    if (!ctx) return '';
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, cv.width, cv.height);
    var data = cv.toDataURL('image/webp', quality);
    if (!/^data:image\/webp/i.test(data)) data = cv.toDataURL('image/jpeg', quality);
    return data;
  }
  function resizeDataUrl(src, limit) {
    limit = clampLimit(limit === undefined ? limitKb() : limit);
    var maxBytes = limit * 1024;
    if (!isRasterImage(src)) return Promise.resolve(null);
    if (dataBytes(src) <= maxBytes) return Promise.resolve(src);
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () {
        try {
          var w = img.naturalWidth || img.width || 0, h = img.naturalHeight || img.height || 0;
          if (!w || !h) { resolve(null); return; }
          var cap = 1600;
          if (Math.max(w, h) > cap) {
            var s = cap / Math.max(w, h);
            w = Math.max(1, Math.round(w * s)); h = Math.max(1, Math.round(h * s));
          }
          var full = [0.85, 0.75, 0.65, 0.55, 0.45, 0.35];
          var later = [0.75, 0.55, 0.35];
          var best = '', bestBytes = Infinity;
          for (var round = 0; round < 26; round++) {
            var steps = round === 0 ? full : later;
            for (var i = 0; i < steps.length; i++) {
              var out = drawScaled(img, w, h, steps[i]);
              if (!out) continue;
              var bytes = dataBytes(out);
              if (bytes < bestBytes) { bestBytes = bytes; best = out; }
              if (bytes <= maxBytes) { resolve(out); return; }
            }
            if (Math.max(w, h) <= 160) break;
            w = Math.max(1, Math.round(w * 0.85));
            h = Math.max(1, Math.round(h * 0.85));
          }
          resolve(best && bestBytes <= maxBytes ? best : null);
        } catch (e) { resolve(null); }
      };
      img.onerror = function () { resolve(null); };
      img.src = src;
    });
  }
  function resizeInSite(oldSrc, limit) {
    limit = clampLimit(limit === undefined ? limitKb() : limit);
    if (!isRasterImage(oldSrc)) {
      toast('Only JPG, PNG, WebP, GIF, BMP and AVIF images can be resized here');
      return Promise.resolve({ ok: false, message: 'not raster' });
    }
    var oldBytes = dataBytes(oldSrc);
    if (oldBytes <= limit * 1024) {
      return Promise.resolve({ ok: true, src: oldSrc, bytes: oldBytes, oldBytes: oldBytes, changed: 0, unchanged: true });
    }
    return resizeDataUrl(oldSrc, limit).then(function (newSrc) {
      if (!newSrc) {
        toast('This image could not be made smaller than ' + limit + ' KB');
        return { ok: false, message: 'could not shrink' };
      }
      var newBytes = dataBytes(newSrc);
      if (newBytes > limit * 1024) {
        toast('This image could not be made smaller than ' + limit + ' KB');
        return { ok: false, message: 'still too big' };
      }
      var changed = 0;
      try {
        if (typeof state !== 'undefined' && state && Array.isArray(state.pages)) {
          state.pages.forEach(function (p) {
            (p.els || []).forEach(function (e) {
              if (e && e.src === oldSrc) { e.src = newSrc; changed++; }
            });
          });
          if (state.theme && state.theme.bgImage === oldSrc) { state.theme.bgImage = newSrc; changed++; }
        }
      } catch (e) {}
      try {
        if (typeof assetsCache !== 'undefined' && Array.isArray(assetsCache)) {
          assetsCache.slice().forEach(function (a) {
            if (!a || a.data !== oldSrc) return;
            a.data = newSrc;
            a.size = newBytes;
            try { if (typeof hashStr === 'function') a.hash = hashStr(newSrc); } catch (e) {}
            delete a.variants;
            try { if (typeof persistAsset === 'function') persistAsset(a); } catch (e) {}
            changed++;
          });
        }
      } catch (e) {}
      try { if (typeof render === 'function') render(); } catch (e) {}
      try { if (typeof renderLayers === 'function') renderLayers(); } catch (e) {}
      try { if (typeof syncStyle === 'function') syncStyle(); } catch (e) {}
      try { if (typeof commit === 'function') commit(); } catch (e) {}
      try { if (typeof save === 'function') save(); } catch (e) {}
      try { if (typeof renderLibrary === 'function') renderLibrary(); } catch (e) {}
      toast('Image resized from ' + size(oldBytes) + ' to ' + size(newBytes));
      return { ok: true, src: newSrc, bytes: newBytes, oldBytes: oldBytes, changed: changed };
    });
  }
  window.WFImageWeight = {
    limitKb: limitKb,
    setLimitKb: setLimitKb,
    dataBytes: dataBytes,
    isRasterImage: isRasterImage,
    heavyImages: heavyImages,
    resizeDataUrl: resizeDataUrl,
    resizeInSite: resizeInSite
  };

  /* ---------- named versions ---------- */
  function ensureVersionModal() {
    if (byId('wfVersions')) return;
    var o = doc.createElement('div');
    o.className = 'overlay';
    o.id = 'wfVersions';
    o.innerHTML =
      '<div class="modal" style="max-width:680px">' +
        '<div class="modal-h"><div><h2>Named versions</h2><p id="vSub">Save a copy of this website before a large change. Compare it with the current work or restore it later.</p></div>' +
        '<button type="button" class="icon-btn close" data-vclose aria-label="Close"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg></button></div>' +
        '<div class="modal-b">' +
          '<div class="frow" style="align-items:flex-end">' +
            '<div class="fg" style="flex:1"><label class="fl">Version name</label><input class="fin" id="vName" placeholder="Before the big change"></div>' +
            '<button type="button" class="btn primary" id="vSave">Save a version</button>' +
          '</div>' +
          '<div class="stack6" id="vList" style="margin-top:12px;max-height:250px;overflow:auto"></div>' +
          '<div id="vDiff"></div>' +
        '</div>' +
        '<div class="modal-f"><button type="button" class="btn" data-vclose>Close</button></div>' +
      '</div>';
    doc.body.appendChild(o);
    o.addEventListener('mousedown', function (ev) { if (ev.target === o) closeVersions(); });
    o.addEventListener('click', function (ev) {
      if (ev.target.closest('[data-vclose]')) return closeVersions();
      var act = ev.target.closest('[data-vact]');
      if (!act) return;
      var p = projectOf(versionPid);
      if (!p) return;
      var v = (p.versions || []).filter(function (x) { return x.id === act.dataset.vid; })[0];
      if (!v) return;
      if (act.dataset.vact === 'restore') restoreVersion(p, v);
      if (act.dataset.vact === 'compare') compareVersion(p, v);
      if (act.dataset.vact === 'del') {
        askConfirm({
          title: 'Delete this version',
          msg: 'The version is removed. The website itself is untouched.',
          ok: 'Delete version',
          onOk: function () {
            p.versions = (p.versions || []).filter(function (x) { return x.id !== v.id; });
            writeProjects(projectList());
            renderVersions();
            toast('Version deleted');
          }
        });
      }
    });
    byId('vSave').addEventListener('click', saveVersion);
    byId('vName').addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') { ev.preventDefault(); saveVersion(); }
    });
  }

  function openVersions(id) {
    ensureVersionModal();
    versionPid = id || activeProjectId;
    var p = projectOf(versionPid);
    if (!p) return toast('Open a website first');
    byId('vSub').textContent = p.name + '. Save a copy before a large change, then compare or restore it later.';
    byId('vDiff').innerHTML = '';
    byId('vName').value = '';
    renderVersions();
    byId('wfVersions').classList.add('open');
  }
  function closeVersions() {
    var o = byId('wfVersions');
    if (o) o.classList.remove('open');
  }

  function renderVersions() {
    var box = byId('vList');
    if (!box) return;
    var p = projectOf(versionPid);
    var rows = (p && Array.isArray(p.versions)) ? p.versions : [];
    if (!rows.length) {
      box.innerHTML = '<div class="hintline">No named versions yet. Type a name above and save the first one.</div>';
      return;
    }
    box.innerHTML = rows.map(function (v) {
      var pages = Array.isArray(v.pages) ? v.pages.length : 0;
      var blocks = Array.isArray(v.pages) ? v.pages.reduce(function (n, pg) { return n + ((pg.els || []).length); }, 0) : 0;
      return '<div class="vrow"><span class="vmeta"><b>' + esc(v.n || 'Version') + '</b><small>' + esc(when(v.t)) + ', ' + pages + ' pages, ' + blocks + ' blocks</small></span>' +
        '<button type="button" class="btn" data-vact="compare" data-vid="' + esc(v.id) + '">Compare</button>' +
        '<button type="button" class="btn" data-vact="restore" data-vid="' + esc(v.id) + '">Restore</button>' +
        '<button type="button" class="btn danger" data-vact="del" data-vid="' + esc(v.id) + '">Delete</button></div>';
    }).join('');
  }

  function saveVersion() {
    var p = projectOf(versionPid);
    if (!p) return toast('That website is no longer here');
    var data = versionPid === activeProjectId
      ? clone(projectData())
      : { name: p.name, pages: clone(p.pages), pageId: p.pageId, theme: clone(p.theme), meta: clone(p.meta), code: clone(p.code), collections: clone(p.collections) };
    var name = txt(byId('vName').value).trim() || ('Version ' + (((p.versions || []).length) + 1));
    p.versions = Array.isArray(p.versions) ? p.versions : [];
    p.versions.unshift({
      id: 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4),
      n: name, t: Date.now(),
      name: data.name, pages: data.pages, pageId: data.pageId, theme: data.theme, meta: data.meta,
      code: data.code, collections: data.collections
    });
    p.versions = p.versions.slice(0, 12);
    writeProjects(projectList());
    byId('vName').value = '';
    renderVersions();
    toast('Version saved');
  }

  function restoreVersion(p, v) {
    askConfirm({
      title: 'Restore ' + (v.n || 'this version'),
      msg: 'The website returns to this version. Pages and theme settings that came later are replaced. Save a version of the current work first if you want to keep it.',
      ok: 'Restore the version',
      onOk: function () {
        p.pages = clone(v.pages) || [];
        p.pageId = v.pageId;
        p.theme = clone(v.theme) || {};
        p.meta = clone(v.meta) || {};
        p.name = v.name || p.name;
        /* Older versions saved before the code builder keep the current files. */
        if (v.code !== undefined) p.code = clone(v.code);
        if (v.collections !== undefined) p.collections = clone(v.collections);
        p.updated = Date.now();
        writeProjects(projectList());
        if (versionPid === activeProjectId) {
          var restored = { name: p.name, pages: p.pages, pageId: p.pageId, theme: p.theme, meta: p.meta };
          if (p.code !== undefined) restored.code = p.code;
          if (p.collections !== undefined) restored.collections = p.collections;
          applyProject(restored);
          state.sel = null;
          byId('projName').value = state.name;
          applyTheme(); syncPage(); renderPages(); render(); renderLayers(); syncStyle(); commit(); save(true);
        }
        closeVersions();
        toast('Version restored');
      }
    });
  }

  function compareVersion(p, v) {
    var now = versionPid === activeProjectId
      ? clone(projectData())
      : { name: p.name, pages: clone(p.pages), theme: clone(p.theme), meta: clone(p.meta || {}) };
    var lines = diffLines(v, now);
    var box = byId('vDiff');
    if (!box) return;
    box.innerHTML = '<div class="vdiff"><b>Changes since ' + esc(v.n || 'this version') + '</b>' +
      (lines.length ? lines.map(function (l) { return '<span class="vline"><i>' + esc(l.mark) + '</i><span>' + esc(l.text) + '</span></span>'; }).join('') : '<span class="vline"><span>No changes. The current work matches this version.</span></span>') +
      '</div>';
  }

  function diffLines(a, b) {
    var out = [];
    var ap = {}, bp = {};
    (a.pages || []).forEach(function (p) { ap[p.slug] = p; });
    (b.pages || []).forEach(function (p) { bp[p.slug] = p; });
    Object.keys(bp).forEach(function (slug) {
      if (!ap[slug]) out.push({ mark: 'New', text: 'Page ' + (bp[slug].name || slug) + ' was added.' });
    });
    Object.keys(ap).forEach(function (slug) {
      if (!bp[slug]) out.push({ mark: 'Gone', text: 'Page ' + (ap[slug].name || slug) + ' was removed.' });
      else {
        var was = (ap[slug].els || []).length, is = (bp[slug].els || []).length;
        if (was !== is) out.push({ mark: 'Blocks', text: (is > was ? '+' : '') + (is - was) + ' blocks on ' + (bp[slug].name || slug) + '.' });
        if (txt(ap[slug].title) !== txt(bp[slug].title)) out.push({ mark: 'Title', text: 'The page title changed on ' + (bp[slug].name || slug) + '.' });
        if (txt(ap[slug].desc) !== txt(bp[slug].desc)) out.push({ mark: 'Text', text: 'The description changed on ' + (bp[slug].name || slug) + '.' });
      }
    });
    [['accent', 'Accent colour'], ['bg', 'Page background'], ['head', 'Heading font'], ['body', 'Body font'], ['width', 'Content width'], ['radius', 'Corner radius']].forEach(function (pair) {
      var x = (a.theme || {})[pair[0]], y = (b.theme || {})[pair[0]];
      if (txt(x) !== txt(y)) out.push({ mark: pair[1], text: 'Changed from ' + (txt(x) || 'empty') + ' to ' + (txt(y) || 'empty') + '.' });
    });
    var am = a.meta || {}, bm = b.meta || {};
    ['author', 'org', 'version', 'date', 'lang'].forEach(function (k) {
      if (txt(am[k]) !== txt(bm[k])) out.push({ mark: 'Details', text: k + ' changed from ' + (txt(am[k]) || 'empty') + ' to ' + (txt(bm[k]) || 'empty') + '.' });
    });
    return out;
  }

  /* ---------- page weight panel ---------- */
  function ensureWeight() {
    var tabs = doc.querySelector('#right .panel-tabs');
    if (!tabs || byId('pane-weight')) return;
    var b = doc.createElement('button');
    b.className = 'ptab';
    b.dataset.rpane = 'weight';
    b.id = 'wfWeightTab';
    b.type = 'button';
    b.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l6-6 4 4 7-8"/><path d="M14 7h6v6"/></svg><span class="plbl">Weight</span>';
    b.title = 'Export weight and publish checks';
    b.setAttribute('aria-label', 'Export weight and publish checks');
    tabs.appendChild(b);

    var pane = doc.createElement('div');
    pane.className = 'pane';
    pane.id = 'pane-weight';
    pane.hidden = true;
    pane.innerHTML =
      '<div class="page-sec">' +
        '<h4>Export weight</h4>' +
        '<div class="meta-box" id="wTotal">Measuring the site.</div>' +
        '<div class="stack6" id="wPages"></div>' +
        '<div class="theme-note">These are the HTML files the export writes, measured in this browser. Images that load from a web address are not counted, because they stay on their own server.</div>' +
      '</div>' +
      '<div class="page-sec">' +
        '<h4>Heaviest blocks</h4>' +
        '<div class="stack6" id="wBlocks"></div>' +
      '</div>' +
      '<div class="page-sec">' +
        '<h4>Media and assets</h4>' +
        '<div class="meta-box" id="wMedia">No media yet.</div>' +
        '<div class="stack6" id="wHosts"></div>' +
      '</div>' +
      '<div class="page-sec">' +
        '<h4>Image weights</h4>' +
        '<label class="fl" for="wImgLimit">Warn above KB</label>' +
        '<input class="fin" id="wImgLimit" type="number" min="20" max="5000" step="10" inputmode="numeric" title="Warn above KB" aria-label="Warn above image size in KB" style="margin-top:5px">' +
        '<div class="stack6" id="wHeavy" style="margin-top:8px"></div>' +
        '<div class="theme-note">Images stored on this site are counted from their embedded data. Images that load from a web address are not checked.</div>' +
      '</div>' +
      '<div class="page-sec">' +
        '<h4>Options</h4>' +
        '<div class="btn-row2">' +
          '<button type="button" class="btn sm" id="wRefresh">Measure again</button>' +
          '<button type="button" class="btn sm" id="wOptimise">Reduce the export size</button>' +
        '</div>' +
        '<div class="theme-note">The reduce option strips comments and extra whitespace from exported pages. It never changes how the site looks.</div>' +
      '</div>';
    byId('right').appendChild(pane);
    tabs.addEventListener('click', function (ev) {
      var t = ev.target.closest('[data-rpane]');
      if (!t) return;
      var on = t.dataset.rpane === 'weight';
      Array.prototype.forEach.call(tabs.querySelectorAll('.ptab'), function (x) { x.classList.toggle('on', x === t); });
      if (on) {
        /* The studio only hides its own panes for its own tabs, so hide them
           here or the weight panel sits on top of the open one. */
        Array.prototype.forEach.call(byId('right').querySelectorAll('.pane'), function (x) {
          if (x !== pane) x.hidden = true;
        });
        renderWeight();
      }
      pane.hidden = !on;
    });
    byId('wRefresh').addEventListener('click', renderWeight);
    var limInput = byId('wImgLimit');
    if (limInput) limInput.addEventListener('change', function () {
      var v = setLimitKb(this.value);
      this.value = String(v);
      renderWeight();
    });
    var heavyBox = byId('wHeavy');
    if (heavyBox) heavyBox.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-wresize]');
      if (!b) return;
      var parts = String(b.getAttribute('data-wresize') || '').split('|');
      var pg = null, el = null;
      try {
        (state.pages || []).forEach(function (p) { if (p.id === parts[0]) pg = p; });
        if (pg) (pg.els || []).forEach(function (e) { if (e.id === parts[1]) el = e; });
      } catch (e) {}
      if (!el || !el.src) { renderWeight(); return; }
      b.disabled = true;
      b.textContent = 'Resizing';
      resizeInSite(el.src, limitKb()).then(function () { renderWeight(); });
    });
    byId('wOptimise').addEventListener('click', function () {
      setOptimise(!optimiseOn());
      renderWeight();
      toast(optimiseOn() ? 'Export size reduction is on' : 'Export size reduction is off');
    });
    setOptimise(optimiseOn());
  }

  function isImageType(type) {
    return !!type && !/^(video|audio|iframe|heroVideo|map)$/.test(type);
  }
  function isImageEl(e) {
    return !!(e && isImageType(e.type) && typeof e.src === 'string' && e.src);
  }
  function renderWeight() {
    if (!byId('wPages')) return;
    var on = optimiseOn();
    var single = !!(byId('optSingle') && byId('optSingle').checked);
    var rows = [];
    var sharedFonts = 0;
    try {
      if (single) {
        var one = buildHtml();
        var optOne = on ? optimiseDoc(one) : one;
        var allBlocks = state.pages.reduce(function (n, p) { return n + (p.els || []).length; }, 0);
        rows.push({ name: (state.name || 'Site') + ' (single file)', slug: 'index', els: allBlocks, size: optOne.length, raw: one.length });
      } else {
        /* Match the export: the folder export uses shared fonts when reduce is
           on, and embeds fonts on each page when it is off. */
        var files = on ? folderPageFiles() : pageFiles();
        state.pages.forEach(function (p, i) {
          var html = (files[i] && files[i].text) || '';
          var opt = on ? optimiseDoc(html) : html;
          rows.push({ name: p.name, slug: p.slug, els: (p.els || []).length, size: opt.length, raw: html.length });
        });
        if (on) {
          fontFileEntries(files.map(function (f) { return f.text; })).forEach(function (f) {
            sharedFonts += f.bytes ? f.bytes.length : 0;
          });
        }
      }
    } catch (e) { rows = []; sharedFonts = 0; }
    var max = rows.reduce(function (m, r) { return Math.max(m, r.size); }, 1);
    var markup = rows.reduce(function (n, r) { return n + r.size; }, 0);
    var raw = rows.reduce(function (n, r) { return n + r.raw; }, 0);
    var total = markup + sharedFonts;
    var saved = raw - markup;
    var blockCount = rows.reduce(function (n, r) { return n + r.els; }, 0);
    byId('wTotal').innerHTML = '<b>' + size(total) + '</b> across ' + rows.length + (rows.length === 1 ? ' page' : ' pages') + ' and ' +
      blockCount + (blockCount === 1 ? ' block. ' : ' blocks. ') +
      (single ? 'This is the one file the website export writes. ' : '') +
      (on ? 'The reduce option saves ' + size(Math.max(0, saved)) + ' of markup.' + (sharedFonts ? ' Shared fonts add ' + size(sharedFonts) + '.' : '') : 'Turn on the reduce option to make the download smaller.');
    byId('wPages').innerHTML = rows.map(function (r) {
      return '<div class="wrow"><div class="whead"><b>' + esc(r.name) + '</b><span>' + size(r.size) + '</span></div>' +
        '<div class="wbar"><i style="width:' + Math.max(3, Math.round(r.size / max * 100)) + '%"></i></div>' +
        '<small>' + r.els + ' blocks, ' + size(r.raw) + ' before reduction</small></div>';
    }).join('') || '<div class="hintline">No pages yet.</div>';

    var blocks = [];
    state.pages.forEach(function (p) {
      (p.els || []).forEach(function (e) {
        var label = e.name || (REG[e.type] && REG[e.type].lb) || e.type;
        var len = 0;
        try { len = (SD.elMarkup(e, { layout: 'flow' }) || '').length; } catch (err) { len = 0; }
        blocks.push({ label: label, page: p.name, size: len });
      });
    });
    blocks.sort(function (a, b) { return b.size - a.size; });
    byId('wBlocks').innerHTML = blocks.slice(0, 6).map(function (b) {
      return '<div class="wrow tight"><div class="whead"><b>' + esc(b.label) + '</b><span>' + size(b.size) + '</span></div><small>' + esc(b.page) + '</small></div>';
    }).join('') || '<div class="hintline">No blocks placed yet.</div>';

    var images = 0, hosts = {}, assetBytes = 0;
    state.pages.forEach(function (p) {
      (p.els || []).forEach(function (e) {
        if (!isImageEl(e)) return;
        images++;
        var h = 'This device';
        if (/^https?:/i.test(e.src)) { try { h = new URL(e.src).host; } catch (err) { h = 'Remote address'; } }
        hosts[h] = (hosts[h] || 0) + 1;
      });
    });
    assetsCache.forEach(function (a) { assetBytes += txt(a && a.data).length; });
    byId('wMedia').innerHTML = '<b>' + images + '</b> media blocks on the site. ' +
      '<b>' + size(assetBytes) + '</b> of uploaded files in the asset library.';
    var hostRows = Object.keys(hosts).sort(function (a, b) { return hosts[b] - hosts[a]; });
    byId('wHosts').innerHTML = hostRows.length ? hostRows.map(function (h) {
      return '<div class="wrow tight"><div class="whead"><b>' + esc(h) + '</b><span>' + hosts[h] + (hosts[h] === 1 ? ' image' : ' images') + '</span></div></div>';
    }).join('') : '<div class="hintline">No images with a source yet.</div>';
    var lim = limitKb();
    var limInput = byId('wImgLimit');
    if (limInput && doc.activeElement !== limInput) limInput.value = String(lim);
    var heavy = heavyImages();
    var heavyBox = byId('wHeavy');
    if (heavyBox) {
      heavyBox.innerHTML = heavy.length ? heavy.map(function (x) {
        var resize = isRasterImage(x.el.src)
          ? '<button type="button" class="btn sm" data-wresize="' + esc(x.page.id) + '|' + esc(x.el.id) + '">Resize</button>'
          : '<span class="tiny">SVG files cannot be resized here.</span>';
        return '<div class="wrow tight"><div class="whead"><b>' + esc(blockLabel(x.el)) + '</b><span>' + size(x.bytes) + '</span></div>' +
          '<div class="whead"><small>' + esc(x.page.name) + ', above ' + lim + ' KB</small>' + resize + '</div></div>';
      }).join('') : '<div class="hintline">No image is above ' + lim + ' KB.</div>';
    }
    var btn = byId('wOptimise');
    if (btn) btn.textContent = optimiseOn() ? 'Stop reducing the size' : 'Reduce the export size';
  }

  /* ---------- publish checklist ---------- */
  function publishChecks() {
    var out = [];
    var pages = state.pages || [];
    var noTitle = pages.filter(function (p) { return !txt(p.title).trim(); }).length;
    var noDesc = pages.filter(function (p) { return !txt(p.desc).trim(); }).length;
    var titleDetail = noTitle
      ? noTitle + (noTitle === 1 ? ' page has no title' : ' pages have no title') + ', so browser tabs and search results will guess.' + (noDesc ? ' ' + noDesc + (noDesc === 1 ? ' page also has no description.' : ' pages also have no description.') : '')
      : (noDesc ? noDesc + (noDesc === 1 ? ' page has no description.' : ' pages have no description.') + ' Every page has a title.' : 'Every page has a title and description.');
    out.push({
      sev: (noTitle || noDesc) ? 'warn' : 'pass',
      title: 'Page titles and descriptions',
      detail: titleDetail
    });
    var imgs = [], missing = 0;
    pages.forEach(function (p) { (p.els || []).forEach(function (e) { if (isImageEl(e)) { imgs.push(e); if (!e.alt) missing++; } }); });
    out.push({ sev: missing ? 'warn' : 'pass', title: 'Alternative text', detail: missing ? missing + (missing === 1 ? ' image has no description. Add alt text in the Assets tab.' : ' images have no description. Add alt text in the Assets tab.') : imgs.length ? 'Every image with a source has a description.' : 'No images with a source yet.' });
    var dead = 0;
    pages.forEach(function (p) { (p.els || []).forEach(function (e) { if (e.href === '#') dead++; }); });
    out.push({ sev: dead > 2 ? 'warn' : 'pass', title: 'Links', detail: dead > 2 ? dead + ' links still point at a placeholder. Replace them before people visit the site.' : 'No placeholder links worth fixing.' });
    var forms = 0;
    pages.forEach(function (p) { (p.els || []).forEach(function (e) { if (/^form/i.test(e.type || '') || (REG[e.type] && REG[e.type].tag === 'form')) forms++; }); });
    out.push({ sev: forms ? 'warn' : 'pass', title: 'Forms', detail: forms ? forms + (forms === 1 ? ' form block needs' : ' form blocks need') + ' their own form service before a submission can reach you.' : 'No forms on the site, so nothing needs a form service.' });
    var external = 0;
    pages.forEach(function (p) { (p.els || []).forEach(function (e) { if (isImageEl(e) && /^https?:/i.test(e.src || '')) external++; }); });
    out.push({ sev: 'info', title: 'Images from the web', detail: external ? external + ' images load from their own server. Download them and host the files with the site if you want it to be fully portable.' : 'All media is yours or uses a built in image set.' });
    out.push({ sev: txt(state.meta.favicon) ? 'pass' : 'info', title: 'Favicon and sharing image', detail: txt(state.meta.favicon) ? 'A favicon is set.' : 'Add a favicon URL in the Page tab so browser tabs carry your mark.' });
    out.push({ sev: 'info', title: 'Keep the export safe', detail: 'The ZIP is the finished website. Keep your project file too, so you can open the site again in the studio.' });
    return out;
  }

  function ensurePublish() {
    var tabs = doc.querySelector('#m-export .tabs-mini');
    if (!tabs || byId('expPublish')) return;
    var b = doc.createElement('button');
    b.type = 'button';
    b.dataset.exp = 'publish';
    b.id = 'wfPublishTab';
    b.textContent = 'Before you publish';
    tabs.appendChild(b);

    var pane = doc.createElement('div');
    pane.id = 'expPublish';
    pane.className = 'hide';
    pane.innerHTML =
      '<div class="pub-head"><div id="pubSummary" class="meta-box">Reading the site.</div></div>' +
      '<div id="pubList" style="margin-top:10px"></div>' +
      '<div class="pub-steps">' +
        '<h4>How to put the site online</h4>' +
        '<ol>' +
          '<li>Download the ZIP and unzip it on your computer.</li>' +
          '<li>Upload the whole folder to any static host or your own web space. There is no build step and no server code.</li>' +
          '<li>Open the address in a browser and visit every page, including the one you expect at the root.</li>' +
          '<li>Check the tablet and phone widths on a real device.</li>' +
          '<li>When you change the site, export again and replace the old files with the new folder.</li>' +
        '</ol>' +
      '</div>' +
      '<div class="btn-row2" style="margin-top:12px">' +
        '<button type="button" class="btn sm" id="pubCopy">Copy the checklist</button>' +
        '<button type="button" class="btn sm primary" id="pubZip">Download the ZIP</button>' +
      '</div>';
    var zip = byId('expZip');
    zip.parentNode.insertBefore(pane, zip.nextSibling);

    tabs.addEventListener('click', function (ev) {
      var t = ev.target.closest('[data-exp]');
      if (!t) return;
      var on = t.dataset.exp === 'publish';
      Array.prototype.forEach.call(tabs.querySelectorAll('[data-exp]'), function (x) { x.classList.toggle('on', x === t); });
      pane.classList.toggle('hide', !on);
      if (!on) {
        var copy = byId('copyOut');
        if (copy) copy.classList.remove('hide');
        return;
      }
      [byId('expZip'), byId('expSite'), byId('expJson'), byId('expSplit')].forEach(function (x) { if (x) x.classList.add('hide'); });
      [byId('dlZip'), byId('dlHtml'), byId('dlJson'), byId('dlSplitZip'), byId('copyOut')].forEach(function (x) { if (x) x.classList.add('hide'); });
      renderPublish();
    });
    byId('pubCopy').addEventListener('click', async function () {
      var ok = await copyText(publishText());
      toast(ok ? 'Checklist copied' : 'Copy failed, select the text instead');
    });
    byId('pubZip').addEventListener('click', function () {
      var files = exportZipFiles();
      var name = (exportName() || 'site') + '.zip';
      if (typeof window.wfDownloadZip === 'function') window.wfDownloadZip(files, name);
      else download(name, zipStore(files), 'application/zip');
      toast('ZIP downloaded with ' + files.length + ' files');
    });
  }

  function renderPublish() {
    var checks = publishChecks();
    var warn = checks.filter(function (c) { return c.sev === 'warn'; }).length;
    var sum = byId('pubSummary');
    if (sum) {
      sum.innerHTML = warn
        ? '<b>' + warn + (warn === 1 ? ' thing' : ' things') + ' to fix first.</b> The site still exports, but these details decide how it reads for other people.'
        : '<b>Ready to publish.</b> Titles, images, links and forms all look reasonable. Export the ZIP and upload the folder.';
    }
    var list = byId('pubList');
    if (!list) return;
    list.innerHTML = checks.map(function (c) {
      var mark = c.sev === 'pass' ? '\u2713' : c.sev === 'warn' ? '!' : 'i';
      return '<div class="pub-row ' + c.sev + '"><span class="pdot">' + mark + '</span><span><b>' + esc(c.title) + '</b><small>' + esc(c.detail) + '</small></span></div>';
    }).join('');
  }

  function publishText() {
    var checks = publishChecks();
    var lines = ['Publish checklist for ' + (state.name || 'this website'), ''];
    checks.forEach(function (c) {
      lines.push((c.sev === 'pass' ? 'Done. ' : c.sev === 'warn' ? 'Fix. ' : 'Note. ') + c.title + '. ' + c.detail);
    });
    lines.push('', 'Steps');
    lines.push('1. Download the ZIP and unzip it.');
    lines.push('2. Upload the whole folder to a static host or your own web space.');
    lines.push('3. Visit every page and check the tablet and phone widths.');
    lines.push('4. Export again and replace the old files after each change.');
    return lines.join('\n');
  }

  /* ---------- export size report ---------- */
  function renderExportReport() {
    var box = byId('zipPrev');
    if (!box) return;
    var files = [];
    try { files = exportZipFiles(); } catch (e) { return; }
    function fsize(f) { return f.bytes ? f.bytes.length : (f.text || '').length; }
    var total = files.reduce(function (n, f) { return n + fsize(f); }, 0);
    var saved = Number(window.__wfSavedBytes) || 0;
    box.innerHTML = files.map(function (f) {
      return '<div class="zrow"><span>' + esc(f.name) + '</span><b>' + size(fsize(f)) + '</b></div>';
    }).join('') +
      '<div class="zrow ztotal"><span>' + files.length + ' files</span><b>' + size(total) + '</b></div>' +
      '<div class="zsaved">' + (optimiseOn() ? 'The clean code option saved ' + size(saved) + ' of markup.' : 'Turn on clean, minimal code to make the download smaller.') + '</div>';
    var pub = byId('expPublish');
    if (pub && !pub.classList.contains('hide')) renderPublish();
  }

  /* The shared modal style sits above the studio's own confirm layer, so a
     confirm opened from a sheet would be covered and unclickable. */
  function raiseConfirm() {
    if (byId('wfConfirmZ')) return;
    var s = doc.createElement('style');
    s.id = 'wfConfirmZ';
    s.textContent = '#m-confirm{z-index:10050!important}';
    (doc.head || doc.documentElement).appendChild(s);
  }

  /* ---------- install ---------- */
  function install() {
    if (installed) return;
    installed = true;

    var baseRefresh = window.refreshExportPreview;
    window.refreshExportPreview = function () {
      var r = baseRefresh.apply(this, arguments);
      renderExportReport();
      return r;
    };

    var baseCommit = window.commit;
    window.commit = function () {
      var r = baseCommit.apply(this, arguments);
      if (byId('pane-weight') && !byId('pane-weight').hidden) renderWeight();
      return r;
    };

    raiseConfirm();
    ensureWeight();
    ensurePublish();
    ensureVersionModal();
    setOptimise(optimiseOn());

    var box = byId('optMin');
    if (box) box.addEventListener('change', function () {
      setOptimise(this.checked);
      refreshExportPreview();
    });

    var vbtn = byId('openVersionsBtn');
    if (vbtn) vbtn.addEventListener('click', function () { openVersions(activeProjectId); });

    if (typeof ACTIONS !== 'undefined' && Array.isArray(ACTIONS)) {
      ACTIONS.push(
        { g: 'Site', l: 'Open named versions', k: '', r: function () { openVersions(activeProjectId); } },
        { g: 'Site', l: 'Measure the export weight', k: '', r: function () { var t = byId('wfWeightTab'); if (t) t.click(); } },
        { g: 'Site', l: 'Open the publish checklist', k: '', r: function () { openModal('m-export'); var t = byId('wfPublishTab'); if (t) t.click(); } }
      );
    }

    window.__wfMoreReady = true;
  }

  window.openVersions = openVersions;
  window.WFMore = {
    openVersions: openVersions,
    renderWeight: renderWeight,
    publishChecks: publishChecks,
    renderExportReport: renderExportReport,
    heavyImages: heavyImages
  };

  if (window.__wfReady) install();
  else window.addEventListener('wf-ready', install, { once: true });
})();
