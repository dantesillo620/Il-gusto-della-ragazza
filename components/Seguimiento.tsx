"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useReloj } from "@/lib/ahora";
import { activarAvisos, permiso, useSoporte } from "@/lib/avisos";
import { ingredientesDe, nombreDeEntrega } from "@/lib/carta";
import { api, ErrorDeApi, mensajeDe } from "@/lib/cliente";
import { formasDePago, negocio, pesos } from "@/lib/datos";
import { clientePuedeCancelar, terminado, totalConEnvio, type EstadoPedido, type PedidoCliente } from "@/lib/estados";
import { diaDe, estadoEn, horaDe, laHora, MINUTO } from "@/lib/horario";
import { cambiar } from "@/lib/pedido";
import { dejarDeSeguir, seguir } from "@/lib/seguimiento";
import { useSondeo } from "@/lib/sondeo";
import type { Tienda } from "@/lib/tienda";
import { PizzaDibujada } from "./Pizza";
import { Llamar } from "./SinPedidos";

/** Cada cuánto preguntar cómo va. Un pedido para dentro de varias horas no necesita estar preguntando. */
function cadencia(p: PedidoCliente, ahora: number) {
  if (terminado(p.estado)) return null;
  if (p.estado === "aceptado") return Date.parse(p.para!) - ahora > 120 * MINUTO ? 10 * MINUTO : MINUTO;
  return p.estado === "nuevo" && ahora - Date.parse(p.creadoEn) > 30 * MINUTO ? MINUTO : 8_000;
}

function relato(p: PedidoCliente, tienda: Tienda, ahora: number): { titulo: string; texto: string } {
  const domicilio = p.entrega === "domicilio";
  const hora = p.listaA ? laHora(new Date(p.listaA)) : "";
  const total = pesos(totalConEnvio(p));
  // Al aceptar se confirma el costo del envío: se dice aquí para que no sea sorpresa en la puerta.
  const cobro = p.envio ? `Son ${total} con el envío.` : `Son ${total}.`;
  switch (p.estado) {
    case "nuevo": {
      const e = estadoEn(tienda, new Date(ahora));
      return {
        titulo: "Tu pedido ya nos llegó",
        texto: e.abierto ? "Aquí mismo verás cuando lo aceptemos y a qué hora estará." : `Te contestamos en cuanto abramos${e.abre ? `, ${e.abre}` : "."}`,
      };
    }
    case "aceptado":
      return {
        titulo: `${domicilio ? "Te llega" : "Listo"} a ${hora}`,
        texto: `Lo aceptamos. ${domicilio ? "Te lo llevamos" : "Te esperamos"} ${diaDe(new Date(p.para!), new Date(ahora))} a esa hora. ${domicilio ? cobro : ""}`,
      };
    case "preparando":
      return {
        titulo: `${domicilio ? "Te llega" : "Listo"} a ${hora}`,
        texto:
          ahora > Date.parse(p.listaA!) + 5 * MINUTO
            ? "Vamos un poco retrasados, pero ya lo estamos preparando."
            : { llevar: "Ya lo estamos preparando. A esa hora puedes pasar por él.", aqui: "Ya lo estamos preparando. Te esperamos.", domicilio: `Ya lo estamos preparando. ${cobro}` }[p.entrega],
      };
    case "listo":
      return domicilio
        ? { titulo: "Ya salió del horno", texto: "En un momento va para allá." }
        : { titulo: "Está listo", texto: `Te esperamos en ${negocio.direccion}.` };
    case "en_camino":
      return { titulo: "Va en camino", texto: `${cobro} ${p.pagaCon && p.pagaCon > totalConEnvio(p) ? `Te llevan cambio de ${pesos(p.pagaCon)}.` : ""}` };
    case "entregado":
      return { titulo: "Buen provecho", texto: "Gracias por pedir con nosotros." };
    case "cancelado":
      if (p.canceladoPor === "cliente") return { titulo: "Cancelaste tu pedido", texto: "No hay nada que pagar." };
      if (p.canceladoPor === "sistema") return { titulo: "No alcanzamos a contestarte", texto: "Perdón. Llámanos y tomamos tu pedido por teléfono." };
      return { titulo: "No pudimos tomar tu pedido", texto: `${p.motivo}. No hay nada que pagar.` };
  }
}

function pasosDe(p: PedidoCliente): { nombre: string; hora: string | null }[] {
  if (p.estado === "cancelado")
    return [
      { nombre: "Recibido", hora: p.creadoEn },
      { nombre: "Cancelado", hora: p.terminadoEn },
    ];
  return [
    { nombre: "Recibido", hora: p.creadoEn },
    { nombre: "Aceptado", hora: p.aceptadoEn },
    { nombre: "Listo", hora: p.listoEn },
    ...(p.entrega === "domicilio" ? [{ nombre: "En camino", hora: p.enCaminoEn }] : []),
    { nombre: "Entregado", hora: p.terminadoEn },
  ];
}

const conIngredientes: EstadoPedido[] = ["preparando", "listo", "en_camino", "entregado"];

export function Seguimiento({ inicial, servidor, tienda, llave }: { inicial: PedidoCliente; servidor: number; tienda: Tienda; llave: string }) {
  const [pedido, setPedido] = useState(inicial);
  const [sinConexion, setSinConexion] = useState(false);
  const [ahora, ajustarReloj] = useReloj(servidor);
  const { codigo, numero, estado, para } = pedido;
  const fin = terminado(estado);

  useSondeo(async () => {
    try {
      const r = await api<{ pedido: PedidoCliente; ahora: number }>(`pedidos/${codigo}`);
      setPedido(r.pedido);
      ajustarReloj(r.ahora);
      setSinConexion(false);
    } catch (e) {
      setSinConexion(e instanceof ErrorDeApi && e.estado === 0);
    }
  }, cadencia(pedido, ahora));

  // La portada ofrece volver a este pedido mientras siga en curso.
  useEffect(() => {
    if (fin) dejarDeSeguir(codigo);
    else seguir({ codigo, numero, para });
  }, [fin, codigo, numero, para]);

  const { titulo, texto } = relato(pedido, tienda, ahora);
  const pizza = pedido.renglones.map((r) => ingredientesDe(r.clave)).find(Boolean);
  const minutos = Math.floor((ahora - Date.parse(pedido.creadoEn)) / MINUTO);
  const tardan = estado === "nuevo" && minutos >= 5 && estadoEn(tienda, new Date(ahora)).abierto;
  const pasos = pasosDe(pedido);
  const actual = pasos.findLastIndex((p) => p.hora);

  return (
    <>
      <section className="seg-estado">
        <div className="seg-pizza" data-estado={estado}>
          <PizzaDibujada lleva={conIngredientes.includes(estado) ? (pizza?.lleva ?? []) : []} quesoExtra={conIngredientes.includes(estado) && pizza?.quesoExtra} animar />
        </div>
        <div className="seg-texto">
          <div role="status">
            <h1>{titulo}</h1>
            <p>{texto}</p>
          </div>
          {tardan && <p className="seg-tardan">Ya pasaron {minutos} minutos. Si te urge, llámanos y lo vemos por teléfono.</p>}
          <div className="seg-acciones">
            {estado === "entregado" ? (
              <a className="boton" href={negocio.resenas.escribir} target="_blank" rel="noopener">
                Escribir una reseña
              </a>
            ) : (
              <Llamar className={tardan || (fin && pedido.canceladoPor !== "cliente") ? "boton" : "boton-texto"} />
            )}
            {estado === "listo" && pedido.entrega !== "domicilio" && (
              <a className="boton-texto" href={negocio.mapa} target="_blank" rel="noopener">
                Cómo llegar
              </a>
            )}
            {fin && <OtraVez pedido={pedido} />}
          </div>
          {!fin && <Avisos codigo={codigo} llave={llave} />}
          {sinConexion && <p className="seg-sin">Sin conexión. Lo que ves puede no estar al día.</p>}
        </div>
      </section>

      <ol className="seg-pasos">
        {pasos.map((p, i) => (
          <li key={p.nombre} data-hecho={p.hora ? true : undefined} aria-current={i === actual && !fin ? "step" : undefined}>
            <span>{p.nombre}</span>
            <time dateTime={p.hora ?? undefined}>{p.hora ? horaDe(new Date(p.hora)) : ""}</time>
          </li>
        ))}
      </ol>

      <section className="seg-resumen" aria-labelledby="t-resumen">
        <div className="seg-resumen-titulo">
          <h2 id="t-resumen">Pedido {numero}</h2>
          <p>
            {nombreDeEntrega(pedido.entrega)}, a nombre de {pedido.nombre}
            {pedido.direccion && `, en ${pedido.direccion}`}
          </p>
        </div>
        <ul>
          {pedido.renglones.map((r) => {
            const dibujo = ingredientesDe(r.clave);
            return (
              <li key={r.clave}>
                {dibujo ? <PizzaDibujada {...dibujo} /> : <span />}
                <div>
                  <h3>
                    {r.cantidad} {r.nombre}
                  </h3>
                  {r.detalle && <p>{r.detalle}</p>}
                </div>
                <p>{pesos(r.precio * r.cantidad)}</p>
              </li>
            );
          })}
        </ul>
        {pedido.nota && <p className="seg-nota">Nota: {pedido.nota}</p>}
        <dl className="cuenta">
          {pedido.entrega === "domicilio" && (
            <>
              <dt>Envío</dt>
              <dd>{pedido.envio === null ? "te lo confirmamos" : pedido.envio === 0 ? "gratis" : pesos(pedido.envio)}</dd>
            </>
          )}
          <dt className="cuenta-total">{pedido.envio === null ? "Total sin envío" : "Total"}</dt>
          <dd className="cuenta-total">{pesos(totalConEnvio(pedido))}</dd>
          <dt>Pago</dt>
          <dd>
            {formasDePago.find((f) => f.id === pedido.pago)?.nombre}
            {pedido.pagaCon && `, con ${pesos(pedido.pagaCon)}`}
          </dd>
        </dl>
        {clientePuedeCancelar(estado) && <Cancelar codigo={codigo} alCambiar={setPedido} />}
      </section>
    </>
  );
}

function OtraVez({ pedido }: { pedido: PedidoCliente }) {
  return (
    <Link href="/#menu" className="boton-texto" onClick={() => pedido.renglones.forEach((r) => cambiar(r.clave, r.cantidad))}>
      Pedir lo mismo otra vez
    </Link>
  );
}

function Avisos({ codigo, llave }: { codigo: string; llave: string }) {
  const soporte = useSoporte();
  const [estado, setEstado] = useState<"no" | "activando" | "si">("no");
  const [problema, setProblema] = useState<string | null>(null);
  if (soporte !== "si" || permiso() === "denied") return soporte && <p className="seg-avisos">Deja esta página abierta: se actualiza sola.</p>;
  if (estado === "si")
    return (
      <p className="seg-avisos" role="status">
        Listo. Te avisamos en este dispositivo aunque cierres la página.
      </p>
    );
  return (
    <div className="seg-avisos">
      <button
        type="button"
        className="boton-texto"
        aria-disabled={estado === "activando"}
        onClick={async () => {
          setEstado("activando");
          const p = await activarAvisos(`pedidos/${codigo}/avisos`, llave);
          setProblema(p);
          setEstado(p ? "no" : "si");
        }}
      >
        {estado === "activando" ? "Activando…" : "Avisarme cuando cambie"}
      </button>
      {problema && <p role="alert">{problema}</p>}
    </div>
  );
}

function Cancelar({ codigo, alCambiar }: { codigo: string; alCambiar: (p: PedidoCliente) => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [falla, setFalla] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const cancelar = async () => {
    setOcupado(true);
    try {
      alCambiar((await api<{ pedido: PedidoCliente }>(`pedidos/${codigo}`, "DELETE")).pedido);
    } catch (e) {
      setFalla(mensajeDe(e));
      setOcupado(false);
      // Mientras se decidía, la cocina ya empezó: se muestra cómo va ahora.
      if (e instanceof ErrorDeApi && e.datos.pedido) alCambiar(e.datos.pedido as PedidoCliente);
    }
  };

  return (
    <>
      <button type="button" className="boton-texto seg-cancelar" onClick={() => dialogo.current?.showModal()}>
        Cancelar pedido
      </button>
      <dialog ref={dialogo} className="aviso" aria-labelledby="t-cancelar" onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
        <div>
          <h2 id="t-cancelar">¿Cancelas tu pedido?</h2>
          <p>Todavía no lo empezamos a preparar, así que no hay problema.</p>
          {falla && (
            <p className="falla" role="alert">
              {falla}
            </p>
          )}
          <button type="button" className="boton" aria-disabled={ocupado} onClick={() => !ocupado && cancelar()}>
            {ocupado ? "Cancelando…" : "Sí, cancelar"}
          </button>
          <button type="button" className="boton-texto" onClick={() => dialogo.current?.close()}>
            No, dejarlo como está
          </button>
        </div>
      </dialog>
    </>
  );
}
