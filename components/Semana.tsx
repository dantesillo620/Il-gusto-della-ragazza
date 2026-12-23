"use client";

import { horario } from "@/lib/datos";
import { dias, hora } from "@/lib/horario";
import { useEstado } from "./Estado";

const orden = [1, 2, 3, 4, 5, 6, 0];

export function Semana() {
  const e = useEstado();
  return (
    <>
      <ol className="semana">
        {orden.map((d) => {
          const h = horario[d];
          return (
            <li key={d} data-hoy={e?.dia === d || undefined} data-cerrado={!h || undefined}>
              <span className="semana-dia">
                {dias[d]}
                {e?.dia === d && <span className="semana-hoy">hoy</span>}
              </span>
              <span className="semana-barra" style={h ? { ["--desde" as string]: h.abre - 14, ["--dura" as string]: h.cierra - h.abre } : undefined}>
                {h ? (
                  <>
                    <span>
                      {h.abre - 12}
                      <span className="semana-pm"> p.m.</span>
                    </span>
                    <span className="semana-a">a</span>
                    <span>{hora(h.cierra)}</span>
                  </>
                ) : (
                  <span>Cerrado</span>
                )}
              </span>
            </li>
          );
        })}
      </ol>
      {e?.festivo && <p className="semana-aviso">Hoy es día festivo y el horario puede cambiar. Llama antes de venir.</p>}
    </>
  );
}
