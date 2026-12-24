self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open('pos').then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
