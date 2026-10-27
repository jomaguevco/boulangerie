"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { Pedido } from "@/lib/tipos";
import { fechaNumerica, hoy, nombreMes, soles, sumarMeses } from "@/lib/fechas";
import { cargarPedidos, normalizarNombre, saldo } from "@/lib/pedidos";
import { ENTREGADO } from "@/lib/pasos";
import { descargarPedidosCsv } from "@/lib/csv";
import { Cabecera, Kpi, MensajeError, Vacio } from "@/components/ui";
import Icono from "@/components/Icono";

type Periodo = "12m" | "anio" | "todo";

function compacto(n: number): string {
  if (n >= 10000) return `${(n / 1000).toLocaleString("es-PE", { maximumFractionDigits: 0 })} mil`;
  if (n >= 1000) return `${(n / 1000).toLocaleString("es-PE", { maximumFractionDigits: 1 })} mil`;
  return n.toLocaleString("es-PE", { maximumFractionDigits: 0 });
}

/** Escala "bonita" para el eje: 1, 2, 2.5 o 5 por potencia de 10. */
function maximoEje(max: number): number {
  if (max <= 0) return 100;
  const p = Math.pow(10, Math.floor(Math.log10(max)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= max) return m * p;
  return 10 * p;
}

function GraficoMeses({ datos }: { datos: { mes: string; ventas: number; pedidos: number }[] }) {
  const W = 760, H = 280, izq = 56, der = 12, arriba = 24, abajo = 36;
  const ancho = W - izq - der, alto = H - arriba - abajo;
  const tope = maximoEje(Math.max(...datos.map((d) => d.ventas)));
  const paso = ancho / datos.length;
  const barra = Math.min(40, paso * 0.62);
  const marcas = [0, 0.25, 0.5, 0.75, 1].map((f) => f * tope);
  const actual = hoy().slice(0, 7);

  return (
    <svg className="grafico" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Ventas por mes de los últimos 12 meses">
      {marcas.map((m) => {
        const y = arriba + alto - (m / tope) * alto;
        return (
          <g key={m}>
            <line x1={izq} x2={W - der} y1={y} y2={y} stroke="#E4DED2" strokeWidth={1} />
            <text x={izq - 8} y={y + 4} textAnchor="end" fontSize={12} fill="#6B675F">{compacto(m)}</text>
          </g>
        );
      })}
      {datos.map((d, i) => {
        const h = (d.ventas / tope) * alto;
        const x = izq + i * paso + (paso - barra) / 2;
        const y = arriba + alto - h;
        return (
          <g key={d.mes}>
            <title>{`${nombreMes(d.mes)}: ${soles(d.ventas)} · ${d.pedidos} pedido${d.pedidos === 1 ? "" : "s"}`}</title>
            <rect x={x} y={y} width={barra} height={Math.max(h, d.ventas > 0 ? 2 : 0)} rx={4} fill={d.mes === actual ? "#E8A07C" : "#4E6B43"} />
            {d.ventas > 0 && (
              <text x={x + barra / 2} y={y - 6} textAnchor="middle" fontSize={11} fill="#2B2A28" fontWeight={700}>{compacto(d.ventas)}</text>
            )}
            <text x={x + barra / 2} y={H - abajo + 18} textAnchor="middle" fontSize={12} fill="#6B675F">{nombreMes(d.mes, true)}</text>
            {(i === 0 || d.mes.endsWith("-01")) && (
              <text x={x + barra / 2} y={H - abajo + 32} textAnchor="middle" fontSize={11} fill="#9A958B">{d.mes.slice(0, 4)}</text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export default function Reportes() {
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);
  const [error, setError] = useState("");
  const [periodo, setPeriodo] = useState<Periodo>("12m");

  useEffect(() => {
    cargarPedidos().then(setPedidos).catch((e) => setError((e as Error).message));
  }, []);

  const r = useMemo(() => {
    const validos = (pedidos ?? []).filter((p) => !p.cancelado);
    const mesActual = hoy().slice(0, 7);
    const meses = Array.from({ length: 12 }, (_, i) => sumarMeses(mesActual, i - 11));
    const porMes = meses.map((mes) => {
      const del = validos.filter((p) => p.fecha_entrega.startsWith(mes));
      return { mes, ventas: del.reduce((s, p) => s + Number(p.total), 0), pedidos: del.length, cobrado: del.reduce((s, p) => s + Math.min(Number(p.adelanto), Number(p.total)), 0) };
    });

    const desde = periodo === "12m" ? meses[0] + "-01" : periodo === "anio" ? hoy().slice(0, 4) + "-01-01" : "";
    const enPeriodo = validos.filter((p) => !desde || p.fecha_entrega >= desde);

    const prod = new Map<string, { nombre: string; cantidad: number; importe: number }>();
    for (const p of enPeriodo) {
      for (const i of p.pedido_items ?? []) {
        const k = i.producto_id ? `id:${i.producto_id}` : `n:${normalizarNombre(i.nombre)}`;
        const x = prod.get(k) ?? { nombre: i.nombre, cantidad: 0, importe: 0 };
        x.cantidad += i.cantidad;
        x.importe += Number(i.precio) * i.cantidad;
        prod.set(k, x);
      }
    }
    const top = Array.from(prod.values()).sort((a, b) => b.cantidad - a.cantidad || b.importe - a.importe).slice(0, 10);

    const vendido = enPeriodo.reduce((s, p) => s + Number(p.total), 0);
    const cobrado = enPeriodo.reduce((s, p) => s + Math.min(Number(p.adelanto), Number(p.total)), 0);
    const deudas = validos.filter((p) => p.paso >= ENTREGADO && saldo(p) > 0).sort((a, b) => a.fecha_entrega.localeCompare(b.fecha_entrega));

    return {
      porMes, top, vendido, cobrado, porCobrar: Math.max(0, vendido - cobrado),
      pedidosPeriodo: enPeriodo.length,
      ticket: enPeriodo.length ? vendido / enPeriodo.length : 0,
      deudas,
      total12: porMes.reduce((s, m) => s + m.ventas, 0),
    };
  }, [pedidos, periodo]);

  const maxTop = Math.max(1, ...r.top.map((t) => t.cantidad));
  const textoPeriodo = periodo === "12m" ? "los últimos 12 meses" : periodo === "anio" ? `el año ${hoy().slice(0, 4)}` : "todo el historial";

  return (
    <>
      <Cabecera titulo="Reportes" descripcion="Ventas, productos y cobros. Se cuentan los pedidos no cancelados según su fecha de entrega.">
        <button className="btn btn-secundario" disabled={!pedidos?.length} onClick={() => descargarPedidosCsv(pedidos ?? [], `pedidos-completo-${hoy()}.csv`)}>
          <Icono nombre="descargar" tam={18} /> Exportar todos los pedidos (CSV)
        </button>
      </Cabecera>

      {error && <MensajeError>No se pudieron cargar los datos: {error}</MensajeError>}

      <section className="tarjeta">
        <div className="tarjeta-cab">
          <div>
            <h2>Ventas por mes</h2>
            <p>Últimos 12 meses · {soles(r.total12)} en total. El mes en curso aparece en color durazno.</p>
          </div>
        </div>
        <div className="tarjeta-cuerpo">
          {!pedidos ? <div className="cargando">Cargando…</div> : <GraficoMeses datos={r.porMes} />}
          {pedidos && (
            <details style={{ marginTop: 12 }}>
              <summary className="chico" style={{ cursor: "pointer", color: "var(--pistache)", fontWeight: 700 }}>Ver como tabla</summary>
              <div className="tabla-env" style={{ marginTop: 10 }}>
                <table className="tabla">
                  <thead><tr><th>Mes</th><th className="derecha">Pedidos</th><th className="derecha">Ventas</th><th className="derecha">Cobrado</th></tr></thead>
                  <tbody>
                    {[...r.porMes].reverse().map((m) => (
                      <tr key={m.mes}>
                        <td>{nombreMes(m.mes)}</td>
                        <td className="derecha num">{m.pedidos}</td>
                        <td className="derecha num">{soles(m.ventas)}</td>
                        <td className="derecha num">{soles(m.cobrado)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}
        </div>
      </section>

      <div className="fila entre envolver">
        <h2>Detalle del periodo</h2>
        <div className="segmentos" role="group" aria-label="Periodo">
          <button type="button" aria-pressed={periodo === "12m"} onClick={() => setPeriodo("12m")}>Últimos 12 meses</button>
          <button type="button" aria-pressed={periodo === "anio"} onClick={() => setPeriodo("anio")}>Este año</button>
          <button type="button" aria-pressed={periodo === "todo"} onClick={() => setPeriodo("todo")}>Todo</button>
        </div>
      </div>

      <section className="kpis" aria-label="Resumen de cobros">
        <Kpi etiqueta="Vendido" icono="dinero" valor={soles(r.vendido)} detalle={`${r.pedidosPeriodo} pedidos en ${textoPeriodo}`} />
        <Kpi etiqueta="Cobrado" icono="check" valor={soles(r.cobrado)} detalle={r.vendido ? `${Math.round((r.cobrado / r.vendido) * 100)} % de lo vendido` : "—"} />
        <Kpi etiqueta="Por cobrar" icono="dinero" abricot valor={soles(r.porCobrar)} detalle="Saldos pendientes del periodo" />
        <Kpi etiqueta="Ticket promedio" icono="pedidos" valor={soles(r.ticket)} detalle="Total promedio por pedido" />
      </section>

      <div className="rejilla-2">
        <section className="tarjeta">
          <div className="tarjeta-cab">
            <div>
              <h2>Productos más vendidos</h2>
              <p>Por cantidad, en {textoPeriodo}.</p>
            </div>
          </div>
          {r.top.length === 0 ? (
            <Vacio titulo="Sin ventas de productos del catálogo en este periodo" />
          ) : (
            <div className="tabla-env">
              <table className="tabla">
                <thead><tr><th>#</th><th>Producto</th><th>Cantidad</th><th className="derecha">Importe</th></tr></thead>
                <tbody>
                  {r.top.map((t, i) => (
                    <tr key={t.nombre + i}>
                      <td className="suave num">{i + 1}</td>
                      <td>{t.nombre}</td>
                      <td>
                        <span className="fila" style={{ gap: 10 }}>
                          <span className="num negrita" style={{ minWidth: 28, textAlign: "right" }}>{t.cantidad}</span>
                          <span className="barra-h" style={{ flex: 1 }}><span style={{ width: `${(t.cantidad / maxTop) * 100}%` }} /></span>
                        </span>
                      </td>
                      <td className="derecha num">{soles(t.importe)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="tarjeta">
          <div className="tarjeta-cab">
            <div>
              <h2>Entregados con saldo pendiente</h2>
              <p>Pedidos ya entregados que aún no terminan de pagar (todo el historial).</p>
            </div>
          </div>
          {r.deudas.length === 0 ? (
            <Vacio titulo="Nada pendiente">Todos los pedidos entregados están pagados.</Vacio>
          ) : (
            <div className="tabla-env">
              <table className="tabla">
                <thead><tr><th>Pedido</th><th>Cliente</th><th>Entregado</th><th className="derecha">Saldo</th></tr></thead>
                <tbody>
                  {r.deudas.map((p) => (
                    <tr key={p.id}>
                      <td><Link href={`/pedidos/${p.id}`} className="enlace-fila">#{p.id}</Link></td>
                      <td>{p.cliente_nombre}</td>
                      <td className="num">{fechaNumerica(p.fecha_entrega)}</td>
                      <td className="derecha num">{soles(saldo(p))}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr><td colSpan={3}>Total</td><td className="derecha num">{soles(r.deudas.reduce((s, p) => s + saldo(p), 0))}</td></tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
