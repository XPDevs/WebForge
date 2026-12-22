/* WebForge Studio, code builder error console and formatter.
   Loaded after the editor and hooked into its code builder. Everything stays
   in this browser. */
(function () {
  'use strict';

  var doc = document;
  var installed = false;
  var entries = [];
  var lastDoc = '';

  function byId(id) { return doc.getElementById(id); }
  function escHtml(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* ---------- capture script for the preview iframe ---------- */
  var CAPTURE = '(function(){try{' +
    'function send(e){try{parent.postMessage({type:"wf-code-console",entry:e},"*")}catch(x){}}' +
    'window.addEventListener("error",function(ev){try{var t=ev.target;' +
    'if(t&&t!==window&&t.nodeType===1){var tag=String(t.tagName||"").toLowerCase();' +
    'if(tag==="link"||tag==="script"||tag==="img"||tag==="source"||tag==="audio"||tag==="video"||tag==="iframe"||tag==="embed"||tag==="object"){' +
    'var url=t.getAttribute("src")||t.getAttribute("href")||"";send({kind:"resource",tag:tag,url:url});}return;}' +
    'send({kind:"error",message:String(ev.message||"Script error"),filename:String(ev.filename||""),line:Number(ev.lineno)||0,col:Number(ev.colno)||0});' +
    '}catch(x){}},true);' +
    'window.addEventListener("unhandledrejection",function(ev){try{var r=ev.reason,m="";try{m=r&&r.message?String(r.message):String(r)}catch(x){m="Unhandled promise rejection"}' +
    'send({kind:"error",message:m,filename:"",line:0,col:0});}catch(x){}});' +
    'if(window.console&&typeof console.error==="function"){var orig=console.error.bind(console);console.error=function(){try{var parts=[];for(var i=0;i<arguments.length;i++){var a=arguments[i];if(a&&a.message)parts.push(String(a.message));else if(typeof a==="string")parts.push(a);else{try{parts.push(JSON.stringify(a))}catch(x){parts.push(String(a))}}}send({kind:"console",message:parts.join(" "),filename:"",line:0,col:0});}catch(x){}orig.apply(console,arguments);};}' +
    '}catch(x){}})();';

  function injectCapture(html) {
    var tag = '<script>' + CAPTURE + '</script>';
    var m = /<head\b[^>]*>/i.exec(html);
    if (m) return html.slice(0, m.index + m[0].length) + tag + html.slice(m.index + m[0].length);
    m = /<html\b[^>]*>/i.exec(html);
    if (m) return html.slice(0, m.index + m[0].length) + tag + html.slice(m.index + m[0].length);
    m = /^\s*<!doctype[^>]*>/i.exec(html);
    if (m) return html.slice(0, m[0].length) + tag + html.slice(m[0].length);
    return tag + html;
  }

  /* ---------- line mapping back to virtual files ---------- */
  function lineNumberAt(text, index) {
    if (index <= 0) return 1;
    return text.slice(0, index).split('\n').length;
  }

  function previewEntryName() {
    try {
      if (typeof cbEntryName === 'function') return cbEntryName() || '';
    } catch (e) {}
    return '';
  }

  function mapRuntimeLine(docLine) {
    var fallback = previewEntryName();
    if (!docLine) return { file: '', line: 0 };
    var html = lastDoc;
    if (!html) return { file: fallback, line: docLine };
    var re = /<(script|style)\b[^>]*\bdata-wf-source="([^"]*)"[^>]*>([\s\S]*?)<\/(?:script|style)\s*>/gi;
    var m;
    while ((m = re.exec(html))) {
      var content = m[3];
      var lead = content.charAt(0) === '\n' ? 1 : 0;
      var raw = content.slice(lead);
      if (raw.length && raw.charAt(raw.length - 1) === '\n') raw = raw.slice(0, -1);
      var openEnd = m.index + m[0].indexOf('>') + 1;
      var first = lineNumberAt(html, openEnd + lead);
      var count = raw.split('\n').length;
      if (docLine >= first && docLine < first + count) {
        return { file: m[2], line: docLine - first + 1 };
      }
    }
    return { file: fallback, line: docLine };
  }

  function findReference(url) {
    if (!url) return null;
    var files = [];
    try { files = cbEnsureCode().files || []; } catch (e) { return null; }
    var ordered = files.slice().sort(function (a, b) {
      var ka = typeof cbKind === 'function' ? cbKind(a.name) : '';
      var kb = typeof cbKind === 'function' ? cbKind(b.name) : '';
      var pa = ka === 'html' ? 0 : (ka === 'css' ? 1 : 2);
      var pb = kb === 'html' ? 0 : (kb === 'css' ? 1 : 2);
      return pa - pb;
    });
    for (var i = 0; i < ordered.length; i++) {
      var f = ordered[i];
      var text = String(f.text == null ? '' : f.text);
      var at = text.indexOf(url);
      if (at >= 0) return { file: f.name, line: lineNumberAt(text, at) };
    }
    return null;
  }

  /* ---------- console state and view ---------- */
  function clearEntries() {
    if (!entries.length) return;
    entries = [];
    renderConsole();
  }

  function addEntry(raw) {
    if (!raw || typeof raw !== 'object') return;
    var kind = raw.kind === 'resource' ? 'resource' : (raw.kind === 'console' ? 'console' : 'error');
    var entry = { kind: kind, message: '', file: '', line: 0, refFile: '', refLine: 0, url: '', tag: '' };
    if (kind === 'error') {
      entry.message = String(raw.message == null ? 'Script error' : raw.message);
      var mapped = mapRuntimeLine(Number(raw.line) || 0);
      entry.file = mapped.file || '';
      entry.line = mapped.line || 0;
    } else if (kind === 'resource') {
      entry.tag = String(raw.tag || '');
      entry.url = String(raw.url || '');
      entry.message = 'Failed to load ' + (entry.tag || 'file') + (entry.url ? ': ' + entry.url : '');
      var ref = findReference(entry.url);
      if (ref) { entry.refFile = ref.file; entry.refLine = ref.line; }
    } else {
      entry.message = String(raw.message == null ? 'Console error' : raw.message);
    }
    entries.push(entry);
    renderConsole();
  }

  function locationOf(entry) {
    if (entry.kind === 'resource') {
      return entry.refFile ? entry.refFile + ' line ' + entry.refLine : 'missing file';
    }
    if (entry.file) return entry.file + (entry.line ? ' line ' + entry.line : '');
    return entry.kind === 'console' ? 'console' : 'preview';
  }

  function kindLabel(entry) {
    if (entry.kind === 'resource') return 'Request';
    if (entry.kind === 'console') return 'Console';
    return 'Error';
  }

  function renderConsole() {
    var list = byId('cbConsoleList');
    var count = byId('cbConsoleCount');
    if (!list) return;
    if (count) {
      count.textContent = entries.length ? entries.length + (entries.length === 1 ? ' issue' : ' issues') : '0 issues';
      count.classList.toggle('has', entries.length > 0);
    }
    if (!entries.length) {
      list.innerHTML = '<div class="cbConsole-empty">No errors. Errors from the preview appear here.</div>';
      return;
    }
    list.innerHTML = entries.map(function (e, i) {
      return '<button type="button" class="cbConsole-row ' + e.kind + '" data-cbci="' + i + '" title="' + escHtml(locationOf(e)) + '">' +
        '<span class="cbConsole-kind">' + escHtml(kindLabel(e)) + '</span>' +
        '<span class="cbConsole-msg">' + escHtml(e.message) + '</span>' +
        '<span class="cbConsole-loc">' + escHtml(locationOf(e)) + '</span>' +
        '</button>';
    }).join('');
  }

  function placeCaret(lineNo) {
    var input = byId('cbInput');
    if (!input) return;
    var lines = String(input.value == null ? '' : input.value).split('\n');
    var n = Math.max(1, Math.min(Number(lineNo) || 1, lines.length));
    var offset = 0;
    for (var i = 0; i < n - 1; i++) offset += lines[i].length + 1;
    input.focus();
    try { input.setSelectionRange(offset, offset); } catch (e) {}
    try { input.scrollTop = Math.max(0, (n - 4) * 20); input.scrollLeft = 0; } catch (e) {}
    if (typeof cbPaintEditor === 'function') cbPaintEditor();
    if (typeof cbUpdatePos === 'function') cbUpdatePos();
  }

  function openEntry(entry) {
    if (!entry) return;
    var target = null;
    if (entry.kind === 'resource') {
      if (entry.refFile && typeof cbFile === 'function' && cbFile(entry.refFile)) target = { file: entry.refFile, line: entry.refLine || 1 };
    } else if (entry.file && typeof cbFile === 'function' && cbFile(entry.file)) {
      target = { file: entry.file, line: entry.line || 1 };
    }
    if (!target || typeof cbOpenFile !== 'function') return;
    cbOpenFile(target.file, { now: true });
    placeCaret(target.line);
  }

  /* ---------- HTML formatter ---------- */
  var VOID_TAGS = { area: 1, base: 1, br: 1, col: 1, embed: 1, hr: 1, img: 1, input: 1, link: 1, meta: 1, param: 1, source: 1, track: 1, wbr: 1 };
  var BLOCK_TAGS = {
    html: 1, head: 1, body: 1, meta: 1, link: 1, title: 1, base: 1, noscript: 1, template: 1,
    div: 1, section: 1, article: 1, header: 1, footer: 1, nav: 1, main: 1, aside: 1, p: 1,
    h1: 1, h2: 1, h3: 1, h4: 1, h5: 1, h6: 1, ul: 1, ol: 1, li: 1, dl: 1, dt: 1, dd: 1,
    table: 1, thead: 1, tbody: 1, tfoot: 1, tr: 1, th: 1, td: 1, caption: 1, form: 1,
    fieldset: 1, legend: 1, figure: 1, figcaption: 1, blockquote: 1, hr: 1, details: 1,
    summary: 1, dialog: 1, audio: 1, video: 1, canvas: 1, iframe: 1, picture: 1, address: 1,
    svg: 1, g: 1, defs: 1, symbol: 1, clippath: 1, mask: 1, pattern: 1, lineargradient: 1,
    radialgradient: 1, filter: 1, rect: 1, circle: 1, ellipse: 1, line: 1, polygon: 1,
    polyline: 1, path: 1, text: 1, tspan: 1, use: 1, stop: 1
  };

  function formatHtml(src) {
    var text = String(src == null ? '' : src).replace(/\r\n?/g, '\n');
    if (!text.trim()) return '';
    var tokens = [];
    var i = 0;
    while (i < text.length) {
      if (text.charAt(i) === '<') {
        if (text.substr(i, 4) === '<!--') {
          var ce = text.indexOf('-->', i + 4);
          var cend = ce < 0 ? text.length : ce + 3;
          tokens.push({ type: 'comment', raw: text.slice(i, cend), start: i, end: cend });
          i = cend; continue;
        }
        if (text.charAt(i + 1) === '!' || text.charAt(i + 1) === '?') {
          var de = text.indexOf('>', i + 2);
          var dend = de < 0 ? text.length : de + 1;
          tokens.push({ type: 'decl', raw: text.slice(i, dend), start: i, end: dend });
          i = dend; continue;
        }
        var q = null, k = i + 1;
        while (k < text.length) {
          var ch = text.charAt(k);
          if (q) { if (ch === q) q = null; }
          else if (ch === '"' || ch === "'") q = ch;
          else if (ch === '>') { k++; break; }
          k++;
        }
        var raw = text.slice(i, k);
        var tm = /^<\s*(\/?)\s*([A-Za-z][\w:-]*)/.exec(raw);
        if (tm) {
          var tag = tm[2].toLowerCase();
          if (tm[1] === '/') {
            tokens.push({ type: 'close', tag: tag, raw: raw, start: i, end: k });
            i = k; continue;
          }
          var selfClose = /\/\s*>$/.test(raw);
          tokens.push({ type: 'open', tag: tag, raw: raw, selfClose: selfClose || !!VOID_TAGS[tag], start: i, end: k });
          i = k;
          if (!selfClose && /^(script|style|pre|textarea)$/.test(tag)) {
            var cre = new RegExp('<\\/\\s*' + tag + '\\s*>', 'ig');
            cre.lastIndex = k;
            var cm = cre.exec(text);
            var iend = cm ? cm.index : text.length;
            if (iend > k) tokens.push({ type: 'rawtext', raw: text.slice(k, iend), start: k, end: iend });
            if (cm) {
              tokens.push({ type: 'close', tag: tag, raw: cm[0], start: cm.index, end: cm.index + cm[0].length });
              i = cm.index + cm[0].length;
            } else i = text.length;
          }
          continue;
        }
        tokens.push({ type: 'text', raw: raw, start: i, end: k });
        i = k; continue;
      }
      var next = text.indexOf('<', i);
      var tend = next < 0 ? text.length : next;
      tokens.push({ type: 'text', raw: text.slice(i, tend), start: i, end: tend });
      i = tend;
    }

    var root = { type: 'root', children: [] };
    var stack = [root];
    for (var t = 0; t < tokens.length; t++) {
      var tok = tokens[t];
      var parent = stack[stack.length - 1];
      if (tok.type === 'open') {
        var el = { type: 'el', tag: tok.tag, openRaw: tok.raw, selfClose: tok.selfClose, innerStart: tok.end, innerEnd: tok.end, closeRaw: '', children: [] };
        parent.children.push(el);
        if (!tok.selfClose) stack.push(el);
      } else if (tok.type === 'close') {
        var idx = -1;
        for (var j = stack.length - 1; j >= 1; j--) { if (stack[j].tag === tok.tag) { idx = j; break; } }
        if (idx > 0) {
          for (var j2 = stack.length - 1; j2 >= idx; j2--) {
            stack[j2].innerEnd = tok.start;
            stack[j2].closeRaw = j2 === idx ? tok.raw : '';
          }
          stack.length = idx;
        } else {
          parent.children.push({ type: 'raw', raw: tok.raw });
        }
      } else if (tok.type === 'text' || tok.type === 'rawtext') {
        parent.children.push({ type: 'text', raw: tok.raw });
      } else {
        parent.children.push({ type: tok.type, raw: tok.raw });
      }
    }
    for (var u = 1; u < stack.length; u++) stack[u].innerEnd = text.length;

    var out = [];
    function pad(n) { return new Array(n + 1).join('  '); }
    function isBlock(tag) { return !!BLOCK_TAGS[tag]; }
    function isRaw(tag) { return /^(script|style|pre|textarea)$/.test(tag); }
    function innerOf(node) { return text.slice(node.innerStart, node.innerEnd); }
    function emit(node, depth) {
      if (node.type === 'text') {
        var value = String(node.raw).replace(/[ \t]+$/gm, '').trim();
        if (value) out.push(pad(depth) + value);
        return;
      }
      if (node.type === 'comment' || node.type === 'decl' || node.type === 'raw') {
        out.push(pad(depth) + String(node.raw).trim());
        return;
      }
      if (node.type !== 'el') return;
      var tag = node.tag;
      var open = String(node.openRaw).trim();
      if (node.selfClose) { out.push(pad(depth) + open); return; }
      var inner = innerOf(node);
      var close = node.closeRaw || '';
      if (isRaw(tag)) { out.push(pad(depth) + open + inner + close); return; }
      if (!isBlock(tag)) { out.push(pad(depth) + open + inner + close); return; }
      if (!/\S/.test(inner)) { out.push(pad(depth) + open + close); return; }
      var kids = node.children || [];
      var hasBlockKid = kids.some(function (c) { return c.type === 'el' && (isBlock(c.tag) || isRaw(c.tag)); });
      if (!hasBlockKid) { out.push(pad(depth) + open + inner.trim() + close); return; }
      out.push(pad(depth) + open);
      kids.forEach(function (c) {
        if (c.type === 'text') {
          var v = String(c.raw).replace(/[ \t]+$/gm, '').trim();
          if (v) out.push(pad(depth + 1) + v);
          return;
        }
        emit(c, depth + 1);
      });
      out.push(pad(depth) + close);
    }
    root.children.forEach(function (c) { emit(c, 0); });
    var result = out.join('\n').replace(/[ \t]+$/gm, '');
    return result ? result + '\n' : '';
  }

  /* ---------- CSS formatter ---------- */
  function formatCss(src) {
    var s = String(src == null ? '' : src).replace(/\r\n?/g, '\n');
    if (!s.trim()) return '';
    var out = '', depth = 0, item = '', paren = 0;
    function indent(n) { return new Array(n + 1).join('  '); }
    function pushLine(value, d) { if (value !== '') out += indent(d) + value + '\n'; }
    function addSpace() { if (item && !/\s$/.test(item)) item += ' '; }
    var i = 0;
    while (i < s.length) {
      var ch = s.charAt(i);
      if (ch === '/' && s.charAt(i + 1) === '*') {
        var end = s.indexOf('*/', i + 2);
        var com = s.slice(i, end < 0 ? s.length : end + 2);
        if (!item.trim()) pushLine(com, depth);
        else item += (/\s$/.test(item) ? '' : ' ') + com;
        i = end < 0 ? s.length : end + 2;
        continue;
      }
      if (ch === '"' || ch === "'") {
        var quote = ch, j = i + 1;
        while (j < s.length) {
          var c = s.charAt(j);
          if (c === '\\') { j += 2; continue; }
          if (c === quote) { j++; break; }
          j++;
        }
        item += s.slice(i, j);
        i = j; continue;
      }
      if (ch === '(') { paren++; item += ch; i++; continue; }
      if (ch === ')') { if (paren > 0) paren--; item += ch; i++; continue; }
      if (ch === '{' && paren === 0) {
        var sel = item.trim().replace(/\s+/g, ' ');
        pushLine((sel ? sel + ' ' : '') + '{', depth);
        depth++; item = ''; i++; continue;
      }
      if (ch === ';' && paren === 0) {
        var decl = item.trim();
        if (decl) pushLine(decl + ';', depth);
        item = ''; i++; continue;
      }
      if (ch === '}' && paren === 0) {
        var last = item.trim();
        if (last) pushLine(last + ';', depth);
        item = '';
        depth = Math.max(0, depth - 1);
        pushLine('}', depth);
        i++; continue;
      }
      if (/\s/.test(ch)) { addSpace(); i++; continue; }
      item += ch; i++;
    }
    var tail = item.trim();
    if (tail) pushLine(tail, depth);
    return out;
  }

  /* ---------- JS formatter (reindent only) ---------- */
  function formatJs(src) {
    var s = String(src == null ? '' : src).replace(/\r\n?/g, '\n');
    if (!s.trim()) return '';
    var lines = s.split('\n');
    if (lines.length && lines[lines.length - 1] === '') lines.pop();
    var out = [];
    var depth = 0, inBlock = false, inTemplate = false;
    function scanLine(line) {
      var opens = 0, closes = 0;
      for (var i = 0; i < line.length; i++) {
        var ch = line.charAt(i);
        if (inBlock) {
          if (ch === '*' && line.charAt(i + 1) === '/') { inBlock = false; i++; }
          continue;
        }
        if (inTemplate) {
          if (ch === '\\') { i++; continue; }
          if (ch === '`') inTemplate = false;
          continue;
        }
        if (ch === '/' && line.charAt(i + 1) === '/') break;
        if (ch === '/' && line.charAt(i + 1) === '*') { inBlock = true; i++; continue; }
        if (ch === '"' || ch === "'") {
          var q = ch;
          i++;
          while (i < line.length) {
            var c = line.charAt(i);
            if (c === '\\') { i += 2; continue; }
            if (c === q) break;
            i++;
          }
          continue;
        }
        if (ch === '`') { inTemplate = true; continue; }
        if (ch === '{') opens++;
        else if (ch === '}') closes++;
      }
      return { opens: opens, closes: closes };
    }
    for (var li = 0; li < lines.length; li++) {
      var rawLine = lines[li];
      if (inBlock || inTemplate) {
        out.push(rawLine);
        var st = scanLine(rawLine);
        depth = Math.max(0, depth + st.opens - st.closes);
        continue;
      }
      var line = rawLine.trim();
      if (!line) { out.push(''); continue; }
      var mm = /^}+/.exec(line);
      var leadClose = mm ? mm[0].length : 0;
      var outDepth = Math.max(0, depth - leadClose);
      out.push(new Array(outDepth + 1).join('  ') + line);
      var state = scanLine(line);
      depth = Math.max(0, outDepth + state.opens - Math.max(0, state.closes - leadClose));
    }
    while (out.length && out[out.length - 1] === '') out.pop();
    return out.length ? out.join('\n') + '\n' : '';
  }

  function formatText(src) {
    var s = String(src == null ? '' : src);
    if (!s.trim()) return '';
    return s.split(/\r?\n/).map(function (line) { return line.replace(/[ \t]+$/, ''); }).join('\n').replace(/\s+$/, '') + '\n';
  }

  function formatActive() {
    var f = typeof cbFile === 'function' ? cbFile(state.code.active) : null;
    if (!f) { if (typeof toast === 'function') toast('Open a file first'); return; }
    var kind = typeof cbKind === 'function' ? cbKind(f.name) : '';
    var before = String(f.text == null ? '' : f.text);
    var after = before;
    try {
      if (kind === 'html' || kind === 'svg') after = formatHtml(before);
      else if (kind === 'css') after = formatCss(before);
      else if (kind === 'js') after = formatJs(before);
      else if (kind === 'json') {
        try { after = JSON.stringify(JSON.parse(before), null, 2) + '\n'; }
        catch (err) {
          if (typeof toast === 'function') toast('That JSON has a syntax error. Nothing changed.');
          return;
        }
      } else after = formatText(before);
    } catch (err) {
      if (typeof toast === 'function') toast('Could not format ' + f.name);
      return;
    }
    var input = byId('cbInput');
    if (!input) return;
    if (after !== before) {
      f.text = after;
      input.value = after;
      if (typeof cbOnInput === 'function') cbOnInput();
      else {
        if (typeof cbPaintEditor === 'function') cbPaintEditor();
        if (typeof cbUpdateFileHead === 'function') cbUpdateFileHead();
        if (typeof save === 'function') save();
      }
    }
    if (typeof toast === 'function') toast('Formatted ' + f.name);
  }

  /* ---------- styles and panel ---------- */
  function injectStyles() {
    if (byId('cbConsoleStyle')) return;
    var style = doc.createElement('style');
    style.id = 'cbConsoleStyle';
    style.textContent =
      '#cbConsole{flex:none;display:flex;flex-direction:column;min-height:0;max-height:148px;background:#0b1016;border-top:1px solid #1c2633;color:#a9b6c9}' +
      '#cbConsoleHead{display:flex;align-items:center;gap:8px;padding:5px 10px;flex-shrink:0}' +
      '#cbConsoleHead b{font:800 9px var(--ui);letter-spacing:.1em;text-transform:uppercase;color:#8291a6}' +
      '#cbConsoleCount{font:9px var(--mo);color:#66758a;white-space:nowrap}' +
      '#cbConsoleCount.has{color:#ff9c8a}' +
      '#cbConsoleClear{margin-left:auto;height:20px;padding:0 7px;border:1px solid #1c2633;border-radius:4px;background:#121a24;font:600 9.5px var(--ui);color:#a9b6c9}' +
      '#cbConsoleClear:hover{border-color:#2c3a4d;color:#fff}' +
      '#cbConsoleList{overflow:auto;min-height:0;padding:0 5px 5px;scrollbar-width:thin}' +
      '.cbConsole-empty{padding:3px 5px 5px;font:10px var(--ui);color:#66758a}' +
      '.cbConsole-row{display:flex;align-items:baseline;gap:7px;width:100%;padding:4px 5px;border:0;border-radius:4px;background:transparent;text-align:left;cursor:pointer;font:10px/1.5 var(--ui);color:#d6deeb}' +
      '.cbConsole-row:hover{background:#161d28}' +
      '.cbConsole-kind{flex:none;font:700 7.5px var(--mo);letter-spacing:.04em;text-transform:uppercase;color:#ff9c8a}' +
      '.cbConsole-row.console .cbConsole-kind{color:#f6c177}' +
      '.cbConsole-msg{flex:1;min-width:0;word-break:break-word}' +
      '.cbConsole-loc{flex:none;font:9px var(--mo);color:#7fb4ff;white-space:nowrap}';
    (doc.head || doc.documentElement).appendChild(style);
  }

  function buildPanel() {
    if (byId('cbConsole')) return;
    var status = doc.querySelector('#codeView .cb-edit .cb-status');
    if (!status) return;
    var panel = doc.createElement('div');
    panel.id = 'cbConsole';
    panel.setAttribute('aria-label', 'Preview console');
    panel.innerHTML =
      '<div id="cbConsoleHead"><b>Console</b><span id="cbConsoleCount">0 issues</span>' +
      '<button type="button" id="cbConsoleClear" title="Clear the console">Clear</button></div>' +
      '<div id="cbConsoleList"><div class="cbConsole-empty">No errors. Errors from the preview appear here.</div></div>';
    status.parentNode.insertBefore(panel, status.nextSibling);
    var clear = byId('cbConsoleClear');
    if (clear) clear.addEventListener('click', clearEntries);
    var list = byId('cbConsoleList');
    if (list) {
      list.addEventListener('click', function (ev) {
        var row = ev.target.closest('[data-cbci]');
        if (!row) return;
        var idx = Number(row.dataset.cbci);
        if (idx >= 0 && idx < entries.length) openEntry(entries[idx]);
      });
    }
  }

  function addFormatButton() {
    if (byId('cbFormat')) return;
    var reload = byId('cbReload');
    if (!reload || !reload.parentNode) return;
    var btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'cb-headbtn';
    btn.id = 'cbFormat';
    btn.textContent = 'Format';
    btn.title = 'Format the open file';
    reload.parentNode.insertBefore(btn, reload);
    btn.addEventListener('click', formatActive);
  }

  /* ---------- preview hooks ---------- */
  function wrapPreview() {
    if (typeof window.cbPreviewDoc === 'function' && !window.cbPreviewDoc.__wfConsole) {
      var origDoc = window.cbPreviewDoc;
      var wrappedDoc = function () {
        var html = origDoc.apply(this, arguments);
        try { lastDoc = injectCapture(String(html == null ? '' : html)); return lastDoc; } catch (e) { lastDoc = String(html == null ? '' : html); return html; }
      };
      wrappedDoc.__wfConsole = true;
      window.cbPreviewDoc = wrappedDoc;
    }
    if (typeof window.cbRefreshPreview === 'function' && !window.cbRefreshPreview.__wfConsole) {
      var origRefresh = window.cbRefreshPreview;
      var wrappedRefresh = function () {
        clearEntries();
        return origRefresh.apply(this, arguments);
      };
      wrappedRefresh.__wfConsole = true;
      window.cbRefreshPreview = wrappedRefresh;
    }
  }

  function bindMessages() {
    window.addEventListener('message', function (ev) {
      var data = ev.data;
      if (!data || typeof data !== 'object' || data.type !== 'wf-code-console') return;
      var frame = byId('cbFrame');
      if (!frame || ev.source !== frame.contentWindow) return;
      addEntry(data.entry);
    });
  }

  function install() {
    if (installed) return;
    installed = true;
    try {
      if (!byId('codeView')) return;
      injectStyles();
      buildPanel();
      addFormatButton();
      wrapPreview();
      bindMessages();
      window.WFCodeConsole = {
        clear: clearEntries,
        format: formatActive,
        formatHtml: formatHtml,
        formatCss: formatCss,
        formatJs: formatJs,
        entries: function () { return entries.slice(); }
      };
    } catch (e) {}
  }

  if (window.__wfReady) install();
  else window.addEventListener('wf-ready', install, { once: true });
})();
