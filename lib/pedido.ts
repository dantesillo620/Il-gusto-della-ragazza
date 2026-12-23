import { useSyncExternalStore } from "react";
import {
  bebidas,
  enumerar,
  negocio,
  pesos,
  pizzaDeLaCasa,
  pizzas,
  precioArmada,
  type Ingrediente,
} from "./datos";

export type Renglon = { clave: string; nombre: string; detalle?: string; precio: number; cantidad: number };
export type Entrega = "llevar" | "aqui" | "domicilio";

export const entregas: { id: Entrega; nombre: string; mensaje: string }[] = [
  { id: "llevar", nombre: "Para llevar", mensaje: "Paso a recoger" },
  { id: "aqui", nombre: "Comer ahí", mensaje: "Para comer en el lugar" },
  { id: "domicilio", nombre: "A domicilio", mensaje: "A domicilio" },
];

const LLAVE = "ragazza-pedido";
const vacio: Renglon[] = [];
let renglones: Renglon[] = vacio;
let cargado = false;
const oyentes = new Set<() => void>();

function cargar() {
  if (cargado) return;
  cargado = true;
  try {
    const guardado: unknown = JSON.parse(localStorage.getItem(LLAVE) ?? "[]");
    if (Array.isArray(guardado)) renglones = guardado.flatMap(revisar);
  } catch {
    // Sin almacenamiento disponible el pedido vive solo en esta visita.
  }
}

/** Reconstruye cada renglón con los precios actuales, no con los que se guardaron. */
function revisar(r: Partial<Renglon>): Renglon[] {
  const cantidad = Math.min(20, Math.max(1, Math.trunc(Number(r?.cantidad)) || 1));
  const base = typeof r?.clave === "string" ? desdeClave(r.clave) : null;
  return base ? [{ ...base, cantidad }] : [];
}

function desdeClave(clave: string): Omit<Renglon, "cantidad"> | null {
  const [tipo, id = "", queso] = clave.split(":");
  if (tipo === "casa") {
    const p = pizzas.find((x) => x.id === id);
    return p ? { clave, nombre: p.nombre, detalle: enumerar(p.lleva), precio: p.precio } : null;
  }
  if (tipo === "bebida") {
    const b = bebidas.find((x) => x.id === id);
    return b ? { clave, nombre: b.nombre, precio: b.precio } : null;
  }
  if (tipo === "armada" && id) {
    try {
      const lleva = id.split("+") as Ingrediente[];
      const extra = queso === "queso";
      const casa = pizzaDeLaCasa(lleva);
      return {
        clave,
        nombre: casa ? casa.nombre : "Pizza a tu gusto",
        detalle: enumerar(lleva) + (extra ? ", con queso extra" : ""),
        precio: precioArmada(lleva, extra),
      };
    } catch {
      return null;
    }
  }
  return null;
}

function guardar(nuevos: Renglon[]) {
  renglones = nuevos;
  try {
    localStorage.setItem(LLAVE, JSON.stringify(nuevos.map(({ clave, cantidad }) => ({ clave, cantidad }))));
  } catch {}
  oyentes.forEach((f) => f());
}

export const claveArmada = (lleva: readonly Ingrediente[], quesoExtra: boolean) => {
  const casa = pizzaDeLaCasa(lleva);
  if (casa && !quesoExtra) return `casa:${casa.id}`;
  return `armada:${[...lleva].sort().join("+")}${quesoExtra ? ":queso" : ""}`;
};

export function cambiar(clave: string, diferencia: number) {
  cargar();
  const actual = renglones.find((r) => r.clave === clave);
  if (!actual) {
    const base = desdeClave(clave);
    if (base && diferencia > 0) guardar([...renglones, { ...base, cantidad: diferencia }]);
    return;
  }
  const cantidad = Math.min(20, actual.cantidad + diferencia);
  guardar(cantidad > 0 ? renglones.map((r) => (r === actual ? { ...r, cantidad } : r)) : renglones.filter((r) => r !== actual));
}

export const vaciar = () => guardar([]);

const suscribir = (f: () => void) => {
  oyentes.add(f);
  return () => oyentes.delete(f);
};

const leer = () => {
  cargar();
  return renglones;
};

export function usePedido() {
  const lista = useSyncExternalStore(
    suscribir,
    leer,
    () => vacio,
  );
  return {
    lista,
    piezas: lista.reduce((n, r) => n + r.cantidad, 0),
    total: lista.reduce((n, r) => n + r.cantidad * r.precio, 0),
    cantidadDe: (clave: string) => lista.find((r) => r.clave === clave)?.cantidad ?? 0,
  };
}

export function mensajeDePedido(lista: Renglon[], entrega: Entrega, nota: string) {
  const total = lista.reduce((n, r) => n + r.cantidad * r.precio, 0);
  return [
    "Hola, quiero hacer este pedido:",
    "",
    ...lista.map((r) => `${r.cantidad} × ${r.nombre}${r.detalle ? ` (${r.detalle})` : ""}: ${pesos(r.cantidad * r.precio)}`),
    "",
    `Total según el menú: ${pesos(total)}`,
    entregas.find((e) => e.id === entrega)!.mensaje,
    ...(nota.trim() ? [`Nota: ${nota.trim()}`] : []),
    "",
    entrega === "domicilio" ? "¿Me confirman el pedido y el costo de envío?" : "¿Me confirman a qué hora estaría listo?",
  ].join("\n");
}

export const enlaceWhatsApp = (texto: string) => `https://wa.me/${negocio.whatsapp}?text=${encodeURIComponent(texto)}`;
