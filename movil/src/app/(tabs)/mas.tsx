import { useCallback, useState } from "react";
import { Linking, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { supabase } from "@/lib/supabase";
import { avisosPermitidos, prepararAvisos, sincronizarAvisos } from "@/lib/avisos";
import { T } from "@/lib/tema";
import { Aviso, Boton, Chip, Dialogo, Pantalla, Tarjeta, Texto, Titulo } from "@/components/ui";

export default function Mas() {
  const [permitidos, setPermitidos] = useState<boolean | null>(null);
  const [mensaje, setMensaje] = useState("");
  const [salir, setSalir] = useState(false);

  useFocusEffect(useCallback(() => { avisosPermitidos().then(setPermitidos); }, []));

  async function activar() {
    await prepararAvisos();
    const ok = await avisosPermitidos();
    setPermitidos(ok);
    if (!ok) return Linking.openSettings();
    await sincronizarAvisos();
    setMensaje("Avisos activados.");
  }

  async function probar() {
    await Notifications.scheduleNotificationAsync({
      content: { title: "Los avisos funcionan", body: "Así te avisaré de tus entregas y del horno.", sound: "default" },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, channelId: "recordatorios" },
    });
    setMensaje("En 5 segundos te llegará un aviso de prueba.");
  }

  return (
    <Pantalla titulo="Más opciones">
      <Tarjeta>
        <Titulo tam={T.titulo}>Avisos</Titulo>
        <Texto>
          Te aviso <Texto negrita>el día anterior a las 7 p. m.</Texto> y <Texto negrita>el mismo día a las 7 a. m.</Texto> de cada
          entrega, y suena una alarma cuando termina el reloj del horno. Funcionan aunque el celular esté bloqueado.
        </Texto>
        {permitidos === null ? null : permitidos ? (
          <View style={{ gap: 10 }}>
            <Chip tono="verde" icono="checkmark-circle" texto="Avisos activados" grande />
            <Boton variante="suave" icono="notifications-outline" texto="Probar un aviso" onPress={probar} />
          </View>
        ) : (
          <Boton grande icono="notifications-outline" texto="Activar avisos" onPress={activar} />
        )}
        {!!mensaje && <Aviso tono="verde" icono="information-circle-outline">{mensaje}</Aviso>}
      </Tarjeta>

      <Tarjeta>
        <Titulo tam={T.titulo}>Productos y precios</Titulo>
        <Texto suave>Los que aparecen al anotar un pedido nuevo.</Texto>
        <Boton variante="suave" icono="pricetags-outline" texto="Ver y cambiar precios" onPress={() => router.push("/productos")} />
      </Tarjeta>

      <Tarjeta>
        <Titulo tam={T.titulo}>Guardar un audio de WhatsApp</Titulo>
        <View style={{ gap: 6 }}>
          <Texto>1. En WhatsApp, mantén apretado el audio.</Texto>
          <Texto>2. Toca el botón <Texto negrita>Compartir</Texto> (arriba).</Texto>
          <Texto>3. Elige <Texto negrita>Boulangerie</Texto>.</Texto>
          <Texto>4. Escoge a qué pedido pertenece.</Texto>
        </View>
      </Tarjeta>

      <Boton variante="blanco" icono="log-out-outline" texto="Cerrar sesión" onPress={() => setSalir(true)} />
      <Texto suave tam={T.chico} style={{ textAlign: "center" }}>Boulangerie · versión {Constants.expoConfig?.version ?? "1.0.0"}</Texto>

      <Dialogo visible={salir} onCerrar={() => setSalir(false)}>
        <Titulo>¿Cerrar sesión?</Titulo>
        <Texto>Tendrás que volver a escribir tu usuario y contraseña para entrar.</Texto>
        <Boton variante="peligro" texto="Sí, cerrar sesión" onPress={async () => { setSalir(false); await Notifications.cancelAllScheduledNotificationsAsync(); await supabase.auth.signOut(); }} />
        <Boton variante="blanco" texto="No" onPress={() => setSalir(false)} />
      </Dialogo>
    </Pantalla>
  );
}


