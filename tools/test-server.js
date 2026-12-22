/* Static server for the Playwright tests.
   It serves the clean addresses from export/_redirects as the real hosts do, so a
   reload on /studio#/... finds studio.html without waiting for the service
   worker. Files with .html also load directly, because the tests use them. */
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const port = Number(process.argv[2]) || 3100;

const CLEAN = {
  '/': '/index.html',
  '/index': '/index.html',
  '/dashboard': '/dashboard.html',
  '/studio': '/studio.html',
  '/store': '/store.html',
  '/guide': '/guide.html',
  '/code-guide': '/code-guide.html',
  '/changelog': '/changelog.html',
  '/privacy': '/privacy.html',
  '/terms': '/terms.html',
  '/sitemap': '/sitemap.html'
};

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8'
};

function send(req, res, status, file, type) {
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Read failed');
      return;
    }
    res.writeHead(status, {
      'Content-Type': type,
      'Content-Length': data.length,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    res.end();
    return;
  }
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch (e) {
    res.writeHead(400);
    res.end();
    return;
  }
  let target = Object.prototype.hasOwnProperty.call(CLEAN, pathname) ? CLEAN[pathname] : pathname;
  if (target !== '/' && /\/$/.test(target)) target += 'index.html';
  let file = path.resolve(root, target.replace(/^\/+/, ''));
  if (file !== root && !file.startsWith(root + path.sep)) {
    res.writeHead(403);
    res.end();
    return;
  }
  fs.stat(file, (err, stat) => {
    if (!err && stat.isDirectory()) {
      file = path.join(file, 'index.html');
      send(req, res, 200, file, TYPES['.html']);
      return;
    }
    if (err || !stat.isFile()) {
      send(req, res, 404, path.join(root, '404.html'), TYPES['.html']);
      return;
    }
    send(req, res, 200, file, TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream');
  });
});

server.listen(port, '127.0.0.1');
