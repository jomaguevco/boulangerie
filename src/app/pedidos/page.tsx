"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { Pedido } from "@/lib/tipos";
import { fechaTabla, hoy, hora, soles } from "@/lib/fechas";
import { cargarPedidos, coincide, resumenItems, saldo, telefonoBonito } from "@/lib/pedidos";
import { ENTREGADO } from "@/lib/pasos";
import { descargarPedidosCsv } from "@/lib/csv";
import { Cabecera, ChipEstado, MensajeError, Vacio } from "@/components/ui";
import Icono from "@/components/Icono";

type Estado = "por-hacer" | "entregados" | "cancelados" | "todos";

const ESTADOS: { v: Estado; texto: string }[] = [
  { v: "por-hacer", texto: "Por hacer" },
  { v: "entregados", texto: "Entregados" },
  { v: "cancelados", texto: "Cancelados" },
  { v: "todos", texto: "Todos" },
];

function filtroEstado(p: Pedido, e: Estado) {
  if (e === "todos") return true;
  if (e === "cancelados") return p.cancelado;
  if (p.cancelado) return false;
  return e === "entregados" ? p.paso >= ENTREGADO : p.paso < ENTREGADO;
}

export default function PaginaPedidos() {
  return (
    <Suspense fallback={<div className="cargando">Cargando…</div>}>
      <Pedidos />
    </Suspense>
  );
}

function Pedidos() {
  const router = useRouter();
  const params = useSearchParams();
  const estadoUrl = params.get("estado") as Estado | null;

  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState(params.get("q") ?? "");
  const [estado, setEstado] = useState<Estado>(ESTADOS.some((e) => e.v === estadoUrl) ? estadoUrl! : "por-hacer");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [asc, setAsc] = useState(estadoUrl !== "todos" && estadoUrl !== "entregados");

  useEffect(() => {
    cargarPedidos().then(setPedidos).catch((e) => setError((e as Error).message));
  }, []);

  const lista = useMemo(() => {
    const r = (pedidos ?? []).filter((p) =>
      filtroEstado(p, estado) &&
      coincide(p, q) &&
      (!desde || p.fecha_entrega >= desde) &&
      (!hasta || p.fecha_entrega <= hasta));
    r.sort((a, b) => {
      const c = a.fecha_entrega.localeCompare(b.fecha_entrega) || (a.hora_entrega ?? "99").localeCompare(b.hora_entrega ?? "99") || a.id - b.id;
      return asc ? c : -c;
    });
    return r;
  }, [pedidos, estado, q, desde, hasta, asc]);

  const sumaTotal = lista.filter((p) => !p.cancelado).reduce((s, p) => s + Number(p.total), 0);
  const sumaSaldo = lista.filter((p) => !p.cancelado).reduce((s, p) => s + saldo(p), 0);
  const hayFiltros = q || desde || hasta || estado !== "por-hacer";

  function elegirEstado(e: Estado) {
    setEstado(e);
    setAsc(e === "por-hacer");
  }

  return (
    <>
      <Cabecera titulo="Pedidos" descripcion="Todos los pedidos de la pastelería. Haz clic en una fila para ver el detalle.">
        <button className="btn btn-secundario" disabled={!lista.length} onClick={() => descargarPedidosCsv(lista, `pedidos-${hoy()}.csv`)}>
          <Icono nombre="descargar" tam={18} /> Exportar CSV
        </button>
        <Link href="/pedidos/nuevo" className="btn btn-primario"><Icono nombre="mas" tam={18} /> Nuevo pedido</Link>
      </Cabecera>

      {error && <MensajeError>No se pudieron cargar los pedidos: {error}</MensajeError>}

      <section className="tarjeta">
        <div className="filtros">
          <label className="campo ancho">
            Buscar
            <span className="buscador">
              <Icono nombre="buscar" tam={18} />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cliente, teléfono o n.º de pedido" />
            </span>
          </label>
          <div className="campo" style={{ flex: "0 0 auto" }}>
            Estado
            <div className="segmentos" role="group" aria-label="Estado">
              {ESTADOS.map((e) => (
                <button key={e.v} type="button" aria-pressed={estado === e.v} onClick={() => elegirEstado(e.v)}>{e.texto}</button>
              ))}
            </div>
          </div>
          <label className="campo">
            Entrega desde
            <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
          </label>
          <label className="campo">
            Hasta
            <input type="date" value={hasta} min={desde || undefined} onChange={(e) => setHasta(e.target.value)} />
          </label>
          {hayFiltros && (
            <button type="button" className="btn btn-texto" onClick={() => { setQ(""); setDesde(""); setHasta(""); elegirEstado("por-hacer"); }}>
              Limpiar filtros
            </button>
          )}
        </div>

        {!pedidos ? (
          <div className="cargando">Cargando pedidos…</div>
        ) : lista.length === 0 ? (
          <Vacio titulo="No hay pedidos con estos filtros">Prueba con otra búsqueda o cambia el estado.</Vacio>
        ) : (
          <div className="tabla-env">
            <table className="tabla">
              <thead>
                <tr>
                  <th>N.º</th>
                  <th aria-sort={asc ? "ascending" : "descending"}>
                    <button type="button" className="th-orden" onClick={() => setAsc((a) => !a)} title="Ordenar por fecha">
                      Entrega <Icono nombre={asc ? "arriba" : "abajo"} tam={14} />
                    </button>
                  </th>
                  <th>Cliente</th>
                  <th>Detalle</th>
                  <th className="derecha">Total</th>
                  <th className="derecha">Saldo</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((p) => (
                  <tr key={p.id} className={`clic${p.cancelado ? " tenue" : ""}`} onClick={() => router.push(`/pedidos/${p.id}`)}>
                    <td><Link href={`/pedidos/${p.id}`} className="enlace-fila" onClick={(e) => e.stopPropagation()}>#{p.id}</Link></td>
                    <td className="num">
                      {fechaTabla(p.fecha_entrega)} <span className="suave">{p.fecha_entrega.slice(0, 4)}</span>
                      {p.hora_entrega && <span className="sub">{hora(p.hora_entrega)}</span>}
                    </td>
                    <td>
                      {p.cliente_nombre}
                      {p.cliente_telefono && <span className="sub">{telefonoBonito(p.cliente_telefono)}</span>}
                    </td>
                    <td><div className="recorte" title={resumenItems(p)}>{resumenItems(p)}</div></td>
                    <td className="derecha num">{soles(Number(p.total))}</td>
                    <td className="derecha num">{saldo(p) > 0 ? soles(saldo(p)) : <span className="suave">—</span>}</td>
                    <td><ChipEstado p={p} /></td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4}>{lista.length} pedido{lista.length === 1 ? "" : "s"}{estado === "todos" || estado === "cancelados" ? " (los totales no incluyen cancelados)" : ""}</td>
                  <td className="derecha num">{soles(sumaTotal)}</td>
                  <td className="derecha num">{soles(sumaSaldo)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
