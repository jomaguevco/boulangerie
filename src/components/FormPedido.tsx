"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { Pedido, PedidoItem, Producto } from "@/lib/tipos";
import { capital, faltan, fechaLarga, hora, soles } from "@/lib/fechas";
import { subirAudio } from "@/lib/audios";
import ElegirFecha from "./ElegirFecha";

export default function FormPedido({
  inicial, audioInicial, textoInicial,
}: { inicial?: Pedido; audioInicial?: File | null; textoInicial?: string }) {
  const router = useRouter();
  const editando = !!inicial;

  const [productos, setProductos] = useState<Producto[]>([]);
  const [categoria, setCategoria] = useState("Todo");
  const [buscar, setBuscar] = useState("");

  const [nombre, setNombre] = useState(inicial?.cliente_nombre ?? "");
  const [telefono, setTelefono] = useState(inicial?.cliente_telefono ?? "");
  const [fecha, setFecha] = useState(inicial?.fecha_entrega ?? "");
  const [horaV, setHora] = useState(inicial?.hora_entrega?.slice(0, 5) ?? "");
  const [items, setItems] = useState<PedidoItem[]>(inicial?.pedido_items ?? []);
  const [descripcion, setDescripcion] = useState(inicial?.descripcion ?? "");
  const [mensaje, setMensaje] = useState(inicial?.mensaje_torta ?? "");
  const [notas, setNotas] = useState(inicial?.notas ?? textoInicial ?? "");
  const [totalManual, setTotalManual] = useState<string>(inicial ? String(inicial.total) : "");
  const [adelanto, setAdelanto] = useState<string>(inicial ? String(inicial.adelanto) : "");
  const [audios, setAudios] = useState<File[]>(audioInicial ? [audioInicial] : []);

  const [confirmar, setConfirmar] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase.from("productos").select("*").eq("activo", true).order("categoria").order("nombre")
      .then(({ data }) => setProductos((data as Producto[]) ?? []));
  }, []);

  const categorias = useMemo(() => ["Todo", ...Array.from(new Set(productos.map((p) => p.categoria)))], [productos]);
  const visibles = productos.filter((p) =>
    (categoria === "Todo" || p.categoria === categoria) &&
    p.nombre.toLowerCase().includes(buscar.trim().toLowerCase()));

  const sumaItems = items.reduce((s, i) => s + i.precio * i.cantidad, 0);
  const total = totalManual !== "" ? Number(totalManual) : sumaItems;
  const adelantoN = Number(adelanto || 0);
  const saldo = Math.max(0, total - adelantoN);

  function agregar(p: Producto) {
    setTotalManual("");
    setItems((prev) => {
      const ya = prev.find((i) => i.producto_id === p.id);
      if (ya) return prev.map((i) => (i === ya ? { ...i, cantidad: i.cantidad + 1 } : i));
      return [...prev, { producto_id: p.id, nombre: p.nombre, precio: Number(p.precio), cantidad: 1 }];
    });
  }

  function cambiar(idx: number, d: number) {
    setTotalManual("");
    setItems((prev) => prev.flatMap((i, k) => (k !== idx ? [i] : i.cantidad + d <= 0 ? [] : [{ ...i, cantidad: i.cantidad + d }])));
  }

  function revisar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!nombre.trim()) return setError("Falta el nombre de quién pide.");
    if (!fecha) return setError("Falta elegir para qué día es.");
    if (items.length === 0 && !descripcion.trim()) return setError("Falta decir qué quiere: toca un producto o escríbelo.");
    setConfirmar(true);
  }

  async function guardar() {
    setGuardando(true);
    setError("");
    const datos = {
      cliente_nombre: nombre.trim(),
      cliente_telefono: telefono.trim() || null,
      fecha_entrega: fecha,
      hora_entrega: horaV || null,
      descripcion: descripcion.trim() || null,
      mensaje_torta: mensaje.trim() || null,
      notas: notas.trim() || null,
      total,
      adelanto: adelantoN,
    };
    try {
      let id = inicial?.id;
      if (editando) {
        const { error } = await supabase.from("pedidos").update(datos).eq("id", id!);
        if (error) throw error;
        await supabase.from("pedido_items").delete().eq("pedido_id", id!);
      } else {
        const { data, error } = await supabase.from("pedidos").insert(datos).select("id").single();
        if (error) throw error;
        id = data.id;
      }
      if (items.length) {
        const { error } = await supabase.from("pedido_items").insert(
          items.map((i) => ({ pedido_id: id, producto_id: i.producto_id, nombre: i.nombre, precio: i.precio, cantidad: i.cantidad })),
        );
        if (error) throw error;
      }
      for (const a of audios) await subirAudio(id!, a, a.name);
      router.push(`/pedido/${id}?nuevo=${editando ? "" : "1"}`);
    } catch (e) {
      setError("No se pudo guardar. Revisa tu internet e inténtalo otra vez. (" + (e as Error).message + ")");
      setGuardando(false);
      setConfirmar(false);
    }
  }

  return (
    <form onSubmit={revisar} style={{ display: "grid", gap: 24, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))", alignItems: "start" }}>
      {/* ─── Catálogo ─── */}
      <section aria-label="Catálogo" className="columna" style={{ gap: 16 }}>
        <div>
          <span className="etiqueta">Paso 1</span>
          <h2>¿Qué quiere?</h2>
          <p className="suave" style={{ margin: "4px 0 0" }}>Toca lo que pidió. Si no está, escríbelo abajo.</p>
        </div>
        <label className="fila" style={{ background: "var(--blanco)", border: "1.5px solid var(--linea)", borderRadius: 999, padding: "0 18px", gap: 10 }}>
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input type="search" placeholder="Buscar producto" value={buscar} onChange={(e) => setBuscar(e.target.value)} style={{ border: 0, boxShadow: "none", padding: "0", background: "transparent" }} />
        </label>
        <div className="opciones">
          {categorias.map((c) => (
            <button key={c} type="button" className="opcion" aria-pressed={categoria === c} onClick={() => setCategoria(c)} style={{ minHeight: 48, borderRadius: 999 }}>
              {c}
            </button>
          ))}
        </div>
        <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))" }}>
          {visibles.map((p) => {
            const cant = items.find((i) => i.producto_id === p.id)?.cantidad;
            return (
              <button key={p.id} type="button" onClick={() => agregar(p)} className="tarjeta"
                style={{ cursor: "pointer", textAlign: "left", display: "flex", flexDirection: "column", gap: 8, padding: 16, fontFamily: "inherit", position: "relative", borderColor: cant ? "var(--pistache)" : undefined, borderWidth: cant ? 2 : 1 }}>
                <span style={{ fontSize: 17, fontWeight: 500, lineHeight: 1.25, color: "var(--charbon)" }}>{p.nombre}</span>
                <span className="italica" style={{ fontSize: 24, color: "var(--pistache)" }}>S/ {Number(p.precio)}</span>
                {cant && (
                  <span style={{ position: "absolute", top: -10, right: -8, background: "var(--pistache)", color: "#fff", borderRadius: 99, minWidth: 32, height: 32, display: "inline-flex", alignItems: "center", justifyContent: "center", fontWeight: 600 }}>
                    {cant}
                  </span>
                )}
              </button>
            );
          })}
          {visibles.length === 0 && <p className="suave">No hay productos con ese nombre.</p>}
        </div>
        <label className="campo">
          <span>Otro pedido o detalles <small>(sabor, tamaño, relleno, decoración…)</small></span>
          <textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="Ej.: torta de 2 pisos, relleno de manjar, decoración de Frozen" />
        </label>
      </section>

      {/* ─── Datos del pedido (panel como la maqueta) ─── */}
      <aside aria-label="Pedido en curso" className="panel columna" style={{ gap: 20, background: "var(--blanco)", border: "1px solid var(--linea)", boxShadow: "var(--sombra)" }}>
        <div className="fila entre">
          <h2>{editando ? `Pedido #${inicial!.id}` : "Pedido"}</h2>
          {editando && <span className="suave">editando</span>}
        </div>

        <div className="columna">
          <span className="etiqueta">Paso 2 · ¿Quién pide?</span>
          <label className="campo"><span>Nombre</span>
            <input type="text" autoComplete="off" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre de la clienta o cliente" />
          </label>
          <label className="campo"><span>Celular <small>(para escribirle por WhatsApp)</small></span>
            <input type="tel" inputMode="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="9xx xxx xxx" />
          </label>
        </div>

        <div className="columna">
          <span className="etiqueta">Paso 3 · ¿Para cuándo?</span>
          <ElegirFecha fecha={fecha} setFecha={setFecha} horaV={horaV} setHora={setHora} />
        </div>

        {items.length > 0 && (
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 10 }}>
            {items.map((i, k) => (
              <li key={k} className="fila entre" style={{ background: "var(--creme)", borderRadius: 14, padding: "10px 12px", gap: 10 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 500 }}>{i.nombre}</div>
                  <div className="suave" style={{ fontSize: 15 }}>S/ {i.precio} c/u</div>
                </div>
                <div className="fila" style={{ gap: 6 }}>
                  <button type="button" aria-label="Quitar uno" className="btn btn-blanco" style={{ minHeight: 44, width: 44, padding: 0, fontSize: 24 }} onClick={() => cambiar(k, -1)}>−</button>
                  <span style={{ minWidth: 24, textAlign: "center", fontWeight: 600, fontSize: 20 }}>{i.cantidad}</span>
                  <button type="button" aria-label="Agregar uno" className="btn btn-blanco" style={{ minHeight: 44, width: 44, padding: 0, fontSize: 24 }} onClick={() => cambiar(k, 1)}>+</button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="columna">
          <span className="etiqueta">Paso 4 · Detalles</span>
          <label className="campo"><span>Mensaje en la torta</span>
            <input type="text" value={mensaje} onChange={(e) => setMensaje(e.target.value)} placeholder="Ej.: «Feliz cumpleaños, Lucía»" />
          </label>
          <label className="campo"><span>Notas <small>(lo que te dijeron por WhatsApp)</small></span>
            <textarea value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Ej.: sin nueces, la recoge su hija" />
          </label>
          <div className="campo">
            <span>Audios de WhatsApp</span>
            <label className="btn btn-suave" style={{ cursor: "pointer" }}>
              🎤 Adjuntar audio
              <input type="file" accept="audio/*,.opus,.ogg,.m4a,.mp3" multiple hidden
                onChange={(e) => setAudios((a) => [...a, ...Array.from(e.target.files ?? [])])} />
            </label>
            {audios.map((a, k) => (
              <div key={k} className="fila entre" style={{ fontWeight: 400, fontSize: 16 }}>
                <span>🎧 {a.name || "Audio"}</span>
                <button type="button" className="btn btn-blanco btn-chico" onClick={() => setAudios((x) => x.filter((_, j) => j !== k))}>Quitar</button>
              </div>
            ))}
          </div>
        </div>

        <div className="columna" style={{ borderTop: "1px solid var(--linea)", paddingTop: 16 }}>
          <span className="etiqueta">Paso 5 · Precio</span>
          <label className="campo"><span>Total <small>{items.length ? `(suma: ${soles(sumaItems)})` : ""}</small></span>
            <input type="number" inputMode="decimal" min="0" step="0.5" value={totalManual !== "" ? totalManual : sumaItems || ""} onChange={(e) => setTotalManual(e.target.value)} placeholder="0" />
          </label>
          <div className="campo">
            <span>¿Cuánto te adelantó?</span>
            <div className="opciones">
              <button type="button" className="opcion" aria-pressed={adelantoN === 0} onClick={() => setAdelanto("0")}>Nada</button>
              <button type="button" className="opcion" aria-pressed={total > 0 && adelantoN === total / 2} onClick={() => setAdelanto(String(total / 2))}>La mitad</button>
              <button type="button" className="opcion" aria-pressed={total > 0 && adelantoN === total} onClick={() => setAdelanto(String(total))}>Todo</button>
            </div>
            <input type="number" inputMode="decimal" min="0" step="0.5" value={adelanto} onChange={(e) => setAdelanto(e.target.value)} placeholder="Otro monto" aria-label="Monto del adelanto" />
          </div>
          <div className="fila entre" style={{ fontSize: 17 }}><span>Total</span><span>{soles(total)}</span></div>
          <div className="fila entre" style={{ fontSize: 17 }}><span>Adelanto</span><span>{soles(adelantoN)}</span></div>
          <div className="fila entre">
            <span style={{ fontWeight: 600 }}>Le falta pagar</span>
            <span className="italica" style={{ fontSize: 34, color: "var(--pistache)" }}>{soles(saldo)}</span>
          </div>
        </div>

        {error && <div className="aviso aviso-rojo" role="alert">{error}</div>}

        <div className="columna" style={{ gap: 10 }}>
          <button className="btn btn-accion btn-grande btn-ancho">{editando ? "Guardar cambios" : "Confirmar pedido"}</button>
          <button type="button" className="btn btn-blanco btn-ancho" onClick={() => router.back()}>Cancelar</button>
        </div>
      </aside>

      {confirmar && (
        <div className="velo" role="dialog" aria-modal="true" aria-labelledby="conf-titulo">
          <div className="dialogo">
            <h2 id="conf-titulo">¿Está todo bien?</h2>
            <div className="aviso aviso-naranja" style={{ fontSize: 22, flexDirection: "column", gap: 4 }}>
              <span className="etiqueta" style={{ color: "inherit" }}>Se entrega el</span>
              <strong style={{ fontSize: 26 }}>{capital(fechaLarga(fecha))}</strong>
              <span>{horaV ? `a las ${hora(horaV)} · ` : ""}{faltan(fecha)}</span>
            </div>
            <p style={{ margin: 0, fontSize: 19 }}>
              Para <strong>{nombre}</strong>: {[...items.map((i) => `${i.cantidad} × ${i.nombre}`), descripcion].filter(Boolean).join(", ")}
            </p>
            <p style={{ margin: 0, fontSize: 19 }}>Total {soles(total)} · le falta pagar <strong>{soles(saldo)}</strong></p>
            <button type="button" className="btn btn-accion btn-grande btn-ancho" onClick={guardar} disabled={guardando}>
              {guardando ? "Guardando…" : "Sí, guardar"}
            </button>
            <button type="button" className="btn btn-blanco btn-ancho" onClick={() => setConfirmar(false)} disabled={guardando}>
              No, quiero corregir algo
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
