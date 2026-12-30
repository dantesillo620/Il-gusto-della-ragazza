"use client";

import { useState, useTransition } from "react";
import { api } from "@/lib/cliente";
import { pesos } from "@/lib/datos";
import type { PedidoPanel } from "@/lib/estados";
import { diaDe, MINUTO, rato } from "@/lib/horario";
import { comoVa, llegaron, maxMesas, mesasQueHay, nombreDeVa, totalDeCuenta } from "@/lib/mesas";
import type { Tienda } from "@/lib/tienda";
import { Contador } from "./Contador";
import type { Borrador } from "./Mesa";
import { alFallar } from "./Panel";

type Props = {
  tienda: Tienda;
  cuentas: ReadonlyMap<number, PedidoPanel[]>;
  borradores: Record<number, Borrador>;
  ahora: number;
  alAbrir: (mesa: number) => void;
  alCambiar: (t: Tienda) => void;
};

/** Un cuadro por mesa, con el mismo color que su comanda: de lejos se ve cuál está libre y a cuál hay que llevarle algo. */
export function Mesas({ tienda, cuentas, borradores, ahora, alAbrir, alCambiar }: Props) {
  const mesas = mesasQueHay(tienda.mesas, cuentas);
  if (!mesas.length) return <CuantasMesas alCambiar={alCambiar} />;

  const deben = [...cuentas.values()].reduce((n, cuenta) => n + totalDeCuenta(cuenta), 0);
  return (
    <section className="mesas" aria-labelledby="t-mesas">
      <header>
        <h2 id="t-mesas">Mesas</h2>
        <p>{cuentas.size ? `${cuentas.size} ${cuentas.size === 1 ? "ocupada" : "ocupadas"}, ${pesos(deben)} por cobrar` : "Toca una cuando lleguen y apunta lo que piden."}</p>
      </header>
      <ul>
        {mesas.map((n) => (
          <li key={n}>
            <Cuadro mesa={n} cuenta={cuentas.get(n) ?? []} aMedias={Boolean(borradores[n]?.renglones.length)} ahora={ahora} alAbrir={() => alAbrir(n)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Cuadro({ mesa, cuenta, aMedias, ahora, alAbrir }: { mesa: number; cuenta: PedidoPanel[]; aMedias: boolean; ahora: number; alAbrir: () => void }) {
  const va = comoVa(cuenta);
  const como = aMedias ? "Falta mandarlo" : nombreDeVa[va];
  const desde = cuenta.length ? llegaron(cuenta, ahora) : null;
  const dia = desde && diaDe(desde, new Date(ahora));
  const tiempo = desde && (dia !== "hoy" ? `Desde ${dia}` : ahora - desde.getTime() < MINUTO ? "Ahorita" : rato(ahora - desde.getTime()));
  const total = desde && pesos(totalDeCuenta(cuenta));
  return (
    <button type="button" className="mesa" data-va={va} data-a-medias={aMedias || undefined} onClick={alAbrir} aria-label={[`Mesa ${mesa}`, como, total, tiempo].filter(Boolean).join(", ")}>
      <strong>{mesa}</strong>
      <span className="mesa-rato">{tiempo}</span>
      <span className="mesa-total">{total}</span>
      <span className="mesa-va">{como}</span>
    </button>
  );
}

/** La primera vez hay que decir cuántas hay. Después se cambia en Ajustes. */
function CuantasMesas({ alCambiar }: { alCambiar: (t: Tienda) => void }) {
  const [cuantas, setCuantas] = useState(6);
  const [falla, setFalla] = useState("");
  const [guardando, guardar] = useTransition();
  return (
    <form
      className="panel-vacio mesas-cuantas"
      onSubmit={(e) => {
        e.preventDefault();
        guardar(async () => {
          try {
            alCambiar((await api<{ tienda: Tienda }>("panel/ajustes", "PATCH", { mesas: cuantas })).tienda);
          } catch (e) {
            setFalla(alFallar(e));
          }
        });
      }}
    >
      <h2>¿Cuántas mesas tienen?</h2>
      <p>Cada una lleva su cuenta: le sumas lo que van pidiendo y la cobras cuando se van. El número se cambia después en Ajustes.</p>
      <Contador valor={cuantas} min={1} max={maxMesas} alCambiar={setCuantas} de="mesas" />
      <p className="falla" role="alert">
        {falla}
      </p>
      <button type="submit" className="boton" aria-disabled={guardando}>
        {guardando ? "Guardando…" : "Listo"}
      </button>
    </form>
  );
}
