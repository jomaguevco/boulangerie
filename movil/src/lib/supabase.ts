import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState } from "react-native";
import { createClient } from "@supabase/supabase-js";

// La clave publicable es pública por diseño: la seguridad la dan las políticas RLS de la base.
const URL = "https://sqrcezczpxqzgqvrftdk.supabase.co";
const CLAVE = "sb_publishable_iqG1cVxeVwFXcnDdEAca9w_Gb2TaUdg";

export const supabase = createClient(URL, CLAVE, {
  auth: {
    storage: AsyncStorage,
    persistSession: true, // entra una vez y queda dentro
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});

AppState.addEventListener("change", (estado) => {
  if (estado === "active") supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

// Se entra con usuario simple (sin @); Supabase necesita un correo, así que se arma uno fijo.
export function correoDeUsuario(usuario: string) {
  const u = usuario.trim().toLowerCase();
  return u.includes("@") ? u : `${u}@boulangerie-pasteleria.vercel.app`;
}
