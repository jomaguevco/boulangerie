"use client";

import { capital, faltan, fechaLarga, hoy, sumarDias } from "@/lib/fechas";

const HORAS = [
  { v: "09:00", t: "9 a. m." },
  { v: "11:00", t: "11 a. m." },
  { v: "13:00", t: "1 p. m." },
  { v: "15:00", t: "3 p. m." },
  { v: "17:00", t: "5 p. m." },
  { v: "19:00", t: "7 p. m." },
];

/** Botones grandes para la fecha y la hora, y la fecha escrita completa para confirmar. */
export default function ElegirFecha({
  fecha, setFecha, horaV, setHora,
}: { fecha: string; setFecha: (f: string) => void; horaV: string; setHora: (h: string) => void }) {
  const h = hoy();
  const rapidas = [
    { v: h, t: "Hoy" },
    { v: sumarDias(h, 1), t: "Mañana" },
    { v: sumarDias(h, 2), t: "Pasado mañana" },
  ];
  const otra = fecha && !rapidas.some((r) => r.v === fecha);

  return (
    <div className="columna">
      <div className="campo">
        <span>¿Para qué día es?</span>
        <div className="opciones">
          {rapidas.map((r) => (
            <button key={r.v} type="button" className="opcion" aria-pressed={fecha === r.v} onClick={() => setFecha(r.v)}>
              {r.t}
            </button>
          ))}
        </div>
        <label className="campo" style={{ fontWeight: 400 }}>
          <small>…u otro día:</small>
          <input
            type="date"
            min={h}
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            style={otra ? { borderColor: "var(--pistache)", boxShadow: "0 0 0 3px var(--pistache-clair)" } : undefined}
          />
        </label>
      </div>

      {fecha && (
        <div className="aviso aviso-verde" style={{ fontSize: 20 }}>
          <span aria-hidden="true">📅</span>
          <span><strong>{capital(fechaLarga(fecha))}</strong> · {faltan(fecha)}</span>
        </div>
      )}

      <div className="campo">
        <span>¿A qué hora lo recogen? <small>(si sabes)</small></span>
        <div className="opciones">
          {HORAS.map((x) => (
            <button key={x.v} type="button" className="opcion" aria-pressed={horaV === x.v} onClick={() => setHora(horaV === x.v ? "" : x.v)}>
              {x.t}
            </button>
          ))}
        </div>
        <input type="time" value={horaV} onChange={(e) => setHora(e.target.value)} aria-label="Otra hora" />
      </div>
    </div>
  );
}
