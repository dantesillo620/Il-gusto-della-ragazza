import { horario, type Horas } from "./datos";
import type { Tienda } from "./tienda";

export const dias = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
export const meses = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

export const MINUTO = 60_000;

/** El espacio antes de "p.m." no se parte: "8" y "p.m." siempre quedan en el mismo renglón. */
const conMitad = (reloj: string, h: number) => `${reloj}\u00a0${h < 12 ? "a.m." : "p.m."}`;

/** "5 p.m.", de una hora en punto entre 0 y 23 */
export const hora = (h: number) => conMitad(String(h % 12 || 12), h);

/** ¿Abren y cierran del mismo lado del mediodía? Entonces basta decir "p.m." una vez. */
export const mismaMitad = ({ abre, cierra }: Horas) => abre < 12 === cierra < 12;

/** "de 5 a 10 p.m." o "de 11 a.m. a 6 p.m." */
export const deHoraAHora = (h: Horas) => `de ${mismaMitad(h) ? h.abre % 12 || 12 : hora(h.abre)} a ${hora(h.cierra)}`;

const festivos: Record<string, string> = { "12-24": "Nochebuena", "12-25": "Navidad", "12-31": "Fin de año", "01-01": "Año Nuevo" };

/** El festivo que cae en ese día ("2026-12-31"), de los que suelen cambiar el horario. */
export const festivoDe = (dia: string): string | undefined => festivos[dia.slice(5)];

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
  return conMitad(`${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""}`, h);
}

/** La hora con su artículo: "las 8:15 p.m." o "la 1 p.m." */
export function laHora(fecha: Date) {
  const h = horaDe(fecha);
  return `${/^1\D/.test(h) ? "la" : "las"} ${h}`;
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
  return dia === "hoy" ? laHora(d) : `${dia} a ${laHora(d)}`;
}

/** "2026-12-31", el día en Tapalpa */
export function claveDeDia(fecha: Date) {
  const r = reloj(fecha);
  return `${r.anio}-${String(r.mes + 1).padStart(2, "0")}-${String(r.numero).padStart(2, "0")}`;
}

/** ¿Es un día que existe, escrito como "2026-12-31"? */
export function esDia(texto: string) {
  const d = new Date(texto);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === texto;
}

/** El modo que puso el dueño en el panel, si todavía no vence. */
export const modoVigente = (t: Tienda, ahora: Date) => (t.hasta && new Date(t.hasta) <= ahora ? "horario" : t.modo);

/** Las horas de un día según el calendario: lo que se decidió en el panel para esa fecha o, si no, lo de siempre. */
export function horasDe(t: Tienda, fecha: Date): Horas | null {
  const decidido = t.dias[claveDeDia(fecha)];
  return decidido === "cerrado" ? null : (decidido ?? horario[reloj(fecha).dia]);
}

/** De qué hora a qué hora se atiende `mas` días después de `ahora`, tomando en cuenta lo que diga el panel. */
export function turno(t: Tienda, ahora: Date, mas: number): { abre: Date; cierra: Date } | null {
  if (mas === 0) {
    const modo = modoVigente(t, ahora);
    if (modo === "cerrado") return null;
    if (modo === "abierto" && t.hasta) return { abre: ahora, cierra: new Date(t.hasta) };
  }
  const h = horasDe(t, momento(ahora, mas, 12 * 60));
  return h && { abre: momento(ahora, mas, h.abre * 60), cierra: momento(ahora, mas, h.cierra * 60) };
}

/** Un festivo en el que tocaría abrir y del que nadie ha dicho nada en el panel. */
export function porConfirmar(t: Tienda, fecha: Date) {
  const dia = claveDeDia(fecha);
  return Boolean(festivoDe(dia) && !t.dias[dia] && horasDe(t, fecha));
}

export type Estado = {
  abierto: boolean;
  texto: string;
  /** "el jueves a las 5 p.m.", cuando está cerrado */
  abre: string | null;
};

/** Hasta cuántos días adelante se busca el siguiente que abre: alcanza para unas vacaciones largas. */
const LEJOS = 90;

export function estadoEn(t: Tienda, ahora: Date): Estado {
  const { dia } = reloj(ahora);
  for (let mas = 0; mas <= LEJOS; mas++) {
    const h = turno(t, ahora, mas);
    if (!h || h.cierra <= ahora) continue;
    if (h.abre <= ahora) return { abierto: true, abre: null, texto: `Abierto hasta ${laHora(h.cierra)}` };
    const a = `a ${laHora(h.abre)}`;
    if (mas === 0) return { abierto: false, abre: `hoy ${a}`, texto: `Hoy abre ${a}` };
    // De una semana en adelante, "el jueves" ya no dice cuál: hace falta la fecha.
    const abre = `${mas === 1 || mas >= 7 ? diaDe(h.abre, ahora) : `el ${dias[(dia + mas) % 7].toLowerCase()}`} ${a}`;
    return { abierto: false, abre, texto: `Cerrado. Abre ${abre}` };
  }
  return { abierto: false, abre: null, texto: "Cerrado" };
}

/**
 * Lo que hay que saber además del horario de siempre, desde hoy y hasta dos semanas adelante:
 * ["Hoy y mañana no abrimos.", "El lunes 4 de enero abrimos de 2 a 10 p.m."]
 */
export function avisosDelHorario(t: Tienda, ahora: Date): string[] {
  const modo = modoVigente(t, ahora);
  const frases: string[] = [];
  let cerrados: string[] = [];
  const juntar = () => {
    // Tres o más se dicen como un periodo: "Del jueves 7 de enero al domingo 17 de enero".
    const cuales = cerrados.length > 2 ? `de ${cerrados[0]} a ${cerrados.at(-1)}`.replace(/\b(de|a) el /g, "$1l ") : cerrados.join(" y ");
    if (cuales) frases.push(`${cuales} no abrimos.`);
    cerrados = [];
  };
  // Si empiezan unas vacaciones, se sigue hasta el día en que regresan.
  for (let mas = 0; mas <= 14 || (cerrados.length && mas <= LEJOS); mas++) {
    const fecha = momento(ahora, mas, 12 * 60);
    const dia = diaDe(fecha, ahora);
    const decidido = !mas && modo === "cerrado" ? modo : t.dias[claveDeDia(fecha)];
    if (!mas && modo === "abierto") frases.push(`hoy sí estamos. ${estadoEn(t, ahora).texto}`);
    else if (decidido === "cerrado") cerrados.push(dia);
    else if (horasDe(t, fecha)) {
      juntar();
      if (decidido) frases.push(`${dia} abrimos ${deHoraAHora(decidido)}`);
      else if (!mas && porConfirmar(t, fecha)) frases.push("hoy es día festivo y el horario puede cambiar. Llama antes de venir.");
    }
  }
  juntar();
  return frases.map((f) => f[0].toUpperCase() + f.slice(1));
}
