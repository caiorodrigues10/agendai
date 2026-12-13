// Importado pelo Workbox. O iOS exige uma notificação visível para cada push recebido.
self.addEventListener('push', event => {
  let data;
  try {
    data = event.data?.json() ?? {};
  } catch {
    data = { body: event.data?.text?.() || '' };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Agenda Já', {
      body: data.body || 'Você tem uma atualização na agenda.',
      icon: '/icons/pwa-192x192.png',
      badge: '/icons/pwa-192x192.png',
      tag: data.tag || 'agendai-notification',
      renotify: true,
      vibrate: [120, 60, 120],
      data: { url: data.url || '/app/appointments', date: data.date },
    })
  );
});

// Reconstrói apenas as duas rotas usadas pelas notificações, inclusive as já entregues.
function pushTarget(data) {
  const origin = self.location.origin;
  const target = new URL('/app/appointments', origin);
  let requested;
  try {
    requested = new URL(data?.url || target.href, origin);
  } catch {
    return target.href;
  }
  if (requested.origin !== origin) return target.href;
  if (
    requested.pathname === '/app/settings' &&
    requested.searchParams.get('section') === 'notifications'
  ) {
    return new URL('/app/settings?section=notifications', origin).href;
  }
  if (requested.pathname === target.pathname) {
    const date = requested.searchParams.get('date') || data?.date;
    if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      const parsed = new Date(date);
      if (!Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(date)) {
        target.searchParams.set('date', date);
      }
    }
  }
  return target.href;
}

async function openPushTarget(target) {
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const existing = windows.find(client => typeof client.navigate === 'function');
  if (existing) {
    try {
      const navigated = await existing.navigate(target);
      if (navigated) return await navigated.focus();
    } catch {
      // A janela pode ter sido fechada após matchAll.
    }
  }
  return self.clients.openWindow(target);
}

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(openPushTarget(pushTarget(event.notification.data)));
});
