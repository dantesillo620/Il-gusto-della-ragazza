import type { Entrega, Renglon } from "./carta";
import type { Pago } from "./datos";

/**
 * El recorrido de un pedido:
 *
 *   nuevo → preparando → listo → entregado
 *   nuevo → aceptado → preparando …          si lo pidieron para más tarde
 *   listo → en_camino → entregado            si es a domicilio
 *
 * Se puede cancelar en cualquier punto antes de entregarlo. Lo de una mesa, hasta que paguen: ver `lib/mesas.ts`.
 */
export type EstadoPedido = "nuevo" | "aceptado" | "preparando" | "listo" | "en_camino" | "entregado" | "cancelado";

export type Accion = "aceptar" | "empezar" | "lista" | "salio" | "entregar" | "cancelar" | "regresar";

export const terminado = (e: EstadoPedido) => e === "entregado" || e === "cancelado";

type Datos = { estado: EstadoPedido; entrega: Entrega; para: string | Date | null; mesa?: number | null; cobradoEn?: string | null };

/** Está en la cuenta de una mesa que todavía no paga. */
export const porCobrar = ({ estado, mesa, cobradoEn }: Pick<Datos, "estado" | "mesa" | "cobradoEn">) => Boolean(mesa) && !cobradoEn && estado !== "cancelado";

/** A qué estado lleva una acción, o null si no aplica en este momento. */
export function alHacer(accion: Accion, pedido: Datos): EstadoPedido | null {
  const { estado, entrega, para } = pedido;
  const domicilio = entrega === "domicilio";
  switch (accion) {
    case "aceptar":
      return estado === "nuevo" ? (para ? "aceptado" : "preparando") : null;
    case "empezar":
      return estado === "aceptado" ? "preparando" : null;
    case "lista":
      return estado === "preparando" ? "listo" : null;
    case "salio":
      return estado === "listo" && domicilio ? "en_camino" : null;
    case "entregar":
      return estado === "en_camino" || estado === "listo" ? "entregado" : null;
    case "cancelar":
      return terminado(estado) && !porCobrar(pedido) ? null : "cancelado";
    case "regresar":
      if (estado === "preparando" && para) return "aceptado";
      if (estado === "listo") return "preparando";
      if (estado === "en_camino") return "listo";
      if (estado === "entregado") return domicilio ? "en_camino" : "listo";
      return null;
  }
}

/** El cliente puede arrepentirse mientras la cocina no haya empezado. */
export const clientePuedeCancelar = (e: EstadoPedido) => e === "nuevo" || e === "aceptado";

export const nombreDeEstado: Record<EstadoPedido, string> = {
  nuevo: "Nuevo",
  aceptado: "Para más tarde",
  preparando: "En preparación",
  listo: "Listo",
  en_camino: "En camino",
  entregado: "Entregado",
  cancelado: "Cancelado",
};

/** Lo que el cliente ve de su pedido. */
export type PedidoCliente = {
  numero: number;
  codigo: string;
  estado: EstadoPedido;
  entrega: Entrega;
  nombre: string;
  direccion: string | null;
  renglones: Renglon[];
  nota: string | null;
  subtotal: number;
  envio: number | null;
  pago: Pago;
  pagaCon: number | null;
  para: string | null;
  listaA: string | null;
  motivo: string | null;
  canceladoPor: "negocio" | "cliente" | "sistema" | null;
  creadoEn: string;
  aceptadoEn: string | null;
  listoEn: string | null;
  enCaminoEn: string | null;
  terminadoEn: string | null;
};

/** Lo que ve la pizzería: además, cómo contactar al cliente y cómo llegar. */
export type PedidoPanel = PedidoCliente & {
  /** Lo mandó el cliente desde la página o lo registró la pizzería en el panel. */
  origen: "pagina" | "panel";
  intento: string;
  telefono: string | null;
  referencias: string | null;
  ubicacion: { lat: number; lng: number } | null;
  /** En qué mesa están, si comen ahí. */
  mesa: number | null;
  /** Cuándo pagó la mesa. */
  cobradoEn: string | null;
  actualizadoEn: string;
};

/**
 * Lo que registró la pizzería se puede corregir mientras no salga o, si es de una mesa, mientras no lo paguen.
 * Lo que mandó un cliente no: él ya vio su total.
 */
export const sePuedeCorregir = (p: Pick<PedidoPanel, "origen" | "estado" | "mesa" | "cobradoEn">) =>
  p.origen === "panel" && (p.mesa ? porCobrar(p) : ["aceptado", "preparando", "listo"].includes(p.estado));

export const totalConEnvio = (p: Pick<PedidoCliente, "subtotal" | "envio">) => p.subtotal + (p.envio ?? 0);

/** Motivos para cancelar. El cliente lee el texto tal cual. */
export const motivos = {
  demanda: "Tenemos muchos pedidos y no alcanzamos a prepararlo",
  zona: "No llegamos a esa dirección",
  ingrediente: "Se nos acabó un ingrediente",
  cierre: "Ya vamos a cerrar",
  cliente: "Nos pediste cancelarlo",
} as const;

/** Los de un pedido que registró la pizzería: son para su propio historial. */
export const motivosPropios = {
  error: "Se registró por error",
  cliente: "El cliente ya no lo quiso",
  ingrediente: "Se nos acabó un ingrediente",
} as const;
