"use client";

import { useEffect, useState } from "react";
import { nombreDeEntrega } from "@/lib/carta";
import { api } from "@/lib/cliente";
import { formasDePago, pesos } from "@/lib/datos";
import { alHacer, nombreDeEstado, type PedidoPanel } from "@/lib/estados";
import { claveDeDia, diaDe, horaDe, laHora, momento } from "@/lib/horario";
import { horaDeVenta, quienEs, ventasDe, type Venta } from "@/lib/mesas";
import { Icono } from "../Iconos";
import { Entregar, Renglones } from "./Comanda";
import { alFallar } from "./Panel";

const mediodia = (dia: string) => new Date(`${dia}T12:00:00-06:00`);
const suma = (l: Venta[]) => l.reduce((n, v) => n + v.total, 0);
const quien = { negocio: "Lo cancelaron ustedes", cliente: "Lo canceló el cliente", sistema: "Nadie lo contestó" };

export function Historial({ ahora, alRegresar }: { ahora: number; alRegresar: () => Promise<void> }) {
  const hoy = claveDeDia(new Date(ahora));
  const [dia, setDia] = useState(hoy);
  const [datos, setDatos] = useState<{ dia: string; pedidos: PedidoPanel[] } | null>(null);
  const [falla, setFalla] = useState("");

  useEffect(() => {
    let vigente = true;
    api<{ pedidos: PedidoPanel[] }>(`panel/pedidos?dia=${dia}`).then(
      (r) => {
        if (!vigente) return;
        setDatos({ dia, pedidos: r.pedidos });
        setFalla("");
      },
      (e) => vigente && setFalla(alFallar(e)),
    );
    return () => {
      vigente = false;
    };
  }, [dia]);

  const mover = (dias: number) => setDia(claveDeDia(momento(mediodia(dia), dias, 12 * 60)));
  const pedidos = datos?.dia === dia ? datos.pedidos : null;
  const ventas = pedidos && ventasDe(pedidos);
  const hechas = ventas?.filter((v) => v.hecha) ?? [];
  const deben = ventas?.filter((v) => v.mesa && !v.hecha) ?? [];
  const canceladas = ventas?.filter((v) => v.pedidos[0].estado === "cancelado").length ?? 0;
  const deLaPagina = hechas.filter((v) => v.pedidos.some((p) => p.origen === "pagina")).length;
  const porPago = formasDePago.map((f) => ({ ...f, total: suma(hechas.filter((v) => v.pedidos[0].pago === f.id)) })).filter((f) => f.total);
  const titulo = diaDe(mediodia(dia), new Date(ahora)).replace(/^el /, "");

  /** Vuelve a abrir lo que se dio por terminado sin estarlo. */
  const regresar = async ({ mesa, pedidos: suyos }: Venta) => {
    try {
      const { pedidos } = mesa
        ? await api<{ pedidos: PedidoPanel[] }>("panel/mesas", "POST", { accion: "deshacer", mesa, pedidos: suyos.map((p) => p.numero) })
        : { pedidos: [(await api<{ pedido: PedidoPanel }>(`panel/pedidos/${suyos[0].numero}`, "POST", { accion: "regresar", desde: suyos[0].estado })).pedido] };
      setDatos((d) => d && { ...d, pedidos: d.pedidos.map((x) => pedidos.find((p) => p.numero === x.numero) ?? x) });
      setFalla("");
      await alRegresar();
    } catch (e) {
      setFalla(alFallar(e));
    }
  };

  return (
    <section className="historial" aria-labelledby="t-historial">
      <header>
        <h2 id="t-historial">{titulo.charAt(0).toUpperCase() + titulo.slice(1)}</h2>
        <div className="historial-dias">
          <button type="button" aria-label="Día anterior" onClick={() => mover(-1)}>
            <Icono de="regresar" />
          </button>
          <input type="date" aria-label="Escoger día" value={dia} max={hoy} onChange={(e) => e.target.value && setDia(e.target.value)} />
          <button type="button" aria-label="Día siguiente" disabled={dia >= hoy} onClick={() => mover(1)}>
            <Icono de="avanzar" />
          </button>
        </div>
      </header>

      {falla && (
        <p className="falla" role="alert">
          {falla}
        </p>
      )}
      {!pedidos && !falla && <p className="historial-nada">Buscando los pedidos…</p>}
      {ventas && (
        <>
          <div className="historial-total">
            <p>
              <strong>{pesos(suma(hechas))}</strong>
              <span>
                {hechas.length} {hechas.length === 1 ? "venta" : "ventas"}
                {canceladas > 0 && ` y ${canceladas} ${canceladas === 1 ? "cancelada" : "canceladas"}`}
                {deLaPagina > 0 && deLaPagina < hechas.length && `. ${deLaPagina} ${deLaPagina === 1 ? "llegó" : "llegaron"} por la página`}
              </span>
              {deben.length > 0 && (
                <span>
                  Falta cobrar {pesos(suma(deben))} de {deben.length === 1 ? `la mesa ${deben[0].mesa}` : `${deben.length} mesas`}
                </span>
              )}
            </p>
            {porPago.length > 1 && (
              <ul>
                {porPago.map((f) => (
                  <li key={f.id}>
                    {f.nombre} {pesos(f.total)}
                  </li>
                ))}
              </ul>
            )}
          </div>
          {ventas.length === 0 && <p className="historial-nada">Ese día no hubo pedidos.</p>}
          <ul className="historial-lista">
            {ventas.map((v) => (
              <li key={v.pedidos[0].numero}>
                <UnaVenta venta={v} regresar={() => regresar(v)} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

/** Un pedido suelto o toda la cuenta de una mesa. */
function UnaVenta({ venta, regresar }: { venta: Venta; regresar: () => void }) {
  const { mesa, pedidos, total, hecha } = venta;
  const [p] = pedidos;
  const varios = pedidos.length > 1;
  return (
    <details>
      <summary>
        <span className="historial-hora">{horaDe(new Date(horaDeVenta(venta)))}</span>
        <span className="historial-quien">
          <strong>{quienEs(p)}</strong>
          <span>
            {varios ? `Pidieron ${pedidos.length} veces` : p.numero}, {nombreDeEntrega(p.entrega).toLowerCase()}
          </span>
        </span>
        {!hecha && (
          <span className="historial-estado" data-estado={p.estado}>
            {mesa ? "Por cobrar" : nombreDeEstado[p.estado]}
          </span>
        )}
        <span className="historial-pesos">{pesos(total)}</span>
      </summary>
      <div>
        {p.canceladoPor && (
          <p>
            {quien[p.canceladoPor]}
            {p.motivo && `: ${p.motivo.charAt(0).toLowerCase()}${p.motivo.slice(1)}`}.
          </p>
        )}
        {pedidos.map((x) => (
          <div key={x.numero}>
            {varios && <h3>{horaDe(new Date(x.creadoEn))}</h3>}
            <Renglones pedido={x} />
            {x.nota && <p className="comanda-nota">{x.nota}</p>}
          </div>
        ))}
        {mesa ? (
          p.cobradoEn && (
            <p>
              Pagaron a {laHora(new Date(p.cobradoEn))}: {formasDePago.find((f) => f.id === p.pago)?.nombre.toLowerCase()}.
            </p>
          )
        ) : (
          <Entregar pedido={p} />
        )}
        {hecha && (mesa || alHacer("regresar", p)) && (
          <button type="button" className="boton-texto" onClick={regresar}>
            {mesa ? "Todavía no pagan, regresarla" : "Todavía no se entrega, regresarlo"}
          </button>
        )}
      </div>
    </details>
  );
}
