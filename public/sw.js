// Service worker do mimemora: só recebe avisos (Web Push) e abre o app ao tocar. Não guarda nada em cache.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

// Alguns navegadores só oferecem a instalação se o service worker tratar "fetch". Este não guarda nada em cache: tudo segue direto para a rede.
self.addEventListener('fetch', () => {})

self.addEventListener('push', (event) => {
  let d = {}
  try { d = event.data ? event.data.json() : {} } catch { d = { body: event.data ? event.data.text() : '' } }
  // Todo push precisa mostrar um aviso (exigência do Safari/iOS e do Chrome), por isso não há "push silencioso" aqui.
  event.waitUntil((async () => {
    await self.registration.showNotification(d.title || 'mimemora', {
      body: d.body || '',
      icon: '/icon-192.png',
      tag: d.tag || undefined,          // mesmo tag = o aviso novo substitui o anterior, em vez de empilhar
      renotify: !!d.tag,
      data: { url: d.url || '/' },
    })
    // abas abertas atualizam o pontinho da foto do perfil
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    all.forEach((c) => c.postMessage({ type: 'push' }))
  })())
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL((event.notification.data && event.notification.data.url) || '/', self.location.origin).href
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const c of all) {
      if ('focus' in c) {
        await c.focus()
        if ('navigate' in c) { try { await c.navigate(url) } catch { /* ok */ } }
        return
      }
    }
    await self.clients.openWindow(url)
  })())
})
