const CACHE_NAME = 'absenin-shell-v120'
const SHELL = ['./', './index.html', './styles.css', './ui-3.css', './app.js', './dashboard-siswa.html', './dashboard-pengurus.html', './dashboard-sekretaris.html', './robotik.html', './verifikasi.html', './tambah-anggota.html', './tambah-anggota.js', './profil.js', './onboarding.js', './auth-ui.js', './push.js', './settings.js', './pwchange.js', './pwpolicy.js', './peta.js', './qr.js', './firebase.js', './manifest.webmanifest'];
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', event => {
  if (event.request.url.includes('/downloads/')) return;
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(event.request).then(response => { const copy = response.clone(); caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy)); return response; }).catch(() => caches.match(event.request).then(c => c || caches.match('./index.html'))));
});
/*PUSH-PARSE*/
function parsePush(raw) {
  let p = {};
  try { p = raw ? JSON.parse(raw) : {}; } catch { p = { body: String(raw || '') }; }
  const d = { ...p, ...(p.notification || {}), ...(p.data || {}) };
  const url = typeof d.url === 'string' && /^(\.\/)?[a-z-]+\.html(#[a-z]+)?$/.test(d.url) ? d.url : './dashboard-siswa.html';
  return { title: String(d.title || 'AbsenIn').slice(0, 80), body: String(d.body || 'Buka AbsenIn untuk melihat detailnya.').slice(0, 200), url, tag: String(d.tag || 'absenin-update') };
}
/*PUSH-PARSE-END*/
self.addEventListener('push', event => {
  const data = parsePush(event.data ? event.data.text() : '');
  event.waitUntil(self.registration.showNotification(data.title, { body: data.body, icon: './icon-192.png', badge: './badge-96.png', data: { url: data.url }, tag: data.tag }));
});
self.addEventListener('notificationclick', event => { event.notification.close(); event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clients => { const url = event.notification.data?.url || './dashboard-siswa.html'; for (const client of clients) if ('focus' in client) { client.navigate(url); return client.focus(); } return self.clients.openWindow(url); })); });
