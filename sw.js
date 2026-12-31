/* WebForge Studio service worker, v47.
   Offline-first for the studio files, network-first for pages and updates.json.
   Clean navigation paths (/index, /dashboard, /studio, /store, /guide, /code-guide,
   /changelog, /privacy, /terms, /sitemap) resolve to the real .html files so the address bar
   never has to show the extension. */

const CACHE = 'webforge-v47';
const CORE = [
  './index.html',
  './dashboard.html',
  './studio.html',
  './js/studio-routes.js',
  './js/clean-urls.js',
  './store.html',
  './guide.html',
  './code-guide.html',
  './changelog.html',
  './privacy.html',
  './terms.html',
  './sitemap.html',
  './css/xpdevs.css',
  './css/site-footer.css',
  './css/guide.css',
  './js/guide.js',
  './404.html',
  './js/studio-data.js',
  './js/studio-fonts.js',
  './js/studio-content.js',
  './js/studio-templates.js',
  './js/studio-mytemplates.js',
  './js/studio-media.js',
  './js/studio-progress.js',
  './js/wf-zip-read.js',
  './js/studio-tabs.js',
  './js/studio-viewmemory.js',
  './js/studio-storage-guard.js',
  './js/dashboard-qol.js',
  './js/site-i18n.js',
  './js/site-controls.js',
  './css/site-controls.css',
  './js/studio-i18n.js',
  './js/wf-backend.js',
  './js/studio-more.js',
  './js/studio-tools.js',
  './js/studio-import.js',
  './js/studio-plus.js',
  './js/studio-pro.js',
  './js/studio-responsive.js',
  './js/studio-update.js',
  './js/studio-backup.js',
  './js/studio-codeconsole.js',
  './js/studio-phone.js',
  './css/fonts.css',
  './assets/fonts/inter.woff2',
  './assets/fonts/bricolage-grotesque.woff2',
  './assets/fonts/jetbrains-mono.woff2',
  './assets/fonts/plus-jakarta-sans.woff2',
  './assets/fonts/dm-sans.woff2',
  './assets/fonts/space-grotesk.woff2',
  './assets/fonts/playfair-display.woff2',
  './assets/fonts/lora.woff2',
  './assets/fonts/oswald.woff2',
  './assets/apple-touch-icon.png',
  './updates.json',
  './manifest.webmanifest',
  './assets/favicon.svg'
];

const CLEAN = {
  index: './index.html',
  dashboard: './dashboard.html',
  studio: './studio.html',
  store: './store.html',
  guide: './guide.html',
  'code-guide': './code-guide.html',
  changelog: './changelog.html',
  privacy: './privacy.html',
  terms: './terms.html',
  sitemap: './sitemap.html'
};

function cachePut(request, response) {
  if (!response || !response.ok) return;
  const copy = response.clone();
  caches.open(CACHE).then(cache => cache.put(request, copy)).catch(() => {});
}

function cleanTarget(url) {
  const scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin) return null;
  const path = url.pathname.replace(/\/+$/, '');
  const scopePath = scope.pathname.replace(/\/+$/, '');
  if (path === scopePath || path === '') return CLEAN.index;
  /* Only the scope root or one segment below it is a clean page address.
     Deeper paths must fall through to the normal 404 handling. */
  if (scopePath && path.indexOf(scopePath + '/') !== 0) return null;
  const rest = scopePath ? path.slice(scopePath.length + 1) : path.replace(/^\/+/, '');
  if (!rest || rest.indexOf('/') !== -1) return null;
  const name = rest.replace(/\.html?$/i, '');
  return Object.prototype.hasOwnProperty.call(CLEAN, name) ? CLEAN[name] : null;
}

function offlineNavigation(request, target, notFound) {
  return caches.match(target || request)
    .then(hit => hit || (notFound ? custom404() : null))
    .then(hit => hit || new Response(
      '<!doctype html><meta charset="utf-8"><title>Offline</title><p style="font:16px system-ui;padding:40px">This page is not available offline.</p>',
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    ));
}

function custom404() {
  return caches.match('./404.html').then(hit => {
    if (!hit) return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain' } });
    return hit.text().then(body => new Response(body, {
      status: 404,
      headers: { 'Content-Type': 'text/html; charset=utf-8' }
    }));
  });
}

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => Promise.all(
      CORE.map(url => fetch(url, { cache: 'reload' })
        .then(response => response.ok ? cache.put(url, response) : null)
        .catch(() => null))
    )).catch(() => {})
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE && key.indexOf('webforge-') === 0).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

/* The update dialog asks a waiting worker to take over immediately. */
self.addEventListener('message', event => {
  const data = event.data || {};
  if (data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  let url;
  try { url = new URL(request.url); } catch (error) { return; }
  if (url.origin !== location.origin) return;

  const isManifest = /\/updates\.json$/.test(url.pathname);
  const isNavigation = request.mode === 'navigate' ||
    (request.headers.get('accept') || '').includes('text/html');

  if (isManifest) {
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then(response => {
          cachePut('./updates.json', response);
          return response;
        })
        .catch(() => offlineNavigation(request, './updates.json', false))
    );
    return;
  }

  if (isNavigation) {
    const target = cleanTarget(url);
    const targetUrl = target ? new URL(target, self.registration.scope).href : null;

    event.respondWith(
      fetch(targetUrl || request, target ? { cache: 'no-store' } : undefined)
        .then(response => {
          if (response.ok) {
            cachePut(target || request, response);
            return response;
          }
          if (response.status === 404 && !target) return custom404();
          if (response.status === 404 && target) throw new Error('Missing clean page');
          return response;
        })
        .catch(() => offlineNavigation(request, target, true))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(hit => hit || fetch(request).then(response => {
      cachePut(request, response);
      return response;
    }))
  );
});
