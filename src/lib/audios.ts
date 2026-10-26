import { supabase } from "./supabase";

export async function subirAudio(pedidoId: number, archivo: File | Blob, nombre?: string) {
  const ext = (nombre ?? (archivo as File).name ?? "audio.ogg").split(".").pop() || "ogg";
  const ruta = `${pedidoId}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const { error } = await supabase.storage.from("audios").upload(ruta, archivo, {
    contentType: archivo.type || "audio/ogg",
  });
  if (error) throw error;
  await supabase.from("pedido_audios").insert({ pedido_id: pedidoId, ruta, nombre: nombre ?? (archivo as File).name ?? null });
}

export async function urlAudio(ruta: string) {
  const { data } = await supabase.storage.from("audios").createSignedUrl(ruta, 3600);
  return data?.signedUrl ?? null;
}
