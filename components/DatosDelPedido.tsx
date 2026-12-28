"use client";

import { useRef, useState, useTransition } from "react";
import { useAhora } from "@/lib/ahora";
import { entregas, type Entrega } from "@/lib/carta";
import { api, ErrorDeApi, memoria, mensajeDe } from "@/lib/cliente";
import { formasDePago, pesos, type Pago } from "@/lib/datos";
import { diaDe, horaDe, MINUTO } from "@/lib/horario";
import { usePedido } from "@/lib/pedido";
import { revisar, type Campo as NombreDeCampo, type Errores, type Solicitud } from "@/lib/solicitud";
import { disponibilidad, horaValida, type Tienda } from "@/lib/tienda";
import { SinPedidos } from "./SinPedidos";
import { useTienda } from "./Tienda";

type Recordado = Pick<Solicitud, "nombre" | "telefono" | "direccion" | "referencias" | "entrega" | "pago">;
export type Enviado = { codigo: string; numero: number; para: string | null };

const LLAVE = "ragazza-cliente";

const alPagar: Record<Entrega, string> = { llevar: "Pagas al recogerlo.", aqui: "Pagas ahí.", domicilio: "Pagas al recibirlo." };

export function DatosDelPedido({ oculto, nota, alEnviar }: { oculto: boolean; nota: string; alEnviar: (e: Enviado) => void }) {
  const { lista, total } = usePedido();
  const { tienda, setTienda } = useTienda();
  const ahora = new Date(useAhora(MINUTO));
  const formulario = useRef<HTMLFormElement>(null);
  const intento = useRef<string>(null);

  const [antes] = useState(() => memoria.leer<Recordado>(LLAVE));
  const [entregaPedida, setEntrega] = useState<Entrega>(antes?.entrega ?? "llevar");
  const [pagoPedido, setPago] = useState<Pago>(antes?.pago ?? "efectivo");
  /** null: no ha escogido. "": lo antes posible. */
  const [hora, setHora] = useState<string | null>(null);
  const [ubicacion, setUbicacion] = useState<Solicitud["ubicacion"]>(null);
  const [errores, setErrores] = useState<Errores>({});
  const [falla, setFalla] = useState("");
  const [enviando, enviar] = useTransition();

  const d = disponibilidad(tienda, ahora);
  if (!d.recibe) return oculto ? null : <SinPedidos motivo={d.motivo} />;

  // El dueño pudo cambiar algo desde la última vez.
  const opciones = entregas.filter((e) => e.id !== "domicilio" || tienda.domicilio);
  const entrega = opciones.some((e) => e.id === entregaPedida) ? entregaPedida : "llevar";
  const pagos = formasDePago.filter((p) => tienda.pagos.includes(p.id));
  const pago = tienda.pagos.includes(pagoPedido) ? pagoPedido : pagos[0].id;
  const domicilio = entrega === "domicilio";
  const envio = domicilio ? tienda.envio : 0;

  const horas = d.horas.map((h) => h.toISOString());
  const para = hora ?? (d.inmediato ? "" : horas[0]);
  const vigente = !para || horaValida(tienda, new Date(para), ahora);

  const senalar = (nuevos: Errores) => {
    setErrores(nuevos);
    requestAnimationFrame(() => formulario.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());
  };

  /** Un campo deja de estar señalado en cuanto se corrige. */
  const alEscribir = (e: React.FormEvent<HTMLFormElement>) => {
    const { name } = e.target as HTMLInputElement;
    const campo = (name === "cuando" ? "para" : name) as NombreDeCampo;
    if (errores[campo]) setErrores({ ...errores, [campo]: undefined });
  };

  const mandar = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (enviando) return;
    const campos = new FormData(e.currentTarget);
    const texto = (nombre: string) => String(campos.get(nombre) ?? "");
    const pagaCon = texto("pagaCon").replace(/[$,\s]/g, "");
    const solicitud: Solicitud = {
      // Se conserva al reintentar: si el primero sí llegó, el servidor devuelve ese en lugar de duplicarlo.
      intento: (intento.current ??= crypto.randomUUID()),
      renglones: lista.map(({ clave, cantidad }) => ({ clave, cantidad })),
      subtotal: total,
      entrega,
      para: para || null,
      nombre: texto("nombre"),
      telefono: texto("telefono"),
      direccion: domicilio ? texto("direccion") : "",
      referencias: domicilio ? texto("referencias") : "",
      ubicacion: domicilio ? ubicacion : null,
      pago,
      pagaCon: pagaCon ? Number(pagaCon) : null,
      nota,
    };
    setFalla("");
    const { errores } = revisar(solicitud, tienda, new Date());
    if (errores) return senalar(errores);
    setErrores({});

    enviar(async () => {
      try {
        const r = await api<{ codigo: string; numero: number }>("pedidos", "POST", solicitud);
        const { nombre, telefono, direccion, referencias } = solicitud;
        memoria.guardar(LLAVE, { nombre, telefono, direccion: direccion || antes?.direccion, referencias: referencias || antes?.referencias, entrega, pago });
        alEnviar({ ...r, para: solicitud.para });
      } catch (e) {
        const { estado, datos } = e instanceof ErrorDeApi ? e : { estado: 0, datos: {} as Record<string, unknown> };
        if (estado >= 400 && estado < 500) intento.current = null;
        if (datos.tienda) setTienda(datos.tienda as Tienda);
        if (datos.errores) senalar(datos.errores as Errores);
        setFalla(mensajeDe(e));
      }
    });
  };

  return (
    <form ref={formulario} hidden={oculto} noValidate onChange={alEscribir} onSubmit={mandar}>
      <fieldset className="opciones">
        <legend>¿Cómo la quieres?</legend>
        {opciones.map((o) => (
          <label key={o.id}>
            <input type="radio" name="entrega" value={o.id} checked={entrega === o.id} onChange={() => setEntrega(o.id)} />
            <span>{o.nombre}</span>
          </label>
        ))}
      </fieldset>
      {errores.entrega && <p className="campo-error">{errores.entrega}</p>}
      {!tienda.domicilio && <p className="hoja-ayuda">Por ahora no hay servicio a domicilio.</p>}

      {/* Se oculta en vez de quitarse: así no se pierde lo escrito al cambiar de opción y regresar. */}
      <div hidden={!domicilio}>
        <Campo nombre="direccion" etiqueta="Calle y número, o nombre del lugar" error={errores.direccion} defaultValue={antes?.direccion} autoComplete="street-address" maxLength={160} />
        <Campo nombre="referencias" etiqueta="Señas para llegar (opcional)" defaultValue={antes?.referencias} maxLength={160} />
        <Ubicacion valor={ubicacion} alCambiar={setUbicacion} />
      </div>

      {d.inmediato && horas.length > 0 && (
        <fieldset className="opciones">
          <legend>¿Para cuándo?</legend>
          <label>
            <input type="radio" name="cuando" checked={!para} onChange={() => setHora("")} />
            <span>Lo antes posible</span>
          </label>
          <label>
            <input type="radio" name="cuando" checked={Boolean(para)} onChange={() => setHora(horas[0])} />
            <span>Más tarde</span>
          </label>
        </fieldset>
      )}
      {para && (
        <div className="campo">
          <label htmlFor="para">{d.inmediato ? "¿A qué hora?" : `¿A qué hora, ${diaDe(d.horas[0], ahora)}?`}</label>
          <select id="para" name="para" value={para} onChange={(e) => setHora(e.target.value)} aria-invalid={Boolean(errores.para)} aria-describedby={errores.para ? "e-para" : undefined}>
            {!horas.includes(para) && (
              <option value={para} disabled={!vigente}>
                {horaDe(new Date(para))}
                {!vigente && ", ya no alcanza"}
              </option>
            )}
            {horas.map((h) => (
              <option key={h} value={h}>
                {horaDe(new Date(h))}
              </option>
            ))}
          </select>
        </div>
      )}
      {errores.para && (
        <p className="campo-error" id="e-para">
          {errores.para}
        </p>
      )}

      <Campo nombre="nombre" etiqueta="Tu nombre" error={errores.nombre} defaultValue={antes?.nombre} autoComplete="name" maxLength={60} />
      <Campo nombre="telefono" etiqueta="Tu teléfono, por si hay que llamarte" error={errores.telefono} defaultValue={antes?.telefono} type="tel" autoComplete="tel" maxLength={24} />

      {pagos.length > 1 && (
        <fieldset className="opciones">
          <legend>¿Cómo vas a pagar?</legend>
          {pagos.map((p) => (
            <label key={p.id}>
              <input type="radio" name="pago" value={p.id} checked={pago === p.id} onChange={() => setPago(p.id)} />
              <span>{p.nombre}</span>
            </label>
          ))}
        </fieldset>
      )}
      {errores.pago && <p className="campo-error">{errores.pago}</p>}
      {domicilio && pago === "efectivo" && (
        <Campo nombre="pagaCon" etiqueta="¿Con cuánto vas a pagar? Para llevarte cambio (opcional)" error={errores.pagaCon} inputMode="numeric" placeholder="$" maxLength={8} />
      )}

      <footer>
        <dl className="cuenta">
          {domicilio && (
            <>
              <dt>Tu pedido</dt>
              <dd>{pesos(total)}</dd>
              <dt>Envío</dt>
              <dd>{envio === null ? "te lo confirmamos" : envio === 0 ? "gratis" : pesos(envio)}</dd>
            </>
          )}
          <dt className="cuenta-total">{envio === null ? "Total sin envío" : "Total"}</dt>
          <dd className="cuenta-total">{pesos(total + (envio ?? 0))}</dd>
        </dl>
        <p className="hoja-ayuda">
          {pagos.length === 1 && `Solo aceptamos ${pagos[0].nombre.toLowerCase()}. `}
          {alPagar[entrega]} En la siguiente pantalla verás cuando lo aceptemos y a qué hora estará.
        </p>
        <p className="falla" role="alert">
          {errores.pedido ?? falla}
        </p>
        <button type="submit" className="boton" aria-disabled={enviando}>
          {enviando ? "Enviando…" : "Enviar pedido"}
        </button>
        <p className="hoja-ayuda">
          Usamos tus datos solo para este pedido.{" "}
          <a href="/privacidad" target="_blank">
            Aviso de privacidad
          </a>
        </p>
      </footer>
    </form>
  );
}

function Campo({ nombre, etiqueta, error, ...input }: { nombre: string; etiqueta: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="campo">
      <label htmlFor={nombre}>{etiqueta}</label>
      <input id={nombre} name={nombre} aria-invalid={Boolean(error)} aria-describedby={error ? `e-${nombre}` : undefined} {...input} />
      {error && (
        <p className="campo-error" id={`e-${nombre}`}>
          {error}
        </p>
      )}
    </div>
  );
}

function Ubicacion({ valor, alCambiar }: { valor: Solicitud["ubicacion"]; alCambiar: (u: Solicitud["ubicacion"]) => void }) {
  const [aviso, setAviso] = useState("");
  const buscar = () => {
    if (!navigator.geolocation) return setAviso("Este navegador no comparte la ubicación. Escribe bien las señas.");
    setAviso("Buscando dónde estás…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (coords.accuracy > 1000) return setAviso("La ubicación salió muy imprecisa. Mejor escribe bien las señas.");
        alCambiar({ lat: coords.latitude, lng: coords.longitude });
        setAviso("Tu ubicación va con el pedido. Úsala solo si estás donde lo quieres recibir.");
      },
      () => setAviso("No pudimos leer tu ubicación. Escribe bien las señas."),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  };
  return (
    <div className="ubicacion">
      <button
        type="button"
        className="boton-texto"
        onClick={() => {
          if (!valor) return buscar();
          alCambiar(null);
          setAviso("");
        }}
      >
        {valor ? "Quitar mi ubicación" : "Agregar mi ubicación"}
      </button>
      <p className="hoja-ayuda" role="status">
        {aviso}
      </p>
    </div>
  );
}
