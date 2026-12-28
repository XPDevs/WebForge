const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { bigWav } = require('./media-fixtures');

const FIX = path.join(__dirname, 'fixtures');
const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;

async function openStudio(page) {
  await page.goto('/studio.html?new');
  await page.waitForFunction(READY, null, { timeout: 30000 });
  await page.waitForFunction(STUDIO, null, { timeout: 30000 });
}

async function layerNames(page) {
  return page.locator('#layerList .layer .ln').allTextContents();
}

async function pageRowNames(page) {
  return page.locator('#pagesList .layer .ln').evaluateAll((els) => els.map((el) => el.childNodes[0].textContent.trim()));
}

/* Drag a row by its centre to just above or below the centre of another row. */
async function dragRow(page, from, to, place = 'before') {
  await from.scrollIntoViewIfNeeded();
  await to.scrollIntoViewIfNeeded();
  const a = await from.boundingBox();
  const b = await to.boundingBox();
  if (!a || !b) throw new Error('row is not visible');
  const sx = a.x + a.width / 2;
  const sy = a.y + a.height / 2;
  const tx = b.x + b.width / 2;
  const ty = place === 'before' ? b.y + 3 : b.y + b.height - 3;
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  await page.mouse.move(sx, sy + (ty > sy ? 6 : -6), { steps: 3 });
  await page.mouse.move(tx, ty, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(200);
}

/* A point on the canvas in page coordinates, converted to client coordinates
   with the live zoom and the same 60px / 20px offsets the studio uses. */
async function canvasPoint(page, pageX, pageY) {
  return page.evaluate(({ pageX, pageY }) => {
    const r = document.getElementById('canvas').getBoundingClientRect();
    const z = state.zoom || 1;
    return { clientX: r.left + (pageX + 60) * z, clientY: r.top + (pageY + 20) * z };
  }, { pageX, pageY });
}

async function dispatchDrop(page, files, point, selector = '#canvas') {
  await page.evaluate(({ files, clientX, clientY, selector }) => {
    const dt = new DataTransfer();
    files.forEach((f) => {
      const raw = atob(f.b64);
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      dt.items.add(new File([bytes], f.name, { type: f.type }));
    });
    const target = (selector && document.querySelector(selector)) || document.body;
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt, clientX, clientY }));
  }, {
    files: files.map((f) => ({ name: f.name, type: f.type, b64: f.buf.toString('base64') })),
    clientX: point.clientX,
    clientY: point.clientY,
    selector
  });
}

async function makePng(page, colour = '#2f5bea') {
  const b64 = await page.evaluate((colour) => {
    const c = document.createElement('canvas');
    c.width = 480;
    c.height = 320;
    const x = c.getContext('2d');
    x.fillStyle = colour;
    x.fillRect(0, 0, 480, 320);
    x.fillStyle = '#ffffff';
    x.fillRect(40, 40, 120, 80);
    return c.toDataURL('image/png').split(',')[1];
  }, colour);
  return Buffer.from(b64, 'base64');
}

test('layers reorder by dragging, and the Forward and Backward buttons still step', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openStudio(page);
  await page.evaluate(() => {
    addEl('h2', { text: 'One', name: 'One' });
    addEl('p', { text: 'Two', name: 'Two' });
    addEl('h3', { text: 'Three', name: 'Three' });
  });
  await page.locator('.ptab[data-rpane="layers"]').click();
  await expect.poll(() => layerNames(page)).toEqual(['Three', 'Two', 'One']);

  const ids = await page.evaluate(() => Object.fromEntries(state.els.map((e) => [e.name, e.id])));
  await dragRow(page, page.locator(`#layerList .layer[data-id="${ids.One}"]`), page.locator(`#layerList .layer[data-id="${ids.Three}"]`), 'before');
  await expect.poll(() => layerNames(page)).toEqual(['One', 'Three', 'Two']);
  const afterDrag = await page.evaluate(() => ({
    array: state.els.map((e) => e.name),
    stack: state.els.map((e) => ({ name: e.name, z: e.zidx })).sort((a, b) => a.z - b.z),
    dom: [...document.querySelectorAll('#canvas .cel')].map((n) => ({ id: n.dataset.id, z: Number(n.style.zIndex) || 1 })).sort((a, b) => a.z - b.z).map((x) => x.id),
    sel: state.sel
  }));
  expect(afterDrag.array).toEqual(['One', 'Two', 'Three']);
  expect(afterDrag.stack).toEqual([{ name: 'Two', z: 1 }, { name: 'Three', z: 2 }, { name: 'One', z: 3 }]);
  expect(afterDrag.dom).toEqual([ids.Two, ids.Three, ids.One]);
  expect(afterDrag.sel).toBe(ids.One);

  await page.locator(`#layerList .layer[data-id="${ids.Two}"] .ln`).click();
  await expect.poll(() => page.evaluate(() => state.sel)).toBe(ids.Two);
  await page.locator('#layerUp').click();
  await expect.poll(() => layerNames(page)).toEqual(['One', 'Two', 'Three']);
  await page.locator('#layerDown').click();
  await expect.poll(() => layerNames(page)).toEqual(['One', 'Three', 'Two']);

  /* Dropping below the last row works, and undo restores the order. */
  await dragRow(page, page.locator(`#layerList .layer[data-id="${ids.Three}"]`), page.locator(`#layerList .layer[data-id="${ids.Two}"]`), 'after');
  await expect.poll(() => layerNames(page)).toEqual(['One', 'Two', 'Three']);
  expect(await page.evaluate(() => state.els.map((e) => ({ name: e.name, z: e.zidx })).sort((a, b) => a.z - b.z))).toEqual([{ name: 'Three', z: 1 }, { name: 'Two', z: 2 }, { name: 'One', z: 3 }]);
  await page.evaluate(() => undo());
  await expect.poll(() => layerNames(page)).toEqual(['One', 'Three', 'Two']);
  expect(errors).toEqual([]);
});

test('pages reorder by dragging, and the Up and Down buttons still step', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openStudio(page);
  await page.evaluate(() => {
    state.pages[0].name = 'Home';
    state.pages[0].slug = 'home';
    state.pages.push(newPage('About', 'about'), newPage('Work', 'work'), newPage('Contact', 'contact'));
    state.pageId = state.pages[0].id;
    syncPageIds();
    renderPages();
    syncPage();
    render();
    commit();
  });
  await page.locator('.ptab[data-rpane="pages"]').click();
  await expect.poll(() => pageRowNames(page)).toEqual(['Home', 'About', 'Work', 'Contact']);

  const ids = await page.evaluate(() => Object.fromEntries(state.pages.map((p) => [p.name, p.id])));
  await dragRow(page, page.locator(`#pagesList .layer[data-pid="${ids.Contact}"]`), page.locator(`#pagesList .layer[data-pid="${ids.About}"]`), 'before');
  await expect.poll(() => page.evaluate(() => state.pages.map((p) => p.name))).toEqual(['Home', 'Contact', 'About', 'Work']);
  await expect.poll(() => pageRowNames(page)).toEqual(['Home', 'Contact', 'About', 'Work']);
  expect(await page.evaluate(() => curPage().name)).toBe('Home');
  expect(await page.evaluate(() => state.pages.map((p) => p.num))).toEqual([1, 4, 2, 3]);
  expect(await page.locator('#pageSelect option').allTextContents()).toEqual(['Home', 'Contact', 'About', 'Work']);

  await page.locator(`#pagesList .layer[data-pid="${ids.About}"] .ln`).click();
  await expect.poll(() => page.evaluate(() => curPage().name)).toBe('About');
  await page.locator('#pageUp').click();
  await expect.poll(() => page.evaluate(() => state.pages.map((p) => p.name))).toEqual(['Home', 'About', 'Contact', 'Work']);
  await page.locator('#pageDown').click();
  await expect.poll(() => page.evaluate(() => state.pages.map((p) => p.name))).toEqual(['Home', 'Contact', 'About', 'Work']);
  expect(await page.evaluate(() => curPage().name)).toBe('About');

  /* The current page can be dragged below the last row, and undo puts it back. */
  await dragRow(page, page.locator(`#pagesList .layer[data-pid="${ids.About}"]`), page.locator(`#pagesList .layer[data-pid="${ids.Work}"]`), 'after');
  await expect.poll(() => page.evaluate(() => state.pages.map((p) => p.name))).toEqual(['Home', 'Contact', 'Work', 'About']);
  expect(await page.evaluate(() => ({ cur: curPage().name, id: state.pageId }))).toEqual({ cur: 'About', id: ids.About });
  expect(await page.locator('#pagesList .layer.on').getAttribute('data-pid')).toBe(ids.About);
  expect(await page.evaluate(() => state.pages.map((p) => p.num))).toEqual([1, 4, 3, 2]);
  await page.evaluate(() => undo());
  await expect.poll(() => page.evaluate(() => state.pages.map((p) => p.name))).toEqual(['Home', 'Contact', 'About', 'Work']);
  expect(errors).toEqual([]);
});

test('layers follow the tablet and mobile flow order without touching the desktop stack', async ({ page }) => {
  test.setTimeout(90000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openStudio(page);
  await page.evaluate(() => {
    addEl('h2', { text: 'A', name: 'A' });
    addEl('p', { text: 'B', name: 'B' });
    addEl('h3', { text: 'C', name: 'C' });
  });
  await page.click('#vpGroup [data-vp="t"]');
  await page.locator('.ptab[data-rpane="layers"]').click();
  await expect.poll(() => layerNames(page)).toEqual(['A', 'B', 'C']);
  const ids = await page.evaluate(() => Object.fromEntries(state.els.map((e) => [e.name, e.id])));
  const flow = () => page.evaluate(() => flowOrder().map((e) => e.name || e.alt || e.type));
  const flowDom = () => page.evaluate(() => [...document.querySelectorAll('#canvas .cel.flow')].map((n) => {
    const e = state.els.find((x) => x.id === n.dataset.id);
    return e.name || e.alt || e.type;
  }));

  await dragRow(page, page.locator(`#layerList .layer[data-id="${ids.C}"]`), page.locator(`#layerList .layer[data-id="${ids.A}"]`), 'before');
  await expect.poll(() => layerNames(page)).toEqual(['C', 'A', 'B']);
  expect(await flow()).toEqual(['C', 'A', 'B']);
  expect(await flowDom()).toEqual(['C', 'A', 'B']);
  expect(await page.evaluate(() => state.els.map((e) => e.zidx))).toEqual([1, 1, 1]);

  await page.locator(`#layerList .layer[data-id="${ids.A}"] .ln`).click();
  await expect.poll(() => page.evaluate(() => state.sel)).toBe(ids.A);
  await page.locator('#layerUp').click();
  await expect.poll(() => flow()).toEqual(['A', 'C', 'B']);
  await page.locator('#layerDown').click();
  await expect.poll(() => flow()).toEqual(['C', 'A', 'B']);

  /* Dropped media joins the end of the tablet stack. */
  const png = await makePng(page);
  const p = await canvasPoint(page, 240, 224);
  await dispatchDrop(page, [{ name: 'tablet.png', type: 'image/png', buf: png }], p);
  await page.waitForFunction(() => state.els.length === 4 && assetsCache.length === 1, null, { timeout: 30000 });
  expect(await flow()).toEqual(['C', 'A', 'B', 'tablet']);
  expect(await flowDom()).toEqual(['C', 'A', 'B', 'tablet']);
  const imgId = await page.evaluate(() => state.els[3].id);

  await page.click('#vpGroup [data-vp="m"]');
  await expect.poll(() => layerNames(page)).toEqual(['A', 'B', 'C', 'Image']);
  expect(await page.evaluate(() => state.els.map((e) => e.zidx))).toEqual([1, 1, 1, 1]);

  await page.click('#vpGroup [data-vp="d"]');
  await expect.poll(() => layerNames(page)).toEqual(['Image', 'C', 'B', 'A']);
  expect(await page.evaluate(() => [...document.querySelectorAll('#canvas .cel')].map((n) => n.dataset.id))).toEqual([ids.A, ids.B, ids.C, imgId]);
  expect(errors).toEqual([]);
});

test('dragging a layer near the edge of a long list scrolls the list', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openStudio(page);
  await page.evaluate(() => {
    for (let i = 1; i <= 24; i++) addEl('p', { text: 'Row ' + i, name: 'Row ' + i });
  });
  await page.locator('.ptab[data-rpane="layers"]').click();
  await expect.poll(() => layerNames(page)).toHaveLength(24);
  const ids = await page.evaluate(() => ({ top: layerListOrder()[0].id, bottom: layerListOrder()[23].id }));
  const topRow = page.locator(`#layerList .layer[data-id="${ids.top}"]`);
  await topRow.scrollIntoViewIfNeeded();
  const a = await topRow.boundingBox();
  const paneBox = await page.locator('#pane-layers').boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2 + 12, { steps: 3 });
  await page.mouse.move(a.x + a.width / 2, paneBox.y + paneBox.height - 4, { steps: 10 });
  await page.waitForFunction(() => {
    const p = document.getElementById('pane-layers');
    return p.scrollTop >= p.scrollHeight - p.clientHeight - 1;
  }, null, { timeout: 10000 });
  const bottomRow = page.locator(`#layerList .layer[data-id="${ids.bottom}"]`);
  const b = await bottomRow.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height - 2, { steps: 4 });
  await page.mouse.up();
  await page.waitForTimeout(200);
  const names = await page.evaluate(() => layerListOrder().map((e) => e.name));
  expect(names[0]).toBe('Row 23');
  expect(names[names.length - 1]).toBe('Row 24');
  expect(errors).toEqual([]);
});

test('a large audio drop uses chunks and shows its progress in the Assets pane', async ({ page }) => {
  test.setTimeout(120000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openStudio(page);
  const wav = bigWav(Math.round(2 * 1024 * 1024 + 64 * 1024));
  const p = await canvasPoint(page, 320, 240);
  await dispatchDrop(page, [{ name: 'bigdrop.wav', type: 'audio/wav', buf: wav }], p);
  await expect(page.locator('.ptab[data-rpane="assets"]')).toHaveClass(/on/);
  await expect(page.locator('#assetProgress')).toBeVisible();
  await page.waitForFunction(() => state.els.length === 1 && assetsCache.length === 1 && assetsCache[0].chunked === true, null, { timeout: 60000 });
  await page.waitForFunction(() => {
    const e = state.els[0];
    return e && e.type === 'audio' && e.x === 320 && e.y === 240 && /^wfasset:/.test(e.src || '') && !!mediaUrls[e.src.slice(8)];
  }, null, { timeout: 30000 });
  const out = await page.evaluate(() => {
    const e = state.els[0];
    const a = assetsCache[0];
    return {
      type: e.type,
      x: e.x,
      y: e.y,
      src: e.src,
      text: e.text,
      audioType: e.audioType,
      name: a.name,
      chunked: !!a.chunked,
      chunks: a.chunks,
      chunkSize: a.chunkSize,
      blobs: Object.keys(mediaUrls).length
    };
  });
  expect(out).toMatchObject({ type: 'audio', x: 320, y: 240, name: 'bigdrop.wav', text: 'bigdrop', audioType: 'audio/wav', chunked: true, chunkSize: 8 * 1024 * 1024 });
  expect(out.src.startsWith('wfasset:')).toBe(true);
  expect(out.chunks).toBeGreaterThan(0);
  expect(out.blobs).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('dropping an image on the canvas adds it to the library and places it where it lands', async ({ page }) => {
  test.setTimeout(90000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openStudio(page);
  const png = await makePng(page);

  const p1 = await canvasPoint(page, 320, 240);
  await dispatchDrop(page, [{ name: 'landing.png', type: 'image/png', buf: png }], p1);
  await page.waitForFunction(() => state.els.length === 1 && assetsCache.length === 1, null, { timeout: 30000 });
  const first = await page.evaluate(() => {
    const e = state.els[0];
    const a = assetsCache[0];
    return {
      id: e.id,
      type: e.type,
      x: e.x,
      y: e.y,
      alt: e.alt,
      nobg: e.nobg,
      src: String(e.src || ''),
      sel: state.sel === e.id,
      asset: { name: a.name, type: a.type, hasData: String(a.data || '').startsWith('data:image/') },
      sheet: !!document.getElementById('wfImpSheet'),
      dialog: !!document.getElementById('wfMediaDialog'),
      img: !!document.querySelector(`#canvas .cel[data-id="${e.id}"] img`)
    };
  });
  expect(first.type).toBe('img');
  expect({ x: first.x, y: first.y }).toEqual({ x: 320, y: 240 });
  expect(first.nobg).toBe(true);
  expect(first.alt).toBe('landing');
  expect(first.src.startsWith('data:image/')).toBe(true);
  expect(first.sel).toBe(true);
  expect(first.asset).toEqual({ name: 'landing.png', type: 'image/png', hasData: true });
  expect(first.sheet).toBe(false);
  expect(first.dialog).toBe(false);
  expect(first.img).toBe(true);

  /* A second drop of the same picture reuses the library file and still adds a block. */
  const p2 = await canvasPoint(page, 560, 400);
  await dispatchDrop(page, [{ name: 'landing.png', type: 'image/png', buf: png }], p2);
  await page.waitForFunction(() => state.els.length === 2, null, { timeout: 30000 });
  const second = await page.evaluate(() => ({
    count: assetsCache.length,
    blocks: state.els.map((e) => ({ type: e.type, x: e.x, y: e.y, src: e.src }))
  }));
  expect(second.count).toBe(1);
  expect(second.blocks[1]).toMatchObject({ type: 'img', x: 560, y: 400, src: second.blocks[0].src });
  expect(errors).toEqual([]);
});

test('dropping video and audio files places media blocks at the drop points', async ({ page }) => {
  test.setTimeout(90000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openStudio(page);
  const clip = fs.readFileSync(path.join(FIX, 'clip.mp4'));
  const sound = fs.readFileSync(path.join(FIX, 'sound.mp3'));

  const pv = await canvasPoint(page, 200, 296);
  await dispatchDrop(page, [{ name: 'clip.mp4', type: 'video/mp4', buf: clip }], pv);
  await page.waitForFunction(() => state.els.length === 1 && assetsCache.length === 1 && String(state.els[0].src || '').startsWith('data:'), null, { timeout: 30000 });
  const video = await page.evaluate(() => {
    const e = state.els[0];
    const a = assetsCache[0];
    return {
      type: e.type,
      x: e.x,
      y: e.y,
      alt: e.alt,
      videoType: e.videoType,
      asset: { name: a.name, type: a.type, kind: assetKindOf(a) },
      dom: !!document.querySelector(`#canvas .cel[data-id="${e.id}"] video`)
    };
  });
  expect(video).toMatchObject({
    type: 'video',
    x: 200,
    y: 296,
    alt: 'clip',
    videoType: 'video/mp4',
    asset: { name: 'clip.mp4', type: 'video/mp4', kind: 'video' },
    dom: true
  });

  const pa = await canvasPoint(page, 400, 392);
  await dispatchDrop(page, [{ name: 'sound.mp3', type: 'audio/mpeg', buf: sound }], pa);
  await page.waitForFunction(() => state.els.length === 2 && assetsCache.length === 2 && String(state.els[1].src || '').startsWith('data:'), null, { timeout: 30000 });
  const audio = await page.evaluate(() => {
    const e = state.els[1];
    const a = assetsCache.find((x) => x.name === 'sound.mp3');
    return {
      type: e.type,
      x: e.x,
      y: e.y,
      text: e.text,
      audioType: e.audioType,
      asset: { name: a.name, type: a.type, kind: assetKindOf(a) },
      dom: !!document.querySelector(`#canvas .cel[data-id="${e.id}"] audio`),
      firstStill: state.els[0].type,
      dialog: !!document.getElementById('wfMediaDialog'),
      sheet: !!document.getElementById('wfImpSheet')
    };
  });
  expect(audio).toMatchObject({
    type: 'audio',
    x: 400,
    y: 392,
    text: 'sound',
    audioType: 'audio/mpeg',
    asset: { name: 'sound.mp3', type: 'audio/mpeg', kind: 'audio' },
    dom: true,
    firstStill: 'video',
    dialog: false,
    sheet: false
  });
  expect(errors).toEqual([]);
});

test('a dropped video that needs a format choice waits for the dialog and lands where it was dropped', async ({ page }) => {
  test.setTimeout(90000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openStudio(page);
  const mov = fs.readFileSync(path.join(FIX, 'clip.mov'));
  const dlg = page.locator('#wfMediaDialog');

  const p1 = await canvasPoint(page, 280, 280);
  await dispatchDrop(page, [{ name: 'clip.mov', type: 'video/quicktime', buf: mov }], p1);
  await expect(dlg).toBeVisible({ timeout: 15000 });
  expect(await page.evaluate(() => ({ els: state.els.length, assets: assetsCache.length }))).toEqual({ els: 0, assets: 0 });
  await dlg.getByRole('button', { name: 'Import anyway' }).click();
  await expect(dlg).toHaveCount(0);
  await page.waitForFunction(() => state.els.length === 1 && assetsCache.length === 1 && String(state.els[0].src || '').startsWith('data:'), null, { timeout: 30000 });
  const placed = await page.evaluate(() => {
    const e = state.els[0];
    const a = assetsCache[0];
    return { type: e.type, x: e.x, y: e.y, asset: a.name, assetType: a.type };
  });
  expect(placed).toEqual({ type: 'video', x: 280, y: 280, asset: 'clip.mov', assetType: 'video/quicktime' });

  /* Closing the format dialog leaves the canvas and library as they were. */
  const p2 = await canvasPoint(page, 320, 320);
  await dispatchDrop(page, [{ name: 'clip.mov', type: 'video/quicktime', buf: mov }], p2);
  await expect(dlg).toBeVisible({ timeout: 15000 });
  await page.keyboard.press('Escape');
  await expect(dlg).toHaveCount(0);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => ({ els: state.els.length, assets: assetsCache.length }))).toEqual({ els: 1, assets: 1 });
  expect(errors).toEqual([]);
});

test('several dropped files stagger from the drop point and other files are ignored', async ({ page }) => {
  test.setTimeout(90000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openStudio(page);
  const png = await makePng(page, '#2f5bea');
  const other = await makePng(page, '#e0532f');
  const clip = fs.readFileSync(path.join(FIX, 'clip.mp4'));

  const p = await canvasPoint(page, 240, 224);
  await dispatchDrop(page, [
    { name: 'one.png', type: 'image/png', buf: png },
    { name: 'clip.mp4', type: 'video/mp4', buf: clip }
  ], p);
  await page.waitForFunction(() => state.els.length === 2 && assetsCache.length === 2 && String(state.els[1].src || '').startsWith('data:'), null, { timeout: 30000 });
  const placed = await page.evaluate(() => state.els.map((e) => ({ type: e.type, alt: e.alt, x: e.x, y: e.y })));
  expect(placed).toEqual([
    { type: 'img', alt: 'one', x: 240, y: 224 },
    { type: 'video', alt: 'clip', x: 268, y: 252 }
  ]);

  /* Outside the canvas the block joins the end of the page at the usual margin. */
  await dispatchDrop(page, [{ name: 'edge.png', type: 'image/png', buf: other }], { clientX: 4, clientY: 4 }, 'body');
  await page.waitForFunction(() => state.els.length === 3 && assetsCache.length === 3, null, { timeout: 30000 });
  const edge = await page.evaluate(() => ({ x: state.els[2].x, y: state.els[2].y, type: state.els[2].type }));
  expect(edge.type).toBe('img');
  expect(edge.x).toBe(40);
  expect(edge.y).toBeGreaterThan(400);

  /* Files that are not pictures, video or audio do not become blocks. */
  const p2 = await canvasPoint(page, 320, 320);
  await dispatchDrop(page, [{ name: 'notes.txt', type: 'text/plain', buf: Buffer.from('just text') }], p2);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => ({ els: state.els.length, assets: assetsCache.length, sheet: !!document.getElementById('wfImpSheet') }))).toEqual({ els: 3, assets: 3, sheet: false });
  expect(errors).toEqual([]);
});
