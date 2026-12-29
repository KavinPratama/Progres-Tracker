const CACHE = 'gympulse-shell-v1'
const SHELL = ['/', '/manifest.webmanifest', '/gympulse.svg', '/gympulse-192.png', '/gympulse-512.png', '/gym-hero.webp']

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    const page = await fetch('/', { cache: 'reload' })
    if (!page.ok) throw new Error('GymPulse shell unavailable')
    const html = await page.clone().text()
    const assets = [...new Set(html.match(/\/assets\/[^"'\s<>]+\.(?:js|css)/g) || [])]
    await cache.addAll([...SHELL.slice(1), ...assets])
    await cache.put('/', page)
    await self.skipWaiting()
  })())
})
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names.filter(name => name.startsWith('gympulse-shell-') && name !== CACHE).map(name => caches.delete(name)))
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => (await caches.match('/')) || Response.error()))
  } else if (url.pathname.startsWith('/assets/') || SHELL.includes(url.pathname)) {
    event.respondWith((async () => {
      const cached = await caches.match(request)
      if (cached) return cached
      const response = await fetch(request)
      if (response.ok) await (await caches.open(CACHE)).put(request, response.clone())
      return response
    })())
  }
})
