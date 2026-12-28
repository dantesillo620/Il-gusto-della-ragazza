"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { articuloLibre, claveArmada, claveLibre, entregas, maxPorRenglonEnPanel, piezasDe, totalDe, type Entrega, type Renglon } from "@/lib/carta";
import { api, ErrorDeApi } from "@/lib/cliente";
import { armar, bebidas, formasDePago, ingredientes, pesos, pizzaDeLaCasa, pizzas, precioArmada, type Ingrediente, type Pago } from "@/lib/datos";
import type { PedidoPanel } from "@/lib/estados";
import { claveDeDia, cuandoEs, dentroDe, dias as diasDeLaSemana, diaDe, horaDe, reloj } from "@/lib/horario";
import { articuloDelPanel, revisarRegistro, sinNombre, telefonoLegible, textoLibre, type Campo as NombreDeCampo, type Errores, type Registro } from "@/lib/solicitud";
import { horasParaApartar, type Tienda } from "@/lib/tienda";
import { Icono } from "../Iconos";
import { IconoIngrediente, PizzaDibujada } from "../Pizza";
import { alFallar } from "./Panel";

type Props = {
  tienda: Tienda;
  ahora: Date;
  /** El que se corrige. Sin él, se registra uno nuevo. */
  pedido?: PedidoPanel;
  alGuardar: (p: PedidoPanel) => void;
  /** Se fue el internet antes de la respuesta: quizá sí se guardó. */
  alPerderse?: (intento: string) => void;
  /** Vaciar lo que se llevaba o, al corregir, dejarlo como estaba. */
  alSalir: () => void;
};

const quesoExtra = claveLibre("Queso extra", armar.quesoExtra);
const sinNada: Ingrediente[] = [];

const mayuscula = (t: string) => t[0].toUpperCase() + t.slice(1);
/** "$1,000" → 1000. Vacío → null. */
const cantidadDe = (t: string) => {
  const limpio = t.replace(/[$,\s]/g, "");
  return limpio ? Number(limpio) : null;
};

/** Registra un pedido hecho en persona o por teléfono. Lo más común sale con dos toques: la pizza y el botón. */
export function Registrar({ tienda, ahora, pedido, alGuardar, alPerderse, alSalir }: Props) {
  const formulario = useRef<HTMLFormElement>(null);
  const cuenta = useRef<HTMLElement>(null);
  const intento = useRef<string>(null);
  const [renglones, setRenglones] = useState<Renglon[]>(pedido?.renglones ?? []);
  const [entrega, setEntrega] = useState<Entrega>(pedido?.entrega ?? "llevar");
  const [cuando, setCuando] = useState<"ahora" | "luego" | "entregado">(pedido?.para ? "luego" : "ahora");
  // Mientras no los toquen valen lo que diga Ajustes, aunque cambie con esta pantalla abierta.
  const [paraPuesto, setPara] = useState(pedido?.para ?? null);
  const [minutosPuestos, setMinutos] = useState<number | null>(null);
  const [envioPuesto, setEnvio] = useState(pedido?.entrega === "domicilio" ? String(pedido.envio ?? "") : null);
  const [pago, setPago] = useState<Pago>(pedido?.pago ?? "efectivo");
  const [abierto, setAbierto] = useState<"armar" | "otra" | null>(null);
  const [errores, setErrores] = useState<Errores>({});
  const [falla, setFalla] = useState("");
  const [dicho, setDicho] = useState("");
  const [guardando, guardar] = useTransition();

  const domicilio = entrega === "domicilio";
  const minutos = minutosPuestos ?? tienda.minutos;
  const envio = envioPuesto ?? String(tienda.envio ?? "");
  const subtotal = totalDe(renglones);
  const deEnvio = (domicilio && cantidadDe(envio)) || 0;
  const total = subtotal + deEnvio;

  const dias = horasParaApartar(tienda, ahora);
  const para = paraPuesto ?? dias[0]?.horas[0].toISOString();
  const eligeHora = cuando === "luego" && Boolean(para) && (!pedido || pedido.estado === "aceptado");

  const cuantas = (clave: string) => renglones.find((r) => r.clave === clave)?.cantidad ?? 0;
  const armadas = piezasDe(renglones.filter((r) => r.clave.startsWith("armada:")));
  const otras = piezasDe(renglones.filter((r) => r.clave.startsWith("otra:") && r.clave !== quesoExtra));

  const cambiar = (clave: string, diferencia: number) => {
    const actual = renglones.find((r) => r.clave === clave);
    const base = actual ?? articuloDelPanel(clave, pedido);
    if (!base || guardando) return;
    const cantidad = Math.min(maxPorRenglonEnPanel, (actual?.cantidad ?? 0) + diferencia);
    const nuevo = { ...base, cantidad };
    setRenglones(cantidad < 1 ? renglones.filter((r) => r !== actual) : actual ? renglones.map((r) => (r === actual ? nuevo : r)) : [...renglones, nuevo]);
    setDicho(cantidad < 1 ? `Ya no lleva ${base.nombre}.` : `${cantidad} ${base.nombre}.`);
    if (errores.pedido) setErrores({ ...errores, pedido: undefined });
  };

  const senalar = (nuevos: Errores) => {
    setErrores(nuevos);
    requestAnimationFrame(() => formulario.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());
  };

  /** Lo que aparece al escoger una opción puede quedar fuera de la vista: se recorre hasta que se vea. */
  const mostrar = (cual: string) => requestAnimationFrame(() => formulario.current?.querySelector(cual)?.scrollIntoView({ block: "nearest" }));

  /** «Intro» en el teclado de la tablet solo lo cierra: no debe registrar un pedido a medias. */
  const alTeclear = (e: React.KeyboardEvent) => {
    if (e.key !== "Enter" || !(e.target instanceof HTMLInputElement)) return;
    e.preventDefault();
    if (e.target.type !== "radio") e.target.blur();
  };

  /** Un campo deja de estar señalado en cuanto se corrige. */
  const alEscribir = (e: React.FormEvent<HTMLFormElement>) => {
    const { name } = e.target as HTMLInputElement;
    if (errores[name as NombreDeCampo]) setErrores({ ...errores, [name]: undefined });
  };

  const mandar = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (guardando) return;
    const campos = new FormData(e.currentTarget);
    const escrito = (nombre: string) => String(campos.get(nombre) ?? "");
    const registro: Registro = {
      // Se conserva al reintentar: si el primero sí llegó, el servidor actualiza ese en lugar de duplicarlo.
      intento: (intento.current ??= crypto.randomUUID()),
      renglones: renglones.map(({ clave, cantidad }) => ({ clave, cantidad })),
      subtotal,
      entrega,
      para: cuando === "luego" ? para : null,
      minutos,
      entregado: cuando === "entregado",
      nombre: escrito("nombre"),
      telefono: entrega === "aqui" ? "" : escrito("telefono"),
      direccion: escrito("direccion"),
      referencias: escrito("referencias"),
      envio: cantidadDe(envio),
      pago,
      pagaCon: cantidadDe(escrito("pagaCon")),
      nota: escrito("nota"),
    };
    setFalla("");
    const { errores } = revisarRegistro(registro, ahora, pedido);
    if (errores) return senalar(errores);
    setErrores({});

    guardar(async () => {
      try {
        const r = await api<{ pedido: PedidoPanel }>(pedido ? `panel/pedidos/${pedido.numero}` : "panel/pedidos", pedido ? "PUT" : "POST", registro);
        alGuardar(r.pedido);
      } catch (e) {
        const texto = alFallar(e);
        if (e instanceof ErrorDeApi && e.datos.errores) return senalar(e.datos.errores as Errores);
        setFalla(texto);
        if (e instanceof ErrorDeApi && e.estado === 0) alPerderse?.(registro.intento);
      }
    });
  };

  const alBoton = () => {
    if (guardando) return "Guardando…";
    if (pedido) return "Guardar cambios";
    if (cuando === "entregado") return "Registrar como entregado";
    return `Registrar para ${cuandoEs(cuando === "luego" ? new Date(para) : dentroDe(ahora.getTime(), minutos), ahora)}`;
  };

  return (
    <>
      <form ref={formulario} className="registrar" noValidate onChange={alEscribir} onKeyDown={alTeclear} onSubmit={mandar} aria-label={pedido ? `Corregir el pedido ${pedido.numero}` : "Nuevo pedido"}>
        <div className="registrar-menu">
          <header>
            <h2>{pedido ? `Corregir el pedido ${pedido.numero}` : "Pizzas"}</h2>
            {(pedido || renglones.length > 0) && (
              <button type="button" className="boton-texto" onClick={alSalir}>
                {pedido ? "Dejarlo como estaba" : "Empezar de nuevo"}
              </button>
            )}
          </header>
          <div className="registrar-teclas">
            {pizzas.map((p) => (
              <Tecla key={p.id} nombre={p.nombre} precio={pesos(p.precio)} lleva={cuantas(`casa:${p.id}`)} alTocar={() => cambiar(`casa:${p.id}`, 1)}>
                <PizzaDibujada lleva={p.lleva} />
              </Tecla>
            ))}
            <Tecla nombre="A su gusto" precio={`Desde ${pesos(armar.primero)}`} lleva={armadas} alTocar={() => setAbierto("armar")}>
              <PizzaDibujada lleva={sinNada} />
            </Tecla>
          </div>
          <h2>Para tomar y algo más</h2>
          <div className="registrar-teclas">
            {bebidas.map((b) => (
              <Tecla key={b.id} nombre={b.nombre} precio={pesos(b.precio)} lleva={cuantas(`bebida:${b.id}`)} alTocar={() => cambiar(`bebida:${b.id}`, 1)} />
            ))}
            <Tecla nombre="Queso extra" precio={pesos(armar.quesoExtra)} lleva={cuantas(quesoExtra)} alTocar={() => cambiar(quesoExtra, 1)} />
            <Tecla nombre="Otra cosa" precio="Pones el precio" lleva={otras} alTocar={() => setAbierto("otra")} />
          </div>
          {/* En el celular la cuenta queda abajo del menú: esta barra lleva a ella. */}
          {renglones.length > 0 && (
            <button type="button" className="registrar-barra" onClick={() => cuenta.current?.scrollIntoView()}>
              <span>Ver la cuenta</span>
              <strong>{pesos(total)}</strong>
            </button>
          )}
        </div>

        <section ref={cuenta} className="comanda registrar-cuenta" data-estado={pedido?.estado ?? { ahora: "preparando", luego: "aceptado", entregado: "listo" }[cuando]} aria-label="La cuenta">
          <div className="registrar-banda">
            <fieldset className="opciones">
              <legend className="solo-lector">¿Cómo la quiere?</legend>
              {entregas.map((o) => (
                <label key={o.id}>
                  <input type="radio" name="entrega" value={o.id} checked={entrega === o.id} onChange={() => (setEntrega(o.id), o.id === "domicilio" && mostrar(".registrar-domicilio"))} />
                  <span>{o.nombre}</span>
                </label>
              ))}
            </fieldset>
            <div className="registrar-par">
              <Campo nombre="nombre" etiqueta={entrega === "aqui" ? "Nombre o mesa" : "Nombre"} placeholder={sinNombre} defaultValue={pedido && pedido.nombre !== sinNombre ? pedido.nombre : ""} maxLength={60} />
              <Campo nombre="telefono" etiqueta="Teléfono" oculto={entrega === "aqui"} error={errores.telefono} placeholder="Opcional" defaultValue={pedido?.telefono ? telefonoLegible(pedido.telefono) : ""} type="tel" maxLength={24} />
            </div>
          </div>

          <div className="comanda-cuerpo">
            {renglones.length ? (
              <ul className="registrar-lista" aria-label="Lo que lleva">
                {renglones.map((r) => (
                  <li key={r.clave}>
                    <div>
                      <h3>{r.nombre}</h3>
                      {r.clave.startsWith("armada:") && <p>{r.detalle}</p>}
                    </div>
                    <div className="cantidad" data-con>
                      <button type="button" onClick={() => cambiar(r.clave, -1)} aria-label={`Quitar ${r.nombre}`}>
                        <Icono de="menos" />
                      </button>
                      <span>{r.cantidad}</span>
                      <button type="button" onClick={() => cambiar(r.clave, 1)} aria-label={`Agregar ${r.nombre}`}>
                        <Icono de="mas" />
                      </button>
                    </div>
                    <p>{pesos(r.precio * r.cantidad)}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="registrar-nada">Toca lo que pidió y se va sumando aquí.</p>
            )}

            {/* Se oculta en vez de quitarse: así no se pierde lo escrito al cambiar de opción y regresar. */}
            <div className="registrar-domicilio" hidden={!domicilio}>
              <Campo nombre="direccion" etiqueta="Dirección" error={errores.direccion} defaultValue={pedido?.direccion ?? ""} maxLength={160} />
              <Campo nombre="referencias" etiqueta="Señas para llegar" placeholder="Opcional" defaultValue={pedido?.referencias ?? ""} maxLength={160} />
              <div className="registrar-par">
                <Campo nombre="envio" etiqueta="Costo del envío" error={errores.envio} inputMode="numeric" placeholder="$" value={envio} onChange={(e) => setEnvio(e.target.value)} maxLength={6} />
                <Campo nombre="pagaCon" etiqueta="Con cuánto paga" oculto={pago !== "efectivo"} error={errores.pagaCon} inputMode="numeric" placeholder="Opcional" defaultValue={pedido?.pagaCon ?? ""} maxLength={8} />
              </div>
            </div>

            <Campo nombre="nota" etiqueta="Nota para la cocina" placeholder="Opcional" defaultValue={pedido?.nota ?? ""} maxLength={280} />

            {!pedido && (
              <fieldset className="registrar-cuando">
                <legend>¿Para cuándo?</legend>
                <div className="comanda-minutos">
                  {[...new Set([20, 30, 45, 60, tienda.minutos])]
                    .sort((a, b) => a - b)
                    .map((m) => (
                      <label key={m}>
                        <input type="radio" name="cuando" checked={cuando === "ahora" && minutos === m} onChange={() => (setCuando("ahora"), setMinutos(m))} />
                        <span>{m} min</span>
                      </label>
                    ))}
                </div>
                <div className="comanda-minutos">
                  {dias.length > 0 && (
                    <label>
                      <input type="radio" name="cuando" checked={cuando === "luego"} onChange={() => (setCuando("luego"), mostrar(".registrar-cita"))} />
                      <span>Más tarde</span>
                    </label>
                  )}
                  <label>
                    <input type="radio" name="cuando" checked={cuando === "entregado"} onChange={() => setCuando("entregado")} />
                    <span>Ya se entregó</span>
                  </label>
                </div>
              </fieldset>
            )}
            {eligeHora && <Cuando para={para} dias={dias} ahora={ahora} error={errores.para} alCambiar={(p) => (setPara(p), setErrores({ ...errores, para: undefined }))} />}

            <fieldset className="comanda-minutos registrar-pago">
              <legend>Forma de pago</legend>
              {formasDePago.map((f) => (
                <label key={f.id}>
                  <input type="radio" name="pago" checked={pago === f.id} onChange={() => setPago(f.id)} />
                  <span>{f.nombre}</span>
                </label>
              ))}
            </fieldset>
          </div>

          <footer>
            <p className="registrar-total">
              <span>{deEnvio ? "Total con envío" : "Total"}</span>
              <strong>{pesos(total)}</strong>
            </p>
            <p className="falla" role="alert">
              {errores.pedido ?? falla}
            </p>
            <button type="submit" className="boton" aria-disabled={guardando}>
              {alBoton()}
            </button>
          </footer>
        </section>
        <span className="solo-lector" aria-live="polite">
          {dicho}
        </span>
      </form>

      {abierto === "armar" && <ArmarPizza alAgregar={(clave) => cambiar(clave, 1)} alCerrar={() => setAbierto(null)} />}
      {abierto === "otra" && <OtraCosa alAgregar={(clave) => cambiar(clave, 1)} alCerrar={() => setAbierto(null)} />}
    </>
  );
}

/** Un artículo del menú. Cada toque agrega uno. */
function Tecla({ nombre, precio, lleva, alTocar, children }: { nombre: string; precio: string; lleva: number; alTocar: () => void; children?: React.ReactNode }) {
  return (
    <button type="button" className="tecla" data-lleva={lleva > 0 || undefined} onClick={alTocar} aria-label={`${nombre}, ${precio}${lleva ? `. Lleva ${lleva}` : ""}`}>
      {children}
      <span>
        <strong>{nombre}</strong>
        {precio}
      </span>
      {lleva > 0 && (
        <span className="tecla-cuantas" key={lleva}>
          {lleva}
        </span>
      )}
    </button>
  );
}

function Campo({
  nombre,
  etiqueta,
  error,
  oculto = false,
  ...input
}: { nombre: string; etiqueta: string; error?: string; oculto?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div className="campo" hidden={oculto}>
      <label htmlFor={id}>{etiqueta}</label>
      <input id={id} name={nombre} autoComplete="off" enterKeyHint="done" aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-e` : undefined} {...input} />
      {error && (
        <p className="campo-error" id={`${id}-e`}>
          {error}
        </p>
      )}
    </div>
  );
}

/** El día y la hora de un pedido apartado, entre los que sí abren. */
function Cuando({ para, dias, ahora, error, alCambiar }: { para: string; dias: ReturnType<typeof horasParaApartar>; ahora: Date; error?: string; alCambiar: (para: string) => void }) {
  const id = useId();
  const fecha = new Date(para);
  const elegido = dias.find((d) => d.dia === claveDeDia(fecha));
  /** "Hoy", "Mañana" o "Viernes 1": en un mes no se repite el número, y el botón de abajo dice la fecha completa. */
  const nombre = (f: Date) => {
    const cerca = diaDe(f, ahora);
    return cerca.startsWith("el ") ? `${diasDeLaSemana[reloj(f).dia]} ${reloj(f).numero}` : mayuscula(cerca);
  };

  return (
    <div className="registrar-par registrar-cita">
      <div className="campo">
        <label htmlFor={`${id}-dia`}>Día</label>
        <select
          id={`${id}-dia`}
          value={claveDeDia(fecha)}
          onChange={(e) => {
            const { horas } = dias.find((d) => d.dia === e.target.value)!;
            // Al cambiar de día se conserva la hora, si ese día también se puede.
            alCambiar((horas.find((h) => horaDe(h) === horaDe(fecha)) ?? horas[0]).toISOString());
          }}
        >
          {!elegido && <option value={claveDeDia(fecha)}>{nombre(fecha)}</option>}
          {dias.map((d) => (
            <option key={d.dia} value={d.dia}>
              {nombre(d.horas[0])}
            </option>
          ))}
        </select>
      </div>
      <div className="campo">
        <label htmlFor={`${id}-hora`}>Hora</label>
        <select id={`${id}-hora`} value={para} onChange={(e) => alCambiar(e.target.value)} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-e` : undefined}>
          {!elegido?.horas.some((h) => h.getTime() === fecha.getTime()) && <option value={para}>{horaDe(fecha)}</option>}
          {elegido?.horas.map((h) => (
            <option key={h.getTime()} value={h.toISOString()}>
              {horaDe(h)}
            </option>
          ))}
        </select>
        {error && (
          <p className="campo-error" id={`${id}-e`}>
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

/** Una pregunta corta encima de todo. Se cierra sola al aceptar, y así el foco regresa a la tecla que la abrió. */
function Ventana({ titulo, alCerrar, alAceptar, children }: { titulo: string; alCerrar: () => void; alAceptar: (campos: FormData) => boolean; children: React.ReactNode }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    dialogo.current?.showModal();
    dialogo.current?.querySelector("input")?.focus();
  }, []);
  return (
    <dialog ref={dialogo} className="aviso" aria-labelledby={id} onClose={alCerrar} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
      <form
        method="dialog"
        onSubmit={(e) => {
          if (alAceptar(new FormData(e.currentTarget))) return;
          e.preventDefault();
          requestAnimationFrame(() => dialogo.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());
        }}
      >
        <header>
          <h2 id={id}>{titulo}</h2>
          <button type="button" className="hoja-cerrar" aria-label="Cerrar" onClick={() => dialogo.current?.close()}>
            <Icono de="cerrar" />
          </button>
        </header>
        {children}
      </form>
    </dialog>
  );
}

function ArmarPizza({ alAgregar, alCerrar }: { alAgregar: (clave: string) => void; alCerrar: () => void }) {
  const [lleva, setLleva] = useState<Ingrediente[]>([]);
  const [queso, setQueso] = useState(false);
  const alternar = (id: Ingrediente) => setLleva((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  const nombre = pizzaDeLaCasa(lleva)?.nombre;

  return (
    <Ventana
      titulo="A su gusto"
      alCerrar={alCerrar}
      alAceptar={() => {
        if (lleva.length) alAgregar(claveArmada(lleva, queso));
        return lleva.length > 0;
      }}
    >
      <div className="fichas" role="group" aria-label="Ingredientes">
        {ingredientes.map((i) => (
          <button key={i.id} type="button" className="ficha" aria-pressed={lleva.includes(i.id)} onClick={() => alternar(i.id)}>
            <IconoIngrediente id={i.id} />
            {i.nombre}
          </button>
        ))}
        <button type="button" className="ficha ficha-queso" aria-pressed={queso} onClick={() => setQueso(!queso)}>
          Queso extra
        </button>
      </div>
      <button type="submit" className="boton" disabled={!lleva.length}>
        {lleva.length ? `Agregar ${nombre ?? "pizza"} de ${pesos(precioArmada(lleva, queso))}` : "Escoge los ingredientes"}
      </button>
    </Ventana>
  );
}

/** Para lo que no está en el menú: una mitad y mitad, un postre, un encargo especial. */
function OtraCosa({ alAgregar, alCerrar }: { alAgregar: (clave: string) => void; alCerrar: () => void }) {
  const [errores, setErrores] = useState<{ que?: string; precio?: string }>({});
  return (
    <Ventana
      titulo="Otra cosa"
      alCerrar={alCerrar}
      alAceptar={(campos) => {
        const que = textoLibre(campos.get("que"));
        const precio = cantidadDe(String(campos.get("precio")));
        const clave = claveLibre(que, precio ?? 0);
        if (articuloLibre(clave)) {
          alAgregar(clave);
          return true;
        }
        setErrores({
          que: que.length < 2 ? "Escribe qué es." : undefined,
          precio: precio && Number.isInteger(precio) && precio > 0 && precio < 100_000 ? undefined : "Escribe cuánto cuesta, sin centavos.",
        });
        return false;
      }}
    >
      <Campo nombre="que" etiqueta="¿Qué es?" placeholder="Mitad Ragazza, mitad Hawaiana" error={errores.que} maxLength={60} />
      <Campo nombre="precio" etiqueta="Precio" placeholder="$" error={errores.precio} inputMode="numeric" maxLength={8} />
      <button type="submit" className="boton">
        Agregar
      </button>
    </Ventana>
  );
}
