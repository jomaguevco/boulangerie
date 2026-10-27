"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { Compra } from "@/lib/tipos";
import { fechaTabla, momento } from "@/lib/fechas";
import { cantidadBonita, ingredientesProximos, textoCompra, type CalculoIngredientes } from "@/lib/ingredientes";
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
  const [calculo, setCalculo] = useState<CalculoIngredientes | null>(null);
  const [errorCalculo, setErrorCalculo] = useState("");
  const [agregando, setAgregando] = useState(false);
  const [aviso, setAviso] = useState("");

  const cargar = useCallback(async () => {
    const { data, error } = await supabase.from("compras").select("*, pedidos(cliente_nombre)").order("comprado").order("created_at", { ascending: false });
    if (error) setError(error.message);
    setLista((data as CompraConPedido[]) ?? []);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => {
    ingredientesProximos(7).then(setCalculo).catch((e) => setErrorCalculo((e as Error).message));
  }, []);

  async function agregarIngredientes() {
    if (!calculo) return;
    setAgregando(true);
    setAviso("");
    // Se vuelve a leer la lista para no duplicar lo que ya está pendiente.
    const { data, error } = await supabase.from("compras").select("texto").eq("comprado", false);
    if (error) { setAgregando(false); return setError(error.message); }
    const ya = new Set(((data as { texto: string }[]) ?? []).map((c) => c.texto.trim().toLowerCase()));
    const nuevos = calculo.totales.map(textoCompra).filter((t) => !ya.has(t.trim().toLowerCase()));
    if (nuevos.length) {
      const r = await supabase.from("compras").insert(nuevos.map((texto) => ({ texto })));
      if (r.error) { setAgregando(false); return setError(r.error.message); }
    }
    setAgregando(false);
    const repetidos = calculo.totales.length - nuevos.length;
    setAviso(nuevos.length === 0
      ? "Todo ya estaba en la lista de pendientes."
      : `Se agregaron ${nuevos.length} ingrediente${nuevos.length === 1 ? "" : "s"} a la lista${repetidos ? ` (${repetidos} ya estaba${repetidos === 1 ? "" : "n"})` : ""}.`);
    setFiltro("pendientes");
    cargar();
  }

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
      {aviso && (
        <div className="aviso aviso-verde" role="status">
          <Icono nombre="check" tam={18} />
          <span style={{ flex: 1 }}>{aviso}</span>
          <button className="btn btn-texto btn-chico" onClick={() => setAviso("")} aria-label="Cerrar aviso"><Icono nombre="cerrar" tam={16} /></button>
        </div>
      )}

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

      <section className="tarjeta">
        <div className="tarjeta-cab">
          <div>
            <h2>Ingredientes para los próximos 7 días</h2>
            <p>Suma de los ingredientes de los pedidos por empezar o por comprar, de hoy a 7 días.</p>
          </div>
          <button className="btn btn-verde btn-chico" disabled={!calculo || calculo.totales.length === 0 || agregando} onClick={agregarIngredientes}>
            <Icono nombre="mas" tam={16} /> {agregando ? "Agregando…" : "Agregar todo a la lista de compras"}
          </button>
        </div>

        {errorCalculo ? (
          <div className="tarjeta-cuerpo"><MensajeError>No se pudo calcular: {errorCalculo}</MensajeError></div>
        ) : !calculo ? (
          <div className="cargando">Calculando…</div>
        ) : calculo.pedidos === 0 ? (
          <Vacio titulo="No hay pedidos por preparar en los próximos 7 días" />
        ) : (
          <>
            {(calculo.sinIngredientes.length > 0 || calculo.soloDescripcion > 0) && (
              <div className="tarjeta-cuerpo compacto" style={{ borderBottom: "1px solid var(--linea)" }}>
                <div className="aviso aviso-naranja">
                  <Icono nombre="alerta" tam={18} />
                  <span>
                    {calculo.sinIngredientes.length > 0 && (
                      <>
                        {calculo.sinIngredientes.length === 1 ? "Este producto aún no tiene" : "Estos productos aún no tienen"} ingredientes,
                        así que no se suman: <strong>{calculo.sinIngredientes.join(", ")}</strong>.{" "}
                        <Link href="/productos">Agregarlos en Productos</Link>.
                      </>
                    )}
                    {calculo.sinIngredientes.length > 0 && calculo.soloDescripcion > 0 && " "}
                    {calculo.soloDescripcion > 0 && (
                      <>{calculo.soloDescripcion === 1 ? "Un pedido es" : `${calculo.soloDescripcion} pedidos son`} solo con descripción (fuera de catálogo) y no se pueden calcular.</>
                    )}
                  </span>
                </div>
              </div>
            )}
            {calculo.totales.length === 0 ? (
              <Vacio titulo="Nada que sumar todavía">
                <span className="chico">Carga los ingredientes de tus productos para que la lista se arme sola.</span>
              </Vacio>
            ) : (
              <div className="tabla-env">
                <table className="tabla">
                  <thead>
                    <tr>
                      <th>Ingrediente</th>
                      <th className="derecha">Cantidad total</th>
                      <th>Unidad</th>
                      <th>Pedidos que lo usan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {calculo.totales.map((t) => (
                      <tr key={t.clave}>
                        <td className="negrita">{t.nombre}</td>
                        <td className="derecha num">{cantidadBonita(t.cantidad)}</td>
                        <td>{t.unidad || <span className="suave">—</span>}</td>
                        <td>
                          <span className="fila envolver" style={{ gap: "4px 12px" }}>
                            {t.pedidos.map((p) => (
                              <Link key={p.id} href={`/pedidos/${p.id}`} className="chico" title={`Entrega: ${fechaTabla(p.fecha_entrega)}`}>
                                #{p.id} · {p.cliente_nombre}
                              </Link>
                            ))}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr><td colSpan={4}>{calculo.totales.length} ingrediente{calculo.totales.length === 1 ? "" : "s"} · {calculo.pedidos} pedido{calculo.pedidos === 1 ? "" : "s"}</td></tr>
                  </tfoot>
                </table>
              </div>
            )}
          </>
        )}
      </section>

      {limpiar && (
        <Confirmar titulo="¿Borrar lo ya comprado?" texto={`Se eliminarán ${comprados} elemento${comprados === 1 ? "" : "s"} marcados como comprados.`}
          confirmar="Borrar" peligro ocupado={ocupado} onCancelar={() => setLimpiar(false)} onConfirmar={borrarComprados} />
      )}
    </>
  );
}
