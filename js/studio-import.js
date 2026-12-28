/* WebForge Studio, import engine.
   Two jobs, both entirely local:
   1. Project files. Accepts this studio's project format and the older or
      wrapped variants people actually have, checks every field and rebuilds
      the pages so a bad value cannot break the editor.
   2. HTML files. Reads a whole page and turns each heading, paragraph, image,
      button, list, form, table and section in it into its own block on the
      canvas instead of dropping the body in as one opaque lump.
   Classic script, loaded after studio-tools.js. */
(function () {
  'use strict';

  var SD = window.StudioData;
  if (!SD) return;
  var REG = SD.REG, esc = SD.esc;
  function T(text, vars) { return window.WFi18n ? window.WFi18n.t(text, vars) : String(text == null ? '' : text); }

  var idSeq = 1;
  var BLOCK = { DIV: 1, SECTION: 1, ARTICLE: 1, HEADER: 1, FOOTER: 1, MAIN: 1, ASIDE: 1, NAV: 1, UL: 1, OL: 1, FORM: 1, TABLE: 1, FIGURE: 1, DL: 1, DETAILS: 1, VIDEO: 1, AUDIO: 1, IFRAME: 1, SVG: 1, CANVAS: 1, PICTURE: 1, H1: 1, H2: 1, H3: 1, H4: 1, H5: 1, H6: 1, P: 1, BLOCKQUOTE: 1, PRE: 1, ADDRESS: 1, TIME: 1, IMG: 1, A: 1, BUTTON: 1, HR: 1 };
  var LEAF_BLOCK = { UL: 1, OL: 1, FORM: 1, TABLE: 1, FIGURE: 1, DL: 1, DETAILS: 1, VIDEO: 1, AUDIO: 1, IFRAME: 1, SVG: 1, CANVAS: 1, PICTURE: 1 };
  var SKIP = { SCRIPT: 1, STYLE: 1, META: 1, LINK: 1, TITLE: 1, BASE: 1, TEMPLATE: 1, NOSCRIPT: 1, HEAD: 1 };

  function txt(v) { return String(v == null ? '' : v); }
  function num(v, fb) { var n = parseFloat(v); return isNaN(n) ? fb : n; }
  function short(v, n) { var s = txt(v).replace(/\s+/g, ' ').trim(); return s.length > (n || 46) ? s.slice(0, (n || 46) - 1) + '\u2026' : s; }
  function plain(html) { return txt(html).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim(); }
  function uniqName(base, seen) {
    var seed = String(base || 'page').toLowerCase().replace(/[^a-z0-9]+/g, '') || 'page';
    var name = seed, i = 2;
    while (seen[name]) name = seed + i++;
    seen[name] = 1;
    return name;
  }
  function freshEl(type) {
    var d = (isRegType(type) && REG[type].d) || {};
    if (typeof SD.elFromTemplate === 'function') return SD.elFromTemplate(type, {});
    return {
      id: '', type: type, x: 0, y: 0, w: d.w || 600, h: d.h === undefined ? 'auto' : d.h, zidx: 1,
      visible: true, locked: false, name: '', text: d.text || '', src: d.src || '', alt: d.alt || '', href: '',
      ph: d.ph || d.placeholder || '', ff: 'inherit', fs: d.fs || '', fw: d.fw || '', lh: '', ls: '', ta: d.ta || '',
      col: d.col || '', bg: d.bg || '', gr: d.gr || '', op: 100, br: d.br || '', bd: d.bd || '', bs: d.bs || '',
      pad: d.pad || '', mxw: '', ov: 'visible', tf: '', fi: '', tr: '', bm: '', an: '', css: '',
      fsi: false, tdu: false, tds: false
    };
  }

  /* ---------- safe value helpers ---------- */

  function isRegType(t) {
    return typeof t === 'string' && Object.prototype.hasOwnProperty.call(REG, t);
  }
  function isBadKey(k) { return k === '__proto__' || k === 'constructor' || k === 'prototype'; }
  function safeAssign(target, source) {
    if (!source || typeof source !== 'object') return target;
    Object.keys(source).forEach(function (k) {
      if (isBadKey(k)) return;
      target[k] = source[k];
    });
    return target;
  }
  function defaultMeta() {
    if (typeof freshMeta === 'function') return freshMeta();
    return { lang: 'en-GB', favicon: '', og: '', css: '', head: '', author: '', org: '', version: '', date: '', notes: '', sizing: 'stretch' };
  }
  function cleanMeta(raw) {
    var out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    Object.keys(raw).forEach(function (k) {
      if (isBadKey(k)) return;
      var v = raw[k];
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') out[k] = String(v);
    });
    return out;
  }
  function cleanTheme(raw) {
    var theme = SD.freshTheme();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return theme;
    Object.keys(raw).forEach(function (k) {
      if (isBadKey(k) || !Object.prototype.hasOwnProperty.call(theme, k)) return;
      var v = raw[k];
      if (k === 'width') { var w = Number(v); if (isFinite(w) && w >= 320 && w <= 4000) theme.width = Math.round(w); return; }
      if (k === 'radius' || k === 'btnR' || k === 'space') { var n = Number(v); if (isFinite(n) && n >= 0 && n <= 400) theme[k] = n; return; }
      if (k === 'tokens') {
        if (Array.isArray(v)) {
          theme.tokens = v.filter(function (t) {
            return t && typeof t === 'object' && !Array.isArray(t) && typeof t.name === 'string' && typeof t.value === 'string';
          }).slice(0, 200).map(function (t) { return { name: t.name.slice(0, 64), value: t.value.slice(0, 200) }; });
        }
        return;
      }
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') theme[k] = v;
    });
    if (!isFinite(Number(theme.width)) || Number(theme.width) <= 0) theme.width = 1280;
    return theme;
  }
  function cleanDevices(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return undefined;
    var out = {}, any = false;
    var t = SD.cleanDeviceBucket(obj.t || obj.tablet), m = SD.cleanDeviceBucket(obj.m || obj.mobile);
    if (t) { out.t = t; any = true; }
    if (m) { out.m = m; any = true; }
    return any ? out : undefined;
  }
  function safeMerge(base, source) { return safeAssign(Object.assign({}, base || {}), source); }

  /* ---------- project normalisation ---------- */

  function pairToObject(pair) {
    if (!Array.isArray(pair) || !pair.length) return null;
    var out = safeAssign({}, pair[1]);
    out.type = pair[0];
    return out;
  }

  function normaliseEl(raw, pageName, warnings) {
    if (!raw || typeof raw !== 'object') return null;
    if (Array.isArray(raw)) raw = pairToObject(raw);
    if (!raw) return null;
    var type = txt(raw.type);
    var hasMarkup = typeof raw.html === 'string' || typeof raw.text === 'string';
    if (!type || !isRegType(type)) {
      if (hasMarkup) {
        if (warnings && type) warnings.push('Block "' + type + '" is not in this build, kept as imported HTML.');
        type = 'rawHtml';
      } else return null;
    }
    var el = freshEl(type);
    safeAssign(el, raw);
    el.type = type;
    el.id = 'e' + (idSeq++);
    el.x = Math.max(0, Math.round(num(raw.x, 0)));
    el.y = Math.max(0, Math.round(num(raw.y, 0)));
    el.w = Math.min(20000, Math.max(40, Math.round(num(raw.w, (REG[type].d && REG[type].d.w) || 600))));
    if (raw.h === 'auto' || raw.h === '' || raw.h === null || raw.h === undefined) el.h = 'auto';
    else el.h = Math.max(16, Math.round(num(raw.h, 0)));
    el.zidx = Math.max(0, Math.round(num(raw.zidx, 1)));
    el.visible = raw.visible !== false;
    el.locked = !!raw.locked;
    if (raw.text !== undefined && raw.text !== null) el.text = txt(raw.text);
    if (raw.src !== undefined && raw.src !== null) el.src = txt(raw.src);
    if (raw.alt !== undefined && raw.alt !== null) el.alt = txt(raw.alt);
    if (raw.href !== undefined && raw.href !== null) el.href = txt(raw.href);
    if (type === 'rawHtml') {
      var markup = typeof raw.html === 'string' ? raw.html : txt(raw.text);
      if (!markup.trim()) return null;
      el.html = markup;
      el.text = txt(raw.text) || plain(markup);
    }
    if (!el.text && /^(h1|h2|h3|h4|h5|h6|p|lead|quote|display|button|link)$/.test(type) && !el.src) return null;
    if (type === 'img' && !el.src) return null;
    delete el.resp;
    delete el.rules;
    var resp = cleanDevices(raw.resp), rules = cleanDevices(raw.rules);
    if (resp) el.resp = resp;
    if (rules) el.rules = rules;
    el.name = txt(raw.name) || (REG[type].lb + (el.text ? ' \u00b7 ' + short(plain(el.text), 38) : ''));
    return el;
  }

  function normalisePage(raw, used, warnings, index) {
    if (!raw || typeof raw !== 'object') return null;
    var elsRaw = Array.isArray(raw.els) ? raw.els : (Array.isArray(raw.elements) ? raw.elements : []);
    var els = [];
    elsRaw.forEach(function (e) {
      var el = normaliseEl(e, raw.name, warnings);
      if (el) els.push(el);
    });
    var name = txt(raw.name || raw.title || ('Page ' + (index + 1))).trim() || ('Page ' + (index + 1));
    var slug = uniqName(raw.slug || name, used);
    return {
      id: 'p' + (idSeq++),
      name: name,
      slug: slug,
      title: txt(raw.title || name),
      desc: txt(raw.desc || raw.description || ''),
      css: txt(raw.css || ''),
      head: txt(raw.head || ''),
      els: els
    };
  }

  function unwrapProject(raw) {
    var seen = [];
    var src = raw;
    while (src && typeof src === 'object' && !Array.isArray(src)) {
      if (seen.indexOf(src) !== -1) break;
      seen.push(src);
      if (src.project && typeof src.project === 'object') { src = src.project; continue; }
      if (src.site && typeof src.site === 'object' && (src.site.pages || src.site.els)) { src = src.site; continue; }
      if (src.template && typeof src.template === 'object' && (src.template.pages || src.template.els)) { src = src.template; continue; }
      if (src.data && typeof src.data === 'object' && (src.data.pages || src.data.els) && !src.pages && !src.els) { src = src.data; continue; }
      break;
    }
    return src;
  }

  function normaliseProject(raw, opts) {
    opts = opts || {};
    var warnings = [];
    var src = unwrapProject(raw);
    if (Array.isArray(src)) {
      var first = src[0];
      var isProject = !!first && typeof first === 'object' && !Array.isArray(first) && !!(first.pages || first.els);
      var isPair = src.length === 2 && typeof src[0] === 'string' && (src[1] == null || (typeof src[1] === 'object' && !Array.isArray(src[1])));
      if (isProject) {
        if (src.length > 1) warnings.push('The file held ' + src.length + ' projects. The first one was imported.');
        src = first;
      } else if (isPair) {
        src = { name: opts.name || 'Imported website', els: [src] };
      } else {
        src = { name: opts.name || 'Imported website', els: src };
      }
    }
    if (!src || typeof src !== 'object') return { ok: false, error: 'That file does not contain a project.', warnings: warnings };
    if (typeof src.html === 'string' && !src.els && !src.pages) {
      var fromHtml = parseHtml(src.html, txt(src.name || opts.name || 'Imported website'), opts.html || {});
      if (!fromHtml || !fromHtml.ok) return { ok: false, error: (fromHtml && fromHtml.error) || 'That HTML could not be read.', warnings: warnings.concat((fromHtml && fromHtml.warnings) || []) };
      var htmlPage = fromHtml.page;
      var htmlWarnings = warnings.concat(fromHtml.warnings || []);
      return {
        ok: true,
        project: {
          name: txt(htmlPage.title || htmlPage.name || opts.name || 'Imported website').trim() || 'Imported website',
          pages: [htmlPage],
          pageId: htmlPage.id,
          theme: cleanTheme(null),
          meta: Object.assign(defaultMeta(), cleanMeta(fromHtml.meta || {})),
          collections: [],
          code: undefined,
          tags: [],
          folder: '',
          status: 'draft',
          components: []
        },
        stats: { pages: 1, elements: htmlPage.els.length, warnings: htmlWarnings }
      };
    }

    var name = txt(src.name || src.title || opts.name || 'Imported website').trim() || 'Imported website';
    var used = {};
    var pages = [];

    if (Array.isArray(src.pages) && src.pages.length) {
      src.pages.forEach(function (p, i) {
        var page = normalisePage(p, used, warnings, i);
        if (page) pages.push(page);
      });
    } else if (Array.isArray(src.els) || Array.isArray(src.page)) {
      var single = Array.isArray(src.page) ? { name: 'Home', els: src.page } : src;
      var one = normalisePage(safeMerge({ name: 'Home', slug: 'home', title: src.title || '' }, single), used, warnings, 0);
      if (one) pages.push(one);
    }

    if (!pages.length) return { ok: false, error: 'No pages or elements were found in that file.', warnings: warnings };

    var meta = Object.assign(defaultMeta(), cleanMeta(src.meta || {}));
    delete meta.title;
    delete meta.desc;
    var theme = cleanTheme(src.theme);
    var total = pages.reduce(function (n, p) { return n + p.els.length; }, 0);
    if (!total) warnings.push('The project has pages but no blocks. A blank page was kept so you can start again.');

    return {
      ok: true,
      project: {
        name: name,
        pages: pages,
        pageId: pages[0].id,
        theme: theme,
        meta: meta,
        collections: Array.isArray(src.collections) ? src.collections : [],
        code: (src.code && Array.isArray(src.code.files)) ? src.code : undefined,
        tags: Array.isArray(src.tags) ? src.tags : [],
        folder: txt(src.folder || ''),
        status: txt(src.status || 'draft'),
        components: Array.isArray(src.components) ? src.components : []
      },
      stats: { pages: pages.length, elements: total, warnings: warnings }
    };
  }

  /* ---------- HTML to blocks ---------- */

  function isScriptUrl(v) {
    return /^(?:javascript|vbscript):/i.test(txt(v).replace(/[\u0000-\u0020]+/g, ''));
  }
  function cleanScriptNode(s) {
    if (!s || !s.attributes) return s;
    Array.prototype.slice.call(s.attributes).forEach(function (a) {
      if (/^on/i.test(a.name)) s.removeAttribute(a.name);
      if (/^src$/i.test(a.name) && isScriptUrl(a.value)) s.removeAttribute(a.name);
    });
    return s;
  }
  function scriptHtml(s) {
    cleanScriptNode(s);
    if (!s.getAttribute('src') && !txt(s.textContent).trim()) return '';
    return s.outerHTML;
  }
  function sanitizeNode(root, keepScripts) {
    var all = root.querySelectorAll ? Array.prototype.slice.call(root.querySelectorAll('*')) : [];
    if (root.nodeType === 1) all.unshift(root);
    all.forEach(function (n) {
      Array.prototype.slice.call(n.attributes || []).forEach(function (a) {
        if (/^on/i.test(a.name)) n.removeAttribute(a.name);
        if (/^srcdoc$/i.test(a.name)) n.removeAttribute(a.name);
        if (/^(href|src|action|formaction)$/i.test(a.name) && isScriptUrl(a.value)) n.removeAttribute(a.name);
      });
      if (!keepScripts && (n.tagName === 'SCRIPT' || n.tagName === 'NOSCRIPT')) n.remove();
    });
  }

  function cssOf(node) {
    var css = txt(node.getAttribute && node.getAttribute('style')).trim();
    if (!css) return '';
    return css.replace(/expression\s*\(/gi, '').replace(/javascript\s*:/gi, '');
  }

  function widthOf(node, fallback) {
    var attr = num(node.getAttribute && node.getAttribute('width'), 0);
    if (attr > 0) return attr;
    var style = cssOf(node);
    var m = style.match(/(?:^|;)\s*width\s*:\s*(\d+(?:\.\d+)?)px/i);
    if (m) return Math.round(parseFloat(m[1]));
    return fallback;
  }

  function linkToBlock(node, out) {
    var tag = node.tagName.toLowerCase();
    var cls = txt(node.getAttribute && node.getAttribute('class')).toLowerCase();
    var isButton = tag === 'button' || /(^|\s)(btn|button|cta)(\s|$|-)/.test(cls) || node.getAttribute('role') === 'button';
    var href = txt(node.getAttribute('href'));
    var label = plain(node.innerHTML).slice(0, 90);
    if (!label && !node.querySelector('img')) return;
    out.push({ type: isButton ? 'button' : 'link', text: node.innerHTML.trim() || label, href: href || (isButton ? '#' : ''), name: (isButton ? 'Button' : 'Link') + (label ? ' \u00b7 ' + short(label, 34) : '') });
  }

  function makeImage(node, out) {
    var img = node.tagName === 'IMG' ? node : node.querySelector('img');
    if (!img) return false;
    var src = txt(img.getAttribute('src') || img.getAttribute('data-src') || img.getAttribute('data-lazy-src'));
    if (!src) return false;
    var alt = txt(img.getAttribute('alt'));
    var w = widthOf(img, 0) || widthOf(img.parentNode, 0) || 560;
    out.push({ type: /rounded|circle|avatar/i.test(txt(img.getAttribute('class'))) ? 'imgRounded' : 'img', src: src, alt: alt, w: Math.min(1180, Math.max(60, w)), name: 'Image' + (alt ? ' \u00b7 ' + short(alt, 34) : '') });
    var cap = node.tagName === 'FIGURE' ? node.querySelector('figcaption') : null;
    if (cap && plain(cap.textContent)) out.push({ type: 'caption', text: cap.innerHTML.trim(), name: 'Caption' });
    return true;
  }

  function listBlock(node, out) {
    var ordered = node.tagName === 'OL';
    var items = Array.prototype.slice.call(node.children).filter(function (c) { return c.tagName === 'LI'; });
    var hasLinks = items.some(function (li) { return li.querySelector('a') || li.querySelector('ul,ol'); });
    if (hasLinks) {
      out.push({ type: 'rawHtml', html: node.outerHTML, name: (ordered ? 'Numbered list' : 'List') + ' \u00b7 ' + items.length + ' items' });
      return;
    }
    var lines = items.map(function (li) { return plain(li.innerHTML); }).filter(Boolean);
    if (!lines.length) return;
    out.push({ type: ordered ? 'ol' : 'ul', text: lines.join('|'), name: (ordered ? 'Numbered list' : 'Bullet list') + ' \u00b7 ' + lines.length + ' items' });
  }

  function pushRaw(node, out, label) {
    var html = node.outerHTML;
    if (!plain(html) && !/<img|<iframe|<video|<svg|<input/i.test(html)) return;
    out.push({ type: 'rawHtml', html: html, w: widthOf(node, 900), name: label || (node.tagName.charAt(0) + node.tagName.slice(1).toLowerCase()) });
  }

  function walkChildren(node, out, opts, depth) {
    Array.prototype.slice.call(node.childNodes || []).forEach(function (c) {
      if (c.nodeType === 1) visit(c, out, opts, depth);
      else if (c.nodeType === 3) {
        var t = txt(c.textContent).replace(/\s+/g, ' ').trim();
        if (t) out.push({ type: 'p', text: esc(t), w: 640, name: 'Text \u00b7 ' + short(t, 40) });
      }
    });
  }

  function visit(node, out, opts, depth) {
    if (!node || node.nodeType !== 1) return;
    if (node.tagName === 'SCRIPT') {
      if (opts.keep) {
        var scriptMarkup = scriptHtml(node);
        if (scriptMarkup) out.push({ type: 'rawHtml', html: scriptMarkup, name: 'Script' });
      }
      return;
    }
    if (SKIP[node.tagName]) return;
    if (node.getAttribute('hidden') !== null || node.getAttribute('aria-hidden') === 'true') return;
    var style = cssOf(node);
    if (/display\s*:\s*none/i.test(style)) return;
    var tag = node.tagName;
    var kids = Array.prototype.slice.call(node.children);
    var hasBlockKid = kids.some(function (c) { return BLOCK[c.tagName] && !SKIP[c.tagName]; });

    /* Containers are walked so every child becomes its own block. Lists,
       forms, tables, figures and embeds stay whole. */
    if (hasBlockKid && !LEAF_BLOCK[tag]) {
      if (opts.split !== false) {
        walkChildren(node, out, opts, depth + 1);
        return;
      }
      pushRaw(node, out, null);
      return;
    }

    var cls = txt(node.getAttribute('class')).toLowerCase();
    switch (tag) {
      case 'H1': case 'H2': case 'H3': case 'H4': case 'H5': case 'H6': {
        var head = node.innerHTML.trim();
        if (!plain(head)) return;
        out.push({ type: tag.toLowerCase(), text: head, css: style, w: widthOf(node, ({ H1: 760, H2: 700, H3: 620, H4: 540, H5: 460, H6: 400 })[tag]), name: tag + ' \u00b7 ' + short(plain(head), 40) });
        return;
      }
      case 'P': {
        var body = node.innerHTML.trim();
        if (!plain(body)) { makeImage(node, out); return; }
        var type = /(lead|intro|subhead|summary|lede)/.test(cls) ? 'lead' : 'p';
        out.push({ type: type, text: body, css: style, w: widthOf(node, 640), name: (type === 'lead' ? 'Lead' : 'Paragraph') + ' \u00b7 ' + short(plain(body), 38) });
        return;
      }
      case 'BLOCKQUOTE':
        out.push({ type: 'quote', text: node.innerHTML.trim(), css: style, name: 'Quote \u00b7 ' + short(plain(node.textContent), 34) });
        return;
      case 'PRE':
        out.push({ type: 'codeBlock', text: node.textContent, css: style, name: 'Code block' });
        return;
      case 'HR':
        out.push({ type: 'divider', name: 'Divider' });
        return;
      case 'IMG': case 'PICTURE':
        makeImage(node, out);
        return;
      case 'FIGURE':
        if (!makeImage(node, out)) pushRaw(node, out, 'Figure');
        return;
      case 'A':
        linkToBlock(node, out);
        return;
      case 'BUTTON':
        linkToBlock(node, out);
        return;
      case 'UL': case 'OL':
        listBlock(node, out);
        return;
      case 'DL':
        pushRaw(node, out, 'Definition list');
        return;
      case 'TABLE':
        pushRaw(node, out, 'Table');
        return;
      case 'FORM':
        pushRaw(node, out, 'Form');
        return;
      case 'ADDRESS':
        if (plain(node.textContent)) out.push({ type: 'address', text: Array.prototype.map.call(node.childNodes, function (n) { return n.nodeType === 3 ? n.textContent.trim() : ''; }).filter(Boolean).join('\n') || plain(node.textContent), css: style, name: 'Address' });
        return;
      case 'TIME':
        out.push({ type: 'timeText', text: plain(node.textContent), name: 'Date and time' });
        return;
      case 'VIDEO':
        pushRaw(node, out, 'Video');
        return;
      case 'AUDIO':
        pushRaw(node, out, 'Audio');
        return;
      case 'IFRAME':
        pushRaw(node, out, 'Embed');
        return;
      case 'SVG': case 'CANVAS':
        pushRaw(node, out, tag === 'SVG' ? 'SVG graphic' : 'Canvas');
        return;
      case 'DETAILS':
        pushRaw(node, out, 'Details');
        return;
      default:
        break;
    }

    var inlineOnly = kids.length === 0;
    if (inlineOnly || !hasBlockKid) {
      var content = node.innerHTML.trim();
      if (plain(content) || /<img|<a|<button|<svg/i.test(content)) {
        if (/^(SPAN|STRONG|EM|B|I|SMALL|LABEL|MARK|CODE|KBD|ABBR|CITE|SUB|SUP|U|S|INS|DEL)$/.test(tag)) {
          out.push({ type: 'p', text: content, css: style, w: widthOf(node, 480), name: 'Text \u00b7 ' + short(plain(content), 40) });
        } else {
          pushRaw(node, out, null);
        }
      }
    }
  }

  function parseHtml(text, name, opts) {
    opts = opts || {};
    var warnings = [];
    var doc;
    try { doc = new DOMParser().parseFromString(text, 'text/html'); }
    catch (e) { return { ok: false, error: 'That HTML could not be read.' }; }
    if (!doc || !doc.body) return { ok: false, error: 'That HTML has no body.' };
    var titleEl = doc.querySelector('title');
    var title = titleEl ? plain(titleEl.textContent) : '';
    var descEl = doc.querySelector('meta[name="description"]');
    var desc = descEl ? txt(descEl.getAttribute('content')) : '';
    var favEl = doc.querySelector('link[rel="icon"],link[rel="shortcut icon"]');
    var favicon = favEl ? txt(favEl.getAttribute('href')) : '';
    var ogEl = doc.querySelector('meta[property="og:image"]');
    var og = ogEl ? txt(ogEl.getAttribute('content')) : '';
    var css = Array.prototype.map.call(doc.querySelectorAll('style'), function (s) { return s.textContent; }).join('\n');
    var links = Array.prototype.map.call(doc.querySelectorAll('link[rel="stylesheet"]'), function (l) {
      var href = txt(l.getAttribute('href')).trim();
      if (!href || /^(?:https?:)?\/\//i.test(href)) return '';
      var safe = href.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\r\n]+/g, '');
      return '@import url("' + safe + '");';
    }).filter(Boolean).join('\n');
    if (links) css = links + '\n' + css;
    var headExtra = Array.prototype.map.call(doc.querySelectorAll('head link[rel="stylesheet"]'), function (l) {
      var href = txt(l.getAttribute('href')).trim();
      if (!/^(?:https?:)?\/\//i.test(href)) return '';
      return '<link rel="stylesheet" href="' + esc(href) + '">';
    }).filter(Boolean).join('\n');
    var keptScripts = [];
    if (opts.keep) {
      Array.prototype.forEach.call(doc.querySelectorAll('head script'), function (s) {
        var markup = scriptHtml(s);
        if (markup) keptScripts.push(markup);
      });
    }
    Array.prototype.forEach.call(doc.querySelectorAll('head script'), function (n) { n.remove(); });
    if (opts.styles === false) { css = ''; headExtra = ''; }
    Array.prototype.forEach.call(doc.querySelectorAll('style,link,meta,title,base'), function (n) { n.remove(); });
    sanitizeNode(doc.body, !!opts.keep);
    var out = [];
    walkChildren(doc.body, out, opts, 0);
    if (!out.length && plain(doc.body.textContent)) out.push({ type: 'rawHtml', html: doc.body.innerHTML, name: 'Imported body' });
    if (!out.length) warnings.push('No visible content was found. If the page is drawn by JavaScript, export a rendered copy first.');
    if (out.length > 500) {
      warnings.push('Only the first 500 blocks from this file were kept.');
      out = out.slice(0, 500);
    }
    var pageName = (title || name || 'Imported page').trim();
    var slugBase = String(name || title || 'page').replace(/\.html?$/i, '').trim();
    return {
      ok: true,
      page: {
        id: 'p' + (idSeq++),
        name: pageName,
        slug: uniqName(slugBase || 'page', {}),
        title: title || name || 'Imported page',
        desc: desc,
        css: css,
        head: headExtra + (keptScripts.length ? '\n' + keptScripts.join('\n') : ''),
        els: out.map(function (e) { return normaliseEl(e, pageName, warnings); }).filter(Boolean)
      },
      warnings: warnings,
      meta: { favicon: favicon, og: og }
    };
  }

  /* Internal links between the files of one import become page links. */
  function normSlug(v) { return txt(v).toLowerCase().replace(/[^a-z0-9]+/g, '') || 'page'; }
  function relinkPages(pages) {
    if (!pages || !pages.length) return;
    var byFile = {};
    pages.forEach(function (p) {
      byFile[normSlug(p.slug)] = p;
      if (p.slug) byFile[txt(p.slug).toLowerCase()] = p;
    });
    function routeFor(ref) {
      var m = txt(ref).match(/(?:^|\/)([a-z0-9_-]+)\.html?(?:[#?].*)?$/i);
      if (!m) return '';
      var raw = m[1].toLowerCase();
      var key = normSlug(raw);
      var target = byFile[key] || byFile[raw];
      if (!target && key === 'index') target = pages[0];
      return target ? '#/' + target.slug : '';
    }
    function rewriteHrefs(html) {
      return txt(html).replace(/(\s|^)(href\s*=\s*)(["']?)([^"'\s>]+)\3/gi, function (m, lead, pre, q, url) {
        var route = routeFor(url);
        if (!route) return m;
        return lead + pre + q + route + q;
      });
    }
    pages.forEach(function (p) {
      (p.els || []).forEach(function (el) {
        if (el.href) {
          var route = routeFor(el.href);
          if (route) el.href = route;
        }
        if (el.type === 'rawHtml' && typeof el.html === 'string' && /href/i.test(el.html)) {
          el.html = rewriteHrefs(el.html);
        }
      });
    });
  }

  /* ---------- applying a project ---------- */

  function applyNormalised(normal, mode, label) {
    if (!normal || !normal.ok || !normal.project) {
      toast('That file could not be imported');
      return false;
    }
    var proj = normal.project;
    if (mode === 'replace') {
      save(true);
      hist.push(snapshot());
      histMeta.push({ t: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), p: 'Before import', n: state.els.length });
      hidx = hist.length - 1;
    } else {
      save(true);
      activeProjectId = makeId();
      hist = []; histMeta = []; hidx = -1;
      mode = 'new';
    }
    if (!applyProject(proj)) {
      toast('The project could not be applied');
      return false;
    }
    state.theme = Object.assign(SD.freshTheme(), cleanTheme(proj.theme));
    state.meta = Object.assign(defaultMeta(), cleanMeta(proj.meta || {}));
    state.collections = Array.isArray(proj.collections) ? proj.collections : [];
    state.sel = null;
    state.vp = 'd';
    /* Apply the new theme before measuring, so stacked positions use its fonts. */
    applyTheme();
    /* Imported pages arrive without coordinates. Stack them in document order,
       but leave a project file's real positions untouched. */
    state.pages.forEach(function (p) {
      if (p.els.length > 1 && p.els.every(function (e) { return !e.y; })) {
        state.pageId = p.id;
        try { flowStack(true); } catch (e) {}
      }
    });
    state.pageId = state.pages[0].id;
    try { if (window.wfSetViewport) window.wfSetViewport('d', true); } catch (e) {}
    var nameBox = document.getElementById('projName');
    if (nameBox) nameBox.value = state.name;
    showEditor();
    syncPage(); renderPages(); render(); renderLayers(); syncStyle();
    if (!hist.length) { hist = []; hidx = -1; }
    commit();
    if (mode === 'new') { syncRegistry(); rememberActive(); }
    else { syncRegistry(); }
    save(true);
    try { fitZoom(); } catch (e) {}
    toast(label || (mode === 'new' ? 'Imported as a new website' : 'Imported into this website'));
    return true;
  }

  function loadProject(raw, opts) {
    opts = opts || {};
    var normal = normaliseProject(raw, opts);
    if (!normal.ok) {
      toast(normal.error || 'That file is not a project');
      return normal;
    }
    if (!applyNormalised(normal, opts.mode || 'new', opts.label)) {
      return { ok: false, error: 'The project could not be applied.', warnings: (normal.stats && normal.stats.warnings) || [] };
    }
    return normal;
  }

  function loadHtmlFiles(list, opts) {
    opts = opts || {};
    var jobs = [];
    (list || []).forEach(function (item) {
      if (item && typeof item.text === 'string') jobs.push(item);
    });
    if (!jobs.length) return { ok: false, error: 'Choose at least one HTML file.' };
    var pages = [], warnings = [], meta = {};
    jobs.forEach(function (job, i) {
      var parsed = parseHtml(job.text, job.name || ('Page ' + (i + 1)), opts);
      if (!parsed.ok) { warnings.push((job.name || 'A file') + ': ' + parsed.error); return; }
      pages.push(parsed.page);
      warnings = warnings.concat(parsed.warnings || []);
      Object.keys(parsed.meta || {}).forEach(function (k) {
        if (parsed.meta[k]) meta[k] = parsed.meta[k];
      });
    });
    if (!pages.length) return { ok: false, error: 'None of those files could be read.', warnings: warnings };
    var used = {};
    pages.forEach(function (p) { p.slug = uniqName(p.slug || p.name, used); });
    if (opts.link !== false) relinkPages(pages);
    var proj = {
      name: pages.length === 1 ? (pages[0].title || pages[0].name) : (jobs[0].name || 'Imported website'),
      pages: pages,
      pageId: pages[0].id,
      theme: SD.freshTheme(),
      meta: Object.assign(freshMeta(), meta),
      collections: [],
      components: []
    };
    var normal = normaliseProject(proj, opts);
    if (!normal.ok) return normal;
    normal.stats.warnings = (normal.stats.warnings || []).concat(warnings);
    if (!applyNormalised(normal, opts.mode || 'new', pages.length + ' page' + (pages.length === 1 ? '' : 's') + ' imported, ' + normal.stats.elements + ' blocks')) {
      return { ok: false, error: 'The imported pages could not be applied.', warnings: normal.stats.warnings };
    }
    return normal;
  }

  /* ---------- scoping imported CSS to the canvas ---------- */

  function scopeCss(css, scope) {
    if (!css) return '';
    var clean = String(css).replace(/\/\*[\s\S]*?\*\//g, '');
    return clean.replace(/(^|[{}])\s*([^{}@]+?)\s*\{/g, function (m, pre, selector) {
      var s = selector.trim();
      if (!s || /^(@|[\d.%,\s]+$)/i.test(s)) return m;
      var parts = s.split(',').map(function (p) { return p.trim(); }).filter(Boolean);
      if (parts.length && parts.every(function (p) { return /^(?:from|to|\d+(?:\.\d+)?%)$/i.test(p); })) return m;
      var scoped = parts.map(function (x) {
        if (/^(html|body|:root)$/i.test(x)) return scope;
        if (x === '*') return scope + ' *';
        var hb = x.match(/^(?:html\s+body|body\s+html)(?![\w-])([\s\S]*)$/i);
        if (hb) return scope + hb[1];
        if (/^:root\b/i.test(x)) return scope + x.slice(5);
        if (/^html\b/i.test(x)) return scope + x.slice(4);
        if (/^body\b/i.test(x)) return scope + x.slice(4);
        return scope + ' ' + x;
      }).filter(Boolean).join(',');
      return (pre || '') + scoped + '{';
    });
  }

  /* ---------- public API ---------- */

  var API = {
    normaliseProject: normaliseProject,
    normaliseElement: normaliseEl,
    parseHtml: parseHtml,
    loadProject: loadProject,
    loadHtml: loadHtmlFiles,
    scopeCss: scopeCss,
    openProject: function () { openImportSheet('project'); },
    openHtml: function () { openImportSheet('html'); },
    version: '1.0.0'
  };
  window.WFImport = API;

  /* The old picker is replaced everywhere this global is read at call time. */
  window.importProject = function () { API.openProject(); };

  /* ---------- UI ---------- */

  var uiInstalled = false;
  function installUi() {
    if (uiInstalled) return;
    uiInstalled = true;
    var css = document.createElement('style');
    css.id = 'wfImportCss';
    css.textContent = [
      '.wfimp .modal{max-width:720px}',
      '.wfimp .imp-drop{border:1.5px dashed var(--line2);border-radius:10px;background:var(--sf2);padding:20px;text-align:center;cursor:pointer;transition:.15s}',
      '.wfimp .imp-drop:hover,.wfimp .imp-drop.over{border-color:var(--ac);background:var(--acs)}',
      '.wfimp .imp-drop b{display:block;font-size:13px;margin-bottom:3px}',
      '.wfimp .imp-drop span{font-size:11px;color:var(--mu);line-height:1.6}',
      '.wfimp .imp-file{font-family:var(--mo);font-size:10px;color:var(--ac);margin-top:8px;word-break:break-all}',
      '.wfimp .imp-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}',
      '.wfimp .imp-sum{border:1px solid var(--line);border-radius:8px;padding:10px 12px;background:var(--sf);font-size:11.5px;line-height:1.7}',
      '.wfimp .imp-sum b{font-size:14px;font-family:var(--dp)}',
      '.wfimp .imp-sum .imp-row{display:flex;justify-content:space-between;gap:10px;border-bottom:1px solid var(--line);padding:3px 0}',
      '.wfimp .imp-sum .imp-row:last-child{border-bottom:0}',
      '.wfimp .imp-warn{margin-top:8px;padding:8px 10px;border-radius:7px;background:#fdf6e8;border:1px solid #f2ddb4;color:#7a4900;font-size:10.5px;line-height:1.6;max-height:100px;overflow:auto}',
      '.wfimp .imp-opt{display:flex;gap:18px;flex-wrap:wrap;margin-top:10px}',
      '.wfimp .imp-opt label{display:inline-flex;align-items:center;gap:6px;font-size:11px;color:var(--ink2)}',
      '.wfimp .imp-mode{display:flex;gap:6px;margin-top:10px}',
      '.wfimp .imp-mode button{flex:1;height:30px;border:1px solid var(--line);border-radius:6px;background:var(--sf);font-size:11px;font-weight:600;color:var(--mu)}',
      '.wfimp .imp-mode button.on{border-color:var(--ac);background:var(--acs);color:var(--ac)}',
      '.wfimp textarea.fin{min-height:92px;font-family:var(--mo);font-size:11px}',
      '@media(max-width:640px){.wfimp .imp-grid{grid-template-columns:1fr}}'
    ].join('\n');
    document.head.appendChild(css);

    var more = document.getElementById('tbMore');
    if (more) {
      var hr = document.createElement('hr');
      var a = document.createElement('button');
      a.type = 'button'; a.setAttribute('role', 'menuitem'); a.textContent = 'Import an HTML website';
      a.addEventListener('click', function () { closeMenus(); API.openHtml(); });
      var b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'menuitem'); b.textContent = 'Import a project file';
      b.addEventListener('click', function () { closeMenus(); API.openProject(); });
      more.appendChild(hr); more.appendChild(a); more.appendChild(b);
    }
    if (typeof ACTIONS !== 'undefined' && Array.isArray(ACTIONS)) {
      ACTIONS.forEach(function (a) {
        if (a.l === 'Import project file') a.r = function () { API.openProject(); };
      });
      ACTIONS.push({ g: 'Project', l: 'Import an HTML website', k: '', r: function () { API.openHtml(); } });
    }
    bindDrop();
  }

  function bindDrop() {
    var dragDepth = 0;
    document.addEventListener('dragenter', function (e) {
      if (!e.dataTransfer || !e.dataTransfer.types || Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') < 0) return;
      dragDepth++;
      document.body.classList.add('wf-dragging');
    });
    document.addEventListener('dragleave', function () {
      dragDepth = Math.max(0, dragDepth - 1);
      if (!dragDepth) document.body.classList.remove('wf-dragging');
    });
    document.addEventListener('dragover', function (e) { if (e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') >= 0) e.preventDefault(); });
    document.addEventListener('drop', function (e) {
      if (!e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) return;
      if (e.target && e.target.closest && e.target.closest('#wfImpSheet')) return;
      e.preventDefault();
      dragDepth = 0; document.body.classList.remove('wf-dragging');
      var files = Array.prototype.slice.call(e.dataTransfer.files);
      var html = files.filter(function (f) { return /\.html?$/i.test(f.name); });
      var json = files.filter(function (f) { return /\.(json|zip)$/i.test(f.name); });
      if (json.length) openImportSheet('project', json[0]);
      else if (html.length) openImportSheet('html', html);
      else if (window.WFMediaDrop && typeof WFMediaDrop.handles === 'function' && WFMediaDrop.handles(files)) {
        try {
          var job = WFMediaDrop.handle(files, e);
          if (job && job.catch) job.catch(function () {});
        } catch (err) {}
      }
    });
  }

  function readFile(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(String(r.result || '')); };
      r.onerror = function () { reject(r.error || new Error('read failed')); };
      r.readAsText(file);
    });
  }
  function looksLikeZip(file) {
    return new Promise(function (resolve) {
      if (/\.zip$/i.test(file.name || '')) { resolve(true); return; }
      try {
        var head = file.slice(0, 4);
        if (!head.arrayBuffer) { resolve(false); return; }
        head.arrayBuffer().then(function (buf) {
          var u = new Uint8Array(buf);
          resolve(u.length >= 4 && u[0] === 0x50 && u[1] === 0x4b && (u[2] === 3 || u[2] === 5 || u[2] === 7) && (u[3] === 4 || u[3] === 6 || u[3] === 8));
        }).catch(function () { resolve(false); });
      } catch (e) { resolve(false); }
    });
  }
  function zipEntryText(entry) {
    if (window.WFZipRead && typeof WFZipRead.text === 'function') return WFZipRead.text(entry);
    try { return new TextDecoder('utf-8').decode(entry && entry.data || new Uint8Array(0)); } catch (e) { return ''; }
  }
  function pickProjectEntry(entries) {
    var list = entries || [], i, e;
    for (i = 0; i < list.length; i++) { e = list[i]; if (e && /\.forge\.json$/i.test(e.name || '')) return e; }
    for (i = 0; i < list.length; i++) { e = list[i]; if (e && /(^|\/)webforge-backup\.json$/i.test(e.name || '')) return e; }
    for (i = 0; i < list.length; i++) { e = list[i]; if (e && /\.json$/i.test(e.name || '') && !/(^|\/)(package|package-lock)\.json$/i.test(e.name || '')) return e; }
    return null;
  }

  var sheetSeq = 0;
  function openImportSheet(kind, initial) {
    installUi();
    var existing = document.getElementById('wfImpSheet');
    if (existing) {
      if (typeof existing._wfClose === 'function') existing._wfClose();
      existing.remove();
    }
    var id = 'wfImp' + (++sheetSeq);
    var overlay = document.createElement('div');
    overlay.className = 'overlay wfimp';
    overlay.id = 'wfImpSheet';
    var isProject = kind === 'project';
    overlay.innerHTML =
      '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="' + id + 'Title">' +
        '<div class="modal-h"><div><h2 id="' + id + 'Title">' + (isProject ? 'Import a project file' : 'Import an HTML website') + '</h2>' +
        '<p>' + (isProject
          ? 'Bring back a saved WebForge project, an exported backup ZIP or a project file from an older build. Every page, block, style and token is checked before it is loaded.'
          : 'Every heading, paragraph, image, button, list, form and section in the file becomes its own editable block on the canvas, in the order it appears.') + '</p></div>' +
        '<button class="icon-btn close" type="button" data-imp-close aria-label="Close"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg></button></div>' +
        '<div class="modal-b">' +
          '<div class="imp-drop" id="' + id + 'Drop" tabindex="0" role="button"><b>' + (isProject ? 'Drop a .json or .zip project here' : 'Drop HTML files here') + '</b><span>' + (isProject ? 'or click to choose a file' : 'or click to choose one or more pages') + '</span><div class="imp-file" id="' + id + 'File"></div></div>' +
          '<input type="file" id="' + id + 'Input" ' + (isProject ? 'accept=".json,.zip,application/json,application/zip"' : 'accept=".html,.htm,text/html" multiple') + ' hidden>' +
          '<div class="field" style="margin-top:12px"><label>Or paste the ' + (isProject ? 'project JSON' : 'HTML') + '</label><textarea class="fin" id="' + id + 'Text" rows="5" placeholder="' + (isProject ? 'Paste the contents of a .json project file' : 'Paste a whole page, including the doctype, or just the body markup') + '"></textarea></div>' +
          (isProject
            ? '<div class="imp-mode" id="' + id + 'Mode"><button type="button" class="on" data-mode="new">Add as a new website</button><button type="button" data-mode="replace">Replace this website</button></div>'
            : '<div class="imp-opt"><label><input type="checkbox" id="' + id + 'Split" checked> One block per element</label><label><input type="checkbox" id="' + id + 'Styles" checked> Keep the page styles</label><label><input type="checkbox" id="' + id + 'Link" checked> Link files as pages</label><label><input type="checkbox" id="' + id + 'Scripts"> Keep scripts</label></div>' +
              '<div class="imp-mode" id="' + id + 'Mode"><button type="button" class="on" data-mode="new">Add as a new website</button><button type="button" data-mode="replace">Replace this website</button></div>') +
          '<div class="imp-grid" style="margin-top:12px"><div class="imp-sum" id="' + id + 'Sum">Nothing chosen yet. The file is read in this browser and never uploaded.</div><div class="imp-sum" id="' + id + 'List"><b>What import keeps</b><div class="imp-row"><span>Page titles and descriptions</span><span>yes</span></div><div class="imp-row"><span>Headings, text and links</span><span>yes</span></div><div class="imp-row"><span>Images and alt text</span><span>yes</span></div><div class="imp-row"><span>Tables and forms</span><span>yes</span></div><div class="imp-row"><span>Scripts and trackers</span><span>off</span></div></div></div>' +
          '<div id="' + id + 'Warn"></div>' +
        '</div>' +
        '<div class="modal-f"><button class="btn" type="button" data-imp-close>Cancel</button><button class="btn primary" type="button" id="' + id + 'Go">' + (isProject ? 'Import project' : 'Import pages') + '</button></div>' +
      '</div>';
    document.body.appendChild(overlay);
    requestAnimationFrame(function () { overlay.classList.add('open'); });

    var state = { files: [], mode: 'new', preview: null };
    var drop = document.getElementById(id + 'Drop');
    var input = document.getElementById(id + 'Input');
    var textArea = document.getElementById(id + 'Text');
    var fileLabel = document.getElementById(id + 'File');
    var sum = document.getElementById(id + 'Sum');
    var warn = document.getElementById(id + 'Warn');
    var go = document.getElementById(id + 'Go');
    var modeBox = document.getElementById(id + 'Mode');
    var splitBox = document.getElementById(id + 'Split');
    var stylesBox = document.getElementById(id + 'Styles');
    var linkBox = document.getElementById(id + 'Link');
    var scriptsBox = document.getElementById(id + 'Scripts');

    var closed = false;
    function escClose(e) {
      if (e.key !== 'Escape' || !overlay.isConnected) return;
      var opens = document.querySelectorAll('.overlay.open');
      if (opens.length && opens[opens.length - 1] !== overlay) return;
      e.stopPropagation();
      close();
    }
    function close() {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', escClose, true);
      overlay.classList.remove('open');
      setTimeout(function () { overlay.remove(); }, 180);
    }
    overlay._wfClose = close;
    overlay.addEventListener('mousedown', function (e) { if (e.target === overlay) close(); });
    overlay.addEventListener('click', function (e) { if (e.target.closest('[data-imp-close]')) close(); });
    document.addEventListener('keydown', escClose, true);

    function modeValue() { var on = modeBox && modeBox.querySelector('.on'); return on ? on.dataset.mode : 'new'; }
    if (modeBox) modeBox.addEventListener('click', function (e) {
      var b = e.target.closest('[data-mode]'); if (!b) return;
      Array.prototype.forEach.call(modeBox.querySelectorAll('[data-mode]'), function (x) { x.classList.toggle('on', x === b); });
      state.mode = b.dataset.mode;
    });

    function readOptions() {
      var o = { mode: modeValue() };
      if (splitBox) o.split = splitBox.checked;
      if (stylesBox) o.styles = stylesBox.checked;
      if (linkBox) o.link = linkBox.checked;
      if (scriptsBox) o.keep = scriptsBox.checked;
      return o;
    }

    function showWarnings(list) {
      if (!warn) return;
      if (!list || !list.length) { warn.innerHTML = ''; return; }
      warn.innerHTML = '<div class="imp-warn"><b>' + list.length + ' note' + (list.length === 1 ? '' : 's') + '</b><br>' + list.slice(0, 8).map(function (w) { return esc(w); }).join('<br>') + '</div>';
    }

    function updateSummary() {
      if (!sum) return;
      if (isProject) {
        if (state.preview && state.preview.ok) {
          var s = state.preview.stats || {};
          var p = state.preview.project;
          sum.innerHTML = '<b>' + esc(p.name) + '</b><div class="imp-row"><span>Pages</span><span>' + (s.pages || p.pages.length) + '</span></div><div class="imp-row"><span>Blocks</span><span>' + (s.elements || 0) + '</span></div><div class="imp-row"><span>Colours and fonts</span><span>kept</span></div><div class="imp-row"><span>Page CSS</span><span>kept</span></div>';
          showWarnings(state.preview.stats && state.preview.stats.warnings);
        } else {
          sum.textContent = 'Nothing chosen yet. The file is read in this browser and never uploaded.';
          showWarnings([]);
        }
      } else {
        if (state.preview && state.preview.ok) {
          var st = state.preview.stats || {};
          sum.innerHTML = '<b>' + esc(state.preview.project.name) + '</b><div class="imp-row"><span>Pages</span><span>' + (st.pages || 0) + '</span></div><div class="imp-row"><span>Blocks, one per element</span><span>' + (st.elements || 0) + '</span></div><div class="imp-row"><span>Page styles</span><span>' + (stylesBox && stylesBox.checked ? 'kept' : 'not kept') + '</span></div><div class="imp-row"><span>Mode</span><span>' + (modeValue() === 'replace' ? 'replace' : 'new website') + '</span></div>';
          showWarnings(state.preview.stats && state.preview.stats.warnings);
        } else {
          sum.textContent = 'Nothing chosen yet. The file is read in this browser and never uploaded.';
          showWarnings([]);
        }
      }
      if (go) go.disabled = !(state.preview && state.preview.ok);
    }

    function previewProject() {
      if (!isProject) return;
      var raw = textArea && textArea.value.trim();
      if (!raw) { state.preview = null; updateSummary(); return; }
      try {
        var data = JSON.parse(raw);
        state.preview = normaliseProject(data, {});
        if (!state.preview.ok) showWarnings([state.preview.error]);
      } catch (e) {
        state.preview = { ok: false, error: 'That is not valid JSON: ' + e.message };
        showWarnings([state.preview.error]);
      }
      updateSummary();
    }

    function previewHtml() {
      if (isProject) return;
      if (!state.files.length) {
        var pasted = textArea && textArea.value.trim();
        if (pasted) state.files = [{ name: 'Imported page', text: pasted }];
      }
      if (!state.files.length) { state.preview = null; updateSummary(); return; }
      var opts = readOptions();
      var pages = [], warnings = [], total = 0;
      state.files.forEach(function (f, i) {
        var r = parseHtml(f.text, f.name || ('Page ' + (i + 1)), opts);
        if (!r.ok) { warnings.push((f.name || 'A file') + ': ' + r.error); return; }
        pages.push(r.page);
        warnings = warnings.concat(r.warnings || []);
        total += r.page.els.length;
      });
      var project = { name: pages.length ? (pages[0].title || pages[0].name) : 'Imported website', pages: pages, theme: SD.freshTheme(), meta: SD.freshMeta ? SD.freshMeta() : {} };
      state.preview = pages.length ? { ok: true, project: project, stats: { pages: pages.length, elements: total, warnings: warnings } } : { ok: false, error: warnings[0] || 'That HTML could not be read.' };
      updateSummary();
    }

    function readTextFiles(files) {
      Promise.all(files.map(function (f) {
        return readFile(f).then(function (text) { return { name: f.name.replace(/\.(html?|json)$/i, ''), text: text }; });
      })).then(function (rows) {
        if (closed) return;
        state.files = rows;
        if (fileLabel) fileLabel.textContent = files.map(function (f) { return f.name + ' (' + Math.max(1, Math.round(f.size / 1024)) + ' KB)'; }).join(', ');
        if (isProject) {
          textArea.value = rows[0].text;
          previewProject();
        } else {
          if (textArea) textArea.value = '';
          previewHtml();
        }
      }).catch(function () { toast('That file could not be read'); });
    }
    function readZipProject(file) {
      if (!window.WFZipRead || !window.WFProgress) {
        showWarnings(['ZIP import is not ready in this build. Update the studio and try again.']);
        return;
      }
      var abort = null;
      try { abort = new AbortController(); } catch (e) {}
      var prog = WFProgress.open({
        title: T('Reading ZIP'),
        label: T('Reading {name}', { name: file.name }),
        onCancel: function () { if (abort) { try { abort.abort(); } catch (e) {} } }
      });
      if (fileLabel) fileLabel.textContent = file.name + ' (' + Math.max(1, Math.round(file.size / 1024)) + ' KB)';
      state.preview = null;
      state.files = [];
      if (go) go.disabled = true;
      if (sum) sum.textContent = T('Reading {name}...', { name: file.name });
      Promise.resolve().then(function () {
        return WFZipRead.read(file, {
          signal: abort ? abort.signal : undefined,
          onProgress: function (p) {
            if (prog.aborted) return;
            var pct = Math.max(0, Math.min(100, Math.round((Number(p) || 0) * 100)));
            prog.update(p, T('Reading {name}, {pct}%', { name: file.name, pct: pct }));
          }
        });
      }).then(function (entries) {
        prog.close();
        if (closed) return;
        var entry = pickProjectEntry(entries);
        if (!entry) {
          state.preview = null;
          updateSummary();
          showWarnings(['That ZIP does not hold a WebForge project file.']);
          return;
        }
        var text = zipEntryText(entry);
        var parsed = null;
        try { parsed = JSON.parse(text); } catch (e) { parsed = null; }
        if (parsed && Array.isArray(parsed.projects)) {
          if (parsed.projects.length === 1) text = JSON.stringify(parsed.projects[0]);
          else if (parsed.projects.length > 1) {
            state.preview = null;
            updateSummary();
            showWarnings(['This backup holds several websites. Restore it from Studio settings, Data to add them all.']);
            return;
          } else {
            state.preview = null;
            updateSummary();
            showWarnings(['That backup holds no websites.']);
            return;
          }
        }
        if (!parsed) {
          state.preview = null;
          updateSummary();
          showWarnings(['That ZIP does not hold a valid project file.']);
          return;
        }
        textArea.value = text;
        previewProject();
      }).catch(function (err) {
        prog.close();
        if (closed) return;
        state.preview = null;
        updateSummary();
        if (err && err.name === 'AbortError') {
          if (sum) sum.textContent = T('ZIP import cancelled.');
          showWarnings([]);
          return;
        }
        showWarnings([err && err.message ? err.message : 'That ZIP could not be read.']);
      });
    }
    function addFiles(fileList) {
      var files = Array.prototype.slice.call(fileList || []);
      if (!files.length) return;
      if (isProject) {
        looksLikeZip(files[0]).then(function (zip) {
          if (closed) return;
          if (zip) readZipProject(files[0]);
          else readTextFiles(files);
        }).catch(function () { if (!closed) readTextFiles(files); });
        return;
      }
      readTextFiles(files);
    }

    drop.addEventListener('click', function () { input.click(); });
    drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
    input.addEventListener('change', function () { addFiles(input.files); });
    ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
    drop.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files); });

    var t = null;
    if (textArea) textArea.addEventListener('input', function () {
      clearTimeout(t);
      t = setTimeout(function () {
        state.files = [];
        if (fileLabel) fileLabel.textContent = '';
        if (isProject) previewProject(); else previewHtml();
      }, 350);
    });
    if (splitBox) splitBox.addEventListener('change', previewHtml);
    if (stylesBox) stylesBox.addEventListener('change', previewHtml);
    if (linkBox) linkBox.addEventListener('change', previewHtml);
    if (scriptsBox) scriptsBox.addEventListener('change', previewHtml);

    go.addEventListener('click', function () {
      if (!state.preview || !state.preview.ok) { toast('Choose a file or paste the markup first'); return; }
      var opts = readOptions();
      go.disabled = true; go.textContent = 'Importing...';
      setTimeout(function () {
        try {
          var result;
          if (isProject) {
            result = loadProject(JSON.parse(textArea.value), { mode: opts.mode, label: 'Project imported' });
          } else {
            result = loadHtmlFiles(state.files, opts);
          }
          if (result && result.ok) {
            close();
            if (state.preview.stats && state.preview.stats.warnings && state.preview.stats.warnings.length) {
              toast('Imported with ' + state.preview.stats.warnings.length + ' note' + (state.preview.stats.warnings.length === 1 ? '' : 's'));
            }
          } else {
            go.disabled = false; go.textContent = isProject ? 'Import project' : 'Import pages';
            showWarnings([(result && result.error) || 'The import failed.']);
          }
        } catch (e) {
          go.disabled = false; go.textContent = isProject ? 'Import project' : 'Import pages';
          showWarnings(['The import failed: ' + e.message]);
        }
      }, 30);
    });

    if (initial) {
      if (initial instanceof File) addFiles([initial]);
      else if (Array.isArray(initial)) addFiles(initial);
    }
    setTimeout(function () { if (textArea) textArea.focus(); }, 80);
  }

  /* ---------- boot ---------- */

  function install() { installUi(); }
  if (window.__wfReady) install();
  else window.addEventListener('wf-ready', install, { once: true });
  setTimeout(install, 3000);

  try { window.dispatchEvent(new Event('wfimport-ready')); } catch (e) {}
})();
