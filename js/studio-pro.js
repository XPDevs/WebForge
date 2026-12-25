/* WebForge Studio Pro: publishing, blog, store, forms, search, audits and handoff.
   Self-contained and local. No network calls, accounts, tracking or AI. */
(function () {
  'use strict';

  var SD = window.StudioData;
  if (!SD) return;
  var esc = SD.esc;
  var installed = false;
  var panel = null;
  var tab = 'overview';
  var currentPost = '';
  var postFilter = 'all';
  var storeCsv = '';
  var lastAudit = null;

  function txt(v) { return String(v == null ? '' : v); }
  function $(x) { return document.getElementById(x); }
  function qa(x) { return Array.prototype.slice.call(document.querySelectorAll(x)); }
  function nowDate() { var d = new Date(); return d.toISOString().slice(0, 10); }
  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function stamp() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function safeId() { return 'x' + Date.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36); }
  function slugify(v, fb) {
    return txt(v).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').replace(/^[0-9]+/, '') || fb || 'item';
  }
  function words(v) {
    var m = txt(v).replace(/<[^>]*>/g, ' ').replace(/&[a-z]+;/gi, ' ').match(/[A-Za-z0-9\u00c0-\u024f'’-]+/g);
    return m ? m.length : 0;
  }
  function readingTime(v) { return Math.max(1, Math.round(words(v) / 200)); }
  function fmtDate(v) {
    if (!v) return '';
    var d = new Date(v + 'T00:00:00');
    if (isNaN(d.getTime())) return txt(v);
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function toastMsg(m) { try { if (typeof toast === 'function') toast(m); } catch (e) {} }
  function saveNow() {
    try {
      if (typeof save === 'function') save(true);
      if (typeof commit === 'function') commit();
    } catch (e) {}
  }
  function saveSoon() {
    try { if (typeof save === 'function') save(); } catch (e) {}
  }
  function refresh() {
    try { if (typeof render === 'function') render(); } catch (e) {}
    try { if (typeof renderPages === 'function') renderPages(); } catch (e) {}
    try { if (typeof renderLayers === 'function') renderLayers(); } catch (e) {}
    try { if (typeof syncPage === 'function') syncPage(); } catch (e) {}
  }
  function hasState() { return typeof state !== 'undefined' && state && Array.isArray(state.pages); }
  function pages() { return hasState() ? state.pages : []; }
  function currentPage() {
    if (!hasState()) return null;
    try { return typeof curPage === 'function' ? curPage() : pages()[0]; } catch (e) { return pages()[0]; }
  }
  function meta() {
    if (!hasState()) return {};
    if (!state.meta) state.meta = {};
    return state.meta;
  }
  function proData() {
    var m = meta();
    if (!m.pro || typeof m.pro !== 'object') m.pro = {};
    if (!m.pro.blog || typeof m.pro.blog !== 'object') m.pro.blog = { generated: {}, baseUrl: '', title: 'Journal', intro: 'Notes, field reports and useful detail from the studio.' };
    if (!m.pro.store || typeof m.pro.store !== 'object') m.pro.store = { currency: 'GBP', checkout: '', shipping: '', returns: '', csv: '' };
    if (m.pro.store.csv === undefined) m.pro.store.csv = '';
    if (!m.pro.forms || typeof m.pro.forms !== 'object') m.pro.forms = {};
    return m.pro;
  }
  function allEls() {
    var out = [];
    pages().forEach(function (p) { (p.els || []).forEach(function (e) { if (e) out.push({ page: p, el: e }); }); });
    return out;
  }
  function options(sel, list) {
    return list.map(function (o) {
      return '<option value="' + esc(o[0]) + '"' + (String(sel) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
    }).join('');
  }
  function downloadText(name, text, mime) {
    try {
      if (typeof download === 'function') download(name, text, mime || 'text/plain');
      else throw new Error('no download');
      toastMsg('Downloaded ' + name);
    } catch (e) { toastMsg('The browser blocked the download'); }
  }
  function downloadDataUrl(name, dataUrl) {
    try {
      var parts = String(dataUrl).split(',');
      var mime = (parts[0].match(/:(.*?);/) || [])[1] || 'image/png';
      var bin = atob(parts[1]);
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      var blob = new Blob([bytes], { type: mime });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
      toastMsg('Downloaded ' + name);
    } catch (e) { toastMsg('The image could not be downloaded'); }
  }
  function confirmAction(opts, cb) {
    if (typeof askConfirm === 'function') {
      askConfirm(Object.assign({}, opts, { onOk: function (v) { cb(v); } }));
    } else if (window.confirm((opts.title || 'Continue') + '\n\n' + (opts.msg || ''))) {
      cb();
    }
  }
  function copyTextSafe(text) {
    if (typeof copyText === 'function') return copyText(text);
    if (navigator.clipboard) return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return false; });
    return Promise.resolve(false);
  }

  /* ---------- data helpers ---------- */

  var POST_FIELDS = [
    { key: 'title', label: 'Title' },
    { key: 'slug', label: 'Slug' },
    { key: 'date', label: 'Date' },
    { key: 'excerpt', label: 'Excerpt' },
    { key: 'body', label: 'Body' },
    { key: 'image', label: 'Image' },
    { key: 'tags', label: 'Tags' },
    { key: 'author', label: 'Author' },
    { key: 'status', label: 'Status' }
  ];

  function postsCollection(create) {
    if (!hasState()) return null;
    if (!Array.isArray(state.collections)) state.collections = [];
    var found = state.collections.filter(function (c) { return c && (c.slug === 'posts' || c.id === 'wfpro-posts'); })[0];
    if (!found && create) {
      found = { id: 'wfpro-posts', name: 'Blog posts', slug: 'posts', fields: POST_FIELDS.slice(), items: [] };
      state.collections.push(found);
      saveSoon();
    }
    if (found) {
      if (!Array.isArray(found.items)) found.items = [];
      if (!Array.isArray(found.fields) || !found.fields.length) found.fields = POST_FIELDS.slice();
    }
    return found || null;
  }
  function postItems() {
    var c = postsCollection(true);
    if (!c) return [];
    return c.items.slice().sort(function (a, b) { return txt(b.date).localeCompare(txt(a.date)); });
  }
  function isPublished(p) { return txt(p && p.status || 'draft').toLowerCase() === 'published'; }
  function publishedPosts() {
    return postItems().filter(isPublished);
  }
  function tagsOf(post) {
    return txt(post.tags).split(',').map(function (t) { return t.trim(); }).filter(Boolean);
  }
  function ensurePostFields(post) {
    POST_FIELDS.forEach(function (f) { if (post[f.key] === undefined) post[f.key] = ''; });
    if (!post.id) post.id = 'post-' + safeId();
    if (!post.slug && txt(post.title).trim()) post.slug = slugify(post.title, 'post');
    if (!post.status) post.status = 'draft';
    if (!post.date) post.date = nowDate();
    return post;
  }
  function postBySlug(slug) {
    return postItems().filter(function (p) { return slugify(p.slug || p.title) === slug; })[0] || null;
  }

  /* ---------- HTML safety ---------- */

  function hasUnsafeScheme(value, allowImageData) {
    var s = txt(value).replace(/[\u0000-\u0020]/g, '').toLowerCase();
    var m = /^([a-z][a-z0-9+.-]*):/.exec(s);
    if (!m) return false;
    var scheme = m[1];
    if (scheme === 'http' || scheme === 'https' || scheme === 'mailto' || scheme === 'tel') return false;
    if (allowImageData && /^data:image\//.test(s)) return false;
    return true;
  }
  function allowedAttr(tag, name) {
    if (tag === 'A') return name === 'href' || name === 'title';
    if (tag === 'IMG') return name === 'src' || name === 'alt' || name === 'loading' || name === 'width' || name === 'height';
    return false;
  }
  function sanitizeMarkup(html, allowed) {
    var doc;
    try { doc = new DOMParser().parseFromString('<div id="wfpro-root">' + txt(html) + '</div>', 'text/html'); }
    catch (e) { return esc(html); }
    var root = doc.getElementById('wfpro-root');
    if (!root) return esc(html);
    qaIn(root, '*').forEach(function (n) {
      if (/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|LINK|META|FORM|INPUT|BUTTON|TEXTAREA|SELECT|SVG|MATH|TEMPLATE|NOSCRIPT)$/.test(n.tagName)) { n.remove(); return; }
      if (!allowed.test(n.tagName)) {
        while (n.firstChild) n.parentNode.insertBefore(n.firstChild, n);
        n.parentNode.removeChild(n);
        return;
      }
      Array.prototype.slice.call(n.attributes).forEach(function (a) {
        var name = a.name.toLowerCase();
        if (!allowedAttr(n.tagName, name)) { n.removeAttribute(a.name); return; }
        if (name === 'href' && hasUnsafeScheme(a.value, false)) n.removeAttribute(a.name);
        if (name === 'src' && hasUnsafeScheme(a.value, true)) n.removeAttribute(a.name);
      });
      if (n.tagName === 'A') {
        n.setAttribute('rel', 'noopener');
        var href = n.getAttribute('href');
        if (href === null || href === '' || hasUnsafeScheme(href, false)) n.setAttribute('href', '#');
      }
      if (n.tagName === 'IMG') {
        if (!n.getAttribute('alt')) n.setAttribute('alt', '');
        if (!n.getAttribute('loading')) n.setAttribute('loading', 'lazy');
      }
    });
    return root.innerHTML;
  }
  function sanitizeHtml(html) {
    return sanitizeMarkup(html, /^(P|BR|STRONG|B|EM|I|U|A|MARK|CODE|PRE|BLOCKQUOTE|H2|H3|H4|UL|OL|LI|FIGURE|FIGCAPTION|IMG|HR|TABLE|THEAD|TBODY|TR|TH|TD)$/);
  }
  /* Inline rich text keeps the same small allowlist as the studio renderer. */
  function sanitizeRichHtml(html) {
    return sanitizeMarkup(html, /^(B|STRONG|I|EM|U|A|MARK|CODE|BR)$/);
  }
  function qaIn(root, sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); }

  function bodyHtml(body) {
    var v = txt(body).trim();
    if (!v) return '<p>Write the first paragraph here.</p>';
    if (/<[a-z][\s\S]*>/i.test(v)) return sanitizeHtml(v);
    return v.split(/\n{2,}/).map(function (p) {
      return '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>';
    }).join('');
  }

  /* ---------- page helpers ---------- */

  function makePage(name, slug) {
    var s = slug;
    try {
      if (typeof uniqueSlug === 'function') s = uniqueSlug(slug, '');
      else if (pages().some(function (p) { return p.slug === s; })) s = s + '-2';
      if (typeof newPage === 'function') return newPage(name, s);
    } catch (e) {}
    return { id: 'p' + Date.now().toString(36), name: name, slug: s, title: '', desc: '', css: '', head: '', els: [] };
  }
  function makeEl(type, props) {
    try {
      if (typeof newEl === 'function') return newEl(type, props || {});
    } catch (e) {}
    return Object.assign({ id: 'e' + Date.now().toString(36), type: type, x: 0, y: 0, w: 900, h: 'auto', zidx: 1, visible: true, text: '', src: '', alt: '', href: '', css: '' }, props || {});
  }
  function stackPage(page) {
    if (!hasState() || !page) return;
    var prev = state.pageId;
    try {
      state.pageId = page.id;
      if (typeof flowStack === 'function') flowStack(true);
    } catch (e) {
    } finally { state.pageId = prev; }
  }
  function findPage(slug) { return pages().filter(function (p) { return p.slug === slug; })[0] || null; }
  function pageIndexSafe(p) { return pages().indexOf(p); }

  function cleanPageLinksScript() {
    return '<script>document.addEventListener("DOMContentLoaded",function(){var single=document.body&&document.body.hasAttribute("data-start");var file=location.protocol==="file:";document.querySelectorAll("a[data-wf-page]").forEach(function(a){var s=a.getAttribute("data-wf-page");if(!s)return;if(single)a.setAttribute("href","#/"+s);else if(file)a.setAttribute("href",s+".html");else a.setAttribute("href",s);});});<\/script>';
  }
  function ensureCleanLinksHead() {
    var m = meta();
    m.head = txt(m.head).replace(/\n?<!-- wfpro-clean-links -->[\s\S]*?<\/script>/, '');
    m.head += (m.head ? '\n' : '') + '<!-- wfpro-clean-links -->' + cleanPageLinksScript();
    saveSoon();
  }

  /* ---------- article generation ---------- */

  function articleCard(post, featured, slugOverride) {
    var slug = slugOverride || ('blog-' + slugify(post.slug || post.title, 'post'));
    var img = txt(post.image);
    var meta = fmtDate(post.date) + (post.author ? ' · ' + post.author : '') + ' · ' + readingTime(post.body) + ' min read';
    return '<article class="wfpro-card' + (featured ? ' wfpro-featured' : '') + '">' +
      (img ? '<a class="wfpro-thumb" href="' + esc(slug) + '" data-wf-page="' + esc(slug) + '"><img src="' + esc(img) + '" alt="' + esc(post.title) + '" loading="lazy"></a>' : '') +
      '<div class="wfpro-card-body"><div class="wfpro-meta">' + esc(meta) + '</div>' +
      '<h3><a href="' + esc(slug) + '" data-wf-page="' + esc(slug) + '">' + esc(post.title) + '</a></h3>' +
      '<p>' + esc(post.excerpt || '') + '</p>' +
      '<a class="wfpro-read" href="' + esc(slug) + '" data-wf-page="' + esc(slug) + '">Read article <span aria-hidden="true">→</span></a></div></article>';
  }

  function blogCss() {
    return '\n/* Studio Pro blog */\n.wfpro-blog-head{padding:58px 0 32px;border-bottom:1px solid var(--wf-line)}\n.wfpro-blog-head h1{font-size:clamp(38px,6vw,68px);letter-spacing:-.045em;line-height:1.02;margin-bottom:14px}\n.wfpro-blog-head p{max-width:620px;color:var(--wf-mu);font-size:16px;line-height:1.7}\n.wfpro-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:22px;padding:30px 0}\n.wfpro-card{border:1px solid var(--wf-line);border-radius:10px;overflow:hidden;background:var(--card-bg);display:flex;flex-direction:column}\n.wfpro-featured{grid-column:span 2}\n.wfpro-thumb{display:block;aspect-ratio:16/10;overflow:hidden;background:var(--wf-tint)}\n.wfpro-thumb img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .3s}\n.wfpro-card:hover .wfpro-thumb img{transform:scale(1.025)}\n.wfpro-card-body{padding:16px 18px 18px;display:flex;flex-direction:column;gap:7px;flex:1}\n.wfpro-meta{font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:var(--wf-mu);font-weight:700}\n.wfpro-card h3{font-size:19px;line-height:1.25;letter-spacing:-.02em}\n.wfpro-card h3 a{color:inherit;text-decoration:none}\n.wfpro-card p{font-size:12.5px;line-height:1.65;color:var(--wf-mu);flex:1}\n.wfpro-read{font-size:12px;font-weight:700;color:var(--wf-ac);text-decoration:none}\n.wfpro-read span{display:inline-block;transition:transform .2s}\n.wfpro-read:hover span{transform:translateX(3px)}\n.wfpro-article{max-width:760px;margin:0 auto;padding:56px 0 30px}\n.wfpro-article h1{font-size:clamp(34px,5vw,58px);line-height:1.06;letter-spacing:-.04em;margin:8px 0 16px}\n.wfpro-article .wfpro-deck{font-size:17px;line-height:1.7;color:var(--wf-mu);max-width:620px}\n.wfpro-byline{display:flex;flex-wrap:wrap;gap:9px;align-items:center;font-size:11px;color:var(--wf-mu);border-top:1px solid var(--wf-line);border-bottom:1px solid var(--wf-line);padding:12px 0;margin:24px 0}\n.wfpro-byline b{color:var(--wf-ink)}\n.wfpro-body{font-size:15px;line-height:1.8;color:var(--wf-ink2);margin:0 auto}\n.wfpro-body p{margin:0 0 18px}\n.wfpro-body h2{font-size:28px;line-height:1.2;margin:34px 0 12px}\n.wfpro-body h3{font-size:21px;margin:26px 0 10px}\n.wfpro-body img{max-width:100%;border-radius:8px;margin:10px 0 18px}\n.wfpro-body blockquote{border-left:3px solid var(--wf-ac);padding-left:18px;margin:22px 0;color:var(--wf-mu);font-style:italic;font-size:17px}\n.wfpro-body ul,.wfpro-body ol{padding-left:22px;margin:0 0 18px}\n.wfpro-body li{margin:5px 0}\n.wfpro-body pre{background:#101318;color:#d8e1ee;padding:16px;border-radius:8px;overflow:auto;font-size:12px;line-height:1.7}\n.wfpro-body code{font-family:var(--wf-mono,monospace);font-size:.9em;background:#eef1f5;padding:2px 4px;border-radius:3px}\n.wfpro-body pre code{background:none;padding:0}\n.wfpro-tags{display:flex;gap:6px;flex-wrap:wrap;margin:28px 0}\n.wfpro-tags span{font-size:10px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;border:1px solid var(--wf-line);border-radius:99px;padding:5px 9px;color:var(--wf-mu)}\n.wfpro-back{display:inline-flex;gap:6px;align-items:center;font-size:12px;font-weight:700;color:var(--wf-ac);text-decoration:none;margin-top:22px}\n.wfpro-related{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px;border-top:1px solid var(--wf-line);margin-top:38px;padding-top:22px}\n.wfpro-related a{text-decoration:none;color:inherit;font-size:14px;font-weight:700}\n.wfpro-related p{font-size:11px;color:var(--wf-mu);margin-top:4px}\n@media(max-width:700px){.wfpro-featured{grid-column:span 1}.wfpro-article{padding-top:34px}.wfpro-grid{grid-template-columns:1fr}}\n';
  }

  function articlePage(post, allPosts, indexSlug) {
    var slug = 'blog-' + slugify(post.slug || post.title, 'post');
    var p = makePage(post.title || 'Post', slug);
    p.title = post.title || 'Post';
    p.desc = post.excerpt || '';
    p.css = blogCss();
    p.generatedBy = 'wfpro-blog';
    p.els = [];
    p.els.push(makeEl('h1', { text: post.title || 'Post', w: 820, y: 0 }));
    if (post.excerpt) p.els.push(makeEl('lead', { text: post.excerpt, w: 720, y: 90 }));
    p.els.push(makeEl('byline', {
      text: (post.author || 'Studio') + '|' + fmtDate(post.date) + '|' + readingTime(post.body) + ' minute read',
      w: 620, y: 170
    }));
    if (post.image) p.els.push(makeEl('img', { src: post.image, alt: post.title || '', w: 860, y: 220 }));
    p.els.push(makeEl('rawHtml', { html: '<div class="wfpro-body">' + bodyHtml(post.body) + '</div>', w: 760, y: 300 }));
    if (tagsOf(post).length) p.els.push(makeEl('tagList', { text: tagsOf(post).join('|'), w: 520, y: 400 }));
    if (allPosts.length > 1) {
      var myTags = tagsOf(post);
      var related = allPosts.filter(function (x) {
        return x.id !== post.id && tagsOf(x).some(function (t) { return myTags.indexOf(t) >= 0; });
      });
      if (!related.length) related = allPosts.filter(function (x) { return x.id !== post.id; });
      p.els.push(makeEl('relatedArticles', {
        text: related.slice(0, 3).map(function (x) { return x.title; }).join('|') || 'More from the journal',
        w: 720, y: 500
      }));
    }
    p.els.push(makeEl('rawHtml', {
      html: '<a class="wfpro-back" href="' + esc(indexSlug || 'blog') + '" data-wf-page="' + esc(indexSlug || 'blog') + '">← Back to the journal</a>',
      w: 300, y: 620
    }));
    state.pages.push(p);
    stackPage(p);
    return p;
  }

  function blogIndexPage(posts, cfg, slugMap) {
    var slug = 'blog';
    var existing = findPage(slug);
    if (existing) slug = 'journal';
    var p = makePage(cfg.title || 'Journal', slug);
    p.title = cfg.title || 'Journal';
    p.desc = cfg.intro || 'Notes and articles.';
    p.css = blogCss();
    p.generatedBy = 'wfpro-blog';
    p.els = [];
    p.els.push(makeEl('rawHtml', {
      html: '<header class="wfpro-blog-head"><div class="eyebrow">Journal</div><h1>' + esc(cfg.title || 'Journal') + '</h1><p>' + esc(cfg.intro || '') + '</p></header>',
      w: 1100, y: 0
    }));
    p.els.push(makeEl('rawHtml', {
      html: '<div class="wfpro-grid">' + posts.map(function (post, i) { return articleCard(post, i === 0 && posts.length > 2, slugMap && slugMap[post.id]); }).join('') + '</div>',
      w: 1100, y: 180
    }));
    p.els.push(makeEl('newsletterInline', { text: 'Get the next article in your inbox.', w: 620, y: 640 }));
    state.pages.push(p);
    stackPage(p);
    return p;
  }

  function rebuildBlog(opts, done) {
    if (!hasState()) return done && done(false);
    var cfg = proData().blog;
    var posts = publishedPosts();
    if (!posts.length) { toastMsg('Publish at least one post first'); return done && done(false); }
    var tracked = cfg.generated || {};
    var oldSlugs = [];
    Object.keys(tracked).forEach(function (k) { if (tracked[k]) oldSlugs.push(tracked[k]); });
    var overwrite = pages().filter(function (p) { return p.generatedBy === 'wfpro-blog' || oldSlugs.indexOf(p.slug) >= 0 || p.slug === 'blog'; });
    var go = function () {
      pages().forEach(function (p) {
        if (p.generatedBy === 'wfpro-blog' || oldSlugs.indexOf(p.slug) >= 0) p.__wfproRemove = true;
      });
      state.pages = pages().filter(function (p) { return !p.__wfproRemove; });
      var made = [], slugMap = {};
      posts.forEach(function (post) {
        var page = articlePage(post, posts, 'blog');
        slugMap[post.id] = page.slug;
        made.push(page);
      });
      var index = blogIndexPage(posts, cfg, slugMap);
      made.forEach(function (page) {
        page.els.forEach(function (el) {
          if (el.type === 'rawHtml' && el.html.indexOf('wfpro-back') >= 0) {
            el.html = el.html.replace(/(<a class="wfpro-back" href=")[^"]*(" data-wf-page=")[^"]*/g, '$1' + index.slug + '$2' + index.slug);
          }
        });
      });
      var generated = { index: index.slug };
      posts.forEach(function (post) { generated[post.id] = slugMap[post.id]; });
      var homeAt = state.pages.filter(function (p) { return p !== index && pageIndexSafe(p) === 0; }).length ? 1 : 0;
      state.pages = state.pages.filter(function (p) { return p !== index; });
      state.pages.splice(homeAt, 0, index);
      cfg.generated = generated;
      ensureCleanLinksHead();
      state.pageId = index.id;
      state.sel = null;
      refresh();
      try { if (typeof renderPages === 'function') renderPages(); } catch (e) {}
      saveNow();
      toastMsg('Blog rebuilt: ' + made.length + ' article' + (made.length === 1 ? '' : 's') + ' and an index');
      renderPanel();
      if (done) done(true);
    };
    if (overwrite.length && !opts.force) {
      confirmAction({
        title: 'Rebuild the journal?',
        msg: 'This replaces ' + overwrite.length + ' existing blog page' + (overwrite.length === 1 ? '' : 's') + ' and regenerates them from the current posts. Other pages are untouched. Undo remains available in this session.',
        ok: 'Rebuild blog'
      }, go);
    } else go();
  }

  function rssXml(base) {
    var cfg = proData().blog;
    var site = (base || cfg.baseUrl || '').replace(/\/+$/, '');
    var items = publishedPosts().map(function (post) {
      var slug = (cfg.generated && cfg.generated[post.id]) || ('blog-' + slugify(post.slug || post.title, 'post'));
      var link = site ? site + '/' + slug : slug;
      var parsed = post.date ? new Date(post.date + 'T09:00:00') : new Date();
      var date = isNaN(parsed.getTime()) ? new Date().toUTCString() : parsed.toUTCString();
      var content = bodyHtml(post.body).replace(/]]>/g, ']]]]><![CDATA[>');
      return '  <item>\n    <title>' + xmlEsc(post.title) + '</title>\n    <link>' + xmlEsc(link) + '</link>\n    <guid isPermaLink="true">' + xmlEsc(link) + '</guid>\n    <pubDate>' + date + '</pubDate>\n    <description>' + xmlEsc(post.excerpt || '') + '</description>\n    <content:encoded><![CDATA[' + content + ']]></content:encoded>\n  </item>';
    }).join('\n');
    return '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:atom="http://www.w3.org/2005/Atom">\n<channel>\n  <title>' + xmlEsc(cfg.title || 'Journal') + '</title>\n  <link>' + xmlEsc(site || '/') + '</link>\n  <description>' + xmlEsc(cfg.intro || '') + '</description>\n  <language>' + xmlEsc(meta().lang || 'en') + '</language>\n' + items + '\n</channel>\n</rss>\n';
  }
  function xmlEsc(v) { return txt(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  /* ---------- rich text ---------- */

  var TEXT_TYPES = /^(h[1-6]|p|lead|eyebrow|quote|pullquote|display|smallText|caption|overline|labelText|footnote|markText|dropcap|timeText|address)$/;

  function openRichEditor() {
    var el = null;
    try { if (typeof selected === 'function') el = selected(); } catch (e) {}
    if (!el) { toastMsg('Select a heading, paragraph or text block first'); return; }
    if (!TEXT_TYPES.test(el.type || '')) { toastMsg('Rich text works on headings, paragraphs and text blocks'); return; }
    var initial = sanitizeRichHtml(txt(el.rich) || esc(txt(el.text)).replace(/\n/g, '<br>'));
    var o = makeSheet('wfproRich', 'Rich text', 'Style part of a sentence without changing the whole block. Formatting is saved with the exported text.');
    var body = o.querySelector('[data-pro-body]');
    body.innerHTML = '<div class="wfpro-rt-tools" role="toolbar" aria-label="Text formatting">' +
      '<button type="button" class="btn sm" data-rt="bold" title="Bold"><b>B</b></button>' +
      '<button type="button" class="btn sm" data-rt="italic" title="Italic"><i>I</i></button>' +
      '<button type="button" class="btn sm" data-rt="underline" title="Underline"><u>U</u></button>' +
      '<button type="button" class="btn sm" data-rt="mark" title="Highlight">Mark</button>' +
      '<button type="button" class="btn sm" data-rt="code" title="Inline code">&lt;/&gt;</button>' +
      '<button type="button" class="btn sm" data-rt="link" title="Add a link">Link</button>' +
      '<button type="button" class="btn sm" data-rt="clear" title="Clear formatting">Clear</button>' +
      '</div><div class="wfpro-rt" id="wfproRt" contenteditable="true" spellcheck="true">' + initial + '</div>' +
      '<div class="wfpro-rt-note"><span id="wfproRtCount"></span><span>Allowed tags: bold, italic, underline, link, mark, inline code. Scripts and styles are removed.</span></div>';
    var ed = o.querySelector('#wfproRt');
    var note = o.querySelector('#wfproRtCount');
    function count() { note.textContent = words(ed.innerHTML) + ' words'; }
    count();
    ed.addEventListener('input', count);
    body.querySelectorAll('[data-rt]').forEach(function (b) {
      b.addEventListener('click', function () {
        var cmd = b.getAttribute('data-rt');
        ed.focus();
        if (cmd === 'bold' || cmd === 'italic' || cmd === 'underline') document.execCommand(cmd, false, null);
        else if (cmd === 'clear') { document.execCommand('removeFormat', false, null); document.execCommand('unlink', false, null); }
        else if (cmd === 'mark') document.execCommand('insertHTML', false, '<mark>' + esc(window.getSelection().toString() || 'highlight') + '</mark>');
        else if (cmd === 'code') document.execCommand('insertHTML', false, '<code>' + esc(window.getSelection().toString() || 'code') + '</code>');
        else if (cmd === 'link') {
          var url = window.prompt('Link address', 'https://');
          if (url && !hasUnsafeScheme(url, false)) document.execCommand('createLink', false, url);
        }
        count();
      });
    });
    var foot = o.querySelector('[data-pro-foot]');
    foot.innerHTML = '<button type="button" class="btn" data-pro-close>Cancel</button><span style="flex:1"></span><button type="button" class="btn primary" id="wfproRtSave">Save formatting</button>';
    foot.querySelector('#wfproRtSave').addEventListener('click', function () {
      var clean = sanitizeRichHtml(ed.innerHTML);
      el.rich = clean;
      el.text = plain(clean).replace(/\s+/g, ' ').trim();
      closeSheet(o);
      try { if (typeof renderLayers === 'function') renderLayers(); } catch (e) {}
      refresh(); saveNow();
      toastMsg('Rich text saved');
    });
    setTimeout(function () { ed.focus(); }, 80);
  }

  /* ---------- store ---------- */

  function storeSettings() { return proData().store; }
  function productBlocks() {
    return allEls().filter(function (x) { return /^(productGrid|productCard|productDetail|stickyBuyBar)$/.test(x.el.type || ''); });
  }
  function productsFromBlocks() {
    var out = [];
    productBlocks().forEach(function (x) {
      var e = x.el, t = txt(e.text), type = e.type || '';
      if (type === 'productGrid') {
        t.split(/[\n|]/).forEach(function (line) {
          var s = txt(line).trim(); if (!s) return;
          var i = s.lastIndexOf(',');
          var name = (i >= 0 ? s.slice(0, i) : s).trim();
          var price = (i >= 0 ? s.slice(i + 1) : '').trim();
          if (name) out.push({ name: name, price: price, description: '', image: txt(e.src), url: '', sku: '' });
        });
      } else if (type === 'stickyBuyBar') {
        var p = t.split(/[\n|]/).map(function (v) { return txt(v).trim(); });
        if (p[0]) out.push({ name: p[0], price: (p[1] || '').replace(/[^0-9.,]/g, ''), description: '', image: txt(e.src), url: '', sku: '' });
      } else {
        var lines = t.split(/\r?\n/).map(function (v) { return txt(v).trim(); }).filter(Boolean);
        var name = lines[0] || '';
        var desc = lines.slice(1).join(' ');
        var price = e.price != null && e.price !== '' ? txt(e.price) : ((desc.match(/(\d+(?:[.,]\d{1,2})?)/) || [])[1] || '');
        if (name) out.push({ name: name, price: price, description: desc, image: txt(e.src), url: '', sku: '' });
      }
    });
    return out;
  }
  function parseCsv(text) {
    var rows = [], row = [], cell = '', quoted = false;
    var s = txt(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (quoted) {
        if (ch === '"' && s[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') quoted = false;
        else cell += ch;
      } else if (ch === '"' && cell === '') quoted = true;
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    row.push(cell);
    if (row.length > 1 || row[0] !== '') rows.push(row);
    return rows;
  }
  function csvEsc(v) { var s = txt(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function productsFromCsv(text) {
    var rows = parseCsv(text);
    if (!rows.length) return [];
    var start = 0;
    var first = rows[0].map(function (x) { return txt(x).toLowerCase(); });
    if (first.indexOf('name') >= 0 && first.indexOf('price') >= 0) start = 1;
    return rows.slice(start).map(function (r) {
      return {
        name: txt(r[0]).trim(), price: txt(r[1]).trim(), description: txt(r[2]).trim(),
        image: txt(r[3]).trim(), url: txt(r[4]).trim(), sku: txt(r[5]).trim()
      };
    }).filter(function (p) { return p.name; });
  }
  function productGridText(products) {
    return products.map(function (p) { return p.name + ', ' + (p.price || '0'); }).join('|');
  }
  function insertProductGrid(products) {
    var p = currentPage();
    if (!p) { toastMsg('Open a page first'); return; }
    if (!products.length) { toastMsg('Import or paste at least one product'); return; }
    var maxY = (p.els || []).reduce(function (m, e) { return Math.max(m, Number(e.y) || 0); }, 0);
    var s = storeSettings();
    var grid = makeEl('productGrid', { text: productGridText(products), w: 1000, y: maxY + 80, name: 'Product grid', currency: s.currency, checkout: s.checkout, products: products });
    p.els.push(grid);
    try { if (typeof select === 'function') select(grid.id); } catch (e) {}
    refresh(); saveNow();
    toastMsg('Added ' + products.length + ' products to ' + p.name);
  }
  function productSchema(products) {
    var s = storeSettings();
    var currency = txt(s.currency || 'GBP').toUpperCase();
    var items = products.map(function (p, i) {
      return {
        '@type': 'ListItem', position: i + 1,
        item: {
          '@type': 'Product', name: p.name, description: p.description || p.name,
          sku: p.sku || ('wf-' + (i + 1)), image: p.image || undefined,
          offers: { '@type': 'Offer', price: String(p.price || '0').replace(/[^0-9.]/g, '') || '0', priceCurrency: currency, availability: 'https://schema.org/InStock', url: p.url || s.checkout || undefined }
        }
      };
    });
    return { '@context': 'https://schema.org', '@type': 'ItemList', name: (hasState() ? state.name : 'Store') || 'Store', itemListElement: items };
  }
  function addProductSchema(products) {
    var m = meta();
    var json = JSON.stringify(productSchema(products), null, 2).replace(/</g, '\\u003c');
    var tag = '<script type="application/ld+json" data-wf-pro="product-schema">' + json + '<\/script>';
    m.head = txt(m.head).replace(/<script type="application\/ld\+json" data-wf-pro="product-schema">[\s\S]*?<\/script>/g, '');
    m.head += (m.head ? '\n' : '') + tag;
    saveNow(); toastMsg('Product schema added to the site head');
  }

  /* ---------- forms ---------- */

  function isFormEl(el) {
    var t = (el && el.type) || '';
    if (/^form/.test(t)) return true;
    var r = SD.REG[t];
    return !!(r && r.tag === 'form');
  }
  function formBlocks() { return allEls().filter(function (x) { return isFormEl(x.el); }); }
  function formSettings(el) {
    var s = proData().forms[el.id] || {};
    return {
      endpoint: txt(el.endpoint || s.endpoint || ''),
      method: txt(el.method || s.method || 'post').toLowerCase(),
      success: txt(el.success || s.success || 'Thanks, your message has been sent.'),
      submitLabel: txt(el.submitLabel || s.submitLabel || 'Send'),
      required: el.required === undefined ? (s.required !== false) : !!el.required,
      honeypot: el.honeypot === undefined ? (s.honeypot !== false) : !!el.honeypot
    };
  }
  function setFormSettings(el, s) {
    el.endpoint = s.endpoint; el.method = s.method; el.success = s.success; el.submitLabel = s.submitLabel;
    el.required = !!s.required; el.honeypot = !!s.honeypot;
    proData().forms[el.id] = s;
  }

  /* ---------- search fallback block ---------- */

  function searchBlockHtml() {
    return '<div class="wfc"><div class="wfpro-search" data-wf-search><label class="label">Search this site</label><div class="row gap8"><input class="input" aria-label="Search this site" type="search" placeholder="Search pages and articles" autocomplete="off"><span class="btn sm" data-wf-search-go>Search</span></div><div class="wfpro-search-results" data-wf-search-results aria-live="polite"></div></div><script>(function(){var root=document.currentScript.closest(".wfc");if(!root)return;var q=root.querySelector("[data-wf-search] input"),out=root.querySelector("[data-wf-search-results]");if(!q||!out)return;var pages=[].slice.call(document.querySelectorAll(".wf-page"));function esc(s){return String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(new RegExp(String.fromCharCode(34),"g"),"&quot;")}function run(){var v=q.value.trim().toLowerCase();out.textContent="";if(!v)return;var hits=[];pages.forEach(function(p){var text=(p.textContent||"").toLowerCase();var i=text.indexOf(v);if(i>=0)hits.push({p:p,i:i})});if(!hits.length){var msg=document.createElement("p");msg.className="tiny";msg.textContent="No matches on this page.";out.appendChild(msg);return}hits.slice(0,8).forEach(function(h){var single=document.body.hasAttribute("data-start");var slug=h.p.getAttribute("data-slug");var href=single?"#/"+slug:(location.protocol==="file:"?slug+".html":slug);var a=document.createElement("a");a.className="wfpro-result";a.href=href;var b=document.createElement("b");b.textContent=h.p.getAttribute("data-title")||slug;var sp=document.createElement("span");sp.textContent=(h.p.textContent||"").replace(/ +/g," ").slice(Math.max(0,h.i-30),h.i+120);a.appendChild(b);a.appendChild(sp);out.appendChild(a)})}q.addEventListener("input",function(){clearTimeout(q._t);q._t=setTimeout(run,160)});root.querySelector("[data-wf-search-go]").addEventListener("click",run)})();<\/script><style>.wfpro-search-results{display:flex;flex-direction:column;gap:8px;margin-top:12px}.wfpro-search-results .wfpro-result{display:flex;flex-direction:column;gap:2px;padding:10px 12px;border:1px solid var(--wf-line);border-radius:7px;text-decoration:none;color:inherit;background:var(--card-bg)}.wfpro-search-results .wfpro-result:hover{border-color:var(--wf-ac)}.wfpro-search-results b{font-size:12px}.wfpro-search-results span{font-size:11px;color:var(--wf-mu);line-height:1.5}</style></div>';
  }
  function ensureSearchBlock() {
    if (!SD.REG.siteSearch) {
      SD.REG.siteSearch = { cat: 'Components', tag: 'div', ic: 'SRH', lb: 'Site search', d: { w: 620, h: 'auto' }, html: function () { return searchBlockHtml(); } };
    }
  }
  function insertSearch() {
    ensureSearchBlock();
    var p = currentPage();
    if (!p) { toastMsg('Open a page first'); return; }
    var maxY = (p.els || []).reduce(function (m, e) { return Math.max(m, Number(e.y) || 0); }, 0);
    var el = makeEl('siteSearch', { w: 620, y: maxY + 40, name: 'Site search' });
    p.els.push(el);
    try { if (typeof select === 'function') select(el.id); } catch (e) {}
    refresh(); saveNow(); toastMsg('Site search added');
  }

  /* ---------- audits ---------- */

  function plain(v) { return txt(v).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(); }
  function headingLevel(type) { var m = /^h([1-6])$/.exec(type || ''); return m ? +m[1] : 0; }
  function imageEls() { return allEls().filter(function (x) { return /^(img|imgRounded|figure|coverImage|heroImage|imageText|gallery3|gallery4|productGallery)$/.test(x.el.type || ''); }); }
  function linkHrefs() {
    var out = [];
    pages().forEach(function (p) {
      (p.els || []).forEach(function (e) {
        if (e.href) out.push({ page: p, el: e, href: e.href });
        var html = txt(e.html || e.rich || '');
        var re = /href=["']([^"']+)["']/gi, m;
        while ((m = re.exec(html))) out.push({ page: p, el: e, href: m[1] });
        var rePage = /data-wf-page=["']([^"']+)["']/gi, mp;
        while ((mp = rePage.exec(html))) { var target = txt(mp[1]).trim(); if (target) out.push({ page: p, el: e, href: '#/' + target }); }
      });
    });
    return out;
  }
  function imageLimitInfo() {
    var api = window.WFImageWeight;
    var limit = 300, list = null;
    if (api && typeof api.limitKb === 'function') { try { limit = api.limitKb(); } catch (e) {} }
    else { try { var raw = localStorage.getItem('webforge.imageLimitKb'); if (raw !== null && raw !== '') { var n = Number(raw); if (isFinite(n) && n > 0) limit = Math.min(5000, Math.max(20, Math.round(n))); } } catch (e) {} }
    if (api && typeof api.heavyImages === 'function') { try { list = api.heavyImages(); } catch (e) { list = null; } }
    if (!Array.isArray(list)) {
      list = [];
      var maxBytes = limit * 1024;
      pages().forEach(function (p) { (p.els || []).forEach(function (e) {
        if (!e || typeof e.src !== 'string' || !/^data:image\//i.test(e.src)) return;
        var i = e.src.indexOf(',');
        var bytes = i < 0 ? e.src.length : Math.round((e.src.length - i - 1) * 0.75);
        if (bytes > maxBytes) list.push({ page: p, el: e, bytes: bytes });
      }); });
    }
    return { limit: limit, list: list };
  }
  function proCanResize(src) { return /^data:image\/(png|jpe?g|webp|gif|bmp|avif)[;,]/i.test(txt(src)); }
  function auditImageLabel(el) { return el.name || el.type || 'Image'; }
  function auditData() {
    var slugs = {};
    pages().forEach(function (p) { slugs[p.slug] = true; });
    var issues = { title: [], desc: [], heading: [], alt: [], links: [], labels: [], duplicates: [], broken: [], weight: [], heavyImages: [], content: [] };
    var seenTitles = {}, seenSlugs = {}, seenBlocks = {};
    pages().forEach(function (p) {
      if (!txt(p.title)) issues.title.push(p);
      if (!txt(p.desc)) issues.desc.push(p);
      var key = txt(p.title).toLowerCase();
      if (key) { if (seenTitles[key]) issues.duplicates.push('Two pages share the title “' + p.title + '”.'); seenTitles[key] = true; }
      key = txt(p.slug).toLowerCase();
      if (key) { if (seenSlugs[key]) issues.duplicates.push('Two pages share the address “' + p.slug + '”.'); seenSlugs[key] = true; }
      var last = 0;
      (p.els || []).forEach(function (e) {
        var h = headingLevel(e.type);
        if (h) {
          if (h > last + 1) issues.heading.push({ page: p, el: e, detail: last ? 'H' + last + ' is followed by H' + h + '.' : 'The first heading is H' + h + '. Start with H1.' });
          last = h;
        }
        if (/^(img|imgRounded|figure)$/.test(e.type || '') && !txt(e.alt)) issues.alt.push({ page: p, el: e });
        if (e.type === 'rawHtml' && /<img\b/i.test(txt(e.html))) {
          var imgBad = false;
          try {
            var parsedHtml = new DOMParser().parseFromString('<div>' + txt(e.html) + '</div>', 'text/html');
            qaIn(parsedHtml, 'img').forEach(function (im) { if (!txt(im.getAttribute('alt')).trim()) imgBad = true; });
          } catch (err) { imgBad = !/alt=["'][^"']+["']/i.test(txt(e.html)); }
          if (imgBad) issues.alt.push({ page: p, el: e, detail: 'An image inside imported HTML has no description.' });
        }
        if (isFormEl(e)) {
          if (!txt(e.endpoint)) issues.labels.push({ page: p, el: e, detail: 'The form has no endpoint, so it will not deliver anything.' });
        }
        var sig = [e.type, txt(e.text).slice(0, 60), txt(e.html).slice(0, 60)].join('|');
        if (txt(e.text) || txt(e.html)) { if (seenBlocks[sig]) issues.duplicates.push('Two blocks repeat the same content: “' + plain(e.text || e.html).slice(0, 60) + '”.'); seenBlocks[sig] = true; }
        var canvasWidth = (state.theme && state.theme.width) || 1280;
        if (e.x + e.w > canvasWidth + 2) issues.weight.push('A block on ' + p.name + ' sits outside the ' + canvasWidth + ' pixel canvas.');
      });
      issues.content.push({ page: p, words: (p.els || []).reduce(function (n, e) { return n + words(e.text || e.html || ''); }, 0), blocks: (p.els || []).length });
    });
    linkHrefs().forEach(function (l) {
      var href = txt(l.href);
      if (!href || href === '#') { issues.links.push({ page: l.page, el: l.el, detail: 'A link has no destination.' }); return; }
      if (/^#\//.test(href)) { var s = href.slice(2).split(/[?#]/)[0]; if (s && !slugs[s]) issues.broken.push({ page: l.page, el: l.el, href: href }); }
      if (/^[a-z0-9-]+\.html$/i.test(href)) { var base = href.replace(/\.html$/i, ''); if (!slugs[base] && !slugs[href]) issues.broken.push({ page: l.page, el: l.el, href: href }); }
    });
    var bytes = 0;
    try { bytes = new Blob([JSON.stringify(typeof projectData === 'function' ? projectData() : {})]).size; } catch (e) {}
    var imgs = imageEls();
    var remote = imgs.filter(function (x) { return /^https?:/i.test(txt(x.el.src)); }).length;
    var scripts = allEls().filter(function (x) { return /<script\b/i.test(txt(x.el.html)); }).length;
    var hw = imageLimitInfo();
    issues.heavyImages = hw.list;
    return {
      issues: issues, imageLimitKb: hw.limit, bytes: bytes, images: imgs.length, remote: remote, scripts: scripts,
      blocks: allEls().length, pages: pages().length, posts: postItems().length, drafts: postItems().filter(function (p) { return !isPublished(p); }).length, forms: formBlocks().length,
      links: linkHrefs().length, words: issues.content.reduce(function (n, c) { return n + c.words; }, 0)
    };
  }

  function auditMarkdown(a) {
    var lines = ['Site audit for ' + (hasState() ? state.name : 'this website'), '', 'Pages, ' + a.pages, 'Blocks, ' + a.blocks, 'Words, ' + a.words, '', 'SEO'];
    lines.push('- Pages without a title, ' + a.issues.title.length);
    lines.push('- Pages without a description, ' + a.issues.desc.length);
    lines.push('- Duplicate titles or addresses, ' + a.issues.duplicates.length);
    lines.push('', 'Accessibility');
    lines.push('- Images without alt text, ' + a.issues.alt.length);
    lines.push('- Heading order warnings, ' + a.issues.heading.length);
    lines.push('- Links without a destination, ' + a.issues.links.length);
    lines.push('', 'Forms and links');
    lines.push('- Forms without an endpoint, ' + a.issues.labels.length);
    lines.push('- Broken internal links, ' + a.issues.broken.length);
    lines.push('', 'Performance');
    lines.push('- Project data, ' + (a.bytes / 1024).toFixed(1) + ' KB');
    lines.push('- Images, ' + a.images + ' (' + a.remote + ' remote)');
    lines.push('- Images above ' + a.imageLimitKb + ' KB, ' + a.issues.heavyImages.length);
    a.issues.heavyImages.forEach(function (x) { lines.push('  - ' + x.page.name + ', ' + auditImageLabel(x.el) + ', ' + Math.round(x.bytes / 1024) + ' KB'); });
    lines.push('- Inline scripts in blocks, ' + a.scripts);
    lines.push('', 'Content inventory');
    a.issues.content.forEach(function (c) { lines.push('- ' + c.page.name + ' (' + c.page.slug + '), ' + c.blocks + ' blocks, ' + c.words + ' words'); });
    if (a.issues.broken.length) { lines.push('', 'Broken links'); a.issues.broken.forEach(function (b) { lines.push('- ' + b.page.name + ': ' + b.href); }); }
    return lines.join('\n');
  }

  function auditHtml(a) {
    function section(title, rows, empty) {
      return '<section class="wfpro-audit-block"><div class="wfpro-audit-h"><h3>' + esc(title) + '</h3><span>' + rows.length + '</span></div>' +
        (rows.length ? '<div class="wfpro-list">' + rows.map(function (r) { return '<div class="wfpro-list-row">' + r + '</div>'; }).join('') + '</div>' : '<p class="wfpro-ok">' + esc(empty || 'No issues found.') + '</p>') + '</section>';
    }
    var imgs = a.issues.alt.slice(0, 40).map(function (x) { return '<b>' + esc(x.page.name) + '</b> ' + esc(x.detail || ('Add a description to the image block “' + (x.el.name || x.el.type) + '”.')); });
    var links = a.issues.links.map(function (x) { return '<b>' + esc(x.page.name) + '</b> ' + esc(x.detail); });
    var broken = a.issues.broken.map(function (x) { return '<b>' + esc(x.page.name) + '</b> ' + esc(x.href); });
    var seo = [];
    a.issues.title.forEach(function (p) { seo.push('<b>' + esc(p.name) + '</b> has no browser title.'); });
    a.issues.desc.forEach(function (p) { seo.push('<b>' + esc(p.name) + '</b> has no description.'); });
    a.issues.duplicates.slice(0, 20).forEach(function (d) { seo.push(esc(d)); });
    var acc = [];
    a.issues.heading.forEach(function (x) { acc.push('<b>' + esc(x.page.name) + '</b> ' + esc(x.detail)); });
    a.issues.labels.forEach(function (x) { acc.push('<b>' + esc(x.page.name) + '</b> ' + esc(x.detail)); });
    return '<div class="wfpro-audit-grid">' +
      '<div class="wfpro-kpis"><div><b>' + a.pages + '</b><span>Pages</span></div><div><b>' + a.blocks + '</b><span>Blocks</span></div><div><b>' + (a.bytes / 1024).toFixed(0) + ' KB</b><span>Project data</span></div><div><b>' + a.words + '</b><span>Words</span></div></div>' +
      section('SEO', seo, 'Every page has a title, a description and a unique address.') +
      section('Accessibility', acc.concat(imgs).slice(0, 40), 'No missing descriptions or heading-order problems.') +
      section('Links', links.concat(broken).slice(0, 40), 'Every internal link points at a page in this project.') +
      section('Performance', [
        '<b>' + a.images + '</b> images, ' + a.remote + ' loaded from a web address.' + (a.issues.heavyImages.length ? ' <b>' + a.issues.heavyImages.length + '</b> ' + (a.issues.heavyImages.length === 1 ? 'image is' : 'images are') + ' above the ' + a.imageLimitKb + ' KB limit.' : ' No image is above the ' + a.imageLimitKb + ' KB limit.'),
        '<b>' + a.scripts + '</b> blocks contain a script.',
        'Project data is <b>' + (a.bytes / 1024).toFixed(1) + ' KB</b> before export.',
        'Export optimisation removes comments and repeated spaces from the HTML.'
      ].concat(a.issues.heavyImages.map(function (x) {
        var btn = proCanResize(x.el.src) ? ' <button type="button" class="btn sm" data-pro-resize="' + esc(x.page.id) + '|' + esc(x.el.id) + '">Resize</button>' : '';
        return '<b>' + esc(x.page.name) + '</b> ' + esc(auditImageLabel(x.el)) + ' is ' + Math.round(x.bytes / 1024) + ' KB, above the ' + a.imageLimitKb + ' KB limit.' + btn;
      })), '') +
      '<section class="wfpro-audit-block"><div class="wfpro-audit-h"><h3>Content inventory</h3><span>' + a.issues.content.length + '</span></div><div class="wfpro-table-wrap"><table class="wfpro-table"><thead><tr><th>Page</th><th>Address</th><th>Blocks</th><th>Words</th></tr></thead><tbody>' +
      a.issues.content.map(function (c) { return '<tr><td>' + esc(c.page.name) + '</td><td><code>' + esc(c.page.slug) + '</code></td><td>' + c.blocks + '</td><td>' + c.words + '</td></tr>'; }).join('') + '</tbody></table></div></section></div>';
  }

  function openAudit() {
    var a = auditData();
    lastAudit = a;
    var o = makeSheet('wfproAudit', 'Site audit', 'A local check of titles, descriptions, headings, images, links, forms, weight and content. Nothing is uploaded.', 'wide');
    var body = o.querySelector('[data-pro-body]');
    body.innerHTML = auditHtml(a);
    var foot = o.querySelector('[data-pro-foot]');
    foot.innerHTML = '<button type="button" class="btn" id="wfproAuditMd">Download Markdown</button><button type="button" class="btn" id="wfproAuditJson">Download JSON</button><span style="flex:1"></span><button type="button" class="btn" data-pro-close>Close</button>';
    foot.querySelector('#wfproAuditMd').addEventListener('click', function () { downloadText('site-audit.md', auditMarkdown(a), 'text/markdown'); });
    foot.querySelector('#wfproAuditJson').addEventListener('click', function () { downloadText('site-audit.json', JSON.stringify({ bytes: a.bytes, pages: a.pages, blocks: a.blocks, imageLimitKb: a.imageLimitKb, issues: { title: a.issues.title.length, desc: a.issues.desc.length, alt: a.issues.alt.length, headings: a.issues.heading.length, links: a.issues.links.length, broken: a.issues.broken.length, forms: a.issues.labels.length, duplicates: a.issues.duplicates.length, heavyImages: a.issues.heavyImages.length }, content: a.issues.content }, null, 2), 'application/json'); });
    body.querySelectorAll('[data-pro-resize]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = String(btn.getAttribute('data-pro-resize') || '').split('|');
        var pg = null, el = null;
        pages().forEach(function (p) { if (p.id === key[0]) pg = p; });
        if (pg) (pg.els || []).forEach(function (e) { if (e.id === key[1]) el = e; });
        if (!el || !el.src) return;
        var api = window.WFImageWeight;
        if (!api || typeof api.resizeInSite !== 'function') { toastMsg('Open the Weight tab to resize images'); return; }
        btn.disabled = true;
        btn.textContent = 'Resizing';
        Promise.resolve(api.resizeInSite(el.src, a.imageLimitKb)).then(function () { openAudit(); });
      });
    });
  }

  /* ---------- handoff and publishing kit ---------- */

  function siteBase() {
    var s = proData().blog.baseUrl || '';
    if (!s && typeof location !== 'undefined' && /^https?:/.test(location.protocol)) s = location.origin + location.pathname.replace(/\/[^/]*$/, '/');
    return txt(s).replace(/\/+$/, '');
  }
  function sitemapIndex() {
    var base = siteBase();
    var rows = pages().map(function (p, i) {
      return '  <url><loc>' + xmlEsc(base + '/' + (i === 0 ? '' : p.slug)) + '</loc><lastmod>' + stamp() + '</lastmod><priority>' + (i === 0 ? '1.0' : '0.7') + '</priority></url>';
    }).join('\n');
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + rows + '\n</urlset>\n';
  }
  function searchIndex() {
    var rows = pages().map(function (p) {
      return { title: p.title || p.name, slug: p.slug, description: p.desc || '', text: (p.els || []).map(function (e) { return plain(e.text || e.html || ''); }).join(' ').slice(0, 5000) };
    });
    return JSON.stringify({ site: hasState() ? state.name : '', pages: rows }, null, 2);
  }
  function cleanUrlMap() {
    var map = {};
    pages().forEach(function (p, i) {
      if (i === 0) { map['/'] = '/index.html'; map['/index'] = '/index.html'; return; }
      var slug = txt(p.slug).replace(/^\/+|\/+$/g, '');
      if (!slug || slug === 'index' || map['/' + slug]) return;
      map['/' + slug] = '/' + slug + '.html';
    });
    return map;
  }
  function redirectsText() {
    var map = cleanUrlMap();
    return Object.keys(map).map(function (k) { return k + ' ' + map[k] + ' 200'; }).join('\n') + '\n';
  }
  function headersText() {
    return '/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: SAMEORIGIN\n';
  }
  function mdCell(v) { return txt(v).replace(/\|/g, '\\|').replace(/\r?\n/g, ' '); }
  function handoffMarkdown() {
    var a = auditData();
    var rows = pages().map(function (p, i) { return '| ' + mdCell(p.name) + ' | ' + mdCell(i === 0 ? '/' : p.slug) + ' | ' + (p.els || []).length + ' |'; }).join('\n');
    return '# ' + (hasState() ? state.name : 'Website') + ' handoff\n\n' +
      'A static website built with WebForge Studio. No account, no server, no tracking.\n\n' +
      '## Pages\n\n| Page | Clean URL | Blocks |\n| --- | --- | --- |\n' + rows + '\n\n' +
      '## Editing\n\nOpen the project file in WebForge Studio to edit it. The project is stored in the browser while you work and travels with the exported project file.\n\n' +
      '## Publishing\n\n1. Export the ZIP.\n2. Upload the contents to a static host such as GitHub Pages, Netlify, Cloudflare Pages or Vercel.\n3. Point the domain at the folder that contains index.html.\n4. Open every page once on the live domain.\n\n## Search and forms\n\nThe site search covers the pages in this project. Forms only deliver when a form endpoint is set. No submissions are stored by the studio.\n\n' +
      '## Current check\n\n- ' + a.pages + ' pages and ' + a.blocks + ' blocks\n- ' + a.issues.alt.length + ' images without descriptions\n- ' + a.issues.broken.length + ' broken internal links\n- ' + a.issues.labels.length + ' forms without an endpoint\n- Project data, ' + (a.bytes / 1024).toFixed(1) + ' KB\n';
  }
  function publishKit() {
    var files = [
      { name: 'rss.xml', text: rssXml(siteBase()) },
      { name: 'sitemap.xml', text: sitemapIndex() },
      { name: 'search-index.json', text: searchIndex() },
      { name: 'HANDOFF.md', text: handoffMarkdown() },
      { name: '_redirects', text: redirectsText() },
      { name: '_headers', text: headersText() },
      { name: 'redirects.json', text: JSON.stringify({ cleanUrls: true, rewrite: cleanUrlMap() }, null, 2) }
    ];
    try {
      var html = typeof buildHtml === 'function' ? buildHtml('export') : '';
      if (html) files.push({ name: 'handoff.html', text: html });
    } catch (e) {}
    if (typeof attachExportMedia === 'function') { try { files = files.concat(attachExportMedia(files)); } catch (e) {} }
    if (typeof window.wfDownloadZip === 'function' && files.some(function (f) { return f.blobAsset; })) {
      window.wfDownloadZip(files, 'publishing-kit.zip');
    } else if (typeof zipStore === 'function') {
      var bytes = zipStore(files);
      downloadDataUrl('publishing-kit.zip', 'data:application/zip;base64,' + btoa(Array.prototype.map.call(new Uint8Array(bytes), function (b) { return String.fromCharCode(b); }).join('')));
    } else {
      files.forEach(function (f) { downloadText(f.name, f.text); });
    }
  }

  /* ---------- OG image ---------- */

  function makeOgImage() {
    var title = (hasState() && state.name) || 'Your website';
    var cfg = proData().blog;
    var canvas = document.createElement('canvas');
    canvas.width = 1200; canvas.height = 630;
    var ctx = canvas.getContext('2d');
    var accent = (hasState() && state.theme && state.theme.accent) || '#2f5bea';
    ctx.fillStyle = '#101318'; ctx.fillRect(0, 0, 1200, 630);
    ctx.fillStyle = accent; ctx.fillRect(0, 0, 18, 630);
    ctx.fillStyle = 'rgba(255,255,255,.10)'; ctx.beginPath(); ctx.arc(1040, 80, 300, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '700 68px Georgia, serif'; ctx.textBaseline = 'top';
    wrapCanvas(ctx, title, 74, 200, 1000, 78, 3);
    ctx.fillStyle = '#b9c3d4'; ctx.font = '500 21px Inter, Arial, sans-serif';
    ctx.fillText('A website built with WebForge Studio', 78, 520);
    ctx.fillStyle = accent; ctx.fillRect(78, 568, 70, 5);
    downloadDataUrl('og-image.png', canvas.toDataURL('image/png'));
  }
  function wrapCanvas(ctx, text, x, y, max, lineHeight, maxLines) {
    var words = txt(text).split(/\s+/), line = '', lines = [];
    words.forEach(function (w) {
      var test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > max && line) { lines.push(line); line = w; } else line = test;
    });
    if (line) lines.push(line);
    lines.slice(0, maxLines).forEach(function (l, i) { ctx.fillText(l, x, y + i * lineHeight); });
  }

  /* ---------- utility pages ---------- */

  function legalPage(kind) {
    var map = {
      privacy: { name: 'Privacy', title: 'Privacy notice', body: '<h2>What this site collects</h2><p>Replace this starter text with the facts for your site. A static WebForge site does not include analytics or an account system unless you add one.</p><h2>Forms</h2><p>If a form is connected to a form service, that service receives the fields you submit. The studio does not store submissions.</p><h2>Contact</h2><p>Add an email address and a postal address here if your business needs them.</p>' },
      terms: { name: 'Terms', title: 'Terms of use', body: '<h2>Using this site</h2><p>Replace this starter text with your own terms. It is a starting point, not legal advice.</p><h2>Content</h2><p>All copy, images and files on this site belong to their respective owners.</p><h2>Contact</h2><p>Add a contact address for questions about these terms.</p>' },
      accessibility: { name: 'Accessibility', title: 'Accessibility statement', body: '<h2>Our commitment</h2><p>This site aims to meet WCAG 2.2 AA. Replace this paragraph with a truthful statement about the current site.</p><h2>What we have done</h2><p>Readable type, keyboard-friendly links, image descriptions and a logical heading order are checked in the studio.</p><h2>Feedback</h2><p>Add a contact address so visitors can report a barrier.</p>' }
    }[kind];
    if (!map) return;
    var existing = findPage(kind);
    var go = function () {
      if (existing) state.pages = pages().filter(function (p) { return p !== existing; });
      var p = makePage(map.name, kind);
      p.title = map.title; p.desc = map.body.replace(/<[^>]*>/g, ' ').slice(0, 150);
      p.els = [];
      p.els.push(makeEl('h1', { text: map.title, w: 780, y: 0 }));
      p.els.push(makeEl('rawHtml', { html: '<div class="wfpro-body">' + map.body + '</div>', w: 720, y: 100 }));
      stackPage(p);
      state.pageId = p.id;
      refresh(); saveNow(); renderPanel();
      toastMsg(map.name + ' page created');
    };
    if (existing) confirmAction({ title: 'Replace ' + map.name + '?', msg: 'A page with this address already exists. It will be replaced with the starter text. Undo remains available in this session.', ok: 'Replace page' }, go);
    else go();
  }

  /* ---------- sheets and the main panel ---------- */

  function makeSheet(id, title, sub, size) {
    var old = $(id); if (old) old.remove();
    var o = document.createElement('div');
    o.className = 'overlay';
    o.id = id;
    o.innerHTML = '<div class="modal wfpro-modal' + (size === 'wide' ? ' wide' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
      '<div class="wfpro-top"><div class="wfpro-title"><div class="wfpro-mark" aria-hidden="true">P</div><div><h2>' + esc(title) + '</h2><p>' + esc(sub || '') + '</p></div></div><button type="button" class="icon-btn" data-pro-close aria-label="Close"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg></button></div>' +
      '<div class="wfpro-body" data-pro-body></div><div class="wfpro-foot" data-pro-foot><span class="wfpro-note">Everything stays in this browser.</span><span style="flex:1"></span><button type="button" class="btn" data-pro-close>Close</button></div></div>';
    document.body.appendChild(o);
    o.addEventListener('mousedown', function (ev) { if (ev.target === o) closeSheet(o); });
    o.addEventListener('click', function (ev) { if (ev.target.closest('[data-pro-close]')) closeSheet(o); });
    o.classList.add('open');
    return o;
  }
  function closeSheet(o) { if (o) o.classList.remove('open'); }

  function openPro(startTab) {
    if (!hasState()) { toastMsg('The studio is still starting'); return; }
    tab = startTab || tab || 'overview';
    if (panel) { closeSheet(panel); panel = null; }
    panel = makeSheet('wfProPanel', 'Publishing', 'Blog, storefront, forms, search, audits and a clean handoff. All local to this project.', 'wide');
    panel.querySelector('.wfpro-body').innerHTML = '<div class="wfpro-layout"><nav class="wfpro-nav" id="wfproNav"></nav><div class="wfpro-main" id="wfproMain"></div></div>';
    var foot = panel.querySelector('[data-pro-foot]');
    foot.innerHTML = '<button type="button" class="btn" id="wfproSaveNow">Save now</button><button type="button" class="btn" id="wfproShortcuts">Guide</button><span style="flex:1"></span><span class="wfpro-note">Local project · no account · no tracking</span><button type="button" class="btn" data-pro-close>Close</button>';
    foot.querySelector('#wfproSaveNow').addEventListener('click', function () { saveNow(); toastMsg('Project saved'); });
    foot.querySelector('#wfproShortcuts').addEventListener('click', function () { location.href = (typeof location !== 'undefined' && location.protocol === 'file:') ? 'guide.html' : 'guide'; });
    renderPanel();
  }

  function navCounts() {
    var posts = postItems();
    var drafts = posts.filter(function (p) { return !isPublished(p); }).length;
    var forms = formBlocks().length;
    var store = productBlocks().length;
    return { posts: posts.length, drafts: drafts, forms: forms, store: store };
  }
  function renderNav() {
    var nav = $('wfproNav');
    if (!nav) return;
    var c = navCounts();
    var items = [
      ['overview', 'Overview', ''], ['blog', 'Blog', c.posts ? String(c.posts) : ''], ['store', 'Store', c.store ? String(c.store) : ''],
      ['forms', 'Forms', c.forms ? String(c.forms) : ''], ['search', 'Search', ''], ['audit', 'Audit', ''], ['handoff', 'Handoff', '']
    ];
    nav.innerHTML = '<div class="wfpro-nav-label">Publishing</div>' + items.map(function (i) {
      return '<button type="button" class="wfpro-nav-btn' + (tab === i[0] ? ' on' : '') + '" data-pro-tab="' + i[0] + '"><span>' + esc(i[1]) + '</span>' + (i[2] ? '<small>' + esc(i[2]) + '</small>' : '') + '</button>';
    }).join('') + '<div class="wfpro-nav-help"><b>One home for the site after the design.</b><span>Write, sell, collect, check and hand over without leaving the project.</span></div>';
    nav.querySelectorAll('[data-pro-tab]').forEach(function (b) {
      b.addEventListener('click', function () { tab = b.getAttribute('data-pro-tab'); renderPanel(); });
    });
  }
  function renderPanel() {
    if (!panel) return;
    renderNav();
    var main = $('wfproMain');
    if (!main) return;
    if (tab === 'blog') renderBlog(main);
    else if (tab === 'store') renderStore(main);
    else if (tab === 'forms') renderForms(main);
    else if (tab === 'search') renderSearch(main);
    else if (tab === 'audit') renderAuditTab(main);
    else if (tab === 'handoff') renderHandoff(main);
    else renderOverview(main);
  }

  /* ---------- overview ---------- */

  function renderOverview(main) {
    var a = auditData();
    var posts = postItems();
    var recent = posts.slice(0, 3);
    main.innerHTML = '<div class="wfpro-hero"><div><div class="eyebrow" style="color:var(--accent-secondary)">Publishing</div><h1>The part after the design.</h1><p>Write articles, prepare a small store, configure forms, run a real audit and package a handoff. Every action edits this project locally.</p><div class="wfpro-actions"><button type="button" class="btn primary" data-pro-go="blog">Write a post</button><button type="button" class="btn" data-pro-go="store">Set up the store</button><button type="button" class="btn" data-pro-go="audit">Run the audit</button></div></div><div class="wfpro-hero-mark" aria-hidden="true"><span>Journal</span><span>Store</span><span>Audit</span><span>Handoff</span></div></div>' +
      '<div class="wfpro-stat-grid"><div><b>' + a.pages + '</b><span>Pages</span></div><div><b>' + a.blocks + '</b><span>Blocks</span></div><div><b>' + posts.length + '</b><span>Posts</span><small>' + a.drafts + ' drafts</small></div><div><b>' + a.forms + '</b><span>Forms</span><small>' + a.issues.labels.length + ' need an endpoint</small></div><div><b>' + (a.bytes / 1024).toFixed(0) + ' KB</b><span>Project data</span></div></div>' +
      '<div class="wfpro-two"><section class="wfpro-panel-card"><div class="wfpro-card-h"><h2>Recent writing</h2><button type="button" class="btn sm" data-pro-go="blog">Open blog</button></div>' +
      (recent.length ? '<div class="wfpro-post-list">' + recent.map(function (p) { return '<button type="button" class="wfpro-post-row" data-pro-post="' + esc(p.id) + '"><span class="wfpro-post-dot"></span><span class="wfpro-post-name"><b>' + esc(p.title || 'Untitled post') + '</b><small>' + esc(fmtDate(p.date)) + ' · ' + readingTime(p.body) + ' min read</small></span><em>' + esc(p.status || 'draft') + '</em></button>'; }).join('') + '</div>' : '<div class="wfpro-empty"><b>No posts yet.</b><span>A post is a page with a title, a date and a body. Start with one and rebuild the journal when you are ready.</span><button type="button" class="btn sm" data-pro-go="blog">Write the first post</button></div>') + '</section>' +
      '<section class="wfpro-panel-card"><div class="wfpro-card-h"><h2>What needs attention</h2><button type="button" class="btn sm" data-pro-go="audit">Full audit</button></div><div class="wfpro-attention">' +
      attentionRow(a.issues.title.length, 'pages have no title', 'audit') + attentionRow(a.issues.desc.length, 'pages have no description', 'audit') + attentionRow(a.issues.alt.length, 'images need a description', 'audit') + attentionRow(a.issues.broken.length, 'broken internal links', 'audit') + attentionRow(a.issues.labels.length, 'forms have no endpoint', 'forms') + '<div class="wfpro-attention-row good"><b>✓</b><span>No account, no telemetry and no AI generation in this project.</span></div></div></section></div>' +
      '<div class="wfpro-quick-grid"><button type="button" data-pro-go="search"><b>Site search</b><span>Add a local search block to a page.</span></button><button type="button" data-pro-go="handoff"><b>Publishing kit</b><span>RSS, sitemap, search index and handoff notes.</span></button><button type="button" data-pro-go="handoff"><b>Social image</b><span>Generate a 1200 by 630 share card.</span></button><button type="button" data-pro-go="forms"><b>Form logic</b><span>Required fields, success copy and endpoints.</span></button></div>';
    main.querySelectorAll('[data-pro-go]').forEach(function (b) { b.addEventListener('click', function () { tab = b.getAttribute('data-pro-go'); renderPanel(); }); });
    main.querySelectorAll('[data-pro-post]').forEach(function (b) { b.addEventListener('click', function () { currentPost = b.getAttribute('data-pro-post'); tab = 'blog'; renderPanel(); }); });
  }
  function attentionRow(n, label, target) {
    return '<button type="button" class="wfpro-attention-row ' + (n ? '' : 'good') + '" data-pro-go="' + esc(target) + '"><b>' + (n ? n : '✓') + '</b><span>' + esc(label) + '</span></button>';
  }

  /* ---------- blog ---------- */

  function renderBlog(main) {
    var cfg = proData().blog;
    var all = postItems();
    var shown = all.filter(function (p) { return postFilter === 'all' || (postFilter === 'draft' ? !isPublished(p) : isPublished(p)); });
    if (!currentPost && shown[0]) currentPost = shown[0].id;
    var post = shown.filter(function (p) { return p.id === currentPost; })[0] || null;
    if (!post && shown[0]) { post = shown[0]; currentPost = post.id; }
    main.innerHTML = '<div class="wfpro-blog-layout"><aside class="wfpro-blog-side"><div class="wfpro-side-head"><b>Journal</b><button type="button" class="btn sm" id="wfproNewPost">New post</button></div>' +
      '<div class="wfpro-seg"><button type="button" class="' + (postFilter === 'all' ? 'on' : '') + '" data-post-filter="all">All</button><button type="button" class="' + (postFilter === 'published' ? 'on' : '') + '" data-post-filter="published">Live</button><button type="button" class="' + (postFilter === 'draft' ? 'on' : '') + '" data-post-filter="draft">Drafts</button></div>' +
      '<div class="wfpro-post-list" id="wfproPostList">' + (shown.length ? shown.map(function (p) {
        return '<button type="button" class="wfpro-post-row' + (post && p.id === post.id ? ' on' : '') + '" data-post-pick="' + esc(p.id) + '"><span class="wfpro-post-dot ' + (isPublished(p) ? 'live' : '') + '"></span><span class="wfpro-post-name"><b>' + esc(p.title || 'Untitled post') + '</b><small>' + esc(fmtDate(p.date)) + ' · ' + (isPublished(p) ? 'Live' : 'Draft') + '</small></span></button>';
      }).join('') : '<div class="wfpro-empty small"><b>No posts in this view.</b><span>Change the filter or create a post.</span></div>') + '</div></aside><div class="wfpro-blog-main">' +
      (post ? blogEditor(post) : '<div class="wfpro-empty"><b>Write the first post.</b><span>A title, a date and a body are enough. Rebuild the journal to create the index and article pages.</span><button type="button" class="btn primary" id="wfproNewPost2">New post</button></div>') +
      '</div><aside class="wfpro-blog-preview"><div class="wfpro-side-head"><b>Preview</b><span class="tiny">' + esc(post ? readingTime(post.body) + ' min read' : '') + '</span></div><div class="wfpro-preview-card">' + (post ? '<div class="wfpro-preview-kicker">' + esc(fmtDate(post.date)) + '</div><h2>' + esc(post.title || 'Untitled post') + '</h2>' + (post.image ? '<img src="' + esc(post.image) + '" alt="">' : '') + '<div class="wfpro-preview-body">' + bodyHtml(post.body) + '</div>' : '<div class="wfpro-empty small"><b>No post selected.</b></div>') + '</div><div class="wfpro-preview-actions"><button type="button" class="btn sm" id="wfproRebuild">Rebuild blog</button><button type="button" class="btn sm" id="wfproRss">RSS</button></div><label class="fl" style="margin-top:14px">Journal title</label><input class="fin" id="wfproBlogTitle" value="' + esc(cfg.title || 'Journal') + '"><label class="fl" style="margin-top:9px">Intro</label><textarea class="fin" id="wfproBlogIntro" rows="3">' + esc(cfg.intro || '') + '</textarea><label class="fl" style="margin-top:9px">Site address for RSS</label><input class="fin" id="wfproBlogBase" placeholder="https://example.com" value="' + esc(cfg.baseUrl || '') + '"><p class="tiny" style="margin-top:6px;color:var(--mu)">RSS links need the address the site will live at.</p></aside></div>';
    main.querySelectorAll('[data-post-pick]').forEach(function (b) { b.addEventListener('click', function () { currentPost = b.getAttribute('data-post-pick'); renderBlog(main); }); });
    main.querySelectorAll('[data-post-filter]').forEach(function (b) { b.addEventListener('click', function () { postFilter = b.getAttribute('data-post-filter'); currentPost = ''; renderBlog(main); }); });
    var newBtn = main.querySelector('#wfproNewPost') || main.querySelector('#wfproNewPost2');
    if (newBtn) newBtn.addEventListener('click', newPost);
    var rebuild = main.querySelector('#wfproRebuild');
    if (rebuild) rebuild.addEventListener('click', function () { rebuildBlog({}, null); });
    var rss = main.querySelector('#wfproRss');
    if (rss) rss.addEventListener('click', function () { downloadText('rss.xml', rssXml(siteBase()), 'application/rss+xml'); });
    ['wfproBlogTitle', 'wfproBlogIntro', 'wfproBlogBase'].forEach(function (id) {
      var input = main.querySelector('#' + id);
      if (!input) return;
      input.addEventListener('input', function () {
        if (id === 'wfproBlogTitle') cfg.title = input.value;
        if (id === 'wfproBlogIntro') cfg.intro = input.value;
        if (id === 'wfproBlogBase') cfg.baseUrl = input.value;
        saveSoon();
      });
    });
    if (post) bindBlogEditor(main, post);
  }

  function blogEditor(post) {
    ensurePostFields(post);
    return '<div class="wfpro-editor-head"><div><div class="wfpro-editor-kicker">' + (isPublished(post) ? 'Live article' : 'Draft') + '</div><h2>' + esc(post.title || 'Untitled post') + '</h2></div><div class="wfpro-editor-actions"><button type="button" class="btn sm" id="wfproPostDelete">Delete</button><button type="button" class="btn sm " id="wfproPostToggle">' + (isPublished(post) ? 'Unpublish' : 'Publish') + '</button></div></div>' +
      '<div class="wfpro-form-grid"><div class="fg full"><label class="fl">Title</label><input class="fin" data-post-field="title" value="' + esc(post.title) + '" placeholder="A clear article title"></div>' +
      '<div class="fg"><label class="fl">Slug</label><input class="fin" data-post-field="slug" value="' + esc(post.slug) + '" placeholder="article-slug"></div>' +
      '<div class="fg"><label class="fl">Date</label><input class="fin" type="date" data-post-field="date" value="' + esc(post.date) + '"></div>' +
      '<div class="fg"><label class="fl">Author</label><input class="fin" data-post-field="author" value="' + esc(post.author) + '" placeholder="Your name"></div>' +
      '<div class="fg"><label class="fl">Tags</label><input class="fin" data-post-field="tags" value="' + esc(post.tags) + '" placeholder="Design, Process"></div>' +
      '<div class="fg full"><label class="fl">Excerpt</label><textarea class="fin" rows="2" data-post-field="excerpt" placeholder="One or two sentences that earn the click.">' + esc(post.excerpt) + '</textarea></div>' +
      '<div class="fg full"><label class="fl">Cover image address</label><input class="fin" data-post-field="image" value="' + esc(post.image) + '" placeholder="https://... or leave empty"></div>' +
      '<div class="fg full"><div class="wfpro-body-label"><label class="fl">Body</label><span class="tiny">Plain text or safe HTML. Blank lines become paragraphs.</span></div><textarea class="fin wfpro-body-input" rows="13" data-post-field="body" placeholder="Start with the first paragraph...">' + esc(post.body) + '</textarea></div></div>' +
      '<div class="wfpro-editor-note"><span>Reading time updates with the body. Publishing a post does not rebuild the site until you press Rebuild blog.</span><button type="button" class="btn sm" id="wfproPostPreview">Refresh preview</button></div>';
  }
  function bindBlogEditor(main, post) {
    main.querySelectorAll('[data-post-field]').forEach(function (input) {
      input.addEventListener('input', function () {
        var k = input.getAttribute('data-post-field');
        var prevAuto = slugify(post.title, 'post');
        post[k] = input.value;
        if (k === 'title') {
          if (!post.slug || post.slug === prevAuto) post.slug = txt(post.title).trim() ? slugify(post.title, 'post') : '';
          var slugInput = main.querySelector('[data-post-field="slug"]');
          if (slugInput && document.activeElement !== slugInput) slugInput.value = post.slug;
        }
        saveSoon();
        var title = main.querySelector('.wfpro-editor-head h2'); if (title) title.textContent = post.title || 'Untitled post';
        var prev = main.querySelector('.wfpro-preview-card h2'); if (prev) prev.textContent = post.title || 'Untitled post';
      });
      input.addEventListener('change', function () { ensurePostFields(post); saveNow(); });
    });
    var toggle = main.querySelector('#wfproPostToggle');
    if (toggle) toggle.addEventListener('click', function () {
      post.status = isPublished(post) ? 'draft' : 'published';
      saveNow(); renderBlog(main); toastMsg(post.status === 'published' ? 'Post published' : 'Post moved to drafts');
    });
    var del = main.querySelector('#wfproPostDelete');
    if (del) del.addEventListener('click', function () {
      confirmAction({ title: 'Delete this post?', msg: '“' + (post.title || 'Untitled') + '” is removed from the posts collection. Generated article pages stay until the journal is rebuilt.', ok: 'Delete post' }, function () {
        var c = postsCollection(true); c.items = c.items.filter(function (p) { return p.id !== post.id; });
        currentPost = ''; saveNow(); renderPanel(); toastMsg('Post deleted');
      });
    });
    var prev = main.querySelector('#wfproPostPreview');
    if (prev) prev.addEventListener('click', function () { renderBlog(main); });
  }
  function newPost() {
    var c = postsCollection(true);
    var p = ensurePostFields({ id: 'post-' + safeId(), title: '', slug: '', date: nowDate(), excerpt: '', body: '', image: '', tags: '', author: '', status: 'draft' });
    c.items.push(p); currentPost = p.id; postFilter = 'all';
    saveNow(); renderPanel();
    setTimeout(function () { var i = document.querySelector('[data-post-field="title"]'); if (i) i.focus(); }, 80);
  }

  /* ---------- store ---------- */

  function storeProducts() {
    var s = storeSettings();
    storeCsv = s.csv || '';
    return txt(storeCsv).trim() ? productsFromCsv(storeCsv) : [];
  }
  function renderStore(main) {
    var s = storeSettings();
    var products = storeProducts();
    if (!products.length) products = productsFromBlocks();
    main.innerHTML = '<div class="wfpro-page-head"><div><div class="eyebrow" style="color:var(--accent-secondary)">Storefront</div><h1>Sell without a fake checkout.</h1><p>Prepare the catalogue, product schema and a checkout handoff. Payments stay with the provider you choose.</p></div><span class="wfpro-badge">' + esc(s.currency || 'GBP') + '</span></div>' +
      '<div class="wfpro-two"><section class="wfpro-panel-card"><div class="wfpro-card-h"><h2>Store settings</h2></div><div class="wfpro-form-grid"><div class="fg"><label class="fl">Currency</label><select class="fin" id="wfproCurrency">' + options(s.currency, [['GBP', 'GBP, pound'], ['USD', 'USD, dollar'], ['EUR', 'EUR, euro'], ['CAD', 'CAD, Canadian dollar'], ['AUD', 'AUD, Australian dollar']]) + '</select></div><div class="fg"><label class="fl">Checkout address</label><input class="fin" id="wfproCheckout" value="' + esc(s.checkout) + '" placeholder="https://buy.stripe.com/..."></div><div class="fg full"><label class="fl">Shipping note</label><input class="fin" id="wfproShipping" value="' + esc(s.shipping) + '" placeholder="Ships in 2 to 3 working days"></div><div class="fg full"><label class="fl">Returns note</label><input class="fin" id="wfproReturns" value="' + esc(s.returns) + '" placeholder="30 day returns on unused items"></div></div><p class="wfpro-callout">The checkout address should be a payment link or hosted checkout from a provider. This studio does not process payments, hold stock or store orders. When the backend is on in Settings, Backend, the cart uses the backend instead of this address.</p></section>' +
      '<section class="wfpro-panel-card"><div class="wfpro-card-h"><h2>Product schema</h2></div><p class="tiny" style="line-height:1.7;color:var(--mu)">Generate valid Product and Offer JSON-LD from the rows below and add it to the site head. Search engines can then read names, prices and availability.</p><div class="wfpro-schema-preview">' + (products.length ? '<b>' + products.length + ' products ready</b><span>' + esc(products.slice(0, 3).map(function (p) { return p.name; }).join(', ')) + (products.length > 3 ? ' and more' : '') + '</span>' : '<b>No products yet</b><span>Paste a CSV or load an existing product block.</span>') + '</div><div class="wfpro-actions"><button type="button" class="btn sm" id="wfproSchema" ' + (products.length ? '' : 'disabled') + '>Add schema to head</button><button type="button" class="btn sm" id="wfproSchemaJson" ' + (products.length ? '' : 'disabled') + '>Download JSON</button></div></section></div>' +
      '<section class="wfpro-panel-card" style="margin-top:14px"><div class="wfpro-card-h"><h2>Product catalogue</h2><span class="tiny">CSV: name, price, description, image, url, sku</span></div><textarea class="fin wfpro-csv" id="wfproCsv" rows="8" spellcheck="false" placeholder="name,price,description,image,url,sku\nCanvas tote,38,Washed cotton,,,">' + esc(storeCsv) + '</textarea><div class="wfpro-actions"><button type="button" class="btn" id="wfproCsvPreview">Preview rows</button><button type="button" class="btn primary" id="wfproInsertGrid" ' + (products.length ? '' : 'disabled') + '>Insert product grid</button><button type="button" class="btn" id="wfproCsvExport">Export CSV</button><button type="button" class="btn" id="wfproCsvLoad">Load from product blocks</button></div>' +
      (products.length ? '<div class="wfpro-table-wrap" style="margin-top:12px"><table class="wfpro-table"><thead><tr><th>Product</th><th>Price</th><th>Image</th><th>Checkout</th></tr></thead><tbody>' + products.map(function (p) { return '<tr><td><b>' + esc(p.name) + '</b>' + (p.description ? '<small>' + esc(p.description) + '</small>' : '') + '</td><td>' + esc(p.price) + '</td><td>' + (p.image ? 'yes' : '—') + '</td><td>' + (p.url || s.checkout ? 'set' : 'not set') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '') + '</section>';
    var ids = ['wfproCurrency', 'wfproCheckout', 'wfproShipping', 'wfproReturns'];
    ids.forEach(function (id) {
      var input = main.querySelector('#' + id); if (!input) return;
      input.addEventListener('change', function () {
        if (id === 'wfproCurrency') s.currency = input.value;
        if (id === 'wfproCheckout') s.checkout = input.value.trim();
        if (id === 'wfproShipping') s.shipping = input.value;
        if (id === 'wfproReturns') s.returns = input.value;
        saveSoon(); toastMsg('Store settings saved');
      });
    });
    var csv = main.querySelector('#wfproCsv');
    if (csv) csv.addEventListener('input', function () { storeCsv = csv.value; s.csv = storeCsv; saveSoon(); });
    var preview = main.querySelector('#wfproCsvPreview');
    if (preview) preview.addEventListener('click', function () { storeCsv = csv ? csv.value : (s.csv || ''); s.csv = storeCsv; var count = productsFromCsv(storeCsv).length; renderStore(main); toastMsg(count + ' product rows read'); });
    var insert = main.querySelector('#wfproInsertGrid');
    if (insert) insert.addEventListener('click', function () { insertProductGrid(products); });
    var exp = main.querySelector('#wfproCsvExport');
    if (exp) exp.addEventListener('click', function () {
      var rows = [['name', 'price', 'description', 'image', 'url', 'sku']].concat(products.map(function (p) { return [p.name, p.price, p.description, p.image, p.url, p.sku]; }));
      downloadText('products.csv', rows.map(function (r) { return r.map(csvEsc).join(','); }).join('\n'), 'text/csv');
    });
    var load = main.querySelector('#wfproCsvLoad');
    if (load) load.addEventListener('click', function () {
      var list = productsFromBlocks();
      if (!list.length) { toastMsg('No product blocks on this site'); return; }
      storeCsv = 'name,price,description,image,url,sku\n' + list.map(function (p) { return [p.name, p.price, p.description || '', p.image || '', p.url || '', p.sku || ''].map(csvEsc).join(','); }).join('\n');
      s.csv = storeCsv;
      saveNow();
      renderStore(main); toastMsg('Loaded ' + list.length + ' products');
    });
    var schema = main.querySelector('#wfproSchema');
    if (schema) schema.addEventListener('click', function () { addProductSchema(products); });
    var sj = main.querySelector('#wfproSchemaJson');
    if (sj) sj.addEventListener('click', function () { downloadText('product-schema.json', JSON.stringify(productSchema(products), null, 2), 'application/json'); });
  }

  /* ---------- forms ---------- */

  function renderForms(main) {
    var forms = formBlocks();
    main.innerHTML = '<div class="wfpro-page-head"><div><div class="eyebrow" style="color:var(--accent-secondary)">Forms</div><h1>Make a form behave.</h1><p>Set a destination, required fields, success copy and a bot trap. A form with no endpoint stays a visual mockup.</p></div><span class="wfpro-badge">' + forms.length + ' forms</span></div>' +
      (forms.length ? '<div class="wfpro-form-list">' + forms.map(function (x, i) {
        var s = formSettings(x.el);
        return '<section class="wfpro-form-card" data-form-index="' + i + '"><div class="wfpro-card-h"><div><b>' + esc(x.el.name || x.el.type) + '</b><span class="tiny">' + esc(x.page.name) + '</span></div><span class="wfpro-state">' + (s.endpoint ? 'Endpoint set' : 'No endpoint') + '</span></div>' +
          '<div class="wfpro-form-grid"><div class="fg full"><label class="fl">Endpoint</label><input class="fin" data-form-field="endpoint" value="' + esc(s.endpoint) + '" placeholder="https://formservice.example/your-form"></div><div class="fg"><label class="fl">Method</label><select class="fin" data-form-field="method">' + options(s.method, [['post', 'POST'], ['get', 'GET']]) + '</select></div><div class="fg"><label class="fl">Submit label</label><input class="fin" data-form-field="submitLabel" value="' + esc(s.submitLabel) + '"></div><div class="fg full"><label class="fl">Success message</label><input class="fin" data-form-field="success" value="' + esc(s.success) + '"></div><div class="fg"><label class="wfpro-check"><input type="checkbox" data-form-field="required"' + (s.required ? ' checked' : '') + '> Required fields</label></div><div class="fg"><label class="wfpro-check"><input type="checkbox" data-form-field="honeypot"' + (s.honeypot ? ' checked' : '') + '> Hidden bot trap</label></div></div></section>';
      }).join('') + '</div>' : '<div class="wfpro-empty"><b>No form blocks on this site.</b><span>Add a contact, signup, booking or feedback form from the Insert panel, then return here.</span></div>') +
      '<div class="wfpro-callout" style="margin-top:14px">A static site cannot receive submissions by itself. Use a form service endpoint, or the form will only validate in the browser. The Studio tools form screen also lists every form for quick endpoint edits.</div>';
    forms.forEach(function (x, i) {
      var card = main.querySelector('[data-form-index="' + i + '"]'); if (!card) return;
      var s = formSettings(x.el);
      card.querySelectorAll('[data-form-field]').forEach(function (input) {
        input.addEventListener('change', function () {
          var k = input.getAttribute('data-form-field');
          if (k === 'required' || k === 'honeypot') s[k] = input.checked; else s[k] = input.value;
          setFormSettings(x.el, s); saveSoon();
          var stateEl = card.querySelector('.wfpro-state'); if (stateEl) stateEl.textContent = s.endpoint ? 'Endpoint set' : 'No endpoint';
          toastMsg('Form settings saved');
        });
      });
    });
  }

  /* ---------- search ---------- */

  function renderSearch(main) {
    ensureSearchBlock();
    var hits = pages().filter(function (p) { return (p.els || []).some(function (e) { return /search/i.test(e.type || '') || /data-wf-search/.test(txt(e.html)); }); });
    main.innerHTML = '<div class="wfpro-page-head"><div><div class="eyebrow" style="color:var(--accent-secondary)">Search</div><h1>Let people find the page.</h1><p>A local search block for articles and pages. It works without a server; single-file exports search every page, separate page exports search the current page.</p></div><span class="wfpro-badge">' + (hits.length ? 'Installed' : 'Not installed') + '</span></div>' +
      '<div class="wfpro-two"><section class="wfpro-panel-card"><div class="wfpro-card-h"><h2>Search block</h2></div><p class="tiny" style="line-height:1.7;color:var(--mu)">The block includes a labelled input and a results list. It scans page headings, text and article bodies in the exported document. No search service, account or tracking.</p><div class="wfpro-actions"><button type="button" class="btn primary" id="wfproInsertSearch">Add search to this page</button><button type="button" class="btn" id="wfproSearchIndex">Download search index</button></div>' + (hits.length ? '<p class="wfpro-ok" style="margin-top:12px">Search is already on: ' + esc(hits.map(function (p) { return p.name; }).join(', ')) + '.</p>' : '') + '</section>' +
      '<section class="wfpro-panel-card"><div class="wfpro-card-h"><h2>What is indexed</h2><span class="tiny">' + (searchIndex().length / 1024).toFixed(1) + ' KB</span></div><div class="wfpro-index-list">' + pages().map(function (p) { return '<div class="wfpro-index-row"><b>' + esc(p.title || p.name) + '</b><code>' + (p === pages()[0] ? '/' : esc(p.slug)) + '</code><span>' + (p.els || []).length + ' blocks</span></div>'; }).join('') + '</div></section></div>';
    var add = main.querySelector('#wfproInsertSearch');
    if (add) add.addEventListener('click', function () { insertSearch(); renderSearch(main); });
    var idx = main.querySelector('#wfproSearchIndex');
    if (idx) idx.addEventListener('click', function () { downloadText('search-index.json', searchIndex(), 'application/json'); });
  }

  /* ---------- audit and handoff tabs ---------- */

  function renderAuditTab(main) {
    var a = auditData();
    main.innerHTML = '<div class="wfpro-page-head"><div><div class="eyebrow" style="color:var(--accent-secondary)">Audit</div><h1>Know what needs work.</h1><p>SEO, accessibility, links, forms, performance and content in one local report. No score is invented; every line points at a page or block.</p></div><button type="button" class="btn primary" id="wfproRunAudit">Run full audit</button></div>' +
      '<div class="wfpro-stat-grid"><div><b>' + a.issues.title.length + '</b><span>Missing titles</span></div><div><b>' + a.issues.desc.length + '</b><span>Missing descriptions</span></div><div><b>' + a.issues.alt.length + '</b><span>Images without alt</span></div><div><b>' + a.issues.broken.length + '</b><span>Broken links</span></div><div><b>' + a.issues.labels.length + '</b><span>Forms without endpoint</span></div><div><b>' + (a.bytes / 1024).toFixed(0) + ' KB</b><span>Project data</span></div></div>' +
      '<div class="wfpro-two"><section class="wfpro-panel-card"><div class="wfpro-card-h"><h2>Fast checks</h2></div><div class="wfpro-attention">' + attentionRow(a.issues.title.length, 'browser titles', 'audit') + attentionRow(a.issues.desc.length, 'page descriptions', 'audit') + attentionRow(a.issues.alt.length, 'image descriptions', 'audit') + attentionRow(a.issues.heading.length, 'heading order', 'audit') + attentionRow(a.issues.duplicates.length, 'duplicate content', 'audit') + '</div></section><section class="wfpro-panel-card"><div class="wfpro-card-h"><h2>Performance</h2></div><div class="wfpro-index-list"><div class="wfpro-index-row"><b>Project data</b><code>' + (a.bytes / 1024).toFixed(1) + ' KB</code><span>before export</span></div><div class="wfpro-index-row"><b>Images</b><code>' + a.images + '</code><span>' + a.remote + ' remote</span></div><div class="wfpro-index-row"><b>Inline scripts</b><code>' + a.scripts + '</code><span>inside blocks</span></div><div class="wfpro-index-row"><b>Images above ' + a.imageLimitKb + ' KB</b><code>' + a.issues.heavyImages.length + '</code><span>size limit</span></div><div class="wfpro-index-row"><b>Words</b><code>' + a.words + '</code><span>across the site</span></div></div><button type="button" class="btn sm" id="wfproAuditDownload" style="margin-top:12px">Download audit</button></section></div>';
    var run = main.querySelector('#wfproRunAudit'); if (run) run.addEventListener('click', openAudit);
    var dl = main.querySelector('#wfproAuditDownload'); if (dl) dl.addEventListener('click', function () { downloadText('site-audit.md', auditMarkdown(a), 'text/markdown'); });
    main.querySelectorAll('[data-pro-go]').forEach(function (b) { b.addEventListener('click', function () { tab = b.getAttribute('data-pro-go'); renderPanel(); }); });
  }

  function renderHandoff(main) {
    var a = auditData();
    main.innerHTML = '<div class="wfpro-page-head"><div><div class="eyebrow" style="color:var(--accent-secondary)">Handoff</div><h1>Leave something maintainable.</h1><p>Package the site, the notes and the search files. The zip contains no secrets and no build step.</p></div><span class="wfpro-badge">' + a.pages + ' pages</span></div>' +
      '<div class="wfpro-quick-grid handoff"><button type="button" id="wfproKit"><b>Publishing kit</b><span>RSS, sitemap, search index, redirects, headers and handoff notes as a zip.</span></button><button type="button" id="wfproHandoffHtml"><b>Read-only site</b><span>Download the routed site as a single handoff HTML file.</span></button><button type="button" id="wfproHandoffMd"><b>Handoff notes</b><span>A Markdown summary of pages, editing and publishing.</span></button><button type="button" id="wfproOg"><b>Social card</b><span>Generate a 1200 by 630 PNG from the project name.</span></button></div>' +
      '<div class="wfpro-two" style="margin-top:14px"><section class="wfpro-panel-card"><div class="wfpro-card-h"><h2>Starter legal pages</h2></div><p class="tiny" style="line-height:1.7;color:var(--mu)">Create editable starter pages. They are a prompt for the real wording, not legal advice.</p><div class="wfpro-actions"><button type="button" class="btn sm" data-legal="privacy">Privacy</button><button type="button" class="btn sm" data-legal="terms">Terms</button><button type="button" class="btn sm" data-legal="accessibility">Accessibility</button></div></section><section class="wfpro-panel-card"><div class="wfpro-card-h"><h2>Publishing files</h2></div><div class="wfpro-index-list"><button type="button" class="wfpro-file-row" id="wfproRss2"><b>rss.xml</b><span>Feed for the blog</span></button><button type="button" class="wfpro-file-row" id="wfproSitemap"><b>sitemap.xml</b><span>Every page, clean URLs</span></button><button type="button" class="wfpro-file-row" id="wfproRedirects"><b>_redirects</b><span>Clean URL rules for static hosts</span></button><button type="button" class="wfpro-file-row" id="wfproHeaders"><b>_headers</b><span>Security headers</span></button></div></section></div>';
    var kit = main.querySelector('#wfproKit'); if (kit) kit.addEventListener('click', publishKit);
    var html = main.querySelector('#wfproHandoffHtml'); if (html) html.addEventListener('click', function () {
      try {
        if (typeof window.wfExportSingleHtml === 'function') {
          window.wfExportSingleHtml().then(function (out) {
            downloadText('handoff.html', out.html, 'text/html');
            if (out.note && typeof window.showSaveTip === 'function') window.showSaveTip(out.note);
          }).catch(function () { toastMsg('Build the site first'); });
          return;
        }
        downloadText('handoff.html', buildHtml(), 'text/html');
      } catch (e) { toastMsg('Build the site first'); }
    });
    var md = main.querySelector('#wfproHandoffMd'); if (md) md.addEventListener('click', function () { downloadText('HANDOFF.md', handoffMarkdown(), 'text/markdown'); });
    var og = main.querySelector('#wfproOg'); if (og) og.addEventListener('click', makeOgImage);
    main.querySelectorAll('[data-legal]').forEach(function (b) { b.addEventListener('click', function () { legalPage(b.getAttribute('data-legal')); }); });
    var rss = main.querySelector('#wfproRss2'); if (rss) rss.addEventListener('click', function () { downloadText('rss.xml', rssXml(siteBase()), 'application/rss+xml'); });
    var sm = main.querySelector('#wfproSitemap'); if (sm) sm.addEventListener('click', function () { downloadText('sitemap.xml', sitemapIndex(), 'application/xml'); });
    var rd = main.querySelector('#wfproRedirects'); if (rd) rd.addEventListener('click', function () { downloadText('_redirects', redirectsText()); });
    var hd = main.querySelector('#wfproHeaders'); if (hd) hd.addEventListener('click', function () { downloadText('_headers', headersText()); });
  }

  /* ---------- styles ---------- */

  function injectCSS() {
    if ($('wfpro-css')) return;
    var style = document.createElement('style');
    style.id = 'wfpro-css';
    style.textContent = [
      '#wfProPanel .wfpro-modal,.wfpro-modal{max-width:1120px;height:min(88vh,840px);display:flex;flex-direction:column;overflow:hidden;padding:0}',
      '#wfProPanel .wfpro-modal.wide,.wfpro-modal.wide{max-width:1120px}',
      '.wfpro-top{display:flex;align-items:flex-start;gap:12px;padding:18px 20px 14px;border-bottom:1px solid var(--line);background:var(--sf);flex-shrink:0}',
      '.wfpro-title{display:flex;align-items:flex-start;gap:11px;min-width:0}',
      '.wfpro-mark{width:36px;height:36px;border-radius:var(--radius-md);background:var(--primary);color:#fff;display:grid;place-items:center;font-family:var(--dp);font-weight:700;font-size:15px;flex-shrink:0}',
      '.wfpro-title h2{font-family:var(--dp);font-size:19px;font-weight:800;letter-spacing:-.025em;margin:0 0 2px}',
      '.wfpro-title p{font-size:12px;line-height:1.5;color:var(--mu);margin:0}',
      '.wfpro-top>.icon-btn{margin-left:auto;flex-shrink:0}',
      '.wfpro-body{flex:1;min-height:0;overflow:auto;background:var(--bg);padding:16px 18px 20px}',
      '.wfpro-foot{display:flex;align-items:center;gap:7px;padding:10px 18px;border-top:1px solid var(--line);background:var(--sf);flex-shrink:0;flex-wrap:wrap}',
      '.wfpro-note{font-size:12px;color:var(--li)}',
      '.wfpro-layout{display:grid;grid-template-columns:178px minmax(0,1fr);gap:16px;align-items:start}',
      '.wfpro-nav{position:sticky;top:0;display:flex;flex-direction:column;gap:2px}',
      '.wfpro-nav-label{font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--li);padding:3px 9px 6px}',
      '.wfpro-nav-btn{display:flex;align-items:center;justify-content:space-between;gap:8px;height:36px;padding:0 12px;border-radius:var(--radius-pill);font-size:13px;font-weight:500;color:var(--mu);text-align:left}',
      '.wfpro-nav-btn:hover{background:var(--active-item);color:var(--text)}',
      '.wfpro-nav-btn.on{background:var(--info-bg);color:var(--link);font-weight:600}',
      '.wfpro-nav-btn small{font-family:var(--mo);font-size:11px;font-weight:500;opacity:.7}',
      '.wfpro-nav-help{margin-top:12px;padding:12px;border:1px solid var(--line);border-radius:var(--radius-md);background:var(--sf)}',
      '.wfpro-nav-help b{display:block;font-size:12px;line-height:1.45;margin-bottom:4px}',
      '.wfpro-nav-help span{display:block;font-size:12px;line-height:1.55;color:var(--mu)}',
      '.wfpro-main{min-width:0}',
      '.wfpro-hero{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(250px,.8fr);gap:22px;padding:24px 26px;border:1px solid var(--line);border-radius:12px;background:var(--card-bg);margin-bottom:14px}',
      '.wfpro-hero h1{font-family:var(--dp);font-size:31px;font-weight:800;letter-spacing:-.04em;line-height:1.08;margin:5px 0 8px}',
      '.wfpro-hero p{font-size:12px;line-height:1.7;color:var(--mu);max-width:520px}',
      '.wfpro-actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:13px}',
      '.wfpro-hero-mark{display:grid;grid-template-columns:1fr 1fr;gap:6px;align-content:center}',
      '.wfpro-hero-mark span{padding:11px 10px;border:1px solid var(--line);border-radius:8px;background:var(--card-bg);font-family:var(--mo);font-size:11px;color:var(--mu);text-align:center;letter-spacing:.04em}',
      '.wfpro-stat-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:1px;border:1px solid var(--line);border-radius:10px;overflow:hidden;background:var(--line);margin-bottom:14px}',
      '.wfpro-stat-grid>div{background:var(--card-bg);padding:12px 13px;display:flex;flex-direction:column;gap:1px;min-width:0}',
      '.wfpro-stat-grid b{font-family:var(--dp);font-size:20px;font-weight:800;letter-spacing:-.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.wfpro-stat-grid span{font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--li)}',
      '.wfpro-stat-grid small{font-size:11px;color:var(--mu);margin-top:2px}',
      '.wfpro-two{display:grid;grid-template-columns:1fr 1fr;gap:14px}',
      '.wfpro-panel-card{border:1px solid var(--line);border-radius:10px;background:var(--card-bg);padding:14px 15px;min-width:0}',
      '.wfpro-card-h{display:flex;align-items:center;gap:9px;justify-content:space-between;margin-bottom:10px;min-width:0}',
      '.wfpro-card-h h2{font-family:var(--dp);font-size:15px;font-weight:800;letter-spacing:-.02em;margin:0}',
      '.wfpro-card-h b{font-size:12px}',
      '.wfpro-card-h span{display:block;font-size:12px;color:var(--mu)}',
      '.wfpro-card-h>div{min-width:0}',
      '.wfpro-actions{display:flex;gap:6px;flex-wrap:wrap}',
      '.wfpro-empty{display:flex;flex-direction:column;align-items:flex-start;gap:5px;padding:20px 16px;border:1px dashed var(--line2);border-radius:9px;background:var(--sf2)}',
      '.wfpro-empty.small{padding:14px 11px}',
      '.wfpro-empty b{font-size:12px}',
      '.wfpro-empty span{font-size:12px;line-height:1.6;color:var(--mu);max-width:440px}',
      '.wfpro-empty .btn{margin-top:5px}',
      '.wfpro-post-list{display:flex;flex-direction:column;gap:2px}',
      '.wfpro-post-row{display:flex;align-items:center;gap:8px;padding:8px 7px;border-radius:6px;border:1px solid transparent;text-align:left;width:100%}',
      '.wfpro-post-row:hover{background:var(--sf2)}',
      '.wfpro-post-row.on{background:var(--acs);border-color:var(--ab)}',
      '.wfpro-post-dot{width:6px;height:6px;border-radius:50%;background:var(--line2);flex-shrink:0}',
      '.wfpro-post-dot.live{background:var(--ac)}',
      '.wfpro-post-name{display:flex;flex-direction:column;gap:1px;min-width:0;flex:1}',
      '.wfpro-post-name b{font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.wfpro-post-name small{font-size:11px;color:var(--li)}',
      '.wfpro-post-row em{font-style:normal;font-family:var(--mo);font-size:10px;text-transform:uppercase;color:var(--li)}',
      '.wfpro-attention{display:flex;flex-direction:column;gap:1px;border:1px solid var(--line);border-radius:8px;overflow:hidden}',
      '.wfpro-attention-row{display:flex;align-items:center;gap:9px;padding:8px 10px;background:var(--card-bg);text-align:left;width:100%;border:0;border-bottom:1px solid var(--line);font-size:12px;color:var(--mu)}',
      '.wfpro-attention-row:last-child{border-bottom:0}',
      '.wfpro-attention-row:hover{background:var(--sf2);color:var(--ink)}',
      '.wfpro-attention-row b{width:22px;height:22px;border-radius:5px;background:var(--warns);color:var(--warn);display:grid;place-items:center;font-family:var(--mo);font-size:12px;flex-shrink:0}',
      '.wfpro-attention-row.good b{background:var(--info-bg);color:var(--link)}',
      '.wfpro-attention-row.good{cursor:default}',
      '.wfpro-quick-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:14px}',
      '.wfpro-quick-grid button{display:flex;flex-direction:column;gap:3px;text-align:left;padding:12px 13px;border:1px solid var(--line);border-radius:8px;background:var(--card-bg)}',
      '.wfpro-quick-grid button:hover{border-color:var(--ab);background:var(--acs)}',
      '.wfpro-quick-grid b{font-size:12px}',
      '.wfpro-quick-grid span{font-size:12px;line-height:1.55;color:var(--mu)}',
      '.wfpro-quick-grid.handoff{grid-template-columns:1fr 1fr;margin-top:0}',
      '.wfpro-quick-grid.handoff button{padding:15px 16px}',
      '.wfpro-quick-grid.handoff b{font-size:13px}',
      '.wfpro-blog-layout{display:grid;grid-template-columns:210px minmax(0,1fr) 260px;gap:14px;align-items:start}',
      '.wfpro-blog-side,.wfpro-blog-preview{min-width:0}',
      '.wfpro-blog-side{border:1px solid var(--line);border-radius:9px;background:var(--card-bg);padding:11px;position:sticky;top:0}',
      '.wfpro-blog-preview{border:1px solid var(--line);border-radius:9px;background:var(--card-bg);padding:12px;position:sticky;top:0;max-height:calc(88vh - 150px);overflow:auto}',
      '.wfpro-side-head{display:flex;align-items:center;gap:7px;justify-content:space-between;margin-bottom:8px}',
      '.wfpro-side-head b{font-size:12px}',
      '.wfpro-seg{display:flex;background:var(--sf2);border:1px solid var(--line);border-radius:6px;padding:2px;margin-bottom:8px}',
      '.wfpro-seg button{flex:1;height:24px;border-radius:4px;font-size:12px;font-weight:700;color:var(--mu)}',
      '.wfpro-seg button.on{background:var(--card-bg);color:var(--ink);box-shadow:var(--sh1)}',
      '.wfpro-blog-main{min-width:0}',
      '.wfpro-editor-head{display:flex;align-items:flex-start;gap:10px;justify-content:space-between;margin-bottom:12px}',
      '.wfpro-editor-kicker{font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--link);margin-bottom:3px}',
      '.wfpro-editor-head h2{font-family:var(--dp);font-size:22px;font-weight:800;letter-spacing:-.03em;line-height:1.1;margin:0}',
      '.wfpro-editor-actions{display:flex;gap:5px;flex-shrink:0}',
      '.wfpro-form-grid{display:grid;grid-template-columns:1fr 1fr;gap:9px}',
      '.wfpro-form-grid .full{grid-column:1/-1}',
      '.wfpro-form-grid .fg{display:flex;flex-direction:column;gap:3px;min-width:0}',
      '.wfpro-body-label{display:flex;align-items:center;justify-content:space-between;gap:8px}',
      '.wfpro-body-input{line-height:1.6!important;font-family:var(--mo)!important;font-size:12px!important}',
      '.wfpro-editor-note{display:flex;align-items:center;gap:8px;justify-content:space-between;margin-top:10px;font-size:12px;color:var(--mu);line-height:1.5}',
      '.wfpro-preview-card{border:1px solid var(--line);border-radius:8px;padding:11px;background:var(--sf);max-height:calc(88vh - 270px);overflow:auto}',
      '.wfpro-preview-card h2{font-family:var(--dp);font-size:19px;line-height:1.15;letter-spacing:-.02em;margin:3px 0 8px}',
      '.wfpro-preview-card img{width:100%;max-height:120px;object-fit:cover;border-radius:5px;margin-bottom:8px}',
      '.wfpro-preview-kicker{font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--li)}',
      '.wfpro-preview-body{font-size:12px;line-height:1.6;color:var(--ink2)}',
      '.wfpro-preview-body p{margin:0 0 8px}',
      '.wfpro-preview-body h2,.wfpro-preview-body h3{font-size:12px;margin:10px 0 4px}',
      '.wfpro-preview-body img{max-height:80px}',
      '.wfpro-preview-body blockquote{border-left:2px solid var(--ac);padding-left:8px;color:var(--mu);margin:8px 0}',
      '.wfpro-preview-actions{display:flex;gap:5px;margin-top:9px}',
      '.wfpro-preview-actions .btn{flex:1;justify-content:center}',
      '.wfpro-page-head{display:flex;align-items:flex-start;gap:14px;justify-content:space-between;margin:0 0 14px}',
      '.wfpro-page-head h1{font-family:var(--dp);font-size:29px;font-weight:800;letter-spacing:-.04em;line-height:1.08;margin:3px 0 6px}',
      '.wfpro-page-head p{font-size:12px;line-height:1.65;color:var(--mu);max-width:650px}',
      '.wfpro-badge{font-family:var(--mo);font-size:11px;border:1px solid transparent;background:var(--info-bg);color:var(--link);border-radius:var(--radius-pill);padding:4px 9px;white-space:nowrap;height:fit-content}',
      '.wfpro-form-list{display:flex;flex-direction:column;gap:11px}',
      '.wfpro-form-card{border:1px solid var(--line);border-radius:9px;background:var(--card-bg);padding:13px 14px}',
      '.wfpro-form-card .wfpro-card-h{margin-bottom:9px}',
      '.wfpro-state{font-family:var(--mo);font-size:11px;text-transform:uppercase;color:var(--li);border:1px solid var(--line);border-radius:4px;padding:3px 5px;white-space:nowrap}',
      '.wfpro-check{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--ink2);padding-top:8px}',
      '.wfpro-check input{width:13px;height:13px}',
      '.wfpro-callout{font-size:12px;line-height:1.65;color:var(--mu);padding:9px 10px;border:1px solid var(--line);border-radius:7px;background:var(--sf2);margin-top:10px}',
      '.wfpro-schema-preview{display:flex;flex-direction:column;gap:2px;border:1px solid var(--line);border-radius:7px;padding:9px 10px;background:var(--sf2);margin-bottom:9px}',
      '.wfpro-schema-preview b{font-size:12px}',
      '.wfpro-schema-preview span{font-size:12px;color:var(--mu)}',
      '.wfpro-csv{font-family:var(--mo)!important;font-size:12px!important;line-height:1.6!important;min-height:150px;resize:vertical}',
      '.wfpro-table-wrap{overflow:auto;border:1px solid var(--line);border-radius:8px}',
      '.wfpro-table{width:100%;border-collapse:collapse;font-size:12px}',
      '.wfpro-table th{text-align:left;font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:var(--li);padding:7px 8px;border-bottom:1px solid var(--line);background:var(--sf2)}',
      '.wfpro-table td{padding:7px 8px;border-bottom:1px solid var(--line);vertical-align:top}',
      '.wfpro-table tr:last-child td{border-bottom:0}',
      '.wfpro-table td small{display:block;font-size:11px;color:var(--mu);margin-top:2px}',
      '.wfpro-index-list{display:flex;flex-direction:column;gap:1px;border:1px solid var(--line);border-radius:7px;overflow:hidden}',
      '.wfpro-index-row,.wfpro-file-row{display:flex;align-items:center;gap:8px;padding:8px 9px;background:var(--card-bg);border:0;border-bottom:1px solid var(--line);text-align:left;width:100%}',
      '.wfpro-index-row:last-child,.wfpro-file-row:last-child{border-bottom:0}',
      '.wfpro-file-row:hover{background:var(--sf2)}',
      '.wfpro-index-row b,.wfpro-file-row b{font-size:12px;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.wfpro-index-row code{font-family:var(--mo);font-size:11px;color:var(--mu);background:var(--sf2);padding:2px 4px;border-radius:3px}',
      '.wfpro-index-row span,.wfpro-file-row span{font-size:11px;color:var(--li);white-space:nowrap}',
      '.wfpro-audit-grid{display:flex;flex-direction:column;gap:12px}',
      '.wfpro-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1px;background:var(--line);border:1px solid var(--line);border-radius:8px;overflow:hidden}',
      '.wfpro-kpis>div{background:var(--card-bg);padding:11px 12px;display:flex;flex-direction:column;gap:1px}',
      '.wfpro-kpis b{font-family:var(--dp);font-size:19px;font-weight:800}',
      '.wfpro-kpis span{font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:var(--li);font-weight:700}',
      '.wfpro-audit-block{border:1px solid var(--line);border-radius:9px;background:var(--card-bg);padding:12px 14px}',
      '.wfpro-audit-h{display:flex;align-items:center;gap:8px;justify-content:space-between;margin-bottom:7px}',
      '.wfpro-audit-h h3{font-size:12px;font-weight:800}',
      '.wfpro-audit-h span{font-family:var(--mo);font-size:11px;color:var(--mu);background:var(--sf2);border:1px solid var(--line);border-radius:15px;padding:1px 6px}',
      '.wfpro-list{display:flex;flex-direction:column;gap:0}',
      '.wfpro-list-row{font-size:12px;line-height:1.55;color:var(--ink2);padding:5px 0;border-bottom:1px solid var(--line)}',
      '.wfpro-list-row:last-child{border-bottom:0}',
      '.wfpro-list-row b{color:var(--ink)}',
      '.wfpro-ok{font-size:12px;color:var(--ok);line-height:1.6}',
      '.wfpro-rt-tools{display:flex;gap:4px;flex-wrap:wrap;margin-bottom:8px;padding-bottom:8px;border-bottom:1px solid var(--line)}',
      '.wfpro-rt{min-height:230px;border:1px solid var(--line);border-radius:8px;background:var(--card-bg);padding:14px;font-size:14px;line-height:1.7;outline:none}',
      '.wfpro-rt:focus{border-color:var(--ac);box-shadow:0 0 0 3px var(--acs)}',
      '.wfpro-rt mark{background:var(--warns,#fef3c7);padding:1px 3px;border-radius:2px}',
      '.wfpro-rt code{font-family:var(--mo);font-size:12px;background:var(--sf3);padding:2px 4px;border-radius:3px}',
      '.wfpro-rt a{color:var(--link);text-decoration:underline}',
      '.wfpro-rt-note{display:flex;gap:12px;justify-content:space-between;font-size:11px;color:var(--li);margin-top:7px;line-height:1.5}',
      '#wfProPanel .overlay{background:rgba(16,19,24,.46)}',
      '.wfpro-badge-note{font-size:11px;color:var(--li)}',
      '@media(max-width:1080px){.wfpro-blog-layout{grid-template-columns:190px minmax(0,1fr)}.wfpro-blog-preview{grid-column:1/-1;position:static;max-height:none}.wfpro-quick-grid{grid-template-columns:1fr 1fr}}',
      '@media(max-width:850px){.wfpro-layout{grid-template-columns:1fr}.wfpro-nav{position:static;display:grid;grid-template-columns:repeat(4,1fr)}.wfpro-nav-help{display:none}.wfpro-hero{grid-template-columns:1fr}.wfpro-hero-mark{display:none}.wfpro-stat-grid{grid-template-columns:1fr 1fr}.wfpro-two{grid-template-columns:1fr}.wfpro-blog-layout{grid-template-columns:1fr}.wfpro-form-grid{grid-template-columns:1fr}.wfpro-kpis{grid-template-columns:1fr 1fr}}'
    ].join('\n');
    document.head.appendChild(style);
  }

  /* ---------- launcher, palette and boot ---------- */

  function addLauncher() {
    if ($('wfProBtn')) return;
    var bar = $('stagebar');
    if (!bar) return;
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'wfProBtn'; b.className = 'btn sm';
    b.title = 'Publishing, blog, store and audit';
    b.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16M4 12h16M4 19h10"/><path d="M19 16l2 2-2 2"/></svg><span>Publishing</span>';
    var prev = $('toolsBtn') || $('previewBtn');
    if (prev && prev.parentNode === bar) bar.insertBefore(b, prev.nextSibling); else bar.appendChild(b);
    b.addEventListener('click', function () { openPro('overview'); });
  }
  function addActions() {
    try {
      if (typeof ACTIONS === 'undefined' || !Array.isArray(ACTIONS)) return;
      var add = function (l, r) {
        if (ACTIONS.some(function (a) { return a.l === l; })) return;
        ACTIONS.push({ g: 'Publishing', l: l, k: '', r: r });
      };
      add('Open publishing and blog', function () { openPro('overview'); });
      add('Write or edit a blog post', function () { openPro('blog'); });
      add('Rebuild the blog pages', function () { openPro('blog'); setTimeout(function () { var b = $('wfproRebuild'); if (b) b.click(); }, 120); });
      add('Store and product schema', function () { openPro('store'); });
      add('Form logic and endpoints', function () { openPro('forms'); });
      add('Add site search', function () { openPro('search'); });
      add('Run the publishing audit', function () { openPro('audit'); });
      add('Generate publishing kit', function () { publishKit(); });
      add('Generate a social share image', function () { makeOgImage(); });
      add('Rich text formatting', function () { openRichEditor(); });
    } catch (e) {}
  }
  function boot() {
    if (installed) return;
    installed = true;
    injectCSS();
    addLauncher();
    addActions();
    try { ensureSearchBlock(); } catch (e) {}
    if (!window.WFPro) installAPI();
  }
  function installAPI() {
    window.WFPro = {
      open: openPro,
      blog: { open: function () { openPro('blog'); }, rebuild: rebuildBlog, rss: function () { return rssXml(siteBase()); }, posts: postItems },
      store: { open: function () { openPro('store'); }, products: storeProducts, schema: productSchema },
      forms: { open: function () { openPro('forms'); }, blocks: formBlocks },
      search: { open: function () { openPro('search'); }, insert: insertSearch, index: searchIndex },
      audit: { open: openAudit, data: auditData, markdown: auditMarkdown },
      rich: openRichEditor,
      kit: publishKit,
      og: makeOgImage,
      legal: legalPage,
      version: '1.0.0'
    };
  }
  if (window.__wfReady) boot();
  else window.addEventListener('wf-ready', boot, { once: true });
  setTimeout(boot, 3000);

})();
