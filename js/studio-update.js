/* WebForge Studio, update detection.
   A static, same-origin update check against updates.json plus a service worker
   update flow. No account, no analytics and no request to any other origin.
   The running build reports itself through <meta name="wf-version">. */
(function () {
  'use strict';
  if (window.WFUpdate) return;

  var META = document.querySelector('meta[name="wf-version"]');
  var VERSION = String((META && META.content) || '3.1.0').replace(/^v/i, '').trim() || '3.1.0';
  var CHECK_MS = 6 * 60 * 60 * 1000;
  var CHECK_KEY = 'webforge.update.lastCheck';
  var STATE_KEY = 'webforge.update.lastState';

  var st = {
    status: 'checking',
    current: VERSION,
    latest: null,
    lastCheck: 0,
    error: '',
    swReady: false,
    applying: false
  };

  var checkingPromise = null;
  var registration = null;
  var waitingWorker = null;
  var applying = false;
  var refs = {};
  var lastFocus = null;
  var cssReady = false;

  /* ---------- small helpers ---------- */

  function byId(id) { return document.getElementById(id); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function parseVer(v) {
    return String(v || '0').replace(/^v/i, '').split(/[.+-]/).map(function (n) { return parseInt(n, 10) || 0; });
  }
  function cmpVer(a, b) {
    var x = parseVer(a), y = parseVer(b);
    var len = Math.max(x.length, y.length, 3);
    for (var i = 0; i < len; i++) {
      var xv = x[i] || 0, yv = y[i] || 0;
      if (xv !== yv) return xv > yv ? 1 : -1;
    }
    return 0;
  }
  function pad(n) { return String(n).padStart(2, '0'); }
  function when(ts) {
    if (!ts) return 'not checked yet';
    var d = new Date(ts);
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) + ' at ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function rel(ts) {
    if (!ts) return 'never';
    var s = Math.max(0, Math.round((Date.now() - ts) / 1000));
    if (s < 45) return 'just now';
    if (s < 3600) { var mins = Math.round(s / 60); return mins + (mins === 1 ? ' minute ago' : ' minutes ago'); }
    if (s < 86400) { var hrs = Math.round(s / 3600); return hrs + (hrs === 1 ? ' hour ago' : ' hours ago'); }
    var days = Math.round(s / 86400);
    return days + (days === 1 ? ' day ago' : ' days ago');
  }
  function latestVersion() { return st.latest && st.latest.version ? String(st.latest.version) : ''; }
  function hasNewerVersion() { return !!(st.latest && cmpVer(st.latest.version, st.current) > 0); }
  function notes() {
    var list = st.latest && Array.isArray(st.latest.notes) ? st.latest.notes : [];
    return list.filter(function (n) { return n && n.text; });
  }

  function dispatch() {
    try {
      window.dispatchEvent(new CustomEvent('wfupdate', { detail: state() }));
    } catch (e) { /* older browsers, the state is still readable */ }
  }

  function setStatus(next, quiet) {
    st.status = next;
    syncChip();
    renderDialog();
    if (!quiet) dispatch();
  }

  function state() {
    return {
      status: st.status,
      current: st.current,
      latest: latestVersion() || null,
      build: (st.latest && st.latest.build) || '',
      released: (st.latest && st.latest.released) || '',
      notes: notes().slice(),
      lastCheck: st.lastCheck,
      error: st.error,
      swReady: !!st.swReady
    };
  }

  function readCheck() {
    try {
      var v = parseInt(localStorage.getItem(CHECK_KEY), 10);
      if (v > 0) st.lastCheck = v;
    } catch (e) { /* storage can be blocked, the check still runs */ }
    try {
      var raw = localStorage.getItem(STATE_KEY);
      if (raw) {
        var old = JSON.parse(raw);
        if (old && old.latest && old.latest.version) st.latest = old.latest;
      }
    } catch (e) { /* ignore a malformed stored snapshot */ }
  }

  function persistCheck() {
    st.lastCheck = Date.now();
    try { localStorage.setItem(CHECK_KEY, String(st.lastCheck)); } catch (e) { /* ignore */ }
    try { localStorage.setItem(STATE_KEY, JSON.stringify({ latest: st.latest })); } catch (e) { /* ignore */ }
  }

  /* ---------- checking ---------- */

  function check(force) {
    if (checkingPromise) return checkingPromise;
    if (location.protocol === 'file:') {
      setStatus('local');
      return Promise.resolve(state());
    }
    if (navigator.onLine === false) {
      setStatus('offline');
      return Promise.resolve(state());
    }
    if (!force && st.lastCheck && Date.now() - st.lastCheck < 60000) {
      /* A recent check was already made (often in the previous page load).
         Report the known state instead of leaving the UI on "checking". */
      setStatus((hasNewerVersion() || st.swReady) ? 'available' : 'current');
      return Promise.resolve(state());
    }
    if (registration) {
      try { registration.update().catch(function () { }); } catch (e) { /* ignore */ }
    }

    setStatus('checking');

    var url = 'updates.json?t=' + Date.now();
    checkingPromise = fetch(url, {
      cache: 'no-store',
      credentials: 'same-origin',
      headers: { 'Accept': 'application/json' }
    }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (data) {
      if (!data || !data.version) throw new Error('The update file has no version.');
      st.latest = data;
      st.error = '';
      persistCheck();
      setStatus((hasNewerVersion() || st.swReady) ? 'available' : 'current');
      return state();
    }).catch(function (err) {
      st.error = String((err && err.message) || err || 'Unknown error');
      setStatus(navigator.onLine === false ? 'offline' : 'error');
      return state();
    });

    checkingPromise.then(clearChecking, clearChecking);
    return checkingPromise;

    function clearChecking() {
      checkingPromise = null;
      if (refs.modal && !refs.modal.hidden) renderDialog();
    }
  }

  /* ---------- styles ---------- */

  function injectCSS() {
    if (cssReady || byId('wf-update-css')) { cssReady = true; return; }
    var style = document.createElement('style');
    style.id = 'wf-update-css';
    style.textContent = [
      '.wfu-chip[hidden]{display:none!important}',
      '.wfu-chip{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;height:30px;padding:0 10px;border:1px solid var(--ab,#cfdbfb);border-radius:8px;background:var(--acs,#edf1fe);color:var(--ac,#2f5bea);font:700 11px/1 Inter,system-ui,sans-serif;cursor:pointer}',
      '.wfu-chip:hover{filter:brightness(.97)}',
      '@media (max-width:1100px){.wfu-chip .wfu-chip-t{display:none}.wfu-chip{padding:0 7px}}',
      '.wfu-chip svg{flex:none}',
      '.wfu-chip.is-checking{opacity:.72}',
      '.wfu-nav{position:relative}',
      '.wfu-nav[data-has="1"]:after{content:"";position:absolute;left:9px;right:9px;bottom:3px;height:2px;border-radius:2px;background:var(--ac,#2f5bea);opacity:.85}',
      '.wfu-back{position:fixed;inset:0;z-index:560;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(16,19,24,.46);-webkit-backdrop-filter:blur(3px)}',
      '.wfu-back[hidden]{display:none!important}',
      '.wfu-modal{width:min(600px,100%);max-height:min(88vh,760px);display:flex;flex-direction:column;background:var(--sf,#fff);color:var(--ink,#101318);border:1px solid var(--line,#e4e7ec);border-radius:14px;box-shadow:0 30px 80px rgba(16,24,40,.28);overflow:hidden;font-family:var(--ui,Inter,system-ui,sans-serif)}',
      '.wfu-head{display:flex;align-items:flex-start;gap:12px;padding:18px 20px 14px;border-bottom:1px solid var(--line,#e4e7ec)}',
      '.wfu-head .wfu-mark{width:34px;height:34px;border-radius:9px;display:grid;place-items:center;background:var(--acs,#edf1fe);color:var(--ac,#2f5bea);flex:none}',
      '.wfu-head h2{font-family:var(--dp,"Bricolage Grotesque",Georgia,serif);font-size:18px;font-weight:800;letter-spacing:-.02em;margin:0 0 3px}',
      '.wfu-head p{font-size:11.5px;line-height:1.55;color:var(--mu,#6d7480);margin:0}',
      '.wfu-x{margin-left:auto;width:28px;height:28px;border-radius:6px;border:1px solid var(--line,#e4e7ec);background:var(--sf,#fff);color:var(--mu,#6d7480);display:grid;place-items:center;flex:none;cursor:pointer}',
      '.wfu-x:hover{background:var(--sf2,#f8f9fb);color:var(--ink,#101318)}',
      '.wfu-body{padding:16px 20px 8px;overflow:auto}',
      '.wfu-status{display:flex;align-items:flex-start;gap:9px;padding:10px 12px;border:1px solid var(--line,#e4e7ec);border-radius:8px;background:var(--sf2,#f8f9fb);font-size:12px;line-height:1.55;color:var(--ink2,#3d444f)}',
      '.wfu-status b{font-weight:700}',
      '.wfu-status.is-available{border-color:var(--ab,#cfdbfb);background:var(--acs,#edf1fe);color:var(--ac,#2f5bea)}',
      '.wfu-status.is-error,.wfu-status.is-offline{border-color:#f2ddb4;background:#fdf6e8;color:#7a4900}',
      '.wfu-status.is-local{border-color:var(--line,#e4e7ec);background:var(--sf2,#f8f9fb);color:var(--mu,#6d7480)}',
      '.wfu-spin{width:12px;height:12px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;display:inline-block;flex:none;margin-top:2px;animation:wfuSpin .8s linear infinite}',
      '@keyframes wfuSpin{to{transform:rotate(360deg)}}',
      '.wfu-grid{display:grid;grid-template-columns:1fr 1fr;gap:1px;margin:14px 0 0;background:var(--line,#e4e7ec);border:1px solid var(--line,#e4e7ec);border-radius:8px;overflow:hidden}',
      '.wfu-grid div{background:var(--sf,#fff);padding:9px 11px;display:flex;flex-direction:column;gap:2px;min-width:0}',
      '.wfu-grid span{font-size:9px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:var(--li,#9aa1ad)}',
      '.wfu-grid b{font-family:var(--mo,"JetBrains Mono",monospace);font-size:12px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.wfu-notes{margin-top:16px}',
      '.wfu-notes h3{font-size:10px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--li,#9aa1ad);margin:0 0 8px}',
      '.wfu-note{display:flex;gap:8px;align-items:flex-start;padding:7px 0;border-bottom:1px solid var(--line,#e4e7ec);font-size:12px;line-height:1.55;color:var(--ink2,#3d444f)}',
      '.wfu-note:last-child{border-bottom:0}',
      '.wfu-tag{flex:none;font-size:8.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;padding:2px 5px;border-radius:4px;background:var(--sf3,#eff1f5);color:var(--mu,#6d7480);margin-top:1px}',
      '.wfu-tag.new{background:var(--acs,#edf1fe);color:var(--ac,#2f5bea)}',
      '.wfu-tag.security{background:#fdeeee;color:#a02323}',
      '.wfu-tag.fixed{background:#fdf6e8;color:#7a4900}',
      '.wfu-meta{margin:12px 0 0;font-size:10.5px;line-height:1.6;color:var(--li,#9aa1ad)}',
      '.wfu-link{border:0;background:none;padding:0;color:var(--ac,#2f5bea);font:inherit;font-weight:600;text-decoration:underline;cursor:pointer}',
      '.wfu-diag{margin:12px 0 0;border-top:1px solid var(--line,#e4e7ec);padding-top:10px}',
      '.wfu-diag summary{font-size:10.5px;font-weight:700;color:var(--mu,#6d7480);cursor:pointer}',
      '.wfu-diag pre{margin:8px 0 0;padding:9px 10px;background:var(--sf2,#f8f9fb);border:1px solid var(--line,#e4e7ec);border-radius:6px;font-family:var(--mo,"JetBrains Mono",monospace);font-size:10px;line-height:1.65;white-space:pre-wrap;word-break:break-word;max-height:180px;overflow:auto;color:var(--ink2,#3d444f)}',
      '.wfu-foot{display:flex;align-items:center;gap:7px;flex-wrap:wrap;justify-content:flex-end;padding:13px 20px 16px;border-top:1px solid var(--line,#e4e7ec);background:var(--sf,#fff)}',
      '.wfu-foot .wfu-space{flex:1}',
      '.wfu-btn{height:31px;padding:0 12px;border:1px solid var(--line,#e4e7ec);border-radius:7px;background:var(--sf,#fff);color:var(--ink,#101318);font:600 11.5px/1 var(--ui,Inter,system-ui,sans-serif);display:inline-flex;align-items:center;gap:6px;cursor:pointer}',
      '.wfu-btn:hover{background:var(--sf2,#f8f9fb)}',
      '.wfu-btn.primary{background:var(--ac,#2f5bea);border-color:var(--ac,#2f5bea);color:#fff}',
      '.wfu-btn.primary:hover{filter:brightness(.94)}',
      '.wfu-btn[disabled]{opacity:.55;cursor:progress}',
      '.wfu-btn.ghost{border-color:transparent;background:transparent;color:var(--mu,#6d7480)}',
      '@media (max-width:560px){.wfu-back{padding:0;align-items:flex-end}.wfu-modal{max-height:92vh;border-radius:14px 14px 0 0;width:100%}.wfu-head{padding:16px 16px 12px}.wfu-body{padding:14px 16px 6px}.wfu-foot{padding:12px 16px 14px}.wfu-grid{grid-template-columns:1fr 1fr}.wfu-foot .wfu-btn{flex:1 1 auto;justify-content:center}}',
      '@media (prefers-reduced-motion:reduce){.wfu-spin{animation:none}.wfu-back{-webkit-backdrop-filter:none}.wfu-modal{transition:none}}'
    ].join('\n');
    document.head.appendChild(style);
    cssReady = true;
  }

  /* ---------- chrome: chip, nav item, menu item, dialog ---------- */

  function injectMenu() {
    if (byId('wfTbUpdate')) return;
    var menu = byId('tbMore');
    if (!menu) return;
    var hr = document.createElement('hr');
    var b = document.createElement('button');
    b.type = 'button';
    b.id = 'wfTbUpdate';
    b.setAttribute('role', 'menuitem');
    b.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 10-2.3 5.7"/><path d="M20 4v7h-7"/></svg>Check for updates';
    b.addEventListener('click', function () {
      if (typeof closeMenus === 'function') closeMenus();
      openDialog();
    });
    menu.appendChild(hr);
    menu.appendChild(b);
    refs.menu = b;
  }

  function injectDialog() {
    if (byId('wfUpdateModal')) return;
    var back = document.createElement('div');
    back.id = 'wfUpdateModal';
    back.className = 'wfu-back';
    back.hidden = true;
    back.innerHTML =
      '<div class="wfu-modal" role="dialog" aria-modal="true" aria-labelledby="wfuTitle" aria-describedby="wfuSub">' +
        '<div class="wfu-head">' +
          '<span class="wfu-mark"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 10-2.3 5.7"/><path d="M20 4v7h-7"/></svg></span>' +
          '<div><h2 id="wfuTitle">Studio updates</h2><p id="wfuSub">A same-origin check against the published update file. Nothing is uploaded.</p></div>' +
          '<button type="button" class="wfu-x" id="wfuX" aria-label="Close update details"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg></button>' +
        '</div>' +
        '<div class="wfu-body">' +
          '<div class="wfu-status" id="wfuStatus" role="status" aria-live="polite"></div>' +
          '<div class="wfu-grid">' +
            '<div><span>Installed</span><b id="wfuCurrent">' + esc(VERSION) + '</b></div>' +
            '<div><span>Latest</span><b id="wfuLatest">checking</b></div>' +
            '<div><span>Build</span><b id="wfuBuild">not read yet</b></div>' +
            '<div><span>Released</span><b id="wfuReleased">not read yet</b></div>' +
          '</div>' +
          '<section class="wfu-notes" id="wfuNotes"><h3>What is new</h3><div id="wfuNoteList"></div></section>' +
          '<p class="wfu-meta" id="wfuMeta"></p>' +
          '<details class="wfu-diag"><summary>Diagnostics</summary><pre id="wfuDiag"></pre></details>' +
        '</div>' +
        '<div class="wfu-foot">' +
          '<button type="button" class="wfu-btn ghost" id="wfuClose">Close</button>' +
          '<button type="button" class="wfu-btn" id="wfuCopy">Copy diagnostics</button>' +
          '<button type="button" class="wfu-btn" id="wfuCheck">Check again</button>' +
          '<button type="button" class="wfu-btn primary" id="wfuApply" hidden>Reload and update</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(back);

    refs.modal = back;
    refs.status = byId('wfuStatus');
    refs.current = byId('wfuCurrent');
    refs.latest = byId('wfuLatest');
    refs.build = byId('wfuBuild');
    refs.released = byId('wfuReleased');
    refs.noteList = byId('wfuNoteList');
    refs.meta = byId('wfuMeta');
    refs.diag = byId('wfuDiag');
    refs.apply = byId('wfuApply');
    refs.check = byId('wfuCheck');
    refs.copy = byId('wfuCopy');

    byId('wfuX').addEventListener('click', closeDialog);
    byId('wfuClose').addEventListener('click', closeDialog);
    refs.check.addEventListener('click', function () { check(true); });
    refs.copy.addEventListener('click', copyDiagnostics);
    refs.apply.addEventListener('click', applyUpdate);
    back.addEventListener('mousedown', function (ev) { if (ev.target === back) closeDialog(); });
    back.addEventListener('click', function (ev) {
      var jump = ev.target.closest && ev.target.closest('#wfuJump');
      if (jump) {
        ev.preventDefault();
        var box = byId('wfuNotes');
        if (box && box.scrollIntoView) box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !back.hidden) { ev.stopPropagation(); closeDialog(); }
    }, true);
  }

  function injectChip() {
    var existing = byId('wfUpdateChip');
    if (existing) { refs.chip = existing; return; }
    var anchor = byId('settingsBtn');
    var host = anchor && anchor.parentNode;
    if (!host) return;
    var chip = document.createElement('button');
    chip.type = 'button';
    chip.id = 'wfUpdateChip';
    chip.className = 'wfu-chip';
    chip.hidden = true;
    chip.title = 'Checking for a newer version';
    chip.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 10-2.3 5.7"/><path d="M20 4v7h-7"/></svg><span class="wfu-chip-t">Checking updates</span>';
    chip.addEventListener('click', openDialog);
    host.insertBefore(chip, anchor);
    refs.chip = chip;
    syncChip();
  }

  function injectAll() {
    injectCSS();
    injectMenu();
    injectDialog();
    injectChip();
  }

  /* ---------- rendering ---------- */

  function syncChip() {
    var chip = refs.chip || byId('wfUpdateChip');
    if (!chip) return;
    var available = st.status === 'available';
    var checking = st.status === 'checking';
    chip.hidden = !(available || checking);
    chip.classList.toggle('is-checking', checking);
    var label = chip.querySelector('.wfu-chip-t');
    if (label) label.textContent = checking ? 'Checking updates' : 'Update available';
    if (available) chip.title = latestVersion() ? 'Version ' + latestVersion() + ' is available' : 'A new build is ready';
    else chip.title = 'Checking for a newer version';
    var nav = refs.nav || byId('wfNavUpdates');
    if (nav) nav.setAttribute('data-has', available ? '1' : '0');
  }

  function statusHTML() {
    if (st.status === 'checking') {
      return '<span class="wfu-spin" aria-hidden="true"></span><span>Checking for a newer version of the studio.</span>';
    }
    if (st.status === 'current') {
      return '<b>Up to date.</b><span>You are running version ' + esc(st.current) + '. Nothing needs to be downloaded.</span>';
    }
    if (st.status === 'available') {
      if (hasNewerVersion()) {
        return '<b>Version ' + esc(latestVersion()) + ' is available.</b><span>Reload to finish updating. Your websites stay in this browser.</span>';
      }
      return '<b>A new build is ready.</b><span>It was downloaded in the background. Reload to finish updating.</span>';
    }
    if (st.status === 'offline') {
      return '<b>You are offline.</b><span>The studio still works. Update checks run again when the connection returns.</span>';
    }
    if (st.status === 'local') {
      return '<b>Local file mode.</b><span>Update checks need a web address. Open the hosted copy to check for a newer build.</span>';
    }
    return '<b>The update file could not be read.</b><span>' + esc(st.error || 'Check the connection and try again.') + '</span>';
  }

  function renderDialog() {
    if (!refs.modal || refs.modal.hidden) return;
    var status = refs.status;
    status.className = 'wfu-status is-' + st.status;
    status.innerHTML = statusHTML() + (notes().length && st.status !== 'checking' ? ' <button type="button" class="wfu-link" id="wfuJump">View changelog</button>' : '');
    refs.current.textContent = st.current;
    refs.latest.textContent = latestVersion() || (st.status === 'checking' ? 'checking' : 'not read');
    refs.build.textContent = (st.latest && st.latest.build) || 'not read';
    refs.released.textContent = (st.latest && st.latest.released) || 'not read';

    var list = notes();
    refs.noteList.innerHTML = list.length
      ? list.map(function (n) {
          var kind = String(n.type || 'note').toLowerCase().replace(/[^a-z-]/g, '') || 'note';
          return '<div class="wfu-note"><span class="wfu-tag ' + kind + '">' + esc(kind === 'new' ? 'New' : kind === 'improved' ? 'Improved' : kind === 'fixed' ? 'Fixed' : kind === 'security' ? 'Security' : kind) + '</span><span>' + esc(n.text) + '</span></div>';
        }).join('')
      : '<div class="wfu-note"><span class="wfu-tag">Note</span><span>' + (st.status === 'checking' ? 'Reading the update notes.' : 'No release notes were published with this version.') + '</span></div>';

    var bits = [];
    bits.push('Last checked ' + rel(st.lastCheck));
    if (st.swReady) bits.push('A new build is downloaded and waiting in the service worker.');
    if (st.status === 'local') bits.push('Opened from ' + location.protocol + '.');
    refs.meta.textContent = bits.join(' ');
    refs.diag.textContent = diagnostics();

    var canApply = st.status === 'available' || st.swReady;
    refs.apply.hidden = !canApply;
    refs.apply.disabled = applying || st.status === 'checking';
    refs.apply.textContent = applying ? 'Updating, reloading soon…' : 'Reload and update';
    refs.check.disabled = applying || checkingPromise !== null;
    refs.check.textContent = checkingPromise ? 'Checking…' : 'Check again';
  }

  /* ---------- dialog open and close ---------- */

  function openDialog() {
    injectAll();
    if (!refs.modal) return;
    lastFocus = document.activeElement;
    refs.modal.hidden = false;
    syncChip();
    renderDialog();
    document.body.style.overflow = 'hidden';
    var close = byId('wfuX');
    if (close) close.focus();
    if (!st.latest && st.status !== 'checking' && st.status !== 'local') check(false);
  }

  function closeDialog() {
    if (!refs.modal) return;
    refs.modal.hidden = true;
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) { /* ignore */ } }
    else { var chip = byId('wfUpdateChip'); if (chip && !chip.hidden) chip.focus(); }
  }

  /* ---------- diagnostics and copy ---------- */

  function diagnostics() {
    var lines = [
      'WebForge Studio update diagnostics',
      'installed: ' + st.current,
      'latest: ' + (latestVersion() || 'not read'),
      'build: ' + ((st.latest && st.latest.build) || 'not read'),
      'status: ' + st.status,
      'last check: ' + (st.lastCheck ? new Date(st.lastCheck).toISOString() : 'never'),
      'online: ' + (navigator.onLine ? 'yes' : 'no'),
      'protocol: ' + location.protocol,
      'service worker: ' + ('serviceWorker' in navigator ? (navigator.serviceWorker.controller ? 'controlling' : 'registered, not controlling') : 'not supported'),
      'waiting worker: ' + (waitingWorker || (registration && registration.waiting) ? 'yes' : 'no'),
      'error: ' + (st.error || 'none'),
      'checked against: ' + (location.origin || 'file')
    ];
    return lines.join('\n');
  }

  function copyDiagnostics() {
    var text = diagnostics();
    var done = function () { if (refs.copy) refs.copy.textContent = 'Copied'; setTimeout(function () { if (refs.copy) refs.copy.textContent = 'Copy diagnostics'; }, 1600); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text, done); });
    } else fallbackCopy(text, done);
  }

  function fallbackCopy(text, done) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
    document.body.appendChild(area);
    try {
      area.select();
      var ok = document.execCommand && document.execCommand('copy');
      if (ok) done();
    } catch (e) { /* the dialog still shows the diagnostics */ }
    area.remove();
  }

  /* ---------- applying an update ---------- */

  function applyUpdate() {
    if (applying) return;
    applying = true;
    st.applying = true;
    renderDialog();
    var applyBtn = refs.apply;
    var checkBtn = refs.check;
    if (applyBtn) { applyBtn.disabled = true; applyBtn.textContent = 'Updating, reloading soon…'; }
    if (checkBtn) checkBtn.disabled = true;

    var worker = waitingWorker || (registration && registration.waiting);
    var finished = false;

    function reloadNow() {
      try {
        var url = new URL(location.href);
        url.searchParams.set('wfupdate', String(Date.now()));
        location.replace(url.href);
      } catch (e) {
        location.reload();
      }
    }

    function clearAndReload() {
      if (finished) return;
      finished = true;
      if (refs.status) {
        refs.status.className = 'wfu-status is-available';
        refs.status.innerHTML = '<span class="wfu-spin" aria-hidden="true"></span><span>Clearing the offline cache and reloading. The page will come back with the new build.</span>';
      }
      if ('caches' in window) {
        /* Only this app's caches. The origin can host other apps on a shared
           static host, and activating an update must not wipe their data. */
        caches.keys().then(function (keys) {
          return Promise.all(keys.filter(function (key) { return key.indexOf('webforge-') === 0; })
            .map(function (key) { return caches.delete(key); }));
        }).then(reloadNow, reloadNow);
      } else reloadNow();
    }

    function onControllerChange() { setStatus('available', true); reloadNow(); }

    if (worker) {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.addEventListener('controllerchange', onControllerChange, { once: true });
      }
      try { worker.postMessage({ type: 'SKIP_WAITING' }); } catch (e) { /* fall through to the cache clear */ }
      setTimeout(clearAndReload, 7000);
    } else {
      clearAndReload();
    }
  }

  /* ---------- service worker ---------- */

  function markSwReady(worker) {
    if (!worker) return;
    waitingWorker = worker;
    if (!st.swReady) {
      st.swReady = true;
      if (st.status !== 'available') setStatus('available');
      else { syncChip(); renderDialog(); }
    }
  }

  function wireRegistration(reg) {
    if (!reg) return;
    registration = reg;
    if (reg.waiting && navigator.serviceWorker.controller) markSwReady(reg.waiting);
    try {
      reg.addEventListener('updatefound', function () {
        var worker = reg.installing;
        if (!worker) return;
        worker.addEventListener('statechange', function () {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) markSwReady(worker);
        });
      });
    } catch (e) { /* an older browser may not support the event */ }
  }

  function initServiceWorker() {
    if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
    navigator.serviceWorker.ready.then(wireRegistration).catch(function () { });
    navigator.serviceWorker.getRegistration().then(function (reg) {
      if (reg) {
        wireRegistration(reg);
        if (reg.waiting && navigator.serviceWorker.controller) markSwReady(reg.waiting);
      }
    }).catch(function () { });
  }

  /* ---------- scheduling and boot ---------- */

  function schedule() {
    var run = function () { setTimeout(function () { check(false); }, 700); };
    if (window.__wfReady) run();
    else window.addEventListener('wf-ready', run, { once: true });
    setTimeout(function () {
      if (st.status === 'checking' && !st.latest) check(false);
    }, 6500);

    setInterval(function () { if (!document.hidden) check(false); }, CHECK_MS);

    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && Date.now() - (st.lastCheck || 0) > CHECK_MS) check(false);
    });
    window.addEventListener('online', function () { check(true); });
    window.addEventListener('offline', function () { setStatus('offline'); });
  }

  function boot() {
    readCheck();
    injectAll();
    initServiceWorker();
    schedule();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();

  window.WFUpdate = {
    version: VERSION,
    check: check,
    state: state,
    open: openDialog,
    apply: applyUpdate,
    get lastCheck() { return st.lastCheck; }
  };
})();
