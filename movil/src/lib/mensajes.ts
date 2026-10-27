// Mensajes listos para mandar a la clienta por WhatsApp con un toque.
import type { Pedido } from "./tipos";
import { fechaLarga, hora, soles } from "./fechas";

function queLleva(p: Pedido) {
  const items = (p.pedido_items ?? []).map((i) => (i.cantidad > 1 ? `${i.cantidad} × ${i.nombre}` : i.nombre));
  if (p.descripcion) items.push(p.descripcion);
  return items.join(", ");
}

function saldo(p: Pedido) {
  return Math.max(0, Number(p.total) - Number(p.adelanto));
}

function nombreCorto(p: Pedido) {
  return p.cliente_nombre.trim().split(/\s+/)[0];
}

export function mensajeConfirmacion(p: Pedido) {
  const lineas = [
    `Hola ${nombreCorto(p)}, te confirmo tu pedido:`,
    `🎂 ${queLleva(p)}`,
    p.mensaje_torta ? `✍️ Mensaje en la torta: «${p.mensaje_torta}»` : "",
    `📅 Entrega: ${fechaLarga(p.fecha_entrega)}${p.hora_entrega ? ` a las ${hora(p.hora_entrega)}` : ""}`,
    Number(p.total) > 0 ? `💰 Total ${soles(p.total)}${Number(p.adelanto) > 0 ? ` · adelanto ${soles(p.adelanto)}` : ""}${saldo(p) > 0 ? ` · saldo ${soles(saldo(p))}` : " · pagado"}` : "",
    "Si algo no está bien, avísame por favor. ¡Gracias!",
  ];
  return lineas.filter(Boolean).join("\n");
}

export function mensajeListo(p: Pedido) {
  return [
    `Hola ${nombreCorto(p)}, ¡tu pedido ya está listo! 🎂`,
    saldo(p) > 0 ? `Queda un saldo de ${soles(saldo(p))}.` : "",
    "¡Gracias por tu preferencia!",
  ].filter(Boolean).join("\n");
}

export function mensajeSaldo(p: Pedido) {
  return `Hola ${nombreCorto(p)}, te recuerdo que queda un saldo de ${soles(saldo(p))} por tu pedido del ${fechaLarga(p.fecha_entrega)}. ¡Gracias!`;
}

export function numeroWhatsapp(tel: string) {
  let n = tel.replace(/\D/g, "");
  if (n.length === 9) n = "51" + n; // celular peruano
  return n;
}

export function linkWhatsapp(tel: string, texto?: string) {
  return `https://wa.me/${numeroWhatsapp(tel)}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;
}
