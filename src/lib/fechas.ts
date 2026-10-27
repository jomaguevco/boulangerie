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
  return "S/ " + Number(n || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** "26/10/2026" */
export function fechaNumerica(fecha: string): string {
  const [a, m, d] = fecha.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}

/** "Lun 26 oct" */
export function fechaTabla(fecha: string): string {
  const p = partes(fecha);
  return `${capital(p.dia.slice(0, 3))} ${p.num} ${p.mes.slice(0, 3)}`;
}

/** Lunes de la semana de esa fecha (YYYY-MM-DD) */
export function inicioSemana(fecha: string): string {
  const d = new Date(fecha + "T12:00:00Z").getUTCDay(); // 0 = domingo
  return sumarDias(fecha, d === 0 ? -6 : 1 - d);
}

/** "YYYY-MM" sumando meses */
export function sumarMeses(mes: string, n: number): string {
  const [a, m] = mes.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

/** "octubre 2026" o "oct" (corto) */
export function nombreMes(mes: string, corto = false): string {
  const [a, m] = mes.split("-").map(Number);
  return corto ? MESES[m - 1].slice(0, 3) : `${MESES[m - 1]} ${a}`;
}

/** Fecha y hora de un timestamp, en hora de Lima: "26/10/2026 5:30 p. m." */
export function momento(ts: string): string {
  const d = new Date(ts);
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(d);
  const h = new Intl.DateTimeFormat("en-GB", { timeZone: ZONA, hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
  return `${fechaNumerica(f)} ${hora(h)}`;
}
