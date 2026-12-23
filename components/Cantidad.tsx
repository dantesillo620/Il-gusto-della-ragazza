"use client";

import { cambiar, usePedido } from "@/lib/pedido";

/** Botón de agregar que se vuelve contador cuando ya hay al menos uno. */
export function Cantidad({ clave, nombre }: { clave: string; nombre: string }) {
  const n = usePedido().cantidadDe(clave);
  return (
    <div className="cantidad" data-con={n > 0 || undefined}>
      {n > 0 && (
        <>
          <button type="button" onClick={() => cambiar(clave, -1)} aria-label={`Quitar una ${nombre}`}>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M4 10h12" />
            </svg>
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
        {n > 0 ? (
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M4 10h12M10 4v12" />
          </svg>
        ) : (
          "Agregar"
        )}
      </button>
    </div>
  );
}
