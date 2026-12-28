"use client";

import { useAhora } from "@/lib/ahora";
import { estadoEn, MINUTO } from "@/lib/horario";
import { disponibilidad, porQueNo } from "@/lib/tienda";
import { useTienda } from "./Tienda";

export function EstadoAbierto() {
  const { tienda } = useTienda();
  // Mientras se genera la página en el servidor vale 0: la hora solo la sabe el navegador.
  const ahora = useAhora(MINUTO);
  const e = ahora ? estadoEn(tienda, new Date(ahora)) : null;
  return (
    <p className="estado" data-abierto={e?.abierto ?? undefined}>
      <span className="estado-luz" aria-hidden="true" />
      <span>{e ? e.texto : "Abrimos de jueves a domingo"}</span>
    </p>
  );
}

/** Si en este momento no se puede pedir, se dice antes de que alguien se ponga a escoger. */
export function AvisoDePedidos() {
  const { tienda } = useTienda();
  const ms = useAhora(MINUTO);
  if (!ms) return null;
  const ahora = new Date(ms);
  const d = disponibilidad(tienda, ahora);
  return d.recibe ? null : <p className="menu-aviso">{porQueNo(d.motivo, tienda, ahora)}</p>;
}
