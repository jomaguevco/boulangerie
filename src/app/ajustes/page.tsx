"use client";

import { useEffect, useState } from "react";
import { guardarAjuste, leerMaxPedidosDia } from "@/lib/ajustes";
import { Cabecera, MensajeError } from "@/components/ui";
import Icono from "@/components/Icono";

export default function Ajustes() {
  const [max, setMax] = useState<string | null>(null);
  const [guardado, setGuardado] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    leerMaxPedidosDia().then((n) => { setMax(String(n)); setGuardado(String(n)); });
  }, []);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (max === null) return;
    setError("");
    setAviso("");
    const n = Number(max);
    if (!Number.isInteger(n) || n < 1 || n > 99) return setError("Escribe un número entero entre 1 y 99.");
    setGuardando(true);
    try {
      await guardarAjuste("max_pedidos_dia", String(n));
      setGuardado(String(n));
      setAviso("Ajuste guardado.");
    } catch (e) {
      setError("No se pudo guardar: " + (e as Error).message);
    }
    setGuardando(false);
  }

  return (
    <>
      <Cabecera titulo="Ajustes" descripcion="Preferencias del negocio que usan el panel y la app del celular." />

      <section className="tarjeta" style={{ maxWidth: 640 }}>
        <div className="tarjeta-cab">
          <div>
            <h2>Capacidad por día</h2>
            <p>Al registrar un pedido se avisa si ese día ya llegó a este número de pedidos.</p>
          </div>
        </div>
        {max === null ? (
          <div className="cargando">Cargando…</div>
        ) : (
          <form onSubmit={guardar} className="tarjeta-cuerpo columna" style={{ gap: 16 }} noValidate>
            <label className="campo" style={{ maxWidth: 260 }}>
              Pedidos que puedes atender al día
              <small>Sin contar los cancelados</small>
              <input type="number" min="1" max="99" step="1" inputMode="numeric" value={max} onChange={(e) => { setMax(e.target.value); setAviso(""); }} />
            </label>
            {error && <MensajeError>{error}</MensajeError>}
            {aviso && (
              <div className="aviso aviso-verde" role="status"><Icono nombre="check" tam={18} /> <span>{aviso}</span></div>
            )}
            <div>
              <button className="btn btn-primario" disabled={guardando || max === guardado}>
                {guardando ? "Guardando…" : "Guardar"}
              </button>
            </div>
          </form>
        )}
      </section>
    </>
  );
}
