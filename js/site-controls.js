/* Public page header controls: language dropdown on every page, and the settings icon in the studio phone view. */
(function () {
  'use strict';
  var LANGS = window.WFi18n ? WFi18n.langs : [];
  var T = function (s) { return window.WFi18n ? WFi18n.t(s) : s; };
  var SVG_GLOBE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 010 18 15 15 0 010-18z"/></svg>';
  var SVG_CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  var SVG_GEAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09a1.65 1.65 0 001.51-1 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg>';

  function current() { return window.WFi18n ? WFi18n.getLang() : 'en-GB'; }

  function mount(host, opts) {
    if (!window.WFi18n || !host) return null;
    opts = opts || {};
    var existing = host.querySelector('.wf-top-tools');
    if (existing) return existing;
    var studioMode = opts.studioMode !== undefined ? opts.studioMode : host.id === 'studioTopTools';
    var useIds = opts.ids !== false && !document.getElementById('wfTopTools');
    /* Public pages show only the language dropdown. The studio has its own
       settings button, and the phone view asks for this extra icon. */
    var wantGear = studioMode && !!opts.gear;
    var tools = document.createElement('div');
    tools.className = 'wf-top-tools';
    if (useIds) tools.id = 'wfTopTools';

    var wrap = document.createElement('div');
    wrap.className = 'wf-lang';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'wf-lang-btn';
    if (useIds) btn.id = 'wfLangBtn';
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', 'Language');
    btn.title = 'Language';
    btn.innerHTML = SVG_GLOBE + '<span class="wf-lang-code"></span>' + SVG_CHEV;
    var menu = document.createElement('ul');
    menu.className = 'wf-lang-menu';
    if (useIds) menu.id = 'wfLangMenu';
    menu.setAttribute('role', 'listbox');
    menu.setAttribute('aria-label', 'Language');
    menu.hidden = true;
    menu.innerHTML = LANGS.map(function (l) {
      return '<li role="none"><button type="button" role="option" class="wf-lang-opt" data-wf-lang="' + l.code + '" aria-selected="false"><span>' + l.native + '</span><small>' + l.code + '</small></button></li>';
    }).join('');
    wrap.appendChild(btn);
    wrap.appendChild(menu);

    tools.appendChild(wrap);
    if (wantGear) {
      var gear = document.createElement('button');
      gear.type = 'button';
      gear.addEventListener('click', function () {
        if (typeof window.openSettings === 'function') window.openSettings('language');
        else {
          var sb = document.getElementById('settingsBtn');
          if (sb) sb.click();
        }
      });
      gear.className = 'wf-settings-link';
      if (useIds) gear.id = 'wfSettingsLink';
      gear.title = 'Studio settings';
      gear.setAttribute('aria-label', 'Studio settings');
      gear.innerHTML = SVG_GEAR;
      tools.appendChild(gear);
    }
    var cta = host.querySelector('.doc-cta');
    if (host.classList.contains('doc-top-in') && cta) host.insertBefore(tools, cta);
    else host.appendChild(tools);

    function refresh() {
      var code = current();
      var label = btn.querySelector('.wf-lang-code');
      if (label) label.textContent = String(code || 'en-GB').toUpperCase();
      btn.setAttribute('aria-label', T('Language') + ': ' + code);
      btn.title = T('Language');
      menu.setAttribute('aria-label', T('Language'));
      if (tools.querySelector('.wf-settings-link')) {
        var g = tools.querySelector('.wf-settings-link');
        g.title = T('Studio settings');
        g.setAttribute('aria-label', T('Studio settings'));
      }
      Array.prototype.forEach.call(menu.querySelectorAll('[data-wf-lang]'), function (opt) {
        opt.setAttribute('aria-selected', opt.getAttribute('data-wf-lang') === code ? 'true' : 'false');
      });
    }
    function close() {
      menu.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
    }
    function open() {
      menu.style.position = '';
      menu.style.top = '';
      menu.style.left = '';
      menu.style.right = '';
      menu.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      var r = btn.getBoundingClientRect();
      var m = menu.getBoundingClientRect();
      var pad = 8;
      if (m.left < pad || m.right > window.innerWidth - pad) {
        var left = Math.max(pad, Math.min(r.left, window.innerWidth - m.width - pad));
        menu.style.position = 'fixed';
        menu.style.top = Math.round(r.bottom + 6) + 'px';
        menu.style.left = Math.round(left) + 'px';
        menu.style.right = 'auto';
      }
      var sel = menu.querySelector('[aria-selected="true"]') || menu.querySelector('[data-wf-lang]');
      if (sel) { try { sel.focus(); } catch (e) {} }
    }
    btn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      if (menu.hidden) open(); else close();
    });
    menu.addEventListener('click', function (ev) {
      var opt = ev.target.closest('[data-wf-lang]');
      if (!opt) return;
      ev.stopPropagation();
      var code = opt.getAttribute('data-wf-lang');
      if (typeof window.setStudioLanguage === 'function') window.setStudioLanguage(code);
      else if (window.WFi18n) WFi18n.setLang(code);
      refresh();
      close();
      btn.focus();
    });
    document.addEventListener('click', function (ev) {
      if (!wrap.contains(ev.target)) close();
    });
    wrap.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { close(); btn.focus(); }
      if (!menu.hidden && (ev.key === 'ArrowDown' || ev.key === 'ArrowUp')) {
        ev.preventDefault();
        var optsList = Array.prototype.slice.call(menu.querySelectorAll('[data-wf-lang]'));
        var i = optsList.indexOf(document.activeElement);
        var next = ev.key === 'ArrowDown' ? (i + 1) % optsList.length : (i - 1 + optsList.length) % optsList.length;
        if (optsList[next]) optsList[next].focus();
      }
    });
    window.addEventListener('wf-lang', refresh);
    refresh();
    return tools;
  }
  function build() {
    if (!window.WFi18n || document.getElementById('wfTopTools')) return;
    var host = document.querySelector('.site-header .topbar-actions') || document.querySelector('.doc-top .doc-top-in') || document.getElementById('studioTopTools');
    if (!host) return;
    mount(host, { studioMode: host.id === 'studioTopTools' });
  }
  window.WFControls = { mount: mount };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();
