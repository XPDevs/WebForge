/* Public site languages.
   The language chosen in studio settings follows every public page. When no
   choice is saved yet, the browser language picks the default (English
   browsers get EN-GB). Dictionaries load per language from js/i18n/. */
(function () {
  'use strict';

  var LANGS = [
    { code: 'en-GB', name: 'English (United Kingdom)', native: 'English (United Kingdom)' },
    { code: 'en-US', name: 'English (United States)', native: 'English (United States)' },
    { code: 'fr', name: 'French', native: 'Français' },
    { code: 'es', name: 'Spanish', native: 'Español' },
    { code: 'de', name: 'German', native: 'Deutsch' },
    { code: 'it', name: 'Italian', native: 'Italiano' },
    { code: 'pt', name: 'Portuguese', native: 'Português' },
    { code: 'nl', name: 'Dutch', native: 'Nederlands' },
    { code: 'sv', name: 'Swedish', native: 'Svenska' },
    { code: 'nb', name: 'Norwegian Bokmål', native: 'Norsk bokmål' },
    { code: 'da', name: 'Danish', native: 'Dansk' },
    { code: 'fi', name: 'Finnish', native: 'Suomi' },
    { code: 'pl', name: 'Polish', native: 'Polski' },
    { code: 'ru', name: 'Russian', native: 'Русский' },
    { code: 'uk', name: 'Ukrainian', native: 'Українська' },
    { code: 'tr', name: 'Turkish', native: 'Türkçe' },
    { code: 'ar', name: 'Arabic', native: 'العربية' },
    { code: 'he', name: 'Hebrew', native: 'עברית' },
    { code: 'hi', name: 'Hindi', native: 'हिन्दी' },
    { code: 'id', name: 'Indonesian', native: 'Bahasa Indonesia' },
    { code: 'vi', name: 'Vietnamese', native: 'Tiếng Việt' },
    { code: 'th', name: 'Thai', native: 'ไทย' },
    { code: 'zh-CN', name: 'Chinese (Simplified)', native: '简体中文' },
    { code: 'zh-TW', name: 'Chinese (Traditional)', native: '繁體中文' },
    { code: 'ja', name: 'Japanese', native: '日本語' },
    { code: 'ko-KR', name: 'Korean (South Korea)', native: '한국어 (대한민국)' },
    { code: 'ko-KP', name: 'Korean (North Korea)', native: '조선말 (조선민주주의인민공화국)' }
  ];

  var PREF_KEY = 'webforge.studio.settings.v1';
  var DICT = {};
  var RTL = { ar: true, he: true };
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  var SKIP_SEL = 'iframe, textarea, pre, code, script, style, noscript, [data-i18n-skip], [translate="no"]';
  var active = 'en-GB';
  var observer = null;
  var busy = false;
  var pendingMuts = [];
  var flushScheduled = false;
  var textRec = new WeakMap();
  var attrRec = new WeakMap();
  var loading = {};
  var readyPromise = Promise.resolve('en-GB');
  var script = document.currentScript || (function () {
    var list = document.getElementsByTagName('script');
    for (var i = list.length - 1; i >= 0; i--) if (/site-i18n\.js/i.test(list[i].src || '')) return list[i];
    return null;
  })();
  var base = '';
  try { base = new URL('.', script && script.src ? script.src : location.href).href; } catch (e) { base = ''; }

  function valid(code) {
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i].code === code) return true;
    return false;
  }
  function isRtl(code) { return !!RTL[code]; }
  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }

  function savedLang() {
    try {
      var prefs = JSON.parse(localStorage.getItem(PREF_KEY) || 'null');
      if (prefs && valid(prefs.uiLang)) return prefs.uiLang;
    } catch (e) {}
    return '';
  }
  function saveLang(code) {
    try {
      var prefs = JSON.parse(localStorage.getItem(PREF_KEY) || '{}') || {};
      if (typeof prefs !== 'object' || Array.isArray(prefs)) prefs = {};
      prefs.uiLang = code;
      localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
    } catch (e) {}
  }
  function browserDefault() {
    var list = [];
    try {
      if (navigator.languages && navigator.languages.length) list = Array.prototype.slice.call(navigator.languages);
      if (navigator.language) list.push(navigator.language);
    } catch (e) {}
    if (!list.length) list = ['en-GB'];
    for (var i = 0; i < list.length; i++) {
      var raw = String(list[i] || '').toLowerCase().replace(/_/g, '-');
      var baseCode = raw.split('-')[0];
      if (baseCode === 'en') return 'en-GB';
      if (baseCode === 'zh') return /(?:tw|hk|mo|hant)/.test(raw) ? 'zh-TW' : 'zh-CN';
      if (baseCode === 'ko') return raw === 'ko-kp' ? 'ko-KP' : 'ko-KR';
      if (baseCode === 'nb' || baseCode === 'nn' || baseCode === 'no') return 'nb';
      if (baseCode === 'he' || baseCode === 'iw') return 'he';
      if (baseCode === 'id' || baseCode === 'in') return 'id';
      if (baseCode === 'pt') return 'pt';
      for (var j = 0; j < LANGS.length; j++) {
        var code = LANGS[j].code;
        if (code !== 'en-GB' && code !== 'en-US' && (code === baseCode || code.toLowerCase() === raw)) return code;
      }
    }
    return 'en-GB';
  }
  function initialLang() { return savedLang() || browserDefault(); }

  function add(code, map) {
    if (!map) return;
    DICT[code] = Object.assign(DICT[code] || {}, map);
  }
  function loadDict(code) {
    if (code === 'en-GB') return Promise.resolve();
    if (DICT[code]) return Promise.resolve();
    if (loading[code]) return loading[code];
    loading[code] = fetch(base + 'i18n/' + encodeURIComponent(code) + '.json', { cache: 'force-cache' })
      .then(function (res) { if (!res.ok) throw new Error('Language file missing'); return res.json(); })
      .then(function (map) { add(code, map); })
      .catch(function () { delete DICT[code]; })
      .then(function () { delete loading[code]; });
    return loading[code];
  }

  function tableFor(code) { return code && code !== 'en-GB' ? DICT[code] || null : null; }
  function lookup(src) {
    var table = tableFor(active);
    if (table && Object.prototype.hasOwnProperty.call(table, src)) return table[src];
    return null;
  }
  function skipped(el) {
    if (!el || el.nodeType !== 1 || !el.closest) return true;
    try { return !!el.closest(SKIP_SEL); } catch (e) { return true; }
  }

  function writeText(node) {
    var raw = node.nodeValue;
    if (!raw || !/\S/.test(raw)) return;
    var key = norm(raw);
    var rec = textRec.get(node);
    if (!rec || raw !== rec.out) {
      rec = { src: key, pre: raw.match(/^\s*/)[0], post: raw.match(/\s*$/)[0], out: raw };
      textRec.set(node, rec);
    }
    var tr = lookup(rec.src);
    var out = rec.pre + (tr == null ? rec.src : tr) + rec.post;
    rec.out = out;
    if (raw !== out) node.nodeValue = out;
  }
  function localizeText(node) {
    var p = node.parentElement;
    if (!p || skipped(p)) return;
    writeText(node);
  }
  function writeAttrs(el) {
    var recs = attrRec.get(el);
    for (var i = 0; i < ATTRS.length; i++) {
      var name = ATTRS[i];
      if (!el.hasAttribute || !el.hasAttribute(name)) continue;
      var raw = el.getAttribute(name);
      if (!raw || !/\S/.test(raw)) continue;
      var key = norm(raw);
      var rec = recs && recs[name];
      if (!rec || raw !== rec.out) {
        rec = { src: key, out: raw };
        if (!recs) { recs = {}; attrRec.set(el, recs); }
        recs[name] = rec;
      }
      var tr = lookup(rec.src);
      var out = tr == null ? rec.src : tr;
      rec.out = out;
      if (raw !== out) el.setAttribute(name, out);
    }
  }
  function localizeAttrs(el) {
    if (el === document.documentElement || skipped(el)) return;
    writeAttrs(el);
  }
  var walkerFilter = {
    acceptNode: function (node) {
      if (node.nodeType === 1) {
        try { return node.matches(SKIP_SEL) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; }
        catch (e) { return NodeFilter.FILTER_ACCEPT; }
      }
      return NodeFilter.FILTER_ACCEPT;
    }
  };
  function localizeTree(root) {
    if (!root) return;
    if (root.nodeType === 3) { localizeText(root); return; }
    if (root.nodeType === 9) root = document.body;
    if (!root) return;
    if (root.nodeType === 11) {
      for (var c = 0; c < root.childNodes.length; c++) localizeTree(root.childNodes[c]);
      return;
    }
    if (root.nodeType !== 1 || skipped(root)) return;
    writeAttrs(root);
    var w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, walkerFilter);
    var n;
    while ((n = w.nextNode())) {
      if (n.nodeType === 1) writeAttrs(n);
      else writeText(n);
    }
  }
  function localizeTitle() {
    if (!document.title) return;
    var raw = document.title;
    var rec = localizeTitle.rec;
    if (!rec || raw !== rec.out) {
      rec = { src: raw, out: raw };
      localizeTitle.rec = rec;
    }
    var tr = lookup(rec.src);
    var out = tr;
    if (out == null && rec.src.indexOf(' · ') !== -1) {
      out = rec.src.split(' · ').map(function (part) {
        var one = lookup(part);
        return one == null ? part : one;
      }).join(' · ');
    }
    if (out == null) out = rec.src;
    rec.out = out;
    if (raw !== out) document.title = out;
  }
  function applyAll() {
    if (!document.body) return;
    stopObserver();
    busy = true;
    try {
      localizeTree(document.body);
      localizeTitle();
    } finally {
      busy = false;
    }
    if (active !== 'en-GB') startObserver();
  }
  function observe() {
    if (!observer || !document.body) return;
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    var head = document.querySelector('title');
    if (head) {
      try { observer.observe(head, { childList: true, characterData: true, subtree: true }); } catch (e) {}
    }
  }
  function stopObserver() {
    pendingMuts = [];
    flushScheduled = false;
    if (observer) { try { observer.disconnect(); } catch (e) {} }
  }
  function flushMutations() {
    flushScheduled = false;
    if (busy || !pendingMuts.length) return;
    var muts = pendingMuts;
    pendingMuts = [];
    busy = true;
    try {
      for (var i = 0; i < muts.length; i++) {
        var m = muts[i];
        if (m.target && m.target.nodeName === 'TITLE') { localizeTitle(); continue; }
        if (m.type === 'characterData') localizeText(m.target);
        else if (m.type === 'attributes') localizeAttrs(m.target);
        else {
          for (var j = 0; j < m.addedNodes.length; j++) {
            var n = m.addedNodes[j];
            if (n.nodeType === 3) localizeText(n);
            else if (n.nodeType === 1) localizeTree(n);
          }
        }
      }
    } finally {
      busy = false;
    }
    if (pendingMuts.length) scheduleFlush();
  }
  function scheduleFlush() {
    if (flushScheduled || busy) return;
    flushScheduled = true;
    var raf = window.requestAnimationFrame || function (fn) { return setTimeout(fn, 16); };
    raf(flushMutations);
  }
  function startObserver() {
    if (!observer && typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver(function (muts) {
        if (active === 'en-GB') return;
        for (var i = 0; i < muts.length; i++) pendingMuts.push(muts[i]);
        scheduleFlush();
      });
    }
    observe();
  }
  function applyDocumentLang() {
    var html = document.documentElement;
    if (!html) return;
    html.setAttribute('lang', active);
    html.setAttribute('dir', isRtl(active) ? 'rtl' : 'ltr');
  }
  function announce(code) {
    try { window.dispatchEvent(new CustomEvent('wf-lang', { detail: { code: code } })); } catch (e) {}
  }
  function applyLang(code) {
    active = code;
    applyDocumentLang();
    readyPromise = loadDict(code).then(function () {
      if (active !== code) return active;
      applyAll();
      announce(code);
      return code;
    });
    if (code === 'en-GB') {
      applyAll();
      announce(code);
    }
    return readyPromise;
  }
  function setLang(code, opts) {
    var next = valid(code) ? code : 'en-GB';
    if (!opts || opts.persist !== false) saveLang(next);
    if (next === active && (next === 'en-GB' || DICT[next])) {
      applyDocumentLang();
      applyAll();
      announce(next);
      return next;
    }
    applyLang(next);
    return next;
  }
  function t(text, vars) {
    var src = String(text == null ? '' : text);
    var tr = lookup(src);
    var out = tr == null ? src : tr;
    if (vars) out = out.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] !== undefined ? vars[k] : m; });
    return out;
  }
  function langInfo(code) {
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i].code === code) return LANGS[i];
    return LANGS[0];
  }

  active = initialLang();
  applyDocumentLang();

  window.WFi18n = {
    langs: LANGS,
    add: add,
    setLang: setLang,
    getLang: function () { return active; },
    t: t,
    apply: applyAll,
    isRtl: isRtl,
    norm: norm,
    info: langInfo,
    detect: browserDefault,
    saved: savedLang,
    ready: function () { return readyPromise; },
    site: true
  };

  /* Localize studio preference changes made in another tab. */
  window.addEventListener('storage', function (ev) {
    if (ev.key !== PREF_KEY || !ev.newValue) return;
    try {
      var p = JSON.parse(ev.newValue);
      if (p && valid(p.uiLang) && p.uiLang !== active) setLang(p.uiLang, { persist: false });
    } catch (e) {}
  });
  window.addEventListener('online', function () {
    if (active !== 'en-GB' && !DICT[active] && !loading[active]) applyLang(active);
  });

  function boot() {
    applyLang(active);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
