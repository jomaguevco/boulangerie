import Link from "next/link";
import type { Pedido } from "@/lib/tipos";
import { cuando, diasHasta, hora } from "@/lib/fechas";
import { ENTREGADO, PASOS } from "@/lib/pasos";

export function queLleva(p: Pedido): string {
  const items = (p.pedido_items ?? []).map((i) => (i.cantidad > 1 ? `${i.cantidad} × ${i.nombre}` : i.nombre));
  if (p.descripcion) items.push(p.descripcion);
  return items.join(" · ") || "Sin detalle";
}

export function ChipCuando({ fecha, grande }: { fecha: string; grande?: boolean }) {
  const n = diasHasta(fecha);
  const clase = n < 0 ? "chip-rojo" : n === 0 ? "chip-naranja" : n === 1 ? "chip-verde" : "chip-gris";
  return (
    <span className={`chip ${clase}`} style={grande ? { fontSize: 18, minHeight: 40, padding: "0 18px" } : undefined}>
      {cuando(fecha)}
    </span>
  );
}

export default function TarjetaPedido({ p }: { p: Pedido }) {
  const paso = PASOS[p.paso];
  const atrasado = diasHasta(p.fecha_entrega) < 0 && p.paso < ENTREGADO;
  return (
    <Link
      href={`/pedido/${p.id}`}
      className="tarjeta"
      style={{
        display: "flex", flexDirection: "column", gap: 12, textDecoration: "none", color: "inherit",
        borderLeft: `6px solid ${atrasado ? "var(--alerta)" : p.paso >= ENTREGADO ? "var(--pistache-borde)" : "var(--abricot)"}`,
        opacity: p.paso >= ENTREGADO || p.cancelado ? 0.65 : 1,
      }}
    >
      <div className="fila entre envolver" style={{ gap: 8 }}>
        <div className="fila envolver" style={{ gap: 8 }}>
          <ChipCuando fecha={p.fecha_entrega} />
          {p.hora_entrega && <span style={{ fontWeight: 600 }}>{hora(p.hora_entrega)}</span>}
        </div>
        <span className="suave" style={{ fontSize: 15 }}>#{p.id}</span>
      </div>

      <div>
        <h3 style={{ fontSize: 28 }}>{p.cliente_nombre}</h3>
        <p style={{ margin: "4px 0 0", fontSize: 17 }}>{queLleva(p)}</p>
      </div>

      {p.fecha_cambiada && (
        <span className="chip chip-naranja" style={{ alignSelf: "flex-start" }}>⚠️ Le cambiaron la fecha</span>
      )}

      <div className="fila entre">
        <span className={`chip ${p.cancelado ? "chip-rojo" : p.paso >= ENTREGADO ? "chip-verde" : p.paso === 0 ? "chip-gris" : "chip-naranja"}`}>
          {p.cancelado ? "Cancelado" : `${paso.icono} ${paso.corto}`}
        </span>
        <span style={{ fontSize: 26, color: "var(--pistache)" }} aria-hidden="true">›</span>
      </div>

      {!p.cancelado && p.paso > 0 && p.paso < ENTREGADO && (
        <div style={{ height: 8, background: "#EEEAE2", borderRadius: 99, overflow: "hidden" }} aria-hidden="true">
          <div style={{ width: `${(p.paso / (ENTREGADO - 1)) * 100}%`, height: "100%", background: "var(--pistache)" }} />
        </div>
      )}
    </Link>
  );
}
