import { useEffect, useState } from "react";
import { AppState, View } from "react-native";
import { Stack, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import * as Notifications from "expo-notifications";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useFonts, AtkinsonHyperlegible_400Regular, AtkinsonHyperlegible_700Bold } from "@expo-google-fonts/atkinson-hyperlegible";
import { ShareIntentProvider, useShareIntentContext } from "expo-share-intent";
import { KeyboardProvider } from "react-native-keyboard-controller";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { prepararAvisos, sincronizarAvisos } from "@/lib/avisos";
import { C } from "@/lib/tema";
import Login from "@/components/Login";
import Relojes from "@/components/Relojes";
import { Cargando } from "@/components/ui";

SplashScreen.preventAutoHideAsync();

/** Al compartir un audio o mensaje desde WhatsApp, abre la pantalla para guardarlo en un pedido. */
function RecibirCompartido() {
  const { hasShareIntent } = useShareIntentContext();
  useEffect(() => {
    if (hasShareIntent) router.push("/compartir");
  }, [hasShareIntent]);
  return null;
}

/** Al tocar una notificación, abre el pedido. */
function AbrirDesdeNotificacion() {
  const respuesta = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const url = respuesta?.notification.request.content.data?.url;
    if (typeof url === "string") router.push(url as never);
  }, [respuesta]);
  return null;
}

function App() {
  const [sesion, setSesion] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSesion(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSesion(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!sesion) return;
    prepararAvisos().then(sincronizarAvisos);
    const sub = AppState.addEventListener("change", (s) => s === "active" && sincronizarAvisos());
    return () => sub.remove();
  }, [sesion]);

  useEffect(() => {
    if (sesion !== undefined) SplashScreen.hideAsync();
  }, [sesion]);

  if (sesion === undefined) return <Cargando texto="Abriendo…" />;
  if (!sesion) return <Login />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.fondo }} edges={["top"]}>
      <RecibirCompartido />
      <AbrirDesdeNotificacion />
      <Relojes />
      <View style={{ flex: 1 }}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.fondo }, animation: "slide_from_right" }} />
      </View>
    </SafeAreaView>
  );
}

export default function RootLayout() {
  const [fuentes] = useFonts({ AtkinsonHyperlegible_400Regular, AtkinsonHyperlegible_700Bold });
  return (
    <SafeAreaProvider>
      <KeyboardProvider>
        <ShareIntentProvider options={{ resetOnBackground: true }}>
          <StatusBar style="dark" />
          {fuentes ? <App /> : null}
        </ShareIntentProvider>
      </KeyboardProvider>
    </SafeAreaProvider>
  );
}
