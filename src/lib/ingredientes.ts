import { supabase } from "./supabase";
import type { Ingrediente } from "./tipos";
import { hoy, sumarDias } from "./fechas";

/** Unidades sugeridas (también se puede escribir otra). */
export const UNIDADES = ["g", "kg", "ml", "L", "unidad", "unidades", "cda", "cdta", "taza"];

/** 750 → "750", 1.5 → "1.5", 0.333 → "0.33" (sin separador de miles para que se lea fácil en la lista). */
export function cantidadBonita(n: number): string {
  return String(Math.round(Number(n) * 100) / 100);
}

export type IngredienteTotal = {
  clave: string;
  nombre: string;
  unidad: string;
  cantidad: number;
  pedidos: { id: number; cliente_nombre: string; fecha_entrega: string }[];
};

export type CalculoIngredientes = {
  totales: IngredienteTotal[];
  /** Pedidos considerados (no cancelados, próximos 7 días, sin empezar o comprando). */
  pedidos: number;
  /** Productos de esos pedidos que todavía no tienen ingredientes cargados. */
  sinIngredientes: string[];
  /** Pedidos que solo tienen descripción (fuera de catálogo): no se pueden calcular. */
  soloDescripcion: number;
};

type PedidoMin = {
  id: number;
  cliente_nombre: string;
  fecha_entrega: string;
  pedido_items: { producto_id: number | null; nombre: string; cantidad: number }[] | null;
};

/** Σ (cantidad del pedido × cantidad del ingrediente) para los pedidos de hoy a hoy+7. */
export async function ingredientesProximos(dias = 7): Promise<CalculoIngredientes> {
  const desde = hoy();
  const hasta = sumarDias(desde, dias);
  const { data, error } = await supabase
    .from("pedidos")
    .select("id, cliente_nombre, fecha_entrega, pedido_items(producto_id, nombre, cantidad)")
    .eq("cancelado", false)
    .lte("paso", 1)
    .gte("fecha_entrega", desde)
    .lte("fecha_entrega", hasta)
    .order("fecha_entrega");
  if (error) throw error;
  const pedidos = (data as PedidoMin[]) ?? [];

  const ids = Array.from(new Set(pedidos.flatMap((p) => (p.pedido_items ?? []).map((i) => i.producto_id)).filter((x): x is number => x !== null)));
  let ingredientes: Ingrediente[] = [];
  if (ids.length) {
    const r = await supabase.from("producto_ingredientes").select("*").in("producto_id", ids);
    if (r.error) throw r.error;
    ingredientes = (r.data as Ingrediente[]) ?? [];
  }
  const porProducto = new Map<number, Ingrediente[]>();
  for (const g of ingredientes) porProducto.set(g.producto_id, [...(porProducto.get(g.producto_id) ?? []), g]);

  const totales = new Map<string, IngredienteTotal>();
  const sinIngredientes = new Set<string>();
  let soloDescripcion = 0;

  for (const p of pedidos) {
    const items = p.pedido_items ?? [];
    if (items.length === 0) { soloDescripcion++; continue; }
    for (const it of items) {
      const lista = it.producto_id !== null ? porProducto.get(it.producto_id) : undefined;
      if (!lista?.length) { sinIngredientes.add(it.nombre); continue; }
      for (const g of lista) {
        const nombre = g.nombre.trim();
        const unidad = (g.unidad || "").trim();
        const clave = `${nombre.toLowerCase()}|${unidad}`;
        const t = totales.get(clave) ?? { clave, nombre: nombre.charAt(0).toUpperCase() + nombre.slice(1), unidad, cantidad: 0, pedidos: [] };
        t.cantidad += Number(it.cantidad) * Number(g.cantidad);
        if (!t.pedidos.some((x) => x.id === p.id)) t.pedidos.push({ id: p.id, cliente_nombre: p.cliente_nombre, fecha_entrega: p.fecha_entrega });
        totales.set(clave, t);
      }
    }
  }

  return {
    totales: Array.from(totales.values()).sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
    pedidos: pedidos.length,
    sinIngredientes: Array.from(sinIngredientes).sort((a, b) => a.localeCompare(b, "es")),
    soloDescripcion,
  };
}

/** "Harina: 750 g" */
export function textoCompra(t: Pick<IngredienteTotal, "nombre" | "cantidad" | "unidad">): string {
  return `${t.nombre}: ${cantidadBonita(t.cantidad)}${t.unidad ? ` ${t.unidad}` : ""}`;
}
