/* WebForge Studio view memory.
   Keeps zoom, canvas view, open panels and scroll position for each website,
   so coming back to a project feels the way it was left. */
(function () {
  'use strict';

  if (!document.getElementById('topbar')) return;

  var KEY = 'webforge.views.v1';
  var POLL_MS = 350;
  var RESTORE_DELAY = 180;
  var ready = false;
  var applying = false;
  var activeId = null;
  var lastSnap = '';
  var phaseTimer = 0;
  var saveTimer = 0;

  function $(id) { return document.getElementById(id); }

  function hasState() {
    try { return typeof state === 'object' && state !== null; } catch (e) { return false; }
  }

  function getPid() {
    try { if (typeof activeProjectId !== 'undefined') return String(activeProjectId || ''); } catch (e) {}
    return '';
  }

  function readAll() {
    try {
      var v = JSON.parse(localStorage.getItem(KEY) || '{}');
      return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    } catch (e) { return {}; }
  }

  function writeAll(map) {
    try { localStorage.setItem(KEY, JSON.stringify(map)); } catch (e) {}
  }

  function paneValue(selector) {
    var list = document.querySelectorAll(selector);
    for (var i = 0; i < list.length; i++) {
      if (list[i].classList.contains('on')) return list[i].dataset && (list[i].dataset.pane || list[i].dataset.rpane) || '';
    }
    return '';
  }

  function snap() {
    if (!hasState()) return null;
    var s;
    try {
      s = {
        zoom: Math.round((Number(state.zoom) || 1) * 1000) / 1000,
        autofit: !!state.autofit,
        vp: state.vp === 't' || state.vp === 'm' ? state.vp : 'd',
        grid: !!state.grid,
        snap: !!state.snap,
        leftOpen: !!($('left') && $('left').classList.contains('open')),
        rightOpen: !!($('right') && $('right').classList.contains('open')),
        leftPane: paneValue('.ptab[data-pane]') || 'insert',
        rightPane: paneValue('.ptab[data-rpane]') || 'layers',
        scrollX: 0,
        scrollY: 0
      };
    } catch (e) { return null; }
    var sc = $('scroll');
    if (sc) {
      s.scrollX = Math.max(0, Math.round(sc.scrollLeft));
      s.scrollY = Math.max(0, Math.round(sc.scrollTop));
    }
    return s;
  }

  function saveNow() {
    if (!ready || applying || !hasState()) return;
    var pid = getPid();
    if (!pid) return;
    var s = snap();
    if (!s) return;
    var sig = JSON.stringify(s);
    if (pid === activeId && sig === lastSnap) return;
    var all = readAll();
    s.at = Date.now();
    all[pid] = s;
    writeAll(all);
    if (pid === activeId) lastSnap = sig;
  }

  function clickPane(selector, key, value) {
    if (!value) return;
    var list = document.querySelectorAll(selector);
    for (var i = 0; i < list.length; i++) {
      var data = list[i].dataset || {};
      if (data[key] === value) {
        if (!list[i].classList.contains('on')) { try { list[i].click(); } catch (e) {} }
        return;
      }
    }
  }

  /* Apply one saved view. Returns false when this website has none. */
  function restore(pid) {
    var v = readAll()[pid];
    if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
    applying = true;
    clearTimeout(phaseTimer);
    lastSnap = '';
    try {
      state.vp = v.vp === 't' || v.vp === 'm' ? v.vp : 'd';
      state.grid = v.grid !== false;
      state.snap = v.snap !== false;
      try { if (typeof window.wfSyncViewport === 'function') window.wfSyncViewport(); } catch (e) {}
      var gb = $('gridBtn');
      if (gb) gb.classList.toggle('on', !!state.grid);
      var sb = $('snapBtn');
      if (sb) sb.classList.toggle('on', !!state.snap);
      var zoom = Number(v.zoom);
      if (!isFinite(zoom) || zoom <= 0) zoom = 1;
      zoom = Math.max(0.2, Math.min(1.5, zoom));
      var wantFit = v.autofit !== false;
      state.autofit = wantFit;
      state.zoom = wantFit ? zoom : zoom;
      try {
        if (wantFit && typeof window.fitZoom === 'function') window.fitZoom();
        else if (typeof window.render === 'function') window.render();
      } catch (e) {
        try { window.render(); } catch (e2) {}
      }
      clickPane('.ptab[data-pane]', 'pane', v.leftPane);
      clickPane('.ptab[data-rpane]', 'rpane', v.rightPane);
      var left = $('left'), right = $('right');
      if (left && right) {
        var narrow = window.innerWidth <= 1080;
        var leftOpen = !!v.leftOpen;
        var rightOpen = !!v.rightOpen;
        if (narrow && leftOpen && rightOpen) leftOpen = false;
        left.classList.toggle('open', leftOpen);
        right.classList.toggle('open', rightOpen);
        try { if (typeof window.syncPanelButtons === 'function') window.syncPanelButtons(); } catch (e) {}
        try { if (state.autofit && typeof window.refitSoon === 'function') window.refitSoon(); } catch (e) {}
      }
      var sx = Number(v.scrollX) || 0;
      var sy = Number(v.scrollY) || 0;
      setTimeout(function () {
        if (getPid() !== pid) return;
        var sc = $('scroll');
        if (sc) {
          try { sc.scrollLeft = sx; sc.scrollTop = sy; } catch (e) {}
        }
      }, RESTORE_DELAY);
    } catch (e) {}
    phaseTimer = setTimeout(function () {
      if (getPid() !== pid) return;
      applying = false;
      /* Save once after the restore, so any change made while the view was
         still settling is kept rather than treated as the stored view. */
      lastSnap = '';
    }, RESTORE_DELAY + 260);
    return true;
  }

  function applyFor(pid) {
    activeId = pid;
    applying = true;
    clearTimeout(phaseTimer);
    lastSnap = '';
    var did = false;
    try { did = restore(pid); } catch (e) { did = false; }
    if (!did) {
      phaseTimer = setTimeout(function () {
        if (getPid() !== pid) return;
        applying = false;
        lastSnap = '';
      }, 280);
    }
  }

  function poll() {
    if (!ready) {
      var ok = false;
      try { ok = window.__wfReady === true && hasState(); } catch (e) {}
      if (!ok) return;
      ready = true;
    }
    var pid = getPid();
    if (!pid) return;
    if (pid !== activeId) { applyFor(pid); return; }
    if (!applying) saveNow();
  }

  /* Save the current view just before a project switch starts. */
  function wrapSwitch(name) {
    try {
      var orig = window[name];
      if (typeof orig !== 'function' || orig.__wfViewWrapped) return;
      var wrapped = function () {
        if (ready && !applying) { try { saveNow(); } catch (e) {} }
        var out = orig.apply(this, arguments);
        clearTimeout(saveTimer);
        saveTimer = setTimeout(poll, 0);
        return out;
      };
      wrapped.__wfViewWrapped = true;
      window[name] = wrapped;
    } catch (e) {}
  }

  function arm() {
    wrapSwitch('openProjectById');
    wrapSwitch('newBlankProject');
    wrapSwitch('newProjectFromTemplate');
    ['click', 'change', 'input', 'keyup', 'touchend'].forEach(function (ev) {
      document.addEventListener(ev, function () {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(poll, 140);
      }, true);
    });
    var sc = $('scroll');
    if (sc) sc.addEventListener('scroll', function () {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(poll, 260);
    }, { passive: true });
    window.addEventListener('wf-ready', function () { setTimeout(poll, 60); });
    window.addEventListener('pagehide', function () { if (ready && !applying) saveNow(); });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden' && ready && !applying) saveNow();
    });
    setInterval(poll, POLL_MS);
    poll();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arm);
  else arm();
})();
