"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { Audio, CambioFecha, Compra, Pedido } from "@/lib/tipos";
import { capital, faltan, fechaLarga, fechaNumerica, hora, momento, soles } from "@/lib/fechas";
import { ENTREGADO, PASOS } from "@/lib/pasos";
import { subirAudio, urlAudio } from "@/lib/audios";
import { linkWhatsapp, saldo as saldoDe, telefonoBonito } from "@/lib/pedidos";
import { Cabecera, Chip, ChipEstado, Confirmar, MensajeError, Vacio } from "@/components/ui";
import Icono from "@/components/Icono";

function Reproductor({ a }: { a: Audio }) {
  const [url, setUrl] = useState<string | null | undefined>(undefined);
  useEffect(() => { urlAudio(a.ruta).then(setUrl); }, [a.ruta]);
  return (
    <li className="columna" style={{ gap: 6 }}>
      <span className="fila chico suave" style={{ gap: 6 }}>
        <Icono nombre="audio" tam={16} /> {a.nombre || "Audio"} · {momento(a.created_at)}
      </span>
      {url === undefined ? <span className="suave chico">Cargando audio…</span>
        : url ? <audio controls src={url} style={{ width: "100%" }} preload="none" />
        : <span className="suave chico">No se pudo abrir este audio.</span>}
    </li>
  );
}

export default function DetallePedido({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [p, setP] = useState<Pedido | null>(null);
  const [cambios, setCambios] = useState<CambioFecha[]>([]);
  const [audios, setAudios] = useState<Audio[]>([]);
  const [compras, setCompras] = useState<Compra[]>([]);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [preguntar, setPreguntar] = useState<"pagado" | "cancelar" | "reactivar" | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [subiendo, setSubiendo] = useState(false);

  const cargar = useCallback(async () => {
    const [a, b, c, d] = await Promise.all([
      supabase.from("pedidos").select("*, pedido_items(*)").eq("id", id).single(),
      supabase.from("cambios_fecha").select("*").eq("pedido_id", id).order("created_at", { ascending: false }),
      supabase.from("pedido_audios").select("*").eq("pedido_id", id).order("created_at"),
      supabase.from("compras").select("*").eq("pedido_id", id).order("created_at"),
    ]);
    if (a.error) return setError(a.error.message);
    setP(a.data as Pedido);
    setCambios((b.data as CambioFecha[]) ?? []);
    setAudios((c.data as Audio[]) ?? []);
    setCompras((d.data as Compra[]) ?? []);
  }, [id]);

  useEffect(() => { cargar(); }, [cargar]);

  if (error) {
    return (
      <>
        <Cabecera titulo={`Pedido #${id}`} migas={{ href: "/pedidos", texto: "Pedidos" }} />
        <MensajeError>No se encontró el pedido. ({error})</MensajeError>
      </>
    );
  }
  if (!p) return <div className="cargando">Cargando pedido…</div>;

  const saldo = saldoDe(p);
  const items = p.pedido_items ?? [];

  async function actualizar(cambio: Partial<Pedido>, mensaje: string) {
    setOcupado(true);
    setError("");
    const { error } = await supabase.from("pedidos").update(cambio).eq("id", id);
    setOcupado(false);
    setPreguntar(null);
    if (error) return setAviso("No se pudo guardar: " + error.message);
    setAviso(mensaje);
    cargar();
  }

  async function adjuntar(archivos: FileList | null) {
    if (!archivos?.length) return;
    setSubiendo(true);
    try {
      for (const a of Array.from(archivos)) await subirAudio(p!.id, a, a.name);
      setAviso("Audio adjuntado.");
    } catch (e) {
      setAviso("No se pudo subir el audio: " + (e as Error).message);
    }
    setSubiendo(false);
    cargar();
  }

  return (
    <>
      <Cabecera
        migas={{ href: "/pedidos", texto: "Pedidos" }}
        titulo={<span className="fila envolver" style={{ gap: 12 }}>Pedido #{p.id} <ChipEstado p={p} /></span>}
        descripcion={`${p.cliente_nombre} · entrega el ${fechaLarga(p.fecha_entrega)}${p.hora_entrega ? `, ${hora(p.hora_entrega)}` : ""} · registrado el ${momento(p.created_at)}`}
      >
        {!p.cancelado && saldo > 0 && (
          <button className="btn btn-secundario" onClick={() => setPreguntar("pagado")}><Icono nombre="check" tam={18} /> Marcar pagado</button>
        )}
        {p.cancelado ? (
          <button className="btn btn-secundario" onClick={() => setPreguntar("reactivar")}>Reactivar</button>
        ) : (
          <button className="btn btn-peligro" onClick={() => setPreguntar("cancelar")}>Cancelar pedido</button>
        )}
        <Link href={`/pedidos/${p.id}/editar`} className="btn btn-primario"><Icono nombre="editar" tam={18} /> Editar</Link>
      </Cabecera>

      {aviso && (
        <div className={`aviso ${aviso.startsWith("No se pudo") ? "aviso-rojo" : "aviso-verde"}`} role="status">
          <span style={{ flex: 1 }}>{aviso}</span>
          <button className="btn btn-texto btn-chico" onClick={() => setAviso("")} aria-label="Cerrar aviso"><Icono nombre="cerrar" tam={16} /></button>
        </div>
      )}
      {p.cancelado && (
        <div className="aviso aviso-naranja"><Icono nombre="alerta" tam={18} /> Este pedido está cancelado. No se cuenta en ventas ni en cobros.</div>
      )}

      <div className="detalle">
        <div className="columna">
          <section className="tarjeta">
            <div className="tarjeta-cab"><h2>Productos</h2></div>
            {items.length === 0 ? (
              <div className="tarjeta-cuerpo suave">Sin productos del catálogo{p.descripcion ? "; ver descripción." : "."}</div>
            ) : (
              <div className="tabla-env">
                <table className="tabla">
                  <thead>
                    <tr><th>Producto</th><th className="derecha">Cant.</th><th className="derecha">Precio unit.</th><th className="derecha">Subtotal</th></tr>
                  </thead>
                  <tbody>
                    {items.map((i) => (
                      <tr key={i.id}>
                        <td>{i.nombre}</td>
                        <td className="derecha num">{i.cantidad}</td>
                        <td className="derecha num">{soles(Number(i.precio))}</td>
                        <td className="derecha num">{soles(Number(i.precio) * i.cantidad)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="tarjeta-pie">
              <div className="totales" style={{ maxWidth: 320, marginLeft: "auto" }}>
                <div className="fila"><span className="suave">Total</span><span className="num">{soles(Number(p.total))}</span></div>
                <div className="fila"><span className="suave">Adelanto</span><span className="num">{soles(Number(p.adelanto))}</span></div>
                <div className="fila saldo">
                  <span>Saldo</span>
                  {saldo > 0 ? <span className="num">{soles(saldo)}</span> : <Chip tono="verde">Pagado</Chip>}
                </div>
              </div>
            </div>
          </section>

          <section className="tarjeta">
            <div className="tarjeta-cab"><h2>Detalles</h2></div>
            <div className="tarjeta-cuerpo">
              <dl className="datos">
                <dt>Descripción</dt>
                <dd className="texto-libre">{p.descripcion || <span className="suave">—</span>}</dd>
                <dt>Mensaje en la torta</dt>
                <dd>{p.mensaje_torta ? <q>{p.mensaje_torta}</q> : <span className="suave">—</span>}</dd>
                <dt>Notas</dt>
                <dd className="texto-libre">{p.notas || <span className="suave">—</span>}</dd>
              </dl>
            </div>
          </section>

          <section className="tarjeta">
            <div className="tarjeta-cab">
              <div>
                <h2>Audios</h2>
                <p>Mensajes de voz adjuntos al pedido.</p>
              </div>
              <label className="btn btn-secundario btn-chico" style={{ cursor: "pointer" }}>
                <Icono nombre="audio" tam={16} /> {subiendo ? "Subiendo…" : "Adjuntar audio"}
                <input type="file" accept="audio/*,.opus,.ogg,.m4a,.mp3" multiple hidden disabled={subiendo} onChange={(e) => adjuntar(e.target.files)} />
              </label>
            </div>
            {audios.length === 0 ? (
              <Vacio titulo="Sin audios" />
            ) : (
              <ul className="tarjeta-cuerpo columna" style={{ listStyle: "none", margin: 0, gap: 16 }}>
                {audios.map((a) => <Reproductor key={a.id} a={a} />)}
              </ul>
            )}
          </section>

          {compras.length > 0 && (
            <section className="tarjeta">
              <div className="tarjeta-cab"><h2>Compras ligadas</h2><Link href="/compras" className="btn btn-texto btn-chico">Ir a compras</Link></div>
              <ul className="tarjeta-cuerpo columna" style={{ listStyle: "none", margin: 0, gap: 8 }}>
                {compras.map((c) => (
                  <li key={c.id} className="fila entre">
                    <span style={{ textDecoration: c.comprado ? "line-through" : undefined, color: c.comprado ? "var(--gris)" : undefined }}>{c.texto}</span>
                    <Chip tono={c.comprado ? "verde" : "naranja"}>{c.comprado ? "Comprado" : "Pendiente"}</Chip>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="columna">
          <section className="tarjeta">
            <div className="tarjeta-cab"><h2>Cliente</h2></div>
            <div className="tarjeta-cuerpo columna" style={{ gap: 12 }}>
              <div>
                <div className="negrita">{p.cliente_nombre}</div>
                {p.cliente_telefono && <div className="suave">{telefonoBonito(p.cliente_telefono)}</div>}
              </div>
              {p.cliente_telefono && (
                <div className="fila envolver" style={{ gap: 8 }}>
                  <a className="btn btn-verde btn-chico" href={linkWhatsapp(p.cliente_telefono)} target="_blank" rel="noopener noreferrer">WhatsApp</a>
                  <a className="btn btn-secundario btn-chico" href={`tel:${p.cliente_telefono.replace(/\s/g, "")}`}><Icono nombre="telefono" tam={16} /> Llamar</a>
                </div>
              )}
              <Link className="chico" href={`/pedidos?estado=todos&q=${encodeURIComponent(p.cliente_telefono || p.cliente_nombre)}`}>Ver todos sus pedidos</Link>
            </div>
          </section>

          <section className="tarjeta">
            <div className="tarjeta-cab"><h2>Entrega</h2>{p.fecha_cambiada && <Chip tono="naranja">Fecha cambiada</Chip>}</div>
            <div className="tarjeta-cuerpo">
              <dl className="datos">
                <dt>Fecha</dt><dd className="negrita">{capital(fechaLarga(p.fecha_entrega))}</dd>
                <dt>Hora</dt><dd>{hora(p.hora_entrega) || <span className="suave">Sin hora</span>}</dd>
                <dt>Plazo</dt><dd>{capital(faltan(p.fecha_entrega))}</dd>
              </dl>
            </div>
            {cambios.length > 0 && (
              <div className="tarjeta-pie">
                <h3 style={{ marginBottom: 10 }}>Historial de cambios de fecha</h3>
                <ul className="historial">
                  {cambios.map((c) => (
                    <li key={c.id}>
                      <div>
                        <span className="suave" style={{ textDecoration: "line-through" }}>{fechaNumerica(c.fecha_anterior)}{c.hora_anterior ? ` ${hora(c.hora_anterior)}` : ""}</span>
                        {" → "}
                        <span className="negrita">{fechaNumerica(c.fecha_nueva)}{c.hora_nueva ? ` ${hora(c.hora_nueva)}` : ""}</span>
                      </div>
                      <div className="suave chico">Cambiado el {momento(c.created_at)}</div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className="tarjeta">
            <div className="tarjeta-cab"><h2>Estado</h2></div>
            <div className="tarjeta-cuerpo columna" style={{ gap: 18 }}>
              <label className="campo">
                Cambiar paso
                <select value={p.paso} disabled={p.cancelado || ocupado}
                  onChange={(e) => actualizar({ paso: Number(e.target.value) }, `Estado cambiado a «${PASOS[Number(e.target.value)].corto}».`)}>
                  {PASOS.map((s) => <option key={s.n} value={s.n}>{s.n}. {s.corto}</option>)}
                </select>
              </label>
              <ol className="pasos" aria-label="Avance del pedido">
                {PASOS.map((s) => {
                  const clase = s.n < p.paso || p.paso === ENTREGADO ? "hecho" : s.n === p.paso ? "actual" : "pendiente";
                  return (
                    <li key={s.n} className={`paso ${clase}`}>
                      <span className="paso-punto">{clase === "hecho" && <Icono nombre="check" tam={12} grosor={3} />}</span>
                      <span className="paso-texto">{s.corto}</span>
                    </li>
                  );
                })}
              </ol>
            </div>
          </section>
        </aside>
      </div>

      {preguntar === "pagado" && (
        <Confirmar titulo="¿Marcar como pagado?" texto={`Se registrará el pago completo de ${soles(Number(p.total))} (el saldo de ${soles(saldo)} queda en cero).`}
          confirmar="Marcar pagado" ocupado={ocupado} onCancelar={() => setPreguntar(null)}
          onConfirmar={() => actualizar({ adelanto: Number(p.total) }, "Pedido marcado como pagado.")} />
      )}
      {preguntar === "cancelar" && (
        <Confirmar titulo="¿Cancelar este pedido?" texto="El pedido quedará como cancelado y dejará de aparecer en las entregas. Puedes reactivarlo después." peligro
          confirmar="Cancelar pedido" ocupado={ocupado} onCancelar={() => setPreguntar(null)}
          onConfirmar={() => actualizar({ cancelado: true }, "Pedido cancelado.")} />
      )}
      {preguntar === "reactivar" && (
        <Confirmar titulo="¿Reactivar este pedido?" texto="Volverá a aparecer en las entregas y en los reportes."
          confirmar="Reactivar" ocupado={ocupado} onCancelar={() => setPreguntar(null)}
          onConfirmar={() => actualizar({ cancelado: false }, "Pedido reactivado.")} />
      )}
    </>
  );
}
