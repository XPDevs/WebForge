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
      window.__wfMsgs = [];
      const origToast = window.toast;
      window.toast = (m) => { window.__wfMsgs.push(String(m)); return origToast(m); };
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
        toast: window.__wfMsgs.join(' | '),
        toastEl: !!document.getElementById('toast')
      };
    });
    expect(first.store).toBe('indexeddb');
    expect(first.state).toBe('Retrying save');
    expect(first.toast).toContain('try again');
    expect(first.toastEl).toBe(false);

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

  test('a component or asset write that keeps failing warns once and stops retrying', async ({ page }) => {
    const start = await page.evaluate(async () => {
      addEl('h2', { text: 'Retry cap' });
      commit();
      save(true);
      await new Promise((r) => setTimeout(r, 350));
      window.__libCalls = 0;
      window.__libWarns = 0;
      window.__lastNotice = '';
      const origPut = window.dbPut;
      const origToast = window.toast;
      window.__origDbPut = origPut;
      window.__origToast = origToast;
      window.dbPut = (store, value) => {
        if (store === 'components' || store === 'assets') { window.__libCalls++; return Promise.reject(new Error('disk is broken')); }
        return origPut(store, value);
      };
      window.toast = (m) => { if (/Retrying has stopped/.test(m)) window.__libWarns++; window.__lastNotice = String(m); return origToast(m); };
      persistComponent({ id: 'c-broken', name: 'Broken', el: { type: 'h2', text: 'Broken', w: 300, x: 0, y: 0, zidx: 1 }, created: Date.now() });
      persistAsset({ id: 'a-broken', name: 'Broken picture', kind: 'image', src: 'data:image/png;base64,AA==', created: Date.now() });
      return { store: storeMode };
    });
    expect(start.store).toBe('indexeddb');

    const during = await page.evaluate(async () => {
      await new Promise((r) => setTimeout(r, 1500));
      return { calls: window.__libCalls, warns: window.__libWarns, toast: window.__lastNotice, pending: libPending.length, toastEl: !!document.getElementById('toast') };
    });
    // Both writes failed once, then the first retry failed. The studio is still trying at this point.
    expect(during.calls).toBe(3);
    expect(during.warns).toBe(0);
    expect(during.pending).toBe(2);
    expect(during.toastEl).toBe(false);

    const after = await page.evaluate(async () => {
      await new Promise((r) => setTimeout(r, 4200));
      const settled = { calls: window.__libCalls, warns: window.__libWarns, toast: window.__lastNotice, pending: libPending.length, timer: libRetryTimer, warned: libWarned };
      await new Promise((r) => setTimeout(r, 1600));
      settled.callsLater = window.__libCalls;
      settled.warnsLater = window.__libWarns;
      return settled;
    });
    // Initial try (2 rows, 2 calls) plus three retry rounds (1 call each before it stops) = 5 calls, then it stops.
    expect(after.calls).toBe(5);
    expect(after.callsLater).toBe(5);
    expect(after.warns).toBe(1);
    expect(after.warnsLater).toBe(1);
    expect(after.pending).toBe(0);
    expect(after.timer).toBe(0);
    expect(after.warned).toBe(true);
    expect(after.toast).toContain('Retrying has stopped');
    expect(after.toast).toContain('Export the project');

    // A new write after the warning starts fresh and saves when the database works again.
    const fresh = await page.evaluate(async () => {
      window.dbPut = window.__origDbPut;
      window.toast = window.__origToast;
      persistComponent({ id: 'c-fresh', name: 'Fresh', el: { type: 'h2', text: 'Fresh', w: 300, x: 0, y: 0, zidx: 1 }, created: Date.now() });
      await new Promise((r) => setTimeout(r, 500));
      const rows = await dbAll('components');
      return { saved: rows.some((c) => c.id === 'c-fresh'), pending: libPending.length };
    });
    expect(fresh.saved).toBe(true);
    expect(fresh.pending).toBe(0);
  });
});
