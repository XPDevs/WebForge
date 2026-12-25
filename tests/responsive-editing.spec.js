const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;

async function boot(page) {
  await page.goto('/studio.html?new');
  await page.waitForFunction(READY, null, { timeout: 30000 });
  await page.waitForFunction(STUDIO, null, { timeout: 30000 });
}

test.describe('Full editing at each screen size', () => {
  test('tablet and mobile styles are edited for one screen and exported', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await boot(page);
    await page.evaluate(() => {
      state.pages[0].els = [];
      state.els = state.pages[0].els;
      const h = newEl('h2', { text: 'Screen heading' });
      state.els.push(h);
      select(h.id);
    });
    await page.click('#vpGroup [data-vp="t"]');

    await expect(page.locator('#styleBody .dev-banner')).toContainText('Tablet version');
    await expect(page.locator('#styleBody [data-k="x"]')).toHaveCount(0);
    await expect(page.locator('#styleBody [data-k="y"]')).toHaveCount(0);

    await page.locator('#styleBody input[type="text"][data-k="col"]').fill('#c02b2b');
    const fs = page.locator('#styleBody input[type="range"][data-k="fs"]');
    await fs.evaluate((node) => { node.value = '42'; node.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.locator('#styleBody .sec-h', { hasText: 'Spacing' }).click();
    await page.locator('#styleBody input[data-k="pad"]').fill('18px');
    await page.locator('#styleBody textarea[data-k="text"]').fill('Shared on every screen');

    await page.click('#vpGroup [data-vp="m"]');
    const fsMobile = page.locator('#styleBody input[type="range"][data-k="fs"]');
    await fsMobile.evaluate((node) => { node.value = '28'; node.dispatchEvent(new Event('input', { bubbles: true })); });

    const stored = await page.evaluate(() => {
      const el = state.pages[0].els[0];
      return {
        resp: JSON.parse(JSON.stringify(el.resp)),
        desktop: { col: el.col, fs: el.fs, pad: el.pad },
        text: el.text,
        css: StudioData.deviceRules([{ els: [el] }])
      };
    });
    expect(stored.resp.t.col).toBe('#c02b2b');
    expect(stored.resp.t.fs).toBe(42);
    expect(stored.resp.t.pad).toBe('18px');
    expect(stored.resp.m.fs).toBe(28);
    expect(stored.desktop.col).not.toBe('#c02b2b');
    expect(stored.desktop.fs).not.toBe(42);
    expect(stored.desktop.fs).not.toBe(28);
    expect(stored.resp.t.text).toBeUndefined();
    expect(stored.text).toBe('Shared on every screen');
    expect(stored.css).toContain('font-size:42px!important');
    expect(stored.css).toContain('color:#c02b2b!important');
    expect(stored.css).toContain('padding:18px!important');
    expect(stored.css).toContain('font-size:28px!important');
    expect(stored.css.indexOf('font-size:42px')).toBeLessThan(stored.css.indexOf('font-size:28px'));

    const measured = await page.evaluate(async () => {
      const frame = document.createElement('iframe');
      frame.style.cssText = 'position:fixed;left:-4000px;top:0;border:0;height:900px';
      document.body.appendChild(frame);
      const doc = frame.contentDocument;
      doc.open();
      doc.write(buildHtml());
      doc.close();
      await doc.fonts.ready;
      const read = async (width) => {
        frame.style.width = width + 'px';
        await new Promise((resolve) => setTimeout(resolve, 80));
        const h = doc.querySelector('[data-wf-id] h2');
        const box = doc.querySelector('[data-wf-id] [data-wf-box]');
        const cs = doc.defaultView.getComputedStyle(h);
        const bs = doc.defaultView.getComputedStyle(box);
        return { fs: cs.fontSize, col: cs.color, pad: bs.paddingTop };
      };
      const desktop = await read(1200);
      const tablet = await read(900);
      const mobile = await read(500);
      frame.remove();
      return { desktop, tablet, mobile };
    });
    expect(measured.tablet.fs).toBe('42px');
    expect(measured.tablet.col).toBe('rgb(192, 43, 43)');
    expect(measured.tablet.pad).toBe('18px');
    expect(measured.mobile.fs).toBe('28px');
    expect(measured.mobile.col).not.toBe('rgb(192, 43, 43)');
    expect(measured.desktop.fs).not.toBe('42px');
    expect(measured.desktop.fs).not.toBe('28px');

    await page.evaluate(() => saveNow());
    await page.reload();
    await page.waitForFunction(READY, null, { timeout: 30000 });
    const after = await page.evaluate(() => {
      const el = state.els[0];
      return { t: el.resp && el.resp.t, m: el.resp && el.resp.m, text: el.text };
    });
    expect(after.t.fs).toBe(42);
    expect(after.t.col).toBe('#c02b2b');
    expect(after.t.pad).toBe('18px');
    expect(after.m.fs).toBe(28);
    expect(after.text).toBe('Shared on every screen');
    expect(errors).toEqual([]);
  });

  test('tablet blocks reorder by drag and resize with the side handles', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await boot(page);
    const ids = await page.evaluate(() => {
      state.pages[0].els = [];
      state.els = state.pages[0].els;
      const a = newEl('p', { text: 'First block' });
      const b = newEl('p', { text: 'Second block' });
      state.els.push(a, b);
      select(a.id);
      return [a.id, b.id];
    });
    const [aId, bId] = ids;
    await page.click('#vpGroup [data-vp="t"]');
    await expect(page.locator('#canvas .cel.flow')).toHaveCount(2);
    await expect(page.locator(`#canvas .cel.flow[data-id="${aId}"] .rh.fh`)).toHaveCount(2);

    const first = await page.locator(`#canvas .cel.flow[data-id="${aId}"]`).boundingBox();
    const second = await page.locator(`#canvas .cel.flow[data-id="${bId}"]`).boundingBox();
    await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
    await page.mouse.down();
    await page.mouse.move(first.x + first.width / 2, second.y + second.height + 8, { steps: 10 });
    await page.mouse.up();

    const order = await page.evaluate(([a, b]) => {
      const els = state.pages[0].els;
      return {
        dom: [...document.querySelectorAll('#canvas .cel.flow')].map((n) => n.dataset.id),
        resp: { a: JSON.parse(JSON.stringify(els[0].resp || {})), b: JSON.parse(JSON.stringify(els[1].resp || {})) },
        array: els.map((e) => e.id),
        css: StudioData.deviceRules([{ els }]),
        idA: a,
        idB: b
      };
    }, ids);
    expect(order.dom).toEqual([bId, aId]);
    expect(order.array).toEqual([aId, bId]);
    expect(order.resp.a.t.order).toBe(1);
    expect(order.resp.b.t.order).toBe(0);
    expect(order.css).toContain(`[data-wf-id="${aId}"]{order:1!important}`);
    expect(order.css).toContain(`[data-wf-id="${bId}"]{order:0!important}`);

    await page.evaluate((id) => select(id), bId);
    const handle = page.locator(`#canvas .cel.flow[data-id="${bId}"] .rh.mr`);
    await expect(handle).toBeVisible();
    const hb = await handle.boundingBox();
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
    await page.mouse.down();
    await page.mouse.move(hb.x - 120, hb.y + hb.height / 2, { steps: 8 });
    await page.mouse.up();

    const resized = await page.evaluate(([a, b]) => {
      const els = state.pages[0].els;
      const el = els.find((e) => e.id === b);
      const node = document.querySelector(`#canvas .cel.flow[data-id="${b}"]`);
      return {
        w: el.resp && el.resp.t && el.resp.t.w,
        align: el.resp && el.resp.t && el.resp.t.align,
        style: node ? node.style.width : '',
        desktopW: el.w,
        css: StudioData.deviceRules([{ els }]),
        a: a,
        b: b
      };
    }, [aId, bId]);
    expect(resized.w).toBeGreaterThan(10);
    expect(resized.w).toBeLessThan(100);
    expect(resized.align).toBe('left');
    expect(resized.style).toBe(resized.w + '%');
    expect(resized.desktopW).toBeGreaterThan(0);
    expect(resized.css).toContain(`[data-wf-id="${bId}"]{order:0!important;width:${resized.w}%!important;align-self:flex-start!important}`);

    await page.click('#vpGroup [data-vp="m"]');
    const mobileOrder = await page.evaluate(() => [...document.querySelectorAll('#canvas .cel.flow')].map((n) => n.dataset.id));
    expect(mobileOrder).toEqual([aId, bId]);
    expect(errors).toEqual([]);
  });

  test('the responsive panel writes full style overrides and clears empty ones', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await boot(page);
    await page.evaluate(() => {
      state.pages[0].els = [];
      state.els = state.pages[0].els;
      const p = newEl('p', { text: 'Panel block' });
      state.els.push(p);
      select(p.id);
    });
    await page.click('#vpGroup [data-vp="t"]');
    await page.evaluate(() => WFResponsive.open());
    await page.locator('[data-wfr-dev="t"]').first().click();
    await page.locator('[data-wfr-field="col"]').fill('#123456');
    await page.locator('[data-wfr-field="fw"]').selectOption('700');
    await page.locator('[data-wfr-field="bg"]').fill('#ffeeaa');
    await page.locator('[data-wfr-field="br"]').fill('16');
    const out = await page.evaluate(() => {
      const el = state.els[0];
      const allowed = WFResponsive.setRule(el, 'm', 'tt', 'uppercase');
      const bad = WFResponsive.setRule(el, 'm', 'bogus', 1);
      const css = StudioData.deviceRules([{ els: [el] }]);
      return { resp: JSON.parse(JSON.stringify(el.resp)), allowed, bad, css, rules: WFResponsive.getRules(el) };
    });
    expect(out.resp.t.col).toBe('#123456');
    expect(out.resp.t.fw).toBe('700');
    expect(out.resp.t.bg).toBe('#ffeeaa');
    expect(out.resp.t.br).toBe(16);
    expect(out.resp.m.tt).toBe('uppercase');
    expect(out.allowed).toBe(true);
    expect(out.bad).toBe(false);
    expect(out.css).toContain('color:#123456!important');
    expect(out.css).toContain('font-weight:700!important');
    expect(out.css).toContain('background:#ffeeaa!important');
    expect(out.css).toContain('border-radius:16px!important');
    expect(out.css).toContain('text-transform:uppercase!important');
    expect(out.rules.t.br).toBe(16);
    expect(errors).toEqual([]);
  });

  test('per-screen order, image fit, top margin and custom CSS agree with the export', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await boot(page);
    const ids = await page.evaluate(() => {
      state.pages[0].els = [];
      state.els = state.pages[0].els;
      const a = newEl('p', { text: 'First block' });
      const b = newEl('p', { text: 'Second block' });
      const c = newEl('p', { text: 'Third block' });
      const img = newEl('img', { src: 'https://picsum.photos/seed/auditimage/800/800', alt: 'Audit image' });
      img.w = 400; img.h = 200; img.obf = 'cover';
      a.css = 'outline:2px solid #ff0000';
      state.els.push(a, b, c, img);
      WFResponsive.setRule(b, 't', 'order', 0);
      WFResponsive.setRule(a, 't', 'order', 1);
      WFResponsive.setRule(img, 't', 'obf', 'contain');
      WFResponsive.setRule(img, 't', 'obp', 'left top');
      WFResponsive.setRule(img, 't', 'mt', 41);
      WFResponsive.setRule(img, 't', 'w', 50);
      const evil = 'padding-top:4px}</style><script>window.__pwn=1</script><style>{color:#123456';
      const evilSaved = WFResponsive.setRule(c, 't', 'css', evil);
      WFResponsive.setRule(a, 't', 'css', 'letter-spacing:2px');
      return { a: a.id, b: b.id, c: c.id, img: img.id, evilSaved };
    });
    await page.click('#vpGroup [data-vp="t"]');

    const canvas = await page.evaluate(({ img, c }) => {
      const node = document.querySelector(`#canvas .cel.flow[data-id="${img}"]`);
      const image = node ? node.querySelector('img') : null;
      const cs = image ? getComputedStyle(image) : null;
      const el = state.els.find((e) => e.id === c);
      return {
        order: [...document.querySelectorAll('#canvas .cel.flow')].map((n) => n.dataset.id),
        marginTop: node ? getComputedStyle(node).marginTop : '',
        fit: cs ? cs.objectFit : '',
        pos: cs ? cs.objectPosition : '',
        css: el && el.resp && el.resp.t ? el.resp.t.css : ''
      };
    }, ids);
    expect(canvas.order).toEqual([ids.b, ids.a, ids.c, ids.img]);
    expect(parseFloat(canvas.marginTop)).toBeCloseTo(41, 1);
    expect(canvas.fit).toBe('contain');
    expect(canvas.pos).toBe('0% 0%');
    expect(canvas.css).not.toContain('<');
    expect(canvas.css).not.toContain('window.__pwn');

    await page.evaluate((id) => select(id), ids.a);
    await page.locator('#styleBody .sec-h', { hasText: 'Custom CSS' }).click();
    await expect(page.locator('#styleBody textarea[data-k="css"]')).toHaveValue('letter-spacing:2px');
    await page.locator('#styleBody textarea[data-k="css"]').fill('line-height:1.3');
    const inspector = await page.evaluate(({ a }) => {
      const el = state.els.find((e) => e.id === a);
      return { device: el.resp.t.css, desktop: el.css };
    }, ids);
    expect(inspector.device).toBe('line-height:1.3');
    expect(inspector.desktop).toBe('outline:2px solid #ff0000');

    const exported = await page.evaluate(async ({ img, c }) => {
      const html = buildHtml();
      const css = StudioData.deviceRules([{ els: state.els }]);
      const frame = document.createElement('iframe');
      frame.style.cssText = 'position:fixed;left:-4000px;top:0;border:0;height:1200px;width:900px';
      document.body.appendChild(frame);
      const doc = frame.contentDocument;
      doc.open(); doc.write(html); doc.close();
      await doc.fonts.ready;
      await new Promise((resolve) => setTimeout(resolve, 80));
      const wrap = doc.querySelector(`[data-wf-id="${img}"]`);
      const image = wrap ? wrap.querySelector('img') : null;
      const cs = image ? doc.defaultView.getComputedStyle(image) : null;
      const nodes = [...doc.querySelectorAll('.wf-page .page > [data-wf-id]')];
      const order = nodes.slice().sort((x, y) => x.getBoundingClientRect().top - y.getBoundingClientRect().top).map((n) => n.getAttribute('data-wf-id'));
      const out = {
        pwn: html.includes('window.__pwn'),
        breakOut: html.includes('</style><script>window.__pwn'),
        marginTop: wrap ? doc.defaultView.getComputedStyle(wrap).marginTop : '',
        fit: cs ? cs.objectFit : '',
        pos: cs ? cs.objectPosition : '',
        order,
        cOrder: nodes.find((n) => n.getAttribute('data-wf-id') === c) ? doc.defaultView.getComputedStyle(nodes.find((n) => n.getAttribute('data-wf-id') === c)).order : '',
        cssHasRule: css.includes(`[data-wf-id="${c}"]{order:2!important}`),
        cssDecls: css.includes('padding-top:4px!important') && css.includes('color:#123456!important')
      };
      frame.remove();
      return out;
    }, ids);
    expect(exported.pwn).toBe(false);
    expect(exported.breakOut).toBe(false);
    expect(parseFloat(exported.marginTop)).toBeCloseTo(41, 1);
    expect(exported.fit).toBe('contain');
    expect(exported.pos).toBe('0% 0%');
    expect(exported.order).toEqual([ids.b, ids.a, ids.c, ids.img]);
    expect(exported.cOrder).toBe('2');
    expect(exported.cssHasRule).toBe(true);
    expect(exported.cssDecls).toBe(true);
    expect(errors).toEqual([]);
  });
});
