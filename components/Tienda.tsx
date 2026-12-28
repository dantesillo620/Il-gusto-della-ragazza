"use client";

import { createContext, use, useState } from "react";
import { api } from "@/lib/cliente";
import type { Tienda } from "@/lib/tienda";

const Contexto = createContext<{ tienda: Tienda; setTienda: (t: Tienda) => void } | null>(null);

/** Lo que el dueño decidió en el panel: si hoy abre, si hay pausa, si lleva a domicilio. */
export function ProveedorTienda({ inicial, children }: { inicial: Tienda; children: React.ReactNode }) {
  const [tienda, setTienda] = useState(inicial);
  return <Contexto value={{ tienda, setTienda }}>{children}</Contexto>;
}

export function useTienda() {
  const { tienda, setTienda } = use(Contexto)!;
  return {
    tienda,
    setTienda,
    /** La página pudo llevar un rato abierta: antes de pedir se pregunta cómo está en este momento. */
    async refrescar() {
      try {
        setTienda((await api<{ tienda: Tienda }>("tienda")).tienda);
      } catch {
        // Si no hay conexión se sigue con lo que ya se sabía; al enviar, el servidor decide.
      }
    },
  };
}
