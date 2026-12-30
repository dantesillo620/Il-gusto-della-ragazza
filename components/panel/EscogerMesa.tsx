import { pesos } from "@/lib/datos";
import type { PedidoPanel } from "@/lib/estados";
import { totalDeCuenta } from "@/lib/mesas";
import { Ventana } from "./Ventana";

type Props = {
  titulo: string;
  /** Las que se pueden escoger. */
  mesas: number[];
  cuentas: ReadonlyMap<number, PedidoPanel[]>;
  alEscoger: (mesa: number) => void;
  alCerrar: () => void;
};

/** Para pasar algo a otra mesa. Si está ocupada se juntan las cuentas, y por eso se dice cuánto va. */
export function EscogerMesa({ titulo, mesas, cuentas, alEscoger, alCerrar }: Props) {
  return (
    <Ventana titulo={titulo} alCerrar={alCerrar}>
      <ul className="escoger-mesa">
        {mesas.map((n) => {
          const cuenta = cuentas.get(n);
          return (
            <li key={n}>
              <button type="submit" data-ocupada={cuenta && true} aria-label={`Mesa ${n}, ${cuenta ? `ocupada con ${pesos(totalDeCuenta(cuenta))}: se juntan las cuentas` : "libre"}`} onClick={() => alEscoger(n)}>
                <strong>{n}</strong>
                {cuenta ? `Juntar, ${pesos(totalDeCuenta(cuenta))}` : "Libre"}
              </button>
            </li>
          );
        })}
      </ul>
    </Ventana>
  );
}
