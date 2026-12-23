"use client";

import { useRef, useState } from "react";
import { negocio, pesos } from "@/lib/datos";
import { cambiar, enlaceWhatsApp, entregas, mensajeDePedido, usePedido, vaciar, type Entrega } from "@/lib/pedido";
import { useEstado } from "./Estado";

export function Pedido() {
  const { lista, piezas, total } = usePedido();
  const estado = useEstado();
  const hoja = useRef<HTMLDialogElement>(null);
  const [entrega, setEntrega] = useState<Entrega>("llevar");
  const [nota, setNota] = useState("");

  return (
    <>
      <div className="barra" data-visible={piezas > 0 || undefined}>
        <button type="button" onClick={() => hoja.current?.showModal()} tabIndex={piezas ? undefined : -1} aria-hidden={!piezas || undefined}>
          <span>Ver pedido</span>
          <span className="barra-total">
            {piezas} por {pesos(total)}
          </span>
        </button>
      </div>

      <dialog
        ref={hoja}
        className="hoja"
        aria-labelledby="titulo-pedido"
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      >
        <div className="hoja-dentro">
          <header>
            <h2 id="titulo-pedido">Tu pedido</h2>
            <button type="button" className="hoja-cerrar" onClick={() => hoja.current?.close()} aria-label="Cerrar pedido">
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d="M4 4l12 12M16 4L4 16" />
              </svg>
            </button>
          </header>

          {lista.length === 0 ? (
            <div className="hoja-vacia">
              <p>Todavía no agregas nada.</p>
              <button type="button" className="boton" onClick={() => hoja.current?.close()}>
                Volver al menú
              </button>
            </div>
          ) : (
            <>
              <ul className="hoja-lista">
                {lista.map((r) => (
                  <li key={r.clave}>
                    <div>
                      <h3>{r.nombre}</h3>
                      {r.detalle && <p>{r.detalle}</p>}
                    </div>
                    <p className="hoja-precio">{pesos(r.precio * r.cantidad)}</p>
                    <div className="cantidad" data-con>
                      <button type="button" onClick={() => cambiar(r.clave, -1)} aria-label={`Quitar una ${r.nombre}`}>
                        <svg viewBox="0 0 20 20" aria-hidden="true">
                          <path d="M4 10h12" />
                        </svg>
                      </button>
                      <output>{r.cantidad}</output>
                      <button type="button" className="cantidad-mas" onClick={() => cambiar(r.clave, 1)} aria-label={`Agregar otra ${r.nombre}`}>
                        <svg viewBox="0 0 20 20" aria-hidden="true">
                          <path d="M4 10h12M10 4v12" />
                        </svg>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              <fieldset className="hoja-entrega">
                <legend>¿Cómo la quieres?</legend>
                {entregas.map((e) => (
                  <label key={e.id}>
                    <input type="radio" name="entrega" value={e.id} checked={entrega === e.id} onChange={() => setEntrega(e.id)} />
                    <span>{e.nombre}</span>
                  </label>
                ))}
              </fieldset>
              {entrega === "domicilio" && (
                <p className="hoja-ayuda">Manda tu ubicación en el chat. Ahí te confirman si llegan y cuánto cuesta el envío.</p>
              )}

              <label className="hoja-nota">
                <span>Nota para la cocina (opcional)</span>
                <textarea rows={2} maxLength={280} value={nota} onChange={(e) => setNota(e.target.value)} />
              </label>

              <footer>
                <p className="hoja-total">
                  <span>Total según el menú</span>
                  <strong>{pesos(total)}</strong>
                </p>
                {estado && !estado.abierto && <p className="hoja-ayuda">{estado.texto.replace(/\.$/, "")}. Puedes mandar tu pedido desde ahora.</p>}
                <a className="boton" href={enlaceWhatsApp(mensajeDePedido(lista, entrega, nota))} target="_blank" rel="noopener">
                  Enviar por WhatsApp
                </a>
                <a className="boton-texto" href={`tel:${negocio.telefonoEnlace}`}>
                  Pedir por teléfono: {negocio.telefono}
                </a>
                <p className="hoja-ayuda">El pedido queda en firme cuando la pizzería te lo confirme.</p>
                <button
                  type="button"
                  className="boton-texto hoja-vaciar"
                  onClick={() => {
                    vaciar();
                    setNota("");
                  }}
                >
                  Vaciar pedido
                </button>
              </footer>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
