import { NextResponse } from "next/server";
import { enviar } from "@/lib/push";

// Aviso de prueba: solo se envía a la suscripción del mismo celular que lo pide.
export async function POST(req: Request) {
  const s = (await req.json()) as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
  if (!s.endpoint || !s.keys?.p256dh || !s.keys?.auth) return NextResponse.json({ error: "suscripción inválida" }, { status: 400 });
  const r = await enviar([{ endpoint: s.endpoint, p256dh: s.keys.p256dh, auth: s.keys.auth }], [
    { titulo: "🎂 ¡Los avisos funcionan!", cuerpo: "Así te avisaré de tus entregas y del horno.", url: "/", tag: "prueba" },
  ]);
  return NextResponse.json(r, { status: r.enviados ? 200 : 502 });
}
