"use client";

import { useAhora } from "@/lib/ahora";
import { horario, type Horas } from "@/lib/datos";
import { avisosDelHorario, dias, hora, horasDe, laHora, mismaMitad, MINUTO, modoVigente, momento, reloj } from "@/lib/horario";
import { useTienda } from "./Tienda";

const orden = [1, 2, 3, 4, 5, 6, 0];

/** Lo que mide la barra: la de siempre va de las 2 a las 10. Lo que se salga de ahí se dice en el texto. */
function medidas({ abre, cierra }: Horas) {
  const desde = Math.min(Math.max(abre, 14), 20);
  return { ["--desde" as string]: desde - 14, ["--dura" as string]: Math.max(Math.min(cierra, 22) - desde, 2) };
}

export function Semana() {
  const { tienda } = useTienda();
  const ms = useAhora(MINUTO);
  const ahora = ms ? new Date(ms) : null;
  const hoy = ahora && reloj(ahora).dia;
  const modo = ahora && modoVigente(tienda, ahora);
  /** Si pusieron «Abierto ahora», hasta cuándo: hoy vale más que el horario. */
  const hasta = modo === "abierto" && tienda.hasta ? new Date(tienda.hasta) : null;
  const avisos = ahora ? avisosDelHorario(tienda, ahora) : [];

  /** Cada renglón es el próximo día con ese nombre: si este jueves no abren, el renglón del jueves lo dice. */
  const horasDel = (d: number) => {
    if (!ahora) return horario[d];
    if (d === hoy && modo === "cerrado") return null;
    if (d === hoy && hasta) {
      const abre = reloj(ahora).minutos / 60;
      return { abre, cierra: abre + (hasta.getTime() - ahora.getTime()) / (60 * MINUTO) };
    }
    return horasDe(tienda, momento(ahora, (d - hoy! + 7) % 7, 12 * 60));
  };

  return (
    <>
      <ol className="semana">
        {orden.map((d) => {
          const h = horasDel(d);
          return (
            <li key={d} data-hoy={hoy === d || undefined} data-cerrado={!h || undefined}>
              <span className="semana-dia">
                {dias[d]}
                {hoy === d && <span className="semana-hoy">hoy</span>}
              </span>
              <span className="semana-barra" style={h ? medidas(h) : undefined}>
                {!h ? (
                  <span>Cerrado</span>
                ) : d === hoy && hasta ? (
                  <span>Hasta {laHora(hasta)}</span>
                ) : (
                  <>
                    <span>
                      {h.abre % 12 || 12}
                      <span className={mismaMitad(h) ? "semana-pm" : undefined}> {h.abre < 12 ? "a.m." : "p.m."}</span>
                    </span>
                    <span className="semana-a">a</span>
                    <span>{hora(h.cierra)}</span>
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ol>
      {avisos.length > 0 && <p className="semana-aviso">{avisos.join(" ")}</p>}
    </>
  );
}
