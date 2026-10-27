import { supabase } from "./supabase";

export const MAX_PEDIDOS_DIA_DEFECTO = 3;

/** Cuántos pedidos al día puede atender con comodidad (tabla «ajustes»). */
export async function leerMaxPedidosDia(): Promise<number> {
  const { data } = await supabase.from("ajustes").select("valor").eq("clave", "max_pedidos_dia").maybeSingle();
  const n = Number(data?.valor);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : MAX_PEDIDOS_DIA_DEFECTO;
}

export async function guardarAjuste(clave: string, valor: string) {
  const { error } = await supabase.from("ajustes").upsert({ clave, valor });
  if (error) throw error;
}
