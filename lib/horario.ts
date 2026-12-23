import { horario } from "./datos";

export const dias = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

export const hora = (h: number) => `${h > 12 ? h - 12 : h} p.m.`;

/** Días festivos en los que conviene llamar antes: el horario puede cambiar. */
const festivos = ["12-24", "12-25", "12-31", "01-01"];

export type Estado = { abierto: boolean; dia: number; texto: string; festivo: boolean };

export function estadoEn(fecha: Date): Estado {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Mexico_City",
      weekday: "short",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(fecha)
      .map((x) => [x.type, x.value]),
  );
  const dia = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
  const ahora = Number(p.hour) + Number(p.minute) / 60;
  const festivo = festivos.includes(`${p.month}-${p.day}`);
  const hoy = horario[dia];

  if (hoy && ahora >= hoy.abre && ahora < hoy.cierra)
    return { abierto: true, dia, festivo, texto: `Abierto hasta las ${hora(hoy.cierra)}` };
  if (hoy && ahora < hoy.abre) return { abierto: false, dia, festivo, texto: `Hoy abre a las ${hora(hoy.abre)}` };

  for (let i = 1; i <= 7; i++) {
    const d = (dia + i) % 7;
    const h = horario[d];
    if (h) {
      const cuando = i === 1 ? "mañana" : `el ${dias[d].toLowerCase()}`;
      return { abierto: false, dia, festivo, texto: `Cerrado. Abre ${cuando} a las ${hora(h.abre)}` };
    }
  }
  return { abierto: false, dia, festivo, texto: "Cerrado" };
}
