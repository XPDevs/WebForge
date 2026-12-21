/* WebForge Studio route numbers.
   Every website and every page has a small number that stays the same when
   it is renamed, moved or opened again. The dashboard and the studio both
   read the numbers from here, so the links always agree.

   Studio address shape:
     studio#/project/2            website 2
     studio#/project/2/page/3     website 2, page 3

   A stored number wins. A record without one takes the next free number in
   creation order, so older projects and pages get a stable number too. */
(function () {
  'use strict';

  function num(value) {
    var n = Number(value);
    return isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }

  function byCreated(a, b) {
    var ca = Number(a && a.created) || 0;
    var cb = Number(b && b.created) || 0;
    return ca - cb;
  }

  function fill(list) {
    list = Array.isArray(list) ? list : [];
    /* A stored number wins for the first record that holds it. Records with
       no number, or a duplicate of one already taken, get the next free
       number in creation order so two websites never share a link. */
    var seen = Object.create(null);
    var max = 0;
    var missing = [];
    list.forEach(function (item) {
      if (!item) return;
      var n = num(item.num);
      if (!n || seen[n]) { missing.push(item); return; }
      seen[n] = true;
      if (n > max) max = n;
    });
    missing.sort(byCreated).forEach(function (item) { item.num = ++max; });
    return list;
  }

  function ensureProjectNums(list) { return fill(list); }
  function ensurePageNums(pages) { return fill(pages); }

  function nextProjectNum(list) {
    ensureProjectNums(list);
    return list.reduce(function (m, p) { return Math.max(m, num(p && p.num)); }, 0) + 1;
  }

  function nextPageNum(pages) {
    ensurePageNums(pages);
    return pages.reduce(function (m, p) { return Math.max(m, num(p && p.num)); }, 0) + 1;
  }

  function findProject(list, number) {
    var want = num(number);
    if (!want) return null;
    ensureProjectNums(list);
    return (list || []).filter(function (p) { return p && num(p.num) === want; })[0] || null;
  }

  function findPage(pages, number) {
    var want = num(number);
    if (!want) return null;
    ensurePageNums(pages);
    return (pages || []).filter(function (p) { return p && num(p.num) === want; })[0] || null;
  }

  function projectHash(projectNumber, pageNumber) {
    var p = num(projectNumber);
    if (!p) return '';
    var q = num(pageNumber);
    return '#/project/' + p + (q ? '/page/' + q : '');
  }

  function studioUrl(projectNumber, pageNumber) {
    var hash = projectHash(projectNumber, pageNumber);
    var base = typeof location !== 'undefined' && location.protocol === 'file:' ? 'studio.html' : 'studio';
    return base + hash;
  }

  /* Read a hash such as #/project/2/page/3, #/new or #/home. */
  function parse(hash) {
    var raw = String(hash || '').replace(/^#/, '');
    var project = raw.match(/^\/?project\/(\d+)(?:\/page\/(\d+))?\/?$/i);
    if (project) return { project: num(project[1]), page: num(project[2]), home: false, fresh: false };
    if (/^\/?new\/?$/i.test(raw)) return { project: 0, page: 0, home: false, fresh: true };
    if (/^\/?home\/?$/i.test(raw)) return { project: 0, page: 0, home: true, fresh: false };
    return { project: 0, page: 0, home: false, fresh: false };
  }

  /* Minutes, hours, days, then a date. Shared by the dashboard. */
  function when(ts) {
    if (!ts) return 'not saved yet';
    var d = Date.now() - ts;
    if (d < 60000) return 'just now';
    if (d < 3600000) return Math.round(d / 60000) + ' min ago';
    if (d < 86400000) {
      var hours = Math.round(d / 3600000);
      return hours + (hours === 1 ? ' hour ago' : ' hours ago');
    }
    if (d < 604800000) {
      var days = Math.round(d / 86400000);
      return days + (days === 1 ? ' day ago' : ' days ago');
    }
    return new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  window.WFRoutes = {
    num: num,
    ensureProjectNums: ensureProjectNums,
    ensurePageNums: ensurePageNums,
    nextProjectNum: nextProjectNum,
    nextPageNum: nextPageNum,
    findProject: findProject,
    findPage: findPage,
    projectHash: projectHash,
    studioUrl: studioUrl,
    parse: parse,
    when: when
  };

  /* Every renderer call that leaves the font mode unset embeds the local font
     data. Review mode then matches the export and no page asks Google for fonts. */
  function embedFontsByDefault() {
    var SD = window.StudioData;
    if (!SD || typeof SD.buildDoc !== 'function' || SD.buildDoc.__wfEmbedDefault) return;
    var buildDoc = SD.buildDoc;
    var wrapped = function (options) {
      if (options && options.localFonts === undefined) {
        options = Object.assign({}, options, { localFonts: 'embed' });
      }
      return buildDoc.call(this, options);
    };
    wrapped.__wfEmbedDefault = true;
    SD.buildDoc = wrapped;
  }
  embedFontsByDefault();
  if (typeof document !== 'undefined' && document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', embedFontsByDefault);
  }

  /* The dashboard and the studio keep clean addresses like the rest of the site. */
  if (typeof document !== 'undefined' && location.protocol !== 'file:' && !window.WFCleanUrls && !document.querySelector('script[data-clean-urls]')) {
    var cleanScript = document.createElement('script');
    cleanScript.src = 'js/clean-urls.js';
    cleanScript.setAttribute('data-clean-urls', '');
    (document.head || document.documentElement).appendChild(cleanScript);
  }
})();
