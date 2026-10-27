"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { Compra } from "@/lib/tipos";
import { momento } from "@/lib/fechas";
import { Cabecera, Chip, Confirmar, MensajeError, Vacio } from "@/components/ui";
import Icono from "@/components/Icono";

type CompraConPedido = Compra & { pedidos: { cliente_nombre: string } | null };
type Filtro = "pendientes" | "comprados" | "todos";

export default function Compras() {
  const [lista, setLista] = useState<CompraConPedido[] | null>(null);
  const [error, setError] = useState("");
  const [texto, setTexto] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("pendientes");
  const [limpiar, setLimpiar] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    const { data, error } = await supabase.from("compras").select("*, pedidos(cliente_nombre)").order("comprado").order("created_at", { ascending: false });
    if (error) setError(error.message);
    setLista((data as CompraConPedido[]) ?? []);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  async function agregar(e: React.FormEvent) {
    e.preventDefault();
    if (!texto.trim()) return;
    const { error } = await supabase.from("compras").insert({ texto: texto.trim() });
    if (error) return setError(error.message);
    setTexto("");
    cargar();
  }

  async function marcar(c: Compra) {
    setLista((l) => l?.map((x) => (x.id === c.id ? { ...x, comprado: !c.comprado } : x)) ?? null);
    const { error } = await supabase.from("compras").update({ comprado: !c.comprado }).eq("id", c.id);
    if (error) { setError(error.message); cargar(); }
  }

  async function borrar(c: Compra) {
    setLista((l) => l?.filter((x) => x.id !== c.id) ?? null);
    const { error } = await supabase.from("compras").delete().eq("id", c.id);
    if (error) { setError(error.message); cargar(); }
  }

  async function borrarComprados() {
    setOcupado(true);
    const { error } = await supabase.from("compras").delete().eq("comprado", true);
    setOcupado(false);
    setLimpiar(false);
    if (error) setError(error.message);
    cargar();
  }

  const pendientes = lista?.filter((c) => !c.comprado).length ?? 0;
  const comprados = lista?.filter((c) => c.comprado).length ?? 0;
  const visibles = (lista ?? []).filter((c) => filtro === "todos" || (filtro === "pendientes" ? !c.comprado : c.comprado));

  return (
    <>
      <Cabecera titulo="Compras" descripcion="Lista de insumos por comprar. Es la misma lista que se usa en la app del celular.">
        <button className="btn btn-secundario" disabled={comprados === 0} onClick={() => setLimpiar(true)}>
          <Icono nombre="basura" tam={18} /> Borrar comprados ({comprados})
        </button>
      </Cabecera>

      {error && <MensajeError>{error}</MensajeError>}

      <section className="tarjeta">
        <form onSubmit={agregar} className="filtros">
          <label className="campo ancho">
            Agregar a la lista
            <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Ej.: 2 kg de azúcar" />
          </label>
          <button className="btn btn-primario" disabled={!texto.trim()}><Icono nombre="mas" tam={18} /> Agregar</button>
          <div className="segmentos" role="group" aria-label="Mostrar" style={{ marginLeft: "auto" }}>
            <button type="button" aria-pressed={filtro === "pendientes"} onClick={() => setFiltro("pendientes")}>Pendientes ({pendientes})</button>
            <button type="button" aria-pressed={filtro === "comprados"} onClick={() => setFiltro("comprados")}>Comprados ({comprados})</button>
            <button type="button" aria-pressed={filtro === "todos"} onClick={() => setFiltro("todos")}>Todos</button>
          </div>
        </form>

        {!lista ? (
          <div className="cargando">Cargando…</div>
        ) : visibles.length === 0 ? (
          <Vacio titulo={filtro === "pendientes" ? "No falta comprar nada" : "No hay elementos"} />
        ) : (
          <div className="tabla-env">
            <table className="tabla">
              <thead>
                <tr>
                  <th style={{ width: 48 }}><span className="oculto-visual">Comprado</span></th>
                  <th>Artículo</th>
                  <th>Pedido</th>
                  <th>Agregado</th>
                  <th>Estado</th>
                  <th><span className="oculto-visual">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((c) => (
                  <tr key={c.id} className={c.comprado ? "tenue" : undefined}>
                    <td>
                      <input type="checkbox" checked={c.comprado} onChange={() => marcar(c)} aria-label={`Marcar «${c.texto}» como ${c.comprado ? "pendiente" : "comprado"}`} />
                    </td>
                    <td style={{ textDecoration: c.comprado ? "line-through" : undefined }}>{c.texto}</td>
                    <td>
                      {c.pedido_id ? (
                        <Link href={`/pedidos/${c.pedido_id}`}>#{c.pedido_id}{c.pedidos ? ` · ${c.pedidos.cliente_nombre}` : ""}</Link>
                      ) : <span className="suave">—</span>}
                    </td>
                    <td className="num suave">{momento(c.created_at)}</td>
                    <td><Chip tono={c.comprado ? "verde" : "naranja"}>{c.comprado ? "Comprado" : "Pendiente"}</Chip></td>
                    <td className="derecha">
                      <button className="btn btn-texto btn-icono btn-chico" title="Eliminar" aria-label={`Eliminar «${c.texto}»`} onClick={() => borrar(c)}>
                        <Icono nombre="basura" tam={18} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {limpiar && (
        <Confirmar titulo="¿Borrar lo ya comprado?" texto={`Se eliminarán ${comprados} elemento${comprados === 1 ? "" : "s"} marcados como comprados.`}
          confirmar="Borrar" peligro ocupado={ocupado} onCancelar={() => setLimpiar(false)} onConfirmar={borrarComprados} />
      )}
    </>
  );
}
