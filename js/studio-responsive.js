/* WebForge Studio, responsive layout editor.
   Loaded after the studio boot files. It never talks to the network.

   The studio's existing device model uses el.resp.t / el.resp.m. This module
   keeps that working for the current canvas, while also writing the newer
   el.rules.t / el.rules.m contract that studio-data.js uses for exported
   media queries. Empty values mean "inherit desktop". */
(function () {
  'use strict';

  var VERSION = '1.0.0';
  var BREAKPOINTS = { t: { label: 'Tablet', width: 1024 }, m: { label: 'Mobile', width: 640 } };
  var FIELDS = ['w', 'order', 'hide', 'fs', 'ta', 'pad', 'gap', 'align'];
  var installed = false;
  var open = false;
  var panel = null;
  var overlay = null;
  var previewTag = null;
  var baseRender = null;
  var last = { sel: null, vp: null, page: null };
  var onlyOverridden = false;
  var saveTimer = 0;
  var refreshTimer = 0;
  var stagebarTries = 0;
  var openerEl = null;

  function $(id) { return document.getElementById(id); }
  function getState() { try { return typeof state !== 'undefined' ? state : null; } catch (e) { return null; } }
  function REG() { try { return window.StudioData && window.StudioData.REG || {}; } catch (e) { return {}; } }
  function selectedEl() { try { return typeof selected === 'function' ? selected() : null; } catch (e) { return null; } }
  function doRender() { try { if (typeof render === 'function') return render(); } catch (e) {} return null; }
  function doCommit() { try { if (typeof commit === 'function') commit(); } catch (e) {} }
  function fitCanvas() { try { if (typeof fitZoom === 'function') fitZoom(); } catch (e) {} }
  function notify(msg) { try { if (typeof toast === 'function') toast(msg); } catch (e) {} }
  function desktopWidth() {
    var st = getState();
    return (st && st.theme && st.theme.width) || 1280;
  }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function clamp(n, lo, hi) { n = Number(n); if (!isFinite(n)) n = lo; return Math.max(lo, Math.min(hi, n)); }
  function labelOf(el) {
    if (!el) return 'Block';
    return el.name || (REG()[el.type] && REG()[el.type].lb) || el.type || 'Block';
  }
  function els() {
    var st = getState();
    return st && Array.isArray(st.els) ? st.els : [];
  }
  function currentVp() {
    var st = getState();
    return st && (st.vp === 't' || st.vp === 'm') ? st.vp : 'd';
  }

  /* ---------- data ---------- */

  function cleanRule(src) {
    var out = {};
    if (!src || typeof src !== 'object') return out;
    FIELDS.forEach(function (k) {
      if (src[k] !== undefined && src[k] !== null && src[k] !== '') out[k] = src[k];
    });
    if (src.css && String(src.css).trim()) out.css = String(src.css);
    return out;
  }

  /* el.resp is the single store. Projects saved with the newer el.rules
     contract are folded into el.resp once so the studio, export and panel agree. */
  function migrateRules(el) {
    if (!el || !el.rules || typeof el.rules !== 'object') return el;
    if (!el.resp || typeof el.resp !== 'object') el.resp = {};
    ['t', 'm'].forEach(function (dev) {
      var newer = el.rules[dev];
      if (newer && typeof newer === 'object') {
        var older = el.resp[dev] && typeof el.resp[dev] === 'object' ? cleanRule(el.resp[dev]) : {};
        el.resp[dev] = Object.assign({}, cleanRule(newer), older);
      }
    });
    delete el.rules;
    return el;
  }

  /* Read from the studio contract, after folding in any legacy rules copy. */
  function ruleOf(el, dev) {
    if (!el || (dev !== 't' && dev !== 'm')) return {};
    migrateRules(el);
    var older = el.resp && el.resp[dev] && typeof el.resp[dev] === 'object' ? el.resp[dev] : null;
    return cleanRule(older || {});
  }

  function hasAny(rule) {
    if (!rule) return false;
    if (rule.css && String(rule.css).trim()) return true;
    return FIELDS.some(function (k) {
      return rule[k] !== undefined && rule[k] !== null && rule[k] !== '' && rule[k] !== false;
    });
  }

  function countOf(el, dev) {
    var r = ruleOf(el, dev), n = 0;
    FIELDS.forEach(function (k) {
      if (r[k] !== undefined && r[k] !== null && r[k] !== '' && r[k] !== false) n++;
    });
    if (r.css && String(r.css).trim()) n++;
    return n;
  }

  function pageCount(dev) {
    return els().reduce(function (n, el) { return n + (countOf(el, dev) ? 1 : 0); }, 0);
  }

  function ensureBucket(el, dev) {
    migrateRules(el);
    el.resp = el.resp && typeof el.resp === 'object' ? el.resp : {};
    if (!el.resp[dev] || typeof el.resp[dev] !== 'object') el.resp[dev] = {};
    return el.resp[dev];
  }

  function setRule(el, dev, key, value) {
    if (!el || (dev !== 't' && dev !== 'm') || FIELDS.indexOf(key) < 0) return false;
    var current = ruleOf(el, dev);
    ensureBucket(el, dev);
    if (key === 'hide') {
      value = value === true || value === 'true' || value === '1' || value === 1;
      if (value) current.hide = true; else delete current.hide;
    } else if (value === '' || value === null || value === undefined) {
      delete current[key];
    } else if (key === 'w') {
      current.w = clamp(value, 10, 100);
    } else if (key === 'order') {
      current.order = clamp(parseInt(value, 10) || 0, 0, 999);
    } else if (key === 'fs') {
      current.fs = clamp(value, 8, 96);
    } else if (key === 'pad') {
      current.pad = clamp(value, 0, 120);
    } else if (key === 'gap') {
      current.gap = clamp(value, 0, 200);
    } else if (key === 'ta') {
      if (value !== 'left' && value !== 'center' && value !== 'right') delete current.ta;
      else current.ta = value;
    } else if (key === 'align') {
      if (value !== 'left' && value !== 'center' && value !== 'right') delete current.align;
      else current.align = value;
    } else {
      current[key] = value;
    }
    el.resp[dev] = current;
    if (el.rules && typeof el.rules === 'object') {
      delete el.rules[dev];
      if (!Object.keys(el.rules).length) delete el.rules;
    } else if (el.rules !== undefined) delete el.rules;
    return true;
  }

  function clearBreakpoint(el, dev) {
    if (!el || (dev !== 't' && dev !== 'm')) return;
    if (el.rules && typeof el.rules === 'object') { delete el.rules[dev]; if (!Object.keys(el.rules).length) delete el.rules; }
    else if (el.rules !== undefined) delete el.rules;
    if (el.resp && typeof el.resp === 'object') { delete el.resp[dev]; if (!Object.keys(el.resp).length) delete el.resp; }
    else if (el.resp !== undefined) delete el.resp;
  }

  function clearAll(el) {
    clearBreakpoint(el, 't');
    clearBreakpoint(el, 'm');
    if (el.rules && !Object.keys(el.rules).length) delete el.rules;
    if (el.resp && !Object.keys(el.resp).length) delete el.resp;
  }

  function copyDesktop(el, dev) {
    if (!el || (dev !== 't' && dev !== 'm')) return;
    var W = desktopWidth();
    var idx = els().indexOf(el);
    var width = el.w ? Math.round((el.w / W) * 100) : 100;
    setRule(el, dev, 'w', clamp(width, 10, 100));
    if (idx >= 0) setRule(el, dev, 'order', idx);
    if (el.fs) setRule(el, dev, 'fs', el.fs);
    if (el.ta) setRule(el, dev, 'ta', el.ta);
    var pad = parseInt(el.pad, 10);
    if (pad) setRule(el, dev, 'pad', pad);
    setRule(el, dev, 'gap', 0);
    renderPreview();
    doRender();
    scheduleCommit();
    refresh(true);
  }

  function stackOnMobile(el) {
    if (!el) return;
    var st = getState();
    if (st && st.vp !== 'm') setDevice('m');
    setRule(el, 'm', 'w', 100);
    setRule(el, 'm', 'align', 'center');
    setRule(el, 'm', 'gap', 12);
    renderPreview();
    doRender();
    scheduleCommit();
    refresh(true);
    notify(labelOf(el) + ' will stack full width on mobile');
  }

  function scheduleCommit() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(doCommit, 450);
  }

  /* ---------- live canvas preview ---------- */

  function fontSelector(el) {
    var t = el && el.type;
    if (/^h[1-6]$/.test(t || '')) return t;
    if (t === 'p') return 'p';
    if (t === 'lead') return '.lead';
    if (t === 'quote' || t === 'pullquote') return 'blockquote';
    if (t === 'display' || t === 'gradientTitle' || t === 'academicTitle') return '.h,.wfc>div[style*="font-size"],.wfc h1';
    if (t === 'eyebrow' || t === 'overline') return '.eyebrow,.up';
    if (t === 'smallText' || t === 'caption' || t === 'footnote') return '.tiny,.caption,small';
    return '.wfc h1,.wfc h2,.wfc h3,.wfc h4,.wfc p,.wfc li,.wfc .lead,.wfc blockquote';
  }

  function renderPreview() {
    var dev = currentVp();
    if (!previewTag) {
      previewTag = document.createElement('style');
      previewTag.id = 'wfRespPreview';
      document.head.appendChild(previewTag);
    }
    if (dev === 'd') { previewTag.textContent = ''; return; }
    var css = [];
    els().forEach(function (el) {
      if (!el || !el.id) return;
      var r = ruleOf(el, dev);
      if (!hasAny(r)) return;
      var safeId = String(el.id).replace(/"/g, '\\"');
      var base = '#canvas .cel:is([data-id="' + safeId + '"],[data-wf-id="' + safeId + '"])';
      if (r.w !== undefined && r.w !== '') css.push(base + '{width:' + clamp(r.w, 10, 100) + '%!important}');
      if (r.gap !== undefined && r.gap !== '') css.push(base + '{margin-top:' + clamp(r.gap, 0, 200) + 'px!important}');
      if (r.ta) css.push(base + ' .cel-content{text-align:' + r.ta + '!important}');
      if (r.pad !== undefined && r.pad !== '') css.push(base + ' .cel-content{padding:' + clamp(r.pad, 0, 120) + 'px!important}');
      if (r.fs) css.push(base + ' .cel-content :is(' + fontSelector(el) + '){font-size:' + clamp(r.fs, 8, 96) + 'px!important}');
    });
    previewTag.textContent = css.join('\n');
  }

  /* ---------- UI ---------- */

  function injectCSS() {
    if ($('wfRespCss')) return;
    var style = document.createElement('style');
    style.id = 'wfRespCss';
    style.textContent = [
      '#wfRespBtn{white-space:nowrap}',
      '#wfRespBtn .wfr-dot{width:6px;height:6px;border-radius:50%;background:var(--ac);display:inline-block;margin-left:2px;opacity:.9}',
      '.wfr-overlay{position:fixed;inset:0;z-index:150;background:rgba(16,19,24,.18);display:flex;justify-content:flex-end}',
      '.wfr-overlay[hidden]{display:none!important}',
      '.wfr-panel{width:380px;max-width:100%;height:100%;background:var(--sf);color:var(--ink,#101318);border-left:1px solid var(--line);box-shadow:-18px 0 50px rgba(16,24,40,.16);display:flex;flex-direction:column;font-family:var(--ui,Inter,system-ui,sans-serif)}',
      '.wfr-head{display:flex;align-items:center;gap:9px;padding:15px 16px 12px;border-bottom:1px solid var(--line);flex:none}',
      '.wfr-head .wfr-mark{width:32px;height:32px;border-radius:var(--radius-md);display:grid;place-items:center;background:var(--primary);color:#fff;flex:none}',
      '.wfr-head h2{font-family:var(--dp,"Bricolage Grotesque",Georgia,serif);font-size:16px;font-weight:700;letter-spacing:-.01em;margin:0 0 2px}',
      '.wfr-head p{font-size:12px;line-height:1.5;color:var(--mu);margin:0}',
      '.wfr-x{margin-left:auto;width:32px;height:32px;border-radius:var(--radius-md);border:1px solid var(--line);background:var(--bg);color:var(--text-muted);display:grid;place-items:center;flex:none;cursor:pointer}',
      '.wfr-x:hover{background:var(--active-item);color:var(--text)}',
      '.wfr-devices{display:flex;gap:4px;padding:10px 16px;border-bottom:1px solid var(--line);flex:none;background:var(--sf2)}',
      '.wfr-dev{flex:1;height:34px;border:1px solid transparent;border-radius:var(--radius-pill);background:transparent;font-size:12px;font-weight:600;color:var(--text-muted);display:inline-flex;align-items:center;justify-content:center;gap:5px;cursor:pointer}',
      '.wfr-dev:hover{background:var(--active-item);border-color:var(--line);color:var(--text)}',
      '.wfr-dev.on{background:var(--primary);border-color:var(--primary);color:#fff}',
      '.wfr-dev b{font-family:var(--mo,JetBrains Mono,monospace);font-size:10px;font-weight:500;opacity:.75}',
      '.wfr-body{flex:1;overflow:auto;min-height:0;padding-bottom:20px}',
      '.wfr-sec{padding:12px 16px;border-bottom:1px solid var(--line)}',
      '.wfr-sec-h{display:flex;align-items:center;gap:7px;margin-bottom:8px}',
      '.wfr-sec-h h3{font-size:11px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--text-muted);margin:0}',
      '.wfr-sec-h .wfr-space{flex:1}',
      '.wfr-sec-h small{font-size:11px;color:var(--text-muted)}',
      '.wfr-now{border:1px solid var(--line);border-radius:8px;padding:10px 11px;background:var(--sf2);display:flex;gap:8px;align-items:flex-start}',
      '.wfr-now .wfr-ic{width:29px;height:29px;border-radius:var(--radius-sm);background:var(--info-bg);color:var(--link);display:grid;place-items:center;font-family:var(--mo,JetBrains Mono,monospace);font-size:11px;font-weight:700;flex:none}',
      '.wfr-now b{display:block;font-size:13px;font-weight:600;line-height:1.35}',
      '.wfr-now span{display:block;font-size:12px;color:var(--text-muted);line-height:1.5;margin-top:2px}',
      '.wfr-note{font-size:12px;line-height:1.55;color:var(--text-muted);margin:8px 0 0}',
      '.wfr-grid{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:9px}',
      '.wfr-field{min-width:0}',
      '.wfr-field.full{grid-column:1/-1}',
      '.wfr-field label{display:flex;align-items:center;gap:5px;font-size:12px;font-weight:600;color:var(--text-muted);margin-bottom:4px}',
      '.wfr-field label em{font-style:normal;font-weight:500;color:var(--text-muted);font-size:11px}',
      '.wfr-field input,.wfr-field select{width:100%;height:32px;border:1px solid var(--border);border-radius:var(--radius-md);background:var(--bg);padding:0 8px;font-size:13px;color:var(--text);outline:0}',
      '.wfr-field input:focus,.wfr-field select:focus{border-color:var(--ac);box-shadow:0 0 0 2px var(--acs)}',
      '.wfr-field input::placeholder{color:var(--li)}',
      '.wfr-toggle{display:flex;align-items:center;justify-content:space-between;gap:8px;border:1px solid var(--border);border-radius:var(--radius-md);height:32px;padding:0 8px;background:var(--bg);font-size:12px;color:var(--text-muted)}',
      '.wfr-toggle input{width:14px;height:14px;accent-color:var(--ac)}',
      '.wfr-actions{display:flex;gap:5px;flex-wrap:wrap;margin-top:9px}',
      '.wfr-btn{height:30px;padding:0 10px;border:1px solid var(--border);border-radius:var(--radius-pill);background:var(--bg);font-size:12px;font-weight:500;color:var(--text);cursor:pointer;display:inline-flex;align-items:center;gap:5px}',
      '.wfr-btn:hover{background:var(--active-item);border-color:var(--border)}',
      '.wfr-btn.primary{background:var(--primary);border-color:transparent;color:#fff}',
      '.wfr-btn.primary:hover{background:var(--primary);filter:brightness(.9)}',
      '.wfr-btn.danger{color:var(--error);border-color:transparent;background:var(--error-bg)}',
      '.wfr-btn:disabled{opacity:.42;cursor:not-allowed}',
      '.wfr-warn{margin-top:10px;border:1px solid transparent;background:var(--warning-bg);color:var(--warning);border-radius:var(--radius-md);padding:9px 11px;font-size:12px;line-height:1.55}',
      '.wfr-empty{padding:26px 16px;text-align:center;color:var(--text-muted);font-size:12px;line-height:1.6}',
      '.wfr-filter{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--text-muted);margin:0 0 7px}',
      '.wfr-filter input{accent-color:var(--ac)}',
      '.wfr-list{display:flex;flex-direction:column;gap:3px}',
      '.wfr-row{display:flex;align-items:center;gap:7px;width:100%;padding:6px 7px;border:1px solid transparent;border-radius:5px;background:transparent;text-align:left;cursor:pointer}',
      '.wfr-row:hover{background:var(--sf2);border-color:var(--line)}',
      '.wfr-row.on{background:var(--acs);border-color:var(--ab)}',
      '.wfr-row .wfr-ric{font-family:var(--mo,JetBrains Mono,monospace);font-size:10px;color:var(--text-muted);width:24px;flex:none;text-align:center}',
      '.wfr-row .wfr-rn{font-size:12px;font-weight:600;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}',
      '.wfr-row .wfr-c{font-family:var(--mo,JetBrains Mono,monospace);font-size:10px;color:var(--text-muted);flex:none}',
      '.wfr-row .wfr-c b{color:var(--link);font-weight:600}',
      '.wfr-foot{padding:10px 16px;border-top:1px solid var(--line);font-size:11px;line-height:1.55;color:var(--text-muted);flex:none;background:var(--sf2)}',
      '.wfr-foot b{color:var(--mu);font-weight:700}',
      '@media (max-width:700px){.wfr-panel{width:100%}.wfr-grid{grid-template-columns:1fr 1fr}}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function stagebarButton() {
    if ($('wfRespBtn')) return;
    var bar = $('stagebar');
    if (!bar) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn sm';
    b.id = 'wfRespBtn';
    b.title = 'Edit tablet and mobile versions, Alt R';
    b.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="13" height="16" rx="2"/><rect x="17" y="9" width="5" height="11" rx="1.5"/></svg><span>Responsive</span>';
    var before = $('previewBtn') || $('toolsBtn') || $('studioPlusBtn') || null;
    if (before && before.parentNode === bar) bar.insertBefore(b, before);
    else bar.appendChild(b);
    b.addEventListener('click', function () { toggle(); });
  }

  function addPaletteAction() {
    try {
      if (typeof ACTIONS === 'undefined' || !Array.isArray(ACTIONS)) return;
      if (ACTIONS.some(function (a) { return a && a.l === 'Open responsive layout'; })) return;
      ACTIONS.push({
        g: 'Design',
        l: 'Open responsive layout',
        k: 'Alt R',
        r: function () { openPanel(); }
      });
    } catch (e) {}
  }

  function deviceTab(dev) {
    var count = dev === 'd' ? 0 : pageCount(dev);
    return '<button type="button" class="wfr-dev' + (currentVp() === dev ? ' on' : '') + '" data-wfr-dev="' + dev + '">' +
      (dev === 'd' ? 'Desktop' : BREAKPOINTS[dev].label) +
      (dev === 'd' ? '' : ' <b>' + count + '</b>') + '</button>';
  }

  function field(label, key, value, opts) {
    opts = opts || {};
    var hint = value === '' || value === undefined || value === null ? 'inherit' : '';
    return '<div class="wfr-field' + (opts.full ? ' full' : '') + '">' +
      '<label for="wfr-' + key + '">' + esc(label) + (hint ? ' <em>' + hint + '</em>' : '') + '</label>' +
      '<input id="wfr-' + key + '" data-wfr-field="' + key + '" type="' + (opts.type || 'number') + '"' +
      (opts.min !== undefined ? ' min="' + opts.min + '"' : '') +
      (opts.max !== undefined ? ' max="' + opts.max + '"' : '') +
      ' value="' + esc(value === undefined || value === null ? '' : value) + '" placeholder="' + esc(opts.placeholder || 'Inherit desktop') + '">' +
      '</div>';
  }

  function selectedPanel() {
    var el = selectedEl();
    if (!el) {
      return '<div class="wfr-empty"><b>No block selected.</b><br>Click a block on the canvas, then set what changes on tablet or mobile.</div>';
    }
    var dev = currentVp();
    var r = ruleOf(el, dev);
    var desktopSummary = 'x ' + (el.x || 0) + ' · y ' + (el.y || 0) + ' · ' + (el.w || 0) + 'px wide' +
      (el.fs ? ' · ' + el.fs + 'px type' : '') + (el.ta ? ' · ' + el.ta : '');
    var head = '<div class="wfr-now"><span class="wfr-ic">' + esc(((REG()[el.type] && REG()[el.type].ic) || 'EL').slice(0, 3)) + '</span>' +
      '<span style="min-width:0"><b>' + esc(labelOf(el)) + '</b><span>' + esc(desktopSummary) + '</span></span></div>';

    if (dev === 'd') {
      return '<div class="wfr-sec"><div class="wfr-sec-h"><h3>Selected block</h3><span class="wfr-space"></span><small>Desktop master</small></div>' + head +
        '<p class="wfr-note">Desktop is the master layout. Switch to Tablet or Mobile above to change width, order, visibility, type size, alignment or padding for that screen only.</p>' +
        '<div class="wfr-actions"><button type="button" class="wfr-btn" data-wfr-device="t">Edit tablet</button><button type="button" class="wfr-btn" data-wfr-device="m">Edit mobile</button></div></div>';
    }

    var name = BREAKPOINTS[dev].label;
    var overrideCount = countOf(el, dev);
    return '<div class="wfr-sec"><div class="wfr-sec-h"><h3>Selected block</h3><span class="wfr-space"></span><small class="wfr-sel-count">' + overrideCount + ' override' + (overrideCount === 1 ? '' : 's') + '</small></div>' + head +
      '<p class="wfr-note">Empty fields inherit desktop. These values become media queries in the exported site.</p>' +
      '<div class="wfr-grid">' +
        field('Width, %', 'w', r.w === undefined ? '' : r.w, { min: 10, max: 100, placeholder: 'Inherit, 100%' }) +
        field('Order', 'order', r.order === undefined ? '' : r.order, { min: 0, max: 999, placeholder: 'Inherit' }) +
        field('Font size, px', 'fs', r.fs === undefined ? '' : r.fs, { min: 8, max: 96, placeholder: 'Inherit' }) +
        field('Top margin, px', 'gap', r.gap === undefined ? '' : r.gap, { min: 0, max: 200, placeholder: 'Inherit' }) +
        field('Padding, px', 'pad', r.pad === undefined ? '' : r.pad, { min: 0, max: 120, placeholder: 'Inherit' }) +
        '<div class="wfr-field"><label for="wfr-ta">Text align</label><select id="wfr-ta" data-wfr-field="ta">' +
          '<option value=""' + (!r.ta ? ' selected' : '') + '>Inherit desktop</option>' +
          '<option value="left"' + (r.ta === 'left' ? ' selected' : '') + '>Left</option>' +
          '<option value="center"' + (r.ta === 'center' ? ' selected' : '') + '>Centre</option>' +
          '<option value="right"' + (r.ta === 'right' ? ' selected' : '') + '>Right</option></select></div>' +
        '<div class="wfr-field full"><label for="wfr-hide">Visibility on ' + name.toLowerCase() + '</label>' +
          '<div class="wfr-toggle"><span>Hide this block on ' + name.toLowerCase() + '</span><input id="wfr-hide" data-wfr-field="hide" type="checkbox"' + (r.hide ? ' checked' : '') + '></div></div>' +
      '</div>' +
      '<div class="wfr-actions">' +
        '<button type="button" class="wfr-btn" data-wfr-act="copy">Copy desktop</button>' +
        '<button type="button" class="wfr-btn" data-wfr-act="stack">Stack on mobile</button>' +
        '<button type="button" class="wfr-btn" data-wfr-act="reset-one">Reset ' + name.toLowerCase() + '</button>' +
        '<button type="button" class="wfr-btn danger" data-wfr-act="reset-all">Reset all</button>' +
      '</div>' +
      (overrideCount ? '<p class="wfr-note">Reset removes every override for this screen. Desktop stays untouched.</p>' : '') +
    '</div>';
  }

  function pagePanel() {
    var dev = currentVp();
    var list = els();
    var total = list.length;
    var overridden = dev === 'd' ? list.filter(function (el) { return countOf(el, 't') || countOf(el, 'm'); }).length : pageCount(dev);
    var rows = list.filter(function (el) {
      return !onlyOverridden || (dev === 'd' ? (countOf(el, 't') || countOf(el, 'm')) : countOf(el, dev));
    }).map(function (el) {
      var t = countOf(el, 't'), m = countOf(el, 'm');
      var count = dev === 'd' ? (t || m) : (dev === 't' ? t : m);
      return '<button type="button" class="wfr-row' + (el.id === (selectedEl() && selectedEl().id) ? ' on' : '') + '" data-wfr-select="' + esc(el.id) + '">' +
        '<span class="wfr-ric">' + esc(((REG()[el.type] && REG()[el.type].ic) || 'EL').slice(0, 3)) + '</span>' +
        '<span class="wfr-rn">' + esc(labelOf(el)) + '</span>' +
        '<span class="wfr-c">' + (dev === 'd' ? (t ? 'T' + t : '') + (m ? ' M' + m : '') : (count ? '<b>' + count + '</b>' : '—')) + '</span></button>';
    }).join('');
    var empty = onlyOverridden ? 'No blocks have overrides on this screen.' : 'This page has no blocks yet.';
    var warn = dev !== 'd' && total && !pageCount(dev)
      ? '<div class="wfr-warn"><b>No ' + BREAKPOINTS[dev].label.toLowerCase() + ' overrides yet.</b> This page inherits the desktop layout and the automatic stacking rules. Select a block to tailor it.</div>'
      : '';
    return '<div class="wfr-sec"><div class="wfr-sec-h"><h3>Page overrides</h3><span class="wfr-space"></span><small class="wfr-page-count">' + overridden + ' of ' + total + ' blocks' + (dev === 'd' ? ' with a device version' : ' on ' + BREAKPOINTS[dev].label.toLowerCase()) + '</small></div>' +
      '<label class="wfr-filter"><input type="checkbox" id="wfr-only"' + (onlyOverridden ? ' checked' : '') + '> Only blocks with overrides</label>' +
      (rows ? '<div class="wfr-list">' + rows + '</div>' : '<div class="wfr-empty">' + empty + '</div>') + warn +
      (dev !== 'd' && pageCount(dev) ? '<div class="wfr-actions"><button type="button" class="wfr-btn danger" data-wfr-act="reset-page">Reset all ' + BREAKPOINTS[dev].label.toLowerCase() + ' overrides</button></div>' : '') +
    '</div>';
  }

  function panelHTML() {
    return '<div class="wfr-head"><span class="wfr-mark" aria-hidden="true"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="13" height="16" rx="2"/><rect x="17" y="9" width="5" height="11" rx="1.5"/></svg></span>' +
      '<div><h2>Responsive layout</h2><p>Desktop is the master. Tailor each screen without touching it.</p></div>' +
      '<button type="button" class="wfr-x" data-wfr-close aria-label="Close responsive layout"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg></button></div>' +
      '<div class="wfr-devices">' + deviceTab('d') + deviceTab('t') + deviceTab('m') + '</div>' +
      '<div class="wfr-body" id="wfrBody">' + selectedPanel() + pagePanel() + '</div>' +
      '<div class="wfr-foot"><b>Tablet</b> ≤ 1024px · <b>Mobile</b> ≤ 640px. Empty fields inherit desktop. All edits stay in this browser.</div>';
  }

  function buildPanel() {
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.className = 'wfr-overlay';
      overlay.id = 'wfRespOverlay';
      overlay.hidden = true;
      overlay.innerHTML = '<aside class="wfr-panel" id="wfRespPanel" role="dialog" aria-modal="true" aria-label="Responsive layout"></aside>';
      document.body.appendChild(overlay);
      overlay.addEventListener('mousedown', function (ev) { if (ev.target === overlay) closePanel(); });
      panel = $('wfRespPanel');
      bindPanel();
    }
    return panel;
  }

  function refresh(force) {
    if (!open) return;
    var el = selectedEl(), st = getState();
    var sig = { sel: el ? el.id : null, vp: currentVp(), page: st ? st.pageId : null };
    var changed = force || sig.sel !== last.sel || sig.vp !== last.vp || sig.page !== last.page;
    last = sig;
    if (!panel) return;
    /* Rebuild only when the target changes, so typing never loses focus. */
    if (!changed) {
      var body = $('wfrBody');
      if (body) {
        var oldScroll = body.scrollTop;
        body.innerHTML = selectedPanel() + pagePanel();
        body.scrollTop = oldScroll;
      }
      return;
    }
    panel.innerHTML = panelHTML();
    bindPanel();
  }

  function bindPanel() {
    if (!panel || panel.__wfrBound) return;
    panel.__wfrBound = true;
    panel.addEventListener('input', onField);
    panel.addEventListener('change', onField);
    panel.addEventListener('click', onClick);
  }

  function liveSummary() {
    if (!open || !panel) return;
    var dev = currentVp(), el = selectedEl();
    if (dev !== 'd' && el) {
      var n = countOf(el, dev);
      var selCount = panel.querySelector('.wfr-sel-count');
      if (selCount) selCount.textContent = n + ' override' + (n === 1 ? '' : 's');
    }
    var t = panel.querySelector('[data-wfr-dev="t"] b');
    var m = panel.querySelector('[data-wfr-dev="m"] b');
    if (t) t.textContent = String(pageCount('t'));
    if (m) m.textContent = String(pageCount('m'));
    var pageCountEl = panel.querySelector('.wfr-page-count');
    if (pageCountEl) {
      var total = els().length;
      var overridden = dev === 'd' ? els().filter(function (x) { return countOf(x, 't') || countOf(x, 'm'); }).length : pageCount(dev);
      pageCountEl.textContent = overridden + ' of ' + total + ' blocks' + (dev === 'd' ? ' with a device version' : ' on ' + BREAKPOINTS[dev].label.toLowerCase());
    }
  }

  function onField(ev) {
    var node = ev.target.closest('[data-wfr-field]');
    if (!node) return;
    var el = selectedEl();
    if (!el) return;
    var key = node.dataset.wfrField;
    var value = node.type === 'checkbox' ? node.checked : node.value;
    setRule(el, currentVp(), key, value);
    liveSummary();
    renderPreview();
    doRender();
    scheduleCommit();
    if (ev.type === 'change') setTimeout(function () { refresh(false); }, 0);
  }

  function onClick(ev) {
    if (ev.target.closest('[data-wfr-close]')) { closePanel(); return; }
    var dev = ev.target.closest('[data-wfr-dev]');
    if (dev) { setDevice(dev.dataset.wfrDev); return; }
    var edit = ev.target.closest('[data-wfr-device]');
    if (edit) { setDevice(edit.dataset.wfrDevice); return; }
    var sel = ev.target.closest('[data-wfr-select]');
    if (sel) {
      try { if (typeof select === 'function') select(sel.dataset.wfrSelect); } catch (e) {}
      refresh(true);
      return;
    }
    var act = ev.target.closest('[data-wfr-act]');
    if (!act) return;
    var el = selectedEl();
    var action = act.dataset.wfrAct;
    if (action === 'copy') {
      if (el) { copyDesktop(el, currentVp()); notify('Desktop values copied to ' + BREAKPOINTS[currentVp()].label.toLowerCase()); }
    } else if (action === 'stack') {
      if (el) stackOnMobile(el);
    } else if (action === 'reset-one') {
      if (el) { clearBreakpoint(el, currentVp()); renderPreview(); doRender(); scheduleCommit(); refresh(true); notify(BREAKPOINTS[currentVp()].label + ' version reset'); }
    } else if (action === 'reset-all') {
      if (el && window.confirm('Remove the tablet and mobile versions of this block? Desktop stays untouched.')) {
        clearAll(el); renderPreview(); doRender(); scheduleCommit(); refresh(true); notify('Device versions reset');
      }
    } else if (action === 'reset-page') {
      var devKey = currentVp();
      if (devKey !== 'd' && window.confirm('Remove every ' + BREAKPOINTS[devKey].label.toLowerCase() + ' override on this page? Desktop stays untouched.')) {
        els().forEach(function (x) { clearBreakpoint(x, devKey); });
        renderPreview(); doRender(); scheduleCommit(); refresh(true); notify(BREAKPOINTS[devKey].label + ' overrides reset');
      }
    }
  }

  function onOnly(ev) {
    if (ev.target && ev.target.id === 'wfr-only') {
      onlyOverridden = !!ev.target.checked;
      refresh(true);
    }
  }

  function setDevice(dev) {
    if (dev !== 'd' && dev !== 't' && dev !== 'm') return;
    /* Always set the screen, even when the button already looks active. The
       button can lag behind the canvas after a new or opened website. */
    if (typeof window.wfSetViewport === 'function') {
      window.wfSetViewport(dev);
    } else {
      var btn = document.querySelector('#vpGroup [data-vp="' + dev + '"]');
      if (btn) btn.click();
      else {
        var st = getState();
        if (st) { st.vp = dev; doRender(); fitCanvas(); }
      }
    }
    refresh(true);
  }

  function ensureStagebarButton() {
    stagebarButton();
    if (!$('wfRespBtn') && stagebarTries < 50) { stagebarTries++; setTimeout(ensureStagebarButton, 400); }
  }

  function openPanel() {
    injectCSS();
    buildPanel();
    openerEl = document.activeElement && typeof document.activeElement.focus === 'function' ? document.activeElement : null;
    open = true;
    overlay.hidden = false;
    document.documentElement.classList.add('wfr-open');
    last = { sel: null, vp: null, page: null };
    panel.innerHTML = panelHTML();
    bindPanel();
    renderPreview();
    var first = panel.querySelector('[data-wfr-close]');
    if (first) first.focus();
  }

  function closePanel() {
    open = false;
    if (overlay) overlay.hidden = true;
    document.documentElement.classList.remove('wfr-open');
    if (openerEl && document.contains(openerEl) && typeof openerEl.focus === 'function') {
      try { openerEl.focus(); } catch (e) {}
    }
    openerEl = null;
  }

  function toggle() { if (open) closePanel(); else openPanel(); }

  function install() {
    if (installed) return;
    installed = true;
    injectCSS();
    ensureStagebarButton();
    addPaletteAction();
    document.addEventListener('change', function (ev) {
      if (ev.target && ev.target.id === 'wfr-only') onOnly(ev);
      if (ev.target && ev.target.id === 'pageSelect') setTimeout(function () { refresh(true); }, 0);
      if (ev.target && ev.target.closest && ev.target.closest('[data-r]') && open) setTimeout(function () { refresh(true); }, 0);
    }, true);
    /* The built-in device section resets el.resp directly. Clear the new
       rules copy in the same gesture so the reset is complete. */
    document.addEventListener('click', function (ev) {
      if (!ev.target || !ev.target.closest || !ev.target.closest('[data-act="resetdev"]')) return;
      var st = getState();
      if (!st || (st.vp !== 't' && st.vp !== 'm')) return;
      var list = [];
      try { list = typeof selectedEls === 'function' ? selectedEls() : [selectedEl()]; } catch (e) { list = [selectedEl()]; }
      list = (list || []).filter(Boolean);
      if (!list.length) return;
      list.forEach(function (x) { clearBreakpoint(x, st.vp); });
      renderPreview();
      scheduleCommit();
      if (open) setTimeout(function () { refresh(true); }, 0);
    }, true);
    document.addEventListener('click', function (ev) {
      if (ev.target && ev.target.closest && ev.target.closest('[data-vp]')) setTimeout(renderPreview, 0);
    }, true);
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && open) { closePanel(); return; }
      if (ev.altKey && !ev.ctrlKey && !ev.metaKey && (String(ev.key).toLowerCase() === 'r' || ev.code === 'KeyR')) {
        ev.preventDefault(); toggle();
      }
    });
    /* Wrap render once. The wrapper only decorates the existing render; it
       never calls itself and never rewrites element properties. */
    try {
      baseRender = window.render;
      if (typeof baseRender === 'function' && !baseRender.__wfrWrapped) {
        var wrapped = function () {
          var out = baseRender.apply(this, arguments);
          try {
            renderPreview();
            if (open) {
              var st = getState(), selEl = selectedEl();
              var sig = { sel: selEl ? selEl.id : null, vp: currentVp(), page: st ? st.pageId : null };
              if (sig.sel !== last.sel || sig.vp !== last.vp || sig.page !== last.page) refresh(true);
              else if (panel && typeof panel.contains === 'function' && !panel.contains(document.activeElement)) {
                clearTimeout(refreshTimer);
                refreshTimer = setTimeout(function () { refresh(false); }, 80);
              }
            }
          } catch (e) {}
          return out;
        };
        wrapped.__wfrWrapped = true;
        window.render = wrapped;
      }
    } catch (e) {}
    renderPreview();
    try { window.dispatchEvent(new Event('wfresponsive-ready')); } catch (e) {}
  }

  if (window.__wfReady) setTimeout(install, 0);
  else window.addEventListener('wf-ready', install, { once: true });
  /* A defensive fallback for hosts that boot the studio after a slow import. */
  setTimeout(function () { if (!installed) install(); }, 4000);

  window.WFResponsive = {
    open: openPanel,
    close: closePanel,
    toggle: toggle,
    getRules: function (el) {
      el = el || selectedEl();
      if (!el) return null;
      return { t: ruleOf(el, 't'), m: ruleOf(el, 'm') };
    },
    setRule: function (elOrId, dev, key, value) {
      var el = elOrId && typeof elOrId === 'object' ? elOrId : els().filter(function (x) { return x.id === elOrId; })[0];
      if (!el) return false;
      if (!setRule(el, dev, key, value)) return false;
      renderPreview(); doRender(); scheduleCommit();
      if (open) refresh(true);
      return true;
    },
    reset: function (elOrId, dev) {
      var el = elOrId && typeof elOrId === 'object' ? elOrId : els().filter(function (x) { return x.id === elOrId; })[0];
      if (!el) return false;
      if (dev === 't' || dev === 'm') clearBreakpoint(el, dev); else clearAll(el);
      renderPreview(); doRender(); scheduleCommit(); refresh(true);
      return true;
    },
    pageSummary: function () {
      var out = { t: pageCount('t'), m: pageCount('m'), blocks: els().length };
      return out;
    },
    version: VERSION
  };
})();
