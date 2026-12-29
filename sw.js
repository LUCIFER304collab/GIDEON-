// Gideon's alerts when her page is closed. This file only shows the alerts her brain sends, and opens
// Gideon when you tap one. It stores nothing and reads nothing else.
// It also keeps a copy of Gideon's own page files so she still opens on a weak signal. It only ever
// caches her own files; nothing from Supabase, Google or any other site, and none of your data.
const CACHE = 'gideon-shell-v14';
const SHELL = ['./', 'index.html', 'shell.css', 'shell.js', 'config.js', 'supabase.js', 'gideon-icon-192.png', 'apple-touch-icon.png']; // only the login page; the rest of her comes from her brain after login
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => null)); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin) return; // other sites: straight to the network
  if (r.mode === 'navigate') { // the page itself: always the newest, the saved copy only when offline
    e.respondWith(fetch(r).catch(() => caches.match('index.html')));
    return;
  }
  // the big library and the icons rarely change: the saved copy at once, refreshed in the background
  if (/supabase\.js$|\.png$/.test(u.pathname)) {
    e.respondWith(caches.open(CACHE).then(async c => {
      const hit = await c.match(r, { ignoreSearch: true });
      const fresh = fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }).catch(() => null);
      if (hit) { e.waitUntil(fresh); return hit; }
      return (await fresh) || Response.error();
    }));
    return;
  }
  // her files: always the newest from the site, so a change shows on the next load; the saved copy only when offline
  e.respondWith(caches.open(CACHE).then(async c => {
    try { const res = await fetch(r, { cache: 'no-cache' }); if (res.ok) c.put(r, res.clone()); return res; }
    catch (err) { const hit = await c.match(r, { ignoreSearch: true }); if (hit) return hit; throw err; }
  }));
});
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(String(d.title || 'Gideon').slice(0, 80), {
    body: String(d.body || '').slice(0, 240), tag: d.tag || undefined, icon: 'gideon-icon-192.png', badge: 'gideon-icon-192.png',
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = all.find(c => c.url.startsWith(self.registration.scope));
    if (open) return open.focus();
    return self.clients.openWindow(self.registration.scope);
  })());
});
