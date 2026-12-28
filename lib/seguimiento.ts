import { useSyncExternalStore } from "react";
import { memoria } from "./cliente";

const LLAVE = "ragazza-seguimiento";
const HORAS = 5 * 60 * 60 * 1000;

/** El último pedido que se hizo desde este navegador, para poder volver a él desde la portada. */
type Seguimiento = { codigo: string; numero: number; hasta: number };

const oyentes = new Set<() => void>();
let texto: string | null = null;
let actual: Seguimiento | null = null;

/** Devuelve siempre el mismo objeto mientras no cambie lo guardado. */
function leer() {
  const guardado = memoria.leer<Seguimiento>(LLAVE);
  const nuevo = JSON.stringify(guardado);
  if (nuevo !== texto) {
    texto = nuevo;
    actual = guardado && guardado.hasta > Date.now() ? guardado : null;
  }
  return actual;
}

const suscribir = (f: () => void) => {
  oyentes.add(f);
  return () => oyentes.delete(f);
};

export function seguir(pedido: { codigo: string; numero: number; para: string | null } | null) {
  memoria.guardar(LLAVE, pedido && { codigo: pedido.codigo, numero: pedido.numero, hasta: (pedido.para ? Date.parse(pedido.para) : Date.now()) + HORAS });
  oyentes.forEach((f) => f());
}

export const useSeguimiento = () => useSyncExternalStore(suscribir, leer, () => null);

/** Deja de ofrecerlo, si es que todavía es el último. */
export function dejarDeSeguir(codigo: string) {
  if (leer()?.codigo === codigo) seguir(null);
}
