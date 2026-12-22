/* WebForge Studio, compact phone editing view.
   Loaded after the editor and hooked into its existing functions.
   On screens 700 pixels wide or less, in the visual editor, this view replaces
   the canvas with a touch friendly block editor: add blocks, edit text, links,
   alt text and images, switch pages, save, preview and export. Desktop and code
   mode keep their normal layout. */
(function () {
  'use strict';

  var doc = document;
  var byId = function (id) { return doc.getElementById(id); };
  var MAX = 700;
  var installed = false;
  var active = false;
  var view = null;
  var listEl = null;
  var pageSel = null;
  var addBar = null;
  var imgInput = null;
  var saveHome = null;
  var observer = null;
  var pendingReplace = '';

  var LINK_TYPES = { button: 1, buttonGhost: 1, link: 1, linkArrow: 1, backTop: 1, ctaBanner: 1 };
  var NO_PICTURE_TYPES = { video: 1, audio: 1, iframe: 1, videoCard: 1, map: 1, mockBrowser: 1, phoneMock: 1 };

  function escHtml(v) {
    return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function isSmall() {
    return window.innerWidth <= MAX;
  }

  function visualMode() {
    try { return typeof workMode === 'undefined' || workMode !== 'code'; }
    catch (e) { return true; }
  }

  function shouldShow() {
    return isSmall() && visualMode();
  }

  function currentPage() {
    try { return typeof curPage === 'function' ? curPage() : null; }
    catch (e) { return null; }
  }

  function getState() {
    try { return typeof state === 'undefined' ? null : state; }
    catch (e) { return null; }
  }

  function notifyMsg(msg) {
    try { if (typeof toast === 'function') toast(msg); } catch (e) {}
  }

  function hasText(el) {
    if (!el || typeof el.text !== 'string') return false;
    var r = (typeof REG !== 'undefined') ? REG[el.type] : null;
    if (r && r.d && typeof r.d.text === 'string') return true;
    return el.text.trim() !== '';
  }

  function isPicture(el) {
    if (!el || !el.type || NO_PICTURE_TYPES[el.type]) return false;
    if (typeof el.src !== 'string' || !/^(data:image\/|https?:\/\/|blob:)/i.test(el.src.trim())) return false;
    return !/(youtube\.com|youtu\.be|vimeo\.com|google\.[a-z.]+\/maps)/i.test(el.src);
  }

  function hasLink(el) {
    return !!(el && LINK_TYPES[el.type]);
  }

  var CSS = [
    '#phoneView{position:fixed;inset:0;z-index:100;display:none;flex-direction:column;width:100%;max-width:100vw;overflow:hidden;background:var(--bg,#f5f6f8);color:var(--ink,#101318);font-family:var(--ui,system-ui,sans-serif);box-sizing:border-box}',
    '#phoneView.ph-on{display:flex}',
    '#phoneView *,#phoneView *::before,#phoneView *::after{box-sizing:border-box}',
    'body.phone-mode #topbar,body.phone-mode #workspace,body.phone-mode #statusbar,body.phone-mode #panelBackdrop{display:none!important}',
    'body.phone-mode{overflow:hidden}',
    '#phoneView .ph-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex:none;min-width:0;padding:11px 14px;background:var(--sf,#fff);border-bottom:1px solid var(--line,#e3e6ec)}',
    '#phoneView .ph-title{flex:1;min-width:0}',
    '#phoneView .ph-title b{display:block;font-size:16px;font-weight:700;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#phoneView .ph-title small{display:block;font-size:11px;color:var(--mu,#5f6773);line-height:1.35}',
    '#phoneView #saveBtn{display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;flex:none;border:1px solid var(--line,#e3e6ec);border-radius:9px;background:var(--sf2,#f7f8fa);color:var(--ink,#101318)}',
    '#phoneView .ph-bar{display:flex;align-items:center;gap:6px;flex:none;min-width:0;padding:8px 12px;background:var(--sf,#fff);border-bottom:1px solid var(--line,#e3e6ec)}',
    '#phoneView .ph-field{display:flex;align-items:center;gap:6px;flex:1;min-width:0;font-size:12px;font-weight:600;color:var(--mu,#5f6773)}',
    '#phoneView .ph-field span{flex:none}',
    '#phoneView #phonePage{flex:1;min-width:0;width:0;height:44px;padding:0 8px;border:1px solid var(--line,#e3e6ec);border-radius:8px;background:var(--sf2,#f7f8fa);font-size:16px;font-weight:600;color:var(--ink,#101318)}',
    '#phoneView .btn{display:inline-flex;align-items:center;justify-content:center;height:44px;padding:0 12px;font-size:13px;flex:none;white-space:nowrap;touch-action:manipulation}',
    '#phoneView .ph-plus{width:44px;padding:0;font-size:20px;font-weight:600;line-height:1}',
    '#phoneView .ph-add{display:flex;flex-wrap:wrap;align-items:center;gap:6px;flex:none;min-width:0;padding:8px 12px;overflow:visible;background:var(--sf,#fff);border-bottom:1px solid var(--line,#e3e6ec)}',
    '#phoneView .ph-add-label{flex:none;padding-right:2px;font-size:11px;font-weight:700;color:var(--mu,#5f6773)}',
    '#phoneView .ph-chip{display:inline-flex;align-items:center;justify-content:center;flex:none;min-width:44px;height:44px;padding:0 11px;border:1px solid var(--line,#e3e6ec);border-radius:999px;background:var(--sf2,#f7f8fa);font-family:inherit;font-size:12.5px;font-weight:600;color:var(--ink,#101318);cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}',
    '#phoneView .ph-chip:active{background:var(--acs,#edf1fe);border-color:var(--ac,#2f5bea);color:var(--ac,#2f5bea)}',
    '#phoneView .ph-note{flex:none;padding:8px 14px;font-size:11.5px;line-height:1.45;color:var(--mu,#5f6773);background:var(--bg,#f5f6f8);border-bottom:1px solid var(--line,#e3e6ec)}',
    '#phoneView .ph-list{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;padding:12px 12px calc(84px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:12px;-webkit-overflow-scrolling:touch;scrollbar-width:thin;scrollbar-color:var(--line2,#d3d8e0) transparent}',
    '#phoneView .ph-list::-webkit-scrollbar{width:6px}',
    '#phoneView .ph-list::-webkit-scrollbar-thumb{background:var(--line2,#d3d8e0);border-radius:3px}',
    '#phoneView .ph-list::-webkit-scrollbar-track{background:transparent}',
    '#phoneView .ph-card{flex:none;min-width:0;padding:12px;background:var(--sf,#fff);border:1px solid var(--line,#e3e6ec);border-radius:12px;box-shadow:0 1px 2px rgba(16,24,40,.04)}',
    '#phoneView .ph-chead{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}',
    '#phoneView .ph-clabel{min-width:0;display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
    '#phoneView .ph-clabel b{font-size:12px;font-weight:700;color:var(--ink,#101318);overflow-wrap:anywhere}',
    '#phoneView .ph-type{padding:2px 6px;border-radius:4px;background:var(--sf2,#f7f8fa);font-size:10px;font-weight:600;color:var(--mu,#5f6773)}',
    '#phoneView .ph-del{display:inline-flex;align-items:center;justify-content:center;flex:none;min-height:44px;padding:0 10px;border:0;border-radius:6px;background:transparent;font-family:inherit;font-size:12px;font-weight:600;color:#c02b2b;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}',
    '#phoneView .ph-card textarea,#phoneView .ph-input{display:block;width:100%;min-width:0;padding:10px;border:1px solid var(--line,#e3e6ec);border-radius:8px;background:var(--sf2,#f7f8fa);font-family:inherit;font-size:16px;line-height:1.45;color:var(--ink,#101318)}',
    '#phoneView .ph-card textarea{min-height:76px;resize:none;overflow-y:auto;scrollbar-width:thin;scrollbar-color:var(--line2,#d3d8e0) transparent}',
    '#phoneView .ph-card textarea::-webkit-scrollbar{width:6px}',
    '#phoneView .ph-card textarea::-webkit-scrollbar-thumb{background:var(--line2,#d3d8e0);border-radius:3px}',
    '#phoneView .ph-input{height:44px;padding:0 10px}',
    '#phoneView .ph-card textarea:focus,#phoneView .ph-input:focus,#phoneView #phonePage:focus{outline:2px solid var(--ac,#2f5bea);outline-offset:-1px}',
    '#phoneView button:focus-visible,#phoneView select:focus-visible{outline:2px solid var(--ac,#2f5bea);outline-offset:2px}',
    '#phoneView .ph-sub{display:block;margin:10px 0 5px;font-size:11px;font-weight:600;color:var(--mu,#5f6773)}',
    '#phoneView .ph-sub:first-of-type{margin-top:0}',
    '#phoneView .ph-thumb{display:block;width:100%;max-height:190px;object-fit:cover;border:1px solid var(--line,#e3e6ec);border-radius:8px;background:var(--sf2,#f7f8fa);margin-bottom:10px}',
    '#phoneView .ph-replace{display:inline-flex;align-items:center;justify-content:center;min-height:44px;margin-top:8px;padding:0 14px;border:1px solid var(--line,#e3e6ec);border-radius:8px;background:var(--sf2,#f7f8fa);font-family:inherit;font-size:12px;font-weight:600;color:var(--ink,#101318);cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}',
    '#phoneView .ph-quiet{padding:2px 0;font-size:12px;line-height:1.5;color:var(--mu,#5f6773)}',
    '#phoneView .ph-empty{flex:none;padding:26px 16px;border:1px dashed var(--line,#e3e6ec);border-radius:12px;background:var(--sf,#fff);text-align:center}',
    '#phoneView .ph-empty b{display:block;margin-bottom:5px;font-size:14px;color:var(--ink,#101318)}',
    '#phoneView .ph-empty span{display:block;font-size:12.5px;line-height:1.5;color:var(--mu,#5f6773)}',
    '#phoneView .ph-file{position:absolute;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none}',
    '@media (max-width:380px){#phoneView .ph-field span{display:none}}'
  ].join('\n');

  function build() {
    if (view) return;
    var style = byId('phoneStyle');
    if (!style) {
      style = doc.createElement('style');
      style.id = 'phoneStyle';
      style.textContent = CSS;
      (doc.head || doc.documentElement).appendChild(style);
    }
    view = doc.createElement('div');
    view.id = 'phoneView';
    view.setAttribute('aria-label', 'Phone editing view');
    view.innerHTML =
      '<div class="ph-head">' +
        '<div class="ph-title"><b id="phoneName">Untitled project</b><small id="phoneMeta">Phone editing</small></div>' +
        '<div class="ph-tools" id="phoneTools"></div>' +
      '</div>' +
      '<div class="ph-bar">' +
        '<label class="ph-field"><span>Page</span><select id="phonePage" aria-label="Page to edit"></select></label>' +
        '<button type="button" class="btn sm ph-plus" id="phoneAddPage" aria-label="Add page" title="Add page">+</button>' +
        '<button type="button" class="btn sm" id="phonePreview">Preview</button>' +
        '<button type="button" class="btn sm primary" id="phoneExport">Export</button>' +
      '</div>' +
      '<div class="ph-add" id="phoneAddBar" role="toolbar" aria-label="Add a block">' +
        '<span class="ph-add-label">Add</span>' +
        '<button type="button" class="ph-chip" data-ph-add="h2">Heading</button>' +
        '<button type="button" class="ph-chip" data-ph-add="p">Text</button>' +
        '<button type="button" class="ph-chip" data-ph-add="button">Button</button>' +
        '<button type="button" class="ph-chip" data-ph-add="img">Image</button>' +
        '<button type="button" class="ph-chip" data-ph-add="quote">Quote</button>' +
      '</div>' +
      '<div class="ph-note">Changes save as you type. Use a wider screen for layout and drag and drop.</div>' +
      '<div class="ph-list" id="phoneList"></div>' +
      '<input type="file" id="phoneImgInput" class="ph-file" accept="image/*" tabindex="-1" aria-hidden="true">';
    doc.body.appendChild(view);
    try {
      if (window.WFControls && window.WFControls.mount) window.WFControls.mount(byId('phoneTools'), { studioMode: true, gear: true, ids: false });
    } catch (e) {}
    listEl = byId('phoneList');
    pageSel = byId('phonePage');
    addBar = byId('phoneAddBar');
    imgInput = byId('phoneImgInput');
    pageSel.addEventListener('change', function () {
      var id = pageSel.value;
      try {
        if (typeof switchPage === 'function') switchPage(id);
      } catch (e) {}
      refresh(true);
    });
    byId('phoneAddPage').addEventListener('click', function () {
      try { if (typeof addPage === 'function') addPage(); } catch (e) {}
    });
    byId('phonePreview').addEventListener('click', function () {
      try { if (typeof openReview === 'function') openReview(); } catch (e) {}
    });
    byId('phoneExport').addEventListener('click', function () {
      try { if (typeof openModal === 'function') openModal('m-export'); } catch (e) {}
    });
    addBar.addEventListener('click', onAddClick);
    listEl.addEventListener('click', onListClick);
    listEl.addEventListener('input', onInput);
    listEl.addEventListener('change', onCommit);
    listEl.addEventListener('focusout', onCommit);
    imgInput.addEventListener('change', onImagePicked);
  }

  /* The real save button moves into the phone header, so its click handler and
     the responsive header check both keep working. */
  function moveSave() {
    var btn = byId('saveBtn');
    if (!btn || !view) return;
    if (!saveHome) saveHome = { parent: btn.parentNode, next: btn.nextSibling };
    var head = view.querySelector('.ph-head');
    if (head && btn.parentNode !== head) head.appendChild(btn);
  }

  function restoreSave() {
    var btn = byId('saveBtn');
    if (btn && saveHome && saveHome.parent) {
      var next = saveHome.next;
      if (next && next.parentNode === saveHome.parent) saveHome.parent.insertBefore(btn, next);
      else saveHome.parent.appendChild(btn);
    }
    saveHome = null;
  }

  function renderPageSelect() {
    var s = getState();
    if (!pageSel || !s || !s.pages) return;
    var sig = s.pages.map(function (p) { return p.id + ':' + (p.name || ''); }).join('|');
    if (pageSel.dataset.sig !== sig) {
      pageSel.dataset.sig = sig;
      pageSel.innerHTML = s.pages.map(function (p) {
        return '<option value="' + escHtml(p.id) + '">' + escHtml(p.name || 'Page') + '</option>';
      }).join('');
    }
    if (s.pageId) pageSel.value = s.pageId;
  }

  function renderCard(el) {
    var id = escHtml(el.id);
    var reg = (typeof REG !== 'undefined') ? REG[el.type] : null;
    var typeLabel = (reg && reg.lb) || el.type || 'Block';
    var title = el.name || typeLabel;
    var pic = isPicture(el);
    var text = hasText(el);
    var link = hasLink(el);
    var html = '<div class="ph-card" data-ph-card="' + id + '">';
    html += '<div class="ph-chead"><div class="ph-clabel"><b>' + escHtml(title) + '</b>' +
      (el.name && el.name !== typeLabel ? '<span class="ph-type">' + escHtml(typeLabel) + '</span>' : '') +
      '</div><button type="button" class="ph-del" data-ph-del="' + id + '" aria-label="Remove ' + escHtml(title) + '">Remove</button></div>';
    if (pic) {
      html += '<img class="ph-thumb" src="' + escHtml(el.src) + '" alt="' + escHtml(el.alt || '') + '">';
      html += '<label class="ph-sub" for="phalt-' + id + '">Alt text</label>' +
        '<input class="ph-input" id="phalt-' + id + '" type="text" data-ph-alt="' + id + '" value="' + escHtml(el.alt || '') + '" placeholder="Describe the picture" autocomplete="off">';
      html += '<button type="button" class="ph-replace" data-ph-replace="' + id + '">Replace image</button>';
    }
    if (text) {
      if (pic) html += '<label class="ph-sub" for="ph-' + id + '">Caption or text</label>';
      html += '<textarea id="ph-' + id + '" data-ph-id="' + id + '" rows="3" aria-label="' + escHtml(title) + '">' + escHtml(el.text || '') + '</textarea>';
    }
    if (link) {
      html += '<label class="ph-sub" for="phref-' + id + '">Link</label>' +
        '<input class="ph-input" id="phref-' + id + '" type="text" inputmode="url" data-ph-href="' + id + '" value="' + escHtml(el.href || '') + '" placeholder="https://example.com or #/page" autocomplete="off">';
    }
    if (!pic && !text && !link) html += '<div class="ph-quiet">Change this block on a wider screen.</div>';
    html += '</div>';
    return html;
  }

  function growTextarea(ta) {
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = Math.max(76, Math.min(ta.scrollHeight + 2, 320)) + 'px';
  }

  function growTextareas() {
    if (!listEl) return;
    var items = listEl.querySelectorAll('textarea[data-ph-id]');
    for (var i = 0; i < items.length; i++) growTextarea(items[i]);
  }

  function renderList() {
    if (!listEl) return;
    var page = currentPage();
    var rows = page && page.els ? page.els.slice() : [];
    if (!rows.length) {
      listEl.innerHTML = '<div class="ph-empty"><b>This page is empty</b><span>Use Add above to place a heading, text, button, image or quote.</span></div>';
      return;
    }
    listEl.innerHTML = rows.map(renderCard).join('');
    growTextareas();
  }

  function refresh(force) {
    if (!installed || !active || !view) return;
    var s = getState();
    var name = byId('phoneName');
    if (name) name.textContent = (s && s.name) || 'Untitled project';
    renderPageSelect();
    var page = currentPage();
    var meta = byId('phoneMeta');
    if (meta) {
      var n = page && page.els ? page.els.length : 0;
      meta.textContent = n ? 'Phone editing, ' + n + (n === 1 ? ' block' : ' blocks') : 'Phone editing';
    }
    var ae = doc.activeElement;
    var typing = !force && ae && (ae.tagName === 'TEXTAREA' || ae.tagName === 'INPUT') && listEl && listEl.contains(ae);
    if (typing) return;
    renderList();
  }

  function textareaOf(ev) {
    var t = ev && ev.target;
    if (!t || !t.getAttribute) return null;
    if (t.tagName === 'TEXTAREA' && t.hasAttribute('data-ph-id')) return t;
    return null;
  }

  function fieldOf(ev) {
    var t = ev && ev.target;
    if (!t || !t.getAttribute) return null;
    if (t.tagName === 'INPUT' && (t.hasAttribute('data-ph-alt') || t.hasAttribute('data-ph-href'))) return t;
    return null;
  }

  function findBlock(id) {
    var page = currentPage();
    if (!page || !page.els || !id) return null;
    for (var i = 0; i < page.els.length; i++) {
      if (page.els[i] && page.els[i].id === id) return page.els[i];
    }
    return null;
  }

  function applyTyped(ta) {
    if (!ta) return null;
    var el = findBlock(ta.getAttribute('data-ph-id'));
    if (!el) return null;
    if (el.text !== ta.value) {
      el.text = ta.value;
      ta.dataset.dirty = '1';
    }
    return el;
  }

  function applyField(inp) {
    if (!inp) return null;
    var el = findBlock(inp.getAttribute('data-ph-alt') || inp.getAttribute('data-ph-href'));
    if (!el) return null;
    var key = inp.hasAttribute('data-ph-alt') ? 'alt' : 'href';
    if (el[key] !== inp.value) {
      el[key] = inp.value;
      inp.dataset.dirty = '1';
    }
    return el;
  }

  function onInput(ev) {
    var ta = textareaOf(ev), inp = fieldOf(ev);
    if (ta) { applyTyped(ta); growTextarea(ta); }
    else if (inp) applyField(inp);
    else return;
    try { if (typeof save === 'function') save(); } catch (e) {}
  }

  function onCommit(ev) {
    var t = ev.target;
    var ta = textareaOf(ev);
    var el = ta ? applyTyped(ta) : applyField(fieldOf(ev));
    if (!el) return;
    if (ev.type === 'focusout' && t.dataset && t.dataset.dirty !== '1') return;
    if (t.dataset) delete t.dataset.dirty;
    try {
      if (typeof commit === 'function') commit();
      else if (typeof save === 'function') save(true);
    } catch (e) {}
  }

  function revealLastCard() {
    setTimeout(function () {
      var cards = listEl ? listEl.querySelectorAll('.ph-card') : [];
      var card = cards.length ? cards[cards.length - 1] : null;
      if (card && card.scrollIntoView) card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, 0);
  }

  function onAddClick(ev) {
    var t = ev.target;
    var chip = t && t.closest ? t.closest('[data-ph-add]') : null;
    if (!chip) return;
    var type = chip.getAttribute('data-ph-add');
    if (type === 'img') {
      pendingReplace = '';
      if (imgInput) imgInput.click();
      return;
    }
    try {
      if (type === 'h2') addEl('h2', { text: 'Section title' });
      else if (type === 'p') addEl('p', { text: 'Write a short paragraph here.' });
      else if (type === 'button') addEl('button', { text: 'Get started', href: '#' });
      else if (type === 'quote') addEl('quote', { text: 'The details are not the details. They make the design.' });
      else addEl(type);
    } catch (e) {}
    refresh(true);
    revealLastCard();
  }

  function onListClick(ev) {
    var t = ev.target;
    var del = t && t.closest ? t.closest('[data-ph-del]') : null;
    if (del) {
      var id = del.getAttribute('data-ph-del');
      try { if (typeof delEl === 'function') delEl(id); } catch (e) {}
      refresh(true);
      return;
    }
    var rep = t && t.closest ? t.closest('[data-ph-replace]') : null;
    if (rep) {
      pendingReplace = rep.getAttribute('data-ph-replace') || '';
      if (imgInput) imgInput.click();
    }
  }

  function imageAltFromName(opt) {
    return String((opt && opt.name) || 'Image').replace(/\.[a-z0-9]+$/i, '').replace(/[-_]+/g, ' ').trim() || 'Image';
  }

  function onImagePicked() {
    var files = imgInput && imgInput.files ? Array.prototype.slice.call(imgInput.files) : [];
    if (imgInput) imgInput.value = '';
    var f = files[0];
    if (!f) { pendingReplace = ''; return; }
    if (f.size > 25 * 1024 * 1024) {
      pendingReplace = '';
      notifyMsg('That image is over 25 MB. Choose a smaller file.');
      return;
    }
    var replaceId = pendingReplace;
    pendingReplace = '';
    Promise.resolve().then(function () {
      return optimiseImage(f);
    }).then(function (opt) {
      if (!opt || !opt.data) {
        notifyMsg('That image could not be read.');
        return;
      }
      var alt = imageAltFromName(opt);
      var asset = {
        id: 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
        name: opt.name || 'image',
        type: opt.type || 'image/png',
        size: opt.size || 0,
        data: opt.data,
        hash: typeof hashStr === 'function' ? hashStr(opt.data) : '',
        w: opt.w || 0,
        h: opt.h || 0,
        variants: opt.variants || null,
        created: Date.now()
      };
      try {
        if (typeof persistAsset === 'function') persistAsset(asset);
        if (typeof renderLibrary === 'function') renderLibrary();
      } catch (e) {}
      if (replaceId) {
        var el = findBlock(replaceId);
        if (el) {
          el.src = opt.data;
          if (!el.alt) el.alt = alt;
          try {
            if (typeof NOBG_TYPES !== 'undefined' && NOBG_TYPES.indexOf(el.type) >= 0) el.nobg = true;
            if (typeof render === 'function') render();
            if (typeof renderLayers === 'function') renderLayers();
            if (typeof syncStyle === 'function') syncStyle();
            if (typeof commit === 'function') commit();
            else if (typeof save === 'function') save(true);
          } catch (e) {}
        }
        refresh(true);
        revealLastCard();
        return;
      }
      try {
        addEl('img', { src: opt.data, alt: alt, nobg: true });
        if (typeof save === 'function') save();
      } catch (e) {}
      refresh(true);
      revealLastCard();
    }).catch(function () {
      notifyMsg('That image could not be read.');
    });
  }

  function activate() {
    build();
    active = true;
    doc.body.classList.add('phone-mode');
    view.classList.add('ph-on');
    view.removeAttribute('hidden');
    moveSave();
    refresh(true);
  }

  function deactivate() {
    active = false;
    try { doc.body.classList.remove('phone-mode'); } catch (e) {}
    if (view) {
      view.classList.remove('ph-on');
      view.setAttribute('hidden', '');
    }
    restoreSave();
    try {
      if (typeof render === 'function') render();
      if (typeof renderLayers === 'function') renderLayers();
      if (typeof syncStyle === 'function') syncStyle();
    } catch (e) {}
  }

  function sync() {
    if (!installed) return;
    var want = shouldShow();
    if (want && !active) activate();
    else if (!want && active) deactivate();
    else if (active) refresh(false);
  }

  function install() {
    if (installed) return;
    installed = true;
    try {
      if (typeof window.commit === 'function') {
        var baseCommit = window.commit;
        window.commit = function () {
          var out = baseCommit.apply(this, arguments);
          try { if (active) refresh(false); } catch (e) {}
          return out;
        };
      }
      if (typeof window.setWorkMode === 'function') {
        var baseMode = window.setWorkMode;
        window.setWorkMode = function () {
          var out = baseMode.apply(this, arguments);
          try { sync(); } catch (e) {}
          return out;
        };
      }
      /* Body and code view class changes cover calls that bypass window.setWorkMode. */
      if (typeof MutationObserver !== 'undefined') {
        observer = new MutationObserver(function () {
          try { sync(); } catch (e) {}
        });
        observer.observe(doc.body, { attributes: true, attributeFilter: ['class'] });
        var codeView = byId('codeView');
        if (codeView) observer.observe(codeView, { attributes: true, attributeFilter: ['hidden'] });
      }
      window.addEventListener('resize', function () { try { sync(); } catch (e) {} });
      window.addEventListener('orientationchange', function () { try { sync(); } catch (e) {} });
      sync();
    } catch (e) {}
  }

  window.WFPhone = {
    sync: sync,
    isActive: function () { return active; }
  };

  if (window.__wfReady) install();
  else window.addEventListener('wf-ready', install, { once: true });
})();
