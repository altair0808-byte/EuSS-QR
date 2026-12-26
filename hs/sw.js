// Service worker EuSS HS: нужен для установки как приложения и запуска без сети.
// Данные Supabase НЕ кэшируются — всегда только из сети.
const VER = 'euss-hs-v10';
const SHELL = [
  './', 'index.html', 'issue.html', 'journal.html', 'report.html', 'settings.html', 'track.html', 'stock.html', 'load.html', 'users.html', 'badges.html',
  'style.css', 'hs.css', 'config.js', 'num.js', 'theme.js', 'app.js', 'load-calc.js', 'excel.js', 'pics.js', 'stats.js', 'pivot.js', 'scanner.js', 'badge-share.js', 'xlsx-writer.js', 'errbar.js', 'pwa.js',
  'favicon.png', 'euss-logo.png', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(VER)
      .then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VER && k !== 'euss-hs-photos' && k.startsWith('euss-hs-'))   /* кэш прачечной не трогаем */.map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  // API и авторизация Supabase — всегда напрямую в сеть
  if (url.hostname.endsWith('supabase.co') || url.hostname.endsWith('supabase.in')) return;

  e.respondWith(
    fetch(req)
      .then(res => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(VER).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.match(req, { ignoreSearch: true }).then(hit => {
          if (hit) return hit;
          if (req.mode === 'navigate') return caches.match('index.html');
          return Response.error();
        })
      )
  );
});
