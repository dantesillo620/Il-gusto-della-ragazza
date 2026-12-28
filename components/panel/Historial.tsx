"use client";

import { useEffect, useState } from "react";
import { nombreDeEntrega } from "@/lib/carta";
import { api } from "@/lib/cliente";
import { formasDePago, pesos } from "@/lib/datos";
import { alHacer, nombreDeEstado, totalConEnvio, type PedidoPanel } from "@/lib/estados";
import { claveDeDia, diaDe, horaDe, momento } from "@/lib/horario";
import { Icono } from "../Iconos";
import { Entregar, Renglones } from "./Comanda";
import { alFallar } from "./Panel";

const mediodia = (dia: string) => new Date(`${dia}T12:00:00-06:00`);
const suma = (l: PedidoPanel[]) => l.reduce((n, p) => n + totalConEnvio(p), 0);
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
  const entregados = pedidos?.filter((p) => p.estado === "entregado") ?? [];
  const deLaPagina = entregados.filter((p) => p.origen === "pagina").length;
  const cancelados = pedidos?.filter((p) => p.estado === "cancelado").length ?? 0;
  const porPago = formasDePago.map((f) => ({ ...f, total: suma(entregados.filter((p) => p.pago === f.id)) })).filter((f) => f.total);
  const titulo = diaDe(mediodia(dia), new Date(ahora)).replace(/^el /, "");

  const regresar = async (p: PedidoPanel) => {
    try {
      const r = await api<{ pedido: PedidoPanel }>(`panel/pedidos/${p.numero}`, "POST", { accion: "regresar", desde: p.estado });
      setDatos((d) => d && { ...d, pedidos: d.pedidos.map((x) => (x.numero === p.numero ? r.pedido : x)) });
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
      {pedidos && (
        <>
          <div className="historial-total">
            <p>
              <strong>{pesos(suma(entregados))}</strong>
              <span>
                {entregados.length} {entregados.length === 1 ? "pedido entregado" : "pedidos entregados"}
                {cancelados > 0 && ` y ${cancelados} ${cancelados === 1 ? "cancelado" : "cancelados"}`}
                {deLaPagina > 0 && deLaPagina < entregados.length && `. ${deLaPagina} ${deLaPagina === 1 ? "llegó" : "llegaron"} por la página`}
              </span>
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
          {pedidos.length === 0 && <p className="historial-nada">Ese día no hubo pedidos.</p>}
          <ul className="historial-lista">
            {pedidos.map((p) => (
              <li key={p.numero}>
                <details>
                  <summary>
                    <span className="historial-hora">{horaDe(new Date(p.para ?? p.creadoEn))}</span>
                    <span className="historial-quien">
                      <strong>{p.nombre}</strong>
                      <span>
                        {p.numero}, {nombreDeEntrega(p.entrega).toLowerCase()}
                      </span>
                    </span>
                    {p.estado !== "entregado" && (
                      <span className="historial-estado" data-estado={p.estado}>
                        {nombreDeEstado[p.estado]}
                      </span>
                    )}
                    <span className="historial-pesos">{pesos(totalConEnvio(p))}</span>
                  </summary>
                  <div>
                    {p.canceladoPor && (
                      <p>
                        {quien[p.canceladoPor]}
                        {p.motivo && `: ${p.motivo.charAt(0).toLowerCase()}${p.motivo.slice(1)}`}.
                      </p>
                    )}
                    <Renglones pedido={p} />
                    {p.nota && <p className="comanda-nota">{p.nota}</p>}
                    <Entregar pedido={p} />
                    {p.estado === "entregado" && alHacer("regresar", p) && (
                      <button type="button" className="boton-texto" onClick={() => regresar(p)}>
                        Todavía no se entrega, regresarlo
                      </button>
                    )}
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
