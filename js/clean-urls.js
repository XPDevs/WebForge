/* WebForge Studio clean addresses.
   Files keep their .html extension on disk; links, the address bar and the
   share addresses do not. store.html becomes store, index.html becomes the
   folder, and the guide and studio links follow the same rule.
   Loaded by every page, including the guide pages, the dashboard and the studio. */
(function () {
  'use strict';
  if (location.protocol === 'file:' || window.WFCleanUrls) return;

  function cleanPath(pathname) {
    var match = String(pathname || '').match(/^(.*\/)?([^\/]+?)\.html?$/i);
    if (!match) return pathname;
    var name = match[2].toLowerCase();
    if (name === '404') return pathname;
    var base = match[1] || '/';
    return name === 'index' ? base : base + name;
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

  function cleanAnchor(anchor) {
    if (!anchor || anchor.hasAttribute('download')) return;
    var href = anchor.getAttribute('href');
    var next = cleanAddress(href);
    if (next && next !== href) anchor.setAttribute('href', next);
  }

  function cleanTree(root) {
    if (!root) return;
    if (root.nodeType === 1 && root.matches && root.matches('a[href]')) cleanAnchor(root);
    if (!root.querySelectorAll) return;
    var links = root.querySelectorAll('a[href]');
    for (var i = 0; i < links.length; i++) cleanAnchor(links[i]);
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

  function watch() {
    if (!window.MutationObserver || !document.documentElement) return;
    new MutationObserver(function (records) {
      for (var i = 0; i < records.length; i++) {
        var added = records[i].addedNodes;
        for (var j = 0; j < added.length; j++) {
          if (added[j] && added[j].nodeType === 1) cleanTree(added[j]);
        }
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  }

  function cleanDocument() {
    cleanTree(document);
    cleanMeta();
  }

  /* Drop .html from the address bar of the page that is open now. */
  var here = cleanPath(location.pathname);
  if (here !== location.pathname) {
    try { history.replaceState(null, '', here + location.search + location.hash); } catch (e) {}
  }

  /* Links drawn later by the studio or the dashboard are cleaned on click. */
  document.addEventListener('click', function (event) {
    var anchor = event.target && event.target.closest ? event.target.closest('a[href]') : null;
    if (anchor) cleanAnchor(anchor);
  }, true);

  window.WFCleanUrls = { cleanPath: cleanPath, cleanAddress: cleanAddress, refresh: cleanDocument };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', cleanDocument);
  cleanDocument();
  watch();
})();
