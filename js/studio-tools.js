/* WebForge Studio, production tools.
   Collections, code, motion, SVG and image studios, languages,
   form endpoints, layout presets and the deployment assistant.
   Loaded after studio-more.js. Everything stays in this browser. */
(function () {
  'use strict';

  var doc = document;
  function id(x) { return doc.getElementById(x); }
  function txt(v) { return String(v == null ? '' : v); }
  function clone(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }
  function keyOf(v, fb) { return txt(v).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || fb || 'field'; }
  function slugOf(v, fb) { return txt(v).toLowerCase().replace(/[^a-z0-9]+/g, '').replace(/^\d+/, '') || fb || 'item'; }
  function bytes(n) { n = Number(n) || 0; if (n < 1024) return n + ' B'; if (n < 1048576) return (n < 102400 ? (n / 1024).toFixed(1) : Math.round(n / 1024)) + ' KB'; return (n / 1048576).toFixed(1) + ' MB'; }
  function pageFile(p, i) { return i === 0 ? 'index.html' : (p.slug || 'page') + '.html'; }
  function notify(m) { if (typeof toast === 'function') toast(m); }

  function sheet(key, title, sub, wide) {
    var old = id(key);
    if (old) old.remove();
    var o = doc.createElement('div');
    o.className = 'overlay';
    o.id = key;
    o.innerHTML =
      '<div class="modal" style="max-width:' + (wide ? '940px' : '660px') + '">' +
        '<div class="modal-h"><div><h2>' + esc(title) + '</h2><p>' + esc(sub) + '</p></div>' +
        '<button type="button" class="icon-btn close" data-x aria-label="Close"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg></button></div>' +
        '<div class="modal-b" data-body></div>' +
        '<div class="modal-f"><button type="button" class="btn" data-x>Close</button><span style="flex:1"></span><span data-foot></span></div>' +
      '</div>';
    doc.body.appendChild(o);
    /* Confirm prompts must sit above every tool sheet, including the shared modal layer. */
    var confirmBox = id('m-confirm');
    if (confirmBox) confirmBox.style.zIndex = '10050';
    o.addEventListener('mousedown', function (ev) { if (ev.target === o) o.classList.remove('open'); });
    o.addEventListener('click', function (ev) { if (ev.target.closest('[data-x]')) o.classList.remove('open'); });
    o.classList.add('open');
    return o;
  }
  function bodyOf(o) { return o.querySelector('[data-body]'); }
  function footOf(o) { return o.querySelector('[data-foot]'); }

  /* ---------- the hub ---------- */
  var TOOLS = [
    ['packs', 'Content packs', 'Ready written sections that drop into the current page.'],
    ['content', 'Content collections', 'Write structured content once and place it on any page.'],
    ['code', 'Code editor', 'Site CSS, head tags, page CSS and a body script.'],
    ['motion', 'Motion timeline', 'Delay, duration and easing for every block.'],
    ['svg', 'SVG studio', 'Draw a shape, tune it and place it on the page.'],
    ['image', 'Image studio', 'Crop, resize, rotate and tune a picture locally.'],
    ['lang', 'Languages', 'Translate page text and export a folder per language.'],
    ['forms', 'Form endpoints', 'Point a form at your own service and add hidden fields.'],
    ['layout', 'Layout presets', 'Reflow a page into a stack, a column or a grid.'],
    ['deploy', 'Deployment assistant', 'Readiness checks, host steps and generated config files.']
  ];
  var OPENERS = {};

  function openHub() {
    var o = sheet('wfTools', 'Studio tools', 'Ten local tools for content, code, motion, media and publishing. Nothing is uploaded.', true);
    bodyOf(o).innerHTML = '<div class="tool-grid">' + TOOLS.map(function (t) {
      return '<button type="button" class="tool-card" data-tool="' + t[0] + '"><b>' + esc(t[1]) + '</b><span>' + esc(t[2]) + '</span></button>';
    }).join('') + '</div>' +
      '<div class="tool-note">Shortcuts live in the command palette too. Press Ctrl K and type the name of a tool.</div>';
    bodyOf(o).addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-tool]');
      if (b && OPENERS[b.dataset.tool]) OPENERS[b.dataset.tool]();
    });
  }

  /* ---------- content packs ---------- */
  var PACKS = [
    { id: 'home', name: 'Homepage starter', desc: 'A clear hero, three features, proof and one closing action.', els: [
      ['navbarLight', { text: 'Your site|Work|About|Contact' }],
      ['heroSplit', { text: 'Say the clearest thing first\nThen let the page earn the next scroll with proof, detail and one obvious next step.', src: 'https://picsum.photos/seed/packHero/1200/900' }],
      ['logoCloud', {}], ['featureGrid3', {}], ['testimonialGrid', {}], ['ctaSection', {}], ['footer', {}]
    ] },
    { id: 'launch', name: 'Product launch', desc: 'Announcement, split hero, features, plans and answers.', els: [
      ['announcement', { text: 'Now in public beta. No account needed to try it.' }],
      ['heroSplit', { text: 'A launch page that gets to the point\nWhat it is, who it is for and what happens when you click the button.', src: 'https://picsum.photos/seed/packLaunch/1200/900' }],
      ['featureTabs', {}], ['statsRow', {}], ['pricing3', {}], ['faqBlock', {}], ['footerMinimal', {}]
    ] },
    { id: 'about', name: 'About page', desc: 'A short story, a point of view, the team and a quote.', els: [
      ['heroMinimal', { text: 'We make one thing, properly.\nA small studio with a narrow brief and a long attention span.' }],
      ['textColumns', {}], ['statsRow', {}], ['teamGrid', {}], ['quoteSection', {}], ['contactCard', {}], ['footerMinimal', {}]
    ] },
    { id: 'pricing', name: 'Pricing page', desc: 'Three plans, a comparison table and answers.', els: [
      ['heroCenter', { text: 'Simple pricing, no surprises\nStart free and move up only when the work asks for it.', bg: '#f8f9fb' }],
      ['pricing3', {}], ['tableCompare', {}], ['faqBlock', {}], ['footerMinimal', {}]
    ] },
    { id: 'faq', name: 'FAQ page', desc: 'A short introduction, grouped answers and a contact route.', els: [
      ['heroMinimal', { text: 'Questions, answered plainly.\nIf the answer is not here, write to us and we will add it.' }],
      ['accordionGroup', {}], ['faqTwoCol', {}], ['alert', { text: 'Answers are written by the people who build the thing, not by a marketing team.' }], ['contactCard', {}], ['footerMinimal', {}]
    ] },
    { id: 'contact', name: 'Contact page', desc: 'A split contact form, a map and the details.', els: [
      ['heroMinimal', { text: 'Tell us what you are making.\nOne working day is the usual reply time.' }],
      ['contactSplit', {}], ['map', {}], ['footerMinimal', {}]
    ] },
    { id: 'blog', name: 'Blog index', desc: 'A lead story, a grid and a newsletter block.', els: [
      ['pagenav', { text: 'The Journal' }], ['blogHero', {}], ['blogGrid', {}], ['newsletterSignup', {}], ['footerMinimal', {}]
    ] },
    { id: 'event', name: 'Event page', desc: 'A dark hero, a schedule, tickets and directions.', els: [
      ['heroDark', { text: 'One day, one room, four good talks\nA small conference for people who make things on the web.' }],
      ['tableSchedule', {}], ['eventCard', {}], ['pricing3', {}], ['map', {}], ['faqBlock', {}], ['footerBig', {}]
    ] },
    { id: 'menu', name: 'Restaurant menu', desc: 'A warm hero, the menu, opening hours and photographs.', els: [
      ['heroImage', { text: 'Cooked plainly, served slowly\nA short menu that changes with the season and the market.', src: 'https://picsum.photos/seed/packMenu/1600/900' }],
      ['menuList', {}], ['openingHours', {}], ['gallery3', {}], ['footerMinimal', {}]
    ] },
    { id: 'portfolio', name: 'Portfolio grid', desc: 'A split introduction, a masonry gallery and two paired images.', els: [
      ['heroSplit', { text: 'Selected work, 2022 to 2026\nBrand, product and the odd piece of furniture.', src: 'https://picsum.photos/seed/packWork/1200/900' }],
      ['galleryMasonry', {}], ['imagePair', {}], ['contactCard', {}], ['footerMinimal', {}]
    ] },
    { id: 'case', name: 'Case study', desc: 'A header, the numbers, the work and a result.', els: [
      ['articleHeader', { text: 'How Northwind cut checkout time by a third\nA three month project, one shared component and a lot of careful deleting.' }],
      ['trendList', {}], ['caseStudyGrid', {}], ['imagePair', {}], ['quoteSection', {}], ['footerMinimal', {}]
    ] },
    { id: 'help', name: 'Help centre', desc: 'A search style header, contents, answers and specs.', els: [
      ['heroMinimal', { text: 'How can we help?\nSearch the guides, or read the four questions everyone asks first.' }],
      ['toc', {}], ['accordionGroup', {}], ['tableSpecs', {}], ['contactCard', {}], ['footerMinimal', {}]
    ] },
    { id: 'team', name: 'Team page', desc: 'An introduction, a roster and open roles.', els: [
      ['heroMinimal', { text: 'Nine people, two time zones.\nEveryone here does the work, including the people who run the place.' }],
      ['teamGrid', {}], ['quoteSection', {}], ['jobCard', {}], ['footerMinimal', {}]
    ] },
    { id: 'newsletter', name: 'Newsletter landing', desc: 'A short promise, a form and the last three issues.', els: [
      ['heroCenter', { text: 'One good letter each month\nNo growth hacks, no round ups and no second email.', bg: '#ffffff' }],
      ['newsletterBox', {}], ['blogList', {}], ['testimonialGrid', {}], ['footerMinimal', {}]
    ] }
  ];
  function openPacks() {
    var o = sheet('wfPacks', 'Content packs', 'Ready written sections for a homepage, a launch, a menu and more. Choose one and its blocks land at the end of the current page.', true);
    bodyOf(o).innerHTML = '<div class="tool-grid two">' + PACKS.map(function (p) {
      return '<button type="button" class="tool-card" data-pack="' + p.id + '"><b>' + esc(p.name) + '</b><span>' + esc(p.desc) + '</span><span class="tiny" style="margin-top:4px;color:var(--li)">' + p.els.length + ' blocks</span></button>';
    }).join('') + '</div>' +
      '<div class="tool-note">A pack is made of ordinary blocks. Edit, restyle or delete any of them and nothing else changes. Nothing is fetched and nothing is uploaded.</div>';
    bodyOf(o).addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-pack]');
      if (!b) return;
      var pack = PACKS.filter(function (p) { return p.id === b.dataset.pack; })[0];
      if (!pack) return;
      var els = pack.els.map(function (pair) { return newEl(pair[0], pair[1]); });
      state.els = state.els.concat(els);
      flowStack(true);
      render();
      renderLayers();
      commit();
      save();
      notify(pack.name + ' added to ' + curPage().name);
      o.classList.remove('open');
    });
  }
  OPENERS.packs = openPacks;

  /* ---------- collections ---------- */
  function ensureCollections() {
    if (!Array.isArray(state.collections)) state.collections = [];
    state.collections = state.collections.filter(function (c) { return c && typeof c === 'object'; });
    return state.collections;
  }
  function blankCollection(name) {
    return { id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4), name: name || 'Collection', slug: slugOf(name || 'collection', 'collection'), fields: [], items: [] };
  }
  function saveContent() {
    save();
    clearTimeout(saveContent._t);
    saveContent._t = setTimeout(function () { commit(); }, 800);
  }

  function openContent() {
    var list = ensureCollections();
    var current = list[0] ? list[0].id : '';
    function cols() { return ensureCollections(); }
    var o = sheet('wfContent', 'Content collections', 'Write structured content once, then place a collection list block on any page. The export carries the items as plain HTML.', true);
    bodyOf(o).innerHTML = '<div class="tool-split"><div class="tool-side" id="cmsSide"></div><div class="tool-main" id="cmsMain"></div></div>';
    footOf(o).innerHTML = '<button type="button" class="btn" id="cmsInsert">Insert a list block</button>';

    function renderSide() {
      var side = id('cmsSide');
      side.innerHTML = '<div class="tool-side-h">Collections</div>' + cols().map(function (c) {
        return '<button type="button" class="tool-side-row' + (c.id === current ? ' on' : '') + '" data-cms="' + esc(c.id) + '">' + esc(c.name) + '<small>' + (c.items || []).length + ' items</small></button>';
      }).join('') + '<button type="button" class="btn sm" id="cmsNew" style="width:100%;margin-top:6px">New collection</button>';
    }
    function col() { return cols().filter(function (c) { return c.id === current; })[0]; }
    function renderMain() {
      var c = col();
      var main = id('cmsMain');
      if (!c) {
        main.innerHTML = '<div class="hintline">No collection yet. Create one to start writing items.</div>';
        return;
      }
      var fields = c.fields || [];
      main.innerHTML =
        '<div class="frow"><div class="fg" style="flex:1"><label class="fl">Collection name</label><input class="fin" id="cmsName" value="' + esc(c.name) + '"></div>' +
        '<div class="fg"><label class="fl">Address</label><input class="fin" value="' + esc(c.slug) + '" disabled></div>' +
        '<div class="fg" style="display:flex;align-items:flex-end"><button type="button" class="btn sm danger" id="cmsDel">Delete</button></div></div>' +
        '<div class="tool-sec"><div class="tool-sec-h">Fields<button type="button" class="btn sm" id="cmsAddField">Add field</button></div>' +
        (fields.length ? '<div class="cms-fields">' + fields.map(function (f) {
          return '<span class="cms-field">' + esc(f.label) + '<button type="button" data-cmsfield="' + esc(f.key) + '" aria-label="Remove field">x</button></span>';
        }).join('') + '</div>' : '<div class="hintline">A field is one column of the item, for example a title or a price.</div>') + '</div>' +
        '<div class="tool-sec"><div class="tool-sec-h">Items<button type="button" class="btn sm" id="cmsAddItem"' + (fields.length ? '' : ' disabled') + '>Add item</button></div>' +
        (fields.length ? '<div class="cms-table"><div class="cms-row cms-head">' + fields.map(function (f) { return '<span>' + esc(f.label) + '</span>'; }).join('') + '<span></span></div>' +
          (c.items || []).map(function (it, i) {
            return '<div class="cms-row">' + fields.map(function (f) {
              return '<input class="cms-input" data-cmsi="' + i + '" data-cmsk="' + esc(f.key) + '" value="' + esc(it[f.key] || '') + '">';
            }).join('') + '<button type="button" class="cms-del" data-cmsdel="' + i + '" aria-label="Delete item">x</button></div>';
          }).join('') + '</div>' : '<div class="hintline">Add a field first, then items.</div>') + '</div>';
      main.querySelector('#cmsName').addEventListener('input', function () {
        c.name = this.value || 'Collection';
        renderSide();
        saveContent();
      });
      main.querySelector('#cmsDel').addEventListener('click', function () {
        askConfirm({
          title: 'Delete ' + c.name, msg: 'The collection and its items are removed from this project. Blocks that point at it show an empty state.', ok: 'Delete collection',
          onOk: function () {
            state.collections = cols().filter(function (x) { return x.id !== c.id; });
            current = state.collections[0] ? state.collections[0].id : '';
            renderSide(); renderMain(); render(); commit();
          }
        });
      });
      main.querySelector('#cmsAddField').addEventListener('click', function () {
        askConfirm({
          title: 'Add a field', msg: 'Give the field a short label, for example Title or Price.', label: 'Field label', value: '', ok: 'Add field',
          onOk: function (label) {
            if (!txt(label).trim()) return;
            c.fields = c.fields || [];
            var baseKey = keyOf(label, 'field' + (c.fields.length + 1));
            var key = baseKey, n = 2;
            while (c.fields.some(function (f) { return f.key === key; })) key = baseKey + '-' + (n++);
            c.fields.push({ key: key, label: txt(label).trim() });
            renderMain(); saveContent();
          }
        });
      });
      main.querySelector('#cmsAddItem').addEventListener('click', function () {
        if (!(c.fields || []).length) return;
        c.items = c.items || [];
        var it = { id: 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4) };
        (c.fields || []).forEach(function (f) { it[f.key] = ''; });
        c.items.push(it);
        renderMain(); saveContent();
      });
      main.querySelectorAll('[data-cmsdel]').forEach(function (b) {
        b.addEventListener('click', function () {
          c.items.splice(+b.dataset.cmsdel, 1);
          renderMain(); render(); saveContent();
        });
      });
      main.querySelectorAll('[data-cmsfield]').forEach(function (b) {
        b.addEventListener('click', function () {
          c.fields = (c.fields || []).filter(function (f) { return f.key !== b.dataset.cmsfield; });
          (c.items || []).forEach(function (it) { delete it[b.dataset.cmsfield]; });
          renderMain(); render(); saveContent();
        });
      });
    }

    bodyOf(o).addEventListener('input', function (ev) {
      var i = ev.target.closest('[data-cmsi]');
      if (!i) return;
      var c = col();
      if (!c || !c.items) return;
      var item = c.items[+i.dataset.cmsi];
      if (!item) return;
      item[i.dataset.cmsk] = i.value;
      render(); saveContent();
    });
    bodyOf(o).addEventListener('click', function (ev) {
      var s = ev.target.closest('[data-cms]');
      if (s) { current = s.dataset.cms; renderSide(); renderMain(); return; }
      if (ev.target.closest('#cmsNew')) {
        askConfirm({
          title: 'New collection', msg: 'Name the collection, for example Posts or Products.', label: 'Collection name', value: '', ok: 'Create',
          onOk: function (name) {
            var c = blankCollection(txt(name).trim() || 'Collection');
            cols().push(c);
            current = c.id;
            renderSide(); renderMain(); saveContent();
          }
        });
      }
    });

    footOf(o).addEventListener('click', function (ev) {
      if (!ev.target.closest('#cmsInsert')) return;
      var c = col();
      if (!c) return notify('Create a collection first');
      var y = (typeof stackBottom === 'function' ? stackBottom() : state.els.reduce(function (m, e) { return Math.max(m, (e.y || 0) + (typeof e.h === 'number' ? e.h : 240)); }, 0)) + 24;
      var block = newEl('collectionList', { cms: c.slug, limit: 6, layout: 'cards', x: 0, y: y });
      state.els.push(block);
      select(block.id); render(); renderLayers(); syncStyle(); commit(); save();
      notify('Collection list added');
      o.classList.remove('open');
    });

    renderSide(); renderMain();
  }
  OPENERS.content = openContent;

  /* ---------- code editor ---------- */
  function openCode() {
    var o = sheet('wfCode', 'Code editor', 'Write CSS, head tags and JavaScript for the exported site. Scripts run in Preview and in the export.', true);
    var page = curPage();
    bodyOf(o).innerHTML =
      '<div class="tabs-mini" id="codeTabs">' +
        '<button type="button" class="on" data-code="css">Site CSS</button>' +
        '<button type="button" data-code="head">Head tags</button>' +
        '<button type="button" data-code="script">Body script</button>' +
        '<button type="button" data-code="pagecss">Page CSS</button>' +
      '</div>' +
      '<div class="tool-row" id="codeJsRow" style="display:none;margin-bottom:10px">' +
        '<select class="fin" id="codeFn" aria-label="Add a ready function" style="max-width:250px">' +
          '<option value="">Add a ready function...</option>' +
          '<optgroup label="Element actions">' +
            '<option value="scroll">On click, scroll to a block</option>' +
            '<option value="show">On click, show a block</option>' +
            '<option value="hide">On click, hide a block</option>' +
            '<option value="toggle">On click, show or hide a block</option>' +
            '<option value="text">On click, change the text in a block</option>' +
            '<option value="copy">On click, copy the text in a block</option>' +
          '</optgroup>' +
          '<optgroup label="Page helpers">' +
            '<option value="year">Put the current year in a block</option>' +
            '<option value="smooth">Smooth scroll for # links</option>' +
            '<option value="reveal">Fade blocks in on scroll</option>' +
          '</optgroup>' +
        '</select>' +
        '<select class="fin" id="codeTarget" aria-label="Target block" style="max-width:230px"></select>' +
        '<button type="button" class="btn sm" id="codeUpload">Upload .js</button>' +
        '<input type="file" id="codeFile" accept=".js,.mjs,text/javascript,application/javascript" hidden>' +
      '</div>' +
      '<div class="code-wrap"><textarea class="code-input" id="codeArea" spellcheck="false"></textarea></div>' +
      '<div class="tool-row"><span class="tiny" id="codeNote">CSS applies to every page and is placed after the theme.</span><span class="tiny" id="codeCount"></span></div>';
    var area = id('codeArea');
    var which = 'css';
    function read(key) {
      if (key === 'css') return txt(state.meta.css);
      if (key === 'head') return txt(state.meta.head);
      if (key === 'script') return txt(state.meta.script);
      return txt((curPage() || {}).css);
    }
    function write(key, val) {
      if (key === 'css') state.meta.css = val;
      if (key === 'head') state.meta.head = val;
      if (key === 'script') state.meta.script = val;
      if (key === 'pagecss') { var p = curPage(); if (p) p.css = val; }
    }
    function blockList() {
      return (typeof state !== 'undefined' && state.els) ? state.els : [];
    }
    function selectedBlockId() {
      try {
        var el = typeof selected === 'function' ? selected() : null;
        return el && el.id ? el.id : '';
      } catch (e) { return ''; }
    }
    function blockLabel(el) {
      var name = el.name || (typeof REG !== 'undefined' && REG[el.type] && REG[el.type].lb) || el.type || 'Block';
      return name + ' · ' + el.id;
    }
    function fillTargets() {
      var sel = id('codeTarget'); if (!sel) return;
      var chosen = sel.value;
      var rows = ['<option value="">Target block...</option>'];
      blockList().forEach(function (el) {
        if (!el || !el.id) return;
        rows.push('<option value="' + esc(el.id) + '">' + esc(blockLabel(el)) + '</option>');
      });
      sel.innerHTML = rows.join('');
      if (chosen) sel.value = chosen;
    }
    function ref(v) {
      var safe = String(v || 'YOUR-ELEMENT-ID').replace(/["\\]/g, '');
      return 'document.querySelector(\'[data-wf-id="' + safe + '"]\')';
    }
    function snippet(kind, trigger, target) {
      var elementKinds = ['scroll', 'show', 'hide', 'toggle', 'text', 'copy', 'year'];
      var note = '';
      if (elementKinds.indexOf(kind) >= 0) {
        if (!trigger) note += '// Select a block in the studio first, or replace YOUR-ELEMENT-ID.\n';
        if (!target) note += '// Choose a target block, or replace YOUR-ELEMENT-ID.\n';
      }
      var g = ref(trigger), t = ref(target);
      if (kind === 'scroll') return note + 'var trigger = ' + g + ';\nvar target = ' + t + ';\nif (trigger && target) {\n  trigger.addEventListener("click", function (event) {\n    event.preventDefault();\n    target.scrollIntoView({ behavior: "smooth", block: "start" });\n  });\n}\n';
      if (kind === 'show') return note + 'var trigger = ' + g + ';\nvar target = ' + t + ';\nif (trigger && target) {\n  trigger.addEventListener("click", function () { target.style.display = ""; });\n}\n';
      if (kind === 'hide') return note + 'var trigger = ' + g + ';\nvar target = ' + t + ';\nif (trigger && target) {\n  trigger.addEventListener("click", function () { target.style.display = "none"; });\n}\n';
      if (kind === 'toggle') return note + 'var trigger = ' + g + ';\nvar target = ' + t + ';\nif (trigger && target) {\n  trigger.addEventListener("click", function () {\n    target.style.display = target.style.display === "none" ? "" : "none";\n  });\n}\n';
      if (kind === 'text') return note + 'var trigger = ' + g + ';\nvar target = ' + t + ';\nif (trigger && target) {\n  trigger.addEventListener("click", function () {\n    var label = target.querySelector("h1, h2, h3, button, a") || target;\n    label.textContent = "New text";\n  });\n}\n';
      if (kind === 'copy') return note + 'var trigger = ' + g + ';\nvar target = ' + t + ';\nif (trigger && target && navigator.clipboard) {\n  trigger.addEventListener("click", function () {\n    navigator.clipboard.writeText(target.innerText).catch(function () {});\n  });\n}\n';
      if (kind === 'year') return note + 'var target = ' + t + ';\nif (target) target.textContent = new Date().getFullYear();\n';
      if (kind === 'smooth') return 'document.querySelectorAll(\'a[href^="#"]\').forEach(function (link) {\n  link.addEventListener("click", function (event) {\n    var name = link.getAttribute("href");\n    if (!name || name === "#") return;\n    var section = document.querySelector(name);\n    if (!section) return;\n    event.preventDefault();\n    section.scrollIntoView({ behavior: "smooth", block: "start" });\n  });\n});\n';
      if (kind === 'reveal') return 'var blocks = document.querySelectorAll("[data-wf-id]");\nblocks.forEach(function (block) {\n  block.style.opacity = "0";\n  block.style.transition = "opacity .6s ease";\n});\nif ("IntersectionObserver" in window) {\n  var watcher = new IntersectionObserver(function (entries) {\n    entries.forEach(function (entry) {\n      if (entry.isIntersecting) {\n        entry.target.style.opacity = "1";\n        watcher.unobserve(entry.target);\n      }\n    });\n  });\n  blocks.forEach(function (block) { watcher.observe(block); });\n} else {\n  blocks.forEach(function (block) { block.style.opacity = "1"; });\n}\n';
      return '';
    }
    function insertCode(code) {
      if (!code) return;
      var s = area.selectionStart || 0, e2 = area.selectionEnd || 0;
      var before = area.value.slice(0, s), after = area.value.slice(e2);
      var text = code;
      if (before && !/\n$/.test(before)) text = '\n\n' + text;
      if (after && !/^\n/.test(after)) text += '\n';
      area.value = before + text + after;
      area.selectionStart = area.selectionEnd = (before + text).length;
      write('script', area.value);
      id('codeCount').textContent = area.value.length + ' characters';
      save();
      area.focus();
    }
    function load(key) {
      which = key;
      area.value = read(key);
      id('codeCount').textContent = area.value.length + ' characters';
      id('codeJsRow').style.display = key === 'script' ? 'flex' : 'none';
      if (key === 'script') fillTargets();
      id('codeNote').textContent = key === 'css' ? 'CSS applies to every page and is placed after the theme.'
        : key === 'head' ? 'Head tags are added to every exported page. Meta tags, extra fonts or verification tags fit here.'
        : key === 'script' ? 'The script runs at the end of every exported page and in Preview. It does not run on the studio canvas.'
        : 'Page CSS applies to the current page only, after the site CSS.';
    }
    function check() {
      var v = area.value;
      var open = (v.match(/{/g) || []).length, close = (v.match(/}/g) || []).length;
      return open === close ? '' : 'Braces do not match, ' + open + ' open and ' + close + ' closed.';
    }
    id('codeTabs').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-code]');
      if (!b) return;
      id('codeTabs').querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); });
      load(b.dataset.code);
      area.focus();
    });
    area.addEventListener('input', function () {
      write(which, area.value);
      id('codeCount').textContent = area.value.length + ' characters';
      save();
    });
    id('codeFn').addEventListener('change', function () {
      var kind = this.value;
      if (!kind) return;
      var needsTarget = ['scroll', 'show', 'hide', 'toggle', 'text', 'copy', 'year'].indexOf(kind) >= 0;
      var target = needsTarget ? id('codeTarget').value : '';
      insertCode(snippet(kind, selectedBlockId(), target));
      this.value = '';
      notify('Function added to the body script');
    });
    id('codeUpload').addEventListener('click', function () { id('codeFile').click(); });
    id('codeFile').addEventListener('change', function () {
      var file = this.files && this.files[0];
      this.value = '';
      if (!file) return;
      if (file.size > 300 * 1024) { notify('That file is too large. Keep the script under 300 KB.'); return; }
      var reader = new FileReader();
      reader.onload = function () {
        var text = String(reader.result || '');
        if (/<\/script/i.test(text)) {
          text = text.replace(/<\/script/gi, '<\\/script');
          notify('The closing script tag was escaped for the export');
        }
        insertCode('/* ' + file.name.replace(/\*\//g, '') + ' */\n' + text);
        notify(file.name + ' added to the body script');
      };
      reader.onerror = function () { notify('That file could not be read'); };
      reader.readAsText(file);
    });
    area.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Tab') return;
      ev.preventDefault();
      var s = area.selectionStart, e = area.selectionEnd, v = area.value, outdent = ev.shiftKey;
      if (s === e && !outdent) {
        area.value = v.slice(0, s) + '  ' + v.slice(e);
        area.selectionStart = area.selectionEnd = s + 2;
      } else if (s === e && outdent) {
        var lineStart = v.lastIndexOf('\n', s - 1) + 1;
        var lead = v.slice(lineStart, s);
        var remove = /^\t/.test(lead) ? 1 : Math.min(2, (lead.match(/^ +/) || [''])[0].length);
        if (remove) {
          area.value = v.slice(0, s - remove) + v.slice(s);
          area.selectionStart = area.selectionEnd = s - remove;
        }
      } else {
        var blockStart = v.lastIndexOf('\n', s - 1) + 1;
        var blockEnd = v.indexOf('\n', (e > s && v.charAt(e - 1) === '\n') ? e - 1 : e);
        if (blockEnd < 0) blockEnd = v.length;
        var lines = v.slice(blockStart, blockEnd).split('\n').map(function (line) {
          return outdent ? line.replace(/^(\t| {1,2})/, '') : '  ' + line;
        });
        var replacement = lines.join('\n');
        area.value = v.slice(0, blockStart) + replacement + v.slice(blockEnd);
        area.selectionStart = blockStart;
        area.selectionEnd = blockStart + replacement.length;
      }
      write(which, area.value);
      id('codeCount').textContent = area.value.length + ' characters';
      save();
    });
    footOf(o).innerHTML = '<button type="button" class="btn" id="codeCheck">Check</button><button type="button" class="btn primary" id="codeApply">Apply and close</button>';
    footOf(o).addEventListener('click', function (ev) {
      if (ev.target.closest('#codeCheck')) notify(check() || 'No obvious problem in this block of code');
      if (ev.target.closest('#codeApply')) {
        var problem = check();
        if (problem && !/head|script/i.test(which)) { notify(problem); return; }
        applyTheme(); render(); renderPages(); syncPage(); commit(); save(true);
        notify('Code saved for the export');
        o.classList.remove('open');
      }
    });
    load('css');
  }
  OPENERS.code = openCode;

  /* ---------- import ---------- */
  function sanitize(root, keepScripts) {
    var nodes = Array.prototype.slice.call(root.querySelectorAll('*'));
    nodes.forEach(function (n) {
      Array.prototype.slice.call(n.attributes || []).forEach(function (a) {
        if (/^on/i.test(a.name)) n.removeAttribute(a.name);
        if (!keepScripts && /^javascript:/i.test(a.value || '')) n.removeAttribute(a.name);
      });
      if (!keepScripts && n.tagName === 'SCRIPT') n.remove();
    });
  }
  function importPage(text, name, opts) {
    var parsed = new DOMParser().parseFromString(text, 'text/html');
    var titleEl = parsed.querySelector('title');
    var descEl = parsed.querySelector('meta[name="description"]');
    var title = titleEl ? txt(titleEl.textContent).trim() : '';
    var desc = descEl ? txt(descEl.getAttribute('content')).trim() : '';
    var css = Array.prototype.map.call(parsed.querySelectorAll('style'), function (s) { return s.textContent; }).join('\n');
    Array.prototype.forEach.call(parsed.querySelectorAll('style,link[rel="stylesheet"],meta,title,base'), function (n) { n.remove(); });
    if (!opts.keep) Array.prototype.forEach.call(parsed.querySelectorAll('script'), function (n) { n.remove(); });
    sanitize(parsed.body, opts.keep);
    var kids = Array.prototype.filter.call(parsed.body.children, function (n) {
      return /^(SECTION|HEADER|FOOTER|MAIN|ARTICLE|DIV|NAV|ASIDE)$/.test(n.tagName);
    });
    var parts = opts.split && kids.length > 1 ? kids : null;
    var blocks = parts ? parts.map(function (n) { return n.outerHTML; }) : [(parsed.body.innerHTML || '').trim()];
    return {
      page: { id: 'p' + (pidc++), num: (typeof pageNum === 'number' ? pageNum++ : 0), name: title || name, slug: slugify(name || title || 'page', 'page'), title: title || name, desc: desc, css: css, els: [] },
      blocks: blocks.filter(function (b) { return b; })
    };
  }

  function openImport() {
    var o = sheet('wfImport', 'Import an existing site', 'Choose one or more HTML files, or paste the markup. Each file becomes a page with an imported HTML block you can keep or take apart.', true);
    bodyOf(o).innerHTML =
      '<div class="frow"><div class="fg" style="flex:1"><label class="fl">HTML files</label><input type="file" id="impFiles" accept=".html,.htm,text/html" multiple class="fin" style="padding:5px 6px;height:auto"></div></div>' +
      '<div class="field"><label>Or paste the HTML</label><textarea class="fin" id="impText" rows="6" placeholder="Paste a whole page, including the doctype, or just the body markup."></textarea></div>' +
      '<div class="tool-row"><label class="opt-inline"><input type="checkbox" id="impSplit" checked> Split sections into separate blocks</label><label class="opt-inline"><input type="checkbox" id="impKeep"> Keep scripts</label></div>' +
      '<div class="tool-note">Imported markup is cleaned of event handlers and scripts unless you keep them. Styles in the page are moved into the page CSS, so the look survives. Import creates a new website and leaves the open one alone.</div>';
    footOf(o).innerHTML = '<button type="button" class="btn primary" id="impRun">Import as a new website</button>';
    footOf(o).addEventListener('click', function (ev) {
      if (!ev.target.closest('#impRun')) return;
      var files = id('impFiles').files;
      var paste = txt(id('impText').value).trim();
      var opts = { keep: id('impKeep').checked, split: id('impSplit').checked };
      var jobs = [];
      if (files && files.length) {
        Array.prototype.forEach.call(files, function (f) { jobs.push({ name: f.name.replace(/\.html?$/i, ''), file: f }); });
      } else if (paste) {
        jobs.push({ name: 'Imported page', text: paste });
      }
      if (!jobs.length) return notify('Choose a file or paste some HTML first');
      Promise.all(jobs.map(function (job) {
        return job.file ? job.file.text().then(function (t) { return { name: job.name, text: t }; }) : Promise.resolve(job);
      })).then(function (list) {
        save(true);
        activeProjectId = makeId();
        pidc = 1; pageNum = 1;
        var parsed = list.map(function (j) { return importPage(j.text, j.name, opts); });
        state.pages = parsed.map(function (r) { return r.page; });
        state.pageId = state.pages[0].id;
        state.name = (parsed[0].page.title || parsed[0].page.name || 'Imported site');
        state.theme = freshTheme();
        state.meta = freshMeta();
        state.collections = [];
        state.code = typeof freshCodeState === 'function' ? freshCodeState() : { files: [], active: '', preview: '' };
        state.sel = null;
        state.multi = [];
        state.vp = 'd';
        hist = []; histMeta = []; hidx = -1;
        applyTheme();
        id('projName').value = state.name;
        showEditor();
        parsed.forEach(function (r, i) {
          state.pageId = state.pages[i].id;
          var y = 0;
          r.blocks.forEach(function (html) {
            var b = newEl('rawHtml', { html: html, x: 0, y: y, w: state.theme.width });
            state.pages[i].els.push(b);
            y += 480;
          });
          render(); flowStack(true);
        });
        state.pageId = state.pages[0].id;
        renderPages(); syncPage(); render(); renderLayers(); syncStyle();
        if (typeof setViewport === 'function') setViewport('d', true);
        if (typeof fitZoom === 'function') fitZoom();
        updHistButtons(); commit(); save(true);
        try { if (typeof cbProjectChanged === 'function') cbProjectChanged(); } catch (e) {}
        if (typeof syncStudioUrl === 'function') syncStudioUrl();
        notify(state.pages.length + ' page' + (state.pages.length === 1 ? '' : 's') + ' imported');
        o.classList.remove('open');
      }).catch(function (err) { notify('That file could not be read'); });
    });
  }

  /* ---------- motion timeline ---------- */
  var MOTION = [
    ['fadeIn', 'Fade in'], ['slideUp', 'Slide up'], ['fadeInLeft', 'Slide from the left'],
    ['fadeInRight', 'Slide from the right'], ['zoomIn', 'Zoom in'], ['blurIn', 'Blur in'],
    ['pulse', 'Pulse'], ['float', 'Float'], ['spin', 'Slow spin']
  ];
  function openMotion() {
    var o = sheet('wfMotion', 'Motion timeline', 'Set a delay, a duration and an easing for each block on this page. The rules travel with the export and respect reduced motion.', true);
    bodyOf(o).innerHTML = '<div id="mtList"></div><div class="tool-note">The scale runs from zero to three seconds. Click the track to move the delay, or type an exact value.</div>';
    footOf(o).innerHTML = '<button type="button" class="btn" id="mtPlay">Play on the canvas</button><button type="button" class="btn" id="mtClear">Clear this page</button>';
    function applyAnim(el) {
      if (!el.anim || !el.anim.p) { el.an = ''; return; }
      el.an = el.anim.p + ' ' + (el.anim.d || 600) + 'ms ' + (el.anim.ease || 'ease') + ' ' + (el.anim.delay || 0) + 'ms both';
    }
    function render() {
      var list = id('mtList');
      var els = state.els;
      if (!els.length) { list.innerHTML = '<div class="hintline">This page has no blocks yet.</div>'; return; }
      list.innerHTML = els.map(function (e, i) {
        var a = e.anim || {};
        var label = e.name || (REG[e.type] && REG[e.type].lb) || e.type;
        var delay = Math.min(3000, Math.max(0, +a.delay || 0));
        var dur = Math.min(3000, Math.max(100, +a.d || 600));
        return '<div class="mt-row" data-mt="' + i + '">' +
          '<div class="mt-name"><b>' + esc(label) + '</b><small>' + esc((REG[e.type] && REG[e.type].cat) || '') + '</small></div>' +
          '<select class="mt-sel" data-mtp="' + i + '"><option value="">No motion</option>' + MOTION.map(function (m) { return '<option value="' + m[0] + '"' + (a.p === m[0] ? ' selected' : '') + '>' + m[1] + '</option>'; }).join('') + '</select>' +
          '<input class="mt-num" type="number" min="0" max="3000" step="50" value="' + delay + '" data-mtdelay="' + i + '" aria-label="Delay in milliseconds">' +
          '<input class="mt-num" type="number" min="100" max="3000" step="50" value="' + dur + '" data-mtd="' + i + '" aria-label="Duration in milliseconds">' +
          '<select class="mt-sel" data-mte="' + i + '">' + ['ease', 'ease-in', 'ease-out', 'ease-in-out', 'linear'].map(function (x) { return '<option' + ((a.ease || 'ease') === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select>' +
          '<div class="mt-track" data-mttrack="' + i + '"><span style="left:' + (delay / 3000 * 100) + '%;width:' + Math.max(3, dur / 3000 * 100) + '%"></span></div>' +
          '</div>';
      }).join('');
    }
    function setAnim(i, patch) {
      var e = state.els[i];
      if (!e) return;
      e.anim = Object.assign({ p: 'fadeIn', d: 600, delay: 0, ease: 'ease' }, e.anim || {}, patch);
      if (patch.p === '') { e.anim = null; e.an = ''; }
      applyAnim(e);
      render(); clearTimeout(setAnim._t);
      setAnim._t = setTimeout(function () { window.render(); renderLayers(); commit(); }, 250);
    }
    bodyOf(o).addEventListener('change', function (ev) {
      var s = ev.target.closest('[data-mtp]');
      if (s) { setAnim(+s.dataset.mtp, { p: s.value }); return; }
      var d = ev.target.closest('[data-mte]');
      if (d) { setAnim(+d.dataset.mte, { ease: d.value }); return; }
      var n = ev.target.closest('[data-mtdelay]');
      if (n) { setAnim(+n.dataset.mtdelay, { delay: Math.max(0, Math.min(3000, +n.value || 0)) }); return; }
      var m = ev.target.closest('[data-mtd]');
      if (m) setAnim(+m.dataset.mtd, { d: Math.max(100, Math.min(3000, +m.value || 600)) });
    });
    bodyOf(o).addEventListener('click', function (ev) {
      var t = ev.target.closest('[data-mttrack]');
      if (!t) return;
      var r = t.getBoundingClientRect();
      var pct = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
      setAnim(+t.dataset.mttrack, { delay: Math.round(pct * 3000 / 50) * 50 });
    });
    footOf(o).addEventListener('click', function (ev) {
      if (ev.target.closest('#mtPlay')) {
        window.render();
        notify('Animation replaying on the canvas');
      }
      if (ev.target.closest('#mtClear')) {
        state.els.forEach(function (e) { e.anim = null; e.an = ''; });
        render(); window.render(); commit();
        notify('Motion cleared on this page');
      }
    });
    render();
  }
  OPENERS.motion = openMotion;

  /* ---------- SVG studio ---------- */
  var SHAPES = ['rect', 'circle', 'triangle', 'star', 'arrow', 'wave', 'blob', 'cross'];
  function svgShape(kind, c) {
    var w = c.w, fill = c.fill, stroke = c.stroke, sw = c.sw, r = c.r;
    var at = 'fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + sw + '"';
    var body = '';
    if (kind === 'rect') body = '<rect x="24" y="24" width="152" height="152" rx="' + r + '" ' + at + '/>';
    if (kind === 'circle') body = '<circle cx="100" cy="100" r="76" ' + at + '/>';
    if (kind === 'triangle') body = '<path d="M100 24 176 172 24 172Z" ' + at + '/>';
    if (kind === 'star') body = '<path d="M100 20 124 78 186 82 138 122 152 184 100 150 48 184 62 122 14 82 76 78Z" ' + at + '/>';
    if (kind === 'arrow') body = '<path d="M24 100h104M104 60l44 40-44 40" fill="none" stroke="' + stroke + '" stroke-width="' + sw + '" stroke-linecap="round" stroke-linejoin="round"/>';
    if (kind === 'wave') body = '<path d="M14 120c26-44 52-44 78 0s52 44 78 0" fill="none" stroke="' + stroke + '" stroke-width="' + sw + '" stroke-linecap="round"/>';
    if (kind === 'blob') body = '<path d="M104 22c42 0 76 32 74 74s-30 84-74 84-78-30-78-74 36-84 78-84Z" ' + at + '/>';
    if (kind === 'cross') body = '<path d="M64 24h72v40h40v72h-40v40H64v-40H24V64h40Z" ' + at + '/>';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="' + w + '" height="' + w + '" role="img">' + body + '</svg>';
  }
  function openSvg() {
    var c = { w: 220, fill: '#2f5bea', stroke: '#101318', sw: 0, r: 18 };
    var kind = 'blob', custom = '', sourceEdited = false;
    var o = sheet('wfSvg', 'SVG studio', 'Start from a shape, tune the colours, then place it on the page as clean inline SVG.', true);
    bodyOf(o).innerHTML =
      '<div class="tool-split"><div class="tool-main">' +
        '<div class="frow"><div class="fg"><label class="fl">Shape</label><select class="fin" id="svShape">' + SHAPES.map(function (s) { return '<option' + (s === kind ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div>' +
        '<div class="fg"><label class="fl">Size, px</label><input class="fin" type="number" min="40" max="900" id="svSize" value="' + c.w + '"></div></div>' +
        '<div class="frow" style="margin-top:7px"><div class="fg"><label class="fl">Fill</label><div class="sw" style="width:100%"><input type="color" id="svFill" value="' + c.fill + '"></div></div>' +
        '<div class="fg"><label class="fl">Stroke</label><div class="sw" style="width:100%"><input type="color" id="svStroke" value="' + c.stroke + '"></div></div>' +
        '<div class="fg"><label class="fl">Stroke width</label><input class="fin" type="number" min="0" max="24" id="svSw" value="' + c.sw + '"></div>' +
        '<div class="fg"><label class="fl">Corner</label><input class="fin" type="number" min="0" max="90" id="svR" value="' + c.r + '"></div></div>' +
        '<div class="field" style="margin-top:9px"><label>Source</label><textarea class="fin code-input" id="svSource" rows="7" spellcheck="false"></textarea></div>' +
      '</div><div class="tool-side"><div class="svg-prev" id="svPrev"></div><div class="hintline">Edit the source by hand at any time. The preview follows the source, not the controls.</div></div></div>';
    function cleanSvg(src) {
      src = txt(src);
      if (!src.trim()) return '';
      try {
        var parsed = new DOMParser().parseFromString(src, 'image/svg+xml');
        if (!parsed || !parsed.documentElement || parsed.querySelector('parsererror')) return '';
        Array.prototype.slice.call(parsed.querySelectorAll('script,foreignObject,iframe,object,embed')).forEach(function (n) { n.remove(); });
        Array.prototype.slice.call(parsed.querySelectorAll('*')).forEach(function (n) {
          Array.prototype.slice.call(n.attributes || []).forEach(function (a) {
            var name = a.name.toLowerCase();
            var val = String(a.value || '').replace(/[\u0000-\u0020]+/g, '').toLowerCase();
            if (/^on/.test(name)) { n.removeAttribute(a.name); return; }
            if ((name === 'href' || name === 'xlink:href') && /^(javascript|vbscript|data:text\/html):/.test(val)) { n.removeAttribute(a.name); return; }
            if (name === 'style' && /javascript\s*:/i.test(String(a.value || '').replace(/[\u0000-\u0020]+/g, ''))) n.removeAttribute(a.name);
          });
        });
        return new XMLSerializer().serializeToString(parsed.documentElement);
      } catch (e) { return ''; }
    }
    function currentSvg() {
      var src = sourceEdited ? txt(id('svSource').value) : '';
      return src.trim() ? src : svgShape(kind, c);
    }
    function showPreview(src) {
      var prev = id('svPrev');
      prev.textContent = '';
      var img = doc.createElement('img');
      img.alt = 'SVG preview';
      img.style.maxWidth = '100%';
      img.style.height = 'auto';
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src || '');
      prev.appendChild(img);
    }
    function paint() {
      var src = sourceEdited && txt(id('svSource').value).trim() ? txt(id('svSource').value) : svgShape(kind, c);
      id('svSource').value = src;
      showPreview(src);
    }
    function sync() {
      c.w = Math.max(40, Math.min(900, +id('svSize').value || 220));
      c.fill = id('svFill').value;
      c.stroke = id('svStroke').value;
      c.sw = Math.max(0, Math.min(24, +id('svSw').value || 0));
      c.r = Math.max(0, Math.min(90, +id('svR').value || 0));
      custom = '';
      sourceEdited = false;
      paint();
    }
    function controlChange(nextKind) {
      var applyChange = function () {
        kind = nextKind !== undefined ? nextKind : (id('svShape') ? id('svShape').value : kind);
        sync();
      };
      if (sourceEdited && txt(id('svSource').value).trim()) {
        /* The focused size field also sends change on blur, just before the
           confirm click. Keep the open dialog so that click is not lost. */
        if (!id('m-confirm').classList.contains('open')) {
          askConfirm({
            title: 'Replace the edited source',
            msg: 'The SVG source was edited by hand. Changing the shape controls replaces it with a generated shape.', ok: 'Replace source',
            onOk: applyChange
          });
        }
        return;
      }
      applyChange();
    }
    bodyOf(o).addEventListener('change', function (ev) {
      if (ev.target.id === 'svShape') { controlChange(ev.target.value); }
      else if (/^sv/.test(ev.target.id) && ev.target.id !== 'svSource') controlChange();
    });
    bodyOf(o).addEventListener('input', function (ev) {
      if (ev.target.id === 'svSource') { custom = ev.target.value; sourceEdited = true; showPreview(custom); }
      else if (/^sv/.test(ev.target.id) && !sourceEdited) sync();
    });
    footOf(o).innerHTML = '<button type="button" class="btn" id="svAsset">Save to assets</button><button type="button" class="btn primary" id="svInsert">Place on the page</button>';
    footOf(o).addEventListener('click', function (ev) {
      if (ev.target.closest('#svAsset')) {
        var assetSvg = cleanSvg(currentSvg());
        if (!assetSvg) { notify('That SVG source is not valid'); return; }
        var data = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(assetSvg);
        persistAsset({ id: 'a' + Date.now().toString(36), name: 'Shape ' + kind + '.svg', type: 'image/svg+xml', size: data.length, data: data, created: Date.now() });
        notify('Shape saved to the asset library');
      }
      if (ev.target.closest('#svInsert')) {
        var src = cleanSvg(currentSvg());
        if (!src) { notify('That SVG source is not valid'); return; }
        var y = (typeof stackBottom === 'function' ? stackBottom() : state.els.reduce(function (m, e) { return Math.max(m, (e.y || 0) + (typeof e.h === 'number' ? e.h : 240)); }, 0)) + 24;
        var b = newEl('rawHtml', { html: '<div style="width:' + c.w + 'px;max-width:100%">' + src + '</div>', x: 0, y: y, w: Math.max(160, c.w) });
        state.els.push(b);
        select(b.id); window.render(); renderLayers(); syncStyle(); commit(); save();
        notify('SVG placed on the page');
      }
    });
    paint();
  }
  OPENERS.svg = openSvg;

  /* ---------- image studio ---------- */
  function openImage() {
    var o = sheet('wfImage', 'Image studio', 'Crop, resize, rotate and tune a picture. The result is written into your local asset library, so the export carries it.', true);
    bodyOf(o).innerHTML =
      '<div class="tool-split"><div class="tool-main">' +
        '<div class="field"><label>Source</label><select class="fin" id="imAsset"><option value="">Choose an image from the asset library</option>' +
          assetsCache.filter(function (a) { return /^image\//.test(a.type || ''); }).map(function (a) { return '<option value="' + esc(a.id) + '">' + esc(a.name) + '</option>'; }).join('') +
          '</select></div>' +
        '<div class="frow" style="margin-top:7px"><div class="fg" style="flex:1"><label class="fl">Or upload a picture</label><input type="file" class="fin" id="imFile" accept="image/*" style="padding:5px 6px;height:auto"></div>' +
        '<div class="fg" style="flex:1"><label class="fl">Or a web address</label><input class="fin" id="imUrl" placeholder="https://example.com/photo.jpg"></div></div>' +
        '<div class="frow" style="margin-top:7px"><div class="fg"><label class="fl">Output width</label><input class="fin" type="number" min="80" max="3000" id="imWidth" value="1200"></div>' +
        '<div class="fg"><label class="fl">Crop shape</label><select class="fin" id="imCrop"><option value="">Keep the shape</option><option value="1">Square</option><option value="1.3333">Four by three</option><option value="1.7778">Sixteen by nine</option><option value="0.8">Portrait four by five</option></select></div>' +
        '<div class="fg"><label class="fl">Focus</label><select class="fin" id="imFocus"><option value="0.5">Centre</option><option value="0.2">Upper part</option><option value="0.8">Lower part</option></select></div></div>' +
        '<div class="frow" style="margin-top:7px"><div class="fg"><label class="fl">Brightness</label><input class="fin" type="range" id="imBright" min="60" max="140" value="100"></div>' +
        '<div class="fg"><label class="fl">Contrast</label><input class="fin" type="range" id="imContrast" min="60" max="140" value="100"></div></div>' +
        '<div class="frow" style="margin-top:7px"><div class="fg"><label class="fl">Saturation</label><input class="fin" type="range" id="imSat" min="0" max="180" value="100"></div>' +
        '<div class="fg"><label class="fl">Grey</label><input class="fin" type="range" id="imGrey" min="0" max="100" value="0"></div></div>' +
        '<div class="tool-row" style="margin-top:8px"><button type="button" class="btn sm" id="imRotate">Rotate a quarter turn</button><button type="button" class="btn sm" id="imReset">Reset the tuning</button><span class="tiny" id="imInfo">No picture loaded</span></div>' +
      '</div><div class="tool-side"><canvas id="imCanvas" width="320" height="240"></canvas><div class="hintline">The preview is the file you get. Remote pictures need permission to be read, so upload the file if the preview stays empty.</div></div></div>';
    var img = null, rotation = 0, sourceName = 'Picture';
    var canvas = id('imCanvas'), ctx = canvas.getContext('2d');
    function load(src, name) {
      var im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = function () { img = im; sourceName = name || 'Picture'; id('imInfo').textContent = im.naturalWidth + ' by ' + im.naturalHeight + ' pixels'; draw(); };
      im.onerror = function () { notify('That picture could not be read here. Upload the file instead.'); };
      im.src = src;
    }
    /* The rotated image's screen box has its width and height swapped, so the
       focal offset moves along the screen's upright axis and never leaves a gap. */
    function frame(outW) {
      var ratio = parseFloat(id('imCrop').value) || 0;
      var focus = parseFloat(id('imFocus').value) || 0.5;
      var rotated = rotation % 180 !== 0;
      var outH = ratio ? Math.round(outW / ratio) : Math.round(outW * (rotated ? img.naturalWidth / img.naturalHeight : img.naturalHeight / img.naturalWidth));
      var sw = rotated ? img.naturalHeight : img.naturalWidth, sh = rotated ? img.naturalWidth : img.naturalHeight;
      var scale = rotated ? Math.max(outW / sh, outH / sw) : Math.max(outW / sw, outH / sh);
      var dw = sw * scale, dh = sh * scale;
      var screenH = rotated ? dw : dh;
      var maxShift = Math.max(0, (screenH - outH) / 2);
      var shift = Math.max(-maxShift, Math.min(maxShift, screenH * (focus - 0.5) * 0.35));
      var theta = rotation * Math.PI / 180;
      return { outW: outW, outH: outH, dw: dw, dh: dh, dx: shift * Math.sin(theta), dy: shift * Math.cos(theta), theta: theta };
    }
    function draw() {
      if (!img) { ctx.clearRect(0, 0, canvas.width, canvas.height); return; }
      var outW = Math.max(80, Math.min(3000, +id('imWidth').value || 1200));
      var m = frame(outW);
      canvas.width = outW > 640 ? 640 : outW;
      canvas.height = Math.round(canvas.width * m.outH / m.outW);
      var s = canvas.width / m.outW;
      ctx.save();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.filter = 'brightness(' + id('imBright').value + '%) contrast(' + id('imContrast').value + '%) saturate(' + id('imSat').value + '%) grayscale(' + id('imGrey').value + '%)';
      ctx.translate(canvas.width / 2, canvas.height / 2);
      if (rotation) ctx.rotate(m.theta);
      ctx.drawImage(img, -m.dw * s / 2 + m.dx * s, -m.dh * s / 2 + m.dy * s, m.dw * s, m.dh * s);
      ctx.restore();
    }
    function output(width) {
      var outW = width || Math.max(80, Math.min(3000, +id('imWidth').value || 1200));
      var m = frame(outW);
      var cv = doc.createElement('canvas');
      cv.width = m.outW; cv.height = m.outH;
      var c2 = cv.getContext('2d');
      c2.fillStyle = '#ffffff';
      c2.fillRect(0, 0, m.outW, m.outH);
      c2.filter = 'brightness(' + id('imBright').value + '%) contrast(' + id('imContrast').value + '%) saturate(' + id('imSat').value + '%) grayscale(' + id('imGrey').value + '%)';
      c2.translate(m.outW / 2, m.outH / 2);
      if (rotation) c2.rotate(m.theta);
      c2.drawImage(img, -m.dw / 2 + m.dx, -m.dh / 2 + m.dy, m.dw, m.dh);
      return { data: cv.toDataURL('image/jpeg', 0.86), w: m.outW, h: m.outH };
    }
    bodyOf(o).addEventListener('input', function (ev) {
      if (/^im(Bright|Contrast|Sat|Grey|Width|Crop|Focus)/.test(ev.target.id)) draw();
    });
    bodyOf(o).addEventListener('change', function (ev) {
      if (/^im(Bright|Contrast|Sat|Grey|Width|Crop|Focus)$/.test(ev.target.id)) draw();
      if (ev.target.id === 'imAsset' && ev.target.value) {
        var a = assetsCache.filter(function (x) { return x.id === ev.target.value; })[0];
        if (a) load(a.data, a.name);
      }
      if (ev.target.id === 'imFile' && ev.target.files && ev.target.files[0]) {
        var f = ev.target.files[0], r = new FileReader();
        r.onload = function () { load(r.result, f.name); };
        r.readAsDataURL(f);
      }
      if (ev.target.id === 'imUrl' && txt(ev.target.value).trim()) load(ev.target.value.trim(), 'Remote picture');
    });
    bodyOf(o).addEventListener('click', function (ev) {
      if (ev.target.closest('#imRotate')) { rotation = (rotation + 90) % 360; draw(); }
      if (ev.target.closest('#imReset')) {
        id('imBright').value = 100; id('imContrast').value = 100; id('imSat').value = 100; id('imGrey').value = 0;
        id('imWidth').value = 1200; id('imCrop').value = ''; id('imFocus').value = '0.5'; rotation = 0; draw();
      }
    });
    footOf(o).innerHTML = '<button type="button" class="btn" id="imSaveAsset">Save to assets</button><button type="button" class="btn primary" id="imInsert">Place on the page</button>';
    footOf(o).addEventListener('click', function (ev) {
      if (!img) return notify('Choose a picture first');
      if (ev.target.closest('#imSaveAsset') || ev.target.closest('#imInsert')) {
        var out;
        try { out = output(); } catch (err) { return notify('This picture cannot be read here. Upload the file instead of a web address.'); }
        var asset = { id: 'a' + Date.now().toString(36), name: sourceName.replace(/\.[a-z0-9]+$/i, '') + ' edited.jpg', type: 'image/jpeg', size: out.data.length, data: out.data, created: Date.now() };
        persistAsset(asset);
        if (ev.target.closest('#imSaveAsset')) { notify('Edited picture saved to the asset library (' + bytes(out.data.length) + ')'); return; }
        var y = (typeof stackBottom === 'function' ? stackBottom() : state.els.reduce(function (m, e) { return Math.max(m, (e.y || 0) + (typeof e.h === 'number' ? e.h : 240)); }, 0)) + 24;
        var b = newEl('img', { src: out.data, alt: '', nobg: true, x: 0, y: y, w: Math.min(state.theme.width, out.w) });
        b.h = Math.round(Math.min(state.theme.width, out.w) * out.h / out.w);
        state.els.push(b);
        select(b.id); window.render(); renderLayers(); syncStyle(); commit(); save();
        notify('Picture placed on the page');
      }
    });
  }
  OPENERS.image = openImage;

  /* ---------- languages ---------- */
  var LANG = '';
  function langs() { return Array.isArray(state.meta.langs) ? state.meta.langs : []; }
  function langCodes() { return langs().map(function (L) { return L.code; }); }
  function syncLangFromMeta() {
    if (!state || !state.meta) return;
    var wanted = langCodes().indexOf(state.meta.editLang) >= 0 ? txt(state.meta.editLang) : '';
    if (wanted !== LANG) {
      LANG = wanted;
      var sel = id('langSelect');
      if (sel) sel.value = LANG;
    }
  }
  function setLanguage(code) {
    code = code || '';
    if (code && langCodes().indexOf(code) < 0) code = '';
    state.pages.forEach(function (p) {
      (p.els || []).forEach(function (e) {
        if (e.baseText === undefined && typeof e.text === 'string') e.baseText = e.text;
        if (LANG && e.i18n) e.i18n[LANG] = typeof e.text === 'string' ? e.text : (e.i18n[LANG] || '');
      });
    });
    LANG = code;
    state.meta.editLang = code;
    state.pages.forEach(function (p) {
      (p.els || []).forEach(function (e) {
        if (code) {
          e.i18n = e.i18n || {};
          e.text = e.i18n[code] !== undefined ? e.i18n[code] : (e.baseText !== undefined ? e.baseText : e.text);
        } else {
          e.text = e.baseText !== undefined ? e.baseText : e.text;
        }
      });
    });
    window.render(); renderLayers(); syncStyle(); save();
    var sel = id('langSelect');
    if (sel) sel.value = code;
    notify(code ? 'Editing in ' + code : 'Editing the default language');
  }
  function selectedForLang() {
    try { if (typeof selectedEls === 'function') return selectedEls(); } catch (e) {}
    try { var one = typeof selected === 'function' ? selected() : null; return one ? [one] : []; } catch (e) { return []; }
  }
  function installLanguages() {
    var base = window.applyProp;
    window.applyProp = function (k, val) {
      syncLangFromMeta();
      var targets = k === 'text' && LANG ? selectedForLang() : [];
      targets.forEach(function (e) {
        if (!e.comp && typeof e.text === 'string' && e.baseText === undefined) e.baseText = e.text;
      });
      var r = base.apply(this, arguments);
      if (k === 'text' && LANG) {
        targets.forEach(function (e) {
          if (e.comp) return;
          e.i18n = e.i18n || {};
          e.i18n[LANG] = val;
        });
      }
      return r;
    };
    var zip = window.exportZipFiles;
    window.exportZipFiles = function () {
      syncLangFromMeta();
      var files = zip.apply(this, arguments);
      var list = langs();
      if (!list.length) return files;
      var theme = state.theme;
      var single = id('optSingle') && id('optSingle').checked;
      var reduce = typeof optimiseOn === 'function' && optimiseOn() && typeof optimiseDoc === 'function';
      function localize(code) {
        return state.pages.map(function (pg) {
          return Object.assign({}, pg, { els: (pg.els || []).map(function (e) {
            var src = Object.assign({}, typeof resolveEl === 'function' ? resolveEl(e) : e);
            var base = e.baseText !== undefined ? e.baseText : e.text;
            if (e.i18n && e.i18n[code] !== undefined) src.text = e.i18n[code];
            else if (typeof base === 'string' && !e.comp) src.text = base;
            return src;
          }) });
        });
      }
      list.forEach(function (L) {
        var pages = localize(L.code);
        var meta = Object.assign({}, state.meta, { lang: L.code });
        if (single) {
          var html = SD.buildDoc({ mode: 'site', theme: theme, meta: meta, pages: pages, page: pages[0], title: pages[0].title || pages[0].name, desc: pages[0].desc || '', collections: state.collections || [], localFonts: 'embed' });
          if (reduce) html = optimiseDoc(html);
          files.push({ name: L.code + '/index.html', text: html });
          return;
        }
        pages.forEach(function (pg, i) {
          var doc = SD.buildDoc({ mode: 'page', theme: theme, meta: meta, pages: [pg], page: pg, title: pg.title || pg.name, desc: pg.desc || '', linkMode: 'file', homeSlug: pages[0].slug, collections: state.collections || [], localFonts: 'embed' });
          if (reduce) doc = optimiseDoc(doc);
          files.push({ name: L.code + '/' + pageFile(pg, i), text: doc });
        });
      });
      return files;
    };
    var pageSwitch = doc.querySelector('#topbar .page-switch');
    if (pageSwitch) {
      var sel = doc.createElement('select');
      sel.id = 'langSelect';
      sel.setAttribute('aria-label', 'Editing language');
      sel.style.maxWidth = '96px';
      pageSwitch.appendChild(sel);
      sel.addEventListener('change', function () { setLanguage(sel.value); });
      var sync = function () {
        syncLangFromMeta();
        var list = langs();
        sel.innerHTML = '<option value="">' + esc((state.meta.lang || 'en') + ', default') + '</option>' + list.map(function (L) { return '<option value="' + esc(L.code) + '">' + esc(L.code + ', ' + L.label) + '</option>'; }).join('');
        sel.value = LANG;
        sel.style.display = list.length ? '' : 'none';
      };
      sel._sync = sync;
      sync();
      setInterval(sync, 1500);
    }
  }
  function openLanguages() {
    var o = sheet('wfLang', 'Languages', 'Add a language, translate the text on every block, then export one folder per language. Layout, colours and images are shared.');
    bodyOf(o).innerHTML =
      '<div class="field"><label>Default language code</label><input class="fin" id="langDefault" value="' + esc(txt(state.meta.lang || 'en')) + '" placeholder="en"><small>Two letter codes like en, fr, de or cy. This sits on the html element of every export.</small></div>' +
      '<div class="tool-sec"><div class="tool-sec-h">Languages</div><div id="langList"></div></div>' +
      '<div class="tool-row" style="margin-top:8px"><input class="fin" id="langCode" placeholder="fr" style="max-width:90px"><input class="fin" id="langLabel" placeholder="French"><button type="button" class="btn sm" id="langAdd">Add language</button></div>' +
      '<div class="tool-note">Switch the editing language in the top bar. Text you change while another language is selected is stored for that language only. Switch back to the default to edit the original. Menus and page addresses stay shared, so translate the navigation blocks as well.</div>';
    function renderLang() {
      var list = langs();
      id('langList').innerHTML = list.length ? list.map(function (L, i) {
        return '<div class="vrow"><span class="vmeta"><b>' + esc(L.code + ', ' + L.label) + '</b><small>' + countTranslated(L.code) + ' translated blocks</small></span>' +
          '<button type="button" class="btn" data-langedit="' + i + '">Edit</button><button type="button" class="btn danger" data-langdel="' + i + '">Delete</button></div>';
      }).join('') : '<div class="hintline">No other languages yet.</div>';
    }
    function countTranslated(code) {
      var n = 0;
      state.pages.forEach(function (p) { (p.els || []).forEach(function (e) { if (e.i18n && e.i18n[code] !== undefined) n++; }); });
      return n;
    }
    id('langDefault').addEventListener('change', function () { state.meta.lang = keyOf(this.value, 'en'); save(); });
    bodyOf(o).addEventListener('click', function (ev) {
      var add = ev.target.closest('#langAdd');
      if (add) {
        var code = keyOf(id('langCode').value, '');
        if (!code) return notify('Use a short code, for example fr');
        var list = langs().filter(function (L) { return L.code !== code; });
        list.push({ code: code, label: txt(id('langLabel').value).trim() || code });
        state.meta.langs = list;
        id('langCode').value = ''; id('langLabel').value = '';
        renderLang(); save(); commit();
        return;
      }
      var del = ev.target.closest('[data-langdel]');
      if (del) {
        var l = langs()[+del.dataset.langdel];
        if (!l) return;
        askConfirm({
          title: 'Delete ' + l.label, msg: 'Translations for this language are removed from every block. The default text is untouched.', ok: 'Delete language',
          onOk: function () {
            state.meta.langs = langs().filter(function (x) { return x.code !== l.code; });
            if (LANG === l.code) setLanguage('');
            state.pages.forEach(function (p) { (p.els || []).forEach(function (e) { if (e.i18n) delete e.i18n[l.code]; }); });
            renderLang(); save(); commit();
          }
        });
        return;
      }
      var edit = ev.target.closest('[data-langedit]');
      if (edit) {
        var lg = langs()[+edit.dataset.langedit];
        if (!lg) return;
        o.classList.remove('open');
        setLanguage(lg.code);
      }
    });
    renderLang();
  }
  OPENERS.lang = openLanguages;

  /* ---------- form endpoints ---------- */
  function installForms() {
    Object.keys(REG).forEach(function (k) {
      if (!REG[k] || typeof REG[k].html !== 'function') return;
      if (!/^form/i.test(k) && REG[k].tag !== 'form') return;
      var orig = REG[k].html;
      REG[k].html = function (e) {
        var html = orig(e);
        if (!e || !txt(e.endpoint).trim()) return html;
        html = html.replace(/type="button"/g, 'type="submit"');
        var n = 0;
        html = html.replace(/<(input|textarea|select)\b([^>]*)>/g, function (m, tag, attrs) {
          if (/\bname=/.test(attrs)) return m;
          var ph = (attrs.match(/placeholder="([^"]*)"/) || [])[1] || '';
          var ty = (attrs.match(/type="([^"]*)"/) || [])[1] || tag;
          n++;
          var name = keyOf(ph || ty, 'field' + n);
          return '<' + tag + attrs + ' name="' + name + '">';
        });
        var hidden = '';
        if (txt(e.subject).trim()) hidden += '<input type="hidden" name="_subject" value="' + esc(e.subject) + '">';
        if (txt(e.redirect).trim()) hidden += '<input type="hidden" name="_next" value="' + esc(e.redirect) + '">';
        if (e.honeypot !== false) hidden += '<input type="text" name="_company" value="" style="position:absolute;left:-9999px" tabindex="-1" autocomplete="off" aria-hidden="true">';
        return '<form action="' + esc(e.endpoint) + '" method="' + (e.method === 'get' ? 'get' : 'post') + '" style="margin:0">' + html + hidden + '</form>';
      };
    });
    var canvas = id('canvas');
    if (canvas) canvas.addEventListener('click', function (ev) {
      if (ev.target.closest('form') && ev.target.closest('button,input[type="submit"]')) ev.preventDefault();
    }, true);
  }
  function openForms() {
    var o = sheet('wfForms', 'Form endpoints', 'Point a form at your own form service. The exported form posts straight to that address, with named fields and a hidden trap for bots.', true);
    bodyOf(o).innerHTML = '<div id="formRows"></div><div class="tool-note">The studio sends nothing. A form with no endpoint stays visual, and the site check reminds you before you publish. Services that accept a POST and forward the fields by email work without any code.</div>';
    function renderRows() {
      var rows = [];
      state.pages.forEach(function (p, pi) {
        (p.els || []).forEach(function (e, ei) {
          if (!/^form/i.test(e.type || '') && !(REG[e.type] && REG[e.type].tag === 'form')) return;
          rows.push('<div class="form-row"><div class="form-top"><b>' + esc(e.name || (REG[e.type] && REG[e.type].lb) || e.type) + '</b><span class="tiny">' + esc(p.name) + '</span></div>' +
            '<div class="frow"><div class="fg" style="flex:2"><label class="fl">Endpoint</label><input class="fin" data-fep="' + pi + ':' + ei + '" value="' + esc(e.endpoint || '') + '" placeholder="https://your service.example/form"></div>' +
            '<div class="fg"><label class="fl">Method</label><select class="fin" data-fem="' + pi + ':' + ei + '"><option value="post"' + (e.method !== 'get' ? ' selected' : '') + '>POST</option><option value="get"' + (e.method === 'get' ? ' selected' : '') + '>GET</option></select></div></div>' +
            '<div class="frow" style="margin-top:6px"><div class="fg"><label class="fl">Subject line</label><input class="fin" data-fes="' + pi + ':' + ei + '" value="' + esc(e.subject || '') + '" placeholder="New message from the site"></div>' +
            '<div class="fg"><label class="fl">Return address</label><input class="fin" data-fer="' + pi + ':' + ei + '" value="' + esc(e.redirect || '') + '" placeholder="https://yoursite.example/thanks.html"></div></div></div>');
        });
      });
      id('formRows').innerHTML = rows.length ? rows.join('') : '<div class="hintline">This site has no form blocks yet. Add a contact or signup form from the Insert panel.</div>';
    }
    bodyOf(o).addEventListener('change', function (ev) {
      var t = ev.target;
      var m = t.dataset.fep || t.dataset.fem || t.dataset.fes || t.dataset.fer;
      if (!m) return;
      var parts = m.split(':');
      var el = ((state.pages[+parts[0]] || {}).els || [])[+parts[1]];
      if (!el) return;
      if (t.dataset.fep !== undefined) el.endpoint = t.value.trim();
      if (t.dataset.fem !== undefined) el.method = t.value;
      if (t.dataset.fes !== undefined) el.subject = t.value;
      if (t.dataset.fer !== undefined) el.redirect = t.value.trim();
      window.render(); commit(); save();
    });
    renderRows();
  }
  OPENERS.forms = openForms;

  /* ---------- layout presets ---------- */
  function measureHeights() {
    window.render();
    state.els.forEach(function (e) {
      var safeId = String(e.id == null ? '' : e.id).replace(/["\\]/g, '\\$&');
      var node = doc.querySelector('#canvas [data-id="' + safeId + '"]');
      if (node) e._h = Math.max(40, node.offsetHeight || node.getBoundingClientRect().height);
    });
  }
  function reflow(mode) {
    measureHeights();
    var W = state.theme.width;
    var els = state.els.slice().sort(function (a, b) { return (a.zidx || 1) - (b.zidx || 1); });
    if (mode === 'stack') {
      var y = 0;
      els.forEach(function (e) { e.w = W; e.x = 0; e.y = y; y += (e.h && e.h !== 'auto' ? e.h : (e._h || 200)); });
    } else if (mode === 'narrow') {
      var w = Math.min(720, W);
      var y2 = 0;
      els.forEach(function (e) { e.w = w; e.x = Math.round((W - w) / 2); e.y = y2; y2 += (e.h && e.h !== 'auto' ? e.h : (e._h || 200)) + 28; });
    } else if (mode === 'margin') {
      var w3 = Math.max(320, W - 160);
      var y3 = 0;
      els.forEach(function (e) { e.w = w3; e.x = 80; e.y = y3; y3 += (e.h && e.h !== 'auto' ? e.h : (e._h || 200)) + 16; });
    } else if (mode === 'two') {
      var gap = 20;
      var half = Math.floor((W - gap) / 2);
      var row = 0;
      for (var i = 0; i < els.length; i += 2) {
        var a = els[i], b = els[i + 1];
        a.w = half; a.x = 0; a.y = row;
        if (b) { b.w = half; b.x = half + gap; b.y = row; }
        row += Math.max(a.h && a.h !== 'auto' ? a.h : (a._h || 200), b ? (b.h && b.h !== 'auto' ? b.h : (b._h || 200)) : 0) + 24;
      }
    } else if (mode === 'editorial') {
      var y4 = 0;
      els.forEach(function (e, i) {
        var wide = i % 3 === 0;
        e.w = wide ? W : Math.min(680, W);
        e.x = wide ? 0 : Math.round((W - e.w) / 2);
        e.y = y4;
        y4 += (e.h && e.h !== 'auto' ? e.h : (e._h || 200)) + (wide ? 48 : 24);
      });
    }
    window.render(); commit(); save();
  }
  var LAYOUTS = [
    ['stack', 'Full width stack', 'Every block spans the page and sits directly under the one above.'],
    ['narrow', 'Narrow reading column', 'A centred column for long text and reports.'],
    ['margin', 'Wide margin', 'A deep side margin for a calm, editorial page.'],
    ['two', 'Two column grid', 'Blocks pair up across two columns.'],
    ['editorial', 'Editorial rhythm', 'A wide block followed by two centred ones, repeated.']
  ];
  function customLayouts() {
    try {
      var raw = JSON.parse(localStorage.getItem('webforge.layouts') || '[]');
      if (!Array.isArray(raw)) return [];
      return raw.filter(function (l) { return l && typeof l === 'object' && Array.isArray(l.rows); });
    } catch (e) { return []; }
  }
  function saveLayouts(list) {
    try { localStorage.setItem('webforge.layouts', JSON.stringify(list)); } catch (e) {}
  }
  function openLayout() {
    var o = sheet('wfLayout', 'Layout presets', 'Reflow the current page without touching its content. Widths and positions change, the blocks stay.');
    bodyOf(o).innerHTML =
      '<div class="tool-grid two">' + LAYOUTS.map(function (l) {
        return '<button type="button" class="tool-card" data-layout="' + l[0] + '"><b>' + esc(l[1]) + '</b><span>' + esc(l[2]) + '</span></button>';
      }).join('') + '</div>' +
      '<div class="tool-sec" style="margin-top:12px"><div class="tool-sec-h">Saved layouts<button type="button" class="btn sm" id="laySave">Save this layout</button></div><div id="layList"></div></div>' +
      '<div class="tool-note">A saved layout remembers the width, position and order of every block on this page. Apply it to another page to match the rhythm, as long as the page has enough blocks.</div>';
    function renderSaved() {
      var list = customLayouts();
      id('layList').innerHTML = list.length ? list.map(function (l, i) {
        return '<div class="vrow"><span class="vmeta"><b>' + esc(l.name) + '</b><small>' + l.rows.length + ' blocks, ' + esc(l.page) + '</small></span>' +
          '<button type="button" class="btn" data-layapply="' + i + '">Apply</button><button type="button" class="btn danger" data-laydel="' + i + '">Delete</button></div>';
      }).join('') : '<div class="hintline">No saved layouts yet.</div>';
    }
    bodyOf(o).addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-layout]');
      if (b) { reflow(b.dataset.layout); notify('Layout applied to ' + curPage().name); return; }
      if (ev.target.closest('#laySave')) {
        askConfirm({
          title: 'Save this layout', msg: 'Name the layout so you can find it on another page.', label: 'Layout name', value: curPage().name + ' layout', ok: 'Save layout',
          onOk: function (name) {
            var list = customLayouts();
            list.unshift({ name: txt(name).trim() || 'Layout', page: curPage().name, rows: state.els.map(function (e) { return { type: e.type, x: e.x, y: e.y, w: e.w, h: e.h, zidx: e.zidx }; }) });
            saveLayouts(list.slice(0, 20));
            renderSaved();
            notify('Layout saved');
          }
        });
        return;
      }
      var ap = ev.target.closest('[data-layapply]');
      if (ap) {
        var l = customLayouts()[+ap.dataset.layapply];
        if (!l) return;
        measureHeights();
        state.els.forEach(function (e, i) {
          var r = l.rows[i];
          if (!r) return;
          e.x = r.x; e.y = r.y; e.w = r.w; e.h = r.h; e.zidx = r.zidx || (i + 1);
        });
        window.render(); commit(); save();
        notify('Layout applied');
        return;
      }
      var del = ev.target.closest('[data-laydel]');
      if (del) {
        var all = customLayouts();
        all.splice(+del.dataset.laydel, 1);
        saveLayouts(all); renderSaved();
      }
    });
    renderSaved();
  }
  OPENERS.layout = openLayout;

  /* ---------- deployment assistant ---------- */
  var HOSTS = {
    github: {
      name: 'GitHub Pages',
      steps: ['Create a repository and upload the unzipped files to its root.', 'Open Settings, then Pages, and set the source to the main branch and the root folder.', 'Wait for the first build, then open the address GitHub shows.'],
      files: function (d) { return [{ name: '.nojekyll', text: '' }].concat(d ? [{ name: 'CNAME', text: d + '\n' }] : []); }
    },
    netlify: {
      name: 'Netlify',
      steps: ['Open the Netlify dashboard and choose Add a new site.', 'Drag the unzipped folder onto the deploy area, or connect the repository.', 'Set the publish directory to the folder that holds index.html.'],
      files: function () { return [{ name: 'netlify.toml', text: '[build]\n  publish = "."\n' }]; }
    },
    cloudflare: {
      name: 'Cloudflare Pages',
      steps: ['Create a Pages project and connect the repository, or use direct upload.', 'Leave the build command empty and set the output directory to the folder with index.html.', 'Deploy and check the preview address before adding a domain.'],
      files: function () { return [{ name: '_headers', text: '/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n' }]; }
    },
    vercel: {
      name: 'Vercel',
      steps: ['Create a project and import the repository, or use the command line upload.', 'Choose the Other framework preset and leave the build command empty.', 'Set the output directory to the folder that holds index.html.'],
      files: function () { return [{ name: 'vercel.json', text: '{\n  "cleanUrls": true,\n  "trailingSlash": false\n}\n' }]; }
    },
    any: {
      name: 'Any static host',
      steps: ['Upload the unzipped folder to your web space with FTP or the host file manager.', 'Point the domain at the folder that holds index.html.', 'Open every page and check the phone width before you share the address.'],
      files: function () { return []; }
    }
  };
  function deployPrefs() {
    try {
      var p = JSON.parse(localStorage.getItem('webforge.deploy') || '{}');
      if (!p || typeof p !== 'object' || Array.isArray(p)) return {};
      if (p.host !== undefined && !HOSTS[p.host]) p.host = '';
      if (p.domain !== undefined && typeof p.domain !== 'string') p.domain = txt(p.domain);
      return p;
    } catch (e) { return {}; }
  }
  function saveDeployPrefs(p) {
    try { localStorage.setItem('webforge.deploy', JSON.stringify(p)); } catch (e) {}
  }
  function deployHostFiles(key, domain) {
    var host = HOSTS[key] || HOSTS.any;
    var files = (host.files(domain) || []).slice();
    /* Netlify and Cloudflare Pages need the page redirect rules as well as
       their own config file. */
    if ((key === 'netlify' || key === 'cloudflare') && typeof window.siteHostFiles === 'function') {
      var base = window.siteHostFiles() || [];
      var hit = base.filter(function (f) { return f.name === '_redirects'; })[0];
      if (hit && !files.some(function (f) { return f.name === '_redirects'; })) files.push(hit);
    }
    return files;
  }
  function deploymentFiles() {
    var p = deployPrefs();
    var files = (typeof exportZipFiles === 'function' ? exportZipFiles() : []).slice();
    deployHostFiles(p.host || '', p.domain || '').forEach(function (f) {
      if (!files.some(function (x) { return x.name === f.name; })) files.push(f);
    });
    return files;
  }
  function openDeploy() {
    var p = deployPrefs();
    if (!p.host) p.host = 'github';
    saveDeployPrefs(p);
    var o = sheet('wfDeploy', 'Deployment assistant', 'A checklist, host steps and the small config files a static host expects. The ZIP is built in this browser and nothing is uploaded by the studio.', true);
    bodyOf(o).innerHTML =
      '<div class="tool-split"><div class="tool-main">' +
        '<div class="frow"><div class="fg" style="flex:1"><label class="fl">Where will it live</label><select class="fin" id="depHost">' + Object.keys(HOSTS).map(function (k) { return '<option value="' + k + '"' + (p.host === k ? ' selected' : '') + '>' + HOSTS[k].name + '</option>'; }).join('') + '</select></div>' +
        '<div class="fg" style="flex:1"><label class="fl">Domain, optional</label><input class="fin" id="depDomain" value="' + esc(p.domain || '') + '" placeholder="example.com"></div></div>' +
        '<div class="tool-sec"><div class="tool-sec-h">Readiness</div><div id="depChecks"></div></div>' +
        '<div class="tool-sec"><div class="tool-sec-h">Steps</div><ol class="dep-steps" id="depSteps"></ol></div>' +
        '<div class="tool-note" id="depFiles"></div>' +
      '</div><div class="tool-side"><div class="meta-box" id="depSummary">Reading the site.</div><div class="tool-note">Forms need an endpoint from the Form endpoints tool. Images that load from a web address stay on that server unless you save them into the asset library.</div></div></div>';
    function renderDeploy() {
      var host = HOSTS[p.host] || HOSTS.any;
      id('depSteps').innerHTML = host.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');
      var hostFiles = deployHostFiles(p.host || '', p.domain || '');
      var names = hostFiles.map(function (f) { return f.name; });
      id('depFiles').textContent = (names.length
        ? 'The deployment ZIP adds ' + names.join(', ') + ' for ' + host.name + '.'
        : 'This host needs no host config files.') +
        ' Hosting files stay out of the normal ZIP unless you turn on Include hosting files in the Export dialog.';
      var checks = (window.WFMore && WFMore.publishChecks) ? WFMore.publishChecks() : [];
      var warn = checks.filter(function (c) { return c.sev === 'warn'; }).length;
      id('depChecks').innerHTML = checks.map(function (c) {
        return '<div class="pub-row ' + c.sev + '"><span class="pdot">' + (c.sev === 'pass' ? '\u2713' : c.sev === 'warn' ? '!' : 'i') + '</span><span><b>' + esc(c.title) + '</b><small>' + esc(c.detail) + '</small></span></div>';
      }).join('') || '<div class="hintline">No checks available.</div>';
      id('depSummary').innerHTML = warn ? '<b>' + warn + (warn === 1 ? ' thing to fix.</b> ' : ' things to fix.</b> ') + 'The site still exports, and the checklist names each one.' : '<b>Ready to publish.</b> Download the ZIP, then follow the steps for ' + host.name + '.';
    }
    bodyOf(o).addEventListener('change', function (ev) {
      if (ev.target.id === 'depHost') { p.host = ev.target.value; saveDeployPrefs(p); renderDeploy(); }
      if (ev.target.id === 'depDomain') { p.domain = txt(ev.target.value).trim().replace(/^https?:\/\//, '').replace(/\/.*$/, ''); saveDeployPrefs(p); renderDeploy(); }
    });
    footOf(o).innerHTML = '<button type="button" class="btn" id="depCopy">Copy the checklist</button><button type="button" class="btn primary" id="depZip">Download the deployment ZIP</button>';
    footOf(o).addEventListener('click', function (ev) {
      if (ev.target.closest('#depCopy')) {
        var host = HOSTS[p.host] || HOSTS.any;
        var checks = (window.WFMore && WFMore.publishChecks) ? WFMore.publishChecks() : [];
        var lines = ['Deployment checklist for ' + (state.name || 'this website'), '', 'Host, ' + host.name];
        checks.forEach(function (c) { lines.push((c.sev === 'pass' ? 'Done. ' : c.sev === 'warn' ? 'Fix. ' : 'Note. ') + c.title + '. ' + c.detail); });
        lines.push('', 'Steps');
        host.steps.forEach(function (s, i) { lines.push((i + 1) + '. ' + s); });
        copyText(lines.join('\n')).then(function (ok) { notify(ok ? 'Checklist copied' : 'Copy failed, select the text instead'); });
      }
      if (ev.target.closest('#depZip')) {
        var files = deploymentFiles();
        download((exportName() || 'site') + '.zip', zipStore(files), 'application/zip');
        notify('ZIP downloaded with ' + files.length + ' files');
      }
    });
    renderDeploy();
  }
  OPENERS.deploy = openDeploy;

  /* ---------- install ---------- */
  function addToolsButton() {
    var bar = doc.getElementById('stagebar');
    if (!bar || id('toolsBtn')) return;
    var b = doc.createElement('button');
    b.className = 'btn sm';
    b.id = 'toolsBtn';
    b.type = 'button';
    b.textContent = 'Studio tools';
    var preview = id('previewBtn');
    if (preview && preview.nextSibling) bar.insertBefore(b, preview.nextSibling);
    else bar.appendChild(b);
    b.addEventListener('click', openHub);
  }
  function install() {
    installForms();
    installLanguages();
    addToolsButton();
    if (typeof ACTIONS !== 'undefined' && Array.isArray(ACTIONS)) {
      ACTIONS.push(
        { g: 'Tools', l: 'Open the studio tools', k: '', r: openHub },
        { g: 'Tools', l: 'Content packs', k: '', r: openPacks },
        { g: 'Tools', l: 'Content collections', k: '', r: openContent },
        { g: 'Tools', l: 'Code editor', k: '', r: openCode },
        { g: 'Tools', l: 'Motion timeline', k: '', r: openMotion },
        { g: 'Tools', l: 'SVG studio', k: '', r: openSvg },
        { g: 'Tools', l: 'Image studio', k: '', r: openImage },
        { g: 'Tools', l: 'Languages', k: '', r: openLanguages },
        { g: 'Tools', l: 'Form endpoints', k: '', r: openForms },
        { g: 'Tools', l: 'Layout presets', k: '', r: openLayout },
        { g: 'Tools', l: 'Deployment assistant', k: '', r: openDeploy }
      );
    }
    window.WFTools = { hub: openHub, content: openContent, code: openCode, motion: openMotion, svg: openSvg, image: openImage, languages: openLanguages, forms: openForms, layout: openLayout, deploy: openDeploy, deployFiles: deploymentFiles, importHtml: openImport, reflow: reflow, setLanguage: setLanguage };
    window.__wfToolsReady = true;
  }
  if (window.__wfReady) install();
  else window.addEventListener('wf-ready', install, { once: true });
})();
