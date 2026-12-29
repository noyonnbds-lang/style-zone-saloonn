// STYLE ZONE SALOON — Service Worker for Firebase Cloud Messaging Web Push
// Background push payloads sent by your server/Cloud Function via FCM display here.
// Do not place private server keys or secrets in this file.

self.addEventListener('push', (event) => {
  if (!event.data) return;
  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { notification: { title: 'STYLE ZONE SALOON', body: event.data.text() } };
  }
  const title =
    (payload.notification && payload.notification.title) ||
    (payload.data && payload.data.title) ||
    'STYLE ZONE SALOON';
  const body =
    (payload.notification && payload.notification.body) ||
    (payload.data && payload.data.body) ||
    'You have a new booking update.';

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/favicon.ico',
      data: payload.data || {},
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow('/');
    })
  );
});
