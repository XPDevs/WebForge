const fs = require('fs');
const { test, expect } = require('@playwright/test');
const { fixture, bigWav } = require('./media-fixtures');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;
const CHUNK_PATH = '/tmp/wf-format-chunk.wav';
const CHUNK_SIZE = Math.round(2.4 * 1024 * 1024);

test.beforeAll(() => {
  fs.writeFileSync(CHUNK_PATH, bigWav(CHUNK_SIZE));
});

async function openStudio(page) {
  await page.goto('/studio.html?new');
  await page.waitForFunction(READY, null, { timeout: 30000 });
  await page.waitForFunction(STUDIO, null, { timeout: 30000 });
  await page.locator('.ptab[data-rpane="assets"]').click();
}

async function heapUsed(client) {
  await client.send('HeapProfiler.collectGarbage');
  const res = await client.send('Performance.getMetrics');
  const hit = res.metrics.find((m) => m.name === 'JSHeapUsedSize');
  return hit ? hit.value : 0;
}

test.describe('Media format check and conversion', () => {
  test('supported video and audio import straight away with no format dialog', async ({ page }) => {
    test.setTimeout(60000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await openStudio(page);
    await page.locator('#assetInput').setInputFiles([fixture('clip.mp4'), fixture('sound.mp3'), fixture('voice.ogg')]);
    await page.waitForFunction(() => assetsCache.length === 3, null, { timeout: 30000 });
    const names = await page.evaluate(() => assetsCache.map((a) => ({ name: a.name, type: a.type })).sort((a, b) => a.name.localeCompare(b.name)));
    expect(names).toEqual([
      { name: 'clip.mp4', type: 'video/mp4' },
      { name: 'sound.mp3', type: 'audio/mpeg' },
      { name: 'voice.ogg', type: 'audio/ogg' }
    ]);
    await expect(page.locator('#wfMediaDialog')).toHaveCount(0);
    const markup = await page.evaluate(() => ({
      video: SD.elMarkup({ id: 'v1', type: 'video', x: 0, y: 0, w: 640, h: 'auto', src: 'clip.mp4' }),
      audio: SD.elMarkup({ id: 'a1', type: 'audio', x: 0, y: 0, w: 440, h: 'auto', src: 'sound.mp3', text: 'Track' })
    }));
    expect(markup.video).toContain('<video controls playsinline');
    expect(markup.video).toContain('<source src="clip.mp4">');
    expect(markup.video).not.toContain('type="video/mp4"');
    expect(markup.audio).toContain('<source src="sound.mp3">');
    expect(markup.audio).not.toContain('type="audio/mpeg"');
    expect(errors).toEqual([]);
  });

  /* broken.avi and broken.wma hold bytes that no browser can decode. A real
     AVI or WMA file plays in WebKit on Linux, so it takes the playable path. */
  test('an unsupported file is refused, the dialog lists the supported formats and can open the file picker', async ({ page }) => {
    test.setTimeout(60000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await openStudio(page);
    const dlg = page.locator('#wfMediaDialog');

    await page.locator('#assetInput').setInputFiles(fixture('broken.avi'));
    await expect(dlg).toBeVisible();
    await expect(dlg.locator('#wfMediaTitle')).toHaveText('This video format is not supported');
    await expect(dlg.locator('#wfMediaMsg')).toContainText('broken.avi cannot play in this browser, so it was not added to the library');
    for (const f of ['MP4', 'WebM', 'M4V']) await expect(dlg.locator('.mfmt')).toContainText(f);
    await expect(dlg.getByRole('button', { name: 'Choose another file' })).toBeVisible();
    await expect(dlg.getByRole('button', { name: /convert/i })).toHaveCount(0);
    await expect(dlg.getByRole('button', { name: 'Import anyway' })).toHaveCount(0);
    expect(await page.evaluate(() => assetsCache.length)).toBe(0);

    await page.keyboard.press('Escape');
    await expect(dlg).toHaveCount(0);
    await expect(page.locator('#assetProgress')).toContainText('No files were added');
    expect(await page.evaluate(() => assetsCache.length)).toBe(0);

    await page.locator('#assetInput').setInputFiles(fixture('broken.wma'));
    await expect(dlg).toBeVisible();
    await expect(dlg.locator('#wfMediaTitle')).toHaveText('This audio format is not supported');
    await expect(dlg.locator('#wfMediaMsg')).toContainText('broken.wma cannot play in this browser');
    for (const f of ['MP3', 'WAV', 'OGG', 'M4A', 'FLAC', 'WebM']) await expect(dlg.locator('.mfmt')).toContainText(f);
    await dlg.locator('.modal-f').getByRole('button', { name: 'Close' }).click();
    await expect(dlg).toHaveCount(0);
    expect(await page.evaluate(() => assetsCache.length)).toBe(0);

    await page.locator('#assetInput').setInputFiles(fixture('broken.avi'));
    await expect(dlg).toBeVisible();
    const chooserPromise = page.waitForEvent('filechooser');
    await dlg.getByRole('button', { name: 'Choose another file' }).click();
    const chooser = await chooserPromise;
    expect(chooser.isMultiple()).toBe(true);
    await chooser.setFiles(fixture('clip.mp4'));
    await expect(dlg).toHaveCount(0);
    await page.waitForFunction(() => assetsCache.length === 1 && assetsCache[0].name === 'clip.mp4', null, { timeout: 30000 });
    expect(errors).toEqual([]);
  });

  test('a playable MOV offers a conversion, can be imported as it is, and the converted file plays', async ({ page }) => {
    test.setTimeout(90000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await openStudio(page);
    const dlg = page.locator('#wfMediaDialog');

    await page.locator('#assetInput').setInputFiles(fixture('clip.mov'));
    await expect(dlg).toBeVisible();
    await expect(dlg.locator('#wfMediaMsg')).toContainText('clip.mov can play in this browser, but MOV files do not play on every device');
    for (const f of ['MP4', 'WebM', 'M4V']) await expect(dlg.locator('.mfmt')).toContainText(f);

    const can = await page.evaluate(() => WFMedia.canConvert('video'));
    if (!can) {
      await expect(dlg.locator('#wfMediaTitle')).toHaveText('This video format may not play everywhere');
      await expect(dlg.locator('#wfMediaMsg')).toContainText('This browser cannot convert video files, so import a supported format instead');
      await expect(dlg.getByRole('button', { name: /^Convert/ })).toHaveCount(0);
      await dlg.getByRole('button', { name: 'Import anyway' }).click();
      await expect(dlg).toHaveCount(0);
      await page.waitForFunction(() => assetsCache.length === 1 && assetsCache[0].name === 'clip.mov', null, { timeout: 30000 });
      const stored = await page.evaluate(() => ({ type: assetsCache[0].type, kind: assetKindOf(assetsCache[0]) }));
      expect(stored).toEqual({ type: 'video/quicktime', kind: 'video' });
      expect(errors).toEqual([]);
      return;
    }

    await expect(dlg.locator('#wfMediaTitle')).toHaveText('Convert this video?');
    const label = await page.evaluate(() => WFMedia.outputLabel('video'));
    expect(['WebM', 'MP4']).toContain(label);
    const out = label === 'MP4'
      ? { name: 'clip.mp4', type: 'video/mp4' }
      : { name: 'clip.webm', type: 'video/webm' };
    await expect(dlg.getByRole('button', { name: 'Convert to ' + label })).toBeVisible();

    await dlg.getByRole('button', { name: 'Import anyway' }).click();
    await expect(dlg).toHaveCount(0);
    await page.waitForFunction(() => assetsCache.length === 1 && assetsCache[0].name === 'clip.mov', null, { timeout: 30000 });
    const importAnyway = await page.evaluate(() => ({ type: assetsCache[0].type, kind: assetKindOf(assetsCache[0]) }));
    expect(importAnyway).toEqual({ type: 'video/quicktime', kind: 'video' });

    await page.locator('#assetInput').setInputFiles(fixture('clip.mov'));
    await expect(dlg).toBeVisible();
    await dlg.getByRole('button', { name: 'Convert to ' + label }).click();
    await expect(dlg.locator('#wfMediaTitle')).toContainText('Converting clip.mov');
    await expect(dlg).toHaveCount(0, { timeout: 40000 });
    await page.waitForFunction((n) => assetsCache.some((a) => a.name === n), out.name, { timeout: 30000 });
    const conv = await page.evaluate(async (name) => {
      const a = assetsCache.find((x) => x.name === name);
      const v = document.createElement('video');
      v.preload = 'metadata'; v.muted = true; v.src = a.data;
      document.body.appendChild(v);
      const played = await new Promise((resolve) => {
        const t = setTimeout(() => resolve({ ok: false }), 6000);
        v.onloadedmetadata = () => { clearTimeout(t); resolve({ ok: true, w: v.videoWidth, h: v.videoHeight }); };
        v.onerror = () => { clearTimeout(t); resolve({ ok: false, code: v.error && v.error.code }); };
      });
      v.remove();
      return { id: a.id, type: a.type, kind: assetKindOf(a), size: a.size, prefix: (a.data || '').slice(0, 32), played };
    }, out.name);
    expect(conv.type).toBe(out.type);
    expect(conv.kind).toBe('video');
    expect(conv.prefix.startsWith('data:' + out.type + ';base64,')).toBe(true);
    expect(conv.size).toBeGreaterThan(1000);
    expect(conv.played.ok).toBe(true);
    expect(conv.played.w).toBeGreaterThan(0);

    await page.locator('.ptab[data-rpane="assets"]').click();
    await page.locator(`#libList [data-ains="${conv.id}"]`).click();
    await expect.poll(() => page.evaluate(() => state.els.map((e) => e.type))).toEqual(['video']);
    const placed = await page.evaluate(() => state.els[0].src);
    expect(placed.startsWith('data:' + out.type + ';base64,')).toBe(true);
    expect(errors).toEqual([]);
  });

  test('a playable Opus file converts to a supported audio format in every browser', async ({ page, browserName }) => {
    test.setTimeout(90000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await openStudio(page);
    const dlg = page.locator('#wfMediaDialog');
    const label = browserName === 'webkit' ? 'WAV' : 'WebM';
    const outName = browserName === 'webkit' ? 'risky.wav' : 'risky.webm';
    const outType = browserName === 'webkit' ? 'audio/wav' : 'audio/webm';
    const prefix = 'data:' + outType + ';base64,';

    await page.locator('#assetInput').setInputFiles(fixture('risky.opus'));
    await expect(dlg).toBeVisible();
    await expect(dlg.locator('#wfMediaTitle')).toHaveText('Convert this audio?');
    await expect(dlg.locator('#wfMediaMsg')).toContainText('risky.opus can play in this browser, but OPUS files do not play on every device');
    for (const f of ['MP3', 'WAV', 'OGG', 'M4A', 'FLAC', 'WebM']) await expect(dlg.locator('.mfmt')).toContainText(f);
    expect(await page.evaluate(() => WFMedia.outputLabel('audio'))).toBe(label);
    await expect(dlg.getByRole('button', { name: 'Convert to ' + label })).toBeVisible();

    await dlg.getByRole('button', { name: 'Convert to ' + label }).click();
    await expect(dlg.locator('#wfMediaTitle')).toContainText('Converting risky.opus');
    await expect(dlg).toHaveCount(0, { timeout: 40000 });
    await page.waitForFunction((n) => assetsCache.some((a) => a.name === n), outName, { timeout: 30000 });
    const stored = await page.evaluate((n) => {
      const a = assetsCache.find((x) => x.name === n);
      return { id: a.id, names: assetsCache.map((x) => x.name), type: a.type, kind: assetKindOf(a), size: a.size, prefix: (a.data || '').slice(0, 32) };
    }, outName);
    expect(stored.names).toEqual([outName]);
    expect(stored.type).toBe(outType);
    expect(stored.kind).toBe('audio');
    expect(stored.size).toBeGreaterThan(2000);
    expect(stored.prefix.startsWith(prefix)).toBe(true);
    // The converted audio loads metadata in a player. Headless WebKit can
    // miss the first load of a data URL, so try a fresh player for a short
    // while before failing.
    const plays = await page.evaluate(async (n) => {
      const a = assetsCache.find((x) => x.name === n);
      const deadline = Date.now() + 25000;
      return new Promise((resolve) => {
        let tries = 0;
        function attempt() {
          tries++;
          const el = document.createElement('audio');
          el.preload = 'metadata'; el.muted = true; el.src = a.data;
          document.body.appendChild(el);
          let settled = false;
          const finish = (res) => {
            if (settled) return;
            settled = true;
            clearTimeout(t);
            el.onloadedmetadata = el.onerror = null;
            try { el.removeAttribute('src'); el.load(); el.remove(); } catch (e) {}
            if (res.ok || Date.now() >= deadline) { resolve(Object.assign({ tries }, res)); return; }
            setTimeout(attempt, 200);
          };
          const t = setTimeout(() => finish({ ok: false, code: 'timeout' }), 6000);
          el.onloadedmetadata = () => {
            clearTimeout(t);
            setTimeout(() => {
              if (el.error || el.readyState < 1) finish({ ok: false, code: el.error ? el.error.code : 'decode' });
              else finish({ ok: true });
            }, 250);
          };
          el.onerror = () => finish({ ok: false, code: el.error && el.error.code });
        }
        attempt();
      });
    }, outName);
    expect(plays.ok, JSON.stringify(plays)).toBe(true);

    await page.locator(`#libList [data-ains="${stored.id}"]`).click();
    await expect.poll(() => page.evaluate(() => state.els.map((e) => e.type))).toEqual(['audio']);
    const placed = await page.evaluate(() => state.els[0].src);
    expect(placed.startsWith(prefix)).toBe(true);
    expect(errors).toEqual([]);
  });

  test('chunked media plays on the canvas, in Preview and in Review, and the Preview bar label is readable', async ({ page }) => {
    test.setTimeout(90000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await openStudio(page);
    const dlg = page.locator('#wfMediaDialog');

    await page.locator('#assetInput').setInputFiles(CHUNK_PATH);
    await page.waitForFunction(() => assetsCache.length === 1 && assetsCache[0].chunked, null, { timeout: 60000 });
    await expect(dlg).toHaveCount(0);
    const clip = await page.evaluate(() => ({ id: assetsCache[0].id, name: assetsCache[0].name, type: assetsCache[0].type, size: assetsCache[0].size, chunks: assetsCache[0].chunks }));
    expect(clip.name).toBe('wf-format-chunk.wav');
    expect(clip.type).toBe('audio/wav');
    expect(clip.size).toBe(CHUNK_SIZE);
    expect(clip.chunks).toBe(1);
    await page.locator(`#libList [data-ains="${clip.id}"]`).click();
    await expect.poll(() => page.evaluate(() => state.els.map((e) => e.type))).toEqual(['audio']);
    await page.waitForFunction(() => Object.keys(mediaUrls).length === 1 && Object.values(mediaUrls)[0].startsWith('blob:'), null, { timeout: 30000 });

    const canvasState = await page.evaluate(async () => {
      const v = document.querySelector('#canvas audio');
      if (!v) return null;
      const content = v.closest('.cel-content');
      await new Promise((resolve) => {
        if (v.readyState >= 1) { resolve(); return; }
        const t = setTimeout(resolve, 8000);
        v.onloadedmetadata = () => { clearTimeout(t); resolve(); };
        v.onerror = () => { clearTimeout(t); resolve(); };
      });
      const md = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
      v.dispatchEvent(md);
      v.muted = true;
      let played = false;
      try {
        const started = v.play();
        await Promise.race([Promise.resolve(started).catch(() => {}), new Promise((r) => setTimeout(r, 2000))]);
        played = !v.paused || v.currentTime > 0 || v.ended;
        v.pause();
      } catch (e) {}
      const source = v.querySelector('source');
      return {
        ready: v.readyState, error: v.error ? v.error.code : 0,
        pointer: content ? getComputedStyle(content).pointerEvents : '',
        prevented: md.defaultPrevented, played,
        src: v.currentSrc.slice(0, 5), hasType: source ? source.hasAttribute('type') : false
      };
    });
    expect(canvasState).not.toBeNull();
    expect(canvasState.error).toBe(0);
    expect(canvasState.ready).toBeGreaterThanOrEqual(1);
    expect(canvasState.pointer).toBe('auto');
    expect(canvasState.prevented).toBe(false);
    expect(canvasState.played).toBe(true);
    expect(canvasState.src).toBe('blob:');
    expect(canvasState.hasType).toBe(false);

    await page.evaluate(() => {
      state.meta.script = "try{parent.document.title='Escaped by site script';parent.document.documentElement.setAttribute('data-wf-escape','1');}catch(e){}";
    });
    await page.locator('#previewBtn').click();
    await expect(page.locator('#preview')).toHaveClass(/open/);
    await expect(page.locator('#pvFrame')).toHaveAttribute('sandbox', /allow-scripts/);
    await expect(page.locator('#pvFrame')).not.toHaveAttribute('sandbox', /allow-same-origin/);
    expect(await page.evaluate(() => document.getElementById('pvFrame').getAttribute('srcdoc') || '')).toContain('Escaped by site script');
    const pvSafe = await page.evaluate(() => ({ escape: document.documentElement.hasAttribute('data-wf-escape'), title: document.title }));
    expect(pvSafe.escape).toBe(false);
    expect(pvSafe.title).not.toContain('Escaped by site script');
    const pvFrame = page.frameLocator('#pvFrame');
    await expect.poll(async () => pvFrame.locator('audio').evaluate((a) => (a && a.readyState >= 1 && !a.error ? 1 : 0)).catch(() => 0), { timeout: 15000 }).toBe(1);
    const pv = await pvFrame.locator('audio').evaluate((a) => {
      const source = a.querySelector('source');
      return { ready: a.readyState, error: a.error ? a.error.code : 0, src: a.currentSrc.slice(0, 5), hasType: source ? source.hasAttribute('type') : false };
    });
    const pvLabel = await page.evaluate(() => {
      const cs = getComputedStyle(document.getElementById('pvMeta'));
      return { color: cs.color, size: cs.fontSize };
    });
    expect(pv.error).toBe(0);
    expect(pv.ready).toBeGreaterThanOrEqual(1);
    expect(['blob:', 'data:']).toContain(pv.src);
    expect(pv.hasType).toBe(false);
    expect(pvLabel.color).toBe('rgb(174, 185, 201)');
    expect(pvLabel.size).toBe('10px');

    await page.locator('#pvClose').click();
    await expect(page.locator('#preview')).not.toHaveClass(/open/);
    expect(await page.evaluate(() => document.getElementById('pvFrame').getAttribute('srcdoc') || '')).toBe('');
    await page.waitForTimeout(200);

    await page.evaluate(() => openReview());
    await expect(page.locator('#review')).toHaveClass(/open/);
    await expect(page.locator('#rvFrame')).toHaveAttribute('sandbox', /allow-scripts/);
    await expect(page.locator('#rvFrame')).not.toHaveAttribute('sandbox', /allow-same-origin/);
    const rvFrame = page.frameLocator('#rvFrame');
    await expect.poll(async () => rvFrame.locator('audio').evaluate((a) => (a && a.readyState >= 1 && !a.error ? 1 : 0)).catch(() => 0), { timeout: 15000 }).toBe(1);
    const rv = await rvFrame.locator('audio').evaluate((a) => ({ ready: a.readyState, error: a.error ? a.error.code : 0, src: a.currentSrc.slice(0, 5) }));
    expect(rv.error).toBe(0);
    expect(rv.ready).toBeGreaterThanOrEqual(1);
    expect(['blob:', 'data:']).toContain(rv.src);
    expect(await page.evaluate(() => document.getElementById('rvFrame').getAttribute('srcdoc') || '')).toContain('Escaped by site script');
    const rvSafe = await page.evaluate(() => ({ escape: document.documentElement.hasAttribute('data-wf-escape'), title: document.title }));
    expect(rvSafe.escape).toBe(false);
    expect(rvSafe.title).not.toContain('Escaped by site script');
    await page.evaluate(() => closeReview());
    expect(errors).toEqual([]);
  });

  test('Preview and Review recover when the first blob URL in the frame fails to load', async ({ page }) => {
    test.setTimeout(120000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => {
      if (window === window.top) return;
      const real = URL.createObjectURL.bind(URL);
      window.__wfBlobCalls = 0;
      URL.createObjectURL = (obj) => {
        window.__wfBlobCalls++;
        return window.__wfBlobCalls === 1 ? 'blob:null/unloaded-media' : real(obj);
      };
    });
    await openStudio(page);
    await page.locator('#assetInput').setInputFiles(CHUNK_PATH);
    await page.waitForFunction(() => assetsCache.length === 1 && assetsCache[0].chunked, null, { timeout: 60000 });
    const id = await page.evaluate(() => assetsCache[0].id);
    await page.locator(`#libList [data-ains="${id}"]`).click();
    await page.waitForFunction(() => Object.keys(mediaUrls).length === 1, null, { timeout: 30000 });

    await page.locator('#previewBtn').click();
    await expect(page.locator('#preview')).toHaveClass(/open/);
    const pvFrame = page.frameLocator('#pvFrame');
    await expect.poll(async () => pvFrame.locator('audio').evaluate((a) => (a && a.readyState >= 1 && !a.error ? 1 : 0)).catch(() => 0), { timeout: 45000 }).toBe(1);
    expect(await pvFrame.locator('audio').evaluate(() => window.__wfBlobCalls)).toBeGreaterThanOrEqual(2);
    await page.locator('#pvClose').click();
    await expect(page.locator('#preview')).not.toHaveClass(/open/);

    await page.evaluate(() => openReview());
    await expect(page.locator('#review')).toHaveClass(/open/);
    const rvFrame = page.frameLocator('#rvFrame');
    await expect.poll(async () => rvFrame.locator('audio').evaluate((a) => (a && a.readyState >= 1 && !a.error ? 1 : 0)).catch(() => 0), { timeout: 45000 }).toBe(1);
    expect(await rvFrame.locator('audio').evaluate(() => window.__wfBlobCalls)).toBeGreaterThanOrEqual(2);
    await page.evaluate(() => closeReview());
    expect(errors).toEqual([]);
  });

  test('a failed conversion stays in the dialog, leaves the studio usable and adds nothing', async ({ page }) => {
    test.setTimeout(60000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await openStudio(page);
    test.skip(!(await page.evaluate(() => WFMedia.canConvert('video'))), 'This browser has no video converter to fail');
    const dlg = page.locator('#wfMediaDialog');
    await page.locator('#assetInput').setInputFiles(fixture('clip.mov'));
    await expect(dlg).toBeVisible();
    await page.evaluate(() => { WFMedia.convert = () => Promise.reject(new Error('Test conversion failed')); });
    await dlg.getByRole('button', { name: /^Convert to / }).click();
    await expect(dlg.locator('#wfMediaTitle')).toHaveText('The file could not be converted');
    await expect(dlg.locator('#wfMediaMsg')).toHaveText('Test conversion failed');
    for (const f of ['MP4', 'WebM', 'M4V']) await expect(dlg.locator('.mfmt')).toContainText(f);
    await expect(dlg.getByRole('button', { name: 'Choose another file' })).toBeVisible();
    await expect(dlg.getByRole('button', { name: 'Import anyway' })).toBeVisible();
    await dlg.locator('.modal-f').getByRole('button', { name: 'Close' }).click();
    await expect(dlg).toHaveCount(0);
    expect(await page.evaluate(() => assetsCache.length)).toBe(0);
    await expect(page.locator('#assetProgress')).toContainText('No files were added');
    await expect(page.locator('#assetInput')).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test('the format dialog keeps studio shortcuts out and focus inside', async ({ page }) => {
    test.setTimeout(60000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await openStudio(page);
    const before = await page.evaluate(() => state.els.length);
    const dlg = page.locator('#wfMediaDialog');

    await page.locator('#assetInput').setInputFiles(fixture('broken.avi'));
    await expect(dlg).toBeVisible();
    await expect(dlg.locator('.modal-f').getByRole('button', { name: 'Choose another file' })).toBeFocused();
    await page.keyboard.press('Delete');
    expect(await page.evaluate(() => state.els.length)).toBe(before);
    await page.keyboard.press('Control+k');
    await expect(page.locator('#palette')).not.toHaveClass(/open/);
    await page.keyboard.press('Tab');
    await expect(dlg.locator('.modal-f').getByRole('button', { name: 'Close' })).toBeFocused();
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!(document.activeElement && document.activeElement.closest('#wfMediaDialog')))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dlg).toHaveCount(0);
    await expect(page.locator('#assetProgress')).toContainText('No files were added');
    await expect(page.locator('#assetInput')).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test('a running conversion can be cancelled and imports nothing', async ({ page }) => {
    test.setTimeout(60000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await openStudio(page);
    test.skip(!(await page.evaluate(() => WFMedia.canConvert('video'))), 'This browser has no video recorder; the dialog offers no video conversion');
    const before = await page.evaluate(() => state.els.length);
    const dlg = page.locator('#wfMediaDialog');
    await page.evaluate(() => {
      window.__wfPending = 0;
      WFMedia.convert = (f, k, opts) => new Promise((resolve, reject) => {
        window.__wfPending++;
        const signal = opts && opts.signal;
        if (signal) signal.addEventListener('abort', () => {
          window.__wfPending--;
          const e = new Error('The conversion was cancelled.');
          e.name = 'AbortError';
          reject(e);
        });
      });
    });

    await page.locator('#assetInput').setInputFiles(fixture('clip.mov'));
    await expect(dlg).toBeVisible();
    await dlg.getByRole('button', { name: /^Convert to / }).click();
    await expect(dlg.locator('#wfMediaTitle')).toHaveText('Converting clip.mov');
    await expect(dlg.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await expect(dlg.locator('.mprog-txt')).toHaveText('0%');
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!(document.activeElement && document.activeElement.closest('#wfMediaDialog')))).toBe(true);
    await page.keyboard.press('Delete');
    expect(await page.evaluate(() => state.els.length)).toBe(before);
    await page.keyboard.press('Escape');
    await expect(dlg).toHaveCount(0);
    expect(await page.evaluate(() => window.__wfPending)).toBe(0);
    expect(await page.evaluate(() => assetsCache.length)).toBe(0);
    await expect(page.locator('#assetProgress')).toContainText('No files were added');

    await page.locator('#assetInput').setInputFiles(fixture('clip.mov'));
    await expect(dlg).toBeVisible();
    await dlg.getByRole('button', { name: /^Convert to / }).click();
    await dlg.getByRole('button', { name: 'Cancel' }).click();
    await expect(dlg).toHaveCount(0);
    expect(await page.evaluate(() => window.__wfPending)).toBe(0);
    expect(await page.evaluate(() => assetsCache.length)).toBe(0);
    await expect(page.locator('#assetInput')).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test('a WebKit style browser offers MP4 video conversion and records the canvas stream', async ({ page }) => {
    test.setTimeout(60000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => {
      window.__fakeMRInstalled = !window.MediaRecorder;
      if (window.MediaRecorder) return;
      window.__fakeInfo = null;
      function FakeMediaRecorder(stream, opts) {
        this.stream = stream;
        this.mimeType = (opts && opts.mimeType) || 'video/mp4';
        this.state = 'inactive';
        this.ondataavailable = null;
        this.onerror = null;
        this.onstop = null;
        window.__fakeInfo = {
          mime: this.mimeType,
          tracks: stream && stream.getTracks ? stream.getTracks().map((t) => t.kind) : [],
          started: false
        };
      }
      FakeMediaRecorder.isTypeSupported = function (mime) { return /^(video|audio)\/mp4/i.test(String(mime)); };
      FakeMediaRecorder.prototype.start = function () {
        this.state = 'recording';
        if (window.__fakeInfo) { window.__fakeInfo.mime = this.mimeType; window.__fakeInfo.started = true; }
      };
      FakeMediaRecorder.prototype.stop = function () {
        if (this.state === 'inactive') return;
        this.state = 'inactive';
        if (typeof this.onstop === 'function') this.onstop();
      };
      window.MediaRecorder = FakeMediaRecorder;
    });
    await openStudio(page);
    test.skip(!(await page.evaluate(() => window.__fakeMRInstalled)), 'A real MediaRecorder is present');
    const caps = await page.evaluate(() => ({ can: WFMedia.canConvert('video'), label: WFMedia.outputLabel('video') }));
    expect(caps).toEqual({ can: true, label: 'MP4' });
    const dlg = page.locator('#wfMediaDialog');
    await page.locator('#assetInput').setInputFiles(fixture('clip.mov'));
    await expect(dlg).toBeVisible();
    await expect(dlg.locator('#wfMediaTitle')).toHaveText('Convert this video?');
    await dlg.getByRole('button', { name: 'Convert to MP4' }).click();
    await expect(dlg.locator('#wfMediaTitle')).toContainText('Converting clip.mov');
    await page.waitForFunction(() => window.__fakeInfo && window.__fakeInfo.started, null, { timeout: 15000 });
    const info = await page.evaluate(() => window.__fakeInfo);
    expect(info.mime).toMatch(/^video\/mp4/);
    expect(info.tracks).toContain('video');
    await page.keyboard.press('Escape');
    await expect(dlg).toHaveCount(0);
    expect(await page.evaluate(() => assetsCache.length)).toBe(0);
    expect(errors).toEqual([]);
  });

  test('the studio JavaScript heap stays under 20 MB through audio and video conversions', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Heap measurement uses the Chromium DevTools protocol');
    test.setTimeout(90000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await openStudio(page);
    const client = await page.context().newCDPSession(page);
    await client.send('Performance.enable');
    await client.send('HeapProfiler.enable');
    const before = await heapUsed(client);
    expect(before).toBeGreaterThan(0);
    expect(before).toBeLessThan(20 * 1024 * 1024);

    await page.locator('#assetInput').setInputFiles(fixture('risky.opus'));
    const dlg = page.locator('#wfMediaDialog');
    await expect(dlg).toBeVisible();
    await dlg.getByRole('button', { name: /^Convert to / }).click();
    await expect(dlg).toHaveCount(0, { timeout: 40000 });
    await page.waitForFunction(() => assetsCache.length === 1, null, { timeout: 30000 });
    const after = await heapUsed(client);
    expect(after).toBeGreaterThan(0);
    expect(after).toBeLessThan(20 * 1024 * 1024);

    await page.locator('#assetInput').setInputFiles(fixture('clip.mov'));
    await expect(dlg).toBeVisible();
    await dlg.getByRole('button', { name: /^Convert to / }).click();
    await expect(dlg).toHaveCount(0, { timeout: 40000 });
    await page.waitForFunction(() => assetsCache.length === 2, null, { timeout: 30000 });
    const afterVideo = await heapUsed(client);
    expect(afterVideo).toBeGreaterThan(0);
    expect(afterVideo).toBeLessThan(20 * 1024 * 1024);
    expect(errors).toEqual([]);
  });
});
