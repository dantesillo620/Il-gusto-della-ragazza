import { enLinea, type Horas, type Pago } from "./datos";
import { claveDeDia, estadoEn, MINUTO, modoVigente, momento, reloj, turno } from "./horario";

/**
 * horario: lo que diga el horario de siempre.
 * abierto: hoy se atiende aunque no toque.
 * pausa: el lugar sigue abierto, pero no entran pedidos en línea.
 * cerrado: hoy no se abre aunque toque.
 */
export type Modo = "horario" | "abierto" | "pausa" | "cerrado";

/** Lo que el dueño controla desde el panel y la página necesita saber. */
export type Tienda = {
  /** Falso hasta que alguien crea la contraseña del panel: sin nadie que los vea, no se reciben pedidos. */
  lista: boolean;
  modo: Modo;
  hasta: string | null;
  /** Días que no siguen el horario de siempre, como los festivos. La llave es "2026-12-31". */
  dias: Record<string, Horas | "cerrado">;
  domicilio: boolean;
  envio: number | null;
  minutos: number;
  pagos: Pago[];
  /** Cuántas hay para comer ahí. 0 mientras nadie lo diga en el panel. */
  mesas: number;
};

export const tiendaApagada: Tienda = {
  lista: false,
  modo: "horario",
  hasta: null,
  dias: {},
  domicilio: true,
  envio: null,
  minutos: 30,
  pagos: ["efectivo"],
  mesas: 0,
};

/** Por qué no se puede pedir en este momento. */
export type Motivo = "apagada" | "pausa" | "cerrado";

export type Disponibilidad =
  | { recibe: false; motivo: Motivo }
  | { recibe: true; /** ¿Se puede pedir "lo antes posible"? */ inmediato: boolean; /** Horas que se pueden escoger, todas de hoy. */ horas: Date[] };

const cadaTanto = (desde: number, hasta: number) => {
  const paso = enLinea.intervalo * MINUTO;
  const horas: Date[] = [];
  for (let x = Math.ceil(desde / paso) * paso; x <= hasta; x += paso) horas.push(new Date(x));
  return horas;
};

/** Solo se pide para hoy, y solo si hoy abren: desde un día cerrado no se puede encargar para otro. */
export function disponibilidad(t: Tienda, ahora: Date): Disponibilidad {
  if (!t.lista) return { recibe: false, motivo: "apagada" };
  const h = turno(t, ahora, 0);
  if (!h || h.cierra <= ahora) return { recibe: false, motivo: "cerrado" };
  if (modoVigente(t, ahora) === "pausa") return { recibe: false, motivo: "pausa" };
  const horas = cadaTanto(Math.max(ahora.getTime(), h.abre.getTime()) + enLinea.anticipacion * MINUTO, h.cierra.getTime() - enLinea.margenCierre * MINUTO);
  const inmediato = h.abre <= ahora;
  return inmediato || horas.length ? { recibe: true, inmediato, horas } : { recibe: false, motivo: "cerrado" };
}

/** Para apartar desde el panel: los días del próximo mes que abren, con sus horas. */
export function horasParaApartar(t: Tienda, ahora: Date): { dia: string; horas: Date[] }[] {
  return Array.from({ length: 31 }, (_, mas) => {
    const h = turno(t, ahora, mas);
    return { dia: claveDeDia(momento(ahora, mas, 12 * 60)), horas: h ? cadaTanto(Math.max(ahora.getTime() + 10 * MINUTO, h.abre.getTime()), h.cierra.getTime()) : [] };
  }).filter((d) => d.horas.length);
}

/** Lo que se le dice al cliente cuando no se puede pedir. */
export function porQueNo(motivo: Motivo, t: Tienda, ahora: Date) {
  if (motivo === "apagada") return "Por ahora los pedidos son por teléfono. Llama y di que viste el menú aquí.";
  if (motivo === "pausa") return "En este momento no estamos tomando pedidos por la página. Intenta en un rato o llámanos.";
  const { abre } = estadoEn(t, ahora);
  return abre ? `Está cerrado. Abrimos ${abre} Ese día puedes pedir aquí desde temprano.` : "Está cerrado por ahora.";
}

/**
 * ¿Sigue siendo válida la hora que escogió el cliente? Se le tienen unos minutos de paciencia:
 * pudo tardarse en llenar sus datos desde que vio la lista de horas.
 */
export function horaValida(t: Tienda, para: Date, ahora: Date) {
  const antes = new Date(ahora.getTime() - 15 * MINUTO);
  return [ahora, antes].some((x) => {
    const d = disponibilidad(t, x);
    return d.recibe && d.horas.some((h) => h.getTime() === para.getTime());
  });
}

/** Hasta cuándo dura cada modo cuando el dueño no dice otra cosa. */
export function vencimiento(modo: Modo, minutos: number | null, ahora: Date): Date | null {
  if (modo === "pausa") return minutos ? new Date(ahora.getTime() + minutos * MINUTO) : null;
  if (modo === "cerrado") return momento(ahora, 1, 0);
  if (modo === "abierto") {
    // Hasta las 10 de la noche; si ya es tarde, dos horas más.
    const diez = momento(ahora, 0, 22 * 60);
    const minimo = new Date(ahora.getTime() + 2 * 60 * MINUTO);
    return reloj(ahora).minutos < 20 * 60 ? diez : minimo;
  }
  return null;
}
