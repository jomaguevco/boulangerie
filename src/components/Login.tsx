"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

// Se entra con un usuario simple (sin @). Por dentro Supabase necesita un correo, así que se arma uno fijo.
const DOMINIO_USUARIOS = "boulangerie-pasteleria.vercel.app";

export function correoDeUsuario(usuario: string) {
  const u = usuario.trim().toLowerCase();
  return u.includes("@") ? u : `${u}@${DOMINIO_USUARIOS}`;
}

export default function Login() {
  const [usuario, setUsuario] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setEnviando(true);
    const { error } = await supabase.auth.signInWithPassword({ email: correoDeUsuario(usuario), password: clave });
    if (error) setError("El usuario o la contraseña no coinciden. Revísalos e inténtalo otra vez.");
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
        <h2 style={{ fontSize: 28 }}>Entrar</h2>
        <p className="suave" style={{ margin: 0, fontSize: 16 }}>
          Solo tienes que hacerlo una vez. Después la app se queda abierta.
        </p>
        <label className="campo">
          <span>Usuario</span>
          <input type="text" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required value={usuario} onChange={(e) => setUsuario(e.target.value)} />
        </label>
        <label className="campo">
          <span>Contraseña</span>
          <input type="password" autoComplete="current-password" required value={clave} onChange={(e) => setClave(e.target.value)} />
        </label>
        {error && <div className="aviso aviso-rojo" role="alert">{error}</div>}
        <button className="btn btn-accion btn-grande btn-ancho" disabled={enviando}>
          {enviando ? "Un momento…" : "Entrar"}
        </button>
      </form>
    </main>
  );
}
