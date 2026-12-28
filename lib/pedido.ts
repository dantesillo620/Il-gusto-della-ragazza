import { useSyncExternalStore } from "react";
import { articulo, maxPorRenglon, piezasDe, totalDe, type Renglon } from "./carta";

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
  const cantidad = Math.min(maxPorRenglon, Math.max(1, Math.trunc(Number(r?.cantidad)) || 1));
  const base = typeof r?.clave === "string" ? articulo(r.clave) : null;
  return base ? [{ ...base, cantidad }] : [];
}

function guardar(nuevos: Renglon[]) {
  renglones = nuevos;
  try {
    localStorage.setItem(LLAVE, JSON.stringify(nuevos.map(({ clave, cantidad }) => ({ clave, cantidad }))));
  } catch {}
  oyentes.forEach((f) => f());
}

export function cambiar(clave: string, diferencia: number) {
  cargar();
  const actual = renglones.find((r) => r.clave === clave);
  if (!actual) {
    const base = articulo(clave);
    if (base && diferencia > 0) guardar([...renglones, { ...base, cantidad: diferencia }]);
    return;
  }
  const cantidad = Math.min(maxPorRenglon, actual.cantidad + diferencia);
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
  const lista = useSyncExternalStore(suscribir, leer, () => vacio);
  return {
    lista,
    piezas: piezasDe(lista),
    total: totalDe(lista),
    cantidadDe: (clave: string) => lista.find((r) => r.clave === clave)?.cantidad ?? 0,
  };
}
