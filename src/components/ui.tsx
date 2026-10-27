"use client";

import { useEffect } from "react";
import Link from "next/link";
import Icono, { type NombreIcono } from "./Icono";
import type { Pedido } from "@/lib/tipos";
import { estadoDe, type Tono } from "@/lib/pedidos";

export function Cabecera({
  titulo, descripcion, migas, children,
}: {
  titulo: React.ReactNode;
  descripcion?: React.ReactNode;
  migas?: { href: string; texto: string };
  children?: React.ReactNode;
}) {
  return (
    <header className="cabecera">
      <div className="cabecera-texto">
        {migas && (
          <nav className="migas" aria-label="Ruta">
            <Link href={migas.href}><Icono nombre="volver" tam={14} /> {migas.texto}</Link>
          </nav>
        )}
        <h1>{titulo}</h1>
        {descripcion && <p>{descripcion}</p>}
      </div>
      {children && <div className="cabecera-acciones">{children}</div>}
    </header>
  );
}

export function Chip({ tono, children }: { tono: Tono; children: React.ReactNode }) {
  return <span className={`chip chip-${tono}`}>{children}</span>;
}

export function ChipEstado({ p }: { p: Pedido }) {
  const e = estadoDe(p);
  return <Chip tono={e.tono}>{e.texto}</Chip>;
}

export function Kpi({
  etiqueta, valor, detalle, icono, abricot,
}: { etiqueta: string; valor: React.ReactNode; detalle?: React.ReactNode; icono: NombreIcono; abricot?: boolean }) {
  return (
    <div className="tarjeta kpi">
      <div className="kpi-cab">
        <span>{etiqueta}</span>
        <span className={`kpi-ico${abricot ? " abricot" : ""}`}><Icono nombre={icono} tam={18} /></span>
      </div>
      <div className="kpi-valor">{valor}</div>
      {detalle && <div className="kpi-detalle">{detalle}</div>}
    </div>
  );
}

export function Vacio({ titulo, children }: { titulo: string; children?: React.ReactNode }) {
  return (
    <div className="vacio">
      <strong>{titulo}</strong>
      {children}
    </div>
  );
}

export function Dialogo({
  titulo, onCerrar, children, pie, ancho,
}: { titulo: string; onCerrar: () => void; children: React.ReactNode; pie: React.ReactNode; ancho?: boolean }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onCerrar(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onCerrar]);

  return (
    <div className="velo" onMouseDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}>
      <div className={`dialogo${ancho ? " dialogo-ancho" : ""}`} role="dialog" aria-modal="true" aria-labelledby="dialogo-titulo">
        <div className="dialogo-cab"><h2 id="dialogo-titulo">{titulo}</h2></div>
        <div className="dialogo-cuerpo">{children}</div>
        <div className="dialogo-pie">{pie}</div>
      </div>
    </div>
  );
}

export function Confirmar({
  titulo, texto, confirmar, peligro, ocupado, onConfirmar, onCancelar,
}: {
  titulo: string; texto: React.ReactNode; confirmar: string; peligro?: boolean; ocupado?: boolean;
  onConfirmar: () => void; onCancelar: () => void;
}) {
  return (
    <Dialogo
      titulo={titulo}
      onCerrar={onCancelar}
      pie={
        <>
          <button type="button" className="btn btn-secundario" onClick={onCancelar} disabled={ocupado}>Volver</button>
          <button type="button" className={`btn ${peligro ? "btn-peligro-lleno" : "btn-verde"}`} onClick={onConfirmar} disabled={ocupado} autoFocus>
            {ocupado ? "Un momento…" : confirmar}
          </button>
        </>
      }
    >
      <p className="suave">{texto}</p>
    </Dialogo>
  );
}

export function Interruptor({
  marcado, onCambiar, etiqueta,
}: { marcado: boolean; onCambiar: (v: boolean) => void; etiqueta: string }) {
  return (
    <label className="interruptor" title={etiqueta}>
      <input type="checkbox" role="switch" checked={marcado} onChange={(e) => onCambiar(e.target.checked)} aria-label={etiqueta} />
      <span className="interruptor-pista" aria-hidden="true" />
    </label>
  );
}

export function MensajeError({ children }: { children: React.ReactNode }) {
  return (
    <div className="aviso aviso-rojo" role="alert">
      <Icono nombre="alerta" tam={18} />
      <span>{children}</span>
    </div>
  );
}
