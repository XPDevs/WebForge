/* Public page header controls: language dropdown and studio settings icon. */
(function () {
  'use strict';
  var LANGS = window.WFi18n ? WFi18n.langs : [];
  var T = function (s) { return window.WFi18n ? WFi18n.t(s) : s; };
  var SVG_GLOBE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 010 18 15 15 0 010-18z"/></svg>';
  var SVG_CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  var SVG_GEAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09a1.65 1.65 0 001.51-1 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg>';
  var SVG_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>';
  var settingsModal = null;
  var settingsOpener = null;

  function current() { return window.WFi18n ? WFi18n.getLang() : 'en-GB'; }

  function buildSettingsModal() {
    if (settingsModal) return settingsModal;
    var overlay = document.createElement('div');
    overlay.className = 'wf-settings-overlay';
    overlay.id = 'wfSettingsModal';
    overlay.hidden = true;
    overlay.setAttribute('aria-hidden', 'true');
    overlay.innerHTML =
      '<div class="wf-settings-dialog" role="dialog" aria-modal="true" aria-labelledby="wfSettingsTitle" aria-describedby="wfSettingsSub" tabindex="-1">' +
        '<div class="wf-settings-head">' +
          '<div class="wf-settings-heading"><h2 id="wfSettingsTitle"></h2><p id="wfSettingsSub"></p></div>' +
          '<button type="button" class="wf-settings-close" data-wf-settings-close>' + SVG_X + '</button>' +
        '</div>' +
        '<div class="wf-settings-body">' +
          '<h3 class="wf-settings-section" id="wfSettingsSection"></h3>' +
          '<div class="wf-settings-field">' +
            '<label for="wfSettingsLang" id="wfSettingsLabel"></label>' +
            '<select class="wf-settings-select" id="wfSettingsLang" autocomplete="off"></select>' +
            '<p class="wf-settings-note" id="wfSettingsNote"></p>' +
          '</div>' +
        '</div>' +
        '<div class="wf-settings-foot">' +
          '<button type="button" class="wf-settings-done" id="wfSettingsDone" data-wf-settings-close></button>' +
        '</div>' +
      '</div>';
    var dialog = overlay.querySelector('.wf-settings-dialog');
    var select = overlay.querySelector('#wfSettingsLang');
    LANGS.forEach(function (l) {
      var opt = document.createElement('option');
      opt.value = l.code;
      opt.textContent = l.native;
      select.appendChild(opt);
    });
    select.addEventListener('change', function () {
      if (window.WFi18n) WFi18n.setLang(select.value);
      refreshSettingsModal();
    });
    Array.prototype.forEach.call(overlay.querySelectorAll('[data-wf-settings-close]'), function (b) {
      b.addEventListener('click', closeSettingsModal);
    });
    overlay.addEventListener('click', function (ev) {
      if (ev.target === overlay) closeSettingsModal();
    });
    overlay.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); closeSettingsModal(); return; }
      if (ev.key !== 'Tab') return;
      var list = Array.prototype.slice.call(dialog.querySelectorAll('button, a[href], select, [tabindex]:not([tabindex="-1"])')).filter(function (el) { return !el.disabled && el.offsetParent !== null; });
      if (!list.length) return;
      var first = list[0], last = list[list.length - 1];
      if (ev.shiftKey && (document.activeElement === first || document.activeElement === dialog)) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
    });
    document.body.appendChild(overlay);
    settingsModal = {
      overlay: overlay,
      dialog: dialog,
      select: select,
      title: overlay.querySelector('#wfSettingsTitle'),
      sub: overlay.querySelector('#wfSettingsSub'),
      section: overlay.querySelector('#wfSettingsSection'),
      label: overlay.querySelector('#wfSettingsLabel'),
      note: overlay.querySelector('#wfSettingsNote'),
      close: overlay.querySelector('.wf-settings-close'),
      done: overlay.querySelector('#wfSettingsDone')
    };
    return settingsModal;
  }
  function refreshSettingsModal() {
    if (!settingsModal) return;
    var m = settingsModal;
    m.title.textContent = T('Studio settings');
    m.sub.textContent = T('Choose the language for WebForge. It applies to every page and saves in this browser.');
    m.section.textContent = T('Language');
    m.label.textContent = T('Studio language');
    m.note.textContent = T('Changes the language of the WebForge interface. Your website can use a different language.');
    m.close.setAttribute('aria-label', T('Close settings'));
    m.close.title = T('Close settings');
    m.done.textContent = T('Done');
    var code = current();
    if (m.select.value !== code) m.select.value = code;
  }
  function openSettingsModal(opener) {
    var m = buildSettingsModal();
    settingsOpener = opener || document.activeElement;
    refreshSettingsModal();
    m.overlay.hidden = false;
    m.overlay.setAttribute('aria-hidden', 'false');
    if (settingsOpener && settingsOpener.setAttribute) settingsOpener.setAttribute('aria-expanded', 'true');
    document.documentElement.classList.add('wf-settings-open');
    try { m.select.focus(); } catch (e) {}
  }
  function closeSettingsModal() {
    if (!settingsModal || settingsModal.overlay.hidden) return;
    settingsModal.overlay.hidden = true;
    settingsModal.overlay.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('wf-settings-open');
    if (settingsOpener && settingsOpener.setAttribute) settingsOpener.setAttribute('aria-expanded', 'false');
    var opener = settingsOpener;
    settingsOpener = null;
    if (opener && document.body.contains(opener) && typeof opener.focus === 'function') { try { opener.focus(); } catch (e) {} }
    else {
      var g = document.getElementById('wfSettingsLink');
      if (g && typeof g.focus === 'function') { try { g.focus(); } catch (e) {} }
    }
  }
  window.addEventListener('wf-lang', function () { if (settingsModal) refreshSettingsModal(); });

  function mount(host, opts) {
    if (!window.WFi18n || !host) return null;
    opts = opts || {};
    var existing = host.querySelector('.wf-top-tools');
    if (existing) return existing;
    var studioMode = opts.studioMode !== undefined ? opts.studioMode : host.id === 'studioTopTools';
    var useIds = opts.ids !== false && !document.getElementById('wfTopTools');
    var wantGear = opts.gear !== undefined ? !!opts.gear : !studioMode;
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
      var gear;
      if (studioMode) {
        gear = document.createElement('button');
        gear.type = 'button';
        gear.addEventListener('click', function () {
          if (typeof window.openSettings === 'function') window.openSettings('language');
          else {
            var sb = document.getElementById('settingsBtn');
            if (sb) sb.click();
          }
        });
      } else {
        gear = document.createElement('button');
        gear.type = 'button';
        gear.setAttribute('aria-haspopup', 'dialog');
        gear.setAttribute('aria-expanded', 'false');
        gear.addEventListener('click', function (ev) {
          ev.preventDefault();
          openSettingsModal(gear);
        });
      }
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
      menu.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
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
