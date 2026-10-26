import webpush from "web-push";

export type Mensaje = { titulo: string; cuerpo: string; url?: string; tag?: string; importante?: boolean };
export type Suscripcion = { endpoint: string; p256dh: string; auth: string };

export async function enviar(subs: Suscripcion[], mensajes: Mensaje[]) {
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:avisos@boulangerie.app",
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!,
  );
  let enviados = 0;
  const vencidas: string[] = [];
  for (const s of subs) {
    for (const m of mensajes) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(m), { TTL: 6 * 3600 });
        enviados++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) vencidas.push(s.endpoint);
      }
    }
  }
  return { enviados, vencidas: Array.from(new Set(vencidas)) };
}
