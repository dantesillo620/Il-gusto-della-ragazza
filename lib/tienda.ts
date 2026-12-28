import { enLinea, type Pago } from "./datos";
import { MINUTO, modoVigente, momento, reloj, turno } from "./horario";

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
  domicilio: boolean;
  envio: number | null;
  minutos: number;
  pagos: Pago[];
};

export const tiendaApagada: Tienda = {
  lista: false,
  modo: "horario",
  hasta: null,
  domicilio: true,
  envio: null,
  minutos: 30,
  pagos: ["efectivo"],
};

export type Disponibilidad =
  | { recibe: false; motivo: "apagada" | "pausa" }
  | { recibe: true; /** ¿Se puede pedir "lo antes posible"? */ inmediato: boolean; /** Horas que se pueden escoger, todas del mismo día. */ horas: Date[] };

export function disponibilidad(t: Tienda, ahora: Date): Disponibilidad {
  if (!t.lista) return { recibe: false, motivo: "apagada" };
  if (modoVigente(t, ahora) === "pausa") return { recibe: false, motivo: "pausa" };
  for (let mas = 0; mas <= 7; mas++) {
    const h = turno(t, ahora, mas);
    if (!h || h.cierra <= ahora) continue;
    const paso = enLinea.intervalo * MINUTO;
    const desde = Math.max(ahora.getTime(), h.abre.getTime()) + enLinea.anticipacion * MINUTO;
    const hasta = h.cierra.getTime() - enLinea.margenCierre * MINUTO;
    const horas: Date[] = [];
    for (let x = Math.ceil(desde / paso) * paso; x <= hasta; x += paso) horas.push(new Date(x));
    const inmediato = h.abre <= ahora;
    if (inmediato || horas.length) return { recibe: true, inmediato, horas };
  }
  return { recibe: false, motivo: "pausa" };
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
  if (modo === "cerrado") return momento(ahora, 1, 4 * 60);
  if (modo === "abierto") {
    // Hasta las 10 de la noche; si ya es tarde, dos horas más.
    const diez = momento(ahora, 0, 22 * 60);
    const minimo = new Date(ahora.getTime() + 2 * 60 * MINUTO);
    return reloj(ahora).minutos < 20 * 60 ? diez : minimo;
  }
  return null;
}
