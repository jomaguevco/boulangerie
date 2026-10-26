"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Pedido } from "@/lib/tipos";
import { capital, cuando, fechaLarga, hoy, sumarDias } from "@/lib/fechas";
import { ENTREGADO } from "@/lib/pasos";
import TarjetaPedido from "@/components/TarjetaPedido";

type Vista = "proximos" | "entregados" | "cancelados";

export default function Calendario() {
  const [vista, setVista] = useState<Vista>("proximos");
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);

  useEffect(() => {
    setPedidos(null);
    let q = supabase.from("pedidos").select("*, pedido_items(*)");
    if (vista === "proximos") q = q.eq("cancelado", false).lt("paso", ENTREGADO).order("fecha_entrega").order("hora_entrega", { nullsFirst: false });
    if (vista === "entregados") q = q.eq("cancelado", false).gte("paso", ENTREGADO).gte("fecha_entrega", sumarDias(hoy(), -60)).order("fecha_entrega", { ascending: false });
    if (vista === "cancelados") q = q.eq("cancelado", true).order("fecha_entrega", { ascending: false }).limit(50);
    q.then(({ data }) => setPedidos((data as Pedido[]) ?? []));
  }, [vista]);

  // Agrupa por día para que se vea como una agenda
  const dias: [string, Pedido[]][] = [];
  for (const p of pedidos ?? []) {
    const ultimo = dias[dias.length - 1];
    if (ultimo && ultimo[0] === p.fecha_entrega) ultimo[1].push(p);
    else dias.push([p.fecha_entrega, [p]]);
  }

  return (
    <>
      <h1>Pedidos</h1>
      <div className="opciones">
        {([["proximos", "Por hacer"], ["entregados", "Entregados"], ["cancelados", "Cancelados"]] as [Vista, string][]).map(([v, t]) => (
          <button key={v} type="button" className="opcion" aria-pressed={vista === v} onClick={() => setVista(v)}>
            {t}
          </button>
        ))}
      </div>

      {!pedidos ? (
        <div className="cargando">Cargando…</div>
      ) : dias.length === 0 ? (
        <div className="tarjeta vacio"><span className="italica">Nada por aquí</span>No hay pedidos en esta lista.</div>
      ) : (
        dias.map(([fecha, lista]) => (
          <section key={fecha} className="columna">
            <div className="fila envolver" style={{ gap: 10, alignItems: "baseline" }}>
              <h2>{capital(fechaLarga(fecha))}</h2>
              <span className="etiqueta">{cuando(fecha)}</span>
            </div>
            <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))" }}>
              {lista.map((p) => <TarjetaPedido key={p.id} p={p} />)}
            </div>
          </section>
        ))
      )}
    </>
  );
}
