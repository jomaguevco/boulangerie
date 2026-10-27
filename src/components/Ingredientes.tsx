"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Ingrediente, Producto } from "@/lib/tipos";
import { UNIDADES, cantidadBonita } from "@/lib/ingredientes";
import Icono from "./Icono";
import { Dialogo, MensajeError, Vacio } from "./ui";

const num = (v: string) => (v.trim() === "" ? NaN : Number(v.replace(",", ".")));

function FilaIngrediente({
  g, onGuardado, onBorrar, onError,
}: { g: Ingrediente; onGuardado: (g: Ingrediente) => void; onBorrar: (g: Ingrediente) => void; onError: (m: string) => void }) {
  const [nombre, setNombre] = useState(g.nombre);
  const [cantidad, setCantidad] = useState(cantidadBonita(g.cantidad));
  const [unidad, setUnidad] = useState(g.unidad);
  const [guardado, setGuardado] = useState(false);

  async function guardar() {
    const c = num(cantidad);
    const n = nombre.trim();
    const u = unidad.trim();
    if (n === g.nombre && c === Number(g.cantidad) && u === g.unidad) return;
    if (!n) { setNombre(g.nombre); return onError("El ingrediente necesita un nombre."); }
    if (!(c >= 0)) { setCantidad(cantidadBonita(g.cantidad)); return onError("La cantidad debe ser un número igual o mayor que cero."); }
    const cambio = { nombre: n, cantidad: c, unidad: u || "g" };
    const { error } = await supabase.from("producto_ingredientes").update(cambio).eq("id", g.id);
    if (error) return onError("No se pudo guardar: " + error.message);
    onError("");
    onGuardado({ ...g, ...cambio });
    setGuardado(true);
    setTimeout(() => setGuardado(false), 1500);
  }

  return (
    <tr>
      <td><input type="text" aria-label="Ingrediente" value={nombre} onChange={(e) => setNombre(e.target.value)} onBlur={guardar} list="ingredientes-conocidos" /></td>
      <td style={{ width: 120 }}>
        <input type="number" min="0" step="any" inputMode="decimal" aria-label={`Cantidad de ${g.nombre}`} value={cantidad}
          onChange={(e) => setCantidad(e.target.value)} onBlur={guardar} />
      </td>
      <td style={{ width: 120 }}>
        <input type="text" aria-label={`Unidad de ${g.nombre}`} value={unidad} list="unidades"
          onChange={(e) => setUnidad(e.target.value)} onBlur={guardar} />
      </td>
      <td className="derecha" style={{ width: 72 }}>
        <span className="fila" style={{ gap: 4, justifyContent: "flex-end" }}>
          {guardado && <span className="suave chico" role="status" title="Guardado"><Icono nombre="check" tam={16} /></span>}
          <button type="button" className="btn btn-texto btn-icono btn-chico" title="Quitar" aria-label={`Quitar ${g.nombre}`} onClick={() => onBorrar(g)}>
            <Icono nombre="basura" tam={18} />
          </button>
        </span>
      </td>
    </tr>
  );
}

/** Diálogo para cargar los ingredientes de UNA unidad de un producto. Los cambios se guardan al momento. */
export default function DialogoIngredientes({
  producto, ingredientes, conocidos, onCambio, onCerrar,
}: {
  producto: Producto;
  ingredientes: Ingrediente[];
  conocidos: string[];
  onCambio: () => void;
  onCerrar: () => void;
}) {
  const [lista, setLista] = useState<Ingrediente[]>(ingredientes);
  const [nombre, setNombre] = useState("");
  const [cantidad, setCantidad] = useState("");
  const [unidad, setUnidad] = useState("g");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function agregar(e: React.FormEvent) {
    e.preventDefault();
    const n = nombre.trim();
    const c = num(cantidad);
    if (!n) return setError("Escribe el nombre del ingrediente.");
    if (!(c >= 0)) return setError("La cantidad debe ser un número igual o mayor que cero.");
    setOcupado(true);
    const { data, error } = await supabase.from("producto_ingredientes")
      .insert({ producto_id: producto.id, nombre: n, cantidad: c, unidad: unidad.trim() || "g" })
      .select("*").single();
    setOcupado(false);
    if (error) return setError("No se pudo agregar: " + error.message);
    setError("");
    setLista((l) => [...l, data as Ingrediente]);
    setNombre("");
    setCantidad("");
    onCambio();
  }

  async function borrar(g: Ingrediente) {
    setLista((l) => l.filter((x) => x.id !== g.id));
    const { error } = await supabase.from("producto_ingredientes").delete().eq("id", g.id);
    if (error) { setError("No se pudo quitar: " + error.message); setLista((l) => [...l, g]); return; }
    onCambio();
  }

  return (
    <Dialogo
      ancho
      titulo={`Ingredientes · ${producto.nombre}`}
      onCerrar={onCerrar}
      pie={<button type="button" className="btn btn-primario" onClick={onCerrar}>Listo</button>}
    >
      <p className="suave chico">
        Cantidades para <strong>1 unidad</strong> del producto. Se usan para calcular la lista de compras de los próximos pedidos.
        Los cambios se guardan solos.
      </p>

      <datalist id="unidades">{UNIDADES.map((u) => <option key={u} value={u} />)}</datalist>
      <datalist id="ingredientes-conocidos">{conocidos.map((c) => <option key={c} value={c} />)}</datalist>

      {lista.length === 0 ? (
        <Vacio titulo="Aún no tiene ingredientes">
          <span className="chico">Agrega el primero con el formulario de abajo.</span>
        </Vacio>
      ) : (
        <div className="tabla-env" style={{ border: "1px solid var(--linea)", borderRadius: "var(--radio-chico)" }}>
          <table className="tabla">
            <thead>
              <tr><th>Ingrediente</th><th>Cantidad</th><th>Unidad</th><th><span className="oculto-visual">Acciones</span></th></tr>
            </thead>
            <tbody>
              {lista.map((g) => (
                <FilaIngrediente key={g.id} g={g} onBorrar={borrar} onError={setError}
                  onGuardado={(n) => { setLista((l) => l.map((x) => (x.id === n.id ? n : x))); onCambio(); }} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      <form onSubmit={agregar} className="fila envolver" style={{ alignItems: "flex-end", gap: 10 }} noValidate>
        <label className="campo" style={{ flex: "2 1 180px" }}>
          Ingrediente
          <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} list="ingredientes-conocidos" placeholder="Ej.: Harina" />
        </label>
        <label className="campo" style={{ flex: "1 1 90px" }}>
          Cantidad
          <input type="number" min="0" step="any" inputMode="decimal" value={cantidad} onChange={(e) => setCantidad(e.target.value)} placeholder="250" />
        </label>
        <label className="campo" style={{ flex: "1 1 90px" }}>
          Unidad
          <input type="text" value={unidad} onChange={(e) => setUnidad(e.target.value)} list="unidades" />
        </label>
        <button className="btn btn-verde" disabled={ocupado || !nombre.trim()}>
          <Icono nombre="mas" tam={18} /> {ocupado ? "Agregando…" : "Agregar"}
        </button>
      </form>

      {error && <MensajeError>{error}</MensajeError>}
    </Dialogo>
  );
}
