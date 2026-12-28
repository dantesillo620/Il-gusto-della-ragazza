"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAhora } from "@/lib/ahora";
import { pesos } from "@/lib/datos";
import { diaDe, estadoEn, horaDe, MINUTO } from "@/lib/horario";
import { cambiar, usePedido, vaciar } from "@/lib/pedido";
import { seguir, useSeguimiento } from "@/lib/seguimiento";
import { disponibilidad } from "@/lib/tienda";
import { DatosDelPedido, type Enviado } from "./DatosDelPedido";
import { Icono } from "./Iconos";
import { Llamar, SinPedidos } from "./SinPedidos";
import { useTienda } from "./Tienda";

export function Pedido() {
  const { lista, piezas, total } = usePedido();
  const { tienda, refrescar } = useTienda();
  const seguimiento = useSeguimiento();
  const router = useRouter();
  const hoja = useRef<HTMLDialogElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const [paso, setPaso] = useState<"lista" | "datos">("lista");
  const [llenando, setLlenando] = useState(false);
  const [nota, setNota] = useState("");
  const [enviado, setEnviado] = useState<Enviado | null>(null);
  const enDatos = paso === "datos" && lista.length > 0;

  // Al irse a otra página, la hoja no puede quedarse abierta bloqueando la siguiente.
  useEffect(() => {
    const d = hoja.current;
    return () => d?.close();
  }, []);

  const irA = (p: typeof paso) => {
    setPaso(p);
    if (p === "datos") setLlenando(true);
    hoja.current?.scrollTo(0, 0);
    requestAnimationFrame(() => titulo.current?.focus({ preventScroll: true }));
  };

  const alEnviar = (pedido: Enviado) => {
    seguir(pedido);
    vaciar();
    setNota("");
    setLlenando(false);
    setEnviado(pedido);
    router.push(`/pedido/${pedido.codigo}`);
  };

  return (
    <>
      <div className="barra">
        {seguimiento && (
          <Link href={`/pedido/${seguimiento.codigo}`} className="barra-seguir" data-sola={!piezas || undefined}>
            Ver mi pedido {seguimiento.numero}
          </Link>
        )}
        <button
          type="button"
          className="barra-pedido"
          data-visible={piezas > 0 || undefined}
          onClick={() => {
            setPaso("lista");
            setEnviado(null);
            hoja.current?.showModal();
            refrescar();
          }}
          tabIndex={piezas ? undefined : -1}
          aria-hidden={!piezas || undefined}
        >
          <span>Ver pedido</span>
          <span className="barra-total">
            {piezas} por {pesos(total)}
          </span>
        </button>
      </div>

      <dialog ref={hoja} className="hoja" aria-labelledby="titulo-pedido" onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
        <div className="hoja-dentro">
          <header>
            {enDatos && (
              <button type="button" className="hoja-volver" onClick={() => irA("lista")} aria-label="Volver a tu pedido">
                <Icono de="regresar" />
              </button>
            )}
            <h2 id="titulo-pedido" ref={titulo} tabIndex={-1}>
              {enviado ? "Pedido enviado" : enDatos ? "Tus datos" : "Tu pedido"}
            </h2>
            <button type="button" className="hoja-cerrar" onClick={() => hoja.current?.close()} aria-label="Cerrar pedido">
              <Icono de="cerrar" />
            </button>
          </header>

          {enviado ? (
            <div className="hoja-vacia" role="status">
              <p>Es el número {enviado.numero}. Te llevamos a la página donde vas a ver cómo va.</p>
              <Link href={`/pedido/${enviado.codigo}`} className="boton">
                Ver cómo va
              </Link>
            </div>
          ) : lista.length === 0 ? (
            <div className="hoja-vacia">
              <p>Todavía no agregas nada.</p>
              <button type="button" className="boton" onClick={() => hoja.current?.close()}>
                Volver al menú
              </button>
            </div>
          ) : (
            <>
              <div hidden={enDatos}>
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
                          <Icono de="menos" />
                        </button>
                        <output>{r.cantidad}</output>
                        <button type="button" className="cantidad-mas" onClick={() => cambiar(r.clave, 1)} aria-label={`Agregar otra ${r.nombre}`}>
                          <Icono de="mas" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>

                {tienda.lista && (
                  <label className="campo">
                    <span>Nota para la cocina (opcional)</span>
                    <textarea rows={2} maxLength={280} value={nota} onChange={(e) => setNota(e.target.value)} />
                  </label>
                )}

                <footer>
                  <p className="hoja-total">
                    <span>Total</span>
                    <strong>{pesos(total)}</strong>
                  </p>
                  <Continuar alContinuar={() => irA("datos")} />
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
              </div>
              {llenando && <DatosDelPedido oculto={!enDatos} nota={nota} alEnviar={alEnviar} />}
            </>
          )}
        </div>
      </dialog>
    </>
  );
}

/** Sigue a los datos o, si no se están recibiendo pedidos en línea, explica por qué y ofrece llamar. */
function Continuar({ alContinuar }: { alContinuar: () => void }) {
  const { tienda } = useTienda();
  const ms = useAhora(MINUTO);
  if (!ms) return null;
  const ahora = new Date(ms);
  const d = disponibilidad(tienda, ahora);
  if (!d.recibe) return <SinPedidos motivo={d.motivo} />;
  return (
    <>
      {!d.inmediato && (
        <p className="hoja-ayuda">
          {estadoEn(tienda, ahora).texto.replace(/\.$/, "")}. Puedes dejarlo pedido desde ahora para {diaDe(d.horas[0], ahora)}, a partir de las {horaDe(d.horas[0])}
        </p>
      )}
      <button type="button" className="boton" onClick={alContinuar}>
        Continuar
      </button>
      <Llamar className="boton-texto" />
    </>
  );
}
