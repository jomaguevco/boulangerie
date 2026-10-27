"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import Login, { usuarioDeCorreo } from "./Login";
import Icono, { type NombreIcono } from "./Icono";
import { Confirmar } from "./ui";

const MENU: { href: string; texto: string; icono: NombreIcono }[] = [
  { href: "/", texto: "Resumen", icono: "resumen" },
  { href: "/pedidos", texto: "Pedidos", icono: "pedidos" },
  { href: "/clientes", texto: "Clientes", icono: "clientes" },
  { href: "/productos", texto: "Productos", icono: "productos" },
  { href: "/reportes", texto: "Reportes", icono: "reportes" },
  { href: "/compras", texto: "Compras", icono: "compras" },
  { href: "/ajustes", texto: "Ajustes", icono: "ajustes" },
];

function Marca() {
  return (
    <Link href="/" className="marca">
      <span className="marca-logo" aria-hidden="true">b</span>
      <span className="marca-texto">
        <span className="marca-nombre">Boulangerie</span>
        <span className="marca-sub">Administración</span>
      </span>
    </Link>
  );
}

export default function Shell({ children }: { children: React.ReactNode }) {
  const [sesion, setSesion] = useState<Session | null | undefined>(undefined);
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [salir, setSalir] = useState(false);
  const ruta = usePathname();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSesion(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSesion(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (sesion === undefined) return <div className="cargando-pantalla">Cargando…</div>;
  if (!sesion) return <Login />;

  const activo = (href: string) => (href === "/" ? ruta === "/" : ruta.startsWith(href));
  const usuario = usuarioDeCorreo(sesion.user.email ?? "");
  const cerrarMenu = () => setMenuAbierto(false);

  return (
    <div className="app">
      <header className="barra-movil">
        <Marca />
        <button className="btn btn-secundario btn-icono" aria-label="Abrir menú" aria-expanded={menuAbierto} aria-controls="menu-lateral" onClick={() => setMenuAbierto(true)}>
          <Icono nombre="menu" />
        </button>
      </header>

      <div className="velo-menu" data-abierto={menuAbierto} onClick={cerrarMenu} aria-hidden="true" />

      <aside id="menu-lateral" className="lateral" data-abierto={menuAbierto} aria-label="Menú principal">
        <div className="fila entre" style={{ alignItems: "flex-start" }}>
          <Marca />
          {menuAbierto && (
            <button className="btn btn-texto btn-icono" aria-label="Cerrar menú" onClick={cerrarMenu}>
              <Icono nombre="cerrar" />
            </button>
          )}
        </div>
        <nav className="nav" aria-label="Secciones">
          <span className="nav-titulo">Gestión</span>
          {MENU.map((m) => (
            <Link key={m.href} href={m.href} onClick={cerrarMenu} aria-current={activo(m.href) ? "page" : undefined}>
              <Icono nombre={m.icono} />
              {m.texto}
            </Link>
          ))}
        </nav>
        <div className="lateral-pie">
          <div className="usuario">
            <span className="usuario-avatar" aria-hidden="true">{usuario.charAt(0).toUpperCase() || "B"}</span>
            <div style={{ minWidth: 0 }}>
              <div className="usuario-nombre">{usuario}</div>
              <div className="suave chico">Administradora</div>
            </div>
          </div>
          <button className="btn btn-secundario btn-ancho" onClick={() => setSalir(true)}>
            <Icono nombre="salir" tam={18} />
            Cerrar sesión
          </button>
        </div>
      </aside>

      <main className="principal">
        <div className="principal-in">{children}</div>
      </main>

      {salir && (
        <Confirmar
          titulo="¿Cerrar sesión?"
          texto="Tendrás que volver a ingresar tu usuario y contraseña para entrar al panel."
          confirmar="Cerrar sesión"
          onConfirmar={() => { setSalir(false); supabase.auth.signOut(); }}
          onCancelar={() => setSalir(false)}
        />
      )}
    </div>
  );
}
