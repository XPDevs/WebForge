/* WebForge Studio, compact phone editing view.
   Loaded after the editor and hooked into its existing functions.
   On screens 700 pixels wide or less, in the visual editor, this view replaces
   the canvas with a short list of text blocks, a page picker, save, preview and
   export. Desktop and code mode keep their normal layout. */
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
  var saveHome = null;
  var observer = null;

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

  var CSS = [
    '#phoneView{position:fixed;inset:0;z-index:100;display:none;flex-direction:column;width:100%;max-width:100vw;overflow:hidden;background:var(--bg,#f5f6f8);color:var(--ink,#101318);font-family:var(--ui,system-ui,sans-serif);box-sizing:border-box}',
    '#phoneView.ph-on{display:flex}',
    '#phoneView *,#phoneView *::before,#phoneView *::after{box-sizing:border-box}',
    'body.phone-mode #topbar,body.phone-mode #workspace,body.phone-mode #statusbar,body.phone-mode #panelBackdrop{display:none!important}',
    'body.phone-mode{overflow:hidden}',
    '#phoneView .ph-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex:none;min-width:0;padding:10px 12px;background:var(--sf,#fff);border-bottom:1px solid var(--line,#e3e6ec)}',
    '#phoneView .ph-title{flex:1;min-width:0}',
    '#phoneView .ph-title b{display:block;font-size:15px;font-weight:700;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#phoneView .ph-title small{display:block;font-size:10.5px;color:var(--mu,#5f6773);line-height:1.3}',
    '#phoneView #saveBtn{display:inline-flex;align-items:center;justify-content:center;width:38px;height:38px;flex:none;border:1px solid var(--line,#e3e6ec);border-radius:9px;background:var(--sf2,#f7f8fa);color:var(--ink,#101318)}',
    '#phoneView .ph-bar{display:flex;align-items:center;gap:6px;flex:none;min-width:0;padding:8px 12px;background:var(--sf,#fff);border-bottom:1px solid var(--line,#e3e6ec)}',
    '#phoneView .ph-field{display:flex;align-items:center;gap:6px;flex:1;min-width:0;font-size:11px;font-weight:600;color:var(--mu,#5f6773)}',
    '#phoneView .ph-field span{flex:none}',
    '#phoneView #phonePage{flex:1;min-width:0;width:0;height:34px;padding:0 6px;border:1px solid var(--line,#e3e6ec);border-radius:7px;background:var(--sf2,#f7f8fa);font-size:12px;font-weight:600;color:var(--ink,#101318)}',
    '#phoneView .btn{height:34px;padding:0 10px;font-size:12px;flex:none;white-space:nowrap}',
    '#phoneView .ph-note{flex:none;padding:8px 12px;font-size:11px;line-height:1.45;color:var(--mu,#5f6773);background:var(--bg,#f5f6f8);border-bottom:1px solid var(--line,#e3e6ec)}',
    '#phoneView .ph-list{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;padding:10px 12px 34px;display:flex;flex-direction:column;gap:10px;-webkit-overflow-scrolling:touch}',
    '#phoneView .ph-card{flex:none;min-width:0;background:var(--sf,#fff);border:1px solid var(--line,#e3e6ec);border-radius:10px;padding:10px}',
    '#phoneView .ph-card label{display:block;margin-bottom:6px;font-size:11px;font-weight:700;color:var(--mu,#5f6773);overflow-wrap:anywhere}',
    '#phoneView .ph-card textarea{display:block;width:100%;min-width:0;min-height:68px;resize:vertical;padding:8px;border:1px solid var(--line,#e3e6ec);border-radius:7px;background:var(--sf2,#f7f8fa);font-family:inherit;font-size:14px;line-height:1.45;color:var(--ink,#101318)}',
    '#phoneView .ph-card textarea:focus{outline:2px solid var(--ac,#2f5bea);outline-offset:-1px}',
    '#phoneView .ph-empty{flex:none;padding:18px 14px;border:1px dashed var(--line,#e3e6ec);border-radius:10px;background:var(--sf,#fff);font-size:13px;line-height:1.5;color:var(--mu,#5f6773);text-align:center}'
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
        '<div class="ph-title"><b id="phoneName">Untitled project</b><small>Phone editing</small></div>' +
      '</div>' +
      '<div class="ph-bar">' +
        '<label class="ph-field"><span>Page</span><select id="phonePage" aria-label="Page to edit"></select></label>' +
        '<button type="button" class="btn sm" id="phonePreview">Preview</button>' +
        '<button type="button" class="btn sm primary" id="phoneExport">Export</button>' +
      '</div>' +
      '<div class="ph-note">Edit text here. Use a wider screen for the canvas, layout and drag and drop.</div>' +
      '<div class="ph-list" id="phoneList"></div>';
    doc.body.appendChild(view);
    listEl = byId('phoneList');
    pageSel = byId('phonePage');
    pageSel.addEventListener('change', function () {
      var id = pageSel.value;
      try {
        if (typeof switchPage === 'function') switchPage(id);
      } catch (e) {}
      refresh(true);
    });
    byId('phonePreview').addEventListener('click', function () {
      try { if (typeof openReview === 'function') openReview(); } catch (e) {}
    });
    byId('phoneExport').addEventListener('click', function () {
      try { if (typeof openModal === 'function') openModal('m-export'); } catch (e) {}
    });
    listEl.addEventListener('input', onInput);
    listEl.addEventListener('change', onCommit);
    listEl.addEventListener('focusout', onCommit);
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

  function renderList() {
    if (!listEl) return;
    var page = currentPage();
    var rows = [];
    if (page && page.els) {
      rows = page.els.filter(function (el) {
        return el && typeof el.text === 'string' && el.text.trim() !== '';
      });
    }
    if (!rows.length) {
      listEl.innerHTML = '<div class="ph-empty">This page has no text blocks yet. Add blocks and arrange the layout in the studio on a larger screen.</div>';
      return;
    }
    listEl.innerHTML = rows.map(function (el) {
      var label = el.name || (typeof REG !== 'undefined' && REG[el.type] && REG[el.type].lb) || el.type || 'Block';
      var id = escHtml(el.id);
      return '<div class="ph-card" data-ph-id="' + id + '">' +
        '<label for="ph-' + id + '">' + escHtml(label) + '</label>' +
        '<textarea id="ph-' + id + '" data-ph-id="' + id + '" rows="3">' + escHtml(el.text) + '</textarea>' +
        '</div>';
    }).join('');
  }

  function refresh(force) {
    if (!installed || !active || !view) return;
    var s = getState();
    var name = byId('phoneName');
    if (name) name.textContent = (s && s.name) || 'Untitled project';
    renderPageSelect();
    var ae = doc.activeElement;
    var typing = !force && ae && ae.tagName === 'TEXTAREA' && listEl && listEl.contains(ae);
    if (typing) return;
    renderList();
  }

  function textareaOf(ev) {
    var t = ev && ev.target;
    if (!t || !t.getAttribute) return null;
    if (t.tagName === 'TEXTAREA' && t.hasAttribute('data-ph-id')) return t;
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

  function onInput(ev) {
    var ta = textareaOf(ev);
    if (!ta) return;
    applyTyped(ta);
    try { if (typeof save === 'function') save(); } catch (e) {}
  }

  function onCommit(ev) {
    var ta = textareaOf(ev);
    if (!ta) return;
    var el = applyTyped(ta);
    if (!el) return;
    if (ev.type === 'focusout' && ta.dataset.dirty !== '1') return;
    delete ta.dataset.dirty;
    try {
      if (typeof commit === 'function') commit();
      else if (typeof save === 'function') save(true);
    } catch (e) {}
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
