import { File } from "expo-file-system";
import { supabase } from "./supabase";

/** Sube una foto (ruta local file:// o content://) al pedido. */
export async function subirFoto(pedidoId: number, uri: string, tipo?: string | null) {
  const bytes = await new File(uri).arrayBuffer();
  const ext = tipo?.includes("png") ? "png" : tipo?.includes("webp") ? "webp" : "jpg";
  const ruta = `${pedidoId}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const { error } = await supabase.storage.from("fotos").upload(ruta, bytes, { contentType: tipo || "image/jpeg" });
  if (error) throw error;
  await supabase.from("pedido_fotos").insert({ pedido_id: pedidoId, ruta });
}

export async function urlFoto(ruta: string) {
  const { data } = await supabase.storage.from("fotos").createSignedUrl(ruta, 3600);
  return data?.signedUrl ?? null;
}

export async function borrarFoto(id: number, ruta: string) {
  await supabase.storage.from("fotos").remove([ruta]);
  await supabase.from("pedido_fotos").delete().eq("id", id);
}
