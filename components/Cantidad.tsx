"use client";

import { cambiar, usePedido } from "@/lib/pedido";
import { Icono } from "./Iconos";

/** Botón de agregar que se vuelve contador cuando ya hay al menos uno. */
export function Cantidad({ clave, nombre }: { clave: string; nombre: string }) {
  const n = usePedido().cantidadDe(clave);
  return (
    <div className="cantidad" data-con={n > 0 || undefined}>
      {n > 0 && (
        <>
          <button type="button" onClick={() => cambiar(clave, -1)} aria-label={`Quitar una ${nombre}`}>
            <Icono de="menos" />
          </button>
          <output aria-label={`${n} de ${nombre} en tu pedido`}>{n}</output>
        </>
      )}
      <button
        type="button"
        className="cantidad-mas"
        onClick={() => cambiar(clave, 1)}
        aria-label={n ? `Agregar otra ${nombre}` : `Agregar ${nombre}`}
      >
        {n > 0 ? <Icono de="mas" /> : "Agregar"}
      </button>
    </div>
  );
}
