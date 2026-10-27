import { useCallback, useEffect, useState } from "react";
import { AppState, DeviceEventEmitter, Pressable, Vibration, View } from "react-native";
import { router } from "expo-router";
import { useKeepAwake } from "expo-keep-awake";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import { quitarReloj } from "@/lib/avisos";
import { C, F, T } from "@/lib/tema";
import { Boton, Dialogo, Texto, Titulo } from "./ui";

type Reloj = { id: number; cliente_nombre: string; timer_fin: string; timer_nombre: string | null };

/** Avisa a la barra de relojes que algo cambió (al poner o quitar un reloj). */
export function avisarRelojes() {
  DeviceEventEmitter.emit("relojes");
}

export function mmss(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

function MantenerEncendida() {
  useKeepAwake();
  return null;
}

/** Barra con los relojes activos y alarma a pantalla completa cuando terminan. */
export default function Relojes() {
  const [relojes, setRelojes] = useState<Reloj[]>([]);
  const [ahora, setAhora] = useState(() => Date.now());

  const cargar = useCallback(async () => {
    const { data } = await supabase
      .from("pedidos")
      .select("id, cliente_nombre, timer_fin, timer_nombre")
      .not("timer_fin", "is", null)
      .order("timer_fin");
    setRelojes((data as Reloj[]) ?? []);
  }, []);

  useEffect(() => {
    cargar();
    const t = setInterval(() => setAhora(Date.now()), 1000);
    const r = setInterval(cargar, 30000);
    const e = DeviceEventEmitter.addListener("relojes", cargar);
    const a = AppState.addEventListener("change", (s) => s === "active" && cargar());
    return () => { clearInterval(t); clearInterval(r); e.remove(); a.remove(); };
  }, [cargar]);

  const terminados = relojes.filter((r) => Date.parse(r.timer_fin) <= ahora);
  const corriendo = relojes.filter((r) => Date.parse(r.timer_fin) > ahora);

  useEffect(() => {
    if (terminados.length) Vibration.vibrate([0, 700, 300, 700, 300, 700], true);
    else Vibration.cancel();
    return () => Vibration.cancel();
  }, [terminados.length]);

  async function atendido(id: number) {
    Vibration.cancel();
    await quitarReloj(id);
    await supabase.from("pedidos").update({ timer_fin: null, timer_nombre: null }).eq("id", id);
    cargar();
  }

  return (
    <>
      {relojes.length > 0 && <MantenerEncendida />}
      {corriendo.map((r) => (
        <Pressable
          key={r.id}
          accessibilityRole="button"
          onPress={() => router.push(`/pedido/${r.id}`)}
          style={{ backgroundColor: C.texto, paddingHorizontal: 16, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: 10 }}
        >
          <Ionicons name="timer-outline" size={22} color={C.accion} />
          <Texto color={C.fondo} style={{ flex: 1 }} numberOfLines={1}>{r.timer_nombre ?? "Horno"} · {r.cliente_nombre}</Texto>
          <Texto negrita tam={T.titulo} color={C.fondo} style={{ fontVariant: ["tabular-nums"] }}>{mmss(Date.parse(r.timer_fin) - ahora)}</Texto>
        </Pressable>
      ))}

      <Dialogo visible={terminados.length > 0} onCerrar={() => {}}>
        <View style={{ alignItems: "center", gap: 8 }}>
          <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: C.accionClaro, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="alarm" size={56} color={C.accionOscuro} />
          </View>
          <Titulo tam={T.enorme}>¡Ya es hora!</Titulo>
        </View>
        {terminados.map((r) => (
          <View key={r.id} style={{ gap: 10 }}>
            <Texto tam={T.medio} style={{ textAlign: "center", fontFamily: F.normal }}>
              <Texto negrita tam={T.medio}>{r.timer_nombre ?? "Horno"}</Texto> — pedido de {r.cliente_nombre}
            </Texto>
            <Boton grande texto="Listo, ya lo atendí" icono="checkmark" onPress={() => atendido(r.id)} />
          </View>
        ))}
      </Dialogo>
    </>
  );
}
