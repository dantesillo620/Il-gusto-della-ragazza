import { useSyncExternalStore } from "react";
import { memoria } from "./cliente";

/** Lo que cada equipo de la pizzería decide para sí mismo. */
export type Preferencias = { timbre: boolean; pantalla: boolean; avisos: boolean };

const LLAVE = "ragazza-panel";
const deFabrica: Preferencias = { timbre: true, pantalla: true, avisos: false };
let actuales: Preferencias | null = null;
const oyentes = new Set<() => void>();

const leer = () => (actuales ??= { ...deFabrica, ...memoria.leer<Partial<Preferencias>>(LLAVE) });

export function preferir(cambios: Partial<Preferencias>) {
  actuales = { ...leer(), ...cambios };
  memoria.guardar(LLAVE, actuales);
  oyentes.forEach((f) => f());
}

export const usePreferencias = () =>
  useSyncExternalStore(
    (f) => {
      oyentes.add(f);
      return () => oyentes.delete(f);
    },
    leer,
    () => deFabrica,
  );
