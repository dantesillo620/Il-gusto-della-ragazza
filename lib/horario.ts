import { horario } from "./datos";
import type { Tienda } from "./tienda";

export const dias = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const meses = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

export const MINUTO = 60_000;

/** "5 p.m.", para horas cerradas entre el mediodía y la medianoche, como las del horario. */
export const hora = (h: number) => `${h > 12 ? h - 12 : h} p.m.`;

/** Días festivos en los que conviene llamar antes: el horario puede cambiar. */
const festivos = ["12-24", "12-25", "12-31", "01-01"];

/** Tapalpa está siempre seis horas detrás de UTC: México quitó el horario de verano en 2022. */
const DESFASE = 6 * 60 * MINUTO;

/** La fecha y la hora que marca un reloj en Tapalpa, sin importar dónde corra esto. */
export function reloj(fecha: Date) {
  const l = new Date(fecha.getTime() - DESFASE);
  return {
    anio: l.getUTCFullYear(),
    mes: l.getUTCMonth(),
    numero: l.getUTCDate(),
    dia: l.getUTCDay(),
    minutos: l.getUTCHours() * 60 + l.getUTCMinutes(),
  };
}

/** El instante en que un reloj de Tapalpa marca `minutos` después de la medianoche, `mas` días después de `fecha`. */
export function momento(fecha: Date, mas: number, minutos: number) {
  const r = reloj(fecha);
  return new Date(Date.UTC(r.anio, r.mes, r.numero + mas, 0, minutos) + DESFASE);
}

/** Dentro de tantos minutos, redondeado hacia arriba a cada cinco: "7:50" se dice mejor que "7:47". */
export const dentroDe = (ahora: number, minutos: number) => new Date(Math.ceil((ahora + minutos * MINUTO) / (5 * MINUTO)) * 5 * MINUTO);

/** "8:15 p.m." */
export function horaDe(fecha: Date) {
  const { minutos } = reloj(fecha);
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "a.m." : "p.m."}`;
}

const diaAbsoluto = (fecha: Date) => Math.floor((fecha.getTime() - DESFASE) / (24 * 60 * MINUTO));

/** "ayer", "hoy", "mañana" o "el jueves 31 de diciembre" */
export function diaDe(fecha: Date, ahora: Date) {
  const faltan = diaAbsoluto(fecha) - diaAbsoluto(ahora);
  if (faltan >= -1 && faltan <= 1) return ["ayer", "hoy", "mañana"][faltan + 1];
  const r = reloj(fecha);
  return `el ${dias[r.dia].toLowerCase()} ${r.numero} de ${meses[r.mes]}`;
}

/** "las 8 p.m." si es hoy; si no, "mañana a las 8 p.m." o "el jueves 31 de diciembre a las 8 p.m." */
export function cuandoEs(d: Date, ahora: Date) {
  const dia = diaDe(d, ahora);
  return dia === "hoy" ? `las ${horaDe(d)}` : `${dia} a las ${horaDe(d)}`;
}

/** "2026-12-31", el día en Tapalpa */
export function claveDeDia(fecha: Date) {
  const r = reloj(fecha);
  return `${r.anio}-${String(r.mes + 1).padStart(2, "0")}-${String(r.numero).padStart(2, "0")}`;
}

/** El modo que puso el dueño en el panel, si todavía no vence. */
export const modoVigente = (t: Tienda, ahora: Date) => (t.hasta && new Date(t.hasta) <= ahora ? "horario" : t.modo);

/** De qué hora a qué hora se atiende `mas` días después de `ahora`, tomando en cuenta lo que diga el panel. */
export function turno(t: Tienda, ahora: Date, mas: number): { abre: Date; cierra: Date } | null {
  if (mas === 0) {
    const modo = modoVigente(t, ahora);
    if (modo === "cerrado") return null;
    if (modo === "abierto" && t.hasta) return { abre: ahora, cierra: new Date(t.hasta) };
  }
  const h = horario[(reloj(ahora).dia + mas) % 7];
  return h && { abre: momento(ahora, mas, h.abre * 60), cierra: momento(ahora, mas, h.cierra * 60) };
}

export type Estado = {
  abierto: boolean;
  dia: number;
  texto: string;
  /** "el jueves a las 5 p.m.", cuando está cerrado */
  abre: string | null;
  festivo: boolean;
};

export function estadoEn(t: Tienda, ahora: Date): Estado {
  const { dia, mes, numero } = reloj(ahora);
  const festivo = festivos.includes(`${String(mes + 1).padStart(2, "0")}-${String(numero).padStart(2, "0")}`);

  for (let mas = 0; mas <= 7; mas++) {
    const h = turno(t, ahora, mas);
    if (!h || h.cierra <= ahora) continue;
    if (h.abre <= ahora) return { abierto: true, dia, festivo, abre: null, texto: `Abierto hasta las ${horaDe(h.cierra)}` };
    const a = `a las ${horaDe(h.abre)}`;
    if (mas === 0) return { abierto: false, dia, festivo, abre: `hoy ${a}`, texto: `Hoy abre ${a}` };
    const abre = `${mas === 1 ? "mañana" : `el ${dias[(dia + mas) % 7].toLowerCase()}`} ${a}`;
    return { abierto: false, dia, festivo, abre, texto: `Cerrado. Abre ${abre}` };
  }
  return { abierto: false, dia, festivo, abre: null, texto: "Cerrado" };
}
