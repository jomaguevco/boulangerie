// Suma los ingredientes que hacen falta para los pedidos de los próximos días.
import { supabase } from "./supabase";
import { hoy, sumarDias } from "./fechas";
import type { Ingrediente } from "./tipos";

export type Necesario = { nombre: string; unidad: string; cantidad: number; clientas: string[] };

export const UNIDADES = ["g", "kg", "ml", "L", "unidad", "cda", "taza"];

/** "1500 g" → "1.5 kg"; "750 ml" → "750 ml" */
export function cantidadLegible(cantidad: number, unidad: string) {
  const redondeo = (n: number) => String(Math.round(n * 100) / 100);
  if (unidad === "g" && cantidad >= 1000) return `${redondeo(cantidad / 1000)} kg`;
  if (unidad === "ml" && cantidad >= 1000) return `${redondeo(cantidad / 1000)} L`;
  if (unidad === "unidad") return `${redondeo(cantidad)} ${cantidad === 1 ? "unidad" : "unidades"}`;
  return `${redondeo(cantidad)} ${unidad}`;
}

export async function ingredientesDeLaSemana(dias = 7): Promise<{ lista: Necesario[]; sinReceta: string[] }> {
  const h = hoy();
  const { data: pedidos } = await supabase
    .from("pedidos")
    .select("id, cliente_nombre, pedido_items(producto_id, nombre, cantidad)")
    .eq("cancelado", false)
    .lte("paso", 1) // todavía no empezó a batir
    .gte("fecha_entrega", h)
    .lte("fecha_entrega", sumarDias(h, dias));

  type P = { id: number; cliente_nombre: string; pedido_items: { producto_id: number | null; nombre: string; cantidad: number }[] };
  const lista = (pedidos as P[]) ?? [];
  const ids = Array.from(new Set(lista.flatMap((p) => p.pedido_items.map((i) => i.producto_id)).filter((x): x is number => !!x)));
  if (!ids.length) return { lista: [], sinReceta: [] };

  const { data: ings } = await supabase.from("producto_ingredientes").select("*").in("producto_id", ids);
  const porProducto = new Map<number, Ingrediente[]>();
  for (const i of (ings as Ingrediente[]) ?? []) {
    porProducto.set(i.producto_id!, [...(porProducto.get(i.producto_id!) ?? []), i]);
  }

  const suma = new Map<string, Necesario>();
  const sinReceta = new Set<string>();
  for (const p of lista) {
    for (const it of p.pedido_items) {
      const receta = it.producto_id ? porProducto.get(it.producto_id) : undefined;
      if (!receta?.length) { if (it.producto_id) sinReceta.add(it.nombre); continue; }
      for (const ing of receta) {
        const clave = `${ing.nombre.trim().toLowerCase()}|${ing.unidad}`;
        const n = suma.get(clave) ?? { nombre: ing.nombre.trim(), unidad: ing.unidad, cantidad: 0, clientas: [] };
        n.cantidad += Number(ing.cantidad) * it.cantidad;
        if (!n.clientas.includes(p.cliente_nombre)) n.clientas.push(p.cliente_nombre);
        suma.set(clave, n);
      }
    }
  }
  return {
    lista: Array.from(suma.values()).sort((a, b) => a.nombre.localeCompare(b.nombre)),
    sinReceta: Array.from(sinReceta),
  };
}
