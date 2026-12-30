"use client";

import { useEffect, useRef, useState } from "react";
import { motivos, motivosPropios, porCobrar, type PedidoPanel } from "@/lib/estados";
import { Icono } from "../Iconos";

/** Pregunta el motivo antes de cancelar. Si el pedido llegó por la página, el cliente lo lee tal cual y aquí se avisa. */
export function CancelarPedido({ pedido, alCerrar, alCancelar }: { pedido: PedidoPanel; alCerrar: () => void; alCancelar: (motivo: string) => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [elegido, setElegido] = useState<string>("");
  const [otro, setOtro] = useState("");
  useEffect(() => dialogo.current?.showModal(), []);

  const propio = pedido.origen === "panel";
  const lista = Object.entries(propio ? motivosPropios : motivos).filter(([id]) => id !== "zona" || pedido.entrega === "domicilio");
  const motivo = (elegido === "otro" ? otro : elegido).trim().replace(/\.+$/, "");

  return (
    <dialog ref={dialogo} className="aviso" aria-labelledby="t-motivo" onClose={alCerrar} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
      <form
        method="dialog"
        onSubmit={(e) => {
          if (!motivo) return e.preventDefault();
          alCancelar(motivo);
        }}
      >
        <header>
          <h2 id="t-motivo">{!propio ? "¿Por qué no se puede?" : porCobrar(pedido) ? "¿Por qué se quita?" : "¿Por qué se cancela?"}</h2>
          <button type="button" className="hoja-cerrar" aria-label="Cerrar" onClick={() => dialogo.current?.close()}>
            <Icono de="cerrar" />
          </button>
        </header>
        {!propio && <p>{pedido.nombre} va a leer esto en su pedido.</p>}
        <fieldset className="motivos">
          <legend className="solo-lector">Motivo</legend>
          {lista.map(([id, texto]) => (
            <label key={id}>
              <input type="radio" name="motivo" checked={elegido === texto} onChange={() => setElegido(texto)} />
              <span>{texto}</span>
            </label>
          ))}
          <label>
            <input type="radio" name="motivo" checked={elegido === "otro"} onChange={() => setElegido("otro")} />
            <span>Otro motivo</span>
          </label>
        </fieldset>
        {elegido === "otro" && (
          <div className="campo">
            <label htmlFor="otro-motivo">{propio ? "¿Qué pasó?" : "¿Qué le decimos?"}</label>
            <input id="otro-motivo" value={otro} maxLength={160} autoFocus onChange={(e) => setOtro(e.target.value)} />
          </div>
        )}
        <button type="submit" className="boton" disabled={!motivo}>
          {porCobrar(pedido) ? `Quitar de la mesa ${pedido.mesa}` : `Cancelar el pedido ${pedido.numero}`}
        </button>
        <button type="button" className="boton-texto" onClick={() => dialogo.current?.close()}>
          No, dejarlo como está
        </button>
      </form>
    </dialog>
  );
}
