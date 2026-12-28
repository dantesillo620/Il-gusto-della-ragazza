import { useState, useSyncExternalStore } from "react";

const suscribir = (f: () => void) => {
  const t = setInterval(f, 5_000);
  return () => clearInterval(t);
};

/**
 * La hora de este equipo en milisegundos, redondeada hacia abajo a cada `paso`.
 * Mientras se genera la página en el servidor vale `inicial`.
 */
export const useAhora = (paso: number, inicial = 0) =>
  useSyncExternalStore(
    suscribir,
    () => Math.floor(Date.now() / paso) * paso,
    () => inicial,
  );

/**
 * La hora del servidor. Así una tableta con el reloj mal puesto no dice que un pedido lleva horas esperando.
 * Se corrige con cada respuesta: `const [ahora, ajustar] = useReloj(inicial)`.
 */
export function useReloj(servidor: number) {
  const [desfase, setDesfase] = useState(0);
  const ajustar = (suya: number) => {
    const diferencia = suya - Date.now();
    setDesfase(Math.abs(diferencia) < 15_000 ? 0 : Math.round(diferencia / 5_000) * 5_000);
  };
  return [useAhora(5_000, servidor) + desfase, ajustar] as const;
}
