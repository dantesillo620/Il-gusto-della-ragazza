"use client";

import { useState } from "react";
import { activarAvisos, type Soporte } from "@/lib/avisos";
import { preferir } from "@/lib/preferencias";

/** Ofrece los avisos del sistema, que llegan aunque el panel esté cerrado o el celular guardado. */
export function ActivarAvisos({ llave, soporte }: { llave: string; soporte: Soporte }) {
  const [ocupado, setOcupado] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);

  if (soporte === "instalar")
    return (
      <div className="franja">
        <p>
          Para recibir avisos en este iPhone, toca <strong>Compartir</strong> y luego <strong>Agregar a inicio</strong>. Abre el panel desde ese ícono, vuelve a entrar y activa los avisos.
        </p>
      </div>
    );
  return (
    <div className="franja">
      <p role={problema ? "alert" : undefined}>{problema ?? "Recibe un aviso en este equipo cuando entre un pedido, aunque el panel esté cerrado."}</p>
      <button
        type="button"
        className="boton"
        aria-disabled={ocupado}
        onClick={async () => {
          if (ocupado) return;
          setOcupado(true);
          const p = await activarAvisos("panel/avisos", llave);
          setProblema(p);
          setOcupado(false);
          if (!p) preferir({ avisos: true });
        }}
      >
        {ocupado ? "Activando…" : "Activar avisos"}
      </button>
    </div>
  );
}
