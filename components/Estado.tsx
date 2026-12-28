"use client";

import { useAhora } from "@/lib/ahora";
import { estadoEn, MINUTO, type Estado } from "@/lib/horario";
import { useTienda } from "./Tienda";

/** null mientras se genera la página en el servidor: la hora solo la sabe el navegador. */
export function useEstado(): Estado | null {
  const { tienda } = useTienda();
  const ahora = useAhora(MINUTO);
  return ahora ? estadoEn(tienda, new Date(ahora)) : null;
}

export function EstadoAbierto() {
  const e = useEstado();
  return (
    <p className="estado" data-abierto={e?.abierto ?? undefined}>
      <span className="estado-luz" aria-hidden="true" />
      <span>{e ? e.texto : "Abrimos de jueves a domingo"}</span>
    </p>
  );
}
