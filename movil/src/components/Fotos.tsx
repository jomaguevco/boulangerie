import { useCallback, useEffect, useState } from "react";
import { Image, Linking, Modal, Pressable, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import type { Foto } from "@/lib/tipos";
import { borrarFoto, subirFoto, urlFoto } from "@/lib/fotos";
import { C } from "@/lib/tema";
import { Aviso, Boton, Fila, Texto } from "./ui";

export type FotoLocal = { uri: string; tipo: string | null };

/** Abre la cámara o la galería y devuelve las fotos elegidas (o null si canceló). */
export function useElegirFotos() {
  const [sinPermiso, setSinPermiso] = useState(false);

  async function camara(): Promise<FotoLocal[] | null> {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) { setSinPermiso(true); return null; }
    setSinPermiso(false);
    const r = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.7 });
    return r.canceled ? null : r.assets.map((a) => ({ uri: a.uri, tipo: a.mimeType ?? "image/jpeg" }));
  }

  async function galeria(): Promise<FotoLocal[] | null> {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.7, allowsMultipleSelection: true });
    return r.canceled ? null : r.assets.map((a) => ({ uri: a.uri, tipo: a.mimeType ?? "image/jpeg" }));
  }

  return { camara, galeria, sinPermiso };
}

function AvisoPermiso() {
  return (
    <Aviso tono="naranja" icono="camera-outline">
      <Texto color={C.accionOscuro}>La app necesita permiso para usar la cámara.</Texto>
      <Boton chico variante="blanco" icono="settings-outline" texto="Abrir ajustes" onPress={() => Linking.openSettings()} />
    </Aviso>
  );
}

/** Foto en grande, a pantalla completa. */
function VerFoto({ uri, onCerrar, onBorrar }: { uri: string | null; onCerrar: () => void; onBorrar?: () => void }) {
  return (
    <Modal visible={!!uri} transparent animationType="fade" onRequestClose={onCerrar} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.92)", padding: 16, paddingTop: 48, gap: 16 }}>
        {uri && <Image source={{ uri }} style={{ flex: 1 }} resizeMode="contain" accessibilityLabel="Foto del diseño" />}
        <Fila style={{ flexWrap: "nowrap" }}>
          <Boton style={{ flex: 1 }} grande variante="blanco" icono="close" texto="Cerrar" onPress={onCerrar} />
          {onBorrar && <Boton variante="peligro" icono="trash-outline" texto="Borrar" onPress={onBorrar} />}
        </Fila>
      </View>
    </Modal>
  );
}

function Miniatura({ uri, onPress }: { uri: string | null; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="imagebutton" accessibilityLabel="Ver foto en grande" onPress={onPress}
      style={{ width: "31%", aspectRatio: 1, borderRadius: 12, overflow: "hidden", backgroundColor: C.neutro, borderWidth: 1, borderColor: C.linea }}>
      {uri ? <Image source={{ uri }} style={{ width: "100%", height: "100%" }} /> : (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><Ionicons name="image-outline" size={28} color={C.borde} /></View>
      )}
    </Pressable>
  );
}

/** Fotos ya guardadas de un pedido (pantalla del pedido). */
export function FotosPedido({ pedidoId }: { pedidoId: number }) {
  const [fotos, setFotos] = useState<(Foto & { url: string | null })[]>([]);
  const [abierta, setAbierta] = useState<(Foto & { url: string | null }) | null>(null);
  const [preguntar, setPreguntar] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const { camara, galeria, sinPermiso } = useElegirFotos();

  const cargar = useCallback(async () => {
    const { data } = await supabase.from("pedido_fotos").select("*").eq("pedido_id", pedidoId).order("created_at");
    const lista = (data as Foto[]) ?? [];
    setFotos(await Promise.all(lista.map(async (f) => ({ ...f, url: await urlFoto(f.ruta) }))));
  }, [pedidoId]);

  useEffect(() => { cargar(); }, [cargar]);

  async function agregar(origen: () => Promise<FotoLocal[] | null>) {
    const elegidas = await origen();
    if (!elegidas?.length) return;
    setSubiendo(true);
    try {
      for (const f of elegidas) await subirFoto(pedidoId, f.uri, f.tipo);
    } finally {
      setSubiendo(false);
      cargar();
    }
  }

  return (
    <View style={{ gap: 10 }}>
      {fotos.length === 0 && <Texto suave>Sin fotos. Guarda aquí la foto de cómo quiere la torta.</Texto>}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {fotos.map((f) => <Miniatura key={f.id} uri={f.url} onPress={() => setAbierta(f)} />)}
      </View>
      <Fila style={{ flexWrap: "nowrap" }}>
        <Boton style={{ flex: 1 }} variante="suave" icono="camera-outline" texto="Tomar foto" cargando={subiendo} onPress={() => agregar(camara)} />
        <Boton style={{ flex: 1 }} variante="blanco" icono="images-outline" texto="Galería" deshabilitado={subiendo} onPress={() => agregar(galeria)} />
      </Fila>
      {sinPermiso && <AvisoPermiso />}

      <VerFoto
        uri={abierta?.url ?? null}
        onCerrar={() => { setAbierta(null); setPreguntar(false); }}
        onBorrar={() => setPreguntar(true)}
      />
      <Modal visible={preguntar && !!abierta} transparent animationType="fade" onRequestClose={() => setPreguntar(false)}>
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", padding: 16 }}>
          <View style={{ backgroundColor: C.fondo, borderRadius: 20, padding: 22, gap: 14 }}>
            <Texto negrita tam={22}>¿Borrar esta foto?</Texto>
            <Boton variante="peligro" icono="trash-outline" texto="Sí, borrarla"
              onPress={async () => { const f = abierta!; setPreguntar(false); setAbierta(null); await borrarFoto(f.id, f.ruta); cargar(); }} />
            <Boton variante="blanco" texto="No" onPress={() => setPreguntar(false)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

/** Fotos aún no guardadas (formulario de pedido nuevo). */
export function FotosLocales({ fotos, setFotos }: { fotos: FotoLocal[]; setFotos: (f: FotoLocal[]) => void }) {
  const [abierta, setAbierta] = useState<string | null>(null);
  const { camara, galeria, sinPermiso } = useElegirFotos();
  async function agregar(origen: () => Promise<FotoLocal[] | null>) {
    const elegidas = await origen();
    if (elegidas?.length) setFotos([...fotos, ...elegidas]);
  }
  return (
    <View style={{ gap: 10 }}>
      {fotos.length > 0 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {fotos.map((f, k) => <Miniatura key={k} uri={f.uri} onPress={() => setAbierta(f.uri)} />)}
        </View>
      )}
      <Fila style={{ flexWrap: "nowrap" }}>
        <Boton style={{ flex: 1 }} variante="suave" icono="camera-outline" texto="Tomar foto" onPress={() => agregar(camara)} />
        <Boton style={{ flex: 1 }} variante="blanco" icono="images-outline" texto="Galería" onPress={() => agregar(galeria)} />
      </Fila>
      {sinPermiso && <AvisoPermiso />}
      <VerFoto
        uri={abierta}
        onCerrar={() => setAbierta(null)}
        onBorrar={() => { setFotos(fotos.filter((f) => f.uri !== abierta)); setAbierta(null); }}
      />
    </View>
  );
}
