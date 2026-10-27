import { File } from "expo-file-system";
import { supabase } from "./supabase";

/** Sube un audio (ruta local file://) al pedido. */
export async function subirAudio(pedidoId: number, uri: string, nombre: string | null, tipo?: string | null) {
  const archivo = new File(uri);
  const bytes = await archivo.arrayBuffer();
  const ext = (nombre ?? uri).split(".").pop()?.toLowerCase() || "ogg";
  const ruta = `${pedidoId}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const { error } = await supabase.storage.from("audios").upload(ruta, bytes, { contentType: tipo || "audio/ogg" });
  if (error) throw error;
  await supabase.from("pedido_audios").insert({ pedido_id: pedidoId, ruta, nombre });
}

export async function urlAudio(ruta: string) {
  const { data } = await supabase.storage.from("audios").createSignedUrl(ruta, 3600);
  return data?.signedUrl ?? null;
}
