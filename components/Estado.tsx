"use client";

import { useSyncExternalStore } from "react";
import { estadoEn, type Estado } from "@/lib/horario";

const suscribir = (f: () => void) => {
  const t = setInterval(f, 20_000);
  return () => clearInterval(t);
};
const minuto = () => Math.floor(Date.now() / 60_000);

/** null mientras se genera la página en el servidor: la hora solo la sabe el navegador. */
export function useEstado(): Estado | null {
  const m = useSyncExternalStore(suscribir, minuto, () => 0);
  return m ? estadoEn(new Date(m * 60_000)) : null;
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
