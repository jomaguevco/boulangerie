"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Producto } from "@/lib/tipos";

const vacio = { nombre: "", categoria: "Tortas", precio: "" };

export default function Productos() {
  const [lista, setLista] = useState<Producto[] | null>(null);
  const [editando, setEditando] = useState<number | "nuevo" | null>(null);
  const [form, setForm] = useState(vacio);

  const cargar = useCallback(async () => {
    const { data } = await supabase.from("productos").select("*").eq("activo", true).order("categoria").order("nombre");
    setLista((data as Producto[]) ?? []);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  const categorias = Array.from(new Set(["Tortas", "Tartas", "Postres", ...(lista ?? []).map((p) => p.categoria)]));

  function abrir(p?: Producto) {
    setEditando(p ? p.id : "nuevo");
    setForm(p ? { nombre: p.nombre, categoria: p.categoria, precio: String(p.precio) } : vacio);
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!form.nombre.trim()) return;
    const datos = { nombre: form.nombre.trim(), categoria: form.categoria.trim() || "Tortas", precio: Number(form.precio || 0) };
    if (editando === "nuevo") await supabase.from("productos").insert(datos);
    else await supabase.from("productos").update(datos).eq("id", editando!);
    setEditando(null);
    cargar();
  }

  async function quitar() {
    await supabase.from("productos").update({ activo: false }).eq("id", editando!);
    setEditando(null);
    cargar();
  }

  return (
    <>
      <div className="fila entre envolver">
        <h1>Productos y precios</h1>
        <button className="btn btn-accion" onClick={() => abrir()}>+ Agregar producto</button>
      </div>
      <p className="suave" style={{ margin: 0 }}>Estos aparecen al anotar un pedido nuevo. Toca uno para cambiar su precio.</p>

      {!lista ? <div className="cargando">Cargando…</div> : (
        categorias.filter((c) => lista.some((p) => p.categoria === c)).map((c) => (
          <section key={c} className="columna">
            <h2>{c}</h2>
            <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }}>
              {lista.filter((p) => p.categoria === c).map((p) => (
                <button key={p.id} type="button" className="tarjeta" onClick={() => abrir(p)}
                  style={{ cursor: "pointer", textAlign: "left", fontFamily: "inherit", display: "flex", flexDirection: "column", gap: 6 }}>
                  <span style={{ fontSize: 19, fontWeight: 500, color: "var(--charbon)" }}>{p.nombre}</span>
                  <span className="italica" style={{ fontSize: 28, color: "var(--pistache)" }}>S/ {Number(p.precio).toFixed(2)}</span>
                </button>
              ))}
            </div>
          </section>
        ))
      )}

      {editando !== null && (
        <div className="velo" role="dialog" aria-modal="true" aria-labelledby="prod-titulo">
          <form className="dialogo" onSubmit={guardar}>
            <h2 id="prod-titulo">{editando === "nuevo" ? "Nuevo producto" : "Cambiar producto"}</h2>
            <label className="campo"><span>Nombre</span>
              <input value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} placeholder="Ej.: Torta de fresa 1 kg" required />
            </label>
            <label className="campo"><span>Precio (S/)</span>
              <input type="number" inputMode="decimal" min="0" step="0.5" value={form.precio} onChange={(e) => setForm({ ...form, precio: e.target.value })} />
            </label>
            <div className="campo"><span>Tipo</span>
              <div className="opciones">
                {categorias.map((c) => (
                  <button key={c} type="button" className="opcion" aria-pressed={form.categoria === c} onClick={() => setForm({ ...form, categoria: c })}>{c}</button>
                ))}
              </div>
            </div>
            <button className="btn btn-accion btn-grande btn-ancho">Guardar</button>
            <button type="button" className="btn btn-blanco btn-ancho" onClick={() => setEditando(null)}>Cancelar</button>
            {editando !== "nuevo" && (
              <button type="button" className="btn btn-peligro btn-ancho" onClick={quitar}>Ya no vendo este producto</button>
            )}
          </form>
        </div>
      )}
    </>
  );
}
