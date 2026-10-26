"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { capital, fechaLarga, hoy } from "@/lib/fechas";
import Login from "./Login";
import Relojes from "./Relojes";

const MENU = [
  { href: "/", ico: "🏠", texto: "Hoy" },
  { href: "/calendario", ico: "📅", texto: "Pedidos" },
  { href: "/nuevo", ico: "+", texto: "Nuevo", nuevo: true },
  { href: "/compras", ico: "🛒", texto: "Compras" },
  { href: "/ajustes", ico: "⚙️", texto: "Más" },
];

const MENU_ESCRITORIO = [
  { href: "/", texto: "Hoy" },
  { href: "/nuevo", texto: "Nuevo pedido" },
  { href: "/calendario", texto: "Pedidos" },
  { href: "/compras", texto: "Compras" },
  { href: "/productos", texto: "Productos" },
  { href: "/ajustes", texto: "Ajustes" },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const [sesion, setSesion] = useState<Session | null | undefined>(undefined);
  const ruta = usePathname();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSesion(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSesion(s));
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    return () => data.subscription.unsubscribe();
  }, []);

  if (sesion === undefined) return <div className="cargando">Abriendo…</div>;
  if (!sesion) return <Login />;

  const activo = (href: string) => (href === "/" ? ruta === "/" : ruta.startsWith(href));

  return (
    <>
      <header className="encabezado">
        <div className="encabezado-in">
          <Link href="/" className="marca">
            <span className="marca-logo" aria-hidden="true">b</span>
            <span className="marca-nombre">Boulangerie</span>
          </Link>
          <nav className="nav-escritorio" aria-label="Principal">
            {MENU_ESCRITORIO.map((m) => (
              <Link key={m.href} href={m.href} aria-current={activo(m.href) ? "page" : undefined}>
                {m.texto}
              </Link>
            ))}
          </nav>
          <span className="fecha-hoy">{capital(fechaLarga(hoy()))}</span>
        </div>
      </header>

      <Relojes />

      <main className="contenido">{children}</main>

      <nav className="nav-movil" aria-label="Menú">
        {MENU.map((m) => (
          <Link
            key={m.href}
            href={m.href}
            className={m.nuevo ? "nav-nuevo" : undefined}
            aria-current={activo(m.href) && !m.nuevo ? "page" : undefined}
          >
            <span className="ico" aria-hidden="true">{m.ico}</span>
            {m.texto}
          </Link>
        ))}
      </nav>
    </>
  );
}
