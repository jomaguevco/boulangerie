import type { Pedido } from "./tipos";
import { PASOS } from "./pasos";
import { saldo } from "./pedidos";

function celda(v: string | number | null | undefined): string {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Descarga los pedidos como CSV (se abre en Excel o Google Sheets). */
export function descargarPedidosCsv(pedidos: Pedido[], nombreArchivo: string) {
  const cab = ["Pedido", "Cliente", "Teléfono", "Fecha de entrega", "Hora", "Productos", "Descripción", "Mensaje en la torta", "Notas", "Total", "Adelanto", "Saldo", "Estado", "Cancelado", "Creado"];
  const filas = pedidos.map((p) => [
    p.id,
    p.cliente_nombre,
    p.cliente_telefono,
    p.fecha_entrega,
    p.hora_entrega?.slice(0, 5),
    (p.pedido_items ?? []).map((i) => `${i.cantidad} x ${i.nombre}`).join(" | "),
    p.descripcion,
    p.mensaje_torta,
    p.notas,
    Number(p.total).toFixed(2),
    Number(p.adelanto).toFixed(2),
    saldo(p).toFixed(2),
    PASOS[p.paso]?.corto ?? p.paso,
    p.cancelado ? "Sí" : "No",
    p.created_at.slice(0, 10),
  ]);
  const texto = [cab, ...filas].map((f) => f.map(celda).join(",")).join("\r\n");
  // BOM para que Excel reconozca las tildes.
  const blob = new Blob(["﻿" + texto], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombreArchivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
