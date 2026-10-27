"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { Audio, CambioFecha, Compra, Foto, Pedido } from "@/lib/tipos";
import { capital, faltan, fechaLarga, fechaNumerica, hora, momento, soles } from "@/lib/fechas";
import { ENTREGADO, PASOS } from "@/lib/pasos";
import { subirAudio, urlAudio } from "@/lib/audios";
import { borrarFoto, subirFoto, urlsFotos } from "@/lib/fotos";
import { linkWhatsappTexto, mensajeConfirmacion, mensajeListo, mensajeSaldo } from "@/lib/mensajes";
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

function Visor({
  fotos, urls, indice, onCambiar, onCerrar, onBorrar,
}: {
  fotos: Foto[]; urls: Record<string, string>; indice: number;
  onCambiar: (i: number) => void; onCerrar: () => void; onBorrar: (f: Foto) => void;
}) {
  const f = fotos[indice];
  const n = fotos.length;
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCerrar();
      else if (e.key === "ArrowLeft" && n > 1) onCambiar((indice - 1 + n) % n);
      else if (e.key === "ArrowRight" && n > 1) onCambiar((indice + 1) % n);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [indice, n, onCambiar, onCerrar]);
  if (!f) return null;
  const url = urls[f.ruta];

  return (
    <div className="velo" onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div className="visor" role="dialog" aria-modal="true" aria-label={`Foto ${indice + 1} de ${n}`}>
        <div className="visor-cab">
          <span className="chico suave">Foto {indice + 1} de {n} · {momento(f.created_at)}</span>
          <span className="fila" style={{ gap: 6 }}>
            {url && (
              <a className="btn btn-texto btn-chico" href={url} target="_blank" rel="noopener noreferrer">
                <Icono nombre="externo" tam={16} /> Abrir original
              </a>
            )}
            <button type="button" className="btn btn-texto btn-chico" style={{ color: "var(--alerta)" }} onClick={() => onBorrar(f)}>
              <Icono nombre="basura" tam={16} /> Eliminar
            </button>
            <button type="button" className="btn btn-secundario btn-icono btn-chico" aria-label="Cerrar" autoFocus onClick={onCerrar}>
              <Icono nombre="cerrar" tam={18} />
            </button>
          </span>
        </div>
        <div className="visor-imagen">
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt={`Foto del diseño ${indice + 1}`} />
          ) : (
            <span style={{ padding: 48, color: "var(--blanco)" }}>No se pudo abrir esta foto.</span>
          )}
          {n > 1 && (
            <>
              <button type="button" className="btn btn-secundario btn-icono visor-nav izq" aria-label="Foto anterior" onClick={() => onCambiar((indice - 1 + n) % n)}>
                <Icono nombre="volver" />
              </button>
              <button type="button" className="btn btn-secundario btn-icono visor-nav der" aria-label="Foto siguiente" onClick={() => onCambiar((indice + 1) % n)}>
                <Icono nombre="siguiente" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function DetallePedido({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [p, setP] = useState<Pedido | null>(null);
  const [cambios, setCambios] = useState<CambioFecha[]>([]);
  const [audios, setAudios] = useState<Audio[]>([]);
  const [compras, setCompras] = useState<Compra[]>([]);
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [verFoto, setVerFoto] = useState<number | null>(null);
  const [borrarF, setBorrarF] = useState<Foto | null>(null);
  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [preguntar, setPreguntar] = useState<"pagado" | "cancelar" | "reactivar" | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [subiendo, setSubiendo] = useState(false);

  const cargar = useCallback(async () => {
    const [a, b, c, d, e] = await Promise.all([
      supabase.from("pedidos").select("*, pedido_items(*)").eq("id", id).single(),
      supabase.from("cambios_fecha").select("*").eq("pedido_id", id).order("created_at", { ascending: false }),
      supabase.from("pedido_audios").select("*").eq("pedido_id", id).order("created_at"),
      supabase.from("compras").select("*").eq("pedido_id", id).order("created_at"),
      supabase.from("pedido_fotos").select("*").eq("pedido_id", id).order("created_at"),
    ]);
    if (a.error) return setError(a.error.message);
    setP(a.data as Pedido);
    setCambios((b.data as CambioFecha[]) ?? []);
    setAudios((c.data as Audio[]) ?? []);
    setCompras((d.data as Compra[]) ?? []);
    const fs = (e.data as Foto[]) ?? [];
    setFotos(fs);
    setUrls(await urlsFotos(fs.map((f) => f.ruta)));
  }, [id]);

  const cerrarVisor = useCallback(() => setVerFoto(null), []);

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

  async function adjuntarFotos(archivos: FileList | null) {
    if (!archivos?.length) return;
    const lista = Array.from(archivos).filter((a) => a.type.startsWith("image/") || /\.(jpe?g|png|webp|heic|heif|gif)$/i.test(a.name));
    if (lista.length === 0) return setAviso("No se pudo subir: elige archivos de imagen.");
    setSubiendoFoto(true);
    let fallos = 0;
    let ultimoError = "";
    for (const a of lista) {
      try { await subirFoto(p!.id, a); } catch (e) { fallos++; ultimoError = (e as Error).message; }
    }
    setSubiendoFoto(false);
    const ok = lista.length - fallos;
    if (fallos) setAviso(`No se pudo subir ${fallos === 1 ? "una foto" : `${fallos} fotos`}${ok ? ` (sí se subieron ${ok})` : ""}: ${ultimoError}`);
    else setAviso(ok === 1 ? "Foto agregada." : `${ok} fotos agregadas.`);
    cargar();
  }

  async function quitarFoto(f: Foto) {
    setOcupado(true);
    try {
      await borrarFoto(f);
      setAviso("Foto eliminada.");
      setVerFoto(null);
    } catch (e) {
      setAviso("No se pudo eliminar la foto: " + (e as Error).message);
    }
    setOcupado(false);
    setBorrarF(null);
    cargar();
  }

  const tel = p.cliente_telefono;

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
                <h2>Fotos del diseño</h2>
                <p>Referencias que mandó la clienta o fotos de la torta terminada.</p>
              </div>
              <label className="btn btn-secundario btn-chico" style={{ cursor: subiendoFoto ? "not-allowed" : "pointer", opacity: subiendoFoto ? 0.55 : undefined }}>
                <Icono nombre="foto" tam={16} /> {subiendoFoto ? "Subiendo…" : "Subir fotos"}
                <input type="file" accept="image/*" multiple hidden disabled={subiendoFoto}
                  onChange={(e) => { adjuntarFotos(e.target.files); e.target.value = ""; }} />
              </label>
            </div>
            {fotos.length === 0 ? (
              <Vacio titulo="Sin fotos">
                <span className="chico">Sube capturas del diseño para tenerlas a mano al decorar.</span>
              </Vacio>
            ) : (
              <ul className="fotos" style={{ listStyle: "none", margin: 0 }}>
                {fotos.map((f, k) => (
                  <li key={f.id} className="foto">
                    <button type="button" className="foto-abrir" onClick={() => setVerFoto(k)} aria-label={`Ver foto ${k + 1}`}>
                      {urls[f.ruta]
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={urls[f.ruta]} alt={`Foto del diseño ${k + 1}`} loading="lazy" />
                        : <span>Sin vista previa</span>}
                    </button>
                    <button type="button" className="btn btn-secundario btn-icono foto-borrar" title="Eliminar foto" aria-label={`Eliminar foto ${k + 1}`} onClick={() => setBorrarF(f)}>
                      <Icono nombre="basura" tam={16} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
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
              {tel && (
                <div className="fila envolver" style={{ gap: 8 }}>
                  <a className="btn btn-verde btn-chico" href={linkWhatsapp(tel)} target="_blank" rel="noopener noreferrer">WhatsApp</a>
                  <a className="btn btn-secundario btn-chico" href={`tel:${tel.replace(/\s/g, "")}`}><Icono nombre="telefono" tam={16} /> Llamar</a>
                </div>
              )}
              {tel && !p.cancelado && (
                <div className="acciones-wa">
                  <span className="titulo-chico">Enviar por WhatsApp</span>
                  <a className="btn btn-secundario btn-chico" href={linkWhatsappTexto(tel, mensajeConfirmacion(p))} target="_blank" rel="noopener noreferrer">
                    <Icono nombre="mensaje" tam={16} /> Confirmar pedido
                  </a>
                  <a className="btn btn-secundario btn-chico" href={linkWhatsappTexto(tel, mensajeListo(p))} target="_blank" rel="noopener noreferrer">
                    <Icono nombre="check" tam={16} /> Pedido listo
                  </a>
                  {saldo > 0 && (
                    <a className="btn btn-secundario btn-chico" href={linkWhatsappTexto(tel, mensajeSaldo(p))} target="_blank" rel="noopener noreferrer">
                      <Icono nombre="dinero" tam={16} /> Recordar saldo ({soles(saldo)})
                    </a>
                  )}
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

      {verFoto !== null && !borrarF && (
        <Visor fotos={fotos} urls={urls} indice={verFoto} onCambiar={setVerFoto} onCerrar={cerrarVisor} onBorrar={setBorrarF} />
      )}
      {borrarF && (
        <Confirmar titulo="¿Eliminar esta foto?" texto="La foto se borrará del pedido y no se podrá recuperar." peligro
          confirmar="Eliminar foto" ocupado={ocupado} onCancelar={() => setBorrarF(null)} onConfirmar={() => quitarFoto(borrarF)} />
      )}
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
