/* WebForge Studio+, one hundred and fifty local tools.
   Loaded after studio-tools.js. Every tool works on the project in this browser.
   No network calls, no accounts, no generated content: each action edits, measures or exports
   the work you already have. */
(function () {
  'use strict';

  var SD = window.StudioData;
  if (!SD) return;
  var REG = SD.REG, esc = SD.esc;

  /* ---------- small helpers ---------- */

  function toastMsg(message) {
    try { if (typeof toast === 'function') toast(message); } catch (e) {}
  }

  function currentEl() {
    try { return typeof selected === 'function' ? selected() : null; } catch (e) { return null; }
  }

  function requireEl() {
    var el = currentEl();
    if (!el) toastMsg('Select an element on the canvas first');
    return el;
  }

  function needPage() {
    try { return curPage(); } catch (e) { return null; }
  }

  function pageWidth() {
    /* Block positions are stored in desktop coordinates, so layout tools use the
       site width rather than the width of the screen that happens to be open. */
    try {
      var w = Number(state.theme && state.theme.width);
      if (isFinite(w) && w > 0) return w;
      return canvasW();
    } catch (e) { return 1280; }
  }

  function heightOf(el) {
    try { return typeof elHeight === 'function' ? elHeight(el) : (typeof el.h === 'number' ? el.h : 120); }
    catch (e) { return typeof el.h === 'number' ? el.h : 120; }
  }

  function labelOf(el) {
    if (!el) return 'element';
    return el.name || (REG[el.type] && REG[el.type].lb) || el.type || 'element';
  }

  function isTextType(type) {
    return /^(h[1-6]|p|lead|eyebrow|quote|pullquote|display|smallText|caption|overline|labelText|footnote|markText|dropcap|gradientTitle|inlineCode|kbdText|abbr|address|timeText|codeBlock|accentLine)$/.test(type || '');
  }

  function isHeading(type) {
    return /^(h[1-6]|display|academicTitle|gradientTitle)$/.test(type || '');
  }

  function isProseType(type) {
    return isTextType(type) && !/^(codeBlock|inlineCode)$/.test(type || '');
  }

  /* Video, audio, embeds and maps also carry a src but are not images. */
  var NON_IMAGE_TYPES = /^(video|audio|iframe|heroVideo|map)$/;
  function isImageType(type) {
    return !!type && !NON_IMAGE_TYPES.test(type);
  }
  function isImageEl(el) {
    return !!(el && isImageType(el.type) && typeof el.src === 'string' && el.src);
  }
  function imageBlock(el) {
    return !!(el && (isImageEl(el) || /^(img|imgRounded)$/.test(el.type || '')));
  }
  /* Blocks whose renderer puts the el.href value on a link. */
  function canHoldHref(el) {
    return !!el && /^(button|buttonGhost|link|linkArrow|skipLink)$/.test(el.type || '');
  }

  function elsOnPage() {
    return (state.els || []).filter(function (e) { return e && e.visible !== false; });
  }

  function eachElement(fn) {
    (state.pages || []).forEach(function (page) {
      (page.els || []).forEach(function (el) { if (el) fn(el, page); });
    });
  }

  function textField(el) {
    return typeof el.text === 'string' ? el.text : '';
  }

  function uniqueId() {
    return 'e' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
  }

  function cloneElement(el) {
    var copy = JSON.parse(JSON.stringify(el));
    copy.id = uniqueId();
    return copy;
  }

  function commitUI(message) {
    try {
      render();
      renderLayers();
      syncStyle();
      commit();
    } catch (e) {}
    if (message) toastMsg(message);
  }

  function pageRefresh(message) {
    try {
      renderPages();
      syncPage();
      render();
      renderLayers();
      syncStyle();
      commit();
    } catch (e) {}
    if (message) toastMsg(message);
  }

  function themeRefresh(message) {
    try {
      applyTheme();
      render();
      renderLayers();
      commit();
    } catch (e) {}
    if (message) toastMsg(message);
  }

  function requireDesktop() {
    if (state.vp !== 'd') {
      toastMsg('Switch the canvas to Desktop to move blocks freely');
      return false;
    }
    return true;
  }

  function ask(title, message, okLabel, onOk) {
    if (typeof askConfirm !== 'function') { toastMsg('This browser blocked the dialog'); return; }
    askConfirm({ title: title, msg: message, ok: okLabel || 'Apply', onOk: onOk });
  }

  function promptText(title, message, label, value, onOk) {
    if (typeof askConfirm !== 'function') { toastMsg('This browser blocked the dialog'); return; }
    askConfirm({
      title: title, msg: message, label: label || 'Value', value: value || '',
      ok: 'Apply',
      onOk: function (v) { if (v !== undefined && v !== null && String(v).trim() !== '') onOk(String(v)); }
    });
  }

  function downloadFile(name, text, mime) {
    try {
      if (typeof download === 'function') download(name, text, mime || 'text/plain');
      else throw new Error('download unavailable');
      toastMsg('Downloaded ' + name);
    } catch (e) { toastMsg('The browser blocked the download'); }
  }

  function safeFileName(v, fallback) {
    return String(v || fallback || 'site').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'site';
  }

  function pageSlugList() {
    return (state.pages || []).map(function (p) { return p.slug; });
  }

  function report(title, bodyHtml, note) {
    if (typeof openReport === 'function') openReport(title, bodyHtml, note);
    else toastMsg(title);
  }

  function table(rows, head) {
    var h = head ? '<thead><tr>' + head.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead>' : '';
    var b = '<tbody>' + rows.map(function (r) {
      return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>';
    }).join('') + '</tbody>';
    return '<table class="wfp-table">' + h + b + '</table>';
  }

  function strong(v) { return '<b>' + esc(v) + '</b>'; }
  function dim(v) { return '<span class="wfp-dim">' + esc(v) + '</span>'; }

  /* ---------- colour maths ---------- */

  function hexRgb(hex) {
    var h = String(hex || '').replace('#', '');
    if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
    var n = parseInt(h, 16);
    if (isNaN(n) || h.length !== 6) return [0, 0, 0];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function isHex(v) { return /^#[0-9a-f]{6}$/i.test(String(v || '')); }

  function rgbHex(r, g, b) {
    return '#' + [r, g, b].map(function (v) {
      var s = Math.max(0, Math.min(255, Math.round(v))).toString(16);
      return s.length === 1 ? '0' + s : s;
    }).join('');
  }

  function mixHex(a, b, amount) {
    var A = hexRgb(a), B = hexRgb(b), t = Math.max(0, Math.min(1, amount));
    return rgbHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
  }

  function tint(hex, amount) { return mixHex(hex, '#ffffff', amount); }
  function shade(hex, amount) { return mixHex(hex, '#000000', amount); }

  function luminance(hex) {
    var c = hexRgb(hex).map(function (v) {
      v = v / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }

  function contrast(a, b) {
    var l1 = luminance(a), l2 = luminance(b);
    var hi = Math.max(l1, l2), lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
  }

  function hueShift(hex, degrees) {
    var c = hexRgb(hex);
    var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b);
    var h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    h = (h + degrees / 360) % 1;
    if (h < 0) h += 1;
    function hue2rgb(p, q, t) {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    }
    var out;
    if (s === 0) out = [l, l, l];
    else {
      var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      var p = 2 * l - q;
      out = [hue2rgb(p, q, h + 1 / 3), hue2rgb(p, q, h), hue2rgb(p, q, h - 1 / 3)];
    }
    return rgbHex(out[0] * 255, out[1] * 255, out[2] * 255);
  }

  /* ---------- registry ---------- */

  var FEATURES = [];

  function add(id, cat, name, hint, run) {
    FEATURES.push({ id: id, cat: cat, name: name, hint: hint, run: run });
  }

  /* ============================================================
     Layout, twenty two tools
     ============================================================ */

  add('layout-align-left', 'Layout', 'Align left edge', 'Move the selected block to the left edge of the page.',
    function () {
      var el = requireEl(); if (!el || !requireDesktop()) return;
      el.x = 0; commitUI('Aligned to the left edge');
    });

  add('layout-align-centre', 'Layout', 'Centre horizontally', 'Put the selected block in the middle of the page.',
    function () {
      var el = requireEl(); if (!el || !requireDesktop()) return;
      el.x = Math.max(0, Math.round((pageWidth() - (el.w || 320)) / 2));
      commitUI('Centred on the page');
    });

  add('layout-align-right', 'Layout', 'Align right edge', 'Push the selected block to the right edge.',
    function () {
      var el = requireEl(); if (!el || !requireDesktop()) return;
      el.x = Math.max(0, pageWidth() - (el.w || 320));
      commitUI('Aligned to the right edge');
    });

  add('layout-align-top', 'Layout', 'Align to the top', 'Move the selected block to the top of the page.',
    function () {
      var el = requireEl(); if (!el || !requireDesktop()) return;
      el.y = 0; commitUI('Moved to the top');
    });

  add('layout-align-middle', 'Layout', 'Centre vertically', 'Place the selected block halfway down the page.',
    function () {
      var el = requireEl(); if (!el || !requireDesktop()) return;
      var bottom = typeof stackBottom === 'function' ? stackBottom() : 640;
      el.y = Math.max(0, Math.round((bottom - heightOf(el)) / 2));
      commitUI('Centred vertically');
    });

  add('layout-align-bottom', 'Layout', 'Align to the bottom', 'Move the selected block to the lowest edge of the content.',
    function () {
      var el = requireEl(); if (!el || !requireDesktop()) return;
      var bottom = typeof stackBottom === 'function' ? stackBottom() : 640;
      el.y = Math.max(0, Math.round(bottom - heightOf(el)));
      commitUI('Aligned to the bottom');
    });

  add('layout-distribute-h', 'Layout', 'Distribute horizontally', 'Even out the gaps between all visible blocks from left to right.',
    function () {
      var list = elsOnPage().filter(function (e) { return !e.locked; }).sort(function (a, b) { return (a.x || 0) - (b.x || 0); });
      if (list.length < 2) return toastMsg('Two blocks are needed to distribute');
      var min = Math.min.apply(null, list.map(function (e) { return e.x || 0; }));
      var max = Math.max.apply(null, list.map(function (e) { return (e.x || 0) + (e.w || 0); }));
      var total = list.reduce(function (n, e) { return n + (e.w || 0); }, 0);
      var gap = (max - min - total) / (list.length - 1);
      var cursor = min;
      list.forEach(function (e) { e.x = Math.round(cursor); cursor += (e.w || 0) + gap; });
      commitUI('Horizontal gaps evened out');
    });

  add('layout-distribute-v', 'Layout', 'Distribute vertically', 'Even out the vertical gaps between every visible block.',
    function () {
      var list = elsOnPage().filter(function (e) { return !e.locked; }).sort(function (a, b) { return (a.y || 0) - (b.y || 0); });
      if (list.length < 2) return toastMsg('Two blocks are needed to distribute');
      var top = list[0].y || 0;
      var bottom = Math.max.apply(null, list.map(function (e) { return (e.y || 0) + heightOf(e); }));
      var total = list.reduce(function (n, e) { return n + heightOf(e); }, 0);
      var gap = (bottom - top - total) / (list.length - 1);
      var cursor = top;
      list.forEach(function (e) { e.y = Math.round(Math.max(0, cursor)); cursor += heightOf(e) + gap; });
      commitUI('Vertical gaps evened out');
    });

  add('layout-tidy-page', 'Layout', 'Tidy the whole page', 'Stack every block into one clean vertical flow with consistent spacing.',
    function () {
      if (typeof flowStack !== 'function') return toastMsg('The flow tool is unavailable');
      flowStack(true);
      commitUI('Page tidied into one flow');
    });

  add('layout-arrange-row', 'Layout', 'Arrange as a row', 'Place every block in one row with equal widths. This changes the page layout.',
    function () {
      var list = elsOnPage();
      if (list.length < 2) return toastMsg('Add more blocks first');
      ask('Arrange as a row', 'Every block on this page will sit at the top in equal columns that fit the page width. Undo still works.', 'Arrange row', function () {
        var gap = 12, W = pageWidth(), n = list.length;
        var cols = Math.min(n, Math.max(1, Math.floor((W + gap) / (80 + gap))));
        var width = Math.max(1, Math.floor((W - gap * (cols - 1)) / cols));
        var top = Math.min.apply(null, list.map(function (e) { return e.y || 0; }));
        var y = top;
        for (var start = 0; start < n; start += cols) {
          var row = list.slice(start, start + cols), rowH = 0;
          row.forEach(function (e, c) {
            e.w = width; e.x = Math.round(c * (width + gap)); e.y = Math.round(y); e.zidx = start + c + 1;
            rowH = Math.max(rowH, heightOf(e));
          });
          y += rowH + gap;
        }
        commitUI('Blocks arranged in a row');
      });
    });

  add('layout-arrange-column', 'Layout', 'Arrange as a column', 'Give every block the full page width and stack them in order.',
    function () {
      var list = elsOnPage();
      if (!list.length) return toastMsg('This page is empty');
      var w = pageWidth();
      list.forEach(function (e) { e.w = w; e.x = 0; });
      if (typeof flowStack === 'function') flowStack(true);
      commitUI('Blocks stacked in one column');
    });

  add('layout-swap-next', 'Layout', 'Swap with the next block', 'Trade position and size with the next block down the page.',
    function () {
      var el = requireEl();
      if (!el || !requireDesktop()) return;
      var list = (state.els || []).slice().sort(function (a, b) { return (a.y || 0) - (b.y || 0) || (a.x || 0) - (b.x || 0); });
      var i = list.indexOf(el);
      var next = list[i + 1];
      if (i < 0 || !next) return toastMsg('There is no block below this one');
      ['x', 'y', 'w', 'h', 'zidx'].forEach(function (k) {
        var a = el[k], b = next[k];
        el[k] = b; next[k] = a;
      });
      commitUI('Swapped with ' + labelOf(next));
    });

  add('layout-snap-grid', 'Layout', 'Snap everything to the 8px grid', 'Round every block position and width to a tidy multiple of eight.',
    function () {
      var n = 0, W = pageWidth();
      elsOnPage().forEach(function (e) {
        if (e.locked) return;
        if (typeof e.w === 'number') e.w = Math.max(8, Math.min(W, Math.round(e.w / 8) * 8));
        if (typeof e.x === 'number') e.x = Math.max(0, Math.min(Math.max(0, W - (e.w || 0)), Math.round(e.x / 8) * 8));
        if (typeof e.y === 'number') e.y = Math.max(0, Math.round(e.y / 8) * 8);
        if (typeof e.h === 'number') e.h = Math.max(8, Math.round(e.h / 8) * 8);
        n++;
      });
      commitUI(n + ' blocks snapped');
    });

  add('layout-full-bleed', 'Layout', 'Make full width', 'Stretch the selected block from edge to edge.',
    function () {
      var el = requireEl(); if (!el || !requireDesktop()) return;
      el.w = pageWidth(); el.x = 0;
      commitUI('Block set to full width');
    });

  add('layout-match-widest', 'Layout', 'Match the widest block', 'Set the selected block to the widest width on the page.',
    function () {
      var el = requireEl();
      if (!el) return;
      var widest = (state.els || []).reduce(function (n, e) { return Math.max(n, e.w || 0); }, 0);
      if (!widest) return toastMsg('No width to copy');
      el.w = widest;
      commitUI('Width matched at ' + widest + ' pixels');
    });

  add('layout-reset-order', 'Layout', 'Rewrite the layer order', 'Number every block from top to bottom so stacking matches reading order.',
    function () {
      var list = (state.els || []).slice().sort(function (a, b) { return (a.y || 0) - (b.y || 0) || (a.x || 0) - (b.x || 0); });
      list.forEach(function (e, i) { e.zidx = i + 1; });
      commitUI('Layer order follows the page');
    });

  add('layout-centre-all', 'Layout', 'Centre every block', 'Centre each block horizontally on the page, keeping its vertical position.',
    function () {
      var n = 0;
      elsOnPage().forEach(function (e) {
        if (e.locked) return;
        e.x = Math.max(0, Math.round((pageWidth() - (e.w || 320)) / 2));
        n++;
      });
      commitUI(n + ' blocks centred');
    });

  add('layout-equal-heights', 'Layout', 'Equal block heights', 'Give every block the height of the tallest block on this page.',
    function () {
      var list = elsOnPage();
      if (!list.length) return toastMsg('This page is empty');
      var tallest = list.reduce(function (n, e) { return Math.max(n, heightOf(e)); }, 0);
      list.forEach(function (e) { e.h = tallest; });
      commitUI('Heights matched at ' + tallest + ' pixels');
    });

  add('layout-equal-space', 'Layout', 'Equal space with spacers', 'Add a spacer block between each selected block so every gap is the same height.',
    function () {
      if (typeof window.wfEqualSpace !== 'function') return toastMsg('The equal space tool is unavailable');
      window.wfEqualSpace();
    });

  add('layout-space-above', 'Layout', 'Add space above', 'Push the selected block twenty four pixels further down.',
    function () {
      var el = requireEl(); if (!el || !requireDesktop()) return;
      el.y = Math.max(0, (el.y || 0) + 24);
      commitUI('Moved down twenty four pixels');
    });

  add('layout-space-below', 'Layout', 'Close the gap above', 'Pull the selected block twenty four pixels up the page.',
    function () {
      var el = requireEl(); if (!el || !requireDesktop()) return;
      el.y = Math.max(0, (el.y || 0) - 24);
      commitUI('Moved up twenty four pixels');
    });

  add('layout-reset-positions', 'Layout', 'Reset every position', 'Restack the page from the top, discarding the current block positions.',
    function () {
      ask('Reset positions', 'Every block on this page will be restacked from the top. Text and styles stay. Undo is available.', 'Reset positions', function () {
        var list = (state.els || []).slice().sort(function (a, b) { return (a.y || 0) - (b.y || 0); });
        var y = 0;
        list.forEach(function (e) {
          e.y = Math.round(y);
          e.w = e.w || pageWidth();
          e.x = Math.max(0, Math.round((pageWidth() - e.w) / 2));
          y += heightOf(e) + 12;
        });
        commitUI('Positions reset');
      });
    });

  add('layout-fit-width-1200', 'Layout', 'Fit the 1200 pixel frame', 'Resize the selected block to a comfortable reading width and centre it.',
    function () {
      var el = requireEl(); if (!el || !requireDesktop()) return;
      el.w = Math.min(pageWidth(), 1200);
      el.x = Math.max(0, Math.round((pageWidth() - el.w) / 2));
      commitUI('Block fitted to 1200 pixels');
    });

  add('layout-lock-toggle', 'Layout', 'Lock or unlock this block', 'Prevent the selected block from being dragged or resized.',
    function () {
      var el = requireEl(); if (!el) return;
      el.locked = !el.locked;
      commitUI(el.locked ? 'Block locked' : 'Block unlocked');
    });

  add('layout-hide-toggle', 'Layout', 'Show or hide this block', 'Hide the selected block on this screen without deleting it.',
    function () {
      var el = requireEl(); if (!el) return;
      el.visible = el.visible === false;
      commitUI(el.visible === false ? 'Block hidden' : 'Block shown');
    });

  /* ============================================================
     Typography, twenty three tools
     ============================================================ */

  function baseSize(el) {
    return parseFloat(el.fs) || parseFloat(REG[el.type] && REG[el.type].d && REG[el.type].d.fs) || 16;
  }

  add('type-bigger', 'Typography', 'Increase the text size', 'Raise the selected block by two pixels.',
    function () {
      var el = requireEl(); if (!el) return;
      el.fs = Math.min(160, Math.round(baseSize(el) + 2));
      commitUI('Text size now ' + el.fs + ' pixels');
    });

  add('type-smaller', 'Typography', 'Decrease the text size', 'Lower the selected block by two pixels.',
    function () {
      var el = requireEl(); if (!el) return;
      el.fs = Math.max(8, Math.round(baseSize(el) - 2));
      commitUI('Text size now ' + el.fs + ' pixels');
    });

  add('type-reset-size', 'Typography', 'Use the default size', 'Clear the custom font size and fall back to the block default.',
    function () {
      var el = requireEl(); if (!el) return;
      delete el.fs;
      commitUI('Font size reset');
    });

  add('type-bold', 'Typography', 'Bold on or off', 'Toggle the 700 weight on the selected block.',
    function () {
      var el = requireEl(); if (!el) return;
      el.fw = String(el.fw) === '700' ? '400' : '700';
      commitUI(el.fw === '700' ? 'Bold applied' : 'Bold removed');
    });

  add('type-italic', 'Typography', 'Italic on or off', 'Toggle italic type on the selected block.',
    function () {
      var el = requireEl(); if (!el) return;
      el.fsi = !el.fsi;
      commitUI(el.fsi ? 'Italic applied' : 'Italic removed');
    });

  add('type-underline', 'Typography', 'Underline on or off', 'Toggle an underline on the selected block.',
    function () {
      var el = requireEl(); if (!el) return;
      el.tdu = !el.tdu;
      commitUI(el.tdu ? 'Underline applied' : 'Underline removed');
    });

  add('type-strike', 'Typography', 'Strikethrough on or off', 'Draw a line through the selected text.',
    function () {
      var el = requireEl(); if (!el) return;
      el.tds = !el.tds;
      commitUI(el.tds ? 'Strikethrough applied' : 'Strikethrough removed');
    });

  add('type-upper', 'Typography', 'Uppercase', 'Set the selected block to capitals without editing its text.',
    function () {
      var el = requireEl(); if (!el) return;
      el.tt = el.tt === 'uppercase' ? '' : 'uppercase';
      commitUI(el.tt ? 'Set in capitals' : 'Capital styling removed');
    });

  add('type-lower', 'Typography', 'Lowercase', 'Set the selected block in lowercase.',
    function () {
      var el = requireEl(); if (!el) return;
      el.tt = el.tt === 'lowercase' ? '' : 'lowercase';
      commitUI(el.tt ? 'Set in lowercase' : 'Capital styling removed');
    });

  add('type-title', 'Typography', 'Title case', 'Capitalise the first letter of each word in the text itself.',
    function () {
      var el = requireEl(); if (!el || !isProseType(el.type)) return toastMsg('Select a text block first');
      el.text = String(el.text || '').replace(/\w\S*/g, function (w) { return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); });
      commitUI('Text set in title case');
    });

  add('type-sentence', 'Typography', 'Sentence case', 'Lowercase the text, then capitalise the first letter of each sentence.',
    function () {
      var el = requireEl(); if (!el || !isProseType(el.type)) return toastMsg('Select a text block first');
      var text = String(el.text || '').toLowerCase();
      el.text = text.replace(/(^\s*\w|[.!?]\s+\w)/g, function (m) { return m.toUpperCase(); });
      commitUI('Text set in sentence case');
    });

  add('type-tracking-tight', 'Typography', 'Tighten letter spacing', 'Reduce tracking by half a pixel.',
    function () {
      var el = requireEl(); if (!el) return;
      var v = parseFloat(el.ls) || 0;
      el.ls = (v - 0.5).toFixed(1) + 'px';
      commitUI('Letter spacing ' + el.ls);
    });

  add('type-tracking-wide', 'Typography', 'Loosen letter spacing', 'Add half a pixel between letters.',
    function () {
      var el = requireEl(); if (!el) return;
      var v = parseFloat(el.ls) || 0;
      el.ls = (v + 0.5).toFixed(1) + 'px';
      commitUI('Letter spacing ' + el.ls);
    });

  add('type-leading-tight', 'Typography', 'Tighten line height', 'Bring lines closer together by a tenth.',
    function () {
      var el = requireEl(); if (!el) return;
      var v = parseFloat(el.lh) || 1.6;
      el.lh = Math.max(0.9, v - 0.1).toFixed(2);
      commitUI('Line height ' + el.lh);
    });

  add('type-leading-loose', 'Typography', 'Loosen line height', 'Open up the line height by a tenth.',
    function () {
      var el = requireEl(); if (!el) return;
      var v = parseFloat(el.lh) || 1.6;
      el.lh = Math.min(3, v + 0.1).toFixed(2);
      commitUI('Line height ' + el.lh);
    });

  add('type-hierarchy', 'Typography', 'Normalise heading sizes', 'Give every heading on this page a size that matches its level.',
    function () {
      var sizes = { h1: 48, h2: 34, h3: 26, h4: 20, h5: 17, h6: 14, display: 64, academicTitle: 34, gradientTitle: 44 };
      var n = 0;
      (state.els || []).forEach(function (el) {
        if (sizes[el.type] !== undefined) { el.fs = sizes[el.type]; n++; }
      });
      if (!n) return toastMsg('No headings on this page');
      commitUI(n + ' headings normalised');
    });

  add('type-strip', 'Typography', 'Strip formatting', 'Remove font size, colour, spacing, borders and effects, keeping the content and position.',
    function () {
      var el = requireEl(); if (!el) return;
      var keys = [];
      try { keys = typeof STYLE_KEYS !== 'undefined' ? STYLE_KEYS : []; } catch (e) { keys = []; }
      keys.forEach(function (k) { delete el[k]; });
      ['tf', 'fi', 'tr', 'an', 'anim', 'bf', 'cp', 'tsh'].forEach(function (k) { delete el[k]; });
      commitUI('Formatting stripped');
    });

  add('type-reading-time', 'Typography', 'Reading time report', 'Estimate how long each page takes to read at two hundred words a minute.',
    function () {
      var rows = (state.pages || []).map(function (p) {
        var words = (p.els || []).reduce(function (n, e) {
          return n + String(e.text || '').split(/\s+/).filter(Boolean).length;
        }, 0);
        var minutes = Math.max(1, Math.round(words / 200));
        return [esc(p.name), String(words), minutes + ' min'];
      });
      report('Reading time', table(rows, ['Page', 'Words', 'Reading time']), 'Counted from the text in text blocks. Two hundred words a minute.');
    });

  add('type-word-count', 'Typography', 'Word count for this page', 'Count words, characters, sentences and headings on the current page.',
    function () {
      var p = needPage(); if (!p) return;
      var words = 0, chars = 0, sentences = 0, headings = 0;
      (p.els || []).forEach(function (e) {
        var t = String(e.text || '');
        var w = t.split(/\s+/).filter(Boolean).length;
        words += w; chars += t.length;
        sentences += (t.match(/[.!?]+(\s|$)/g) || []).length;
        if (isHeading(e.type)) headings++;
      });
      report('Text statistics', '<div class="wfp-kpis"><div><b>' + words + '</b><span>Words</span></div><div><b>' + chars + '</b><span>Characters</span></div><div><b>' + sentences + '</b><span>Sentences</span></div><div><b>' + headings + '</b><span>Headings</span></div></div>', p.name + ' has ' + (p.els || []).length + ' blocks.');
    });

  add('type-measure', 'Typography', 'Set a reading measure', 'Cap paragraph width at sixty five characters for comfortable reading.',
    function () {
      var el = requireEl();
      if (!el || !/^(p|lead|quote|pullquote|textColumns|articleBody|abstractBlock)$/.test(el.type)) return toastMsg('Select a paragraph or text block first');
      el.mxw = '65ch';
      commitUI('Reading measure applied');
    });

  add('type-smart-quotes', 'Typography', 'Use curly quotation marks', 'Replace straight quotes and apostrophes across every page.',
    function () {
      var n = 0;
      eachElement(function (el) {
        if (!isProseType(el.type) || typeof el.text !== 'string' || !el.text) return;
        var t = el.text
          .replace(/(\w)'(\w)/g, '$1\u2019$2')
          .replace(/"([^"]+)"/g, '\u201c$1\u201d')
          .replace(/(^|[\s(])'/g, '$1\u2018');
        if (t !== el.text) { el.text = t; n++; }
      });
      commitUI(n + ' blocks cleaned up');
    });

  add('type-clean-spaces', 'Typography', 'Fix double spaces', 'Collapse repeated spaces and trim each line of text.',
    function () {
      var n = 0;
      eachElement(function (el) {
        if (!isProseType(el.type) || typeof el.text !== 'string' || !el.text) return;
        var t = el.text.split('\n').map(function (line) {
          return line.replace(/[ \t]{2,}/g, ' ').trim();
        }).join('\n');
        if (t !== el.text) { el.text = t; n++; }
      });
      commitUI(n + ' blocks tidied');
    });

  add('type-font-heading', 'Typography', 'Use the heading font', 'Apply the site heading typeface to the selected block.',
    function () {
      var el = requireEl(); if (!el) return;
      el.ff = state.theme.head;
      commitUI('Heading font applied');
    });

  add('type-font-body', 'Typography', 'Use the body font', 'Apply the site body typeface to the selected block.',
    function () {
      var el = requireEl(); if (!el) return;
      el.ff = state.theme.body;
      commitUI('Body font applied');
    });

  add('type-weight-cycle', 'Typography', 'Cycle the font weight', 'Step through light, regular, medium, semibold, bold and heavy.',
    function () {
      var el = requireEl(); if (!el) return;
      var weights = ['300', '400', '500', '600', '700', '800'];
      var i = weights.indexOf(String(el.fw || '400'));
      el.fw = weights[(i + 1) % weights.length];
      commitUI('Weight ' + el.fw);
    });

  add('type-align-cycle', 'Typography', 'Cycle the text alignment', 'Move between left, centre, right and justified text.',
    function () {
      var el = requireEl(); if (!el) return;
      var order = ['left', 'center', 'right', 'justify'];
      var current = el.ta || 'left';
      var i = order.indexOf(current);
      el.ta = order[(i + 1) % order.length];
      commitUI('Text aligned ' + el.ta);
    });

  add('type-highlight', 'Typography', 'Highlight this text', 'Add a soft marker highlight behind the selected block.',
    function () {
      var el = requireEl(); if (!el) return;
      el.bg = '#fff3b8';
      el.pad = '2px 6px';
      el.br = 3;
      commitUI('Highlight applied');
    });

  add('type-serif-toggle', 'Typography', 'Serif and sans toggle', 'Switch the selected block between the site serif and sans body faces.',
    function () {
      var el = requireEl(); if (!el) return;
      el.ff = /Georgia|serif/i.test(String(el.ff || '')) ? state.theme.body : 'Georgia,serif';
      commitUI('Typeface switched');
    });

  /* ============================================================
     Colour, sixteen tools
     ============================================================ */

  var PALETTES = [
    { name: 'Forge blue', accent: '#2f5bea', tint: '#f8f9fb', ink: '#101318' },
    { name: 'Forest', accent: '#0b7a4b', tint: '#f2f8f4', ink: '#101a14' },
    { name: 'Clay', accent: '#b45309', tint: '#fbf6ee', ink: '#1b1510' },
    { name: 'Plum', accent: '#7c3aed', tint: '#f7f4ff', ink: '#151020' },
    { name: 'Ocean', accent: '#0e7490', tint: '#f0f8fa', ink: '#0d171a' },
    { name: 'Rose', accent: '#be123c', tint: '#fdf3f5', ink: '#1c1013' },
    { name: 'Graphite', accent: '#3d444f', tint: '#f6f7f9', ink: '#101318' },
    { name: 'Citrus', accent: '#4d7c0f', tint: '#f6f9ef', ink: '#141a0d' }
  ];

  function setTheme(patch, message) {
    Object.assign(state.theme, patch);
    themeRefresh(message);
  }

  add('colour-accent-text', 'Colour', 'Colour the text with the accent', 'Set the selected block to the site accent colour.',
    function () {
      var el = requireEl(); if (!el) return;
      el.col = state.theme.accent;
      el.forceCol = true;
      commitUI('Text set to the accent colour');
    });

  add('colour-accent-bg', 'Colour', 'Fill with the accent', 'Give the selected block the accent background and white text.',
    function () {
      var el = requireEl(); if (!el) return;
      el.bg = state.theme.accent;
      el.col = '#ffffff';
      el.forceCol = true;
      commitUI('Accent fill applied');
    });

  add('colour-tint-bg', 'Colour', 'Tint the background', 'Use a very light mix of the accent as the background.',
    function () {
      var el = requireEl(); if (!el) return;
      el.bg = tint(state.theme.accent, 0.92);
      commitUI('Tinted background applied');
    });

  add('colour-shade-bg', 'Colour', 'Shade the background', 'Use a deeper mix of the accent as the background.',
    function () {
      var el = requireEl(); if (!el) return;
      el.bg = shade(state.theme.accent, 0.22);
      el.col = '#ffffff';
      el.forceCol = true;
      commitUI('Shaded background applied');
    });

  add('colour-muted-text', 'Colour', 'Use the muted text colour', 'Set the selected block to the site secondary ink.',
    function () {
      var el = requireEl(); if (!el) return;
      el.col = state.theme.mu || '#6d7480';
      el.forceCol = true;
      commitUI('Muted text colour applied');
    });

  add('colour-theme-dark', 'Colour', 'Switch to a dark theme', 'Turn the site surfaces dark while keeping the accent.',
    function () {
      setTheme({ bg: '#0e1117', ink: '#f2f5f9', mu: '#a3adbb', line: '#26303d', tint: '#141a22' }, 'Dark theme applied');
    });

  add('colour-theme-light', 'Colour', 'Return to a light theme', 'Reset the surfaces to white and near black ink.',
    function () {
      setTheme({ bg: '#ffffff', ink: '#101318', mu: '#6d7480', line: '#e4e7ec', tint: '#f8f9fb' }, 'Light theme restored');
    });

  add('colour-theme-pastel', 'Colour', 'Soften to a pastel theme', 'Lighten the accent and the tint without changing the layout.',
    function () {
      var accent = tint(state.theme.accent, 0.42);
      setTheme({ accent: accent, tint: tint(accent, 0.9), line: tint(accent, 0.72), bg: '#ffffff', ink: '#101318', mu: '#6d7480' }, 'Pastel theme applied');
    });

  add('colour-theme-mono', 'Colour', 'Use a single ink palette', 'Remove colour from the theme and work in graphite.',
    function () {
      setTheme({ accent: '#3d444f', tint: '#f6f7f9', line: '#e2e5ea', bg: '#ffffff', ink: '#101318', mu: '#6d7480' }, 'Monochrome palette applied');
    });

  add('colour-complement', 'Colour', 'Complement the accent', 'Rotate the accent half way around the colour wheel.',
    function () {
      var next = hueShift(state.theme.accent, 180);
      setTheme({ accent: next, tint: tint(next, 0.92) }, 'Accent changed to ' + next);
    });

  add('colour-palette-cycle', 'Colour', 'Try the next palette', 'Step through eight ready made palettes for the whole site.',
    function () {
      var index = -1;
      PALETTES.forEach(function (p, i) { if (p.accent.toLowerCase() === String(state.theme.accent).toLowerCase()) index = i; });
      var next = PALETTES[(index + 1) % PALETTES.length];
      setTheme({ accent: next.accent, tint: next.tint, ink: next.ink }, 'Palette: ' + next.name);
    });

  add('colour-copy-hex', 'Colour', 'Copy the colour value', 'Copy the selected block colour, or the accent when nothing is selected.',
    function () {
      var el = currentEl();
      var value = el && isHex(el.col) ? el.col : (el && isHex(el.bg) ? el.bg : state.theme.accent);
      if (typeof copyText === 'function') {
        copyText(value).then(function (ok) { toastMsg(ok ? value + ' copied' : 'Copy failed, the value is ' + value); });
      } else toastMsg(value);
    });

  add('colour-contrast', 'Colour', 'Check text contrast', 'Measure the contrast of the selected text against its background.',
    function () {
      var el = requireEl(); if (!el) return;
      var fg = isHex(el.col) ? el.col : (state.theme.ink || '#101318');
      var bg = isHex(el.bg) ? el.bg : (isHex(state.theme.bg) ? state.theme.bg : '#ffffff');
      var ratio = contrast(fg, bg);
      var grade = ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'Large text only' : 'Too low';
      report('Contrast check', '<div class="wfp-kpis"><div><b>' + ratio.toFixed(2) + ':1</b><span>Ratio</span></div><div><b>' + grade + '</b><span>Result</span></div></div>' +
        '<div class="wfp-swatches"><span style="background:' + esc(bg) + ';color:' + esc(fg) + '">Sample text on the real colours</span></div>' +
        '<p class="wfp-p">Small text needs 4.5 to 1. Large text over 24 pixels, or 19 pixels bold, needs 3 to 1.</p>', labelOf(el));
    });

  add('colour-palette-report', 'Colour', 'List every colour in the site', 'Count the colours used by the theme and the blocks on every page.',
    function () {
      var counts = {};
      ['accent', 'ink', 'mu', 'line', 'tint', 'bg'].forEach(function (k) {
        var v = state.theme[k];
        if (isHex(v)) counts[v.toLowerCase()] = (counts[v.toLowerCase()] || 0) + 1;
      });
      eachElement(function (el) {
        ['col', 'bg'].forEach(function (k) {
          if (isHex(el[k])) counts[String(el[k]).toLowerCase()] = (counts[String(el[k]).toLowerCase()] || 0) + 1;
        });
      });
      var list = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; });
      if (!list.length) return toastMsg('The site uses theme defaults only');
      var swatches = list.map(function (hex) {
        return '<div class="wfp-swatch"><i style="background:' + hex + '"></i><b>' + hex + '</b><span>' + counts[hex] + ' use' + (counts[hex] === 1 ? '' : 's') + '</span></div>';
      }).join('');
      report('Site palette', '<div class="wfp-swatch-grid">' + swatches + '</div>', list.length + ' distinct colours across the theme and blocks.');
    });

  add('colour-invert', 'Colour', 'Swap text and background', 'Trade the selected block text and background colours.',
    function () {
      var el = requireEl(); if (!el) return;
      if (!isHex(el.col) || !isHex(el.bg)) return toastMsg('Set both a text and a background colour first');
      var fg = el.col; el.col = el.bg; el.bg = fg;
      el.forceCol = !!String(el.col || '').trim();
      commitUI('Colours swapped');
    });

  add('colour-fix-contrast', 'Colour', 'Deepen a weak accent', 'Darken or lighten the accent until it reaches 4.5 to 1 against the page background.',
    function () {
      var bg = isHex(state.theme.bg) ? state.theme.bg : '#ffffff';
      var accent = state.theme.accent;
      var lightBg = luminance(bg) > 0.55;
      var guard = 0;
      while (contrast(accent, bg) < 4.5 && guard < 40) {
        accent = lightBg ? shade(accent, 0.05) : tint(accent, 0.05);
        guard++;
      }
      if (guard === 0) return toastMsg('The accent already passes at ' + contrast(accent, bg).toFixed(1) + ' to 1');
      setTheme({ accent: accent }, 'Accent changed to ' + accent + ' at ' + contrast(accent, bg).toFixed(1) + ' to 1');
    });

  add('colour-accent-underline', 'Colour', 'Accent underline', 'Add a two pixel accent underline to the selected heading.',
    function () {
      var el = requireEl(); if (!el) return;
      el.bb = '2px solid ' + state.theme.accent;
      el.pb = 6;
      commitUI('Accent underline added');
    });

  /* ============================================================
     Spacing and size, twenty one tools
     ============================================================ */

  add('size-pad-none', 'Spacing', 'Remove the padding', 'Drop all inner padding from the selected block.',
    function () { var el = requireEl(); if (!el) return; el.pad = '0'; commitUI('Padding removed'); });

  add('size-pad-small', 'Spacing', 'Small padding', 'Set eight pixels of inner padding.',
    function () { var el = requireEl(); if (!el) return; el.pad = '8px'; commitUI('Small padding applied'); });

  add('size-pad-medium', 'Spacing', 'Medium padding', 'Set eighteen pixels of inner padding.',
    function () { var el = requireEl(); if (!el) return; el.pad = '18px'; commitUI('Medium padding applied'); });

  add('size-pad-large', 'Spacing', 'Large padding', 'Set thirty two pixels of inner padding.',
    function () { var el = requireEl(); if (!el) return; el.pad = '32px'; commitUI('Large padding applied'); });

  add('size-radius-none', 'Spacing', 'Square corners', 'Remove the corner radius from the selected block.',
    function () { var el = requireEl(); if (!el) return; el.br = 0; commitUI('Corners squared'); });

  add('size-radius-round', 'Spacing', 'Fully rounded corners', 'Round the selected block into a pill shape.',
    function () { var el = requireEl(); if (!el) return; el.br = 999; commitUI('Corners rounded'); });

  add('size-border', 'Spacing', 'Add a one pixel border', 'Draw a hairline border in the site line colour.',
    function () { var el = requireEl(); if (!el) return; el.bd = '1px solid ' + (state.theme.line || '#e4e7ec'); commitUI('Border added'); });

  add('size-shadow', 'Spacing', 'Add a raised shadow', 'Lift the selected block off the page with the raised shadow.',
    function () { var el = requireEl(); if (!el) return; el.bs = SD.SHADOWS.raised; commitUI('Shadow applied'); });

  add('size-opacity-half', 'Spacing', 'Set fifty percent opacity', 'Fade the selected block to half strength.',
    function () { var el = requireEl(); if (!el) return; el.op = 50; commitUI('Opacity set to fifty percent'); });

  add('size-opacity-full', 'Spacing', 'Restore full opacity', 'Bring the selected block back to solid.',
    function () { var el = requireEl(); if (!el) return; el.op = 100; commitUI('Opacity restored'); });

  function widthPreset(pct, message) {
    var el = requireEl(); if (!el || !requireDesktop()) return;
    el.w = Math.max(60, Math.round(pageWidth() * pct / 100));
    el.x = Math.max(0, Math.round((pageWidth() - el.w) / 2));
    commitUI(message);
  }

  add('size-width-full', 'Spacing', 'Full width', 'Set the selected block to one hundred percent of the page.',
    function () { widthPreset(100, 'Set to full width'); });

  add('size-width-three-quarter', 'Spacing', 'Three quarter width', 'Set the selected block to seventy five percent of the page.',
    function () { widthPreset(75, 'Set to three quarter width'); });

  add('size-width-half', 'Spacing', 'Half width', 'Set the selected block to fifty percent of the page.',
    function () { widthPreset(50, 'Set to half width'); });

  add('size-width-third', 'Spacing', 'One third width', 'Set the selected block to a third of the page.',
    function () { widthPreset(33, 'Set to one third width'); });

  add('size-aspect-wide', 'Spacing', 'Wide 16 by 9 shape', 'Force a wide media proportion on the selected block.',
    function () { var el = requireEl(); if (!el) return; el.asp = '16 / 9'; commitUI('Wide aspect ratio applied'); });

  add('size-aspect-square', 'Spacing', 'Square 1 by 1 shape', 'Force a square proportion on the selected block.',
    function () { var el = requireEl(); if (!el) return; el.asp = '1 / 1'; commitUI('Square aspect ratio applied'); });

  add('size-reset', 'Spacing', 'Reset width and height', 'Return the selected block to the size it was created with.',
    function () {
      var el = requireEl(); if (!el) return;
      var d = (REG[el.type] && REG[el.type].d) || {};
      var W = pageWidth();
      el.w = Math.min(d.w || 620, W);
      el.x = Math.max(0, Math.min(Number(el.x) || 0, Math.max(0, W - el.w)));
      el.h = d.h === undefined ? 'auto' : d.h;
      delete el.asp; delete el.minh; delete el.maxh; delete el.miw;
      commitUI('Size reset');
    });

  add('size-scale-up', 'Spacing', 'Grow by five percent', 'Enlarge the selected block and its height together.',
    function () {
      var el = requireEl(); if (!el || !requireDesktop()) return;
      el.w = Math.round((el.w || 320) * 1.05);
      if (typeof el.h === 'number') el.h = Math.round(el.h * 1.05);
      commitUI('Block grown by five percent');
    });

  add('size-scale-down', 'Spacing', 'Shrink by five percent', 'Reduce the selected block and its height together.',
    function () {
      var el = requireEl(); if (!el || !requireDesktop()) return;
      el.w = Math.max(80, Math.round((el.w || 320) * 0.95));
      if (typeof el.h === 'number') el.h = Math.max(40, Math.round(el.h * 0.95));
      commitUI('Block shrunk by five percent');
    });

  add('size-tall-section', 'Spacing', 'Make a tall section', 'Give the selected block a minimum height of seventy percent of the screen.',
    function () { var el = requireEl(); if (!el) return; el.minh = '70vh'; commitUI('Tall section applied'); });

  add('size-glass', 'Spacing', 'Frosted glass surface', 'Add a translucent background with a blur behind the selected block.',
    function () {
      var el = requireEl(); if (!el) return;
      el.bf = 'blur(14px)';
      el.bg = 'rgba(255,255,255,.62)';
      el.bd = '1px solid rgba(255,255,255,.7)';
      el.br = 16;
      commitUI('Glass surface applied');
    });

  add('size-circle', 'Spacing', 'Make it circular', 'Round the selected block into a circle and keep it square.',
    function () { var el = requireEl(); if (!el) return; el.br = 999; el.asp = '1 / 1'; commitUI('Circular shape applied'); });

  add('size-reset-effects', 'Spacing', 'Clear transforms and filters', 'Remove rotation, filters, animation and blend modes from the selection.',
    function () {
      var el = requireEl(); if (!el) return;
      ['tf', 'fi', 'tr', 'bm', 'an', 'anim', 'bf', 'cp', 'tsh'].forEach(function (k) { delete el[k]; });
      commitUI('Effects cleared');
    });

  /* ============================================================
     Pages, sixteen tools
     ============================================================ */

  function openPage(p) {
    state.pageId = p.id;
    state.sel = null;
    pageRefresh('Opened ' + p.name);
  }

  add('pages-map', 'Pages', 'Page map', 'See every page, its address, its title and how many blocks it holds.',
    function () {
      var rows = (state.pages || []).map(function (p, i) {
        return [String(i + 1), esc(p.name), esc('#/' + p.slug), esc(p.title || 'not set'), String((p.els || []).length)];
      });
      report('Page map', table(rows, ['Number', 'Page', 'Address', 'Title', 'Blocks']), state.pages.length + ' pages in this website.');
    });

  add('pages-duplicate', 'Pages', 'Duplicate this page', 'Create a copy of the open page with fresh block identifiers.',
    function () {
      if (typeof duplicatePage === 'function') { duplicatePage(); }
      else toastMsg('Duplication is unavailable');
    });

  add('pages-move-up', 'Pages', 'Move this page earlier', 'Shift the page one place up in the menu and export order.',
    function () { if (typeof movePage === 'function') movePage(-1); });

  add('pages-move-down', 'Pages', 'Move this page later', 'Shift the page one place down in the menu and export order.',
    function () { if (typeof movePage === 'function') movePage(1); });

  add('pages-rename', 'Pages', 'Rename this page', 'Change the page name while keeping its address.',
    function () {
      var p = needPage(); if (!p) return;
      promptText('Rename page', 'The new name appears in the menu, the dashboard and the export.', 'Page name', p.name, function (v) {
        p.name = v;
        pageRefresh('Page renamed to ' + v);
      });
    });

  add('pages-clean-empty', 'Pages', 'Remove empty pages', 'Delete every page that has no blocks, keeping the first page.',
    function () {
      var empty = (state.pages || []).filter(function (p, i) { return i > 0 && !(p.els || []).length; });
      if (!empty.length) return toastMsg('No empty pages to remove');
      ask('Remove empty pages', empty.length + ' page' + (empty.length === 1 ? ' has' : 's have') + ' no blocks. They will be deleted. Undo works.', 'Remove pages', function () {
        state.pages = state.pages.filter(function (p, i) { return !(i > 0 && !(p.els || []).length); });
        if (!state.pages.some(function (p) { return p.id === state.pageId; })) state.pageId = state.pages[0].id;
        pageRefresh(empty.length + ' empty pages removed');
      });
    });

  add('pages-merge-next', 'Pages', 'Merge the next page into this one', 'Append every block from the following page and delete that page.',
    function () {
      var p = needPage(); if (!p) return;
      var i = state.pages.indexOf(p);
      var next = state.pages[i + 1];
      if (!next) return toastMsg('There is no page after this one');
      ask('Merge pages', 'Every block from ' + next.name + ' will be added to ' + p.name + ' and ' + next.name + ' will be deleted. Undo works.', 'Merge pages', function () {
        var bottom = (p.els || []).reduce(function (m, e) { return Math.max(m, (Number(e.y) || 0) + heightOf(e)); }, 0);
        var offset = bottom + 24;
        (next.els || []).forEach(function (el) {
          var copy = cloneElement(el);
          copy.y = Math.round((Number(copy.y) || 0) + offset);
          p.els.push(copy);
        });
        state.pages.splice(i + 1, 1);
        pageRefresh('Merged ' + next.name + ' into ' + p.name);
      });
    });

  add('pages-split-here', 'Pages', 'Split the page at this block', 'Move the selected block and everything after it onto a new page.',
    function () {
      var el = requireEl();
      var p = needPage();
      if (!el || !p) return;
      var index = state.els.indexOf(el);
      if (index < 0) return;
      if (index === 0) return toastMsg('There is nothing before this block to keep on the page');
      ask('Split the page', 'This block and the ' + (state.els.length - index - 1) + ' after it will move to a new page called ' + p.name + ' part two.', 'Split page', function () {
        var moved = state.els.splice(index);
        var minY = moved.reduce(function (m, e) { return Math.min(m, Number(e.y) || 0); }, Infinity);
        if (isFinite(minY)) moved.forEach(function (e) { e.y = Math.max(0, Math.round((Number(e.y) || 0) - minY)); });
        var copy = newPage(p.name + ' part two', uniqueSlug((p.slug || p.name) + '2'), moved);
        state.pages.splice(state.pages.indexOf(p) + 1, 0, copy);
        state.pageId = copy.id; state.sel = null;
        pageRefresh('Page split into two');
      });
    });

  add('pages-from-selection', 'Pages', 'New page from this block', 'Create a page that starts with a copy of the selected block.',
    function () {
      var el = requireEl(); if (!el) return;
      var copy = cloneElement(el);
      copy.y = 0;
      var pg = newPage('New page', uniqueSlug('newpage'), [copy]);
      state.pages.push(pg);
      openPage(pg);
    });

  add('pages-fix-links', 'Pages', 'Repair internal links', 'Point any link at a missing page back to the first page.',
    function () {
      var slugs = pageSlugList();
      var fixed = 0;
      eachElement(function (el) {
        if (typeof el.href !== 'string' || el.href.indexOf('#/') !== 0) return;
        var slug = el.href.slice(2);
        if (slug && slugs.indexOf(slug) < 0) { el.href = '#/'; fixed++; }
      });
      commitUI(fixed ? fixed + ' links repaired' : 'Every internal link already points at a real page');
    });

  add('pages-back-to-top', 'Pages', 'Add a back to top link', 'Place a small link at the end of the page that returns to the top.',
    function () {
      addEl('rawHtml', {
        w: pageWidth(),
        html: '<div style="text-align:center;padding:18px 0"><a href="#top" style="font-size:12px;font-weight:600;color:var(--wf-ac);text-decoration:none">Back to top</a></div>'
      });
      toastMsg('Back to top link added');
    });

  add('pages-breadcrumb', 'Pages', 'Add a breadcrumb', 'Place a home and current page trail at the end of the page.',
    function () {
      var p = needPage(); if (!p) return;
      var first = state.pages[0];
      addEl('rawHtml', {
        w: pageWidth(),
        html: '<div style="padding:12px 0;font-size:12px;color:var(--wf-mu)"><a href="#/" style="color:inherit;text-decoration:none">' + esc(first.name) + '</a> / <b style="color:var(--wf-ink)">' + esc(p.name) + '</b></div>'
      });
      toastMsg('Breadcrumb added');
    });

  add('pages-footer', 'Pages', 'Add a site footer', 'Place a footer with the site name and two link slots at the end.',
    function () {
      addEl('footer', { text: state.name + '|Privacy|Contact' });
      toastMsg('Footer added');
    });

  add('pages-404', 'Pages', 'Create a 404 page', 'Add a not found page with a clear message and a way home.',
    function () {
      if (state.pages.some(function (p) { return p.slug === '404'; })) return toastMsg('This site already has a 404 page');
      var els = [];
      els.push(newEl('h1', { text: 'That page is not here', x: 0, y: 0, w: pageWidth(), ta: 'center' }));
      els.push(newEl('p', { text: 'The address may have changed. Use the button below to return to the start.', x: 0, y: 120, w: pageWidth(), ta: 'center' }));
      els.push(newEl('button', { text: 'Back to the home page', href: '#/', x: 0, y: 220, w: 240, ta: 'center' }));
      var pg = newPage('Page not found', '404', els);
      pg.title = 'Page not found | ' + state.name;
      pg.desc = 'The page you asked for does not exist. Return to the home page to continue.';
      state.pages.push(pg);
      openPage(pg);
      toastMsg('404 page created');
    });

  add('pages-toc', 'Pages', 'Add a contents list', 'Place a numbered list of this page headings near the end.',
    function () {
      var p = needPage(); if (!p) return;
      var heads = (p.els || []).filter(function (e) { return isHeading(e.type) && String(e.text || '').trim(); });
      if (!heads.length) return toastMsg('Add a heading first');
      var items = heads.map(function (e, i) {
        return '<div style="display:flex;gap:10px;padding:6px 0;border-bottom:1px solid var(--wf-line)"><span style="font-family:var(--wf-mono);font-size:10px;color:var(--wf-mu)">' + String(i + 1).padStart(2, '0') + '</span><span style="font-size:13px">' + esc(String(e.text).split('\n')[0]) + '</span></div>';
      }).join('');
      addEl('rawHtml', { w: 620, html: '<div class="wfc" style="padding:8px 0"><div style="font-size:10px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--wf-mu);margin-bottom:8px">On this page</div>' + items + '</div>' });
      toastMsg('Contents list added');
    });

  add('pages-menu', 'Pages', 'Add a full page menu', 'Insert a text menu that links to every page in the site.',
    function () {
      var links = state.pages.map(function (p) {
        return '<a href="#/' + esc(p.slug) + '" style="display:block;padding:7px 0;font-size:13px;color:inherit;text-decoration:none;border-bottom:1px solid var(--wf-line)">' + esc(p.name) + '</a>';
      }).join('');
      addEl('rawHtml', { w: 420, html: '<div class="wfc" style="padding:10px 14px;border:1px solid var(--wf-line);border-radius:10px;background:var(--wf-tint,#fff)"><div style="font-size:10px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--wf-mu);margin-bottom:4px">Pages</div>' + links + '</div>' });
      toastMsg('Page menu added');
    });

  add('pages-print-list', 'Pages', 'Print the page list', 'Open a printable summary of every page and its blocks.',
    function () {
      var rows = state.pages.map(function (p, i) { return [String(i + 1), esc(p.name), esc(p.slug), String((p.els || []).length)]; });
      var win = window.open('', '_blank');
      if (!win) return toastMsg('The browser blocked the print view');
      win.document.write('<!DOCTYPE html><html><head><title>' + esc(state.name) + ' pages</title><style>body{font-family:system-ui,sans-serif;padding:32px;color:#101318}table{width:100%;border-collapse:collapse;font-size:13px}th,td{text-align:left;padding:8px;border-bottom:1px solid #e4e7ec}h1{font-size:22px}</style></head><body><h1>' + esc(state.name) + '</h1>' +
        '<table><thead><tr><th>Number</th><th>Page</th><th>Address</th><th>Blocks</th></tr></thead><tbody>' +
        rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') +
        '</tbody></table></body></html>');
      win.document.close(); win.focus(); win.print();
    });

  /* ============================================================
     Content, fifteen tools
     ============================================================ */

  var PLACEHOLDERS = [
    { re: /lorem ipsum[^.!?\n]*[.!?]?/gi, to: 'Write the detail that belongs in this section.' },
    { re: /\b(todo|tbd)\b/gi, to: 'Add the missing detail.' },
    { re: /your text here/gi, to: 'A short line about this section.' },
    { re: /click here/gi, to: 'Open the page' },
    { re: /read more/gi, to: 'Read the full story' },
    { re: /coming soon/gi, to: 'Opening shortly' }
  ];

  function placeholderHits() {
    var hits = [];
    eachElement(function (el, page) {
      var text = textField(el);
      if (!text) return;
      PLACEHOLDERS.forEach(function (p) {
        p.re.lastIndex = 0;
        if (p.re.test(text)) hits.push({ page: page.name, el: el, match: text.slice(0, 90) });
      });
    });
    return hits;
  }

  add('content-find', 'Content', 'Find and replace text', 'Open the studio finder to search text, links and alt text on every page.',
    function () {
      if (typeof openModal !== 'function') return toastMsg('The finder is unavailable');
      openModal('m-find');
      setTimeout(function () { var q = document.getElementById('findQ'); if (q) q.focus(); }, 60);
    });

  add('content-placeholder-report', 'Content', 'Find placeholder copy', 'List every block that still holds placeholder or filler wording.',
    function () {
      var hits = placeholderHits();
      if (!hits.length) return report('Placeholder copy', '<p class="wfp-p">No placeholder wording was found. Every text block has real copy.</p>', 'Checked all pages.');
      var rows = hits.map(function (h) { return [esc(h.page), esc(labelOf(h.el)), esc(h.match)]; });
      report('Placeholder copy', table(rows, ['Page', 'Block', 'Text']) + '<p class="wfp-p">Run “Replace placeholder wording” to fix all of them in one pass.</p>', hits.length + ' blocks need attention.');
    });

  add('content-placeholder-fix', 'Content', 'Replace placeholder wording', 'Swap common filler phrases for plain, useful sentences.',
    function () {
      var changed = 0;
      eachElement(function (el) {
        if (typeof el.text !== 'string' || !el.text) return;
        var text = el.text;
        PLACEHOLDERS.forEach(function (p) {
          p.re.lastIndex = 0;
          text = text.replace(p.re, p.to);
        });
        if (text !== el.text) { el.text = text; changed++; }
      });
      commitUI(changed ? changed + ' blocks rewritten' : 'No placeholder wording found');
    });

  add('content-alt-fill', 'Content', 'Fill missing image descriptions', 'Give every image without alt text a short, honest description.',
    function () {
      var n = 0;
      eachElement(function (el, page) {
        if (!isImageEl(el) || el.alt) return;
        el.alt = (el.name || (REG[el.type] && REG[el.type].lb) || 'Image') + ' on the ' + page.name + ' page';
        n++;
      });
      commitUI(n ? n + ' images described' : 'Every image already has a description');
    });

  add('content-link-fix', 'Content', 'Replace empty links', 'Point placeholder links at the first page of the site.',
    function () {
      var home = state.pages[0] ? state.pages[0].slug : 'home';
      var n = 0;
      eachElement(function (el) {
        if (typeof el.href !== 'string') return;
        if (el.href === '#' || el.href === '' || /^javascript:/i.test(el.href)) { el.href = '#/' + home; n++; }
      });
      commitUI(n ? n + ' links given a destination' : 'Every link already has a destination');
    });

  add('content-mailto', 'Content', 'Turn an email into a mail link', 'Find an email address in the selected text and make it a mailto link.',
    function () {
      var el = requireEl(); if (!el) return;
      if (!canHoldHref(el)) return toastMsg('Select a button or link block first. This block cannot hold a link.');
      var match = String(el.text || '').match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i);
      if (!match) return toastMsg('No email address found in this block');
      el.href = 'mailto:' + match[0];
      commitUI('Mail link set to ' + match[0]);
    });

  add('content-tel', 'Content', 'Turn a number into a call link', 'Find a phone number in the selected text and make it a tel link.',
    function () {
      var el = requireEl(); if (!el) return;
      if (!canHoldHref(el)) return toastMsg('Select a button or link block first. This block cannot hold a link.');
      var match = String(el.text || '').match(/(\+?\d[\d\s().-]{6,}\d)/);
      if (!match) return toastMsg('No phone number found in this block');
      el.href = 'tel:' + match[1].replace(/[^+\d]/g, '');
      commitUI('Call link set');
    });

  add('content-remove-empty', 'Content', 'Remove empty blocks', 'Delete text blocks with no text and media blocks with no source.',
    function () {
      var empty = (state.els || []).filter(function (el) {
        if (isTextType(el.type) && !String(el.text || '').trim()) return true;
        if (/^(img|imgRounded|figure|coverImage|heroImage)$/.test(el.type) && !el.src) return true;
        return false;
      });
      if (!empty.length) return toastMsg('No empty blocks on this page');
      ask('Remove empty blocks', empty.length + ' blocks on this page have nothing in them. Remove them all? Undo still works.', 'Remove blocks', function () {
        state.els = state.els.filter(function (el) { return empty.indexOf(el) < 0; });
        if (empty.some(function (e) { return e.id === state.sel; })) state.sel = null;
        commitUI(empty.length + ' empty blocks removed');
      });
    });

  add('content-clone-all', 'Content', 'Copy this block to every page', 'Add the selected block to the end of each other page in the site.',
    function () {
      var el = requireEl(); if (!el) return;
      var n = 0;
      state.pages.forEach(function (p) {
        if (p.id === state.pageId) return;
        var copy = cloneElement(el);
        var bottom = (p.els || []).reduce(function (m, e) { return Math.max(m, (e.y || 0) + heightOf(e)); }, 0);
        copy.y = bottom + 16;
        p.els.push(copy);
        n++;
      });
      commitUI(n ? 'Copied to ' + n + ' other pages' : 'This is the only page in the site');
    });

  add('content-inventory', 'Content', 'Content inventory', 'Count every block type across the whole site.',
    function () {
      var counts = {};
      eachElement(function (el) { counts[el.type] = (counts[el.type] || 0) + 1; });
      var rows = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).map(function (type) {
        return [esc((REG[type] && REG[type].lb) || type), esc((REG[type] && REG[type].cat) || 'Other'), String(counts[type])];
      });
      report('Content inventory', table(rows, ['Block', 'Category', 'Count']), state.pages.length + ' pages, ' + rows.length + ' block types.');
    });

  add('content-export-text', 'Content', 'Export all the writing', 'Download every text block as a plain text file, page by page.',
    function () {
      var out = [state.name, 'Exported from WebForge Studio', ''];
      state.pages.forEach(function (p) {
        out.push('=== ' + p.name + ' (#/' + p.slug + ') ===');
        (p.els || []).forEach(function (el) {
          if (!isTextType(el.type) || !String(el.text || '').trim()) return;
          out.push(String(el.text).trim());
        });
        out.push('');
      });
      downloadFile(safeFileName(state.name) + '-copy.txt', out.join('\n'), 'text/plain');
    });

  add('content-clear-text', 'Content', 'Clear the selected text', 'Empty the selected block so you can write something new.',
    function () {
      var el = requireEl(); if (!el) return;
      if (!isTextType(el.type)) return toastMsg('Select a text block first');
      ask('Clear this text', 'The writing in ' + labelOf(el) + ' will be removed. The style and position stay. Undo works.', 'Clear text', function () {
        el.text = '';
        commitUI('Text cleared');
      });
    });

  add('content-date', 'Content', 'Write today\u2019s date', 'Put the current date into the selected text block.',
    function () {
      var el = requireEl(); if (!el || !isTextType(el.type)) return toastMsg('Select a text block first');
      el.text = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
      commitUI('Date written');
    });

  add('content-next-page', 'Content', 'Copy this block to the next page', 'Duplicate the selection at the end of the following page.',
    function () {
      var el = requireEl(); if (!el) return;
      var i = state.pages.findIndex(function (p) { return p.id === state.pageId; });
      var next = state.pages[i + 1];
      if (!next) return toastMsg('There is no page after this one');
      var copy = cloneElement(el);
      var bottom = (next.els || []).reduce(function (m, e) { return Math.max(m, (e.y || 0) + heightOf(e)); }, 0);
      copy.y = bottom + 16;
      next.els.push(copy);
      commitUI('Copied to ' + next.name);
    });

  add('content-lorem', 'Content', 'Fill with neutral copy', 'Replace the selected text with a short, plain filler paragraph.',
    function () {
      var el = requireEl(); if (!el) return;
      if (!isTextType(el.type)) return toastMsg('Select a text block first');
      ask('Fill with filler copy', 'The current text will be replaced with four sentences of neutral copy. Undo works.', 'Fill text', function () {
        el.text = 'This section explains what the page offers in plain language. Keep the sentences short and specific. Replace every line with the real detail before the site goes live. Delete anything that does not help the reader.';
        commitUI('Filler copy placed');
      });
    });

  /* ============================================================
     SEO and metadata, twelve tools
     ============================================================ */

  function firstTextOf(page) {
    var el = (page.els || []).filter(function (e) { return isTextType(e.type) && String(e.text || '').trim().length > 40; })[0];
    return el ? String(el.text).replace(/\s+/g, ' ').trim() : '';
  }

  function appendHead(snippet, marker) {
    state.meta = state.meta || {};
    var head = String(state.meta.head || '');
    if (head.indexOf(marker) >= 0) return false;
    state.meta.head = head + (head ? '\n' : '') + snippet;
    return true;
  }

  function appendCss(css, marker) {
    state.meta = state.meta || {};
    var sheet = String(state.meta.css || '');
    if (sheet.indexOf(marker) >= 0) return false;
    state.meta.css = sheet + (sheet ? '\n' : '') + marker + '\n' + css;
    return true;
  }

  add('seo-titles', 'SEO', 'Fill every page title', 'Create a title for pages that have none and shorten titles over sixty characters.',
    function () {
      var n = 0;
      state.pages.forEach(function (p) {
        var before = p.title || '';
        if (!p.title) p.title = p.name + ' | ' + (state.meta.org || state.name);
        if (p.title.length > 60) p.title = p.title.slice(0, 57).replace(/\s+\S*$/, '') + '...';
        if (p.title !== before) n++;
      });
      if (typeof syncPage === 'function') syncPage();
      commitUI(n ? n + ' page titles adjusted' : 'Every title is already in shape');
    });

  add('seo-descriptions', 'SEO', 'Write missing descriptions', 'Build a description from the first substantial paragraph on each page.',
    function () {
      var n = 0;
      state.pages.forEach(function (p) {
        if (p.desc) return;
        var text = firstTextOf(p) || ('A page about ' + p.name + ' on the ' + state.name + ' website.');
        p.desc = text.slice(0, 155).replace(/\s+\S*$/, '') + (text.length > 155 ? '...' : '');
        n++;
      });
      if (typeof syncPage === 'function') syncPage();
      commitUI(n ? n + ' descriptions written' : 'Every page already has a description');
    });

  add('seo-og', 'SEO', 'Use a real social image', 'Point the social preview at the first image used on the site.',
    function () {
      var src = '';
      eachElement(function (el) { if (!src && isImageEl(el)) src = el.src; });
      if (!src) return toastMsg('Add an image to the site first');
      state.meta.og = src;
      if (typeof syncPage === 'function') syncPage();
      commitUI('Social image set');
    });

  add('seo-canonical', 'SEO', 'Set the canonical address', 'Add a canonical link so search engines use one address for this page.',
    function () {
      var p = needPage(); if (!p) return;
      var guess = 'https://example.com/' + (p.slug === 'home' ? '' : p.slug + '.html');
      promptText('Canonical address', 'Paste the public address of this page. It is added to the exported head.', 'Address', guess, function (url) {
        var head = String(state.meta.head || '').replace(/<link[^>]*data-wf-canonical[^>]*>\s*/gi, '');
        state.meta.head = head + '\n<link rel="canonical" href="' + esc(url) + '" data-wf-canonical>';
        commitUI('Canonical address added');
      });
    });

  add('seo-sitemap', 'SEO', 'Download the sitemap', 'Write sitemap.xml from the current page list.',
    function () {
      var origin = 'https://example.com';
      try { if (typeof sitemapText === 'function') { downloadFile('sitemap.xml', sitemapText(state.pages, origin), 'application/xml'); return; } } catch (e) {}
      var urls = state.pages.map(function (p, i) {
        return '  <url><loc>' + origin + '/' + (i === 0 ? '' : esc(p.slug) + '.html') + '</loc><priority>' + (i === 0 ? '1.0' : '0.7') + '</priority></url>';
      }).join('\n');
      downloadFile('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + '\n</urlset>\n', 'application/xml');
    });

  add('seo-robots', 'SEO', 'Download a robots file', 'Write the robots.txt most static hosts expect.',
    function () { downloadFile('robots.txt', 'User-agent: *\nAllow: /\nSitemap: sitemap.xml\n', 'text/plain'); });

  add('seo-jsonld', 'SEO', 'Add structured data', 'Describe the site with schema.org JSON-LD for search engines.',
    function () {
      var p = state.pages[0] || needPage();
      var data = {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: state.name,
        url: 'https://example.com/',
        description: (p && p.desc) || state.name
      };
      var json = JSON.stringify(data).replace(/</g, '\\u003c');
      var snippet = '<script type="application/ld+json" data-wf-jsonld>' + json + '<\/script>';
      if (!appendHead(snippet, 'data-wf-jsonld')) return toastMsg('Structured data is already present');
      commitUI('Structured data added to the head');
    });

  add('seo-outline', 'SEO', 'Heading outline', 'Show the heading structure of every page in order.',
    function () {
      var blocks = state.pages.map(function (p) {
        var rows = (p.els || []).filter(function (e) { return isHeading(e.type); }).map(function (e) {
          var level = /^h([1-6])$/.exec(e.type);
          return '<div class="wfp-line"><b>' + (level ? 'H' + level[1] : esc(e.type)) + '</b><span>' + esc(String(e.text || '').split('\n')[0] || '(empty heading)') + '</span></div>';
        });
        return '<div class="wfp-block"><h4>' + esc(p.name) + '</h4>' + (rows.length ? rows.join('') : '<p class="wfp-p">No headings.</p>') + '</div>';
      });
      report('Heading outline', blocks.join(''), 'One main heading per page, then smaller levels in order.');
    });

  add('seo-audit', 'SEO', 'Search metadata audit', 'Compare titles, descriptions, headings, alt text and links across the site.',
    function () {
      var rows = state.pages.map(function (p) {
        var imgs = (p.els || []).filter(isImageEl);
        var alt = imgs.filter(function (e) { return e.alt; }).length;
        var h1 = (p.els || []).filter(function (e) { return e.type === 'h1' || e.type === 'display' || e.type === 'academicTitle'; }).length;
        return [esc(p.name), (p.title ? p.title.length : 0) + ' chars', (p.desc ? p.desc.length : 0) + ' chars', String(h1), alt + ' of ' + imgs.length];
      });
      report('Search metadata', table(rows, ['Page', 'Title', 'Description', 'Main headings', 'Alt text']) +
        '<p class="wfp-p">Titles read best between 15 and 60 characters. Descriptions between 50 and 160.</p>', state.pages.length + ' pages checked.');
    });

  add('seo-lang', 'SEO', 'Set the page language', 'Tell browsers and screen readers which language the site is written in.',
    function () {
      promptText('Page language', 'Use a two letter code such as en, fr, de, es, pt or cy.', 'Language code', state.meta.lang || 'en-GB', function (v) {
        state.meta.lang = v.toLowerCase().slice(0, 8);
        if (typeof syncPage === 'function') syncPage();
        commitUI('Language set to ' + state.meta.lang);
      });
    });

  add('seo-keywords', 'SEO', 'Word frequency report', 'See which words appear most often in the writing.',
    function () {
      var stop = 'the and for that with this from have your you are was were will can not but all any our its has had how what when where which who why into over under more most than then them they there these those been being than also just only very much many some such about after before between each other same should could would page site'.split(' ');
      var counts = {};
      eachElement(function (el) {
        if (!isTextType(el.type)) return;
        String(el.text || '').toLowerCase().replace(/[^a-z0-9'\s-]/g, ' ').split(/\s+/).forEach(function (w) {
          if (w.length < 4 || stop.indexOf(w) >= 0) return;
          counts[w] = (counts[w] || 0) + 1;
        });
      });
      var rows = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).slice(0, 24).map(function (w) { return [esc(w), String(counts[w])]; });
      if (!rows.length) return toastMsg('Not enough writing to count yet');
      report('Word frequency', table(rows, ['Word', 'Count']), 'Common words are skipped so the subject words stand out.');
    });

  add('seo-social', 'SEO', 'Add social card tags', 'Write Open Graph and Twitter tags into the page head.',
    function () {
      var p = state.pages[0] || needPage();
      var title = (p && p.title) || state.name;
      var desc = (p && p.desc) || state.name;
      var snippet = '<meta property="og:title" content="' + esc(title) + '" data-wf-social>\n' +
        '<meta property="og:description" content="' + esc(desc) + '" data-wf-social>\n' +
        '<meta name="twitter:card" content="summary_large_image" data-wf-social>';
      if (!appendHead(snippet, 'data-wf-social')) return toastMsg('Social tags are already present');
      commitUI('Social card tags added');
    });

  /* ============================================================
     Accessibility, twelve tools
     ============================================================ */

  add('a11y-alt-audit', 'Accessibility', 'Image description audit', 'List every image that is missing alternative text.',
    function () {
      var rows = [];
      state.pages.forEach(function (p) {
        (p.els || []).forEach(function (el) {
          if (isImageEl(el) && !el.alt) rows.push([esc(p.name), esc(labelOf(el)), esc(String(el.src).slice(0, 60))]);
        });
      });
      report('Image descriptions', rows.length ? table(rows, ['Page', 'Block', 'Source']) + '<p class="wfp-p">Run “Fill missing image descriptions” to give every image a starting description.</p>' : '<p class="wfp-p">Every image already has alternative text.</p>', rows.length + ' images need text.');
    });

  add('a11y-contrast', 'Accessibility', 'Text contrast audit', 'Measure every custom text colour against its background.',
    function () {
      var rows = [];
      eachElement(function (el, page) {
        if (!isTextType(el.type)) return;
        var fg = isHex(el.col) ? el.col : (state.theme.ink || '#101318');
        var bg = isHex(el.bg) ? el.bg : (isHex(state.theme.bg) ? state.theme.bg : '#ffffff');
        var ratio = contrast(fg, bg);
        if (ratio < 4.5) rows.push([esc(page.name), esc(labelOf(el)), ratio.toFixed(2) + ':1', ratio >= 3 ? 'Large text only' : 'Too low']);
      });
      report('Text contrast', rows.length ? table(rows, ['Page', 'Block', 'Ratio', 'Result']) + '<p class="wfp-p">Aim for 4.5 to 1 for body text and 3 to 1 for text over 24 pixels.</p>' : '<p class="wfp-p">Every text block meets the 4.5 to 1 target.</p>', rows.length + ' blocks below the target.');
    });

  add('a11y-heading-order', 'Accessibility', 'Heading order audit', 'Check that each page starts with a main heading and never skips a level.',
    function () {
      var out = [];
      state.pages.forEach(function (p) {
        var heads = (p.els || []).filter(function (e) { return /^h[1-6]$/.test(e.type); });
        var issues = [];
        if (!heads.length) issues.push('No headings at all');
        else {
          if (heads[0].type !== 'h1') issues.push('Starts at ' + heads[0].type.toUpperCase() + ' instead of H1');
          var last = 1;
          heads.forEach(function (h) {
            var level = parseInt(h.type.slice(1), 10);
            if (level > last + 1) issues.push('Jumps from H' + last + ' to H' + level);
            last = level;
          });
        }
        out.push([esc(p.name), String(heads.length), issues.length ? esc(issues.join('; ')) : 'Good']);
      });
      report('Heading order', table(out, ['Page', 'Headings', 'Result']), 'Screen readers rely on a sensible heading order.');
    });

  add('a11y-link-names', 'Accessibility', 'Link name audit', 'Find links with no text or with vague wording such as “click here”.',
    function () {
      var vague = /^(click here|read more|learn more|more|here|link|this|go)$/i;
      var rows = [];
      eachElement(function (el, page) {
        if (typeof el.href !== 'string' || !el.href) return;
        var text = String(el.text || '').trim();
        if (!text || vague.test(text)) rows.push([esc(page.name), esc(labelOf(el)), esc(text || '(no text)'), esc(el.href)]);
      });
      report('Link names', rows.length ? table(rows, ['Page', 'Block', 'Text', 'Address']) + '<p class="wfp-p">A link should make sense when it is read on its own.</p>' : '<p class="wfp-p">Every link has a clear name.</p>', rows.length + ' links need a better name.');
    });

  add('a11y-form-labels', 'Accessibility', 'Form label audit', 'Check that every form block carries a visible label or placeholder.',
    function () {
      var rows = [];
      eachElement(function (el, page) {
        if (!/form|input|textarea|select|field|otp/i.test(el.type)) return;
        if (!String(el.text || '').trim() && !String(el.ph || '').trim()) rows.push([esc(page.name), esc(labelOf(el)), 'No label or placeholder']);
      });
      report('Form labels', rows.length ? table(rows, ['Page', 'Block', 'Issue']) : '<p class="wfp-p">Every form field has a label.</p>', rows.length + ' fields need a label.');
    });

  add('a11y-lang', 'Accessibility', 'Check the page language', 'Make sure the site declares a language for assistive technology.',
    function () {
      if (!state.meta.lang) {
        state.meta.lang = 'en';
        if (typeof syncPage === 'function') syncPage();
        return commitUI('No language was set, so English was written in');
      }
      toastMsg('The site already declares ' + state.meta.lang);
    });

  add('a11y-skip-link', 'Accessibility', 'Add a skip link', 'Put a keyboard skip link at the top of the page and the styles it needs.',
    function () {
      if (state.els.some(function (e) { return e.type === 'rawHtml' && String(e.html || '').indexOf('wf-skip') >= 0; })) return toastMsg('This page already has a skip link');
      appendCss('.wf-skip{position:absolute;left:-9999px;top:8px;z-index:99;background:var(--wf-tint,#fff);color:var(--wf-ink,#101318);padding:10px 14px;border-radius:6px;font:600 13px system-ui,sans-serif;box-shadow:0 4px 18px rgba(16,24,40,.18)}\n.wf-skip:focus{left:8px}', '/* wf-skip */');
      var link = newEl('rawHtml', { x: 0, y: 0, w: pageWidth(), html: '<a class="wf-skip" href="#top">Skip to the content</a>' });
      state.els.unshift(link);
      commitUI('Skip link added');
    });

  add('a11y-focus-css', 'Accessibility', 'Add visible focus styles', 'Draw a clear focus ring around links and buttons for keyboard users.',
    function () {
      var accent = state.theme.accent;
      var added = appendCss('a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible,summary:focus-visible{outline:3px solid ' + accent + ';outline-offset:2px}', '/* wf-focus */');
      commitUI(added ? 'Focus styles added' : 'Focus styles are already present');
    });

  add('a11y-landmarks', 'Accessibility', 'Landmark report', 'Count the header, navigation, main, section and footer landmarks in use.',
    function () {
      var counts = {};
      eachElement(function (el) {
        var tag = String((REG[el.type] && REG[el.type].tag) || el.type || '').toLowerCase();
        if (/^(header|nav|main|section|article|aside|footer|form)$/.test(tag)) counts[tag] = (counts[tag] || 0) + 1;
      });
      var rows = Object.keys(counts).map(function (tag) { return [esc(tag), String(counts[tag])]; });
      var missing = ['header', 'nav', 'main', 'footer'].filter(function (t) { return !counts[t]; });
      report('Landmarks', rows.length ? table(rows, ['Landmark', 'Count']) : '<p class="wfp-p">No landmark blocks found.</p>', missing.length ? 'Missing: ' + missing.join(', ') + '. Add those blocks for a clear page structure.' : 'All four main landmarks are present.');
    });

  add('a11y-tables', 'Accessibility', 'Table header audit', 'Find imported tables that have no header row.',
    function () {
      var rows = [];
      eachElement(function (el, page) {
        if (el.type !== 'rawHtml' || typeof el.html !== 'string') return;
        if (!/<table/i.test(el.html)) return;
        if (!/<th[\s>]/i.test(el.html)) rows.push([esc(page.name), esc(labelOf(el))]);
      });
      report('Table headers', rows.length ? table(rows, ['Page', 'Block']) + '<p class="wfp-p">A table without header cells is hard to follow with a screen reader.</p>' : '<p class="wfp-p">Every table has header cells.</p>', rows.length + ' tables need headers.');
    });

  add('a11y-motion', 'Accessibility', 'Reduce motion', 'Remove block animations and respect the reduced motion setting.',
    function () {
      var n = 0;
      eachElement(function (el) { if (el.an || el.anim) { delete el.an; delete el.anim; n++; } });
      appendCss('@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}', '/* wf-motion */');
      commitUI(n ? n + ' animations removed' : 'No block animations were running');
    });

  add('a11y-reading-order', 'Accessibility', 'Reading order report', 'List the blocks on this page in the order a screen reader meets them.',
    function () {
      var p = needPage(); if (!p) return;
      var list = (p.els || []).slice().sort(function (a, b) {
        if (state.vp === 'd') return (a.zidx || 1) - (b.zidx || 1) || (a.y || 0) - (b.y || 0);
        return (a.y || 0) - (b.y || 0);
      });
      var rows = list.map(function (el, i) {
        return [String(i + 1), esc(labelOf(el)), esc(String((REG[el.type] && REG[el.type].tag) || 'div')), isHeading(el.type) ? 'Heading' : (isTextType(el.type) ? 'Text' : 'Content')];
      });
      report('Reading order', table(rows, ['Order', 'Block', 'Tag', 'Kind']), p.name + ' has ' + list.length + ' blocks.');
    });

  /* ============================================================
     Media, ten tools
     ============================================================ */

  function imageEls() {
    return (state.els || []).filter(isImageEl);
  }

  add('media-list', 'Media', 'List the images on this page', 'Show every image, its description and its source.',
    function () {
      var list = imageEls();
      if (!list.length) return toastMsg('No images on this page');
      var rows = list.map(function (el) {
        return [esc(labelOf(el)), esc(el.alt || 'missing'), esc(String(el.src).slice(0, 70))];
      });
      report('Images on this page', table(rows, ['Block', 'Description', 'Source']), list.length + ' images.');
    });

  add('media-replace', 'Media', 'Replace the image source', 'Point the selected image at a different address.',
    function () {
      var el = requireEl(); if (!el) return;
      if (!imageBlock(el)) return toastMsg('Select an image block first');
      var current = typeof el.src === 'string' ? el.src : '';
      promptText('Replace image', 'Paste the new image address, or use an uploaded asset from the Assets panel.', 'Image address', current, function (url) {
        el.src = url;
        commitUI('Image source replaced');
      });
    });

  add('media-fit-cover', 'Media', 'Crop to fill the frame', 'Set the selected image to cover its box without stretching.',
    function () { var el = requireEl(); if (!el) return; if (!imageBlock(el)) return toastMsg('Select an image block first'); el.obf = 'cover'; commitUI('Image set to cover'); });

  add('media-fit-contain', 'Media', 'Fit the whole image', 'Set the selected image to contain, keeping every edge visible.',
    function () { var el = requireEl(); if (!el) return; if (!imageBlock(el)) return toastMsg('Select an image block first'); el.obf = 'contain'; commitUI('Image set to contain'); });

  add('media-aspect-native', 'Media', 'Match the image proportions', 'Measure the real image and set the block to its natural aspect ratio.',
    function () {
      var el = requireEl(); if (!el) return toastMsg('Select an image block first');
      if (!imageBlock(el)) return toastMsg('Select an image block first');
      if (!el.src) return toastMsg('This block has no image yet');
      return new Promise(function (resolve) {
        var img = new Image();
        img.onload = function () {
          if (img.naturalWidth && img.naturalHeight) {
            el.asp = img.naturalWidth + ' / ' + img.naturalHeight;
            commitUI('Aspect ratio set to ' + img.naturalWidth + ' by ' + img.naturalHeight);
          }
          resolve();
        };
        img.onerror = function () { toastMsg('The image could not be measured'); resolve(); };
        img.src = el.src;
      });
    });

  add('media-unused', 'Media', 'Find unused uploaded assets', 'Compare the asset library with every image address used in the site.',
    function () {
      var assets = [];
      try { assets = typeof assetsCache !== 'undefined' && Array.isArray(assetsCache) ? assetsCache : []; } catch (e) { assets = []; }
      if (!assets.length) return toastMsg('The asset library is empty');
      var used = {};
      eachElement(function (el) {
        ['src', 'bg', 'gr', 'css', 'html'].forEach(function (key) {
          if (typeof el[key] === 'string' && el[key]) used[el[key]] = true;
        });
      });
      if (state.theme.bgImage) used[state.theme.bgImage] = true;
      var rows = assets.filter(function (a) {
        var src = a.src || a.data || a.url || '';
        return src && !used[src];
      }).map(function (a) { return [esc(a.name || 'Asset'), esc(String(a.src || a.data || a.url).slice(0, 60))]; });
      report('Unused assets', rows.length ? table(rows, ['Asset', 'Source']) + '<p class="wfp-p">These files are still stored in this browser but no block refers to them.</p>' : '<p class="wfp-p">Every uploaded asset is used somewhere in the site.</p>', assets.length + ' assets in the library.');
    });

  add('media-favicon', 'Media', 'Make a favicon from the accent', 'Build a small SVG icon in the site accent, add it to the page head and download the SVG file.',
    function () {
      var letter = String(state.name || 'W').replace(/[^a-z0-9]/gi, '').charAt(0).toUpperCase() || 'W';
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="' + state.theme.accent + '"/><text x="32" y="43" font-family="Georgia,serif" font-size="34" font-weight="700" fill="#ffffff" text-anchor="middle">' + letter + '</text></svg>';
      state.meta.favicon = 'data:image/svg+xml,' + encodeURIComponent(svg);
      if (typeof syncPage === 'function') syncPage();
      commitUI('Favicon generated');
      downloadFile('favicon.svg', svg, 'image/svg+xml');
    });

  add('media-weight', 'Media', 'Measure the image weight', 'Add up embedded image data and count external image requests.',
    function () {
      var embedded = 0, external = 0, missing = 0;
      eachElement(function (el) {
        if (!isImageEl(el)) return;
        if (/^data:/i.test(el.src)) embedded += Math.round(String(el.src).length * 0.75);
        else if (/^https?:/i.test(el.src)) external++;
        else missing++;
      });
      var kb = Math.round(embedded / 1024);
      report('Image weight', '<div class="wfp-kpis"><div><b>' + kb + ' KB</b><span>Embedded data</span></div><div><b>' + external + '</b><span>External images</span></div><div><b>' + missing + '</b><span>Local paths</span></div></div>' +
        '<p class="wfp-p">Embedded images travel inside the export, so the page needs no other files. External images depend on someone else\u2019s server.</p>', 'Measured from the project data only.');
    });

  add('media-bg-image', 'Media', 'Set a page background image', 'Tile an image behind the whole site.',
    function () {
      promptText('Background image', 'Paste an image address. Leave the field empty in the theme panel to remove it later.', 'Image address', state.theme.bgImage || '', function (url) {
        state.theme.bgImage = url;
        themeRefresh('Background image set');
      });
    });

  add('media-csv', 'Media', 'Export the image list', 'Download a CSV of every image, its page, description and address.',
    function () {
      var lines = ['page,block,alt,src'];
      eachElement(function (el, page) {
        if (!isImageEl(el)) return;
        var clean = function (v) { return '"' + String(v || '').replace(/"/g, '""') + '"'; };
        lines.push([clean(page.name), clean(labelOf(el)), clean(el.alt || ''), clean(el.src)].join(','));
      });
      downloadFile(safeFileName(state.name) + '-images.csv', lines.join('\n'), 'text/csv');
    });

  /* ============================================================
     Export, fourteen tools
     ============================================================ */

  add('export-html', 'Export', 'Download the site as one HTML file', 'A routed single file with every page inside it.',
    function () {
      try {
        if (typeof window.wfExportSingleHtml === 'function') {
          window.wfExportSingleHtml().then(function (out) {
            downloadFile((safeFileName(state.name) || 'site') + '.html', out.html, 'text/html');
            if (out.note && typeof window.showSaveTip === 'function') window.showSaveTip(out.note);
          }).catch(function () { toastMsg('The export could not be built'); });
          return;
        }
        downloadFile((safeFileName(state.name) || 'site') + '.html', buildHtml(), 'text/html');
      }
      catch (e) { toastMsg('The export could not be built'); }
    });

  add('export-zip', 'Export', 'Download a ZIP package', 'One HTML file per page, a sitemap, robots, a README and the project backup.',
    function () {
      try {
        /* Use the studio's own export builder so the dialog options, fonts,
           languages and host files are all included. */
        if (typeof exportZipFiles === 'function') {
          var built = exportZipFiles();
          if (!built.length) return toastMsg('Add a page first');
          var zipName = (safeFileName(state.name) || 'site') + '.zip';
          if (typeof window.wfDownloadZip === 'function') window.wfDownloadZip(built, zipName);
          else download(zipName, zipStore(built), 'application/zip');
          toastMsg('ZIP downloaded with ' + built.length + ' files');
          return;
        }
        var files = typeof pageFiles === 'function' ? pageFiles() : [];
        if (!files.length) return toastMsg('Add a page first');
        files.push({ name: 'robots.txt', text: 'User-agent: *\nAllow: /\nSitemap: sitemap.xml\n' });
        files.push({ name: 'sitemap.xml', text: typeof sitemapText === 'function' ? sitemapText(state.pages, 'https://example.com') : '' });
        files.push({ name: 'README.txt', text: typeof siteReadme === 'function' ? siteReadme() : state.name });
        files.push({ name: safeFileName(state.name) + '.forge.json', text: projectJson() });
        var bytes = zipStore(files);
        download((safeFileName(state.name) || 'site') + '.zip', bytes, 'application/zip');
        toastMsg('ZIP downloaded with ' + files.length + ' files');
      } catch (e) { toastMsg('The ZIP could not be built'); }
    });

  add('export-json', 'Export', 'Download the project file', 'A complete editable backup of every page, style and setting.',
    function () {
      downloadFile(safeFileName(state.name) + '.forge.json', projectJson(), 'application/json');
      if (typeof window.wfChunkedMediaInProject === 'function' && window.wfChunkedMediaInProject().length && typeof window.showSaveTip === 'function') {
        window.showSaveTip('This project file keeps links to library media. Export a ZIP package to include the video and audio files.');
      }
    });

  add('export-markdown', 'Export', 'Download the writing as Markdown', 'Turn headings, paragraphs, quotes, links and images into a Markdown document.',
    function () {
      var out = ['# ' + state.name, ''];
      state.pages.forEach(function (p) {
        out.push('## ' + p.name, '');
        (p.els || []).forEach(function (el) {
          var text = String(el.text || '').trim();
          var level = /^h([1-6])$/.exec(el.type);
          if (level) { out.push(new Array(Math.min(6, parseInt(level[1], 10) + 1) + 1).join('#') + ' ' + text, ''); return; }
          if (el.type === 'quote' || el.type === 'pullquote') { out.push('> ' + text, ''); return; }
          if (isImageEl(el)) { out.push('![' + (el.alt || '') + '](' + el.src + ')', ''); return; }
          if (text && el.href) { out.push('[' + text + '](' + el.href + ')', ''); return; }
          if (text && isTextType(el.type)) { out.push(text, ''); }
        });
      });
      downloadFile(safeFileName(state.name) + '.md', out.join('\n'), 'text/markdown');
    });

  add('export-css', 'Export', 'Download the theme CSS variables', 'A stylesheet with the accent, ink, fonts, radius and every custom token.',
    function () {
      var t = state.theme;
      var lines = [':root {', '  --wf-accent: ' + t.accent + ';', '  --wf-ink: ' + (t.ink || '#101318') + ';', '  --wf-muted: ' + (t.mu || '#6d7480') + ';', '  --wf-line: ' + (t.line || '#e4e7ec') + ';', '  --wf-tint: ' + (t.tint || '#f8f9fb') + ';', '  --wf-body-font: ' + t.body + ';', '  --wf-heading-font: ' + t.head + ';', '  --wf-radius: ' + t.radius + 'px;', '  --wf-content-width: ' + t.width + 'px;', '  --wf-background: ' + (t.bg || '#ffffff') + ';'];
      (Array.isArray(t.tokens) ? t.tokens : []).forEach(function (row) {
        var name = String(row && row.name || '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
        if (name) lines.push('  --wf-' + name + ': ' + String(row.value || '') + ';');
      });
      lines.push('}', '');
      downloadFile('theme.css', lines.join('\n'), 'text/css');
    });

  add('export-js', 'Export', 'Download a small site script', 'Smooth anchor scrolling, the current year and reduced motion support.',
    function () {
      var js = [
        '/* A small script for the exported site. No dependencies. */',
        '(function () {',
        "  'use strict';",
        '  var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);',
        '  if (!reduce) document.documentElement.style.scrollBehavior = "smooth";',
        '  var year = new Date().getFullYear();',
        '  document.querySelectorAll("[data-year]").forEach(function (node) { node.textContent = year; });',
        '  document.querySelectorAll("a[href^=\\"#\\"]").forEach(function (link) {',
        '    link.addEventListener("click", function (event) {',
        '      var href = link.getAttribute("href");',
        '      if (!href || href === "#" || href.indexOf("#/") === 0) return;',
        '      var target = null;',
        '      try { target = document.querySelector(href); } catch (e) { return; }',
        '      if (target) { event.preventDefault(); target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }); }',
        '    });',
        '  });',
        '})();', ''
      ];
      downloadFile('site.js', js.join('\n'), 'text/javascript');
    });

  add('export-readme', 'Export', 'Download the README', 'A plain text summary of the pages, theme and how to publish.',
    function () {
      var text = typeof siteReadme === 'function' ? siteReadme() : (state.name + '\n\nPages: ' + state.pages.length);
      downloadFile('README.txt', text, 'text/plain');
    });

  add('export-manifest', 'Export', 'Download a web app manifest', 'Write a manifest with the site name, start page, colours and description.',
    function () {
      var manifest = {
        name: state.name,
        short_name: state.name.slice(0, 14),
        start_url: './index.html',
        scope: './',
        display: 'standalone',
        background_color: isHex(state.theme.bg) ? state.theme.bg : '#ffffff',
        theme_color: state.theme.accent,
        description: (state.pages[0] && state.pages[0].desc) || state.name
      };
      downloadFile('manifest.webmanifest', JSON.stringify(manifest, null, 2), 'application/manifest+json');
    });

  add('export-print', 'Export', 'Print the whole site', 'Open the print view with every page ready for paper.',
    function () { if (typeof printSite === 'function') printSite(); else toastMsg('Printing is unavailable'); });

  add('export-copy-html', 'Export', 'Copy the site HTML', 'Put the full routed HTML document on the clipboard.',
    function () {
      if (typeof copyText !== 'function') return toastMsg('The clipboard is unavailable');
      if (typeof window.wfExportSingleHtml === 'function') {
        window.wfExportSingleHtml().then(function (out) {
          if (out.note && typeof window.showSaveTip === 'function') window.showSaveTip(out.note);
          return copyText(out.html);
        }).then(function (ok) { toastMsg(ok ? 'Site HTML copied' : 'Copy failed'); }).catch(function () { toastMsg('Copy failed'); });
        return;
      }
      copyText(buildHtml()).then(function (ok) { toastMsg(ok ? 'Site HTML copied' : 'Copy failed'); });
    });

  add('export-page-link', 'Export', 'Copy this page address', 'Copy a link to the open page using the current file and hash route.',
    function () {
      var p = needPage(); if (!p) return;
      if (typeof copyText !== 'function') return toastMsg('The clipboard is unavailable');
      var base = location.href.split('#')[0];
      copyText(base + '#/' + p.slug).then(function (ok) { toastMsg(ok ? 'Page link copied' : 'Copy failed'); });
    });

  add('export-diagnostics', 'Export', 'Download a diagnostics report', 'A JSON snapshot of the browser, project counts and settings for troubleshooting.',
    function () {
      var meta = document.querySelector('meta[name="wf-version"]');
      var data = {
        generated: new Date().toISOString(),
        app: meta ? meta.getAttribute('content') : 'unknown',
        project: state.name,
        pages: state.pages.length,
        blocks: state.pages.reduce(function (n, p) { return n + (p.els || []).length; }, 0),
        theme: state.theme,
        language: state.meta.lang,
        storage: typeof storeMode !== 'undefined' ? storeMode : 'unknown',
        features: FEATURES.length,
        browser: navigator.userAgent,
        screen: window.innerWidth + ' by ' + window.innerHeight
      };
      downloadFile('webforge-diagnostics.json', JSON.stringify(data, null, 2), 'application/json');
    });

  add('export-theme', 'Export', 'Download the theme file', 'Save the colours, fonts and tokens as a JSON file to reuse.',
    function () { downloadFile(safeFileName(state.name) + '-theme.json', JSON.stringify(state.theme, null, 2), 'application/json'); });

  add('export-pages-csv', 'Export', 'Export the page list', 'Download a CSV of page names, addresses, titles and block counts.',
    function () {
      var lines = ['page,slug,title,blocks'];
      state.pages.forEach(function (p) {
        var clean = function (v) { return '"' + String(v || '').replace(/"/g, '""') + '"'; };
        lines.push([clean(p.name), clean(p.slug), clean(p.title), String((p.els || []).length)].join(','));
      });
      downloadFile(safeFileName(state.name) + '-pages.csv', lines.join('\n'), 'text/csv');
    });

  /* ============================================================
     Workflow, ten tools
     ============================================================ */

  var VERSION_KEY = 'webforge.plus.versions.v1';

  function readVersions() {
    try { var list = JSON.parse(localStorage.getItem(VERSION_KEY) || '[]'); return Array.isArray(list) ? list : []; }
    catch (e) { return []; }
  }

  function writeVersions(list) {
    try { localStorage.setItem(VERSION_KEY, JSON.stringify(list.slice(0, 12))); return true; }
    catch (e) { toastMsg('This browser has no room for another named version'); return false; }
  }

  function restoreVersion(index) {
    var list = readVersions();
    var entry = list[index];
    if (!entry) return toastMsg('That version is no longer stored');
    ask('Restore version', 'Replace the open project with “' + entry.name + '” saved ' + new Date(entry.at).toLocaleString() + '? Undo remains available.', 'Restore version', function () {
      try {
        applyProject(JSON.parse(entry.data));
        state.sel = null;
        applyTheme();
        if (typeof syncPage === 'function') syncPage();
        renderPages();
        render();
        renderLayers();
        syncStyle();
        commit();
        save(true);
        toastMsg('Version restored');
      } catch (e) { toastMsg('That version could not be read'); }
    });
  }

  function deleteVersion(index) {
    var list = readVersions();
    if (!list[index]) return;
    list.splice(index, 1);
    writeVersions(list);
    openVersionsReport();
    toastMsg('Named version removed');
  }

  function openVersionsReport() {
    var list = readVersions();
    var rows = list.map(function (v, i) {
      return [esc(v.name), esc(new Date(v.at).toLocaleString()), esc(Math.round(String(v.data).length / 1024) + ' KB'),
        '<button class="wfp-mini" type="button" data-wfp-ver="' + i + '">Restore</button> <button class="wfp-mini danger" type="button" data-wfp-verdel="' + i + '">Delete</button>'];
    });
    report('Named versions', list.length ? table(rows, ['Name', 'Saved', 'Size', 'Actions']) : '<p class="wfp-p">No named versions yet. Use “Save a named version” before a large change.</p>', list.length + ' saved versions.');
  }

  add('work-save', 'Workflow', 'Save now', 'Write the current project to this browser immediately.',
    function () { save(true); toastMsg('Saved to this browser'); });

  add('work-snapshot', 'Workflow', 'Save a named version', 'Keep a restorable copy of the whole project with a name you choose.',
    function () {
      promptText('Save a named version', 'A copy of every page and setting is kept in this browser. Up to twelve versions are stored.', 'Version name', 'Before the next change', function (name) {
        var list = readVersions();
        list.unshift({ name: name, at: Date.now(), data: projectJson() });
        if (writeVersions(list)) toastMsg('Version “' + name + '” saved');
      });
    });

  add('work-versions', 'Workflow', 'Named versions', 'Restore or delete the copies saved earlier.',
    function () { openVersionsReport(); });

  add('work-diff', 'Workflow', 'Compare with the first restore point', 'See what changed since the first restore point of this session.',
    function () {
      var first = null;
      try {
        if (typeof hist !== 'undefined' && hist.length) {
          /* Keep the session's first snapshot even after old history entries
             roll off the eighty step limit. Reset when the history changes. */
          if (STATE.diffBase && hist[STATE.diffBase.index] !== STATE.diffBase.snap) STATE.diffBase = null;
          if (!STATE.diffBase || hist.length === 1) STATE.diffBase = { snap: hist[0], index: 0 };
          first = STATE.diffBase.snap;
        }
      } catch (e) { first = null; }
      if (!first) return toastMsg('No history in this session yet');
      var a, b;
      try { a = JSON.parse(first); b = JSON.parse(snapshot()); } catch (e) { return toastMsg('The history could not be read'); }
      var count = function (d) { return (d.pages || []).reduce(function (n, p) { return n + ((p.els || []).length); }, 0); };
      var namesA = (a.pages || []).map(function (p) { return p.name; });
      var namesB = (b.pages || []).map(function (p) { return p.name; });
      var added = namesB.filter(function (n) { return namesA.indexOf(n) < 0; });
      var removed = namesA.filter(function (n) { return namesB.indexOf(n) < 0; });
      var changed = [];
      (b.pages || []).forEach(function (p) {
        var old = (a.pages || []).filter(function (x) { return x.id === p.id; })[0];
        if (old && old.title !== p.title) changed.push(p.name + ': title');
        if (old && old.desc !== p.desc) changed.push(p.name + ': description');
        if (old && (old.els || []).length !== (p.els || []).length) changed.push(p.name + ': blocks ' + (old.els || []).length + ' to ' + (p.els || []).length);
      });
      var rows = [
        ['Pages', String((a.pages || []).length), String((b.pages || []).length)],
        ['Blocks', String(count(a)), String(count(b))],
        ['Theme accent', esc(a.theme && a.theme.accent || ''), esc(b.theme && b.theme.accent || '')]
      ];
      var detail = [];
      if (added.length) detail.push('Pages added: ' + added.join(', '));
      if (removed.length) detail.push('Pages removed: ' + removed.join(', '));
      if (changed.length) detail.push('Changed: ' + changed.slice(0, 20).join('; '));
      report('Session changes', table(rows, ['What', 'First point', 'Now']) + (detail.length ? '<p class="wfp-p">' + esc(detail.join('\n')) + '</p>' : '<p class="wfp-p">No structural changes were found.</p>'), 'Compared with the first restore point of this session.');
    });

  add('work-autosave', 'Workflow', 'Pause or resume autosave', 'Stop the studio writing to storage after every edit, then turn it back on.',
    function () {
      if (!window.__wfPlusSaveBase) window.__wfPlusSaveBase = window.save;
      var base = window.__wfPlusSaveBase;
      if (typeof base !== 'function') return toastMsg('Autosave cannot be changed here');
      window.__wfPlusAutosavePaused = !window.__wfPlusAutosavePaused;
      if (window.__wfPlusAutosavePaused) {
        /* Suppress only the deferred writes. A manual save (now === true)
           still goes through to the browser. */
        window.save = function (now) { if (now) return base.apply(this, arguments); };
        toastMsg('Autosave paused. Save manually before closing the tab.');
      } else {
        window.save = base;
        save(true);
        toastMsg('Autosave resumed');
      }
    });

  add('work-stats', 'Workflow', 'Project statistics', 'Count pages, blocks, images, links, words and the stored size.',
    function () {
              var blocks = 0, images = 0, links = 0, words = 0;
        eachElement(function (el) {
          blocks++;
          if (isImageEl(el)) images++;
        if (el.href) links++;
        if (typeof el.text === 'string') words += el.text.split(/\s+/).filter(Boolean).length;
      });
      var size = Math.max(1, Math.round(projectJson().length / 1024));
      report('Project statistics', '<div class="wfp-kpis"><div><b>' + state.pages.length + '</b><span>Pages</span></div><div><b>' + blocks + '</b><span>Blocks</span></div><div><b>' + images + '</b><span>Images</span></div><div><b>' + links + '</b><span>Links</span></div><div><b>' + words + '</b><span>Words</span></div><div><b>' + size + ' KB</b><span>Project data</span></div></div>', state.name + ', last edited in this browser.');
    });

  add('work-activity', 'Workflow', 'Session activity', 'Read the restore points created in this session with their time and block count.',
    function () {
      var meta = [];
      try { meta = typeof histMeta !== 'undefined' && Array.isArray(histMeta) ? histMeta : []; } catch (e) { meta = []; }
      if (!meta.length) return toastMsg('No activity in this session yet');
      var rows = meta.slice().reverse().map(function (m, i) {
        return [String(meta.length - i), esc(m.t || ''), esc(m.p || 'Page'), String(m.n === undefined ? '' : m.n)];
      });
      report('Session activity', table(rows, ['Point', 'Time', 'Page', 'Blocks']), meta.length + ' restore points. The oldest is at the bottom.');
    });

  add('work-storage', 'Workflow', 'Storage report', 'See how much space this browser is using and how much it allows.',
    function () {
      var done = function (rows, note) { report('Storage', rows, note); };
      var rows = [['Storage engine', typeof storeMode !== 'undefined' ? esc(storeMode) : 'unknown'], ['Project data', esc(Math.max(1, Math.round(projectJson().length / 1024))) + ' KB']];
      if (navigator.storage && navigator.storage.estimate) {
        return navigator.storage.estimate().then(function (e) {
          rows.push(['Used by this site', esc(Math.round((e.usage || 0) / 1024)) + ' KB']);
          rows.push(['Available', esc(Math.round((e.quota || 0) / 1048576)) + ' MB']);
          done(table(rows, ['Measure', 'Value']), 'Measured by the browser just now.');
        }).catch(function () { done(table(rows, ['Measure', 'Value']), 'The browser refused the storage estimate.'); });
      }
      done(table(rows, ['Measure', 'Value']), 'This browser does not report storage totals.');
    });

  add('work-duplicate', 'Workflow', 'Duplicate this website', 'Copy the open project into a second website on the dashboard.',
    function () {
      try {
        save(true);
        var list = projectList();
        var nextNum = (typeof WFRoutes !== 'undefined' && WFRoutes && typeof WFRoutes.nextProjectNum === 'function')
          ? WFRoutes.nextProjectNum(list) : list.reduce(function (m, p) { return Math.max(m, Number(p && p.num) || 0); }, 0) + 1;
        var copy = {
          id: makeId(),
          num: nextNum,
          name: state.name + ' copy',
          status: 'draft',
          created: Date.now(),
          updated: Date.now(),
          theme: JSON.parse(JSON.stringify(state.theme)),
          meta: JSON.parse(JSON.stringify(state.meta)),
          pages: JSON.parse(JSON.stringify(state.pages)),
          pageId: state.pageId,
          collections: JSON.parse(JSON.stringify(state.collections || [])),
          code: JSON.parse(JSON.stringify(state.code || {}))
        };
        list.unshift(copy);
        writeProjects(list);
        toastMsg('Website duplicated as “' + copy.name + '”');
      } catch (e) { toastMsg('The website could not be duplicated'); }
    });

  add('work-shortcuts', 'Workflow', 'Keyboard shortcuts', 'Open the full shortcut list.',
    function () { if (typeof openModal === 'function') openModal('m-shortcuts'); });

  /* ============================================================
     Site and theme, eight tools
     ============================================================ */

  var FONT_PAIRS = [
    { h: "'Bricolage Grotesque',Georgia,serif", b: 'Inter,system-ui,sans-serif', n: 'Bricolage and Inter' },
    { h: 'Georgia,serif', b: 'Inter,system-ui,sans-serif', n: 'Georgia and Inter' },
    { h: 'Inter,system-ui,sans-serif', b: 'Inter,system-ui,sans-serif', n: 'Inter throughout' },
    { h: "'JetBrains Mono',monospace", b: 'Inter,system-ui,sans-serif', n: 'Mono headings' },
    { h: 'Trebuchet MS,sans-serif', b: 'Verdana,sans-serif', n: 'Trebuchet and Verdana' },
    { h: "'Times New Roman',serif", b: 'Georgia,serif', n: 'Times and Georgia' }
  ];

  add('site-font-cycle', 'Site', 'Try the next font pairing', 'Step through six heading and body pairings.',
    function () {
      var list = (typeof PAIRS !== 'undefined' && Array.isArray(PAIRS) && PAIRS.length) ? PAIRS : FONT_PAIRS;
      var i = list.findIndex(function (p) { return p.h === state.theme.head; });
      var next = list[(i + 1) % list.length];
      state.theme.head = next.h;
      state.theme.body = next.b;
      themeRefresh('Typography: ' + (next.n || 'updated'));
    });

  add('site-radius-cycle', 'Site', 'Try the next corner radius', 'Cycle the shared corner radius from crisp to very round.',
    function () {
      var steps = [0, 4, 8, 12, 18, 24];
      var i = steps.indexOf(Number(state.theme.radius));
      state.theme.radius = steps[(i + 1) % steps.length];
      themeRefresh('Corner radius set to ' + state.theme.radius + ' pixels');
    });

  add('site-width-cycle', 'Site', 'Try the next content width', 'Step the page between 1080, 1200, 1280 and 1440 pixels.',
    function () {
      var steps = [1080, 1200, 1280, 1440];
      var i = steps.indexOf(Number(state.theme.width));
      state.theme.width = steps[(i + 1) % steps.length];
      if (typeof window.wfFitBlocksToPage === 'function') window.wfFitBlocksToPage();
      themeRefresh('Content width set to ' + state.theme.width + ' pixels');
    });

  add('site-shadow-cycle', 'Site', 'Try the next shadow depth', 'Move the shared shadow through none, soft, raised and lifted.',
    function () {
      var steps = ['none', 'soft', 'raised', 'lifted'];
      var i = steps.indexOf(state.theme.shadow);
      state.theme.shadow = steps[(i + 1) % steps.length];
      themeRefresh('Shadow set to ' + state.theme.shadow);
    });

  add('site-device-desktop', 'Site', 'Desktop canvas', 'Return the canvas to the desktop layout.',
    function () { var b = document.querySelectorAll('#vpGroup button')[0]; if (b) b.click(); });

  add('site-device-tablet', 'Site', 'Tablet canvas', 'Switch to the 834 pixel tablet layout.',
    function () { var b = document.querySelectorAll('#vpGroup button')[1]; if (b) b.click(); });

  add('site-device-mobile', 'Site', 'Mobile canvas', 'Switch to the 390 pixel mobile layout.',
    function () { var b = document.querySelectorAll('#vpGroup button')[2]; if (b) b.click(); });

  add('site-preview', 'Site', 'Preview the real site', 'Open the exported site in the preview frame.',
    function () {
      closePanel(); closeReport();
      if (typeof openPreview === 'function') openPreview(); else toastMsg('Preview is unavailable');
    });

  /* ============================================================
     The Studio+ panel
     ============================================================ */

  var STATE = { cat: 'All', query: '', installed: false };
  var panelEl, gridEl, countEl, chipsEl, searchEl, reportVeil, reportTitle, reportBody;

  function injectCSS() {
    if (document.getElementById('wfpStyle')) return;
    var style = document.createElement('style');
    style.id = 'wfpStyle';
    style.textContent = [
      '.wfp-veil{position:fixed;inset:0;z-index:380;background:var(--overlay-modal);display:none;align-items:stretch;justify-content:center;padding:22px}',
      '.wfp-veil.open{display:flex}',
      '.wfp-sheet{width:min(1080px,100%);max-height:100%;display:flex;flex-direction:column;overflow:hidden;background:var(--sf,#fff);color:var(--ink,#101318);border:1px solid var(--line,#e4e7ec);border-radius:var(--radius-6xl);box-shadow:var(--shadow-overlay);font-family:var(--ui,Inter,system-ui,sans-serif)}',
      '.wfp-head{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:14px 16px;border-bottom:1px solid var(--line,#e4e7ec)}',
      '.wfp-brand{display:flex;align-items:baseline;gap:8px}',
      '.wfp-brand b{font-family:var(--font-sans);font-size:18px;letter-spacing:-.02em}',
      '.wfp-brand span{font-size:12px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:var(--mu,#6d7480)}',
      '.wfp-search{flex:1;min-width:160px;position:relative}',
      '.wfp-search input{width:100%;height:34px;border:1px solid var(--line,#e4e7ec);border-radius:8px;background:var(--sf2,#f8f9fb);padding:0 10px;font:inherit;font-size:12px;color:inherit}',
      '.wfp-search input:focus{outline:0;border-color:var(--ac,#2f5bea);background:var(--bg);box-shadow:0 0 0 3px var(--acs,#edf1fe)}',
      '.wfp-close{height:32px;padding:0 12px;border:1px solid var(--line,#e4e7ec);border-radius:7px;background:transparent;font:600 12px inherit;color:inherit;cursor:pointer}',
      '.wfp-close:hover{background:var(--sf2,#f8f9fb)}',
      '.wfp-chips{display:flex;gap:6px;overflow-x:auto;padding:10px 16px 2px;scrollbar-width:none}',
      '.wfp-chips::-webkit-scrollbar{display:none}',
      '.wfp-chip{height:26px;padding:0 10px;border-radius:99px;border:1px solid var(--line,#e4e7ec);background:var(--sf,#fff);font:600 12px inherit;color:var(--mu,#6d7480);white-space:nowrap;cursor:pointer}',
      '.wfp-chip b{font-weight:500;opacity:.65;margin-left:5px}',
      '.wfp-chip.on{background:var(--primary);border-color:var(--primary);color:#fff}',
      '.wfp-chip.on b{opacity:.6}',
      '.wfp-count{font-size:12px;color:var(--li,#9aa1ad);padding:4px 16px 8px;font-family:var(--font-mono)}',
      '.wfp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:9px;padding:4px 16px 18px;overflow:auto;flex:1;align-content:start}',
      '.wfp-card{display:flex;flex-direction:column;gap:4px;text-align:left;padding:11px 12px;border:1px solid var(--line,#e4e7ec);border-radius:9px;background:var(--sf,#fff);color:inherit;cursor:pointer;font:inherit}',
      '.wfp-card:hover{border-color:var(--ac,#2f5bea);background:var(--acs,#edf1fe);box-shadow:var(--sh1,0 1px 2px rgba(16,24,40,.05))}',
      '.wfp-card b{font-size:12.5px;font-weight:700;line-height:1.3}',
      '.wfp-card span{font-size:12px;line-height:1.5;color:var(--mu,#6d7480)}',
      '.wfp-card em{font-style:normal;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--li,#9aa1ad);margin-top:3px}',
      '.wfp-empty{padding:30px;text-align:center;font-size:12px;color:var(--mu,#6d7480);grid-column:1/-1}',
      '.wfp-report{width:min(760px,100%);max-height:100%;display:flex;flex-direction:column;overflow:hidden;background:var(--sf,#fff);color:var(--ink,#101318);border:1px solid var(--line,#e4e7ec);border-radius:var(--radius-6xl);box-shadow:var(--shadow-overlay);font-family:var(--ui,Inter,system-ui,sans-serif)}',
      '.wfp-rhead{display:flex;align-items:center;gap:10px;padding:13px 16px;border-bottom:1px solid var(--line,#e4e7ec)}',
      '.wfp-rhead b{font-family:var(--font-sans);font-size:16px;letter-spacing:-.02em;flex:1}',
      '.wfp-rbody{padding:14px 16px 20px;overflow:auto;font-size:12px;line-height:1.6}',
      '.wfp-note{font-size:12px;color:var(--mu,#6d7480);margin-bottom:10px}',
      '.wfp-p{font-size:12px;line-height:1.65;color:var(--mu,#6d7480);white-space:pre-wrap;margin-top:10px}',
      '.wfp-table{width:100%;border-collapse:collapse;font-size:12px}',
      '.wfp-table th{text-align:left;font-size:11px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:var(--li,#9aa1ad);padding:7px 8px;border-bottom:1px solid var(--line,#e4e7ec);background:var(--sf2,#f8f9fb)}',
      '.wfp-table td{padding:7px 8px;border-bottom:1px solid var(--line,#e4e7ec);vertical-align:top}',
      '.wfp-table tr:last-child td{border-bottom:0}',
      '.wfp-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px}',
      '.wfp-kpis div{border:1px solid var(--line,#e4e7ec);border-radius:9px;padding:12px;background:var(--sf2,#f8f9fb)}',
      '.wfp-kpis b{display:block;font-family:var(--font-sans);font-size:22px;letter-spacing:-.02em}',
      '.wfp-kpis span{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--li,#9aa1ad)}',
      '.wfp-swatches{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}',
      '.wfp-swatches span{padding:22px 18px;border-radius:8px;font-size:12px;font-weight:600;border:1px solid rgba(0,0,0,.08)}',
      '.wfp-swatch-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}',
      '.wfp-swatch{display:flex;align-items:center;gap:8px;border:1px solid var(--line,#e4e7ec);border-radius:8px;padding:7px 8px}',
      '.wfp-swatch i{width:24px;height:24px;border-radius:6px;flex:none;border:1px solid rgba(0,0,0,.08)}',
      '.wfp-swatch b{font-family:var(--font-mono);font-size:12px;font-weight:500}',
      '.wfp-swatch span{font-size:11px;color:var(--li,#9aa1ad);margin-left:auto}',
      '.wfp-line{display:flex;gap:9px;padding:5px 0;border-bottom:1px solid var(--line,#e4e7ec);font-size:12px}',
      '.wfp-line b{font-family:var(--font-mono);font-size:11px;color:var(--ac,#2f5bea);min-width:26px}',
      '.wfp-block{margin-bottom:14px}',
      '.wfp-block h4{font-size:12px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:var(--mu,#6d7480);margin:10px 0 4px}',
      '.wfp-mini{height:23px;padding:0 7px;border:1px solid var(--line,#e4e7ec);border-radius:5px;background:var(--sf,#fff);font:600 12px inherit;color:inherit;cursor:pointer}',
      '.wfp-mini:hover{border-color:var(--ac,#2f5bea);color:var(--ac,#2f5bea)}',
      '.wfp-mini.danger:hover{border-color:#c02b2b;color:#c02b2b}',
      '.wfp-launch{display:inline-flex;align-items:center;gap:6px}',
      '.wfp-launch .wfp-plus{font-weight:800;font-size:12px;line-height:1;color:var(--ac,#2f5bea);display:inline-block}',
      '.wfp-dim{color:var(--mu,#6d7480)}',
      '@media (max-width:640px){.wfp-veil{padding:0}.wfp-sheet,.wfp-report{border-radius:0;max-height:100%;height:100%}.wfp-grid{grid-template-columns:1fr;padding:4px 10px 14px}.wfp-head{padding:10px}.wfp-brand b{font-size:16px}.wfp-chips{padding:8px 10px 2px}.wfp-count{padding:4px 10px 6px}.wfp-rbody{padding:10px}}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function buildPanel() {
    panelEl = document.createElement('div');
    panelEl.className = 'wfp-veil';
    panelEl.id = 'wfpVeil';
    panelEl.innerHTML = '<div class="wfp-sheet" role="dialog" aria-modal="true" aria-label="Studio plus tools">' +
      '<div class="wfp-head"><div class="wfp-brand"><b>Studio+</b><span>Local tools</span></div>' +
      '<div class="wfp-search"><input id="wfpSearch" type="search" placeholder="Search tools, for example contrast, width or sitemap" autocomplete="off" aria-label="Search tools"></div>' +
      '<button class="wfp-close" type="button" data-wfp-close="panel">Close</button></div>' +
      '<div class="wfp-chips" id="wfpChips"></div><div class="wfp-count" id="wfpCount"></div>' +
      '<div class="wfp-grid" id="wfpGrid"></div></div>';
    document.body.appendChild(panelEl);
    gridEl = document.getElementById('wfpGrid');
    chipsEl = document.getElementById('wfpChips');
    countEl = document.getElementById('wfpCount');
    searchEl = document.getElementById('wfpSearch');

    reportVeil = document.createElement('div');
    reportVeil.className = 'wfp-veil';
    reportVeil.id = 'wfpReportVeil';
    reportVeil.innerHTML = '<div class="wfp-report" role="dialog" aria-modal="true" aria-label="Tool report">' +
      '<div class="wfp-rhead"><b id="wfpRTitle">Report</b><button class="wfp-close" type="button" data-wfp-close="report">Close</button></div>' +
      '<div class="wfp-rbody" id="wfpRBody"></div></div>';
    document.body.appendChild(reportVeil);
    reportTitle = document.getElementById('wfpRTitle');
    reportBody = document.getElementById('wfpRBody');

    searchEl.addEventListener('input', function () { STATE.query = searchEl.value; renderGrid(); });
    panelEl.addEventListener('mousedown', function (ev) { if (ev.target === panelEl) closePanel(); });
    reportVeil.addEventListener('mousedown', function (ev) { if (ev.target === reportVeil) closeReport(); });
  }

  function categories() {
    var list = [];
    FEATURES.forEach(function (f) { if (list.indexOf(f.cat) < 0) list.push(f.cat); });
    return list;
  }

  function renderChips() {
    var counts = {};
    FEATURES.forEach(function (f) { counts[f.cat] = (counts[f.cat] || 0) + 1; });
    chipsEl.innerHTML = ['All'].concat(categories()).map(function (cat) {
      var n = cat === 'All' ? FEATURES.length : counts[cat];
      return '<button type="button" class="wfp-chip ' + (STATE.cat === cat ? 'on' : '') + '" data-wfp-cat="' + esc(cat) + '">' + esc(cat) + '<b>' + n + '</b></button>';
    }).join('');
  }

  function filtered() {
    var q = STATE.query.toLowerCase().trim();
    return FEATURES.filter(function (f) {
      if (STATE.cat !== 'All' && f.cat !== STATE.cat) return false;
      if (!q) return true;
      return (f.name + ' ' + f.hint + ' ' + f.cat + ' ' + f.id).toLowerCase().indexOf(q) >= 0;
    });
  }

  function renderGrid() {
    var list = filtered();
    countEl.textContent = list.length + ' of ' + FEATURES.length + ' tools' + (STATE.cat === 'All' ? '' : ' in ' + STATE.cat);
    gridEl.innerHTML = list.length ? list.map(function (f) {
      return '<button type="button" class="wfp-card" data-wfp-run="' + esc(f.id) + '"><b>' + esc(f.name) + '</b><span>' + esc(f.hint) + '</span><em>' + esc(f.cat) + '</em></button>';
    }).join('') : '<div class="wfp-empty">No tool matches that search. Try another word or choose All.</div>';
  }

  function openPanel() {
    if (!STATE.installed) return toastMsg('Studio+ is still starting');
    STATE.cat = STATE.cat || 'All';
    renderChips();
    renderGrid();
    panelEl.classList.add('open');
    clearTimeout(openPanel._t);
    openPanel._t = setTimeout(function () { searchEl.focus(); }, 40);
  }

  function closePanel() { if (panelEl) panelEl.classList.remove('open'); }

  function openReport(title, bodyHtml, note) {
    if (!reportVeil) {
      injectCSS();
      buildPanel();
    }
    reportTitle.textContent = title;
    reportBody.innerHTML = (note ? '<p class="wfp-note">' + esc(note) + '</p>' : '') + (bodyHtml || '');
    reportVeil.classList.add('open');
  }

  function closeReport() { if (reportVeil) reportVeil.classList.remove('open'); }

  function runFeature(id) {
    var f = FEATURES.filter(function (x) { return x.id === id; })[0];
    if (!f) return toastMsg('That tool was not found');
    try {
      var result = f.run();
      if (result && typeof result.then === 'function') {
        result.catch(function (err) { toastMsg('That tool could not finish: ' + (err && err.message ? err.message : 'unknown error')); });
      }
      window.dispatchEvent(new CustomEvent('wfplus-ran', { detail: { id: id } }));
      return result;
    } catch (err) {
      toastMsg('That tool could not run: ' + (err && err.message ? err.message : 'unknown error'));
    }
  }

  function injectLaunchers() {
    var stage = document.getElementById('stagebar');
    var count = document.getElementById('elCount');
    if (stage && count && !document.getElementById('wfpStageBtn')) {
      var b = document.createElement('button');
      b.id = 'wfpStageBtn';
      b.type = 'button';
      b.className = 'btn sm wfp-launch';
      b.innerHTML = '<span class="wfp-plus">+</span> Studio+ <span class="kbd">' + FEATURES.length + '</span>';
      b.title = 'Open the Studio+ tools, Alt P';
      b.addEventListener('click', openPanel);
      stage.insertBefore(b, count);
    }
  }

  function install() {
    if (STATE.installed) return;
    STATE.installed = true;
    injectCSS();
    buildPanel();
    injectLaunchers();

    if (typeof ACTIONS !== 'undefined' && Array.isArray(ACTIONS)) {
      FEATURES.forEach(function (f) {
        ACTIONS.push({ g: 'Studio+', l: f.name, k: '', r: function () { runFeature(f.id); } });
      });
    }

    document.addEventListener('click', function (ev) {
      var run = ev.target.closest('[data-wfp-run]');
      if (run) { ev.preventDefault(); runFeature(run.getAttribute('data-wfp-run')); return; }
      var cat = ev.target.closest('[data-wfp-cat]');
      if (cat) { STATE.cat = cat.getAttribute('data-wfp-cat'); renderChips(); renderGrid(); return; }
      var close = ev.target.closest('[data-wfp-close]');
      if (close) {
        var which = close.getAttribute('data-wfp-close');
        if (which === 'panel') closePanel(); else if (which === 'report') closeReport(); else { closePanel(); closeReport(); }
        return;
      }
      var ver = ev.target.closest('[data-wfp-ver]');
      if (ver) { restoreVersion(parseInt(ver.getAttribute('data-wfp-ver'), 10)); return; }
      var del = ev.target.closest('[data-wfp-verdel]');
      if (del) { deleteVersion(parseInt(del.getAttribute('data-wfp-verdel'), 10)); return; }
    });

    document.addEventListener('keydown', function (ev) {
      var open = (panelEl && panelEl.classList.contains('open')) || (reportVeil && reportVeil.classList.contains('open'));
      if (ev.key === 'Escape' && open) {
        closePanel(); closeReport();
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }
      if (ev.altKey && (ev.key === 'p' || ev.key === 'P')) {
        ev.preventDefault();
        if (panelEl && panelEl.classList.contains('open')) closePanel(); else openPanel();
      }
    }, true);

    if (location.hash === '#studio-plus') openPanel();
    window.dispatchEvent(new Event('wfplus-ready'));
  }

  window.WFPlus = {
    features: FEATURES,
    run: runFeature,
    open: openPanel,
    report: openReport,
    count: FEATURES.length,
    version: '1.0.0'
  };

  if (window.__wfReady) install();
  else {
    window.addEventListener('wf-ready', install, { once: true });
    setTimeout(install, 3000);
  }
})();
