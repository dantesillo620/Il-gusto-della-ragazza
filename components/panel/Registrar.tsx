"use client";

import { useId, useRef, useState, useTransition } from "react";
import { entregas, totalDe, vaALaCocina, type Entrega, type Renglon } from "@/lib/carta";
import { api, ErrorDeApi } from "@/lib/cliente";
import { formasDePago, pesos, type Pago } from "@/lib/datos";
import type { PedidoPanel } from "@/lib/estados";
import { claveDeDia, cuandoEs, dentroDe, dias as diasDeLaSemana, diaDe, horaDe, reloj } from "@/lib/horario";
import { mesasQueHay, totalDeCuenta } from "@/lib/mesas";
import { revisarRegistro, sinNombre, telefonoLegible, type Campo as NombreDeCampo, type Errores, type Registro } from "@/lib/solicitud";
import { horasParaApartar, type Tienda } from "@/lib/tienda";
import { Campo, cantidadDe, soloCerrarTeclado } from "./Campo";
import { alFallar } from "./Panel";
import { Lista, Teclas, useSumar } from "./Teclas";

type Props = {
  tienda: Tienda;
  /** Lo que debe cada mesa ocupada. */
  cuentas: ReadonlyMap<number, PedidoPanel[]>;
  ahora: Date;
  /** El que se corrige. Sin él, se registra uno nuevo. */
  pedido?: PedidoPanel;
  alGuardar: (p: PedidoPanel) => void;
  /** Se fue el internet antes de la respuesta: quizá sí se guardó. Con null, le siguieron cambiando y hay que mandarlo otra vez. */
  alPerderse?: (intento: string | null) => void;
  /** Vaciar lo que se llevaba o, al corregir, dejarlo como estaba. */
  alSalir: () => void;
};

const mayuscula = (t: string) => t[0].toUpperCase() + t.slice(1);

/** Registra un pedido hecho en persona o por teléfono. Lo más común sale con dos toques: la pizza y el botón. */
export function Registrar({ tienda, cuentas, ahora, pedido, alGuardar, alPerderse, alSalir }: Props) {
  const formulario = useRef<HTMLFormElement>(null);
  const intento = useRef<string>(null);
  const [renglones, setRenglones] = useState<Renglon[]>(pedido?.renglones ?? []);
  const [entrega, setEntrega] = useState<Entrega>(pedido?.entrega ?? "llevar");
  const [mesaPuesta, setMesa] = useState<number | null>(null);
  const [cuando, setCuando] = useState<"ahora" | "luego" | "entregado">(pedido?.para ? "luego" : "ahora");
  // Mientras no los toquen valen lo que diga Ajustes, aunque cambie con esta pantalla abierta.
  const [paraPuesto, setPara] = useState(pedido?.para ?? null);
  const [minutosPuestos, setMinutos] = useState<number | null>(null);
  const [envioPuesto, setEnvio] = useState(pedido?.entrega === "domicilio" ? String(pedido.envio ?? "") : null);
  const [pago, setPago] = useState<Pago>(pedido?.pago ?? "efectivo");
  const [errores, setErrores] = useState<Errores>({});
  const [falla, setFalla] = useState("");
  const [guardando, guardar] = useTransition();

  const domicilio = entrega === "domicilio";
  const mesas = entrega === "aqui" && !pedido ? mesasQueHay(tienda.mesas, cuentas) : [];
  /** Lo de una mesa se apunta en su cuenta: el pago y el nombre salen sobrando. */
  const mesa = mesas.length ? mesaPuesta : null;
  const suCuenta = mesa && cuentas.get(mesa);
  const enCocina = vaALaCocina(renglones);
  const minutos = minutosPuestos ?? tienda.minutos;
  const envio = envioPuesto ?? String(tienda.envio ?? "");
  const subtotal = totalDe(renglones);
  const deEnvio = (domicilio && cantidadDe(envio)) || 0;
  const total = subtotal + deEnvio;

  const dias = horasParaApartar(tienda, ahora);
  const para = paraPuesto ?? dias[0]?.horas[0].toISOString();
  const eligeHora = !mesa && cuando === "luego" && Boolean(para) && (!pedido || pedido.estado === "aceptado");

  const { cambiar, dicho } = useSumar(
    renglones,
    (nuevos) => {
      if (guardando) return;
      setRenglones(nuevos);
      alPerderse?.(null);
      if (errores.pedido) setErrores({ ...errores, pedido: undefined });
    },
    pedido,
  );

  const senalar = (nuevos: Errores) => {
    setErrores(nuevos);
    requestAnimationFrame(() => formulario.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());
  };

  /** Lo que aparece al escoger una opción puede quedar fuera de la vista: se recorre hasta que se vea. */
  const mostrar = (cual: string) => requestAnimationFrame(() => formulario.current?.querySelector(cual)?.scrollIntoView({ block: "nearest" }));

  /** Un campo deja de estar señalado en cuanto se corrige. */
  const alEscribir = (e: React.FormEvent<HTMLFormElement>) => {
    const { name } = e.target as HTMLInputElement;
    alPerderse?.(null);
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
      mesa,
      para: !mesa && cuando === "luego" ? para : null,
      minutos: mesa ? tienda.minutos : minutos,
      // Unos refrescos se sirven y ya: no hace falta que pasen por la cocina.
      entregado: mesa ? !enCocina : cuando === "entregado",
      nombre: mesa ? "" : escrito("nombre"),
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
    if (mesa) return enCocina || !renglones.length ? "Mandar a la cocina" : "Agregar a la cuenta";
    if (cuando === "entregado") return "Registrar como entregado";
    return `Registrar para ${cuandoEs(cuando === "luego" ? new Date(para) : dentroDe(ahora.getTime(), minutos), ahora)}`;
  };

  return (
    <div className="registrar">
      <div className="registrar-menu">
        <Teclas titulo={pedido ? `Corregir el pedido ${pedido.numero}` : "Pizzas"} renglones={renglones} cambiar={cambiar}>
          {(pedido || renglones.length > 0) && (
            <button type="button" className="boton-texto" onClick={alSalir}>
              {pedido ? "Dejarlo como estaba" : "Empezar de nuevo"}
            </button>
          )}
        </Teclas>
        {/* En el celular la cuenta queda abajo del menú: esta barra lleva a ella. */}
        {renglones.length > 0 && (
          <button type="button" className="registrar-barra" onClick={() => formulario.current?.scrollIntoView()}>
            <span>Ver la cuenta</span>
            <strong>{pesos(total)}</strong>
          </button>
        )}
      </div>

      <form
        ref={formulario}
        className="comanda registrar-cuenta"
        data-estado={pedido?.estado ?? (mesa ? "preparando" : { ahora: "preparando", luego: "aceptado", entregado: "listo" }[cuando])}
        aria-label={pedido ? `Corregir el pedido ${pedido.numero}` : "Nuevo pedido"}
        noValidate
        onChange={alEscribir}
        onKeyDown={soloCerrarTeclado}
        onSubmit={mandar}
      >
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
          {mesas.length > 0 && (
            <fieldset className="registrar-mesas">
              <legend>¿En qué mesa están?</legend>
              <label>
                <input type="radio" name="mesa" checked={!mesa} onChange={() => setMesa(null)} />
                <span>Sin mesa</span>
              </label>
              {mesas.map((n) => (
                <label key={n}>
                  <input type="radio" name="mesa" aria-label={`Mesa ${n}${cuentas.has(n) ? ", ocupada" : ""}`} checked={mesa === n} onChange={() => setMesa(n)} />
                  <span data-ocupada={cuentas.has(n) || undefined}>{n}</span>
                </label>
              ))}
            </fieldset>
          )}
          {suCuenta && <p>Se suma a su cuenta, que va en {pesos(totalDeCuenta(suCuenta))}.</p>}
          <div className="registrar-par" hidden={Boolean(mesa)}>
            <Campo nombre="nombre" etiqueta={entrega === "aqui" && !mesas.length ? "Nombre o mesa" : "Nombre"} placeholder={sinNombre} defaultValue={pedido && pedido.nombre !== sinNombre ? pedido.nombre : ""} maxLength={60} />
            <Campo nombre="telefono" etiqueta="Teléfono" oculto={entrega === "aqui"} error={errores.telefono} placeholder="Opcional" defaultValue={pedido?.telefono ? telefonoLegible(pedido.telefono) : ""} type="tel" maxLength={24} />
          </div>
        </div>

        <div className="comanda-cuerpo">
          {renglones.length ? (
            <Lista renglones={renglones} cambiar={cambiar} />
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

          {!pedido && !mesa && (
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

          {!mesa && (
            <fieldset className="comanda-minutos registrar-pago">
              <legend>Forma de pago</legend>
              {formasDePago.map((f) => (
                <label key={f.id}>
                  <input type="radio" name="pago" checked={pago === f.id} onChange={() => setPago(f.id)} />
                  <span>{f.nombre}</span>
                </label>
              ))}
            </fieldset>
          )}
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
      </form>
      <span className="solo-lector" aria-live="polite">
        {dicho}
      </span>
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
