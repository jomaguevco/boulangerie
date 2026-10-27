import { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import * as DocumentPicker from "expo-document-picker";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import type { Pedido, PedidoItem, Producto } from "@/lib/tipos";
import { capital, faltan, fechaLarga, hora, soles } from "@/lib/fechas";
import { subirAudio } from "@/lib/audios";
import { sincronizarAvisos } from "@/lib/avisos";
import { C, R, T } from "@/lib/tema";
import ElegirFecha from "./ElegirFecha";
import GrabarAudio from "./GrabarAudio";
import { FotosLocales, type FotoLocal } from "./Fotos";
import { subirFoto } from "@/lib/fotos";
import { Aviso, Boton, Campo, Dialogo, Etiqueta, Fila, Opciones, Separador, Tarjeta, Texto, Titulo } from "./ui";

export type AudioLocal = { uri: string; nombre: string | null; tipo: string | null };

function Seccion({ n, titulo, children }: { n: number; titulo: string; children: React.ReactNode }) {
  return (
    <Tarjeta style={{ gap: 14 }}>
      <Fila style={{ gap: 12 }}>
        <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.panel, alignItems: "center", justifyContent: "center" }}>
          <Texto negrita color={C.verdeOscuro}>{n}</Texto>
        </View>
        <Titulo tam={T.titulo}>{titulo}</Titulo>
      </Fila>
      {children}
    </Tarjeta>
  );
}

type Clienta = { nombre: string; telefono: string | null };

export default function FormPedido({ inicial, audioInicial, textoInicial, fotosIniciales, alGuardar }: {
  inicial?: Pedido; audioInicial?: AudioLocal | null; textoInicial?: string; fotosIniciales?: FotoLocal[];
  /** Se llama después de guardar (para dejar el formulario en blanco). */
  alGuardar?: () => void;
}) {
  const editando = !!inicial;
  const [productos, setProductos] = useState<Producto[]>([]);
  const [categoria, setCategoria] = useState("Todo");

  const [nombre, setNombre] = useState(inicial?.cliente_nombre ?? "");
  const [telefono, setTelefono] = useState(inicial?.cliente_telefono ?? "");
  const [fecha, setFecha] = useState(inicial?.fecha_entrega ?? "");
  const [horaV, setHora] = useState(inicial?.hora_entrega?.slice(0, 5) ?? "");
  const [items, setItems] = useState<PedidoItem[]>(inicial?.pedido_items ?? []);
  const [descripcion, setDescripcion] = useState(inicial?.descripcion ?? "");
  const [mensaje, setMensaje] = useState(inicial?.mensaje_torta ?? "");
  const [notas, setNotas] = useState(inicial?.notas ?? textoInicial ?? "");
  const [totalManual, setTotalManual] = useState(inicial ? String(inicial.total) : "");
  const [adelanto, setAdelanto] = useState(inicial ? String(inicial.adelanto) : "");
  const [audios, setAudios] = useState<AudioLocal[]>(audioInicial ? [audioInicial] : []);
  const [fotos, setFotos] = useState<FotoLocal[]>(fotosIniciales ?? []);

  // Clientas de pedidos anteriores, para no volver a escribir su celular
  const [clientas, setClientas] = useState<Clienta[]>([]);
  const [escribiendoNombre, setEscribiendoNombre] = useState(false);
  // Pedidos que ya hay ese día, para avisar si está cargado
  const [delDia, setDelDia] = useState<{ id: number; cliente_nombre: string }[]>([]);
  const [maxDia, setMaxDia] = useState(3);

  const [confirmar, setConfirmar] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase.from("pedidos").select("cliente_nombre, cliente_telefono").order("created_at", { ascending: false }).limit(500)
      .then(({ data }) => {
        const vistos = new Map<string, Clienta>();
        for (const c of (data as { cliente_nombre: string; cliente_telefono: string | null }[]) ?? []) {
          const clave = (c.cliente_telefono?.replace(/\D/g, "") || c.cliente_nombre.trim().toLowerCase());
          if (!vistos.has(clave)) vistos.set(clave, { nombre: c.cliente_nombre, telefono: c.cliente_telefono });
        }
        setClientas(Array.from(vistos.values()));
      });
    supabase.from("ajustes").select("valor").eq("clave", "max_pedidos_dia").maybeSingle()
      .then(({ data }) => { if (data?.valor) setMaxDia(Number(data.valor) || 3); });
  }, []);

  useEffect(() => {
    if (!fecha) return setDelDia([]);
    let q = supabase.from("pedidos").select("id, cliente_nombre").eq("fecha_entrega", fecha).eq("cancelado", false);
    if (inicial) q = q.neq("id", inicial.id);
    q.then(({ data }) => setDelDia((data as { id: number; cliente_nombre: string }[]) ?? []));
  }, [fecha, inicial]);

  const sugerencias = escribiendoNombre && nombre.trim().length >= 2
    ? clientas.filter((c) => c.nombre.toLowerCase().includes(nombre.trim().toLowerCase()) && c.nombre !== nombre).slice(0, 4)
    : [];

  useEffect(() => {
    supabase.from("productos").select("*").eq("activo", true).order("categoria").order("nombre")
      .then(({ data }) => setProductos((data as Producto[]) ?? []));
  }, []);

  const categorias = useMemo(() => ["Todo", ...Array.from(new Set(productos.map((p) => p.categoria)))], [productos]);
  const visibles = productos.filter((p) => categoria === "Todo" || p.categoria === categoria);

  const sumaItems = items.reduce((s, i) => s + Number(i.precio) * i.cantidad, 0);
  const total = totalManual !== "" ? Number(totalManual.replace(",", ".")) || 0 : sumaItems;
  const adelantoN = Number(adelanto.replace(",", ".")) || 0;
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

  async function elegirAudio() {
    const r = await DocumentPicker.getDocumentAsync({ type: "audio/*", multiple: true, copyToCacheDirectory: true });
    if (!r.canceled) setAudios((a) => [...a, ...r.assets.map((x) => ({ uri: x.uri, nombre: x.name, tipo: x.mimeType ?? null }))]);
  }

  function revisar() {
    setError("");
    if (!nombre.trim()) return setError("Falta el nombre de quién pide (paso 2).");
    if (!fecha) return setError("Falta elegir para qué día es (paso 3).");
    if (items.length === 0 && !descripcion.trim()) return setError("Falta decir qué quiere: toca un producto o escríbelo (paso 1).");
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
      for (const a of audios) await subirAudio(id!, a.uri, a.nombre, a.tipo);
      for (const f of fotos) await subirFoto(id!, f.uri, f.tipo);
      sincronizarAvisos();
      setConfirmar(false);
      alGuardar?.();
      if (editando) router.back();
      else {
        // Así, al tocar «Atrás» desde el pedido se vuelve a «Hoy» en vez de cerrar la app.
        router.navigate("/");
        router.push({ pathname: "/pedido/[id]", params: { id: String(id), nuevo: "1" } });
      }
    } catch (e) {
      setError("No se pudo guardar. Revisa tu internet e inténtalo otra vez.\n(" + (e as Error).message + ")");
      setGuardando(false);
      setConfirmar(false);
    }
  }

  return (
    <View style={{ gap: 18 }}>
      <Seccion n={1} titulo="¿Qué quiere?">
        <Texto suave>Toca lo que pidió. Si no está, escríbelo abajo.</Texto>
        <Opciones opciones={categorias.map((c) => ({ v: c, t: c }))} valor={categoria} onCambio={setCategoria} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {visibles.map((p) => {
            const cant = items.find((i) => i.producto_id === p.id)?.cantidad;
            return (
              <Pressable
                key={p.id}
                accessibilityRole="button"
                accessibilityLabel={`Agregar ${p.nombre}`}
                onPress={() => agregar(p)}
                style={({ pressed }) => ({
                  width: "48%", flexGrow: 1, minHeight: 92, padding: 12, borderRadius: R.boton, gap: 4,
                  backgroundColor: cant ? C.panel : C.fondo, borderWidth: cant ? 2 : 1, borderColor: cant ? C.verde : C.linea,
                  opacity: pressed ? 0.8 : 1,
                })}
              >
                <Texto negrita tam={16}>{p.nombre}</Texto>
                <Fila entre>
                  <Texto color={C.verde} negrita>S/ {Number(p.precio)}</Texto>
                  {cant ? (
                    <View style={{ backgroundColor: C.verde, borderRadius: 99, minWidth: 30, height: 30, alignItems: "center", justifyContent: "center" }}>
                      <Texto negrita color={C.blanco}>{cant}</Texto>
                    </View>
                  ) : <Ionicons name="add-circle-outline" size={26} color={C.verde} />}
                </Fila>
              </Pressable>
            );
          })}
        </View>
        {productos.length === 0 && <Texto suave>Todavía no hay productos. Puedes agregarlos en «Más → Productos y precios».</Texto>}

        {items.length > 0 && (
          <View style={{ gap: 8 }}>
            <Etiqueta>Lo que lleva</Etiqueta>
            {items.map((i, k) => (
              <Fila key={k} entre style={{ backgroundColor: C.fondo, borderRadius: R.boton, padding: 10, flexWrap: "nowrap" }}>
                <View style={{ flex: 1 }}>
                  <Texto negrita tam={16}>{i.nombre}</Texto>
                  <Texto suave tam={14}>S/ {i.precio} c/u</Texto>
                </View>
                <Fila style={{ gap: 6, flexWrap: "nowrap" }}>
                  <Pressable accessibilityLabel="Quitar uno" onPress={() => cambiar(k, -1)} style={botonCant}><Ionicons name="remove" size={24} color={C.texto} /></Pressable>
                  <Texto negrita tam={T.medio} style={{ minWidth: 26, textAlign: "center" }}>{i.cantidad}</Texto>
                  <Pressable accessibilityLabel="Agregar uno" onPress={() => cambiar(k, 1)} style={botonCant}><Ionicons name="add" size={24} color={C.texto} /></Pressable>
                </Fila>
              </Fila>
            ))}
          </View>
        )}

        <Campo etiqueta="Otro pedido o detalles" ayuda="(sabor, tamaño, relleno…)" value={descripcion} onChangeText={setDescripcion} multiline
          placeholder="Ej.: torta de 2 pisos, relleno de manjar, decoración de Frozen" />
      </Seccion>

      <Seccion n={2} titulo="¿Quién pide?">
        <Campo etiqueta="Nombre" value={nombre} onChangeText={(v) => { setNombre(v); setEscribiendoNombre(true); }}
          onBlur={() => setTimeout(() => setEscribiendoNombre(false), 300)}
          placeholder="Nombre de la clienta o cliente" autoCapitalize="words" />
        {sugerencias.length > 0 && (
          <View style={{ gap: 6 }}>
            <Texto suave tam={14}>¿Es alguna de estas clientas?</Texto>
            {sugerencias.map((c, k) => (
              <Pressable key={k} accessibilityRole="button" onPress={() => { setNombre(c.nombre); if (c.telefono) setTelefono(c.telefono); setEscribiendoNombre(false); }}
                style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: R.boton, backgroundColor: pressed ? C.panel : C.fondo, borderWidth: 1, borderColor: C.borde })}>
                <Ionicons name="person-circle-outline" size={26} color={C.verde} />
                <View style={{ flex: 1 }}>
                  <Texto negrita>{c.nombre}</Texto>
                  {c.telefono && <Texto suave tam={14}>{c.telefono}</Texto>}
                </View>
                <Texto negrita color={C.verde}>Elegir</Texto>
              </Pressable>
            ))}
          </View>
        )}
        <Campo etiqueta="Celular" ayuda="(para escribirle por WhatsApp)" value={telefono} onChangeText={setTelefono} placeholder="9xx xxx xxx" keyboardType="phone-pad" />
      </Seccion>

      <Seccion n={3} titulo="¿Para cuándo?">
        <ElegirFecha fecha={fecha} setFecha={setFecha} horaV={horaV} setHora={setHora} avisoDia={delDia.length > 0 && (
          <Aviso tono={delDia.length >= maxDia ? "rojo" : "naranja"} icono={delDia.length >= maxDia ? "warning-outline" : "information-circle-outline"}>
            <Texto negrita color={delDia.length >= maxDia ? C.alerta : C.accionOscuro}>
              {delDia.length >= maxDia ? `¡Ese día ya está lleno! Tienes ${delDia.length} pedidos.` : `Ese día ya tienes ${delDia.length} pedido${delDia.length === 1 ? "" : "s"}.`}
            </Texto>
            <Texto color={delDia.length >= maxDia ? C.alerta : C.accionOscuro}>{delDia.map((d) => d.cliente_nombre).join(", ")}</Texto>
          </Aviso>
        )} />
      </Seccion>

      <Seccion n={4} titulo="Detalles">
        <Campo etiqueta="Mensaje en la torta" value={mensaje} onChangeText={setMensaje} placeholder="Ej.: Feliz cumpleaños, Lucía" />
        <Campo etiqueta="Notas" ayuda="(lo que te dijeron por WhatsApp)" value={notas} onChangeText={setNotas} multiline placeholder="Ej.: sin nueces, la recoge su hija" />
        <View style={{ gap: 8 }}>
          <Texto negrita tam={16}>Foto de cómo quiere la torta</Texto>
          <FotosLocales fotos={fotos} setFotos={setFotos} />
        </View>
        <View style={{ gap: 8 }}>
          <Texto negrita tam={16}>Audios de WhatsApp</Texto>
          {audios.map((a, k) => (
            <Fila key={k} entre style={{ flexWrap: "nowrap" }}>
              <Fila style={{ flex: 1, flexWrap: "nowrap" }}>
                <Ionicons name="musical-notes-outline" size={22} color={C.verde} />
                <Texto numberOfLines={1} style={{ flex: 1 }}>{a.nombre || "Audio"}</Texto>
              </Fila>
              <Boton chico variante="blanco" texto="Quitar" onPress={() => setAudios((x) => x.filter((_, j) => j !== k))} />
            </Fila>
          ))}
          <GrabarAudio onListo={(a) => setAudios((x) => [...x, a])} />
          <Boton variante="blanco" icono="folder-open-outline" texto="Elegir un audio guardado" onPress={elegirAudio} />
        </View>
      </Seccion>

      <Seccion n={5} titulo="Precio">
        <Campo etiqueta="Total (S/)" ayuda={items.length ? `suma de productos: ${soles(sumaItems)}` : undefined}
          value={totalManual !== "" ? totalManual : sumaItems ? String(sumaItems) : ""} onChangeText={setTotalManual} keyboardType="decimal-pad" placeholder="0" />
        <View style={{ gap: 8 }}>
          <Texto negrita tam={16}>¿Cuánto te adelantó?</Texto>
          <Opciones
            opciones={[{ v: "nada", t: "Nada" }, { v: "mitad", t: "La mitad" }, { v: "todo", t: "Todo" }]}
            valor={adelantoN === 0 && adelanto !== "" ? "nada" : total > 0 && adelantoN === total / 2 ? "mitad" : total > 0 && adelantoN === total ? "todo" : null}
            onCambio={(v) => setAdelanto(v === "nada" ? "0" : String(v === "mitad" ? total / 2 : total))}
          />
          <Campo etiqueta="Otro monto (S/)" value={adelanto} onChangeText={setAdelanto} keyboardType="decimal-pad" placeholder="0" />
        </View>
        <Separador />
        <Fila entre><Texto>Total</Texto><Texto>{soles(total)}</Texto></Fila>
        <Fila entre><Texto>Adelanto</Texto><Texto>{soles(adelantoN)}</Texto></Fila>
        <Fila entre><Texto negrita>Le falta pagar</Texto><Texto negrita tam={T.grande} color={C.verde}>{soles(saldo)}</Texto></Fila>
      </Seccion>

      {!!error && <Aviso tono="rojo" icono="alert-circle-outline">{error}</Aviso>}

      <Boton grande texto={editando ? "Guardar cambios" : "Confirmar pedido"} icono="checkmark" onPress={revisar} />
      <Boton variante="blanco" texto="Cancelar" onPress={() => router.back()} />

      <Dialogo visible={confirmar} onCerrar={() => setConfirmar(false)}>
        <Titulo>¿Está todo bien?</Titulo>
        <Aviso tono="naranja" icono="calendar">
          <Etiqueta color={C.accionOscuro}>Se entrega el</Etiqueta>
          <Texto negrita tam={T.titulo} color={C.accionOscuro}>{fecha ? capital(fechaLarga(fecha)) : ""}</Texto>
          <Texto color={C.accionOscuro}>{horaV ? `a las ${hora(horaV)} · ` : ""}{fecha ? faltan(fecha) : ""}</Texto>
        </Aviso>
        <Texto tam={T.medio}>
          Para <Texto negrita tam={T.medio}>{nombre}</Texto>: {[...items.map((i) => `${i.cantidad} × ${i.nombre}`), descripcion].filter(Boolean).join(", ")}
        </Texto>
        <Texto tam={T.medio}>Total {soles(total)} · le falta pagar <Texto negrita tam={T.medio}>{soles(saldo)}</Texto></Texto>
        <Boton grande texto="Sí, guardar" icono="checkmark" onPress={guardar} cargando={guardando} />
        <Boton variante="blanco" texto="No, quiero corregir algo" onPress={() => setConfirmar(false)} deshabilitado={guardando} />
      </Dialogo>
    </View>
  );
}

const botonCant = {
  width: 46, height: 46, borderRadius: 12, backgroundColor: C.blanco, borderWidth: 1, borderColor: C.linea,
  alignItems: "center" as const, justifyContent: "center" as const,
};

