"use client";

import { useRef, useState, useTransition } from "react";
import { totalDe, vaALaCocina, type Renglon } from "@/lib/carta";
import { api, ErrorDeApi } from "@/lib/cliente";
import { pesos } from "@/lib/datos";
import { nombreDeEstado, sePuedeCorregir, type PedidoPanel } from "@/lib/estados";
import { cuandoEs, diaDe, horaDe, MINUTO, rato } from "@/lib/horario";
import { comoVa, llegaron, nombreDeVa, totalDeCuenta } from "@/lib/mesas";
import { revisarRegistro, sinNombre } from "@/lib/solicitud";
import type { Tienda } from "@/lib/tienda";
import { Campo, soloCerrarTeclado } from "./Campo";
import { Cobrar, type Cobro } from "./Cobrar";
import { alFallar } from "./Panel";
import { Lista, Teclas, useSumar } from "./Teclas";

/** Lo que se le está apuntando a una mesa y todavía no se manda. */
export type Borrador = { renglones: Renglon[]; nota: string; intento?: string };
export const sinBorrador: Borrador = { renglones: [], nota: "" };

type Props = {
  mesa: number;
  cuenta: PedidoPanel[];
  tienda: Tienda;
  ahora: number;
  borrador: Borrador;
  alCambiar: (b: Borrador) => void;
  /** Lo que ya habían pedido y se está corrigiendo. */
  corrigiendo?: PedidoPanel;
  corregir: (p?: PedidoPanel) => void;
  alGuardar: (p: PedidoPanel) => void;
  /** Se fue el internet antes de la respuesta: quizá sí se guardó. */
  alPerderse: (intento: string) => void;
  alCobrar: (cobro: Cobro) => Promise<void>;
  /** A otra mesa: toda la cuenta o, si se dice cuál, un solo pedido. */
  pasar: (p?: PedidoPanel) => void;
  quitar: (p: PedidoPanel) => void;
  alSalir: () => void;
};

/** La cuenta de una mesa: de un lado el menú, del otro lo que llevan. Lo que se toca se suma, y cuando no falta mandar nada, se cobra. */
export function Mesa({ mesa, cuenta, tienda, ahora, borrador, alCambiar, corrigiendo, corregir, alGuardar, alPerderse, alCobrar, pasar, quitar, alSalir }: Props) {
  const tarjeta = useRef<HTMLFormElement>(null);
  const [arreglo, setArreglo] = useState<Borrador>({ renglones: corrigiendo?.renglones ?? [], nota: corrigiendo?.nota ?? "", intento: corrigiendo?.intento });
  const [falla, setFalla] = useState("");
  const [cobrando, setCobrando] = useState(false);
  const [guardando, guardar] = useTransition();

  const hoy = new Date(ahora);
  const actual = corrigiendo ? arreglo : borrador;
  const poner = (cambios: Partial<Borrador>) => {
    if (guardando) return;
    setFalla("");
    const nuevo = { ...actual, ...cambios };
    // Al vaciarlo se empieza otro: si el de antes sí había llegado, se queda en la cuenta.
    if (!corrigiendo && !nuevo.renglones.length) nuevo.intento = undefined;
    (corrigiendo ? setArreglo : alCambiar)(nuevo);
  };
  const { renglones, nota } = actual;
  const { cambiar, dicho } = useSumar(renglones, (r) => poner({ renglones: r }), corrigiendo);

  /** Lo que ya está en la cuenta, sin lo que se está cambiando aquí. */
  const pedidos = cuenta.filter((p) => p.intento !== actual.intento);
  const total = totalDeCuenta(pedidos) + totalDe(renglones);
  const aMedias = Boolean(corrigiendo) || renglones.length > 0;
  const enCocina = vaALaCocina(renglones);
  const desde = cuenta.length ? llegaron(cuenta, ahora) : null;

  /** "7:40 p.m." o, si se quedó abierta desde otro día, "ayer a las 7:40 p.m." */
  const cuando = (p: PedidoPanel) => {
    const f = new Date(p.creadoEn);
    return diaDe(f, hoy) === "hoy" ? horaDe(f) : cuandoEs(f, hoy);
  };

  const mandar = (e: React.FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    const intento = actual.intento ?? crypto.randomUUID();
    const registro = {
      // Se conserva al reintentar: si el primero sí llegó, el servidor actualiza ese en lugar de duplicarlo.
      intento,
      renglones: renglones.map(({ clave, cantidad }) => ({ clave, cantidad })),
      subtotal: totalDe(renglones),
      entrega: "aqui",
      mesa,
      para: corrigiendo?.para,
      minutos: tienda.minutos,
      // Unos refrescos se sirven y ya: no hace falta que pasen por la cocina.
      entregado: !corrigiendo && !enCocina,
      nombre: corrigiendo?.nombre,
      pago: corrigiendo?.pago ?? "efectivo",
      nota,
    };
    const { errores } = revisarRegistro(registro, hoy, corrigiendo);
    if (errores) return setFalla(Object.values(errores)[0]);
    poner({ intento });

    guardar(async () => {
      try {
        const r = await api<{ pedido: PedidoPanel }>(corrigiendo ? `panel/pedidos/${corrigiendo.numero}` : "panel/pedidos", corrigiendo ? "PUT" : "POST", registro);
        alGuardar(r.pedido);
      } catch (e) {
        setFalla(alFallar(e));
        if (!corrigiendo && e instanceof ErrorDeApi && e.estado === 0) alPerderse(intento);
      }
    });
  };

  const alBoton = () => {
    if (guardando) return "Guardando…";
    if (corrigiendo) return "Guardar cambios";
    return enCocina || !aMedias ? "Mandar a la cocina" : "Agregar a la cuenta";
  };

  return (
    <div className="registrar" data-mesa={mesa}>
      <div className="registrar-menu">
        <Teclas titulo={`Mesa ${mesa}`} renglones={renglones} cambiar={cambiar}>
          <button type="button" className="boton-texto" onClick={alSalir}>
            Todas las mesas
          </button>
        </Teclas>
        {total > 0 && (
          <button type="button" className="registrar-barra" onClick={() => tarjeta.current?.scrollIntoView()}>
            <span>Cuenta de la mesa {mesa}</span>
            <strong>{pesos(total)}</strong>
          </button>
        )}
      </div>

      <form ref={tarjeta} className="comanda registrar-cuenta" data-va={comoVa(cuenta)} aria-label={`Cuenta de la mesa ${mesa}`} noValidate onKeyDown={soloCerrarTeclado} onSubmit={mandar}>
        <header className="registrar-banda mesa-banda">
          <p>
            <strong>{desde ? nombreDeVa[comoVa(cuenta)] : "Cuenta nueva"}</strong>
            {desde && <span>{diaDe(desde, hoy) !== "hoy" ? `Abierta desde ${cuandoEs(desde, hoy)}` : ahora - desde.getTime() < MINUTO ? "Acaban de llegar" : `Llegaron hace ${rato(ahora - desde.getTime())}`}</span>}
          </p>
          {(desde || aMedias) && !corrigiendo && (
            <button type="button" className="boton-texto" onClick={() => pasar()}>
              Cambiar de mesa
            </button>
          )}
        </header>

        <div className="comanda-cuerpo">
          {corrigiendo && (
            <div>
              <h3>Corriges lo de {cuandoEs(new Date(corrigiendo.creadoEn), hoy)}</h3>
              {(corrigiendo.estado === "listo" || corrigiendo.estado === "entregado") && <p className="mesa-ojo">Esto ya salió: aquí solo cambia la cuenta. Si quieren algo más, déjalo como estaba y agrégalo.</p>}
            </div>
          )}
          {renglones.length > 0 && <Lista renglones={renglones} cambiar={cambiar} />}
          {!renglones.length && (corrigiendo || !desde) && <p className="registrar-nada">Toca lo que piden y se va sumando aquí.</p>}
          {(enCocina || nota) && <Campo nombre="nota" etiqueta="Nota para la cocina" placeholder="Opcional" value={nota} onChange={(e) => poner({ nota: e.target.value })} maxLength={280} />}

          {pedidos.length > 0 && (
            <div className="mesa-pedidos">
              {aMedias && <h3>{corrigiendo ? "Lo demás de su cuenta" : "Ya habían pedido"}</h3>}
              <ul>
                {pedidos.map((p) => (
                  <li key={p.numero}>
                    <div>
                      <p>
                        <strong>{cuando(p)}</strong> {p.nombre !== sinNombre && `${p.nombre}, `}
                        {p.nombre === sinNombre ? nombreDeEstado[p.estado] : nombreDeEstado[p.estado].toLowerCase()}
                      </p>
                      {!aMedias && sePuedeCorregir(p) && (
                        <button type="button" className="boton-texto" aria-label={`Corregir lo de ${cuando(p)}`} onClick={() => corregir(p)}>
                          Corregir
                        </button>
                      )}
                    </div>
                    <ul>
                      {p.renglones.map((r) => (
                        <li key={r.clave}>
                          <span>{r.cantidad}</span>
                          <span>{r.nombre}</span>
                          <span>{pesos(r.precio * r.cantidad)}</span>
                        </li>
                      ))}
                    </ul>
                    {/* Lo que pidió un cliente en la página no se corrige: él ya vio su total. */}
                    {!aMedias && !sePuedeCorregir(p) && <Mover pedido={p} pasar={pasar} quitar={quitar} />}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <footer>
          <p className="registrar-total">
            <span>{aMedias && pedidos.length ? "Total con esto" : "Total"}</span>
            <strong>{pesos(total)}</strong>
          </p>
          <p className="falla" role="alert">
            {falla}
          </p>
          {aMedias || !desde ? (
            <button type="submit" className="boton" aria-disabled={guardando}>
              {alBoton()}
            </button>
          ) : (
            <button type="button" className="boton" aria-disabled={guardando} onClick={() => !guardando && setCobrando(true)}>
              {guardando ? "Cobrando…" : "Cobrar"}
            </button>
          )}
          {corrigiendo && (
            <div>
              <button type="button" className="boton-texto" onClick={() => corregir()}>
                Dejarlo como estaba
              </button>
              <Mover pedido={corrigiendo} pasar={pasar} quitar={quitar} />
            </div>
          )}
        </footer>
      </form>
      <span className="solo-lector" aria-live="polite">
        {dicho}
      </span>
      {cobrando && cuenta.length > 0 && (
        <Cobrar mesa={mesa} cuenta={cuenta} alCerrar={() => setCobrando(false)} alCobrar={(cobro) => guardar(() => alCobrar(cobro))} />
      )}
    </div>
  );
}

function Mover({ pedido, pasar, quitar }: { pedido: PedidoPanel } & Pick<Props, "pasar" | "quitar">) {
  return (
    <>
      <button type="button" className="boton-texto" onClick={() => pasar(pedido)}>
        Es de otra mesa
      </button>
      <button type="button" className="boton-texto" onClick={() => quitar(pedido)}>
        Quitarlo
      </button>
    </>
  );
}
