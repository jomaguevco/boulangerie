import { createClient } from "@supabase/supabase-js";

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  {
    auth: {
      // La sesión se guarda en el celular y se renueva sola: entra una vez y queda dentro.
      persistSession: true,
      autoRefreshToken: true,
      storageKey: "boulangerie-sesion",
    },
  },
);
