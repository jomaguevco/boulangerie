import { supabase } from "./supabase";
import type { Pedido } from "./tipos";
import { diasHasta } from "./fechas";
import { ENTREGADO, PASOS } from "./pasos";

/** Trae todos los pedidos (con sus productos), de 1000 en 1000 para no chocar con el límite de Supabase. */
export async function cargarPedidos(): Promise<Pedido[]> {
  const todos: Pedido[] = [];
  const LOTE = 1000;
  for (let desde = 0; ; desde += LOTE) {
    const { data, error } = await supabase
      .from("pedidos")
      .select("*, pedido_items(*)")
      .order("fecha_entrega", { ascending: false })
      .order("id", { ascending: false })
      .range(desde, desde + LOTE - 1);
    if (error) throw error;
    todos.push(...((data as Pedido[]) ?? []));
    if (!data || data.length < LOTE) break;
  }
  return todos;
}

export function saldo(p: Pick<Pedido, "total" | "adelanto">): number {
  return Math.max(0, Number(p.total) - Number(p.adelanto));
}

export function pagado(p: Pick<Pedido, "total" | "adelanto">): boolean {
  return saldo(p) <= 0;
}

export function atrasado(p: Pedido): boolean {
  return !p.cancelado && p.paso < ENTREGADO && diasHasta(p.fecha_entrega) < 0;
}

export type Tono = "verde" | "naranja" | "rojo" | "gris" | "oscuro";

export function estadoDe(p: Pedido): { texto: string; tono: Tono } {
  if (p.cancelado) return { texto: "Cancelado", tono: "gris" };
  if (p.paso >= ENTREGADO) return { texto: "Entregado", tono: "oscuro" };
  if (atrasado(p)) return { texto: `Atrasado · ${PASOS[p.paso].corto}`, tono: "rojo" };
  if (p.paso === 6) return { texto: "Listo", tono: "verde" };
  if (p.paso === 0) return { texto: "Por empezar", tono: "gris" };
  return { texto: PASOS[p.paso].corto, tono: "naranja" };
}

export function resumenItems(p: Pedido): string {
  const partes = (p.pedido_items ?? []).map((i) => `${i.cantidad} × ${i.nombre}`);
  if (p.descripcion) partes.push(p.descripcion);
  return partes.join(", ") || "—";
}

/** Solo dígitos; quita el 51 de Perú para que «+51 987…» y «987…» sean la misma persona. */
export function normalizarTelefono(tel: string | null | undefined): string {
  let n = (tel ?? "").replace(/\D/g, "");
  if (n.length === 11 && n.startsWith("51")) n = n.slice(2);
  return n;
}

export function normalizarNombre(nombre: string): string {
  return nombre.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ");
}

/** Los clientes no son una tabla: se agrupan por teléfono y, si no hay, por nombre. */
export function claveCliente(p: Pick<Pedido, "cliente_telefono" | "cliente_nombre">): string {
  const tel = normalizarTelefono(p.cliente_telefono);
  return tel ? `t:${tel}` : `n:${normalizarNombre(p.cliente_nombre)}`;
}

export function linkWhatsapp(tel: string): string {
  let n = tel.replace(/\D/g, "");
  if (n.length === 9) n = "51" + n; // celular peruano
  return `https://wa.me/${n}`;
}

export function telefonoBonito(tel: string | null): string {
  const n = normalizarTelefono(tel);
  if (n.length === 9) return `${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}`;
  return tel ?? "";
}

/** Coincide con el buscador: cliente, teléfono o número de pedido. */
export function coincide(p: Pedido, texto: string): boolean {
  const q = texto.trim();
  if (!q) return true;
  const sinNum = q.replace(/^#/, "");
  if (/^\d+$/.test(sinNum) && String(p.id) === sinNum) return true;
  const digitos = q.replace(/\D/g, "");
  if (digitos.length >= 3 && normalizarTelefono(p.cliente_telefono).includes(normalizarTelefono(digitos))) return true;
  return normalizarNombre(p.cliente_nombre).includes(normalizarNombre(q));
}
