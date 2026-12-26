const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;
const V_PATH = '/tmp/wf-chunk-video.mp4';
const A_PATH = '/tmp/wf-chunk-audio.mp3';
const V_SIZE = 26 * 1024 * 1024;
const A_SIZE = 9 * 1024 * 1024;
const FIX = path.join(__dirname, 'fixtures');
const CLIP = fs.readFileSync(path.join(FIX, 'clip.mp4'));
const FRAME = fs.readFileSync(path.join(FIX, 'sound.mp3'));

/* Grow the faststart MP4 fixture by extending its mdat box, so the header and
   metadata stay valid and the browser still opens the file. */
function bigMp4(size) {
  const buf = Buffer.alloc(size, 0);
  CLIP.copy(buf, 0);
  let o = 0;
  while (o + 8 <= CLIP.length) {
    const s = CLIP.readUInt32BE(o);
    const t = CLIP.toString('latin1', o + 4, o + 8);
    if (t === 'mdat') { buf.writeUInt32BE(size - o, o); break; }
    if (s < 8) break;
    o += s;
  }
  return buf;
}
/* Repeat the valid MP3 frames to reach a larger file size. */
function bigMp3(size) {
  return Buffer.concat(Array(Math.ceil(size / FRAME.length)).fill(FRAME)).subarray(0, size);
}

test.beforeAll(() => {
  fs.writeFileSync(V_PATH, bigMp4(V_SIZE));
  fs.writeFileSync(A_PATH, bigMp3(A_SIZE));
});

test.describe('Large video and audio in chunks', () => {
  test('imports in 8 MB chunks, inserts, survives a reload and exports a media folder', async ({ page }) => {
    test.setTimeout(180000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('crash', () => errors.push('PAGE CRASHED'));

    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });

    await page.locator('.ptab[data-rpane="assets"]').click();
    await expect(page.locator('#pane-assets')).toContainText('up to 1 GB each');
    await expect(page.locator('#pane-assets')).toContainText('8 MB chunks');

    await page.locator('#assetInput').setInputFiles([V_PATH, A_PATH]);
    await page.waitForFunction(() => assetsCache.length === 2 && assetsCache.every((a) => a.chunked), null, { timeout: 90000 });

    const assets = await page.evaluate(() => assetsCache.map((a) => ({
      id: a.id, name: a.name, size: a.size, chunked: !!a.chunked, chunks: a.chunks, hasData: !!a.data
    })));
    const vid = assets.find((a) => a.name === 'wf-chunk-video.mp4');
    const aud = assets.find((a) => a.name === 'wf-chunk-audio.mp3');
    expect(vid.chunked).toBe(true);
    expect(vid.hasData).toBe(false);
    expect(vid.chunks).toBe(4);
    expect(vid.size).toBe(V_SIZE);
    expect(aud.chunked).toBe(true);
    expect(aud.hasData).toBe(false);
    expect(aud.chunks).toBe(2);
    expect(aud.size).toBe(A_SIZE);

    const rows = await page.evaluate((id) => new Promise((resolve) => {
      const req = indexedDB.open('webforge.studio');
      req.onsuccess = () => {
        const d = req.result;
        const r = d.transaction('media', 'readonly').objectStore('media').getAll(IDBKeyRange.bound(id + ':', id + ':\uffff'));
        r.onsuccess = () => {
          d.close();
          resolve(r.result.map((x) => ({ id: x.id, size: x.size, stored: x.blob instanceof Blob || x.bytes instanceof ArrayBuffer })));
        };
      };
    }), vid.id);
    expect(rows.length).toBe(4);
    expect(rows.every((r) => r.stored && r.id.startsWith(vid.id + ':') && r.size > 0 && r.size <= 8 * 1024 * 1024)).toBe(true);
    expect(rows.reduce((n, r) => n + r.size, 0)).toBe(V_SIZE);

    await page.locator(`#libList [data-ains="${vid.id}"]`).click();
    await page.locator('.ptab[data-rpane="assets"]').click();
    await page.locator(`#libList [data-ains="${aud.id}"]`).click();
    await expect.poll(() => page.evaluate(() => state.els.map((e) => e.type))).toEqual(['video', 'audio']);

    const placed = await page.evaluate(() => {
      const v = document.querySelector('#canvas video source');
      const a = document.querySelector('#canvas audio source');
      return {
        els: state.els.map((e) => ({ type: e.type, src: e.src })),
        blobUrls: Object.keys(mediaUrls).length,
        video: v ? v.getAttribute('src') || '' : '',
        audio: a ? a.getAttribute('src') || '' : '',
        histBytes: hist.reduce((n, h) => n + h.length, 0),
        stored: Object.keys(localStorage).reduce((n, k) => n + k.length + (localStorage.getItem(k) || '').length, 0)
      };
    });
    expect(placed.els.find((e) => e.type === 'video').src).toBe('wfasset:' + vid.id);
    expect(placed.els.find((e) => e.type === 'audio').src).toBe('wfasset:' + aud.id);
    expect(placed.blobUrls).toBe(2);
    expect(placed.video.startsWith('blob:')).toBe(true);
    expect(placed.audio.startsWith('blob:')).toBe(true);
    const fieldNote = await page.evaluate(() => ({ mediaField: document.querySelector('#styleBody input[readonly]') ? document.querySelector('#styleBody input[readonly]').value.slice(0, 5) : '', note: document.querySelector('#styleBody').textContent }));
    expect(fieldNote.mediaField).toBe('blob:');
    expect(fieldNote.note).toContain('Stored in the library in 8 MB chunks');
    expect(placed.histBytes).toBeLessThan(200000);
    expect(placed.stored).toBeLessThan(2 * 1024 * 1024);

    await page.evaluate(() => save(true));
    await page.reload();
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(() => typeof state !== 'undefined' && state.els.length === 2, null, { timeout: 30000 });
    await expect.poll(() => page.evaluate(() => {
      const v = document.querySelector('#canvas video source');
      const a = document.querySelector('#canvas audio source');
      return {
        srcs: state.els.map((e) => e.src),
        video: !!(v && (v.getAttribute('src') || '').startsWith('blob:')),
        audio: !!(a && (a.getAttribute('src') || '').startsWith('blob:'))
      };
    })).toEqual({ srcs: ['wfasset:' + vid.id, 'wfasset:' + aud.id], video: true, audio: true });

    const exp = await page.evaluate(() => {
      const files = exportZipFiles();
      return {
        media: files.filter((f) => f.blobAsset).map((f) => ({ name: f.name, size: f.assetSize })),
        html: (files.find((f) => f.name === 'index.html') || {}).text || ''
      };
    });
    expect(exp.media.map((m) => m.name).sort()).toEqual(['media/wf-chunk-audio.mp3', 'media/wf-chunk-video.mp4']);
    expect(exp.media.find((m) => m.name === 'media/wf-chunk-video.mp4').size).toBe(V_SIZE);
    expect(exp.html).toContain('media/wf-chunk-video.mp4');
    expect(exp.html).toContain('media/wf-chunk-audio.mp3');
    expect(exp.html).not.toContain('wfasset:');

    const zip = await page.evaluate(async () => {
      const files = exportZipFiles();
      const blob = await zipBlob(files);
      const head = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
      return { size: blob.size, head: Array.from(head) };
    });
    expect(zip.head.slice(0, 2)).toEqual([0x50, 0x4b]);
    expect(zip.size).toBeGreaterThan(V_SIZE + A_SIZE);

    const single = await page.evaluate(async () => await prepareSingleHtml(buildHtml('export')));
    expect(single.html).toContain('media/wf-chunk-video.mp4');
    expect(single.html).toContain('data:audio/mpeg;base64,');
    expect(single.html).not.toContain('wfasset:');
    expect(single.note).toContain('ZIP');

    await page.evaluate(() => save(true));
    await page.locator('.ptab[data-rpane="page"]').click();
    await page.locator('#saveTplBtn').click();
    await page.locator('#m-confirm.open #confirmInput').fill('Chunk Template');
    await page.locator('#m-confirm.open #confirmYes').click();
    await expect(page.locator('#saveTip')).toContainText('Template saved');
    await page.goto('/store.html');
    await expect(page.locator('#mineGrid .mine-card')).toContainText('Chunk Template');
    await page.locator('#mineGrid .mine-card [data-mact="preview"]').click();
    await expect(page.locator('#detail.open')).toBeVisible();
    await expect.poll(() => page.evaluate(() => (document.querySelector('#dframe iframe') || {}).srcdoc || '')).toContain('blob:');
    expect(errors).toEqual([]);
  });

  test('keeps small audio inline and splits files over 2 MB, with a 1 GB video limit', async ({ page }) => {
    test.setTimeout(90000);
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });

    const limits = await page.evaluate(() => ({
      video: assetLimitOf({ name: 'a.mp4', type: 'video/mp4' }),
      audio: assetLimitOf({ name: 'a.mp3', type: 'audio/mpeg' }),
      image: assetLimitOf({ name: 'a.png', type: 'image/png' }),
      inline: MEDIA_INLINE_MAX,
      chunk: MEDIA_CHUNK_BYTES
    }));
    expect(limits).toEqual({
      video: 1024 * 1024 * 1024,
      audio: 1024 * 1024 * 1024,
      image: 25 * 1024 * 1024,
      inline: 2 * 1024 * 1024,
      chunk: 8 * 1024 * 1024
    });

    await page.locator('.ptab[data-rpane="assets"]').click();
    await page.locator('#assetInput').setInputFiles([
      { name: 'small.mp3', mimeType: 'audio/mpeg', buffer: bigMp3(1024 * 1024) },
      { name: 'medium.mp3', mimeType: 'audio/mpeg', buffer: bigMp3(3 * 1024 * 1024) }
    ]);
    await page.waitForFunction(() => assetsCache.length === 2, null, { timeout: 60000 });
    const list = await page.evaluate(() => assetsCache.map((a) => ({
      id: a.id, name: a.name, chunked: !!a.chunked, chunks: a.chunks || 0,
      inline: (a.data || '').startsWith('data:audio/mpeg;base64,')
    })));
    const small = list.find((a) => a.name === 'small.mp3');
    const medium = list.find((a) => a.name === 'medium.mp3');
    expect(small.chunked).toBe(false);
    expect(small.inline).toBe(true);
    expect(medium.chunked).toBe(true);
    expect(medium.chunks).toBe(1);
    expect(medium.inline).toBe(false);

    await page.locator('.ptab[data-rpane="assets"]').click();
    await page.locator(`#libList [data-ains="${small.id}"]`).click();
    const src = await page.evaluate(() => state.els[0].src);
    expect(src.startsWith('data:audio/mpeg;base64,')).toBe(true);
  });

  test('a reloaded site loads chunked media on every page and single-file export replaces asset links', async ({ page }) => {
    test.setTimeout(120000);
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });

    await page.locator('.ptab[data-rpane="assets"]').click();
    await page.locator('#assetInput').setInputFiles([
      { name: 'second-page.mp4', mimeType: 'video/mp4', buffer: bigMp4(3 * 1024 * 1024) }
    ]);
    await page.waitForFunction(() => assetsCache.length === 1 && assetsCache[0].chunked, null, { timeout: 60000 });
    const vidId = await page.evaluate(() => assetsCache[0].id);

    await page.locator(`#libList [data-ains="${vidId}"]`).click();
    const secondId = await page.evaluate(() => {
      const pg = newPage('Second', 'second', []);
      state.pages.push(pg);
      state.pageId = pg.id;
      renderPages();
      render();
      return pg.id;
    });
    await page.locator('.ptab[data-rpane="assets"]').click();
    await page.locator(`#libList [data-ains="${vidId}"]`).click();
    await expect.poll(() => page.evaluate(() => state.pages.find((p) => p.slug === 'second').els.length)).toBe(1);

    await page.evaluate(() => { state.pageId = state.pages[0].id; renderPages(); render(); return save(true); });
    await page.reload();
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(() => typeof state !== 'undefined' && state.pages.length === 2, null, { timeout: 30000 });

    const res = await page.evaluate(async () => {
      await reviewPage('second');
      const live = reviewHtml('second');
      const frame = document.getElementById('rvFrame').srcdoc;
      const out = await window.wfExportSingleHtml();
      return {
        live, frame,
        hasRef: out.html.includes('wfasset:'),
        hasBlob: out.html.includes('blob:'),
        htmlLen: out.html.length
      };
    });
    expect(res.live).toContain('blob:');
    expect(res.live).not.toContain('mov_bbb');
    expect(res.frame).toContain('blob:');
    expect(res.frame).not.toContain('mov_bbb');
    expect(res.hasRef).toBe(false);
    expect(res.hasBlob).toBe(false);
    expect(res.htmlLen).toBeGreaterThan(3 * 1024 * 1024);
  });
});
