"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

export default function Login() {
  const [modo, setModo] = useState<"entrar" | "crear">("entrar");
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMensaje("");
    setEnviando(true);
    if (modo === "entrar") {
      const { error } = await supabase.auth.signInWithPassword({ email: correo.trim(), password: clave });
      if (error) setError("El correo o la contraseña no coinciden. Revísalos e inténtalo otra vez.");
    } else {
      const { data, error } = await supabase.auth.signUp({ email: correo.trim(), password: clave });
      if (error) setError(error.message.includes("characters") ? "La contraseña debe tener al menos 6 letras o números." : "No se pudo crear la cuenta. " + error.message);
      else if (!data.session) setMensaje("Listo. Revisa tu correo y toca el enlace para confirmar. Luego vuelve aquí y entra.");
    }
    setEnviando(false);
  }

  return (
    <main className="contenido" style={{ maxWidth: 480, paddingTop: 48 }}>
      <div className="columna" style={{ alignItems: "center", textAlign: "center", gap: 10 }}>
        <span className="marca-logo" style={{ width: 84, height: 84, fontSize: 52 }} aria-hidden="true">b</span>
        <h1>Boulangerie</h1>
        <p className="italica" style={{ fontSize: 24, color: "var(--pistache)", margin: 0 }}>
          Hecho en casa, sin olvidos
        </p>
      </div>

      <form onSubmit={enviar} className="tarjeta columna" style={{ gap: 18 }}>
        <h2 style={{ fontSize: 28 }}>{modo === "entrar" ? "Entrar" : "Crear cuenta"}</h2>
        <p className="suave" style={{ margin: 0, fontSize: 16 }}>
          Solo tienes que hacerlo una vez. Después la app se queda abierta.
        </p>
        <label className="campo">
          <span>Correo</span>
          <input type="email" autoComplete="email" inputMode="email" required value={correo} onChange={(e) => setCorreo(e.target.value)} />
        </label>
        <label className="campo">
          <span>Contraseña</span>
          <input type="password" autoComplete={modo === "entrar" ? "current-password" : "new-password"} required minLength={6} value={clave} onChange={(e) => setClave(e.target.value)} />
        </label>
        {error && <div className="aviso aviso-rojo">{error}</div>}
        {mensaje && <div className="aviso aviso-verde">{mensaje}</div>}
        <button className="btn btn-accion btn-grande btn-ancho" disabled={enviando}>
          {enviando ? "Un momento…" : modo === "entrar" ? "Entrar" : "Crear cuenta"}
        </button>
        <button
          type="button"
          className="btn btn-blanco btn-chico"
          onClick={() => { setModo(modo === "entrar" ? "crear" : "entrar"); setError(""); setMensaje(""); }}
        >
          {modo === "entrar" ? "Es mi primera vez: crear cuenta" : "Ya tengo cuenta: entrar"}
        </button>
      </form>
    </main>
  );
}
