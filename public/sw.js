// Recibe los avisos aunque la página esté cerrada. No guarda nada ni toca otras peticiones.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  const { titulo, texto, url, etiqueta, insistente } = e.data.json();
  e.waitUntil(
    Promise.all([
      self.registration.showNotification(titulo, {
        body: texto,
        tag: etiqueta,
        renotify: true,
        requireInteraction: Boolean(insistente),
        icon: "/iconos/192.png",
        badge: "/iconos/insignia.png",
        vibrate: insistente ? [300, 120, 300, 120, 600] : [200],
        lang: "es-MX",
        data: { url },
      }),
      // Las pestañas abiertas se actualizan en ese momento, sin esperar a su siguiente consulta.
      ventanas().then((abiertas) => abiertas.forEach((v) => v.postMessage("aviso"))),
    ]),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const destino = new URL(e.notification.data.url, self.location.origin).href;
  e.waitUntil(
    ventanas().then(async (abiertas) => {
      const ya = abiertas.find((v) => v.url.split("#")[0] === destino);
      return ya ? ya.focus() : self.clients.openWindow(destino);
    }),
  );
});

const ventanas = () => self.clients.matchAll({ type: "window", includeUncontrolled: true });
