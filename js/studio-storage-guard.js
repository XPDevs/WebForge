/* WebForge Studio storage guard.
   Warns when the browser store is nearly full, checks free space before a
   large import, and shows a clear banner when a save does not finish. */
(function () {
  'use strict';

  var MB = 1024 * 1024;
  var WARN_RATIO = 0.8;
  var CRIT_RATIO = 0.95;
  var WARN_FREE = 25 * MB;
  var CRIT_FREE = 5 * MB;
  var REFRESH_MS = 30000;

  var isStudio = !!document.getElementById('topbar');
  var isDash = !isStudio && !!document.getElementById('sites');
  if (!isStudio && !isDash) return;

  var status = { supported: false, usage: 0, quota: 0, remaining: 0, ratio: 0, level: 'ok' };
  var failed = false;
  var warnEl = null;
  var failEl = null;
  var langBound = false;
  var lastEstimate = null;
  var observer = null;

  function T(text) {
    try { if (window.WFi18n && typeof WFi18n.t === 'function') return WFi18n.t(text); } catch (e) {}
    return text;
  }

  function ensureStyle() {
    if (document.getElementById('wfStorageStyle')) return;
    var st = document.createElement('style');
    st.id = 'wfStorageStyle';
    st.textContent =
      '#wfBanners{display:flex;flex-direction:column;gap:8px;flex:none;max-width:100%;min-width:0;box-sizing:border-box;padding:8px 12px 0}' +
      '#wfDashBanners{display:flex;flex-direction:column;gap:8px;margin:0 0 12px;max-width:100%;min-width:0;box-sizing:border-box}' +
      '.wfq-banner{display:flex;align-items:center;flex-wrap:wrap;gap:8px 12px;box-sizing:border-box;width:100%;max-width:100%;min-width:0;padding:10px 16px;border:1px solid var(--warning,#8f6400);border-radius:var(--radius-md,8px);background:var(--warning-bg,rgba(143,100,0,.12));color:var(--text,#1f1f1f);font-size:14px;line-height:1.45}' +
      '.wfq-banner[hidden]{display:none}' +
      '.wfq-banner .wfq-msg{flex:1 1 220px;min-width:0;overflow-wrap:anywhere}' +
      '.wfq-banner.wfq-error{border-color:var(--error,#d93025);background:var(--error-bg,rgba(217,48,37,.12));color:var(--text,#1f1f1f)}' +
      '.wfq-banner .wfq-btn{flex:none;min-height:32px;padding:6px 14px;border:1px solid var(--border,#dee2e6);border-radius:var(--radius-pill,9999px);background:var(--surface-elevated,#fff);color:var(--text,#1f1f1f);font:inherit;font-size:13px;font-weight:600;line-height:1.3;cursor:pointer}' +
      '.wfq-banner .wfq-btn:hover{background:var(--active-item,#e2e7ed)}' +
      '.wfq-banner .wfq-btn:focus-visible{outline:2px solid var(--primary,#1a73e8);outline-offset:2px}' +
      '@media (max-width:560px){#wfBanners{padding:8px 8px 0}.wfq-banner{padding:8px 12px;font-size:13px}}';
    (document.head || document.documentElement).appendChild(st);
  }

  function container() {
    if (isStudio) {
      var box = document.getElementById('wfBanners');
      if (box) return box;
      var tb = document.getElementById('topbar');
      if (!tb || !tb.parentNode) return null;
      box = document.createElement('div');
      box.id = 'wfBanners';
      tb.parentNode.insertBefore(box, tb.nextSibling);
      return box;
    }
    var dash = document.getElementById('wfDashBanners');
    if (dash) return dash;
    var wrap = document.querySelector('main .wrap') || document.querySelector('main');
    if (!wrap) return null;
    dash = document.createElement('div');
    dash.id = 'wfDashBanners';
    wrap.insertBefore(dash, wrap.firstChild);
    return dash;
  }

  function bindLang() {
    if (langBound) return;
    langBound = true;
    window.addEventListener('wf-lang', paint);
  }

  function makeBanner(id, cls, role) {
    ensureStyle();
    bindLang();
    var el = document.createElement('div');
    el.id = id;
    el.className = 'wfq-banner' + (cls ? ' ' + cls : '');
    el.setAttribute('role', role);
    var msg = document.createElement('span');
    msg.className = 'wfq-msg';
    el.appendChild(msg);
    el.hidden = true;
    return el;
  }

  function backupAction() {
    if (isStudio) {
      try { if (typeof window.openSettings === 'function') { window.openSettings('data'); return; } } catch (e) {}
    } else {
      var b = document.getElementById('backupAllBtn');
      if (b) { try { b.click(); } catch (e) {} }
    }
  }

  function addBackupButton(el, id, text) {
    var btn = el.querySelector('#' + id);
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.id = id;
      btn.className = 'wfq-btn';
      btn.addEventListener('click', backupAction);
      el.appendChild(btn);
    }
    var label = T(text);
    if (btn.textContent !== label) btn.textContent = label;
    return btn;
  }

  function ensureWarn() {
    if (warnEl && warnEl.isConnected) return warnEl;
    var box = container();
    if (!box) return null;
    warnEl = makeBanner('wfStorageWarn', '', 'status');
    box.appendChild(warnEl);
    return warnEl;
  }

  function ensureFail() {
    if (failEl && failEl.isConnected) return failEl;
    var box = container();
    if (!box) return null;
    failEl = makeBanner('wfStorageFail', 'wfq-error', 'alert');
    box.appendChild(failEl);
    return failEl;
  }

  function paint() {
    var warnOn = status && (status.level === 'warn' || status.level === 'critical');
    if (warnOn) {
      var el = ensureWarn();
      if (el) {
        var text = status.level === 'critical'
          ? 'Storage is full or nearly full. Export a backup now, then delete files you no longer need.'
          : 'Storage is almost full. Export a backup now to keep your work safe.';
        var msg = el.querySelector('.wfq-msg');
        if (msg && msg.textContent !== T(text)) msg.textContent = T(text);
        if (isStudio) addBackupButton(el, 'wfStorageBackupBtn', 'Open backup settings');
        else addBackupButton(el, 'wfDashBackupBtn', 'Back up all websites');
        el.hidden = false;
      }
    } else if (warnEl) {
      warnEl.hidden = true;
    }
    if (isStudio) {
      if (failed) {
        var f = ensureFail();
        if (f) {
          var fm = f.querySelector('.wfq-msg');
          var ft = 'The last save did not finish. Your work is still open in this tab. Export a project file now.';
          if (fm && fm.textContent !== T(ft)) fm.textContent = T(ft);
          f.hidden = false;
        }
      } else if (failEl) {
        failEl.hidden = true;
      }
    }
  }

  function refresh() {
    if (!navigator.storage || typeof navigator.storage.estimate !== 'function') {
      status = { supported: false, usage: 0, quota: 0, remaining: 0, ratio: 0, level: 'ok' };
      paint();
      return Promise.resolve(status);
    }
    var job = null;
    try { job = navigator.storage.estimate(); } catch (e) { job = null; }
    if (!job || typeof job.then !== 'function') {
      status = { supported: false, usage: 0, quota: 0, remaining: 0, ratio: 0, level: 'ok' };
      paint();
      return Promise.resolve(status);
    }
    lastEstimate = job.then(function (est) {
      var usage = Number(est && est.usage) || 0;
      var quota = Number(est && est.quota) || 0;
      var remaining = quota > 0 ? Math.max(0, quota - usage) : 0;
      var ratio = quota > 0 ? Math.min(1, usage / quota) : 0;
      var level = 'ok';
      if (quota > 0) {
        if (ratio >= CRIT_RATIO || remaining < CRIT_FREE) level = 'critical';
        else if (ratio >= WARN_RATIO || remaining < WARN_FREE) level = 'warn';
      }
      status = { supported: quota > 0, usage: usage, quota: quota, remaining: remaining, ratio: ratio, level: level };
      paint();
      return status;
    }).catch(function () {
      status = { supported: false, usage: 0, quota: 0, remaining: 0, ratio: 0, level: 'ok' };
      paint();
      return status;
    });
    return lastEstimate;
  }

  function checkWrite(bytes) {
    var size = Number(bytes) || 0;
    return refresh().then(function (st) {
      if (!st || !st.supported) return { ok: true, remaining: Infinity, usage: 0, quota: 0 };
      var ok = size <= st.remaining * 0.95 && st.remaining >= MB;
      return { ok: ok, remaining: st.remaining, usage: st.usage, quota: st.quota };
    });
  }

  function saveFailed() {
    if (!isStudio) return;
    failed = true;
    paint();
  }

  function clearSaveFailed() {
    if (!failed) return;
    failed = false;
    paint();
  }

  function textOf(el) {
    return String((el && el.textContent) || '').replace(/\s+/g, ' ').trim();
  }

  function watchSaveState() {
    var stateEl = document.getElementById('saveState');
    if (!stateEl) return;
    function check() {
      var text = textOf(stateEl);
      var failedTexts = ['Not saved', 'Retrying save'];
      var okTexts = ['Saved locally'];
      for (var i = 0; i < failedTexts.length; i++) {
        if (text === failedTexts[i] || text === T(failedTexts[i])) { saveFailed(); return; }
      }
      for (var j = 0; j < okTexts.length; j++) {
        if (text === okTexts[j] || text === T(okTexts[j])) { clearSaveFailed(); return; }
      }
    }
    if (typeof MutationObserver === 'function') {
      observer = new MutationObserver(check);
      observer.observe(stateEl, { childList: true, characterData: true, subtree: true });
    }
    check();
  }

  function init() {
    ensureStyle();
    bindLang();
    /* The dashboard places its banner box up front, so the layout never jumps. */
    if (isDash) container();
    if (isStudio) watchSaveState();
    function start() { return refresh(); }
    if (window.__wfReady) setTimeout(start, 100);
    else window.addEventListener('wf-ready', function () { setTimeout(start, 100); });
    setTimeout(start, 800);
    setInterval(function () {
      if (document.visibilityState === 'hidden') return;
      refresh();
    }, REFRESH_MS);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.WFStorageGuard = {
    refresh: refresh,
    getStatus: function () { return status; },
    checkWrite: checkWrite,
    saveFailed: saveFailed,
    clearSaveFailed: clearSaveFailed,
    getBanner: function () { return warnEl; },
    getFailureBanner: function () { return failEl; }
  };
})();
