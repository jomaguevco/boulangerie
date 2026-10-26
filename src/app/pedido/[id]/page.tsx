"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { Audio, CambioFecha, Pedido } from "@/lib/tipos";
import { capital, diasHasta, faltan, fechaLarga, hora, soles } from "@/lib/fechas";
import { ENTREGADO, PASOS } from "@/lib/pasos";
import { subirAudio, urlAudio } from "@/lib/audios";
import { prepararSonido } from "@/lib/alarma";
import { avisarRelojes, mmss } from "@/components/Relojes";
import { ChipCuando, queLleva } from "@/components/TarjetaPedido";
import ElegirFecha from "@/components/ElegirFecha";

function linkWhatsapp(tel: string) {
  let n = tel.replace(/\D/g, "");
  if (n.length === 9) n = "51" + n; // celular peruano
  return `https://wa.me/${n}`;
}

function Reproductor({ a }: { a: Audio }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => { urlAudio(a.ruta).then(setUrl); }, [a.ruta]);
  return (
    <div className="columna" style={{ gap: 4 }}>
      <span className="suave" style={{ fontSize: 15 }}>
        🎧 {a.nombre || "Audio"} · {new Date(a.created_at).toLocaleDateString("es-PE", { day: "numeric", month: "short" })}
      </span>
      {url ? <audio controls src={url} style={{ width: "100%" }} preload="none" /> : <span className="suave">Cargando audio…</span>}
    </div>
  );
}

export default function DetallePedido({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const esNuevo = useSearchParams().get("nuevo") === "1";
  const [p, setP] = useState<Pedido | null>(null);
  const [cambios, setCambios] = useState<CambioFecha[]>([]);
  const [audios, setAudios] = useState<Audio[]>([]);
  const [ahora, setAhora] = useState(() => Date.now());

  const [avisoTemprano, setAvisoTemprano] = useState(false);
  const [cambiarFecha, setCambiarFecha] = useState(false);
  const [nuevaFecha, setNuevaFecha] = useState("");
  const [nuevaHora, setNuevaHora] = useState("");
  const [minutos, setMinutos] = useState(45);
  const [compra, setCompra] = useState("");
  const [compraOk, setCompraOk] = useState("");
  const [subiendo, setSubiendo] = useState(false);
  const [preguntarCancelar, setPreguntarCancelar] = useState(false);

  const cargar = useCallback(async () => {
    const [a, b, c] = await Promise.all([
      supabase.from("pedidos").select("*, pedido_items(*)").eq("id", id).single(),
      supabase.from("cambios_fecha").select("*").eq("pedido_id", id).order("created_at", { ascending: false }),
      supabase.from("pedido_audios").select("*").eq("pedido_id", id).order("created_at"),
    ]);
    setP(a.data as Pedido);
    setCambios((b.data as CambioFecha[]) ?? []);
    setAudios((c.data as Audio[]) ?? []);
  }, [id]);

  useEffect(() => {
    cargar();
    const t = setInterval(() => setAhora(Date.now()), 1000);
    window.addEventListener("relojes", cargar);
    return () => { clearInterval(t); window.removeEventListener("relojes", cargar); };
  }, [cargar]);

  if (!p) return <div className="cargando">Cargando pedido…</div>;

  const dias = diasHasta(p.fecha_entrega);
  const saldo = Math.max(0, Number(p.total) - Number(p.adelanto));
  const paso = PASOS[p.paso];
  const relojCorriendo = p.timer_fin && Date.parse(p.timer_fin) > ahora;

  async function actualizar(cambio: Partial<Pedido>) {
    setP((x) => (x ? { ...x, ...cambio } : x));
    await supabase.from("pedidos").update(cambio).eq("id", id);
    if ("timer_fin" in cambio) avisarRelojes();
    cargar();
  }

  /** Avanza al siguiente paso. Si el pedido es para dentro de 2 días o más, primero pregunta. */
  function avanzar(confirmado = false) {
    if (!confirmado && p!.paso <= 1 && dias >= 2) return setAvisoTemprano(true);
    setAvisoTemprano(false);
    const siguiente = p!.paso + 1;
    actualizar({ paso: siguiente, ...(p!.timer_fin ? { timer_fin: null, timer_nombre: null } : {}) });
  }

  function ponerReloj(min: number, nombre: string) {
    prepararSonido();
    actualizar({ timer_fin: new Date(Date.now() + min * 60000).toISOString(), timer_nombre: nombre });
  }

  async function agregarCompra(e: React.FormEvent) {
    e.preventDefault();
    if (!compra.trim()) return;
    await supabase.from("compras").insert({ texto: compra.trim(), pedido_id: p!.id });
    setCompraOk(compra.trim());
    setCompra("");
  }

  async function adjuntar(archivos: FileList | null) {
    if (!archivos?.length) return;
    setSubiendo(true);
    for (const a of Array.from(archivos)) await subirAudio(p!.id, a, a.name);
    setSubiendo(false);
    cargar();
  }

  return (
    <>
      <Link href="/" className="btn btn-blanco btn-chico" style={{ alignSelf: "flex-start" }}>‹ Volver</Link>

      {esNuevo && <div className="aviso aviso-verde" style={{ fontSize: 19 }}>✅ ¡Pedido guardado! Te lo recordaré antes de la fecha.</div>}

      {/* ─── Fecha, bien grande ─── */}
      <section className="tarjeta columna" style={{ gap: 10, borderLeft: `8px solid ${dias < 0 && p.paso < ENTREGADO ? "var(--alerta)" : "var(--abricot)"}` }}>
        <span className="etiqueta">Pedido #{p.id} · se entrega</span>
        <div className="fila envolver" style={{ gap: 10 }}>
          <ChipCuando fecha={p.fecha_entrega} grande />
          <span className="suave">{faltan(p.fecha_entrega)}</span>
        </div>
        <h1 style={{ fontSize: 40 }}>{capital(fechaLarga(p.fecha_entrega))}</h1>
        {p.hora_entrega && <p style={{ margin: 0, fontSize: 24, fontWeight: 600 }}>a las {hora(p.hora_entrega)}</p>}
        {cambios.length > 0 && (
          <div className="aviso aviso-naranja" style={{ flexDirection: "column", gap: 4 }}>
            <strong>⚠️ Le cambiaron la fecha</strong>
            {cambios.map((c) => (
              <span key={c.id} style={{ fontSize: 16 }}>
                Antes era el <s>{fechaLarga(c.fecha_anterior)}{c.hora_anterior ? ` ${hora(c.hora_anterior)}` : ""}</s>
                {" "}(cambiado el {new Date(c.created_at).toLocaleDateString("es-PE", { day: "numeric", month: "long" })})
              </span>
            ))}
          </div>
        )}
        <button className="btn btn-suave" style={{ alignSelf: "flex-start" }}
          onClick={() => { setNuevaFecha(p.fecha_entrega); setNuevaHora(p.hora_entrega?.slice(0, 5) ?? ""); setCambiarFecha(true); }}>
          📅 Cambiar fecha
        </button>
      </section>

      <div style={{ display: "grid", gap: 22, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))", alignItems: "start" }}>
        {/* ─── Columna izquierda: qué hacer ─── */}
        <section className="columna" style={{ gap: 16 }}>
          {p.cancelado ? (
            <div className="aviso aviso-rojo columna" style={{ alignItems: "flex-start" }}>
              <strong style={{ fontSize: 20 }}>Este pedido está cancelado</strong>
              <button className="btn btn-blanco" onClick={() => actualizar({ cancelado: false })}>Volver a activarlo</button>
            </div>
          ) : p.paso >= ENTREGADO ? (
            <div className="panel columna" style={{ alignItems: "flex-start" }}>
              <h2>✅ Entregado</h2>
              <button className="btn btn-blanco btn-chico" onClick={() => actualizar({ paso: ENTREGADO - 1 })}>Me equivoqué, todavía no lo entrego</button>
            </div>
          ) : (
            <div className="panel columna" style={{ gap: 16 }}>
              <span className="etiqueta">Ahora toca</span>
              <h2 style={{ fontSize: 36 }}>{paso.icono} {p.paso === 0 ? "Empezar" : paso.corto}</h2>
              {"ayuda" in paso && <p style={{ margin: 0, fontSize: 19 }}>{paso.ayuda}</p>}

              {p.paso === 1 && (
                <form onSubmit={agregarCompra} className="columna" style={{ gap: 10 }}>
                  <label className="campo"><span>¿Te falta algo? Anótalo:</span>
                    <input value={compra} onChange={(e) => setCompra(e.target.value)} placeholder="Ej.: 1 kg de harina, crema de leche" />
                  </label>
                  <button className="btn btn-blanco">+ Agregar a la lista de compras</button>
                  {compraOk && <span className="suave">Anotado: «{compraOk}». <Link href="/compras">Ver lista</Link></span>}
                </form>
              )}

              {(p.paso === 3 || p.paso === 4) && (
                <div className="tarjeta columna" style={{ gap: 12, boxShadow: "none" }}>
                  {relojCorriendo ? (
                    <>
                      <span className="etiqueta">⏱ {p.timer_nombre}</span>
                      <span className="serif" style={{ fontSize: 72, textAlign: "center", fontVariantNumeric: "tabular-nums" }}>
                        {mmss(Date.parse(p.timer_fin!) - ahora)}
                      </span>
                      <span className="suave" style={{ textAlign: "center" }}>Cuando termine va a sonar una alarma. Deja la app abierta.</span>
                      <div className="fila">
                        <button className="btn btn-blanco" style={{ flex: 1 }} onClick={() => ponerReloj((Date.parse(p.timer_fin!) - Date.now()) / 60000 + 5, p.timer_nombre ?? "Horno")}>+5 min</button>
                        <button className="btn btn-blanco" style={{ flex: 1 }} onClick={() => actualizar({ timer_fin: null, timer_nombre: null })}>Quitar reloj</button>
                      </div>
                    </>
                  ) : (
                    <>
                      <span style={{ fontWeight: 600 }}>{p.paso === 3 ? "¿Cuántos minutos en el horno?" : "¿Cuánto tiempo para enfriar?"}</span>
                      <div className="opciones">
                        {(p.paso === 3 ? [30, 40, 45, 50, 60] : [30, 60, 90, 120]).map((m) => (
                          <button key={m} type="button" className="opcion" aria-pressed={minutos === m} onClick={() => setMinutos(m)}>{m} min</button>
                        ))}
                      </div>
                      <input type="number" inputMode="numeric" min={1} value={minutos} onChange={(e) => setMinutos(Number(e.target.value))} aria-label="Minutos" />
                      <button className="btn btn-accion btn-grande" onClick={() => ponerReloj(minutos, p.paso === 3 ? "Sacar del horno" : "Ya se enfrió")}>
                        ⏱ Poner reloj de {minutos} min
                      </button>
                    </>
                  )}
                </div>
              )}

              <button className="btn btn-accion btn-grande btn-ancho" onClick={() => avanzar()}>
                {paso.accion} ✓
              </button>
              {p.paso > 0 && (
                <button className="btn btn-blanco btn-chico" style={{ alignSelf: "flex-start" }} onClick={() => actualizar({ paso: p.paso - 1 })}>
                  ‹ Volver al paso anterior
                </button>
              )}
            </div>
          )}

          {/* Lista de todos los pasos */}
          <ol className="tarjeta" style={{ listStyle: "none", margin: 0, padding: 16, display: "flex", flexDirection: "column", gap: 4 }}>
            {PASOS.slice(1).map((s) => {
              const hecho = p.paso > s.n || p.paso >= ENTREGADO;
              const actual = p.paso === s.n;
              return (
                <li key={s.n} className="fila" style={{ padding: "8px 10px", borderRadius: 12, background: actual ? "var(--abricot-claro)" : undefined, fontWeight: actual ? 600 : 400, color: hecho ? "var(--pistache)" : undefined }}>
                  <span style={{ width: 30, textAlign: "center", fontSize: 20 }}>{hecho ? "✓" : s.icono}</span>
                  <span style={{ textDecoration: hecho ? "line-through" : undefined }}>{s.corto}</span>
                </li>
              );
            })}
          </ol>
        </section>

        {/* ─── Columna derecha: datos ─── */}
        <section className="columna" style={{ gap: 16 }}>
          <div className="tarjeta columna" style={{ gap: 12 }}>
            <span className="etiqueta">Cliente</span>
            <h2>{p.cliente_nombre}</h2>
            {p.cliente_telefono && (
              <div className="fila envolver">
                <a className="btn btn-suave" href={linkWhatsapp(p.cliente_telefono)} target="_blank" rel="noreferrer">💬 WhatsApp</a>
                <a className="btn btn-blanco" href={`tel:${p.cliente_telefono}`}>📞 Llamar</a>
              </div>
            )}
          </div>

          <div className="tarjeta columna" style={{ gap: 12 }}>
            <span className="etiqueta">Qué lleva</span>
            <p style={{ margin: 0, fontSize: 20 }}>{queLleva(p)}</p>
            {p.mensaje_torta && (
              <p className="italica" style={{ margin: 0, fontSize: 26, color: "var(--pistache)" }}>«{p.mensaje_torta}»</p>
            )}
            {p.notas && <p style={{ margin: 0, whiteSpace: "pre-wrap" }}><strong>Notas:</strong> {p.notas}</p>}
          </div>

          <div className="tarjeta columna" style={{ gap: 12 }}>
            <span className="etiqueta">Audios</span>
            {audios.length === 0 && <span className="suave">Sin audios.</span>}
            {audios.map((a) => <Reproductor key={a.id} a={a} />)}
            <label className="btn btn-suave" style={{ cursor: "pointer" }}>
              {subiendo ? "Subiendo…" : "🎤 Adjuntar audio"}
              <input type="file" accept="audio/*,.opus,.ogg,.m4a,.mp3" multiple hidden onChange={(e) => adjuntar(e.target.files)} />
            </label>
          </div>

          <div className="tarjeta columna" style={{ gap: 8 }}>
            <span className="etiqueta">Pago</span>
            <div className="fila entre"><span>Total</span><span>{soles(p.total)}</span></div>
            <div className="fila entre"><span>Adelanto</span><span>{soles(p.adelanto)}</span></div>
            <div className="fila entre">
              <span style={{ fontWeight: 600 }}>Le falta pagar</span>
              <span className="italica" style={{ fontSize: 34, color: saldo > 0 ? "var(--abricot-oscuro)" : "var(--pistache)" }}>
                {saldo > 0 ? soles(saldo) : "Pagado ✓"}
              </span>
            </div>
            {saldo > 0 && (
              <button className="btn btn-suave" onClick={() => actualizar({ adelanto: p.total })}>Ya me pagó todo</button>
            )}
          </div>

          <div className="fila envolver">
            <Link href={`/pedido/${p.id}/editar`} className="btn btn-blanco">✏️ Corregir pedido</Link>
            {!p.cancelado && <button className="btn btn-peligro" onClick={() => setPreguntarCancelar(true)}>Cancelar pedido</button>}
          </div>
        </section>
      </div>

      {/* ─── Aviso: ¡no es para hoy! ─── */}
      {avisoTemprano && (
        <div className="velo" role="alertdialog" aria-modal="true" aria-labelledby="temprano-titulo">
          <div className="dialogo">
            <span style={{ fontSize: 56, lineHeight: 1 }} aria-hidden="true">✋</span>
            <h2 id="temprano-titulo" style={{ fontSize: 34 }}>¡Espera! Este pedido no es para hoy</h2>
            <div className="aviso aviso-naranja" style={{ fontSize: 22, flexDirection: "column", gap: 4 }}>
              <span>Se entrega el</span>
              <strong style={{ fontSize: 28 }}>{capital(fechaLarga(p.fecha_entrega))}</strong>
              <span>{faltan(p.fecha_entrega)}</span>
            </div>
            <p style={{ margin: 0, fontSize: 19 }}>¿Igual quieres empezarlo ahora?</p>
            <button className="btn btn-suave btn-grande btn-ancho" onClick={() => setAvisoTemprano(false)}>No, todavía no</button>
            <button className="btn btn-blanco btn-ancho" onClick={() => avanzar(true)}>Sí, lo empiezo hoy</button>
          </div>
        </div>
      )}

      {cambiarFecha && (
        <div className="velo" role="dialog" aria-modal="true" aria-labelledby="fecha-titulo">
          <div className="dialogo">
            <h2 id="fecha-titulo">Cambiar fecha</h2>
            <p style={{ margin: 0 }} className="suave">Ahora es el {fechaLarga(p.fecha_entrega)}{p.hora_entrega ? ` a las ${hora(p.hora_entrega)}` : ""}.</p>
            <ElegirFecha fecha={nuevaFecha} setFecha={setNuevaFecha} horaV={nuevaHora} setHora={setNuevaHora} />
            <button className="btn btn-accion btn-grande btn-ancho" disabled={!nuevaFecha}
              onClick={async () => { await actualizar({ fecha_entrega: nuevaFecha, hora_entrega: nuevaHora || null }); setCambiarFecha(false); }}>
              Guardar nueva fecha
            </button>
            <button className="btn btn-blanco btn-ancho" onClick={() => setCambiarFecha(false)}>No cambiar</button>
          </div>
        </div>
      )}

      {preguntarCancelar && (
        <div className="velo" role="alertdialog" aria-modal="true" aria-labelledby="cancelar-titulo">
          <div className="dialogo">
            <h2 id="cancelar-titulo">¿Cancelar el pedido de {p.cliente_nombre}?</h2>
            <p style={{ margin: 0 }}>No se borra: lo puedes volver a activar después.</p>
            <button className="btn btn-peligro btn-grande btn-ancho" onClick={() => { actualizar({ cancelado: true, timer_fin: null }); setPreguntarCancelar(false); }}>
              Sí, cancelarlo
            </button>
            <button className="btn btn-blanco btn-ancho" onClick={() => setPreguntarCancelar(false)}>No</button>
          </div>
        </div>
      )}
    </>
  );
}
