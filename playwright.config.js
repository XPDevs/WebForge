const fs = require('fs');
const { defineConfig } = require('@playwright/test');

/* This VM has no Chromium system libraries and no root access. A local
   environment under /tmp/pwenv can supply them. When it is present, point the
   browsers at it; otherwise the tests use the normal system libraries. */
if (fs.existsSync('/tmp/pwenv/lib')) {
  process.env.LD_LIBRARY_PATH = ['/tmp/pwenv/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  process.env.FONTCONFIG_FILE = '/tmp/pwenv/etc/fonts/fonts.conf';
  // The libraries are unpacked, not registered with the system package
  // manager, so skip the host check that reads the system library cache.
  process.env.PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS = '1';
  // WebKit on Linux uses Mesa and GStreamer. Point them at the unpacked files.
  process.env.LIBGL_ALWAYS_SOFTWARE = '1';
  process.env.EGL_PLATFORM = 'surfaceless';
  if (fs.existsSync('/tmp/pwenv/usr/lib/x86_64-linux-gnu/dri')) {
    process.env.LIBGL_DRIVERS_PATH = '/tmp/pwenv/usr/lib/x86_64-linux-gnu/dri';
  }
  if (fs.existsSync('/tmp/pwenv/usr/share/glvnd/egl_vendor.d/50_mesa.json')) {
    process.env.__EGL_VENDOR_LIBRARY_FILENAMES = '/tmp/pwenv/usr/share/glvnd/egl_vendor.d/50_mesa.json';
  }
  if (fs.existsSync('/tmp/pwenv/usr/lib/x86_64-linux-gnu/gstreamer-1.0')) {
    process.env.GST_PLUGIN_SYSTEM_PATH = '/tmp/pwenv/usr/lib/x86_64-linux-gnu/gstreamer-1.0';
  }
  // WebKit reads file MIME types from the shared MIME database.
  if (fs.existsSync('/tmp/pwenv/usr/share/mime/mime.cache')) {
    process.env.XDG_DATA_DIRS = ['/tmp/pwenv/usr/share', process.env.XDG_DATA_DIRS || '/usr/local/share:/usr/share'].join(':');
  }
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
    headless: true
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit' } }
  ],
  webServer: {
    command: `node tools/test-server.js ${PORT}`,
    url: `http://127.0.0.1:${PORT}/index.html`,
    reuseExistingServer: true,
    timeout: 120000
  }
});
