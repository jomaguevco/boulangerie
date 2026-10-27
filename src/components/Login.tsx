"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

// Se entra con un usuario simple (sin @). Por dentro Supabase necesita un correo, así que se arma uno fijo.
// Es el mismo usuario de la app del celular.
const DOMINIO_USUARIOS = "boulangerie-pasteleria.vercel.app";

export function correoDeUsuario(usuario: string) {
  const u = usuario.trim().toLowerCase();
  return u.includes("@") ? u : `${u}@${DOMINIO_USUARIOS}`;
}

/** Lo inverso: muestra el usuario corto si el correo es del dominio fijo. */
export function usuarioDeCorreo(correo: string) {
  const sufijo = `@${DOMINIO_USUARIOS}`;
  return correo.endsWith(sufijo) ? correo.slice(0, -sufijo.length) : correo;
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
    <main className="login">
      <div className="login-caja">
        <div className="login-marca">
          <span className="marca-logo" aria-hidden="true">b</span>
          <div>
            <h1>Boulangerie</h1>
            <p className="suave">Panel de administración</p>
          </div>
        </div>

        <form onSubmit={enviar} className="tarjeta">
          <div className="tarjeta-cuerpo">
            <div>
              <h2>Iniciar sesión</h2>
              <p className="suave chico">Usa el mismo usuario y contraseña de la app del celular.</p>
            </div>
            <label className="campo">
              Usuario
              <input type="text" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required value={usuario} onChange={(e) => setUsuario(e.target.value)} />
            </label>
            <label className="campo">
              Contraseña
              <input type="password" autoComplete="current-password" required value={clave} onChange={(e) => setClave(e.target.value)} />
            </label>
            {error && <div className="aviso aviso-rojo" role="alert">{error}</div>}
            <button className="btn btn-primario btn-ancho" style={{ minHeight: 44 }} disabled={enviando}>
              {enviando ? "Ingresando…" : "Ingresar"}
            </button>
          </div>
        </form>
        <p className="login-pie">Acceso solo para la administración de la pastelería.</p>
      </div>
    </main>
  );
}
