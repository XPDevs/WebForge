/* WebForge Studio guide
   Local documentation behaviour: chapter routing, search, table of contents,
   scroll spy, reading time, pager, feedback and print. No network calls. */
(function () {
  'use strict';
  if (location.protocol !== 'file:' && /\.html?$/i.test(location.pathname)) {
    try { history.replaceState(null, '', location.pathname.replace(/\.html?$/i, '') + location.search + location.hash); } catch (e) {}
  }
  /* Clean links and legacy .html addresses on the guide pages too. The
     helper also turns clean links at the real files when opened from a folder. */
  if (!window.WFCleanUrls && !document.querySelector('script[data-clean-urls]')) {
    var cleanScript = document.createElement('script');
    cleanScript.src = 'js/clean-urls.js';
    cleanScript.setAttribute('data-clean-urls', '');
    (document.head || document.documentElement).appendChild(cleanScript);
  }

  var doc = document;
  /* Keep the site name from the page's own title when a chapter changes it. */
  var titleParts = String(doc.title || '').split(' · ');
  var titleSuffix = titleParts.length > 1 ? titleParts.slice(1).join(' · ') : 'WebForge Studio';
  var chapters = Array.prototype.slice.call(doc.querySelectorAll('[data-chapter]'));
  var chapterLinks = Array.prototype.slice.call(doc.querySelectorAll('[data-chapter-link]'));
  var sectionLinks = Array.prototype.slice.call(doc.querySelectorAll('[data-section-link]'));
  var searchInput = doc.getElementById('docSearch');
  var searchResults = doc.getElementById('searchResults');
  var searchList = doc.getElementById('searchList');
  var searchCount = doc.getElementById('searchCount');
  var searchEmpty = doc.getElementById('searchEmpty');
  var crumb = doc.getElementById('crumbChapter');
  var toc = doc.getElementById('pageToc');
  var tocEmpty = doc.getElementById('tocEmpty');
  var pagerPrev = doc.getElementById('pagerPrev');
  var pagerNext = doc.getElementById('pagerNext');
  var feedback = doc.getElementById('feedback');
  var feedbackMarkup = feedback ? feedback.innerHTML : '';
  var feedbackDone = false;
  var activeChapter = '';
  var activeSection = '';
  var searchIndex = [];
  var reduced = false;
  var scrollQueued = false;

  try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { reduced = false; }
  var scrollMode = reduced ? 'auto' : 'smooth';

  function text(value) {
    return String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  }
  function T(value, vars) {
    return window.WFi18n ? WFi18n.t(value, vars) : String(value == null ? '' : value).replace(/\{(\w+)\}/g, function (m, k) { return vars && vars[k] !== undefined ? vars[k] : m; });
  }
  function chapterTitle(chapter) {
    if (!chapter) return T('Guide');
    return T(chapter.dataset.title || text(chapter.querySelector('h1') ? chapter.querySelector('h1').textContent : '') || 'Guide');
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function chapterById(id) {
    for (var i = 0; i < chapters.length; i++) {
      if (chapters[i].dataset.chapter === id) return chapters[i];
    }
    return null;
  }

  function chapterIndex(id) {
    for (var i = 0; i < chapters.length; i++) {
      if (chapters[i].dataset.chapter === id) return i;
    }
    return -1;
  }

  function sectionInChapter(chapter, id) {
    if (!chapter || !id) return null;
    var node = chapter.querySelector('#' + (window.CSS && CSS.escape ? CSS.escape(id) : id));
    return node && node.closest('.chapter-body') ? node : null;
  }

  function findSection(id) {
    for (var i = 0; i < chapters.length; i++) {
      if (sectionInChapter(chapters[i], id)) return { chapter: chapters[i], section: id };
    }
    return null;
  }

  function readingTime(chapter) {
    if (!chapter) return T('1 min read');
    var words = text(chapter.querySelector('.chapter-body') ? chapter.querySelector('.chapter-body').textContent : chapter.textContent).split(/\s+/).length;
    return T('{n} min read', { n: Math.max(1, Math.round(words / 220)) });
  }

  function setActiveChapter(chapter) {
    if (!chapter) return;
    var id = chapter.dataset.chapter;
    activeChapter = id;

    chapters.forEach(function (item) {
      var on = item === chapter;
      item.classList.toggle('is-active', on);
      item.hidden = !on;
    });

    chapterLinks.forEach(function (link) {
      var on = link.dataset.chapterLink === id;
      if (on) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
      var group = link.closest('.side-chapter');
      if (group) group.classList.toggle('is-active', on);
    });

    if (crumb) crumb.textContent = chapterTitle(chapter);
    doc.title = chapterTitle(chapter) + ' · ' + T(titleSuffix);

    var timeNode = chapter.querySelector('[data-reading-time]');
    if (timeNode) timeNode.textContent = readingTime(chapter);

    buildToc(chapter);
    updatePager(chapter);

    if (feedbackDone) resetFeedback();
  }

  function buildToc(chapter) {
    if (!toc) return;
    toc.innerHTML = '';
    if (tocEmpty) tocEmpty.hidden = true;
    if (!chapter) {
      if (tocEmpty) tocEmpty.hidden = false;
      return;
    }
    var headings = Array.prototype.slice.call(chapter.querySelectorAll('.chapter-body h2[id], .chapter-body h3[id]'));
    headings.forEach(function (heading) {
      var li = doc.createElement('li');
      if (heading.tagName === 'H3') li.className = 'sub';
      var link = doc.createElement('a');
      link.href = '#' + heading.id;
      link.dataset.tocFor = heading.id;
      link.textContent = text(heading.textContent);
      li.appendChild(link);
      toc.appendChild(li);
    });
  }

  function updatePager(chapter) {
    if (!chapter || !pagerPrev || !pagerNext) return;
    var i = chapterIndex(chapter.dataset.chapter);
    var prev = chapters[i - 1];
    var next = chapters[i + 1];
    if (prev) {
      pagerPrev.hidden = false;
      pagerPrev.href = '#' + prev.dataset.chapter;
      pagerPrev.querySelector('b').textContent = (prev.dataset.number || '') + ' · ' + T(prev.dataset.title || 'Previous chapter');
    } else {
      pagerPrev.hidden = true;
    }
    if (next) {
      pagerNext.hidden = false;
      pagerNext.href = '#' + next.dataset.chapter;
      pagerNext.querySelector('b').textContent = (next.dataset.number || '') + ' · ' + T(next.dataset.title || 'Next chapter');
    } else {
      pagerNext.hidden = true;
    }
  }

  function setActiveSection(id) {
    activeSection = id || '';
    sectionLinks.forEach(function (link) {
      var on = link.dataset.sectionLink === activeSection;
      link.classList.toggle('is-active', on);
      if (on) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    if (toc) {
      Array.prototype.forEach.call(toc.querySelectorAll('a'), function (link) {
        link.classList.toggle('is-active', link.dataset.tocFor === activeSection);
      });
    }
  }

  function scrollToNode(node, smooth) {
    if (!node) return;
    var behavior = smooth === false ? 'auto' : scrollMode;
    try { node.scrollIntoView({ behavior: behavior, block: 'start' }); }
    catch (e) { window.location.hash = '#' + (node.id || activeChapter); }
  }

  function route() {
    var raw = String(window.location.hash || '').replace(/^#/, '');
    var targetChapter = null;
    var targetSection = '';

    if (raw) {
      targetChapter = chapterById(raw);
      if (!targetChapter) {
        var found = findSection(raw);
        if (found) {
          targetChapter = found.chapter;
          targetSection = found.section;
        }
      }
    }

    if (!targetChapter) {
      targetChapter = chapterById('start') || chapters[0];
      targetSection = '';
    }
    if (!targetChapter) return;

    setActiveChapter(targetChapter);
    doc.body.classList.add('docs-ready');

    if (targetSection) {
      setActiveSection(targetSection);
      var node = sectionInChapter(targetChapter, targetSection);
      window.requestAnimationFrame(function () { scrollToNode(node); });
    } else {
      setActiveSection('');
      window.requestAnimationFrame(function () {
        window.scrollTo({ top: 0, behavior: scrollMode });
      });
    }
    updateTocOnScroll();
  }

  function updateTocOnScroll() {
    scrollQueued = false;
    if (!activeChapter) return;
    var chapter = chapterById(activeChapter);
    if (!chapter) return;
    var headings = Array.prototype.slice.call(chapter.querySelectorAll('.chapter-body h2[id], .chapter-body h3[id]'));
    if (!headings.length) return;
    var current = headings[0].id;
    var threshold = 110;
    headings.forEach(function (heading) {
      if (heading.getBoundingClientRect().top <= threshold) current = heading.id;
    });
    setActiveSection(current);
  }

  function onScroll() {
    if (scrollQueued) return;
    scrollQueued = true;
    window.requestAnimationFrame(updateTocOnScroll);
  }

  function buildSearchIndex() {
    searchIndex = [];
    chapters.forEach(function (chapter) {
      var chapterTitle = T(chapter.dataset.title || 'Chapter');
      Array.prototype.forEach.call(chapter.querySelectorAll('.chapter-body h2[id], .chapter-body h3[id]'), function (heading) {
        var parts = [];
        var node = heading.nextElementSibling;
        while (node && !/^H[23]$/.test(node.tagName)) {
          if (!node.classList || !node.classList.contains('table-wrap')) parts.push(text(node.textContent));
          node = node.nextElementSibling;
        }
        searchIndex.push({
          id: heading.id,
          title: text(heading.textContent),
          chapterId: chapter.dataset.chapter,
          chapterTitle: chapterTitle,
          level: heading.tagName === 'H3' ? 3 : 2,
          text: parts.join(' ').slice(0, 600)
        });
      });
    });
  }

  function clearSearch() {
    if (!searchInput) return;
    searchInput.value = '';
    if (searchResults) searchResults.hidden = true;
    if (searchList) searchList.innerHTML = '';
    if (searchEmpty) searchEmpty.hidden = true;
    doc.querySelectorAll('.side-sections li, .side-chapter').forEach(function (node) { node.hidden = false; });
  }

  function renderSearch(query) {
    if (!searchResults || !searchList) return;
    var q = text(query).toLowerCase();
    if (!q) {
      searchResults.hidden = true;
      searchList.innerHTML = '';
      doc.querySelectorAll('.side-sections li, .side-chapter').forEach(function (node) { node.hidden = false; });
      return;
    }

    var matches = searchIndex.filter(function (item) {
      return (item.title + ' ' + item.chapterTitle + ' ' + item.text).toLowerCase().indexOf(q) !== -1;
    });
    searchResults.hidden = false;
    if (searchEmpty) searchEmpty.hidden = matches.length > 0;
    if (searchCount) searchCount.textContent = T(matches.length === 1 ? '{n} section' : '{n} sections', { n: matches.length });

    searchList.innerHTML = matches.slice(0, 50).map(function (item) {
      return '<li><a href="#' + escapeHtml(item.id) + '">' +
        '<b>' + escapeHtml(item.title) + '</b>' +
        '<small>' + escapeHtml(item.chapterTitle) + (item.level === 3 ? escapeHtml(T(' · subsection')) : '') + '</small>' +
        '</a></li>';
    }).join('');

    if (!matches.length) searchList.innerHTML = '';

    var visibleSections = Object.create(null);
    matches.forEach(function (item) { visibleSections[item.id] = true; });

    doc.querySelectorAll('.side-sections li').forEach(function (li) {
      var link = li.querySelector('[data-section-link]');
      li.hidden = !(link && visibleSections[link.dataset.sectionLink]);
    });
    doc.querySelectorAll('.side-chapter').forEach(function (group) {
      var chapterMatch = text(group.querySelector('[data-chapter-link]').textContent).toLowerCase().indexOf(q) !== -1;
      var anySection = Array.prototype.some.call(group.querySelectorAll('.side-sections li'), function (li) { return !li.hidden; });
      group.hidden = !(chapterMatch || anySection);
    });
  }

  function resetFeedback() {
    if (!feedback) return;
    feedback.innerHTML = feedbackMarkup;
    feedbackDone = false;
    bindFeedback();
  }

  function bindFeedback() {
    if (!feedback) return;
    Array.prototype.forEach.call(feedback.querySelectorAll('[data-feedback]'), function (button) {
      button.addEventListener('click', function () {
        feedbackDone = true;
        var thanks = doc.createElement('span');
        thanks.className = 'thanks';
        thanks.textContent = T(button.dataset.feedback === 'yes' ? 'Thank you. Glad it helped.' : 'Thank you. That is useful to know.');
        feedback.innerHTML = '';
        feedback.appendChild(thanks);
      });
    });
  }

  function bind() {
    if (searchInput) {
      searchInput.addEventListener('input', function () { renderSearch(searchInput.value); });
      searchInput.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
          clearSearch();
          searchInput.blur();
        }
      });
    }

    if (searchList) {
      searchList.addEventListener('click', function (event) {
        var link = event.target.closest('a');
        if (!link) return;
        clearSearch();
        if (searchInput) searchInput.blur();
      });
    }

    doc.addEventListener('keydown', function (event) {
      var tag = (event.target.tagName || '').toLowerCase();
      var editing = /input|textarea|select/.test(tag) || event.target.isContentEditable;
      if (event.key === '/' && !editing && !event.metaKey && !event.ctrlKey && !event.altKey) {
        if (searchInput && searchInput.offsetParent !== null) {
          event.preventDefault();
          searchInput.focus();
          searchInput.select();
        }
      }
    });

    window.addEventListener('hashchange', route);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    if (toc) {
      toc.addEventListener('click', function (event) {
        var link = event.target.closest('a[data-toc-for]');
        if (!link) return;
        var id = link.dataset.tocFor;
        var target = doc.getElementById(id);
        if (target) {
          event.preventDefault();
          if (window.history && history.pushState) history.pushState(null, '', '#' + id);
          else window.location.hash = '#' + id;
          scrollToNode(target);
          setActiveSection(id);
        }
      });
    }

    bindFeedback();

    window.addEventListener('wf-lang', function () {
      buildSearchIndex();
      var chapter = chapterById(activeChapter);
      if (chapter) setActiveChapter(chapter);
      if (searchInput && searchInput.value) renderSearch(searchInput.value);
    });

    window.addEventListener('beforeprint', function () {
      chapters.forEach(function (chapter) { chapter.hidden = false; });
    });
    window.addEventListener('afterprint', function () {
      var current = chapterById(activeChapter);
      chapters.forEach(function (chapter) { chapter.hidden = chapter !== current; });
    });
  }

  function start() {
    buildSearchIndex();
    bind();
    if (!window.location.hash && chapters.length) {
      try { history.replaceState(null, '', '#start'); } catch (e) { window.location.hash = '#start'; }
    }
    route();
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start);
  else start();
})();
