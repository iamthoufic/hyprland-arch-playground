// Archland service worker: keeps the app on the user's device so repeat visits
// (and offline use) don't download it from the server again.
//
//  - /assets/*  (content-hashed JS/CSS): cache-first, kept forever until pruned
//  - page (index.html): served from cache instantly, refreshed in the background;
//    when a new version is found, open tabs are told so they can offer a reload
//  - fonts and the favicon: stale-while-revalidate

const CACHE = 'archland-v1'
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com']

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(['/', '/favicon.svg'])).then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)

  if (req.mode === 'navigate' && url.origin === self.location.origin) {
    e.respondWith(page(e))
    return
  }
  if (url.origin === self.location.origin && url.pathname.startsWith('/assets/')) {
    e.respondWith(cacheFirst(req))
    return
  }
  if (FONT_HOSTS.includes(url.hostname) || (url.origin === self.location.origin && url.pathname === '/favicon.svg')) {
    e.respondWith(staleWhileRevalidate(e, req))
  }
})

async function cacheFirst(req) {
  const cache = await caches.open(CACHE)
  const hit = await cache.match(req)
  if (hit) return hit
  const res = await fetch(req)
  if (res.ok) cache.put(req, res.clone())
  return res
}

async function staleWhileRevalidate(e, req) {
  const cache = await caches.open(CACHE)
  const hit = await cache.match(req)
  const net = fetch(req)
    .then((res) => {
      if (res.ok || res.type === 'opaque') cache.put(req, res.clone())
      return res
    })
    .catch(() => hit)
  if (hit) {
    e.waitUntil(net)
    return hit
  }
  return net
}

async function page(e) {
  const cache = await caches.open(CACHE)
  const hit = await cache.match('/')
  const refresh = fetch('/', { cache: 'no-cache' })
    .then(async (res) => {
      if (!res.ok) return res
      const html = await res.clone().text()
      const old = hit ? await hit.clone().text() : null
      await cache.put('/', res.clone())
      if (old !== null && old !== html) {
        await prune(cache, html)
        const tabs = await self.clients.matchAll({ type: 'window' })
        tabs.forEach((t) => t.postMessage({ type: 'archland:update' }))
      }
      return res
    })
    .catch(() => hit || new Response('Offline', { status: 503 }))
  if (hit) {
    e.waitUntil(refresh)
    return hit
  }
  return refresh
}

// drop hashed assets the new page no longer references
async function prune(cache, html) {
  const keys = await cache.keys()
  await Promise.all(
    keys.map((k) => {
      const p = new URL(k.url).pathname
      return p.startsWith('/assets/') && !html.includes(p) ? cache.delete(k) : null
    }),
  )
}
