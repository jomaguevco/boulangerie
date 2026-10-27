import { useCallback, useEffect, useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import * as DocumentPicker from "expo-document-picker";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import type { Audio, CambioFecha, Pedido } from "@/lib/tipos";
import { capital, diasHasta, faltan, fechaLarga, hora, soles } from "@/lib/fechas";
import { ENTREGADO, PASOS } from "@/lib/pasos";
import { subirAudio, urlAudio } from "@/lib/audios";
import { programarReloj, quitarReloj, sincronizarAvisos } from "@/lib/avisos";
import { C, T } from "@/lib/tema";
import { avisarRelojes, mmss } from "@/components/Relojes";
import { ChipCuando, queLleva } from "@/components/TarjetaPedido";
import ElegirFecha from "@/components/ElegirFecha";
import { FotosPedido } from "@/components/Fotos";
import { linkWhatsapp, mensajeConfirmacion, mensajeListo, mensajeSaldo } from "@/lib/mensajes";
import GrabarAudio, { type AudioGrabado } from "@/components/GrabarAudio";
import {
  Aviso, Boton, Campo, Cargando, Dialogo, Etiqueta, Fila, Opciones, Panel, Pantalla, Separador, Tarjeta, Texto, Titulo,
} from "@/components/ui";


function Reproductor({ a }: { a: Audio }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => { urlAudio(a.ruta).then(setUrl); }, [a.ruta]);
  const player = useAudioPlayer(url ? { uri: url } : null);
  const estado = useAudioPlayerStatus(player);
  const sonando = estado.playing;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={sonando ? "Pausar audio" : "Escuchar audio"}
      disabled={!url}
      onPress={() => {
        if (sonando) player.pause();
        else {
          if (estado.didJustFinish || (estado.duration > 0 && estado.currentTime >= estado.duration - 0.2)) player.seekTo(0);
          player.play();
        }
      }}
      style={{ flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: C.fondo, borderRadius: 14, padding: 10, borderWidth: 1, borderColor: C.linea }}
    >
      <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: C.verde, alignItems: "center", justifyContent: "center" }}>
        <Ionicons name={sonando ? "pause" : "play"} size={26} color={C.blanco} />
      </View>
      <View style={{ flex: 1 }}>
        <Texto negrita numberOfLines={1}>{a.nombre || "Audio de WhatsApp"}</Texto>
        <Texto suave tam={T.chico}>
          {url ? `${mmss(estado.currentTime * 1000)} / ${estado.duration ? mmss(estado.duration * 1000) : "--:--"}` : "Cargando…"}
        </Texto>
      </View>
    </Pressable>
  );
}

export default function DetallePedido() {
  const { id, nuevo } = useLocalSearchParams<{ id: string; nuevo?: string }>();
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

  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  if (!p) return <Cargando texto="Cargando pedido…" />;

  const dias = diasHasta(p.fecha_entrega);
  const saldo = Math.max(0, Number(p.total) - Number(p.adelanto));
  const paso = PASOS[p.paso];
  const relojCorriendo = !!p.timer_fin && Date.parse(p.timer_fin) > ahora;

  async function actualizar(cambio: Partial<Pedido>) {
    setP((x) => (x ? { ...x, ...cambio } : x));
    await supabase.from("pedidos").update(cambio).eq("id", p!.id);
    if ("timer_fin" in cambio) {
      if (cambio.timer_fin) await programarReloj(p!.id, p!.cliente_nombre, cambio.timer_nombre ?? null, cambio.timer_fin);
      else await quitarReloj(p!.id);
      avisarRelojes();
    }
    sincronizarAvisos();
    cargar();
  }

  /** Avanza al siguiente paso. Si el pedido es para dentro de 2 días o más, primero pregunta. */
  function avanzar(confirmado = false) {
    if (!confirmado && p!.paso <= 1 && dias >= 2) return setAvisoTemprano(true);
    setAvisoTemprano(false);
    actualizar({ paso: p!.paso + 1, ...(p!.timer_fin ? { timer_fin: null, timer_nombre: null } : {}) });
  }

  function ponerReloj(min: number, nombre: string) {
    actualizar({ timer_fin: new Date(Date.now() + min * 60000).toISOString(), timer_nombre: nombre });
  }

  async function agregarCompra() {
    if (!compra.trim()) return;
    await supabase.from("compras").insert({ texto: compra.trim(), pedido_id: p!.id });
    setCompraOk(compra.trim());
    setCompra("");
  }

  async function adjuntar() {
    const r = await DocumentPicker.getDocumentAsync({ type: "audio/*", multiple: true, copyToCacheDirectory: true });
    if (r.canceled) return;
    setSubiendo(true);
    try {
      for (const x of r.assets) await subirAudio(p!.id, x.uri, x.name, x.mimeType);
    } finally {
      setSubiendo(false);
      cargar();
    }
  }

  async function guardarGrabacion(a: AudioGrabado) {
    setSubiendo(true);
    try {
      await subirAudio(p!.id, a.uri, a.nombre, a.tipo);
    } finally {
      setSubiendo(false);
      cargar();
    }
  }

  return (
    <Pantalla titulo={`Pedido #${p.id}`} volver={() => (router.canGoBack() ? router.back() : router.replace("/"))}>
      {nuevo === "1" && (
        <Aviso tono="verde" icono="checkmark-circle">
          <Texto negrita color={C.verdeOscuro}>¡Pedido guardado! Te avisaré antes de la fecha.</Texto>
          {p.cliente_telefono ? (
            <>
              <Texto color={C.verdeOscuro}>Mándale la confirmación a la clienta para que revise la fecha:</Texto>
              <Boton variante="verde" icono="logo-whatsapp" texto="Enviar confirmación"
                onPress={() => Linking.openURL(linkWhatsapp(p.cliente_telefono!, mensajeConfirmacion(p)))} />
            </>
          ) : null}
        </Aviso>
      )}

      {/* ─── Fecha, bien grande ─── */}
      <Tarjeta acento={dias < 0 && p.paso < ENTREGADO ? C.alerta : C.accion} style={{ gap: 8 }}>
        <Etiqueta>Se entrega</Etiqueta>
        <Fila><ChipCuando fecha={p.fecha_entrega} grande /><Texto suave>{faltan(p.fecha_entrega)}</Texto></Fila>
        <Titulo tam={T.grande}>{capital(fechaLarga(p.fecha_entrega))}</Titulo>
        {p.hora_entrega && <Texto negrita tam={T.medio}>a las {hora(p.hora_entrega)}</Texto>}
        {cambios.length > 0 && (
          <Aviso tono="naranja" icono="swap-horizontal">
            <Texto negrita color={C.accionOscuro}>Le cambiaron la fecha</Texto>
            {cambios.map((c) => (
              <Texto key={c.id} tam={T.chico} color={C.accionOscuro}>
                Antes era el {fechaLarga(c.fecha_anterior)}{c.hora_anterior ? ` ${hora(c.hora_anterior)}` : ""}
              </Texto>
            ))}
          </Aviso>
        )}
        <Boton variante="suave" icono="calendar-outline" texto="Cambiar fecha"
          onPress={() => { setNuevaFecha(p.fecha_entrega); setNuevaHora(p.hora_entrega?.slice(0, 5) ?? ""); setCambiarFecha(true); }} />
      </Tarjeta>

      {/* ─── Qué toca ahora ─── */}
      {p.cancelado ? (
        <Aviso tono="rojo" icono="close-circle-outline">
          <Texto negrita tam={T.medio} color={C.alerta}>Este pedido está cancelado</Texto>
          <Boton variante="blanco" texto="Volver a activarlo" onPress={() => actualizar({ cancelado: false })} />
        </Aviso>
      ) : p.paso >= ENTREGADO ? (
        <Panel>
          <Fila><Ionicons name="checkmark-circle" size={32} color={C.verde} /><Titulo tam={T.titulo}>Entregado</Titulo></Fila>
          <Boton chico variante="blanco" texto="Me equivoqué, todavía no lo entrego" onPress={() => actualizar({ paso: ENTREGADO - 1 })} />
        </Panel>
      ) : (
        <Panel style={{ gap: 14 }}>
          <Etiqueta>Ahora toca</Etiqueta>
          <Fila style={{ flexWrap: "nowrap" }}>
            <Ionicons name={paso.icono} size={34} color={C.verdeOscuro} />
            <Titulo tam={T.grande} style={{ flex: 1 }}>{p.paso === 0 ? "Empezar" : paso.corto}</Titulo>
          </Fila>
          {paso.ayuda && <Texto tam={T.medio}>{paso.ayuda}</Texto>}

          {p.paso === 1 && (
            <View style={{ gap: 10 }}>
              <Campo etiqueta="¿Te falta algo? Anótalo:" value={compra} onChangeText={setCompra} placeholder="Ej.: 1 kg de harina" onSubmitEditing={agregarCompra} />
              <Boton variante="blanco" icono="cart-outline" texto="Agregar a la lista de compras" onPress={agregarCompra} />
              {!!compraOk && <Texto suave>Anotado: «{compraOk}».</Texto>}
            </View>
          )}

          {(p.paso === 3 || p.paso === 4) && (
            <Tarjeta style={{ gap: 12 }}>
              {relojCorriendo ? (
                <>
                  <Etiqueta>{p.timer_nombre}</Etiqueta>
                  <Texto negrita tam={64} style={{ textAlign: "center", fontVariant: ["tabular-nums"], lineHeight: 72 }}>
                    {mmss(Date.parse(p.timer_fin!) - ahora)}
                  </Texto>
                  <Texto suave style={{ textAlign: "center" }}>Cuando termine sonará una alarma, aunque el celular esté bloqueado.</Texto>
                  <Fila style={{ flexWrap: "nowrap" }}>
                    <Boton style={{ flex: 1 }} variante="blanco" icono="add" texto="5 min"
                      onPress={() => ponerReloj((Date.parse(p.timer_fin!) - Date.now()) / 60000 + 5, p.timer_nombre ?? "Horno")} />
                    <Boton style={{ flex: 1 }} variante="blanco" icono="stop-circle-outline" texto="Quitar"
                      onPress={() => actualizar({ timer_fin: null, timer_nombre: null })} />
                  </Fila>
                </>
              ) : (
                <>
                  <Texto negrita tam={T.medio}>{p.paso === 3 ? "¿Cuántos minutos en el horno?" : "¿Cuánto tiempo para enfriar?"}</Texto>
                  <Opciones
                    opciones={(p.paso === 3 ? [30, 40, 45, 50, 60] : [30, 60, 90, 120]).map((m) => ({ v: m, t: `${m} min` }))}
                    valor={minutos}
                    onCambio={setMinutos}
                  />
                  <Fila style={{ flexWrap: "nowrap" }}>
                    <Boton style={{ flex: 1 }} variante="blanco" icono="remove" texto="1" onPress={() => setMinutos((m) => Math.max(1, m - 1))} />
                    <Texto negrita tam={T.grande} style={{ minWidth: 90, textAlign: "center" }}>{minutos} min</Texto>
                    <Boton style={{ flex: 1 }} variante="blanco" icono="add" texto="1" onPress={() => setMinutos((m) => m + 1)} />
                  </Fila>
                  <Boton grande icono="timer-outline" texto={`Poner reloj de ${minutos} min`}
                    onPress={() => ponerReloj(minutos, p.paso === 3 ? "Sacar del horno" : "Ya se enfrió")} />
                </>
              )}
            </Tarjeta>
          )}

          <Boton grande variante="verde" icono="checkmark-circle-outline" texto={paso.accion} onPress={() => avanzar()} />
          {p.paso > 0 && <Boton chico variante="blanco" icono="arrow-undo-outline" texto="Volver al paso anterior" onPress={() => actualizar({ paso: p.paso - 1 })} />}
        </Panel>
      )}

      {/* Todos los pasos */}
      <Tarjeta style={{ gap: 2 }}>
        <Etiqueta>Pasos</Etiqueta>
        {PASOS.slice(1).map((s) => {
          const hecho = p.paso > s.n || p.paso >= ENTREGADO;
          const actual = p.paso === s.n;
          return (
            <Fila key={s.n} style={{ paddingVertical: 8, paddingHorizontal: 8, borderRadius: 10, backgroundColor: actual ? C.accionClaro : undefined, flexWrap: "nowrap" }}>
              <Ionicons name={hecho ? "checkmark-circle" : actual ? "ellipse" : "ellipse-outline"} size={24} color={hecho ? C.verde : actual ? C.accionOscuro : C.borde} />
              <Texto negrita={actual} color={hecho ? C.verde : undefined} style={hecho ? { textDecorationLine: "line-through" } : undefined}>{s.corto}</Texto>
            </Fila>
          );
        })}
      </Tarjeta>

      {/* Cliente */}
      <Tarjeta>
        <Etiqueta>Cliente</Etiqueta>
        <Titulo tam={T.titulo}>{p.cliente_nombre}</Titulo>
        {p.cliente_telefono ? (
          <>
            <Fila style={{ flexWrap: "nowrap" }}>
              <Boton style={{ flex: 1 }} variante="suave" icono="logo-whatsapp" texto="Escribirle" onPress={() => Linking.openURL(linkWhatsapp(p.cliente_telefono!))} />
              <Boton style={{ flex: 1 }} variante="blanco" icono="call-outline" texto="Llamar" onPress={() => Linking.openURL(`tel:${p.cliente_telefono}`)} />
            </Fila>
            <Separador />
            <Texto negrita tam={16}>Mensajes listos para enviar</Texto>
            <Boton variante="blanco" icono="checkmark-done-outline" texto="Confirmar el pedido"
              onPress={() => Linking.openURL(linkWhatsapp(p.cliente_telefono!, mensajeConfirmacion(p)))} />
            <Boton variante="blanco" icono="gift-outline" texto="Avisar que ya está listo"
              onPress={() => Linking.openURL(linkWhatsapp(p.cliente_telefono!, mensajeListo(p)))} />
            {saldo > 0 && (
              <Boton variante="blanco" icono="cash-outline" texto="Recordarle el saldo"
                onPress={() => Linking.openURL(linkWhatsapp(p.cliente_telefono!, mensajeSaldo(p)))} />
            )}
          </>
        ) : (
          <Texto suave>Sin celular. Agrégalo con «Corregir pedido» para enviarle mensajes por WhatsApp.</Texto>
        )}
      </Tarjeta>

      {/* Qué lleva */}
      <Tarjeta>
        <Etiqueta>Qué lleva</Etiqueta>
        <Texto tam={T.medio}>{queLleva(p)}</Texto>
        {p.mensaje_torta && (
          <View style={{ backgroundColor: C.fondo, borderRadius: 12, padding: 12 }}>
            <Texto suave tam={T.chico}>Mensaje en la torta</Texto>
            <Texto negrita tam={T.medio} color={C.verde}>«{p.mensaje_torta}»</Texto>
          </View>
        )}
        {p.notas && <Texto><Texto negrita>Notas: </Texto>{p.notas}</Texto>}
      </Tarjeta>

      {/* Fotos del diseño */}
      <Tarjeta>
        <Etiqueta>Fotos del diseño</Etiqueta>
        <FotosPedido pedidoId={p.id} />
      </Tarjeta>

      {/* Audios */}
      <Tarjeta>
        <Etiqueta>Audios</Etiqueta>
        {audios.length === 0 && <Texto suave>Sin audios.</Texto>}
        {audios.map((a) => <Reproductor key={a.id} a={a} />)}
        <GrabarAudio cargando={subiendo} onListo={guardarGrabacion} />
        <Boton variante="blanco" icono="folder-open-outline" texto="Elegir un audio guardado" onPress={adjuntar} deshabilitado={subiendo} />
      </Tarjeta>

      {/* Pago */}
      <Tarjeta>
        <Etiqueta>Pago</Etiqueta>
        <Fila entre><Texto>Total</Texto><Texto>{soles(p.total)}</Texto></Fila>
        <Fila entre><Texto>Adelanto</Texto><Texto>{soles(p.adelanto)}</Texto></Fila>
        <Separador />
        <Fila entre>
          <Texto negrita>Le falta pagar</Texto>
          <Texto negrita tam={T.grande} color={saldo > 0 ? C.accionOscuro : C.verde}>{saldo > 0 ? soles(saldo) : "Pagado"}</Texto>
        </Fila>
        {saldo > 0 && <Boton variante="suave" icono="cash-outline" texto="Ya me pagó todo" onPress={() => actualizar({ adelanto: p.total })} />}
      </Tarjeta>

      <Boton variante="blanco" icono="create-outline" texto="Corregir pedido" onPress={() => router.push(`/pedido/editar/${p.id}`)} />
      {!p.cancelado && <Boton variante="peligro" icono="close-circle-outline" texto="Cancelar pedido" onPress={() => setPreguntarCancelar(true)} />}

      {/* ─── ¡No es para hoy! ─── */}
      <Dialogo visible={avisoTemprano} onCerrar={() => setAvisoTemprano(false)}>
        <View style={{ alignItems: "center" }}>
          <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: C.accionClaro, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="hand-left" size={46} color={C.accionOscuro} />
          </View>
        </View>
        <Titulo style={{ textAlign: "center" }}>¡Espera! Este pedido no es para hoy</Titulo>
        <Aviso tono="naranja" icono="calendar">
          <Texto color={C.accionOscuro}>Se entrega el</Texto>
          <Texto negrita tam={T.titulo} color={C.accionOscuro}>{capital(fechaLarga(p.fecha_entrega))}</Texto>
          <Texto color={C.accionOscuro}>{faltan(p.fecha_entrega)}</Texto>
        </Aviso>
        <Texto tam={T.medio}>¿Igual quieres empezarlo ahora?</Texto>
        <Boton grande variante="verde" texto="No, todavía no" onPress={() => setAvisoTemprano(false)} />
        <Boton variante="blanco" texto="Sí, lo empiezo hoy" onPress={() => avanzar(true)} />
      </Dialogo>

      <Dialogo visible={cambiarFecha} onCerrar={() => setCambiarFecha(false)}>
        <Titulo>Cambiar fecha</Titulo>
        <Texto suave>Ahora es el {fechaLarga(p.fecha_entrega)}{p.hora_entrega ? ` a las ${hora(p.hora_entrega)}` : ""}</Texto>
        <ElegirFecha fecha={nuevaFecha} setFecha={setNuevaFecha} horaV={nuevaHora} setHora={setNuevaHora} />
        <Boton grande icono="checkmark" texto="Guardar nueva fecha" deshabilitado={!nuevaFecha}
          onPress={async () => { setCambiarFecha(false); await actualizar({ fecha_entrega: nuevaFecha, hora_entrega: nuevaHora || null }); }} />
        <Boton variante="blanco" texto="No cambiar" onPress={() => setCambiarFecha(false)} />
      </Dialogo>

      <Dialogo visible={preguntarCancelar} onCerrar={() => setPreguntarCancelar(false)}>
        <Titulo>¿Cancelar el pedido de {p.cliente_nombre}?</Titulo>
        <Texto>No se borra: lo puedes volver a activar después.</Texto>
        <Boton variante="peligro" texto="Sí, cancelarlo" onPress={() => { setPreguntarCancelar(false); actualizar({ cancelado: true, timer_fin: null }); }} />
        <Boton variante="blanco" texto="No" onPress={() => setPreguntarCancelar(false)} />
      </Dialogo>
    </Pantalla>
  );
}
