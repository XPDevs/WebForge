/* WebForge Studio two-tab warning.
   Tells the user when the same website is open in another tab, so two tabs
   cannot quietly overwrite each other's work. Uses BroadcastChannel where it
   exists and a local storage heartbeat as a fallback. */
(function () {
  'use strict';

  if (!document.getElementById('topbar')) return;

  var HEARTBEAT_MS = 2000;
  var EXPIRE_MS = 6500;
  var POLL_MS = 400;
  var PREFIX = 'webforge.tab.';
  var TEXT = 'This website is open in another tab. Changes in the older tab can overwrite newer work. Close one tab.';

  var me = 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  var peers = Object.create(null);
  var bc = null;
  var useBC = false;
  var warnEl = null;
  var lastPid = null;
  var stopped = false;

  try {
    if (typeof BroadcastChannel === 'function') {
      bc = new BroadcastChannel('webforge-tabs');
      bc.onmessage = function (ev) { onMsg(ev && ev.data); };
      useBC = true;
    }
  } catch (e) { bc = null; useBC = false; }

  function currentPid() {
    try { if (typeof activeProjectId !== 'undefined') return String(activeProjectId || ''); } catch (e) {}
    return '';
  }

  function translate(text) {
    try { if (window.WFi18n && typeof WFi18n.t === 'function') return WFi18n.t(text); } catch (e) {}
    return text;
  }

  function ensureStyle() {
    if (document.getElementById('wfTabsStyle')) return;
    var st = document.createElement('style');
    st.id = 'wfTabsStyle';
    st.textContent =
      '#wfBanners{display:flex;flex-direction:column;gap:8px;flex:none;max-width:100%;min-width:0;box-sizing:border-box;padding:8px 12px 0}' +
      '.wfq-banner{display:flex;align-items:center;flex-wrap:wrap;gap:8px 12px;box-sizing:border-box;width:100%;max-width:100%;min-width:0;padding:10px 16px;border:1px solid var(--warning,#8f6400);border-radius:var(--radius-md,8px);background:var(--warning-bg,rgba(143,100,0,.12));color:var(--text,#1f1f1f);font-size:14px;line-height:1.45}' +
      '.wfq-banner[hidden]{display:none}' +
      '.wfq-banner .wfq-msg{flex:1 1 220px;min-width:0;overflow-wrap:anywhere}' +
      '@media (max-width:560px){#wfBanners{padding:8px 8px 0}.wfq-banner{padding:8px 12px;font-size:13px}}';
    (document.head || document.documentElement).appendChild(st);
  }

  function ensureBox() {
    var box = document.getElementById('wfBanners');
    if (box) return box;
    box = document.createElement('div');
    box.id = 'wfBanners';
    var tb = document.getElementById('topbar');
    if (tb && tb.parentNode) tb.parentNode.insertBefore(box, tb.nextSibling);
    else document.body.insertBefore(box, document.body.firstChild);
    return box;
  }

  function post(type, pid) {
    var msg = { type: type, projectId: String(pid || ''), tabId: me, at: Date.now() };
    if (useBC && bc) {
      try { bc.postMessage(msg); return; } catch (e) { useBC = false; }
    }
    try {
      if (type === 'bye') localStorage.removeItem(PREFIX + me);
      else localStorage.setItem(PREFIX + me, JSON.stringify(msg));
    } catch (e) {}
  }

  function onMsg(m) {
    if (!m || typeof m !== 'object' || !m.tabId || m.tabId === me) return;
    if (m.type === 'bye') {
      if (peers[m.tabId]) { delete peers[m.tabId]; update(); }
      return;
    }
    if (m.type !== 'here' && m.type !== 'join') return;
    peers[m.tabId] = { projectId: String(m.projectId || ''), at: Date.now() };
    if (m.type === 'join') {
      var pid = currentPid();
      if (pid) post('here', pid);
    }
    update();
  }

  /* Read the local storage heartbeat keys when BroadcastChannel is missing. */
  function scanStorage() {
    var now = Date.now();
    try {
      for (var i = localStorage.length - 1; i >= 0; i--) {
        var key = localStorage.key(i);
        if (!key || key.indexOf(PREFIX) !== 0) continue;
        var id = key.slice(PREFIX.length);
        if (id === me) continue;
        var rec = null;
        try { rec = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) {}
        if (rec && rec.at && now - rec.at <= EXPIRE_MS) {
          peers[id] = { projectId: String(rec.projectId || ''), at: rec.at };
        } else {
          if (peers[id]) delete peers[id];
          if (!rec || now - (rec.at || 0) > 60000) { try { localStorage.removeItem(key); } catch (e) {} }
        }
      }
    } catch (e) {}
  }

  function conflict() {
    var pid = currentPid();
    if (!pid) return false;
    var now = Date.now();
    var hit = false;
    Object.keys(peers).forEach(function (id) {
      var p = peers[id];
      if (!p) return;
      if (now - p.at > EXPIRE_MS) { delete peers[id]; return; }
      if (p.projectId === pid) hit = true;
    });
    return hit;
  }

  function update() {
    var on = conflict();
    if (!on) {
      if (warnEl) warnEl.hidden = true;
      return;
    }
    if (!warnEl) {
      ensureStyle();
      var box = ensureBox();
      warnEl = document.createElement('div');
      warnEl.id = 'wfTabWarn';
      warnEl.className = 'wfq-banner';
      warnEl.setAttribute('role', 'status');
      var msg = document.createElement('span');
      msg.className = 'wfq-msg';
      warnEl.appendChild(msg);
      box.appendChild(warnEl);
      window.addEventListener('wf-lang', update);
    }
    var node = warnEl.querySelector('.wfq-msg');
    var text = translate(TEXT);
    if (node && node.textContent !== text) node.textContent = text;
    warnEl.hidden = false;
  }

  function tick() {
    if (stopped) return;
    var pid = currentPid();
    if (pid !== lastPid) {
      if (lastPid) post('bye', lastPid);
      lastPid = pid;
      if (pid) {
        post('join', pid);
        post('here', pid);
      }
    }
    if (!useBC) scanStorage();
    update();
  }

  function heartbeat() {
    if (stopped) return;
    post('here', currentPid());
    if (!useBC) scanStorage();
    update();
  }

  function init() {
    if (!useBC) {
      window.addEventListener('storage', function (ev) {
        if (!ev.key || ev.key.indexOf(PREFIX) !== 0) return;
        var id = ev.key.slice(PREFIX.length);
        if (id === me) return;
        if (!ev.newValue) {
          if (peers[id]) { delete peers[id]; update(); }
          return;
        }
        try {
          var rec = JSON.parse(ev.newValue);
          if (rec && rec.tabId && rec.tabId !== me) {
            peers[rec.tabId] = { projectId: String(rec.projectId || ''), at: rec.at || Date.now() };
            update();
          }
        } catch (e) {}
      });
    }
    window.addEventListener('wf-lang', update);
    window.addEventListener('pagehide', function () {
      if (stopped) return;
      stopped = true;
      post('bye', currentPid());
    });
    tick();
    setInterval(tick, POLL_MS);
    setInterval(heartbeat, HEARTBEAT_MS);
    setTimeout(tick, 150);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
