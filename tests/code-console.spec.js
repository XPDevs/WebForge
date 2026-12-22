const { test, expect } = require('@playwright/test');

const READY = () => window.__wfReady === true;
const STUDIO = () => typeof state !== 'undefined' && state.pages && state.pages.length >= 1;

async function boot(page, path = '/studio.html') {
  await page.goto(path);
  await page.waitForFunction(READY, null, { timeout: 30000 });
  await page.waitForFunction(STUDIO, null, { timeout: 30000 });
}

async function openCode(page, path = '/studio.html') {
  await boot(page, path);
  if (!(await page.locator('#codeView').isVisible())) {
    await page.locator('#modeSwitch [data-workmode="code"]').click();
  }
  await expect(page.locator('#codeView')).toBeVisible();
}

async function openFile(page, name) {
  await page.locator(`#cbFileList [data-cb-open="${name}"]`).click();
  await expect(page.locator('#cbFileName')).toHaveText(name);
}

async function confirmInput(page, value) {
  await expect(page.locator('#m-confirm.open')).toBeVisible();
  await page.locator('#confirmInput').fill(value);
  await page.locator('#confirmYes').click();
}

test.describe('Code builder console and formatter', () => {
  test('shows a runtime error from script.js, jumps to its line and clears after a fix', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await openCode(page, '/studio.html?new&mode=code');
    await expect(page.locator('#cbConsole')).toBeVisible();
    await expect(page.locator('#cbConsoleList')).toContainText('No errors');
    await expect(page.locator('#cbConsoleCount')).toHaveText('0 issues');

    await openFile(page, 'script.js');
    await page.locator('#cbInput').fill("// runs in the preview\nthrow new Error('Boom from preview');\n");
    await page.locator('#cbReload').click();

    const list = page.locator('#cbConsoleList');
    await expect(list).toContainText('Boom from preview');
    await expect(page.locator('#cbConsoleCount')).toHaveText('1 issue');
    const row = list.locator('.cbConsole-row').first();
    await expect(row).toContainText('Error');
    await expect(row).toContainText('script.js line 2');

    await row.click();
    await expect(page.locator('#cbFileName')).toHaveText('script.js');
    await expect(page.locator('#cbInput')).toBeFocused();
    await expect.poll(() => page.evaluate(() => {
      const input = document.getElementById('cbInput');
      return input.value.slice(0, input.selectionStart).split('\n').length;
    })).toBe(2);
    const caret = await page.evaluate(() => ({
      line: document.getElementById('cbInput').value.slice(0, document.getElementById('cbInput').selectionStart).split('\n').length,
      pos: document.getElementById('cbPos').textContent
    }));
    expect(caret.line).toBe(2);
    expect(caret.pos).toContain('Ln 2');

    await page.locator('#cbInput').fill('window.__consoleFix = true;\n');
    await page.locator('#cbReload').click();
    await expect(list).not.toContainText('Boom from preview');
    await expect(list).toContainText('No errors');
    await expect(page.locator('#cbConsoleCount')).toHaveText('0 issues');
    expect(errors.filter((message) => !/Boom from preview/.test(message))).toEqual([]);
  });

  test('reports a missing stylesheet and opens the file that references it', async ({ page }) => {
    await openCode(page, '/studio.html?new&mode=code');
    await openFile(page, 'index.html');
    await page.locator('#cbInput').fill([
      '<!DOCTYPE html>',
      '<html lang="en">',
      '<head>',
      '  <link rel="stylesheet" href="missing.css">',
      '</head>',
      '<body>',
      '  <h1>Missing style</h1>',
      '</body>',
      '</html>',
      ''
    ].join('\n'));
    await page.locator('#cbReload').click();

    const list = page.locator('#cbConsoleList');
    await expect(list).toContainText('missing.css');
    const row = list.locator('.cbConsole-row').first();
    await expect(row).toContainText('Request');
    await expect(row).toContainText('index.html line 4');

    await row.click();
    await expect(page.locator('#cbFileName')).toHaveText('index.html');
    await expect(page.locator('#cbInput')).toBeFocused();
    const caret = await page.evaluate(() => {
      const input = document.getElementById('cbInput');
      return { line: input.value.slice(0, input.selectionStart).split('\n').length, focused: document.activeElement === input };
    });
    expect(caret.line).toBe(4);
    expect(caret.focused).toBe(true);
  });

  test('formats HTML, CSS, JS and JSON, keeps content safe and is idempotent', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await openCode(page, '/studio.html?new&mode=code');

    await openFile(page, 'index.html');
    await page.locator('#cbInput').fill('<!DOCTYPE html><html><head><style>body{color:red}</style></head><body><div><p>Hello</p><p>World</p></div><script>var x = 1 < 2;</script></body></html>');
    await page.locator('#cbFormat').click();
    const html = await page.locator('#cbInput').inputValue();
    expect(html).toBe([
      '<!DOCTYPE html>',
      '<html>',
      '  <head>',
      '    <style>body{color:red}</style>',
      '  </head>',
      '  <body>',
      '    <div>',
      '      <p>Hello</p>',
      '      <p>World</p>',
      '    </div>',
      '    <script>var x = 1 < 2;</script>',
      '  </body>',
      '</html>',
      ''
    ].join('\n'));
    await page.locator('#cbFormat').click();
    await expect(page.locator('#cbInput')).toHaveValue(html);

    await openFile(page, 'styles.css');
    await page.locator('#cbInput').fill('body{color:red;background:blue}@media (max-width:600px){.a{margin:0;padding:2px}}');
    await page.locator('#cbFormat').click();
    const css = await page.locator('#cbInput').inputValue();
    expect(css).toBe('body {\n  color:red;\n  background:blue;\n}\n@media (max-width:600px) {\n  .a {\n    margin:0;\n    padding:2px;\n  }\n}\n');
    await page.locator('#cbFormat').click();
    await expect(page.locator('#cbInput')).toHaveValue(css);

    await openFile(page, 'script.js');
    await page.locator('#cbInput').fill('function a() {\nif (x) {\ny = 1;\n}\n}');
    await page.locator('#cbFormat').click();
    const js = await page.locator('#cbInput').inputValue();
    expect(js).toBe('function a() {\n  if (x) {\n    y = 1;\n  }\n}\n');
    await page.locator('#cbFormat').click();
    await expect(page.locator('#cbInput')).toHaveValue(js);

    await page.locator('#cbAddFile').click();
    await confirmInput(page, 'data.json');
    await expect(page.locator('#cbFileName')).toHaveText('data.json');
    await page.locator('#cbInput').fill('{bad');
    await page.locator('#cbFormat').click();
    await expect(page.locator('#cbInput')).toHaveValue('{bad');
    await page.locator('#cbInput').fill('{"a":1,"b":[1,2]}');
    await page.locator('#cbFormat').click();
    await expect(page.locator('#cbInput')).toHaveValue('{\n  "a": 1,\n  "b": [\n    1,\n    2\n  ]\n}\n');

    // The preview still runs normal code after formatting.
    await openFile(page, 'index.html');
    await page.locator('#cbReload').click();
    await expect(page.frameLocator('#cbFrame').locator('p').first()).toHaveText('Hello');
    expect(errors).toEqual([]);
  });
});
