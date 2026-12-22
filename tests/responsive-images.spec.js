const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;

async function boot(page) {
  await page.goto('/studio.html?new');
  await page.waitForFunction(READY, null, { timeout: 30000 });
  await page.waitForFunction(STUDIO, null, { timeout: 30000 });
}

test.describe('Responsive image sets', () => {
  test('an uploaded photo keeps two or three smaller copies', async ({ page }) => {
    await boot(page);
    const out = await page.evaluate(async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1400;
      canvas.height = 900;
      const ctx = canvas.getContext('2d');
      const pixels = ctx.createImageData(1400, 900);
      let seed = 7;
      for (let i = 0; i < pixels.data.length; i += 4) {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        pixels.data[i] = seed & 255;
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        pixels.data[i + 1] = seed & 255;
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        pixels.data[i + 2] = seed & 255;
        pixels.data[i + 3] = 255;
      }
      ctx.putImageData(pixels, 0, 0);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      const file = new File([blob], 'noise photo.png', { type: 'image/png' });
      const opt = await optimiseImage(file);
      return {
        type: opt.type,
        w: opt.w,
        h: opt.h,
        mainSize: opt.size,
        variants: opt.variants.map((v) => ({ w: v.w, h: v.h, size: v.size, type: v.type, data: /^data:image\//.test(v.data) }))
      };
    });

    expect(out.type).toBe('image/webp');
    expect(out.w).toBe(1400);
    expect(out.h).toBe(900);
    expect(out.variants.length).toBeGreaterThanOrEqual(2);
    expect(out.variants.length).toBeLessThanOrEqual(3);
    for (const v of out.variants) {
      expect(v.w).toBeLessThan(out.w);
      expect(Math.abs(v.h - Math.round(out.h * v.w / out.w))).toBeLessThanOrEqual(1);
      expect(v.size).toBeGreaterThan(0);
      expect(v.data).toBe(true);
    }
  });

  test('ZIP export writes image files and adds srcset and sizes', async ({ page }) => {
    await boot(page);
    const out = await page.evaluate(async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1400;
      canvas.height = 900;
      const ctx = canvas.getContext('2d');
      const pixels = ctx.createImageData(1400, 900);
      let seed = 11;
      for (let i = 0; i < pixels.data.length; i += 4) {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        pixels.data[i] = seed & 255;
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        pixels.data[i + 1] = seed & 255;
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        pixels.data[i + 2] = seed & 255;
        pixels.data[i + 3] = 255;
      }
      ctx.putImageData(pixels, 0, 0);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      const opt = await optimiseImage(new File([blob], 'noise photo.png', { type: 'image/png' }));
      persistAsset({
        id: 'a-img-test', name: opt.name, type: opt.type, size: opt.size, data: opt.data,
        hash: hashStr(opt.data), w: opt.w, h: opt.h, variants: opt.variants, created: Date.now()
      });
      addEl('img', { src: opt.data, alt: 'Noise photo' });
      save(true);
      const files = exportZipFiles();
      const html = files.find((f) => f.name === 'index.html').text;
      const images = files.filter((f) => /^images\//.test(f.name));
      const zip = zipStore(files);
      const singleBox = document.getElementById('optSingle');
      singleBox.checked = true;
      let single;
      try {
        const sfiles = exportZipFiles();
        single = {
          names: sfiles.map((f) => f.name),
          html: sfiles.find((f) => f.name === 'index.html').text
        };
      } finally { singleBox.checked = false; }
      const splitBox = document.getElementById('optSplit');
      splitBox.checked = true;
      let split;
      try {
        const pf = exportZipFiles();
        split = {
          names: pf.map((f) => f.name),
          html: pf.find((f) => f.name === 'index.html').text
        };
      } finally { splitBox.checked = false; }
      return {
        html,
        images: images.map((f) => ({ name: f.name, size: f.bytes.length, isBytes: f.bytes instanceof Uint8Array })),
        zipOk: zip instanceof Uint8Array && zip[0] === 0x50 && zip[1] === 0x4b,
        single,
        split
      };
    });

    expect(out.images.length).toBe(4);
    for (const f of out.images) {
      expect(f.name).toMatch(/^images\/noise-photo-\d+\.webp$/);
      expect(f.isBytes).toBe(true);
      expect(f.size).toBeGreaterThan(1000);
    }
    expect(out.images.map((f) => f.name)).toContain('images/noise-photo-400.webp');
    expect(out.images.map((f) => f.name)).toContain('images/noise-photo-800.webp');
    expect(out.images.map((f) => f.name)).toContain('images/noise-photo-1400.webp');
    expect(out.html).not.toContain('src="data:image/');
    expect(out.html).toMatch(/<img[^>]*src="images\/noise-photo-1400\.webp"/);
    expect(out.html).toMatch(/srcset="images\/noise-photo-400\.webp 400w, images\/noise-photo-800\.webp 800w, images\/noise-photo-1200\.webp 1200w, images\/noise-photo-1400\.webp 1400w"/);
    expect(out.html).toContain('sizes="(max-width: 640px) 100vw, 800px"');
    expect(out.html).toContain('alt="Noise photo"');
    expect(out.zipOk).toBe(true);

    expect(out.single.names.some((n) => /^images\//.test(n))).toBe(false);
    expect(out.single.html).toContain('src="data:image/webp;base64,');
    expect(out.single.html).not.toContain('srcset=');

    expect(out.split.names).toContain('styles.css');
    expect(out.split.names).toContain('images/noise-photo-400.webp');
    expect(out.split.html).toContain('src="images/noise-photo-1400.webp"');
    expect(out.split.html).toContain('srcset="images/noise-photo-400.webp 400w');
  });

  test('export preview lists the image files', async ({ page }) => {
    await boot(page);
    await page.evaluate(async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 900;
      canvas.height = 600;
      const ctx = canvas.getContext('2d');
      const pixels = ctx.createImageData(900, 600);
      let seed = 23;
      for (let i = 0; i < pixels.data.length; i += 4) {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        pixels.data[i] = seed & 255;
        pixels.data[i + 1] = (seed >> 8) & 255;
        pixels.data[i + 2] = (seed * 7) & 255;
        pixels.data[i + 3] = 255;
      }
      ctx.putImageData(pixels, 0, 0);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      const opt = await optimiseImage(new File([blob], 'map.png', { type: 'image/png' }));
      persistAsset({
        id: 'a-img-map', name: opt.name, type: opt.type, size: opt.size, data: opt.data,
        hash: hashStr(opt.data), w: opt.w, h: opt.h, variants: opt.variants, created: Date.now()
      });
      addEl('img', { src: opt.data, alt: 'Map' });
      refreshExportPreview();
    });
    const preview = await page.locator('#zipPrev').textContent();
    expect(preview).toContain('images/map-400.webp');
    expect(preview).toContain('images/map-800.webp');
    expect(preview).toMatch(/images\/map-900\.(webp|png|jpg)/);
  });
});
