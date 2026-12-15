const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages.length >= 1;

test.describe('Saving large projects and database errors', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/studio.html?new');
    await page.waitForFunction(READY, null, { timeout: 30000 });
    await page.waitForFunction(STUDIO, null, { timeout: 30000 });
  });

  test('a project with big pictures saves and survives a reload', async ({ page }) => {
    const out = await page.evaluate(async () => {
      const big = 'data:image/png;base64,' + 'A'.repeat(6000000);
      addEl('img', { src: big });
      save(true);
      await new Promise((r) => setTimeout(r, 600));
      const rows = await dbAll('projects');
      const row = rows.find((p) => p.id === activeProjectId);
      return {
        state: document.getElementById('saveState').textContent,
        draft: localStorage.getItem(STORE),
        inIdb: !!row && (row.pages[0].els || []).some((e) => e.src === big),
        store: storeMode
      };
    });
    expect(out.store).toBe('indexeddb');
    expect(out.state).toBe('Saved locally');
    expect(out.draft).toBeNull();
    expect(out.inIdb).toBe(true);

    await page.reload();
    await page.waitForFunction(READY, null, { timeout: 30000 });
    const after = await page.evaluate(() => ({
      blocks: state.els.length,
      big: state.els.some((e) => (e.src || '').length > 100000)
    }));
    expect(after.blocks).toBe(1);
    expect(after.big).toBe(true);
  });

  test('an edit made just before a reload is kept', async ({ page }) => {
    await page.evaluate(() => { addEl('h2', { text: 'Keep me' }); });
    await page.reload();
    await page.waitForFunction(READY, null, { timeout: 30000 });
    const texts = await page.evaluate(() => state.els.map((e) => e.text));
    expect(texts).toContain('Keep me');
  });

  test('one failed database write is marked and the next save retries', async ({ page }) => {
    const first = await page.evaluate(async () => {
      addEl('h2', { text: 'First' });
      save(true);
      await new Promise((r) => setTimeout(r, 350));
      const orig = dbWriteProjects;
      window.dbWriteProjects = () => Promise.reject(new Error('busy'));
      addEl('h2', { text: 'Second' });
      commit();
      save(true);
      await new Promise((r) => setTimeout(r, 350));
      window.dbWriteProjects = orig;
      return {
        store: storeMode,
        state: document.getElementById('saveState').textContent,
        toast: document.getElementById('toastMsg').textContent
      };
    });
    expect(first.store).toBe('indexeddb');
    expect(first.state).toBe('Retrying save');
    expect(first.toast).toContain('try again');

    const second = await page.evaluate(async () => {
      addEl('h2', { text: 'Third' });
      commit();
      save(true);
      await new Promise((r) => setTimeout(r, 600));
      const rows = await dbAll('projects');
      const row = rows.find((p) => p.id === activeProjectId);
      return {
        store: storeMode,
        texts: row.pages[0].els.map((e) => e.text),
        state: document.getElementById('saveState').textContent
      };
    });
    expect(second.store).toBe('indexeddb');
    expect(second.texts).toEqual(['First', 'Second', 'Third']);
    expect(second.state).toBe('Saved locally');
  });
});
