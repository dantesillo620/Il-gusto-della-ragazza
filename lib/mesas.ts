import { porCobrar, terminado, totalConEnvio, type PedidoPanel } from "./estados";

export const maxMesas = 60;

/** Lo que debe cada mesa ocupada, en el orden en que lo pidieron. La que no debe nada está libre. */
export function cuentasDe(pedidos: readonly PedidoPanel[]) {
  const cuentas = new Map<number, PedidoPanel[]>();
  for (const p of pedidos.filter(porCobrar).sort((a, b) => a.numero - b.numero)) cuentas.set(p.mesa!, [...(cuentas.get(p.mesa!) ?? []), p]);
  return cuentas;
}

/** Las que dice Ajustes y, si después pusieron menos, también las que siguen ocupadas. */
export const mesasQueHay = (cuantas: number, cuentas: ReadonlyMap<number, unknown>) =>
  [...new Set([...Array.from({ length: cuantas }, (_, i) => i + 1), ...cuentas.keys()])].sort((a, b) => a - b);

export const totalDeCuenta = (cuenta: readonly PedidoPanel[]) => cuenta.reduce((n, p) => n + totalConEnvio(p), 0);

export type Va = "libre" | "preparando" | "listo" | "comiendo";
export const nombreDeVa: Record<Va, string> = { libre: "Libre", preparando: "En preparación", listo: "Pedido listo", comiendo: "Comiendo" };

/** En qué va una mesa. Manda lo que hay que llevarle. */
export function comoVa(cuenta: readonly PedidoPanel[]): Va {
  if (!cuenta.length) return "libre";
  if (cuenta.some((p) => p.estado === "listo")) return "listo";
  return cuenta.every((p) => terminado(p.estado)) ? "comiendo" : "preparando";
}

/** Desde cuándo están ahí. Quien pidió en la página llega más o menos a la hora que se le prometió. */
export const llegaron = ([primero]: readonly PedidoPanel[], ahora: number) =>
  new Date(Math.min(ahora, Date.parse((primero.origen === "pagina" && primero.listaA) || primero.creadoEn)));

export const quienEs = (p: Pick<PedidoPanel, "mesa" | "nombre">) => (p.mesa ? `Mesa ${p.mesa}` : p.nombre);

/** Con cuánto es probable que paguen: el total, redondeado a cada billete. De $530: $550, $600 y $1,000. */
export const billetesPara = (total: number) =>
  [...new Set([50, 100, 200, 500, 1000].map((b) => Math.ceil(total / b) * b))].filter((n) => n > total).sort((a, b) => a - b);

/** Una venta es un pedido suelto o todo lo que una mesa pagó junto. */
export type Venta = { mesa: number | null; pedidos: PedidoPanel[]; total: number; hecha: boolean };

/** Lo que se vendió, de lo más reciente a lo más viejo. Lo que se le canceló a una mesa queda aparte, fuera de su cuenta. */
export function ventasDe(pedidos: readonly PedidoPanel[]): Venta[] {
  const juntos = new Map<string, PedidoPanel[]>();
  for (const p of [...pedidos].sort((a, b) => a.numero - b.numero)) {
    const cual = p.mesa && p.estado !== "cancelado" ? `${p.mesa} ${p.cobradoEn}` : String(p.numero);
    juntos.set(cual, [...(juntos.get(cual) ?? []), p]);
  }
  return [...juntos.values()]
    .map((suyos) => {
      const [{ mesa, estado, cobradoEn }] = suyos;
      const cuenta = estado === "cancelado" ? null : mesa;
      return { mesa: cuenta, pedidos: suyos, total: totalDeCuenta(suyos), hecha: cuenta ? cobradoEn !== null : estado === "entregado" };
    })
    .sort((a, b) => horaDeVenta(b) - horaDeVenta(a));
}

export const horaDeVenta = ({ pedidos: [p] }: Venta) => Date.parse(p.para ?? p.creadoEn);
