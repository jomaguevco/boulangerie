"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type EventoInstalar = Event & { prompt: () => Promise<void> };

function base64ABytes(b64: string) {
  const relleno = "=".repeat((4 - (b64.length % 4)) % 4);
  const s = atob((b64 + relleno).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

export default function Ajustes() {
  const [permiso, setPermiso] = useState<NotificationPermission | "no">("default");
  const [estado, setEstado] = useState("");
  const [instalar, setInstalar] = useState<EventoInstalar | null>(null);
  const [instalada, setInstalada] = useState(false);
  const [salir, setSalir] = useState(false);
  const [esIphone, setEsIphone] = useState(false);

  useEffect(() => {
    setPermiso("Notification" in window && "PushManager" in window ? Notification.permission : "no");
    setInstalada(window.matchMedia("(display-mode: standalone)").matches);
    setEsIphone(/iphone|ipad/i.test(navigator.userAgent));
    const h = (e: Event) => { e.preventDefault(); setInstalar(e as EventoInstalar); };
    window.addEventListener("beforeinstallprompt", h);
    return () => window.removeEventListener("beforeinstallprompt", h);
  }, []);

  async function suscripcion() {
    const reg = await navigator.serviceWorker.ready;
    return (await reg.pushManager.getSubscription()) ??
      reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ABytes(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!) });
  }

  async function activar() {
    setEstado("");
    const p = await Notification.requestPermission();
    setPermiso(p);
    if (p !== "granted") return setEstado("No diste permiso. Puedes activarlo en los ajustes del celular.");
    try {
      const s = (await suscripcion()).toJSON();
      await supabase.from("suscripciones").upsert({ endpoint: s.endpoint, p256dh: s.keys!.p256dh, auth: s.keys!.auth }, { onConflict: "endpoint" });
      setEstado("✅ Avisos activados en este celular.");
    } catch (e) {
      setEstado("No se pudo activar: " + (e as Error).message);
    }
  }

  async function probar() {
    setEstado("Enviando aviso de prueba…");
    const s = await suscripcion();
    const r = await fetch("/api/prueba", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(s.toJSON()) });
    setEstado(r.ok ? "✅ Te llegó un aviso de prueba (puede tardar unos segundos)." : "No se pudo enviar el aviso de prueba.");
  }

  return (
    <>
      <h1>Más opciones</h1>

      <section className="tarjeta columna">
        <h2>🔔 Avisos en el celular</h2>
        <p style={{ margin: 0 }}>
          Te aviso <strong>el día anterior a las 7 p. m.</strong> y <strong>el mismo día a las 7 a. m.</strong> de cada entrega,
          y cuando termine el reloj del horno.
        </p>
        {permiso === "no" ? (
          <div className="aviso aviso-naranja">
            {esIphone ? "En iPhone primero instala la app (paso de abajo) y ábrela desde su ícono." : "Este navegador no permite avisos. Usa Google Chrome."}
          </div>
        ) : permiso === "granted" ? (
          <div className="fila envolver">
            <span className="chip chip-verde">Activados ✓</span>
            <button className="btn btn-blanco" onClick={activar}>Volver a activar</button>
            <button className="btn btn-suave" onClick={probar}>Probar aviso</button>
          </div>
        ) : (
          <button className="btn btn-accion btn-grande" onClick={activar}>Activar avisos</button>
        )}
        {estado && <div className="aviso aviso-verde">{estado}</div>}
      </section>

      <section className="tarjeta columna">
        <h2>📲 Tener la app en el celular</h2>
        {instalada ? (
          <span className="chip chip-verde" style={{ alignSelf: "flex-start" }}>Ya está instalada ✓</span>
        ) : instalar ? (
          <button className="btn btn-accion btn-grande" onClick={() => instalar.prompt()}>Instalar Boulangerie</button>
        ) : esIphone ? (
          <ol style={{ margin: 0, paddingLeft: 22, fontSize: 19, display: "flex", flexDirection: "column", gap: 6 }}>
            <li>Abre esta página en <strong>Safari</strong>.</li>
            <li>Toca el botón <strong>Compartir</strong> (cuadrito con flecha ↑).</li>
            <li>Elige <strong>«Agregar a inicio»</strong>.</li>
          </ol>
        ) : (
          <ol style={{ margin: 0, paddingLeft: 22, fontSize: 19, display: "flex", flexDirection: "column", gap: 6 }}>
            <li>Abre esta página en <strong>Google Chrome</strong>.</li>
            <li>Toca los <strong>tres puntitos ⋮</strong> de arriba.</li>
            <li>Elige <strong>«Instalar aplicación»</strong> o «Agregar a pantalla principal».</li>
          </ol>
        )}
        <p className="suave" style={{ margin: 0 }}>
          Ya instalada, en WhatsApp puedes mantener apretado un audio, tocar <strong>Compartir</strong> y elegir <strong>Boulangerie</strong> para guardarlo en un pedido.
        </p>
      </section>

      <section className="tarjeta columna">
        <h2>🎂 Productos y precios</h2>
        <Link href="/productos" className="btn btn-suave" style={{ alignSelf: "flex-start" }}>Ver y cambiar precios</Link>
      </section>

      <section className="columna">
        {!salir ? (
          <button className="btn btn-blanco" style={{ alignSelf: "flex-start" }} onClick={() => setSalir(true)}>Cerrar sesión</button>
        ) : (
          <div className="aviso aviso-naranja columna" style={{ alignItems: "flex-start" }}>
            <span>Si cierras sesión tendrás que volver a poner tu correo y contraseña. ¿Seguro?</span>
            <div className="fila envolver">
              <button className="btn btn-peligro" onClick={() => supabase.auth.signOut()}>Sí, cerrar sesión</button>
              <button className="btn btn-blanco" onClick={() => setSalir(false)}>No</button>
            </div>
          </div>
        )}
      </section>
    </>
  );
}
