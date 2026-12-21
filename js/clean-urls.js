/* WebForge Studio clean addresses.
   Files keep their .html extension on disk; links, the address bar and the
   share addresses do not. store.html becomes store, index.html becomes the
   folder, and the guide and studio links follow the same rule.
   Opened straight from a folder (file:), there is no server to map clean
   paths, so clean links point back at the .html files instead.
   Loaded by every page, including the guide pages, the dashboard and the studio. */
(function () {
  'use strict';
  if (window.WFCleanUrls) return;
  var FILE = location.protocol === 'file:';
  var PAGE_FILES = {
    index: 1, dashboard: 1, studio: 1, store: 1, guide: 1, 'code-guide': 1,
    changelog: 1, privacy: 1, terms: 1, sitemap: 1, 404: 1
  };

  function cleanPath(pathname) {
    var match = String(pathname || '').match(/^(.*\/)?([^\/]+?)\.html?$/i);
    if (!match) return pathname;
    var original = match[2];
    var name = original.toLowerCase();
    if (name === '404') return pathname;
    var base = match[1] || '/';
    /* Keep the file name's case so case-sensitive hosts still find it. */
    return name === 'index' ? base : base + original;
  }

  /* On file:, a clean link such as store needs the file name on disk. */
  function fileAddress(value) {
    var raw = String(value || '');
    if (!raw || raw.charAt(0) === '#' || /^[a-z][a-z0-9+.-]*:/i.test(raw) || raw.slice(0, 2) === '//') return null;
    var parts = raw.match(/^([^?#]*)([?#][\s\S]*)?$/);
    var path = (parts && parts[1]) || '';
    if (!path || /\/$/.test(path)) return null;
    var seg = path.match(/^(.*\/)?([^\/.]+)$/);
    if (!seg || !PAGE_FILES[seg[2].toLowerCase()]) return null;
    return path + '.html' + ((parts && parts[2]) || '');
  }

  function cleanAddress(value) {
    if (!value) return null;
    var raw = String(value);
    if (raw.charAt(0) === '#' || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(raw)) return null;
    var url;
    try { url = new URL(raw, location.href); } catch (e) { return null; }
    if (url.origin !== location.origin) return null;
    var next = cleanPath(url.pathname);
    if (next === url.pathname) return null;
    return next + url.search + url.hash;
  }

  function fixAnchor(anchor) {
    if (!anchor || anchor.hasAttribute('download')) return;
    var href = anchor.getAttribute('href');
    var next = FILE ? fileAddress(href) : cleanAddress(href);
    if (next && next !== href) anchor.setAttribute('href', next);
  }

  function fixTree(root) {
    if (!root) return;
    if (root.nodeType === 1 && root.matches && root.matches('a[href]')) fixAnchor(root);
    if (!root.querySelectorAll) return;
    var links = root.querySelectorAll('a[href]');
    for (var i = 0; i < links.length; i++) fixAnchor(links[i]);
  }

  function watch() {
    if (!window.MutationObserver || !document.documentElement) return;
    new MutationObserver(function (records) {
      for (var i = 0; i < records.length; i++) {
        var rec = records[i];
        if (rec.type === 'attributes') {
          if (rec.target && rec.target.nodeType === 1) fixAnchor(rec.target);
          continue;
        }
        var added = rec.addedNodes;
        for (var j = 0; j < added.length; j++) {
          if (added[j] && added[j].nodeType === 1) fixTree(added[j]);
        }
      }
    }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] });
  }

  /* Links drawn later by the studio or the dashboard are fixed on click. */
  document.addEventListener('click', function (event) {
    var anchor = event.target && event.target.closest ? event.target.closest('a[href]') : null;
    if (anchor) fixAnchor(anchor);
  }, true);

  if (FILE) {
    window.WFCleanUrls = { cleanPath: cleanPath, refresh: function () { fixTree(document); } };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { fixTree(document); });
    fixTree(document);
    watch();
    return;
  }

  function cleanMeta() {
    var canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) {
      var c = cleanAddress(canonical.getAttribute('href'));
      if (c) canonical.setAttribute('href', c);
    }
    var ogUrl = document.querySelector('meta[property="og:url"]');
    if (ogUrl) {
      var o = cleanAddress(ogUrl.getAttribute('content'));
      if (o) ogUrl.setAttribute('content', o);
    }
  }

  function cleanDocument() {
    fixTree(document);
    cleanMeta();
  }

  /* Drop .html from the address bar of the page that is open now. */
  var here = cleanPath(location.pathname);
  if (here !== location.pathname) {
    try { history.replaceState(null, '', here + location.search + location.hash); } catch (e) {}
  }

  window.WFCleanUrls = { cleanPath: cleanPath, cleanAddress: cleanAddress, refresh: cleanDocument };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', cleanDocument);
  cleanDocument();
  watch();
})();
