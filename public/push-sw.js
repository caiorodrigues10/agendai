// Tratadores de Web Push, importados pelo service worker do Workbox (vite.config.ts → importScripts).
// Roda em Android (Chrome/Edge/Firefox), desktop e iOS/iPadOS 16.4+ (somente app instalado na Tela de Início).

self.addEventListener('push', event => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  // iOS exige que todo push exiba uma notificação; sempre chamamos showNotification.
  event.waitUntil(self.registration.showNotification(data.title || 'Agenda Já', {
    body: data.body || 'Você tem uma atualização na agenda.',
    icon: '/icons/pwa-192x192.png',
    badge: '/icons/pwa-192x192.png',
    tag: data.tag || 'agendai-notification',
    renotify: true,
    vibrate: [120, 60, 120],
    data: { url: data.url || '/app/appointments', date: data.date },
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/app/appointments', self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = windows.find(client => client.url.startsWith(self.location.origin) && 'focus' in client);
    if (existing) {
      try {
        // `navigate` falha em janelas não controladas pelo SW; cai para openWindow.
        await existing.navigate(target);
        return existing.focus();
      } catch {
        /* segue para openWindow */
      }
    }
    return self.clients.openWindow(target);
  })());
});