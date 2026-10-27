// Textos listos para enviar a la clienta por WhatsApp.
import type { Pedido } from "./tipos";
import { fechaLarga, hora, soles } from "./fechas";
import { linkWhatsapp, saldo } from "./pedidos";

type PedidoMensaje = Pick<Pedido, "cliente_nombre" | "fecha_entrega" | "hora_entrega" | "descripcion" | "total" | "adelanto" | "pedido_items">;

function nombre(p: PedidoMensaje): string {
  return p.cliente_nombre.trim();
}

function detalle(p: PedidoMensaje): string {
  const partes = (p.pedido_items ?? []).map((i) => `${i.cantidad} × ${i.nombre}`);
  if (p.descripcion?.trim()) partes.push(p.descripcion.trim());
  return partes.join(", ") || "tu pedido";
}

/** "sábado 31 de octubre a las 5:30 p. m." */
function entrega(p: PedidoMensaje): string {
  return fechaLarga(p.fecha_entrega) + (p.hora_entrega ? ` a las ${hora(p.hora_entrega)}` : "");
}

function lineaDinero(p: PedidoMensaje): string {
  const total = Number(p.total) || 0;
  const adelanto = Number(p.adelanto) || 0;
  const s = saldo(p);
  if (total <= 0) return "";
  if (s <= 0) return `Total ${soles(total)} (ya está pagado).`;
  if (adelanto <= 0) return `Total ${soles(total)}.`;
  return `Total ${soles(total)}, adelanto ${soles(adelanto)}, saldo ${soles(s)}.`;
}

export function mensajeConfirmacion(p: PedidoMensaje): string {
  return [
    `Hola ${nombre(p)}, te confirmo tu pedido: ${detalle(p)}.`,
    `Entrega: ${entrega(p)}.`,
    lineaDinero(p),
    "¡Gracias!",
  ].filter(Boolean).join("\n");
}

export function mensajeListo(p: PedidoMensaje): string {
  const s = saldo(p);
  return [
    `Hola ${nombre(p)}, tu pedido ya está listo 🎂`,
    s > 0 ? `Queda un saldo de ${soles(s)}.` : "",
    "¡Gracias!",
  ].filter(Boolean).join("\n");
}

export function mensajeSaldo(p: PedidoMensaje): string {
  return `Hola ${nombre(p)}, te recuerdo que queda un saldo de ${soles(saldo(p))} por tu pedido del ${fechaLarga(p.fecha_entrega)}. ¡Gracias!`;
}

/** wa.me con el mensaje ya escrito (el número se completa con 51 si es un celular peruano). */
export function linkWhatsappTexto(tel: string, texto: string): string {
  return `${linkWhatsapp(tel)}?text=${encodeURIComponent(texto)}`;
}
