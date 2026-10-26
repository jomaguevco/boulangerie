"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { pararAlarma, sonarAlarma } from "@/lib/alarma";

type Reloj = { id: number; cliente_nombre: string; timer_fin: string; timer_nombre: string | null };

/** Avisa a la barra de relojes que algo cambió (se llama al poner o quitar un reloj). */
export function avisarRelojes() {
  window.dispatchEvent(new Event("relojes"));
}

export function mmss(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

export default function Relojes() {
  const [relojes, setRelojes] = useState<Reloj[]>([]);
  const [ahora, setAhora] = useState(() => Date.now());
  const bloqueo = useRef<WakeLockSentinel | null>(null);

  const cargar = useCallback(async () => {
    const { data } = await supabase
      .from("pedidos")
      .select("id, cliente_nombre, timer_fin, timer_nombre")
      .not("timer_fin", "is", null)
      .order("timer_fin");
    setRelojes((data as Reloj[]) ?? []);
  }, []);

  useEffect(() => {
    cargar();
    const t = setInterval(() => setAhora(Date.now()), 1000);
    const r = setInterval(cargar, 30000);
    window.addEventListener("relojes", cargar);
    window.addEventListener("focus", cargar);
    return () => {
      clearInterval(t);
      clearInterval(r);
      window.removeEventListener("relojes", cargar);
      window.removeEventListener("focus", cargar);
    };
  }, [cargar]);

  const terminados = relojes.filter((r) => Date.parse(r.timer_fin) <= ahora);
  const corriendo = relojes.filter((r) => Date.parse(r.timer_fin) > ahora);

  // Suena mientras haya un reloj terminado sin atender.
  useEffect(() => {
    if (terminados.length) sonarAlarma();
    else pararAlarma();
  }, [terminados.length]);

  // Mantiene la pantalla encendida mientras el horno está corriendo.
  useEffect(() => {
    const activo = relojes.length > 0;
    if (activo && !bloqueo.current && "wakeLock" in navigator) {
      navigator.wakeLock.request("screen").then((b) => { bloqueo.current = b; }).catch(() => {});
    }
    if (!activo && bloqueo.current) {
      bloqueo.current.release().catch(() => {});
      bloqueo.current = null;
    }
  }, [relojes.length]);

  async function atendido(id: number) {
    pararAlarma();
    await supabase.from("pedidos").update({ timer_fin: null, timer_nombre: null }).eq("id", id);
    cargar();
  }

  return (
    <>
      {corriendo.length > 0 && (
        <div style={{ background: "var(--charbon)", color: "var(--creme)" }}>
          {corriendo.map((r) => (
            <Link
              key={r.id}
              href={`/pedido/${r.id}`}
              style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "10px 16px", maxWidth: 1180, margin: "0 auto", color: "inherit", textDecoration: "none", fontSize: 17 }}
            >
              <span>🔥 {r.timer_nombre ?? "Horno"} · {r.cliente_nombre}</span>
              <strong style={{ fontSize: 22, fontVariantNumeric: "tabular-nums" }}>{mmss(Date.parse(r.timer_fin) - ahora)}</strong>
            </Link>
          ))}
        </div>
      )}

      {terminados.length > 0 && (
        <div className="velo" role="alertdialog" aria-modal="true" aria-labelledby="alarma-titulo">
          <div className="dialogo" style={{ textAlign: "center", alignItems: "center" }}>
            <span className="latido" style={{ fontSize: 80, lineHeight: 1 }} aria-hidden="true">⏰</span>
            <h2 id="alarma-titulo" style={{ fontSize: 40 }}>¡Ya es hora!</h2>
            {terminados.map((r) => (
              <div key={r.id} className="columna" style={{ width: "100%" }}>
                <p style={{ margin: 0, fontSize: 22 }}>
                  <strong>{r.timer_nombre ?? "Horno"}</strong> — pedido de {r.cliente_nombre}
                </p>
                <button className="btn btn-accion btn-grande btn-ancho" onClick={() => atendido(r.id)}>
                  Listo, ya lo atendí
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
