"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Pedido } from "@/lib/tipos";
import { capital, diasHasta, faltan, fechaLarga, fechaTabla, hoy, hora, inicioSemana, nombreMes, soles, sumarDias } from "@/lib/fechas";
import { atrasado, cargarPedidos, resumenItems, saldo } from "@/lib/pedidos";
import { ENTREGADO } from "@/lib/pasos";
import { Cabecera, ChipEstado, Kpi, MensajeError, Vacio } from "@/components/ui";
import Icono from "@/components/Icono";

export default function Resumen() {
  const router = useRouter();
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    cargarPedidos().then(setPedidos).catch((e) => setError((e as Error).message));
  }, []);

  const d = useMemo(() => {
    const lista = (pedidos ?? []).filter((p) => !p.cancelado);
    const h = hoy();
    const manana = sumarDias(h, 1);
    const mes = h.slice(0, 7);
    const lunes = inicioSemana(h);
    const domingo = sumarDias(lunes, 6);
    const delMes = lista.filter((p) => p.fecha_entrega.startsWith(mes));
    const conSaldo = lista.filter((p) => saldo(p) > 0);
    const porFecha = (a: Pedido, b: Pedido) =>
      a.fecha_entrega.localeCompare(b.fecha_entrega) || (a.hora_entrega ?? "99").localeCompare(b.hora_entrega ?? "99");
    return {
      mes,
      ventasMes: delMes.reduce((s, p) => s + Number(p.total), 0),
      pedidosMes: delMes.length,
      semana: lista.filter((p) => p.fecha_entrega >= lunes && p.fecha_entrega <= domingo).length,
      lunes, domingo,
      porCobrar: conSaldo.reduce((s, p) => s + saldo(p), 0),
      conSaldo: conSaldo.length,
      entregasHoy: lista.filter((p) => p.fecha_entrega === h && p.paso < ENTREGADO).length,
      entregasManana: lista.filter((p) => p.fecha_entrega === manana && p.paso < ENTREGADO).length,
      proximas: lista.filter((p) => p.paso < ENTREGADO && p.fecha_entrega >= h && p.fecha_entrega <= sumarDias(h, 7)).sort(porFecha),
      atrasados: lista.filter(atrasado).sort(porFecha),
    };
  }, [pedidos]);

  return (
    <>
      <Cabecera titulo="Resumen" descripcion={`${capital(fechaLarga(hoy()))} · cómo va el negocio y qué se viene.`}>
        <Link href="/pedidos/nuevo" className="btn btn-primario"><Icono nombre="mas" tam={18} /> Nuevo pedido</Link>
      </Cabecera>

      {error && <MensajeError>No se pudieron cargar los datos: {error}</MensajeError>}

      <section className="kpis" aria-label="Indicadores">
        <Kpi etiqueta={`Ventas de ${nombreMes(d.mes).split(" ")[0]}`} icono="dinero" valor={pedidos ? soles(d.ventasMes) : "…"}
          detalle={`${d.pedidosMes} pedido${d.pedidosMes === 1 ? "" : "s"} con entrega este mes`} />
        <Kpi etiqueta="Pedidos esta semana" icono="calendario" valor={pedidos ? d.semana : "…"}
          detalle={`Del ${fechaTabla(d.lunes)} al ${fechaTabla(d.domingo)}`} />
        <Kpi etiqueta="Por cobrar" icono="dinero" abricot valor={pedidos ? soles(d.porCobrar) : "…"}
          detalle={`${d.conSaldo} pedido${d.conSaldo === 1 ? "" : "s"} con saldo pendiente`} />
        <Kpi etiqueta="Entregas hoy / mañana" icono="camion" valor={pedidos ? `${d.entregasHoy} / ${d.entregasManana}` : "…"}
          detalle="Pedidos aún no entregados" />
      </section>

      {d.atrasados.length > 0 && (
        <section className="tarjeta" style={{ borderColor: "#F1C2BC" }}>
          <div className="tarjeta-cab">
            <div>
              <h2 style={{ color: "var(--alerta)" }}>Atrasados ({d.atrasados.length})</h2>
              <p>Su fecha de entrega ya pasó y no están marcados como entregados.</p>
            </div>
          </div>
          <TablaPedidos lista={d.atrasados} abrir={(id) => router.push(`/pedidos/${id}`)} />
        </section>
      )}

      <section className="tarjeta">
        <div className="tarjeta-cab">
          <div>
            <h2>Próximas entregas</h2>
            <p>Pedidos pendientes para los próximos 7 días.</p>
          </div>
          <Link href="/pedidos" className="btn btn-secundario btn-chico">Ver todos los pedidos</Link>
        </div>
        {!pedidos ? (
          <div className="cargando">Cargando…</div>
        ) : d.proximas.length === 0 ? (
          <Vacio titulo="No hay entregas pendientes esta semana" />
        ) : (
          <TablaPedidos lista={d.proximas} abrir={(id) => router.push(`/pedidos/${id}`)} />
        )}
      </section>
    </>
  );
}

function TablaPedidos({ lista, abrir }: { lista: Pedido[]; abrir: (id: number) => void }) {
  return (
    <div className="tabla-env">
      <table className="tabla">
        <thead>
          <tr>
            <th>Entrega</th>
            <th>Pedido</th>
            <th>Cliente</th>
            <th>Detalle</th>
            <th className="derecha">Saldo</th>
            <th>Estado</th>
          </tr>
        </thead>
        <tbody>
          {lista.map((p) => {
            const n = diasHasta(p.fecha_entrega);
            return (
              <tr key={p.id} className="clic" onClick={() => abrir(p.id)}>
                <td>
                  <span className="negrita">{fechaTabla(p.fecha_entrega)}</span>
                  <span className="sub">{[hora(p.hora_entrega), n <= 1 ? faltan(p.fecha_entrega) : ""].filter(Boolean).join(" · ")}</span>
                </td>
                <td><Link href={`/pedidos/${p.id}`} className="enlace-fila" onClick={(e) => e.stopPropagation()}>#{p.id}</Link></td>
                <td>{p.cliente_nombre}</td>
                <td><div className="recorte" title={resumenItems(p)}>{resumenItems(p)}</div></td>
                <td className="derecha num">{saldo(p) > 0 ? soles(saldo(p)) : <span className="suave">Pagado</span>}</td>
                <td><ChipEstado p={p} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
