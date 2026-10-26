"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { Compra } from "@/lib/tipos";

type CompraConPedido = Compra & { pedidos: { cliente_nombre: string } | null };

export default function Compras() {
  const [lista, setLista] = useState<CompraConPedido[] | null>(null);
  const [texto, setTexto] = useState("");

  const cargar = useCallback(async () => {
    const { data } = await supabase.from("compras").select("*, pedidos(cliente_nombre)").order("comprado").order("created_at");
    setLista((data as CompraConPedido[]) ?? []);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  async function agregar(e: React.FormEvent) {
    e.preventDefault();
    if (!texto.trim()) return;
    await supabase.from("compras").insert({ texto: texto.trim() });
    setTexto("");
    cargar();
  }

  async function marcar(c: Compra) {
    setLista((l) => l?.map((x) => (x.id === c.id ? { ...x, comprado: !c.comprado } : x)) ?? null);
    await supabase.from("compras").update({ comprado: !c.comprado }).eq("id", c.id);
  }

  async function limpiar() {
    await supabase.from("compras").delete().eq("comprado", true);
    cargar();
  }

  const faltan = lista?.filter((c) => !c.comprado) ?? [];
  const listos = lista?.filter((c) => c.comprado) ?? [];

  return (
    <>
      <div>
        <h1>Lista de compras</h1>
        <p className="italica" style={{ fontSize: 22, color: "var(--pistache)", margin: "6px 0 0" }}>Lo que falta comprar para los pedidos</p>
      </div>

      <form onSubmit={agregar} className="fila" style={{ alignItems: "stretch" }}>
        <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Ej.: 2 kg de azúcar" aria-label="Qué hay que comprar" />
        <button className="btn btn-accion" style={{ flexShrink: 0 }}>Anotar</button>
      </form>

      {!lista ? (
        <div className="cargando">Cargando…</div>
      ) : (
        <>
          {faltan.length === 0 ? (
            <div className="tarjeta vacio"><span className="italica">¡Todo comprado!</span>No falta nada.</div>
          ) : (
            <ul className="tarjeta" style={{ listStyle: "none", margin: 0, padding: 8 }}>
              {faltan.map((c) => <Item key={c.id} c={c} marcar={marcar} />)}
            </ul>
          )}
          {listos.length > 0 && (
            <section className="columna">
              <h3>Ya comprado</h3>
              <ul className="tarjeta" style={{ listStyle: "none", margin: 0, padding: 8, boxShadow: "none" }}>
                {listos.map((c) => <Item key={c.id} c={c} marcar={marcar} />)}
              </ul>
              <button className="btn btn-blanco" style={{ alignSelf: "flex-start" }} onClick={limpiar}>Borrar lo ya comprado</button>
            </section>
          )}
        </>
      )}
    </>
  );
}

function Item({ c, marcar }: { c: CompraConPedido; marcar: (c: Compra) => void }) {
  return (
    <li style={{ borderBottom: "1px solid var(--linea)" }}>
      <label className="fila" style={{ padding: "14px 10px", cursor: "pointer", gap: 16, minHeight: 64 }}>
        <input type="checkbox" checked={c.comprado} onChange={() => marcar(c)} style={{ width: 32, height: 32, minHeight: 0, accentColor: "var(--pistache)", flexShrink: 0 }} />
        <span style={{ flex: 1, fontSize: 20, textDecoration: c.comprado ? "line-through" : undefined, color: c.comprado ? "var(--gris)" : undefined }}>
          {c.texto}
          {c.pedidos && c.pedido_id && (
            <Link href={`/pedido/${c.pedido_id}`} className="suave" style={{ display: "block", fontSize: 15 }} onClick={(e) => e.stopPropagation()}>
              para el pedido de {c.pedidos.cliente_nombre}
            </Link>
          )}
        </span>
      </label>
    </li>
  );
}
