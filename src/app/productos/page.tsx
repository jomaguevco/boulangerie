"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Ingrediente, Producto } from "@/lib/tipos";
import { soles } from "@/lib/fechas";
import { normalizarNombre } from "@/lib/pedidos";
import { Cabecera, Chip, Dialogo, Interruptor, MensajeError, Vacio } from "@/components/ui";
import Icono from "@/components/Icono";
import DialogoIngredientes from "@/components/Ingredientes";

type Borrador = { id?: number; nombre: string; categoria: string; precio: string; activo: boolean };

export default function Productos() {
  const [productos, setProductos] = useState<Producto[] | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [categoria, setCategoria] = useState("");
  const [verInactivos, setVerInactivos] = useState(false);
  const [editando, setEditando] = useState<Borrador | null>(null);
  const [errorForm, setErrorForm] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [ingredientes, setIngredientes] = useState<Ingrediente[]>([]);
  const [receta, setReceta] = useState<Producto | null>(null);

  const cargar = useCallback(async () => {
    const { data, error } = await supabase.from("productos").select("*").order("categoria").order("nombre");
    if (error) setError(error.message);
    setProductos((data as Producto[]) ?? []);
  }, []);

  const cargarIngredientes = useCallback(async () => {
    const { data } = await supabase.from("producto_ingredientes").select("*").order("id");
    setIngredientes((data as Ingrediente[]) ?? []);
  }, []);

  useEffect(() => { cargar(); cargarIngredientes(); }, [cargar, cargarIngredientes]);

  const porProducto = useMemo(() => {
    const m = new Map<number, Ingrediente[]>();
    for (const g of ingredientes) m.set(g.producto_id, [...(m.get(g.producto_id) ?? []), g]);
    return m;
  }, [ingredientes]);
  const conocidos = useMemo(() => {
    const m = new Map<string, string>();
    for (const g of ingredientes) if (!m.has(g.nombre.trim().toLowerCase())) m.set(g.nombre.trim().toLowerCase(), g.nombre.trim());
    return Array.from(m.values()).sort((a, b) => a.localeCompare(b, "es"));
  }, [ingredientes]);

  const categorias = useMemo(() => Array.from(new Set((productos ?? []).map((p) => p.categoria))).sort((a, b) => a.localeCompare(b, "es")), [productos]);

  const lista = (productos ?? []).filter((p) =>
    (verInactivos || p.activo) &&
    (!categoria || p.categoria === categoria) &&
    normalizarNombre(p.nombre).includes(normalizarNombre(q)));
  const inactivos = (productos ?? []).filter((p) => !p.activo).length;

  async function cambiarActivo(p: Producto, activo: boolean) {
    setProductos((l) => l?.map((x) => (x.id === p.id ? { ...x, activo } : x)) ?? null);
    const { error } = await supabase.from("productos").update({ activo }).eq("id", p.id);
    if (error) { setError(error.message); cargar(); }
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!editando) return;
    setErrorForm("");
    const precio = Number(editando.precio);
    if (!editando.nombre.trim()) return setErrorForm("Escribe el nombre del producto.");
    if (!editando.categoria.trim()) return setErrorForm("Escribe o elige una categoría.");
    if (editando.precio.trim() === "" || !(precio >= 0)) return setErrorForm("El precio debe ser un número igual o mayor que cero.");
    setGuardando(true);
    const datos = { nombre: editando.nombre.trim(), categoria: editando.categoria.trim(), precio, activo: editando.activo };
    const { error } = editando.id
      ? await supabase.from("productos").update(datos).eq("id", editando.id)
      : await supabase.from("productos").insert(datos);
    setGuardando(false);
    if (error) return setErrorForm("No se pudo guardar: " + error.message);
    setEditando(null);
    cargar();
  }

  const abrir = (b: Borrador) => { setErrorForm(""); setEditando(b); };

  return (
    <>
      <Cabecera titulo="Productos" descripcion="Catálogo y precios. Los productos desactivados no aparecen al crear pedidos, pero se conservan en los pedidos antiguos.">
        <button className="btn btn-primario" onClick={() => abrir({ nombre: "", categoria: categoria || categorias[0] || "Tortas", precio: "", activo: true })}>
          <Icono nombre="mas" tam={18} /> Nuevo producto
        </button>
      </Cabecera>

      {error && <MensajeError>{error}</MensajeError>}

      <section className="tarjeta">
        <div className="filtros">
          <label className="campo ancho">
            Buscar
            <span className="buscador">
              <Icono nombre="buscar" tam={18} />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre del producto" />
            </span>
          </label>
          <label className="campo" style={{ flex: "0 1 220px" }}>
            Categoría
            <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
              <option value="">Todas</option>
              {categorias.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="fila" style={{ minHeight: 40, fontSize: 14, fontWeight: 700, cursor: "pointer" }}>
            <input type="checkbox" checked={verInactivos} onChange={(e) => setVerInactivos(e.target.checked)} />
            Mostrar desactivados ({inactivos})
          </label>
        </div>

        {!productos ? (
          <div className="cargando">Cargando productos…</div>
        ) : lista.length === 0 ? (
          <Vacio titulo="No hay productos para mostrar" />
        ) : (
          <div className="tabla-env">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Categoría</th>
                  <th className="derecha">Precio</th>
                  <th>Activo</th>
                  <th>Ingredientes</th>
                  <th><span className="oculto-visual">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                {lista.map((p) => (
                  <tr key={p.id} className={p.activo ? undefined : "tenue"}>
                    <td className="negrita">{p.nombre}</td>
                    <td>{p.categoria}</td>
                    <td className="derecha num">{soles(Number(p.precio))}</td>
                    <td>
                      <span className="fila" style={{ gap: 10 }}>
                        <Interruptor marcado={p.activo} onCambiar={(v) => cambiarActivo(p, v)} etiqueta={`${p.nombre}: ${p.activo ? "activo" : "desactivado"}`} />
                        {!p.activo && <Chip tono="gris">Desactivado</Chip>}
                      </span>
                    </td>
                    <td>
                      <button className="btn btn-texto btn-chico" style={{ paddingLeft: 0 }} onClick={() => setReceta(p)}
                        title={(porProducto.get(p.id) ?? []).map((g) => `${g.nombre} ${Number(g.cantidad)} ${g.unidad}`).join(", ") || "Sin ingredientes"}>
                        <Icono nombre="lista" tam={16} />
                        {(porProducto.get(p.id)?.length ?? 0) > 0
                          ? `${porProducto.get(p.id)!.length} ingrediente${porProducto.get(p.id)!.length === 1 ? "" : "s"}`
                          : "Agregar"}
                      </button>
                    </td>
                    <td className="derecha">
                      <button className="btn btn-secundario btn-chico"
                        onClick={() => abrir({ id: p.id, nombre: p.nombre, categoria: p.categoria, precio: String(Number(p.precio)), activo: p.activo })}>
                        <Icono nombre="editar" tam={16} /> Editar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr><td colSpan={6}>{lista.length} producto{lista.length === 1 ? "" : "s"}</td></tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      {receta && (
        <DialogoIngredientes
          producto={receta}
          ingredientes={porProducto.get(receta.id) ?? []}
          conocidos={conocidos}
          onCambio={cargarIngredientes}
          onCerrar={() => setReceta(null)}
        />
      )}

      {editando && (
        <Dialogo
          titulo={editando.id ? "Editar producto" : "Nuevo producto"}
          onCerrar={() => setEditando(null)}
          pie={
            <>
              <button type="button" className="btn btn-secundario" onClick={() => setEditando(null)} disabled={guardando}>Cancelar</button>
              <button type="submit" form="form-producto" className="btn btn-primario" disabled={guardando}>{guardando ? "Guardando…" : "Guardar"}</button>
            </>
          }
        >
          <form id="form-producto" onSubmit={guardar} className="columna" style={{ gap: 14 }} noValidate>
            <label className="campo">
              Nombre
              <input type="text" autoFocus value={editando.nombre} onChange={(e) => setEditando({ ...editando, nombre: e.target.value })} />
            </label>
            <label className="campo">
              Categoría <small>Elige una existente o escribe una nueva</small>
              <input type="text" list="categorias" value={editando.categoria} onChange={(e) => setEditando({ ...editando, categoria: e.target.value })} />
              <datalist id="categorias">{categorias.map((c) => <option key={c} value={c} />)}</datalist>
            </label>
            <label className="campo">
              Precio (S/)
              <input type="number" min="0" step="0.5" value={editando.precio} onChange={(e) => setEditando({ ...editando, precio: e.target.value })} />
            </label>
            <label className="fila" style={{ fontSize: 15, cursor: "pointer" }}>
              <input type="checkbox" checked={editando.activo} onChange={(e) => setEditando({ ...editando, activo: e.target.checked })} />
              Activo (se puede elegir al crear pedidos)
            </label>
            {errorForm && <MensajeError>{errorForm}</MensajeError>}
          </form>
        </Dialogo>
      )}
    </>
  );
}
