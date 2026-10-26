"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { Pedido } from "@/lib/tipos";
import { capital, fechaLarga, hoy, sumarDias } from "@/lib/fechas";
import { ENTREGADO } from "@/lib/pasos";
import TarjetaPedido from "@/components/TarjetaPedido";

function saludo() {
  const h = Number(new Intl.DateTimeFormat("es-PE", { hour: "numeric", hourCycle: "h23", timeZone: "America/Lima" }).format(new Date()));
  return h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches";
}

function Seccion({ titulo, sub, pedidos, vacio }: { titulo: string; sub?: string; pedidos: Pedido[]; vacio: string }) {
  return (
    <section className="columna">
      <div>
        <h2>{titulo}</h2>
        {sub && <p className="suave" style={{ margin: "4px 0 0" }}>{sub}</p>}
      </div>
      {pedidos.length === 0 ? (
        <div className="tarjeta vacio" style={{ boxShadow: "none" }}>{vacio}</div>
      ) : (
        <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))" }}>
          {pedidos.map((p) => <TarjetaPedido key={p.id} p={p} />)}
        </div>
      )}
    </section>
  );
}

export default function Hoy() {
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);
  const h = hoy();
  const manana = sumarDias(h, 1);

  useEffect(() => {
    supabase
      .from("pedidos")
      .select("*, pedido_items(*)")
      .eq("cancelado", false)
      .or(`paso.lt.${ENTREGADO},fecha_entrega.gte.${h}`)
      .order("fecha_entrega")
      .order("hora_entrega", { nullsFirst: false })
      .then(({ data }) => setPedidos((data as Pedido[]) ?? []));
  }, [h]);

  if (!pedidos) return <div className="cargando">Cargando pedidos…</div>;

  const pendientes = pedidos.filter((p) => p.paso < ENTREGADO);
  const atrasados = pendientes.filter((p) => p.fecha_entrega < h);
  const deHoy = pedidos.filter((p) => p.fecha_entrega === h);
  const deManana = pendientes.filter((p) => p.fecha_entrega === manana);
  const proximos = pendientes.filter((p) => p.fecha_entrega > manana).slice(0, 6);
  const hoyPendientes = deHoy.filter((p) => p.paso < ENTREGADO).length;

  return (
    <>
      <section className="columna" style={{ gap: 6 }}>
        <span className="etiqueta">{saludo()}</span>
        <h1>Hoy es {capital(fechaLarga(h))}</h1>
        <p className="italica" style={{ fontSize: 24, color: "var(--pistache)", margin: 0 }}>
          {hoyPendientes === 0
            ? "No tienes entregas pendientes para hoy"
            : hoyPendientes === 1
              ? "Tienes 1 pedido para entregar hoy"
              : `Tienes ${hoyPendientes} pedidos para entregar hoy`}
        </p>
      </section>

      <Link href="/nuevo" className="btn btn-accion btn-grande" style={{ alignSelf: "flex-start" }}>
        <span style={{ fontSize: 28 }} aria-hidden="true">+</span> Anotar pedido nuevo
      </Link>

      {atrasados.length > 0 && (
        <Seccion
          titulo="⚠️ Se pasó la fecha"
          sub="Estos pedidos ya debían entregarse. Márcalos como entregados o cámbiales la fecha."
          pedidos={atrasados}
          vacio=""
        />
      )}

      <Seccion titulo="Para entregar HOY" pedidos={deHoy} vacio="Nada para hoy. ¡A descansar o adelantar!" />
      <Seccion
        titulo="Para MAÑANA"
        sub={capital(fechaLarga(manana))}
        pedidos={deManana}
        vacio="Nada para mañana todavía."
      />
      {proximos.length > 0 && (
        <Seccion titulo="Más adelante" sub="Todavía no hay que hacerlos" pedidos={proximos} vacio="" />
      )}
      <Link href="/calendario" className="btn btn-blanco" style={{ alignSelf: "flex-start" }}>
        Ver todos los pedidos 📅
      </Link>
    </>
  );
}
