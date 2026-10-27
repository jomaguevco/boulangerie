import { useEffect, useState } from "react";
import { Image, View } from "react-native";
import { router } from "expo-router";
import { useShareIntentContext } from "expo-share-intent";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import type { Pedido } from "@/lib/tipos";
import { subirAudio } from "@/lib/audios";
import { subirFoto } from "@/lib/fotos";
import type { FotoLocal } from "@/components/Fotos";
import { ENTREGADO } from "@/lib/pasos";
import { cuando } from "@/lib/fechas";
import { C, T } from "@/lib/tema";
import FormPedido, { type AudioLocal } from "@/components/FormPedido";
import { Aviso, Boton, Fila, Pantalla, Tarjeta, Texto, Titulo, Vacio } from "@/components/ui";

/** Llega aquí cuando comparte un audio o un mensaje desde WhatsApp hacia la app. */
export default function Compartir() {
  const { shareIntent, resetShareIntent } = useShareIntentContext();
  // Se copia al entrar: el contexto se limpia cuando la app pasa a segundo plano.
  const [audios] = useState<AudioLocal[]>(() =>
    (shareIntent.files ?? []).filter((f) => !f.mimeType?.startsWith("image/"))
      .map((f) => ({ uri: f.path, nombre: f.fileName, tipo: f.mimeType })));
  const [fotos] = useState<FotoLocal[]>(() =>
    (shareIntent.files ?? []).filter((f) => f.mimeType?.startsWith("image/"))
      .map((f) => ({ uri: f.path, tipo: f.mimeType })));
  const audio = audios[0] ?? null;
  const [texto] = useState(() => shareIntent.text ?? "");
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [nuevo, setNuevo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase.from("pedidos").select("*").eq("cancelado", false).lt("paso", ENTREGADO).order("fecha_entrega").limit(30)
      .then(({ data }) => setPedidos((data as Pedido[]) ?? []));
    return () => resetShareIntent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function guardarEn(p: Pedido) {
    setGuardando(true);
    setError("");
    try {
      for (const a of audios) await subirAudio(p.id, a.uri, a.nombre, a.tipo);
      for (const f of fotos) await subirFoto(p.id, f.uri, f.tipo);
      if (texto) await supabase.from("pedidos").update({ notas: [p.notas, texto].filter(Boolean).join("\n") }).eq("id", p.id);
      router.dismissTo("/");
      router.push(`/pedido/${p.id}`);
    } catch (e) {
      setError("No se pudo guardar. Revisa tu internet. (" + (e as Error).message + ")");
      setGuardando(false);
    }
  }

  const salir = () => (router.canGoBack() ? router.back() : router.replace("/"));

  if (!audio && !fotos.length && !texto) {
    return (
      <Pantalla titulo="Compartir" volver={salir}>
        <Vacio icono="share-outline" titulo="No llegó nada" texto="Vuelve a compartir el audio desde WhatsApp." />
      </Pantalla>
    );
  }

  if (nuevo) {
    return (
      <Pantalla titulo="Nuevo pedido" volver={() => setNuevo(false)}>
        <FormPedido audioInicial={audio} textoInicial={texto} fotosIniciales={fotos} />
      </Pantalla>
    );
  }

  return (
    <Pantalla titulo={fotos.length ? (fotos.length === 1 ? "Recibí una foto" : `Recibí ${fotos.length} fotos`) : audio ? "Recibí un audio" : "Recibí un mensaje"} volver={salir}>
      <Tarjeta>
        {fotos.length > 0 && (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {fotos.map((f, k) => <Image key={k} source={{ uri: f.uri }} style={{ width: "31%", aspectRatio: 1, borderRadius: 12 }} />)}
          </View>
        )}
        {audios.map((a, k) => (
          <Fila key={k} style={{ flexWrap: "nowrap" }}>
            <Ionicons name="musical-notes" size={28} color={C.verde} />
            <Texto style={{ flex: 1 }} numberOfLines={1}>{a.nombre ?? "Audio de WhatsApp"}</Texto>
          </Fila>
        ))}
        {!!texto && (
          <Fila style={{ flexWrap: "nowrap" }}>
            <Ionicons name="chatbubble-ellipses-outline" size={28} color={C.verde} />
            <Texto style={{ flex: 1 }} numberOfLines={6}>{texto}</Texto>
          </Fila>
        )}
      </Tarjeta>

      <Titulo tam={T.titulo}>¿De qué pedido es?</Titulo>
      <Boton grande icono="add-circle-outline" texto="Es un pedido nuevo" onPress={() => setNuevo(true)} deshabilitado={guardando} />
      {!!error && <Aviso tono="rojo" icono="alert-circle-outline">{error}</Aviso>}
      <View style={{ gap: 10 }}>
        {pedidos.map((p) => (
          <Tarjeta key={p.id} onPress={guardando ? undefined : () => guardarEn(p)}>
            <Fila entre style={{ flexWrap: "nowrap" }}>
              <View style={{ flex: 1 }}>
                <Texto negrita tam={T.medio}>{p.cliente_nombre}</Texto>
                <Texto suave>{cuando(p.fecha_entrega)} · #{p.id}</Texto>
              </View>
              <Texto negrita color={C.verde}>Guardar aquí</Texto>
              <Ionicons name="chevron-forward" size={22} color={C.verde} />
            </Fila>
          </Tarjeta>
        ))}
      </View>
    </Pantalla>
  );
}
