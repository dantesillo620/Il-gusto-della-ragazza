"use client";

import { useState } from "react";
import { formasDePago, pesos, type Pago } from "@/lib/datos";
import type { PedidoPanel } from "@/lib/estados";
import { billetesPara, totalDeCuenta } from "@/lib/mesas";
import { Campo, cantidadDe, soloCerrarTeclado } from "./Campo";
import { Ventana } from "./Ventana";

export type Cobro = { pago: Pago; total: number; cambio: number };
type Props = { mesa: number; cuenta: PedidoPanel[]; alCerrar: () => void; alCobrar: (cobro: Cobro) => void };

/** Cómo pagan y cuánto se les regresa. Decir con cuánto pagan es opcional: solo sirve para sacar el cambio. */
export function Cobrar({ mesa, cuenta, alCerrar, alCobrar }: Props) {
  const total = totalDeCuenta(cuenta);
  const billetes = billetesPara(total);
  const [pago, setPago] = useState<Pago>(cuenta[0].pago);
  const [dan, setDan] = useState("");
  const recibido = pago === "efectivo" ? cantidadDe(dan) : null;
  const cambio = recibido === null ? 0 : recibido - total;
  const falta = !(cambio >= 0);

  return (
    <Ventana
      titulo={`Cobrar la mesa ${mesa}`}
      alCerrar={alCerrar}
      alAceptar={() => {
        if (!falta) alCobrar({ pago, total, cambio });
        return !falta;
      }}
    >
      <p className="cobrar-total">{pesos(total)}</p>
      <fieldset className="comanda-minutos cobrar-forma">
        <legend className="solo-lector">¿Cómo pagan?</legend>
        {formasDePago.map((f) => (
          <label key={f.id}>
            <input type="radio" name="pago" checked={pago === f.id} onChange={() => setPago(f.id)} />
            <span>{f.nombre}</span>
          </label>
        ))}
      </fieldset>
      {pago === "efectivo" && (
        <>
          {billetes.length > 0 && (
            <fieldset className="comanda-minutos">
              <legend>¿Con cuánto pagan?</legend>
              {billetes.map((b) => (
                <label key={b}>
                  <input type="radio" name="billete" checked={recibido === b} onChange={() => setDan(String(b))} />
                  <span>{pesos(b)}</span>
                </label>
              ))}
            </fieldset>
          )}
          <Campo nombre="dan" etiqueta={billetes.length ? "Otra cantidad" : "¿Con cuánto pagan?"} placeholder="$" inputMode="numeric" maxLength={8} value={dan} onChange={(e) => setDan(e.target.value)} onKeyDown={soloCerrarTeclado} />
          <p className="cobrar-cambio" role="status" data-falta={falta || undefined}>
            {recibido !== null && (falta ? (recibido < total ? `Faltan ${pesos(-cambio)}` : "Escríbelo con números") : cambio ? `Dales ${pesos(cambio)} de cambio` : "Es justo lo de la cuenta")}
          </p>
        </>
      )}
      <button type="submit" className="boton" disabled={falta}>
        Cobrado
      </button>
    </Ventana>
  );
}
