import { supabase } from "./supabase";
import type { Foto } from "./tipos";

const BUCKET = "fotos";

/** Sube una foto del diseño al bucket privado y la registra en el pedido. */
export async function subirFoto(pedidoId: number, archivo: File) {
  const ext = (archivo.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const ruta = `${pedidoId}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(ruta, archivo, {
    contentType: archivo.type || "image/jpeg",
  });
  if (error) throw error;
  const { error: e2 } = await supabase.from("pedido_fotos").insert({ pedido_id: pedidoId, ruta });
  if (e2) {
    // Sin registro la foto quedaría huérfana en el bucket.
    await supabase.storage.from(BUCKET).remove([ruta]);
    throw e2;
  }
}

/** Enlaces firmados (1 hora) para varias fotos a la vez: ruta → url. */
export async function urlsFotos(rutas: string[]): Promise<Record<string, string>> {
  if (rutas.length === 0) return {};
  const { data } = await supabase.storage.from(BUCKET).createSignedUrls(rutas, 3600);
  const m: Record<string, string> = {};
  for (const d of data ?? []) if (d.path && d.signedUrl) m[d.path] = d.signedUrl;
  return m;
}

export async function borrarFoto(f: Foto) {
  const { error } = await supabase.storage.from(BUCKET).remove([f.ruta]);
  if (error) throw error;
  const { error: e2 } = await supabase.from("pedido_fotos").delete().eq("id", f.id);
  if (e2) throw e2;
}
