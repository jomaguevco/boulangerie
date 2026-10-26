import { NextResponse } from "next/server";
import { enviar, type Mensaje, type Suscripcion } from "@/lib/push";

// Lo llama Supabase (pg_cron) cada minuto con los avisos que tocan enviar.
export async function POST(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("x-cron-secret") !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "no autorizado" }, { status: 401 });
  }
  const { mensajes = [], suscripciones = [] } = (await req.json()) as { mensajes?: Mensaje[]; suscripciones?: Suscripcion[] };
  if (!mensajes.length || !suscripciones.length) return NextResponse.json({ enviados: 0, vencidas: [] });
  return NextResponse.json(await enviar(suscripciones, mensajes));
}
