// Todas las fechas se calculan con la hora de Lima, sin importar dónde esté el servidor.
const ZONA = "America/Lima";

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** Fecha de hoy en Lima como YYYY-MM-DD */
export function hoy(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(new Date());
}

export function sumarDias(fecha: string, dias: number): string {
  const d = new Date(fecha + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** Días que faltan desde hoy (negativo = ya pasó) */
export function diasHasta(fecha: string): number {
  const a = Date.parse(hoy() + "T12:00:00Z");
  const b = Date.parse(fecha + "T12:00:00Z");
  return Math.round((b - a) / 86400000);
}

function partes(fecha: string) {
  const d = new Date(fecha + "T12:00:00Z");
  return { dia: DIAS[d.getUTCDay()], num: d.getUTCDate(), mes: MESES[d.getUTCMonth()] };
}

/** "sábado 31 de octubre" */
export function fechaLarga(fecha: string): string {
  const p = partes(fecha);
  return `${p.dia} ${p.num} de ${p.mes}`;
}

/** "Sáb 31" */
export function fechaCorta(fecha: string): string {
  const p = partes(fecha);
  return `${p.dia.slice(0, 3).replace(/^./, (c) => c.toUpperCase())} ${p.num}`;
}

/** Etiqueta grande para que no se confunda: HOY, MAÑANA, PASADO MAÑANA o el día */
export function cuando(fecha: string): string {
  const n = diasHasta(fecha);
  if (n === 0) return "HOY";
  if (n === 1) return "MAÑANA";
  if (n === 2) return "PASADO MAÑANA";
  if (n === -1) return "AYER";
  if (n < 0) return `HACE ${-n} DÍAS`;
  return partes(fecha).dia.toUpperCase() + " " + partes(fecha).num;
}

/** "en 5 días" */
export function faltan(fecha: string): string {
  const n = diasHasta(fecha);
  if (n === 0) return "es hoy";
  if (n === 1) return "es mañana";
  if (n > 1) return `faltan ${n} días`;
  return n === -1 ? "fue ayer" : `fue hace ${-n} días`;
}

/** "5:30 p. m." */
export function hora(h: string | null): string {
  if (!h) return "";
  const [hh, mm] = h.split(":").map(Number);
  const suf = hh < 12 ? "a. m." : "p. m.";
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${String(mm).padStart(2, "0")} ${suf}`;
}

export function capital(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function soles(n: number): string {
  return "S/ " + Number(n || 0).toFixed(2);
}
