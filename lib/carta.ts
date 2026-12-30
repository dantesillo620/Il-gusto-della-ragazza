import { bebidas, enumerar, esIngrediente, pizzaDeLaCasa, pizzas, precioArmada, type Ingrediente } from "./datos";

export type Articulo = { clave: string; nombre: string; detalle?: string; precio: number };
export type Renglon = Articulo & { cantidad: number };
export type Entrega = "llevar" | "aqui" | "domicilio";

export const entregas: { id: Entrega; nombre: string }[] = [
  { id: "llevar", nombre: "Para llevar" },
  { id: "aqui", nombre: "Comer ahí" },
  { id: "domicilio", nombre: "A domicilio" },
];

export const nombreDeEntrega = (id: Entrega) => entregas.find((e) => e.id === id)!.nombre;

export const maxPorRenglon = 20;
/** La pizzería puede registrar encargos grandes; la página no los acepta sin hablar antes. */
export const maxPorRenglonEnPanel = 99;

/** Los ingredientes que nombra una clave, para dibujar la pizza. null si no es pizza. */
export function ingredientesDe(clave: string): { lleva: Ingrediente[]; quesoExtra: boolean } | null {
  const [tipo, id = "", queso] = clave.split(":");
  if (tipo === "casa") {
    const p = pizzas.find((x) => x.id === id);
    return p ? { lleva: p.lleva, quesoExtra: false } : null;
  }
  const lleva = id.split("+");
  if (tipo !== "armada" || !lleva.every(esIngrediente) || new Set(lleva).size !== lleva.length) return null;
  return { lleva, quesoExtra: queso === "queso" };
}

/**
 * Traduce una clave a lo que se cobra, siempre con los precios de `datos.ts`.
 * La usan la página para mostrar el pedido y el servidor para cobrarlo: nunca se confía en un precio recibido.
 */
export function articulo(clave: string): Articulo | null {
  const partes = clave.split(":");
  const [tipo, id, queso] = partes;
  if (tipo === "bebida" && partes.length === 2) {
    const b = bebidas.find((x) => x.id === id);
    return b ? { clave, nombre: b.nombre, precio: b.precio } : null;
  }
  if (tipo === "casa" && partes.length === 2) {
    const p = pizzas.find((x) => x.id === id);
    return p ? { clave, nombre: p.nombre, detalle: enumerar(p.lleva), precio: p.precio } : null;
  }
  if (tipo === "armada" && (partes.length === 2 || (partes.length === 3 && queso === "queso"))) {
    const pizza = ingredientesDe(clave);
    if (!pizza) return null;
    return {
      clave,
      nombre: pizzaDeLaCasa(pizza.lleva)?.nombre ?? "Pizza a tu gusto",
      detalle: enumerar(pizza.lleva) + (pizza.quesoExtra ? ", con queso extra" : ""),
      precio: precioArmada(pizza.lleva, pizza.quesoExtra),
    };
  }
  return null;
}

/** Algo que no está en el menú: la pizzería escribe qué es y cuánto cuesta al registrar un pedido. */
export const claveLibre = (nombre: string, precio: number) => `otra:${precio}:${nombre}`;

/** Aparte de `articulo` a propósito: aquí el precio viene en la clave, así que solo se usa con lo que manda el panel. */
export function articuloLibre(clave: string): Articulo | null {
  const [, precio, nombre] = /^otra:([1-9]\d{0,4}):(.{2,60})$/.exec(clave) ?? [];
  return nombre ? { clave, nombre, precio: Number(precio) } : null;
}

export const claveArmada = (lleva: readonly Ingrediente[], quesoExtra: boolean) => {
  const casa = pizzaDeLaCasa(lleva);
  if (casa && !quesoExtra) return `casa:${casa.id}`;
  return `armada:${[...lleva].sort().join("+")}${quesoExtra ? ":queso" : ""}`;
};

export const totalDe = (lista: readonly Renglon[]) => lista.reduce((n, r) => n + r.cantidad * r.precio, 0);
export const piezasDe = (lista: readonly Renglon[]) => lista.reduce((n, r) => n + r.cantidad, 0);

/** Las bebidas se sirven sin que nadie las prepare. */
export const vaALaCocina = (lista: readonly { clave: string }[]) => lista.some((r) => !r.clave.startsWith("bebida:"));

/** "2 Ragazza y 1 Refresco" */
export function resumenDe(lista: readonly Renglon[]) {
  const n = lista.map((r) => `${r.cantidad} ${r.nombre}`);
  return n.length < 2 ? (n[0] ?? "") : `${n.slice(0, -1).join(", ")} y ${n.at(-1)}`;
}
