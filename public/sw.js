// Service worker de Boulangerie: avisos (push) y recibir audios compartidos desde WhatsApp.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method === "POST" && url.pathname === "/compartir") {
    e.respondWith(recibirCompartido(e.request));
  }
});

async function recibirCompartido(request) {
  const datos = await request.formData();
  const cache = await caches.open("compartido");
  await cache.delete("/compartido/audio");
  await cache.delete("/compartido/texto");
  const archivo = datos.getAll("audio").find((f) => f && typeof f !== "string");
  if (archivo) {
    await cache.put("/compartido/audio", new Response(archivo, {
      headers: { "content-type": archivo.type || "audio/ogg", "x-nombre": encodeURIComponent(archivo.name || "audio.ogg") },
    }));
  }
  const texto = [datos.get("title"), datos.get("text"), datos.get("url")].filter(Boolean).join("\n");
  if (texto) await cache.put("/compartido/texto", new Response(texto));
  return Response.redirect("/compartir", 303);
}

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { cuerpo: e.data && e.data.text() }; }
  e.waitUntil(
    self.registration.showNotification(d.titulo || "Boulangerie", {
      body: d.cuerpo || "",
      icon: "/icono-192.png",
      badge: "/icono-192.png",
      tag: d.tag,
      renotify: true,
      requireInteraction: !!d.importante,
      vibrate: [300, 120, 300, 120, 300],
      data: { url: d.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/";
  e.waitUntil((async () => {
    const ventanas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const v of ventanas) {
      if ("focus" in v) { await v.navigate(url).catch(() => {}); return v.focus(); }
    }
    return self.clients.openWindow(url);
  })());
});
