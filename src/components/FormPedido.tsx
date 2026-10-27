"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { Pedido, PedidoItem, Producto } from "@/lib/tipos";
import { fechaLarga, soles } from "@/lib/fechas";
import { leerMaxPedidosDia } from "@/lib/ajustes";
import { claveCliente, normalizarNombre, normalizarTelefono, telefonoBonito } from "@/lib/pedidos";
import Icono from "./Icono";
import { MensajeError } from "./ui";

const num = (v: string) => (v.trim() === "" ? 0 : Number(v));

type ClienteAnterior = { nombre: string; telefono: string | null; ultimo: string };
type PedidoDelDia = { id: number; cliente_nombre: string };

export default function FormPedido({ inicial }: { inicial?: Pedido }) {
  const router = useRouter();
  const editando = !!inicial;

  const [productos, setProductos] = useState<Producto[]>([]);
  const [elegido, setElegido] = useState("");
  const [cantidadNueva, setCantidadNueva] = useState("1");

  const [nombre, setNombre] = useState(inicial?.cliente_nombre ?? "");
  const [telefono, setTelefono] = useState(inicial?.cliente_telefono ?? "");
  const [fecha, setFecha] = useState(inicial?.fecha_entrega ?? "");
  const [horaV, setHora] = useState(inicial?.hora_entrega?.slice(0, 5) ?? "");
  const [items, setItems] = useState<PedidoItem[]>(
    (inicial?.pedido_items ?? []).map((i) => ({ producto_id: i.producto_id, nombre: i.nombre, precio: Number(i.precio), cantidad: i.cantidad })),
  );
  const [descripcion, setDescripcion] = useState(inicial?.descripcion ?? "");
  const [mensaje, setMensaje] = useState(inicial?.mensaje_torta ?? "");
  const [notas, setNotas] = useState(inicial?.notas ?? "");
  // Vacío = el total es la suma de los productos. Si al editar el total guardado no coincide con la suma, se respeta.
  const [totalManual, setTotalManual] = useState<string>(() => {
    if (!inicial) return "";
    const suma = (inicial.pedido_items ?? []).reduce((s, i) => s + Number(i.precio) * i.cantidad, 0);
    return Math.abs(suma - Number(inicial.total)) < 0.005 ? "" : String(Number(inicial.total));
  });
  const [adelanto, setAdelanto] = useState<string>(inicial ? String(Number(inicial.adelanto)) : "0");

  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  // Autocompletar cliente con los pedidos anteriores.
  const [clientes, setClientes] = useState<ClienteAnterior[]>([]);
  const [sugerir, setSugerir] = useState(false);
  const [marcada, setMarcada] = useState(0);

  // Aviso de capacidad del día elegido.
  const [maxDia, setMaxDia] = useState<number | null>(null);
  const [delDia, setDelDia] = useState<{ fecha: string; lista: PedidoDelDia[] } | null>(null);

  useEffect(() => {
    supabase.from("productos").select("*").eq("activo", true).order("categoria").order("nombre")
      .then(({ data }) => setProductos((data as Producto[]) ?? []));
    leerMaxPedidosDia().then(setMaxDia);
    supabase.from("pedidos").select("cliente_nombre, cliente_telefono, created_at").order("created_at", { ascending: false }).limit(3000)
      .then(({ data }) => {
        const vistos = new Map<string, ClienteAnterior>();
        for (const r of (data as { cliente_nombre: string; cliente_telefono: string | null; created_at: string }[]) ?? []) {
          if (!r.cliente_nombre?.trim()) continue;
          const k = claveCliente(r);
          if (!vistos.has(k)) vistos.set(k, { nombre: r.cliente_nombre.trim(), telefono: r.cliente_telefono, ultimo: r.created_at });
        }
        setClientes(Array.from(vistos.values()));
      });
  }, []);

  useEffect(() => {
    if (!fecha) return;
    let vigente = true;
    let consulta = supabase.from("pedidos").select("id, cliente_nombre").eq("fecha_entrega", fecha).eq("cancelado", false).order("hora_entrega", { nullsFirst: false });
    if (inicial?.id) consulta = consulta.neq("id", inicial.id);
    consulta.then(({ data }) => { if (vigente) setDelDia({ fecha, lista: (data as PedidoDelDia[]) ?? [] }); });
    return () => { vigente = false; };
  }, [fecha, inicial?.id]);

  const sugerencias = useMemo(() => {
    const q = normalizarNombre(nombre);
    if (q.length < 2) return [];
    const digitos = nombre.replace(/\D/g, "");
    return clientes
      .filter((c) => normalizarNombre(c.nombre).includes(q) || (digitos.length >= 3 && normalizarTelefono(c.telefono).includes(digitos)))
      .filter((c) => !(normalizarNombre(c.nombre) === q && normalizarTelefono(c.telefono) === normalizarTelefono(telefono)))
      .slice(0, 5);
  }, [clientes, nombre, telefono]);
  const verSugerencias = sugerir && sugerencias.length > 0;

  function elegirCliente(c: ClienteAnterior) {
    setNombre(c.nombre);
    setTelefono(c.telefono ?? "");
    setSugerir(false);
  }

  function teclaNombre(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!verSugerencias) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setMarcada((m) => (m + 1) % sugerencias.length); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setMarcada((m) => (m - 1 + sugerencias.length) % sugerencias.length); }
    else if (e.key === "Enter") { e.preventDefault(); elegirCliente(sugerencias[Math.min(marcada, sugerencias.length - 1)]); }
    else if (e.key === "Escape") setSugerir(false);
  }

  const pedidosDia = fecha && delDia?.fecha === fecha ? delDia.lista : [];
  const lleno = maxDia !== null && pedidosDia.length >= maxDia;

  const porCategoria = useMemo(() => {
    const m = new Map<string, Producto[]>();
    for (const p of productos) m.set(p.categoria, [...(m.get(p.categoria) ?? []), p]);
    return Array.from(m.entries());
  }, [productos]);

  const sumaItems = items.reduce((s, i) => s + Number(i.precio) * i.cantidad, 0);
  const total = totalManual.trim() !== "" ? num(totalManual) : sumaItems;
  const adelantoN = num(adelanto);
  const saldo = Math.max(0, total - adelantoN);

  function agregar() {
    const p = productos.find((x) => String(x.id) === elegido);
    const cant = Math.max(1, Math.floor(num(cantidadNueva)) || 1);
    if (!p) return;
    setItems((prev) => {
      const ya = prev.find((i) => i.producto_id === p.id);
      if (ya) return prev.map((i) => (i === ya ? { ...i, cantidad: i.cantidad + cant } : i));
      return [...prev, { producto_id: p.id, nombre: p.nombre, precio: Number(p.precio), cantidad: cant }];
    });
    setElegido("");
    setCantidadNueva("1");
  }

  function cambiarItem(idx: number, cambio: Partial<PedidoItem>) {
    setItems((prev) => prev.map((i, k) => (k === idx ? { ...i, ...cambio } : i)));
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!nombre.trim()) return setError("Falta el nombre del cliente.");
    if (!fecha) return setError("Falta la fecha de entrega.");
    if (items.length === 0 && !descripcion.trim()) return setError("Agrega al menos un producto o escribe una descripción del pedido.");
    if (items.some((i) => !(i.cantidad > 0))) return setError("Las cantidades deben ser mayores que cero.");
    if (!(total >= 0) || !(adelantoN >= 0)) return setError("Revisa el total y el adelanto: deben ser números positivos.");
    if (adelantoN > total) return setError("El adelanto no puede ser mayor que el total.");

    setGuardando(true);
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
        const { error: e2 } = await supabase.from("pedido_items").delete().eq("pedido_id", id!);
        if (e2) throw e2;
      } else {
        const { data, error } = await supabase.from("pedidos").insert(datos).select("id").single();
        if (error) throw error;
        id = data.id;
      }
      if (items.length) {
        const { error } = await supabase.from("pedido_items").insert(
          items.map((i) => ({ pedido_id: id, producto_id: i.producto_id, nombre: i.nombre, precio: Number(i.precio), cantidad: i.cantidad })),
        );
        if (error) throw error;
      }
      router.push(`/pedidos/${id}`);
    } catch (e) {
      setError("No se pudo guardar el pedido. " + (e as Error).message);
      setGuardando(false);
    }
  }

  return (
    <form onSubmit={guardar} className="detalle" noValidate>
      <div className="columna">
        <section className="tarjeta">
          <div className="tarjeta-cab"><h2>Cliente</h2></div>
          <div className="tarjeta-cuerpo rejilla-form">
            <div className="campo">
              <label htmlFor="cliente-nombre">Nombre *</label>
              <div className="autocompletar">
                <input id="cliente-nombre" type="text" autoComplete="off" required value={nombre}
                  role="combobox" aria-autocomplete="list" aria-expanded={verSugerencias} aria-controls="clientes-sugeridos"
                  aria-activedescendant={verSugerencias ? `cliente-sug-${Math.min(marcada, sugerencias.length - 1)}` : undefined}
                  onChange={(e) => { setNombre(e.target.value); setSugerir(true); setMarcada(0); }}
                  onKeyDown={teclaNombre}
                  onBlur={() => setSugerir(false)} />
                {verSugerencias && (
                  <ul id="clientes-sugeridos" className="sugerencias" role="listbox" aria-label="Clientes anteriores">
                    {sugerencias.map((c, k) => (
                      <li key={`${c.nombre}-${c.telefono ?? ""}`} id={`cliente-sug-${k}`} role="option" aria-selected={k === marcada}
                        onMouseDown={(e) => { e.preventDefault(); elegirCliente(c); }} onMouseEnter={() => setMarcada(k)}>
                        <span>{c.nombre}</span>
                        <span className="suave num">{c.telefono ? telefonoBonito(c.telefono) : "Sin teléfono"}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            <label className="campo">
              Teléfono <small>Celular para WhatsApp</small>
              <input type="tel" inputMode="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="9xx xxx xxx" />
            </label>
          </div>
        </section>

        <section className="tarjeta">
          <div className="tarjeta-cab"><h2>Entrega</h2></div>
          <div className="tarjeta-cuerpo rejilla-form">
            <label className="campo">
              Fecha *
              <input type="date" required value={fecha} onChange={(e) => setFecha(e.target.value)} />
            </label>
            <label className="campo">
              Hora <small>Opcional</small>
              <input type="time" value={horaV} onChange={(e) => setHora(e.target.value)} />
            </label>
            {pedidosDia.length > 0 && (
              lleno ? (
                <div className="aviso aviso-naranja ancho-total" role="status">
                  <Icono nombre="alerta" tam={18} />
                  <span>
                    Ese día ya tienes {pedidosDia.length} pedido{pedidosDia.length === 1 ? "" : "s"}: {pedidosDia.map((x) => x.cliente_nombre).join(", ")}.
                    {" "}Tu límite cómodo es {maxDia} al día.
                  </span>
                </div>
              ) : (
                <p className="suave chico ancho-total">
                  El {fechaLarga(fecha)} tienes {pedidosDia.length} pedido{pedidosDia.length === 1 ? "" : "s"}: {pedidosDia.map((x) => x.cliente_nombre).join(", ")}.
                </p>
              )
            )}
          </div>
        </section>

        <section className="tarjeta">
          <div className="tarjeta-cab">
            <div>
              <h2>Productos</h2>
              <p>Elige del catálogo. El precio por unidad se puede ajustar.</p>
            </div>
          </div>
          <div className="filtros">
            <label className="campo ancho">
              Producto
              <select value={elegido} onChange={(e) => setElegido(e.target.value)}>
                <option value="">Selecciona un producto…</option>
                {porCategoria.map(([cat, ps]) => (
                  <optgroup key={cat} label={cat}>
                    {ps.map((p) => <option key={p.id} value={p.id}>{p.nombre} — {soles(Number(p.precio))}</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
            <label className="campo" style={{ flex: "0 0 100px" }}>
              Cantidad
              <input type="number" min="1" step="1" value={cantidadNueva} onChange={(e) => setCantidadNueva(e.target.value)} />
            </label>
            <button type="button" className="btn btn-verde" onClick={agregar} disabled={!elegido}>
              <Icono nombre="mas" tam={18} /> Agregar
            </button>
          </div>
          {items.length === 0 ? (
            <div className="vacio">Aún no hay productos en este pedido.</div>
          ) : (
            <div className="tabla-env">
              <table className="tabla">
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th style={{ width: 110 }}>Cantidad</th>
                    <th style={{ width: 140 }}>Precio unit.</th>
                    <th className="derecha">Subtotal</th>
                    <th><span className="oculto-visual">Quitar</span></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((i, k) => (
                    <tr key={k}>
                      <td>{i.nombre}</td>
                      <td>
                        <input type="number" min="1" step="1" aria-label={`Cantidad de ${i.nombre}`} value={i.cantidad}
                          onChange={(e) => cambiarItem(k, { cantidad: Math.floor(num(e.target.value)) })} />
                      </td>
                      <td>
                        <input type="number" min="0" step="0.5" aria-label={`Precio de ${i.nombre}`} value={i.precio}
                          onChange={(e) => cambiarItem(k, { precio: num(e.target.value) })} />
                      </td>
                      <td className="derecha num">{soles(Number(i.precio) * i.cantidad)}</td>
                      <td className="derecha">
                        <button type="button" className="btn btn-texto btn-icono btn-chico" aria-label={`Quitar ${i.nombre}`} title="Quitar"
                          onClick={() => setItems((x) => x.filter((_, j) => j !== k))}>
                          <Icono nombre="basura" tam={18} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr><td colSpan={3}>Suma de productos</td><td className="derecha num">{soles(sumaItems)}</td><td /></tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>

        <section className="tarjeta">
          <div className="tarjeta-cab"><h2>Detalles</h2></div>
          <div className="tarjeta-cuerpo rejilla-form">
            <label className="campo ancho-total">
              Descripción <small>Sabor, tamaño, relleno, decoración o un pedido fuera de catálogo</small>
              <textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
            </label>
            <label className="campo ancho-total">
              Mensaje en la torta
              <input type="text" value={mensaje} onChange={(e) => setMensaje(e.target.value)} placeholder="Ej.: Feliz cumpleaños, Lucía" />
            </label>
            <label className="campo ancho-total">
              Notas internas
              <textarea value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Ej.: sin nueces, la recoge su hija" />
            </label>
          </div>
        </section>
      </div>

      <aside className="columna" style={{ position: "sticky", top: 20 }}>
        <section className="tarjeta">
          <div className="tarjeta-cab"><h2>Pago</h2></div>
          <div className="tarjeta-cuerpo columna" style={{ gap: 16 }}>
            <label className="campo">
              Total (S/)
              <input type="number" min="0" step="0.5" value={totalManual.trim() !== "" ? totalManual : String(sumaItems)} onChange={(e) => setTotalManual(e.target.value)} />
              {totalManual.trim() !== "" && num(totalManual) !== sumaItems && items.length > 0 && (
                <button type="button" className="btn btn-texto btn-chico" style={{ alignSelf: "flex-start", paddingLeft: 0 }} onClick={() => setTotalManual("")}>
                  Usar la suma de productos ({soles(sumaItems)})
                </button>
              )}
            </label>
            <label className="campo">
              Adelanto (S/)
              <input type="number" min="0" step="0.5" value={adelanto} onChange={(e) => setAdelanto(e.target.value)} />
            </label>
            <div className="fila envolver" style={{ gap: 6 }}>
              <button type="button" className="btn btn-secundario btn-chico" onClick={() => setAdelanto("0")}>Nada</button>
              <button type="button" className="btn btn-secundario btn-chico" onClick={() => setAdelanto(String(Math.round(total * 50) / 100))}>50 %</button>
              <button type="button" className="btn btn-secundario btn-chico" onClick={() => setAdelanto(String(total))}>Todo</button>
            </div>
            <div className="totales">
              <div className="fila"><span className="suave">Total</span><span className="num">{soles(total)}</span></div>
              <div className="fila"><span className="suave">Adelanto</span><span className="num">{soles(adelantoN)}</span></div>
              <div className="fila saldo"><span>Saldo</span><span className="num">{soles(saldo)}</span></div>
            </div>
          </div>
        </section>

        {error && <MensajeError>{error}</MensajeError>}

        <div className="columna" style={{ gap: 10 }}>
          <button className="btn btn-primario btn-ancho" style={{ minHeight: 44 }} disabled={guardando}>
            {guardando ? "Guardando…" : editando ? "Guardar cambios" : "Crear pedido"}
          </button>
          <Link href={editando ? `/pedidos/${inicial!.id}` : "/pedidos"} className="btn btn-secundario btn-ancho">Cancelar</Link>
        </div>
      </aside>
    </form>
  );
}
