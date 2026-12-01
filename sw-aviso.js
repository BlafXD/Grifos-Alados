// O ajudante das notificações da vez (js/aviso-vez.js). No Android, só um
// service worker pode mostrar notificação. Ele NÃO tem 'fetch' e não guarda
// nada em cache, de propósito: o site continua vindo inteiro da rede, e
// ninguém fica preso numa versão velha. Só é registrado por quem liga o aviso.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => {
    const c = l.find(x => x.url === url) || l[0];
    return c ? c.focus() : self.clients.openWindow(url);
  }));
});
