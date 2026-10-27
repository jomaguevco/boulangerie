import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { correoDeUsuario, supabase } from "@/lib/supabase";
import { C, T } from "@/lib/tema";
import { Aviso, Boton, Campo, Tarjeta, Texto, Titulo } from "./ui";
import Logo from "./Logo";

export default function Login() {
  const [usuario, setUsuario] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function entrar() {
    if (!usuario.trim() || !clave) return setError("Escribe tu usuario y tu contraseña.");
    setError("");
    setEnviando(true);
    const { error } = await supabase.auth.signInWithPassword({ email: correoDeUsuario(usuario), password: clave });
    if (error) setError(error.message.includes("fetch") ? "No hay internet. Revisa tu conexión e inténtalo otra vez." : "El usuario o la contraseña no coinciden. Revísalos e inténtalo otra vez.");
    setEnviando(false);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.fondo }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 20, gap: 28 }} keyboardShouldPersistTaps="handled">
          <View style={{ alignItems: "center", gap: 10 }}>
            <Logo tam={88} />
            <Titulo tam={T.enorme}>Boulangerie</Titulo>
            <Texto suave tam={T.medio}>Pedidos de la pastelería</Texto>
          </View>

          <Tarjeta style={{ gap: 18, padding: 20 }}>
            <View style={{ gap: 4 }}>
              <Titulo tam={T.titulo}>Entrar</Titulo>
              <Texto suave>Solo se hace una vez. Después la app se queda abierta.</Texto>
            </View>
            <Campo etiqueta="Usuario" value={usuario} onChangeText={setUsuario} autoCapitalize="none" autoCorrect={false} autoComplete="username" />
            <Campo etiqueta="Contraseña" value={clave} onChangeText={setClave} secureTextEntry autoCapitalize="none" autoComplete="password" onSubmitEditing={entrar} />
            {!!error && <Aviso tono="rojo" icono="alert-circle-outline">{error}</Aviso>}
            <Boton grande texto="Entrar" icono="log-in-outline" onPress={entrar} cargando={enviando} />
          </Tarjeta>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
