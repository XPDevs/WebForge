const fs = require('fs');
const { defineConfig } = require('@playwright/test');

/* This VM has no Chromium system libraries and no root access. A local
   conda environment can supply them. When it is present, point the browser
   at it; otherwise the tests use the normal system libraries. */
if (fs.existsSync('/tmp/pwenv/lib')) {
  process.env.LD_LIBRARY_PATH = ['/tmp/pwenv/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  process.env.FONTCONFIG_FILE = '/tmp/pwenv/etc/fonts/fonts.conf';
}

const PORT = Number(process.env.WF_TEST_PORT) || 3100;

module.exports = defineConfig({
  testDir: './tests',
  timeout: 60000,
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    browserName: 'chromium',
    headless: true
  },
  webServer: {
    command: `python3 -m http.server ${PORT} --bind 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}/index.html`,
    reuseExistingServer: true,
    timeout: 120000
  }
});
