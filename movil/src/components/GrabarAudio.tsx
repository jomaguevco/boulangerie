import { useState } from "react";
import { Linking, View } from "react-native";
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from "expo-audio";
import { C, T } from "@/lib/tema";
import { mmss } from "./Relojes";
import { Aviso, Boton, Fila, Texto } from "./ui";

export type AudioGrabado = { uri: string; nombre: string; tipo: string };

/** Botón grande para grabar una nota de voz dentro de la app. */
export default function GrabarAudio({ onListo, cargando }: { onListo: (a: AudioGrabado) => void; cargando?: boolean }) {
  const grabador = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const estado = useAudioRecorderState(grabador, 250);
  const [sinPermiso, setSinPermiso] = useState(false);

  async function empezar() {
    const p = await requestRecordingPermissionsAsync();
    if (!p.granted) return setSinPermiso(true);
    setSinPermiso(false);
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await grabador.prepareToRecordAsync();
    grabador.record();
  }

  async function terminar(guardar: boolean) {
    await grabador.stop();
    await setAudioModeAsync({ allowsRecording: false });
    const uri = grabador.uri;
    if (guardar && uri) {
      const ahora = new Date();
      const nombre = `Nota de voz ${ahora.toLocaleDateString("es-PE")} ${ahora.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" })}.m4a`;
      onListo({ uri, nombre, tipo: "audio/mp4" });
    }
  }

  if (estado.isRecording) {
    return (
      <View style={{ gap: 10, backgroundColor: C.alertaClaro, borderRadius: 14, padding: 14 }}>
        <Fila style={{ flexWrap: "nowrap" }}>
          <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: C.alerta }} />
          <Texto negrita color={C.alerta} style={{ flex: 1 }}>Grabando…</Texto>
          <Texto negrita tam={T.titulo} color={C.alerta} style={{ fontVariant: ["tabular-nums"] }}>{mmss(estado.durationMillis)}</Texto>
        </Fila>
        <Boton grande variante="verde" icono="stop" texto="Terminar y guardar" onPress={() => terminar(true)} />
        <Boton chico variante="blanco" texto="Cancelar, no guardar" onPress={() => terminar(false)} />
      </View>
    );
  }

  return (
    <View style={{ gap: 8 }}>
      <Boton variante="suave" icono="mic" texto={cargando ? "Guardando audio…" : "Grabar audio"} cargando={cargando} onPress={empezar} />
      {sinPermiso && (
        <Aviso tono="naranja" icono="mic-off-outline">
          <Texto color={C.accionOscuro}>La app necesita permiso para usar el micrófono.</Texto>
          <Boton chico variante="blanco" icono="settings-outline" texto="Abrir ajustes" onPress={() => Linking.openSettings()} />
        </Aviso>
      )}
    </View>
  );
}

