const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;

async function openStudio(page) {
  await page.goto('/studio.html?new');
  await page.waitForFunction(READY, null, { timeout: 30000 });
  await page.evaluate(() => ensureTemplates());
  await page.waitForFunction(() => window.StudioData && window.StudioData.REG && window.StudioData.TPL && window.StudioData.TPL.length > 100, null, { timeout: 20000 });
}

function textOf(html) {
  return String(html).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

test.describe('Block rendering bugs', () => {
  test('block text, attributes and styles are escaped for every block', async ({ page }) => {
    await openStudio(page);
    const result = await page.evaluate(() => {
      const SD = window.StudioData;
      const out = { text: [], attr: [], style: [], throws: [] };
      for (const key of Object.keys(SD.REG)) {
        const r = SD.REG[key];
        if (!r || typeof r.html !== 'function') continue;
        const e0 = SD.elFromTemplate(key, {});
        e0.id = 'e1';
        if (key !== 'rawHtml') {
          const e = Object.assign({}, e0, { text: '<xss data-x="1">' });
          try {
            const h = r.html(e);
            if (/<xss\b/i.test(h)) out.text.push(key);
          } catch (err) { out.throws.push(key + ':' + err.message); }
          if (utilsHasPipe(key)) out.text.push(key + ' (pipe)');
        }
        const a = Object.assign({}, e0, { src: 'x" onerror="window.__x=1', alt: 'a" onerror="window.__x=2', href: 'javascript:window.__x=3', placeholder: 'p" onerror="window.__x=4' });
        try {
          const h = r.html(a);
          if (/onerror="window\.__x/.test(h) || /href="javascript:/i.test(h)) out.attr.push(key);
        } catch (err) { out.throws.push(key + ':attr:' + err.message); }
        const s = Object.assign({}, e0, { css: 'color:red" onmouseover="window.__x=5', bg: 'red" onmouseover="window.__x=6', gr: 'red" onmouseover="window.__x=7' });
        try {
          const h = r.html(s);
          if (/onmouseover="window\.__x/.test(h)) out.style.push(key);
        } catch (err) { out.throws.push(key + ':style:' + err.message); }
      }
      function utilsHasPipe(key) {
        const e = SD.elFromTemplate(key, {});
        e.id = 'e1';
        try {
          const h = SD.REG[key].html(e);
          const txt = h.replace(/<[^>]*>/g, ' ');
          return key !== 'rawHtml' && key !== 'table' && txt.indexOf('|') >= 0;
        } catch (err) { return false; }
      }
      return out;
    });
    expect(result.throws).toEqual([]);
    expect(result.text).toEqual([]);
    expect(result.attr).toEqual([]);
    expect(result.style).toEqual([]);
  });

  test('rich text blocks reject obfuscated javascript links and unsafe tags', async ({ page }) => {
    await openStudio(page);
    const out = await page.evaluate(() => {
      const SD = window.StudioData;
      return {
        tab: SD.richHtml('<a href="java\tscript:alert(1)">x</a>'),
        nl: SD.richHtml('<a href="java\nscript:alert(1)">x</a>'),
        upper: SD.richHtml('<a href="JaVaScRiPt:alert(1)">x</a>'),
        data: SD.richHtml('<a href="data:text/html,<script>alert(1)</script>">x</a>'),
        ok: SD.richHtml('<a href="https://example.com/a?b=1&c=2" title="Hi">ok</a> <b>bold</b>'),
        img: SD.richHtml('<img src=x onerror=alert(1)>'),
        script: SD.richHtml('<b>bold</b><script>bad()</script>'),
        label: SD.richHtml('<a href="/x">JavaScript: a guide</a>')
      };
    });
    expect(out.tab).not.toMatch(/href=/);
    expect(out.nl).not.toMatch(/href=/);
    expect(out.upper).not.toMatch(/href=/);
    expect(out.data).not.toMatch(/href=/);
    expect(out.ok).toBe('<a href="https://example.com/a?b=1&amp;c=2" title="Hi">ok</a> <b>bold</b>');
    expect(out.img).toBe('');
    expect(out.script).toBe('<b>bold</b>');
    expect(out.label).toContain('JavaScript: a guide');
  });

  test('paired blocks keep questions, answers and stats together with either separator', async ({ page }) => {
    await openStudio(page);
    const out = await page.evaluate(() => {
      const SD = window.StudioData;
      const textOf = (html) => String(html).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      const render = (type, text) => {
        const e = SD.elFromTemplate(type, {});
        e.id = 'e1';
        if (text !== undefined) e.text = text;
        return SD.REG[type].html(e);
      };
      return {
        faqList: render('faqList'),
        faqPipes: render('faqTwoCol'),
        faqNewlines: render('faqTwoCol', 'Common questions\nA few things|Q1|A1|Q2|A2'),
        career: render('careerSection'),
        careerNewlines: render('careerSection', 'Open roles\nWe hire slowly\nDesigner\nDesign, remote\nEngineer\nEngineering, remote'),
        caseStudy: render('caseStudyCard'),
        article: render('articleBody'),
        blogHero: render('blogHero'),
        team: render('teamSection', 'The people|Small and senior'),
        review: render('reviewSummary')
      };
    });
    expect(out.faqList.match(/<details/g)).toHaveLength(3);
    expect(out.faqList).toContain('<summary>Can I change plans later</summary><p>Yes, upgrade or downgrade whenever you need.</p>');
    expect(out.faqList).not.toContain('</summary><p></p>');
    expect(out.faqPipes.match(/<details/g)).toHaveLength(3);
    expect(out.faqPipes).toContain('<summary>Can I export everything</summary><p>Yes, as HTML, ZIP or a project file.</p>');
    expect(out.faqNewlines.match(/<details/g)).toHaveLength(2);
    expect(out.faqNewlines).toContain('<summary>Q1</summary><p>A1</p>');
    expect(out.career).toContain('<b class="fs13">Senior product designer</b><p class="tiny" style="margin-top:2px">Design, remote</p>');
    expect(out.careerNewlines).toContain('<b class="fs13">Designer</b><p class="tiny" style="margin-top:2px">Design, remote</p>');
    expect(out.caseStudy).toContain('<div class="kpi" style="font-size:28px">62%</div><div class="tiny" style="margin-top:3px">Less time on updates</div>');
    expect(out.article).toContain('Write the headline last');
    expect(textOf(out.article)).not.toContain('|');
    expect(out.blogHero).toContain('Engineering');
    expect(out.blogHero).toContain('8 minute read');
    expect(out.team).toContain('Small and senior');
    expect(out.review).toContain('4.8');
    expect(out.review).toContain('Based on 148 verified reviews');
  });

  test('number and text tools render real values', async ({ page }) => {
    await openStudio(page);
    const out = await page.evaluate(() => {
      const SD = window.StudioData;
      const textOf = (html) => String(html).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      const render = (type, text) => {
        const e = SD.elFromTemplate(type, {});
        e.id = 'e1';
        if (text !== undefined) e.text = text;
        return SD.REG[type].html(e);
      };
      return {
        kpi: textOf(render('kpiRow')),
        stats: textOf(render('statsCards')),
        metric: textOf(render('metricRow')),
        progress: render('progress', 'Done, 25 percent'),
        progressList: render('progressList', 'One, 140|Two, 42'),
        kbd: textOf(render('kbdText', 'Press Ctrl and K to save the page.')),
        kbdPlain: textOf(render('kbdText', 'Just plain text')),
        inline: render('inlineCode', 'Run npm ci to begin.'),
        inlineDefault: render('inlineCode'),
        timeline: textOf(render('timeline', '2022, The first release, part one')),
        defList: textOf(render('defList', 'Response time, under 200 milliseconds, measured monthly')),
        status: textOf(render('statusList', 'Exports, Degraded, under load')),
        team: textOf(render('teamGrid', 'Mara Ellis, Founder, design systems')),
        testimonial: render('testimonialGrid', 'One|Two|Three|Four'),
        cart: textOf(render('cartRow')),
        footer: render('footerColumns'),
        itinerary: textOf(render('itineraryBlock', 'Day 1, Arrive, walk the harbour and eat early')),
        cms: render('collectionList', undefined),
        collectionMissing: (() => { const e = SD.elFromTemplate('collectionList', {}); e.id = 'e1'; e.cms = 'gone'; return SD.REG.collectionList.html(e); })()
      };
    });
    expect(out.kpi).toContain('Revenue 48,290 +12 percent');
    expect(out.kpi).toContain('Users 12,480 +8 percent');
    expect(out.stats).toContain('Revenue 48,290');
    expect(out.stats).toContain('Churn 1.8 percent');
    expect(out.metric).toContain('Builds 2,140');
    expect(out.progress).toContain('width:25%');
    expect(out.progressList).toContain('width:100%');
    expect(out.progressList).toContain('width:42%');
    expect(out.kbd).toBe('Press Ctrl K to save the page.');
    expect(out.kbdPlain).toBe('Just plain text');
    expect(out.inline).toContain('<code class="kbd">Run npm ci to begin.</code>');
    expect(out.inline).not.toContain('npm install');
    expect(out.inlineDefault).toContain('Run <code class="kbd">npm install</code> to begin.');
    expect(out.timeline).toContain('The first release, part one');
    expect(out.defList).toContain('under 200 milliseconds, measured monthly');
    expect(out.status).toContain('Degraded, under load');
    expect(out.team).toContain('Founder, design systems');
    expect(out.testimonial).not.toContain('undefined');
    expect(out.testimonial).toContain('Mara Ellis');
    expect(out.testimonial).toContain('Northwind');
    expect(out.cart).toContain('Canvas tote Natural, One size Qty 1 $38');
    expect(out.footer).toContain('About the team');
    expect(out.footer).not.toContain('>Studio</div>Studio');
    expect(out.footer).toContain('hello@aster.studio');
    expect(out.itinerary).toContain('Arrive, walk the harbour and eat early');
    expect(out.cms).toContain('No collection yet');
    expect(out.collectionMissing).toContain('not in this website any more');
  });

  test('block defaults keep alt text and placeholder values', async ({ page }) => {
    await openStudio(page);
    const out = await page.evaluate(() => {
      const SD = window.StudioData;
      const render = (type, patch) => {
        const e = Object.assign(SD.elFromTemplate(type, {}), patch || {});
        e.id = 'e1';
        return SD.REG[type].html(e);
      };
      const img = SD.elFromTemplate('img', {});
      const sf = SD.elFromTemplate('searchField', {});
      const input = SD.elFromTemplate('inputText', {});
      return {
        imgAlt: img.alt,
        sfPh: sf.ph,
        inputPh: input.ph,
        imgHtml: render('img'),
        sfHtml: render('searchField'),
        sfEdited: render('searchField', { ph: 'Find a page' }),
        inputHtml: render('inputText'),
        siteSearch: (() => { const e = SD.elFromTemplate('siteSearch', {}); e.id = 'e1'; return SD.REG.siteSearch.html(e); })()
      };
    });
    expect(out.imgAlt).toBe('A calm landscape');
    expect(out.sfPh).toBe('Search articles');
    expect(out.inputPh).toBe('you@company.com');
    expect(out.imgHtml).toContain('alt="A calm landscape"');
    expect(out.sfHtml).toContain('placeholder="Search articles"');
    expect(out.sfEdited).toContain('placeholder="Find a page"');
    expect(out.inputHtml).toContain('placeholder="you@company.com"');
    expect(out.siteSearch).toContain('placeholder="Search this site"');
  });

  test('responsive CSS rules keep data URLs together and do not double important', async ({ page }) => {
    await openStudio(page);
    const out = await page.evaluate(() => {
      const SD = window.StudioData;
      const pages = [{ els: [{ id: 'e1', resp: { t: { css: 'color:red!important;background:url(data:image/svg+xml;base64,AAA;BBB);content:"a;b"' } } }] }];
      return SD.deviceRules(pages);
    });
    expect(out).toContain('color:red!important;');
    expect(out).not.toContain('!important!important');
    expect(out).toContain('url(data:image/svg+xml;base64,AAA;BBB)!important');
    expect(out).toContain('content:"a;b"!important');
  });

  test('every marked form gets the form runtime including the content pack forms', async ({ page }) => {
    await openStudio(page);
    const out = await page.evaluate(() => {
      const SD = window.StudioData;
      const names = ['formContact', 'multiStepForm', 'quoteRequest', 'applicationForm', 'surveyForm', 'contactSplit'];
      return names.map((k) => {
        const e = SD.elFromTemplate(k, {});
        e.id = 'e1';
        const h = SD.REG[k].html(e);
        return { k, wrapped: h.startsWith('<div data-wf-form>'), button: /<button[^>]*type="button"/.test(h), spanBtn: /<span class="btn/.test(h) };
      });
    });
    for (const item of out) {
      expect(item.wrapped, item.k).toBe(true);
      expect(item.button, item.k).toBe(true);
      expect(item.spanBtn, item.k).toBe(false);
    }
  });

  test('countdown with a past deadline stays at zero and a missing deadline starts a fresh timer', async ({ page }) => {
    await openStudio(page);
    const out = await page.evaluate(async () => {
      const SD = window.StudioData;
      const box = document.createElement('div');
      const past = SD.REG.countdown.html(Object.assign(SD.elFromTemplate('countdown', {}), { id: 'e1', deadline: '2020-01-01T00:00:00Z' }));
      const none = SD.REG.countdown.html(Object.assign(SD.elFromTemplate('countdown', {}), { id: 'e2', deadline: '' }));
      box.innerHTML = '<div id="cdPast">' + past + '</div><div id="cdNone">' + none + '</div>';
      document.body.appendChild(box);
      const src = SD.siteRuntime(past + none + '<button data-wf-add="p1">Add</button>');
      const code = (src.match(/<script>([\s\S]*)<\/script>/) || [])[1] || '';
      const originalSetInterval = window.setInterval;
      window.setInterval = () => 0;
      try { new Function(code)(); } finally { window.setInterval = originalSetInterval; }
      const read = (sel) => Array.from(document.querySelectorAll(sel + ' [data-wf-unit]')).map((n) => n.textContent);
      const res = { past: read('#cdPast'), none: read('#cdNone'), hasCartKey: code.indexOf("wf-cart:'+(location.pathname||'/')") >= 0, qtyEscaped: code.indexOf('esc(Number(it.qty)||0)') >= 0 };
      box.remove();
      return res;
    });
    expect(out.past).toEqual(['00', '00', '00', '00']);
    expect(out.none[0]).toMatch(/^(29|30)$/);
    expect(out.hasCartKey).toBe(true);
    expect(out.qtyEscaped).toBe(true);
  });

  test('templates render without raw delimiters, undefined values or broken stats', async ({ page }) => {
    await openStudio(page);
    const out = await page.evaluate(() => {
      const SD = window.StudioData;
      const bad = [];
      let seen = {};
      for (const t of SD.TPL) {
        for (const pg of SD.templatePages(t)) {
          for (const el of pg.els) {
            const r = SD.REG[el.type];
            if (!r || typeof r.html !== 'function') { bad.push(t.name + ': no renderer ' + el.type); continue; }
            let h = '';
            try { h = SD.blockHtml(el); } catch (err) { bad.push(t.name + ': ' + el.type + ' threw'); continue; }
            if (/undefined|NaN/.test(h) && !seen[el.type + ':u']) { seen[el.type + ':u'] = 1; bad.push(t.name + ': ' + el.type + ' shows undefined'); }
            const txt = h.replace(/<[^>]*>/g, ' ');
            if (el.type !== 'rawHtml' && /\|/.test(txt) && !seen[el.type + ':p']) { seen[el.type + ':p'] = 1; bad.push(t.name + ': ' + el.type + ' shows a raw pipe'); }
          }
        }
      }
      const g3 = SD.blockHtml(Object.assign(SD.elFromTemplate('areaChart', {}), { id: 'a1' }));
      const g4 = SD.blockHtml(Object.assign(SD.elFromTemplate('areaChart', {}), { id: 'a2' }));
      return { bad, g3, g4 };
    });
    expect(out.bad).toEqual([]);
    expect(out.g3).toContain('linearGradient id="wg-a1"');
    expect(out.g3).toContain('url(#wg-a1)');
    expect(out.g4).toContain('linearGradient id="wg-a2"');
    expect(out.g4).not.toContain('wg1');
  });
});
