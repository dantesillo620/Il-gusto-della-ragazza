"use client";

import { useState } from "react";
import { ingredientesDe, nombreDeEntrega, resumenDe } from "@/lib/carta";
import { formasDePago, negocio, pesos } from "@/lib/datos";
import { alHacer, sePuedeCorregir, totalConEnvio, type Accion, type PedidoPanel } from "@/lib/estados";
import { dentroDe, diaDe, laHora, MINUTO, rato } from "@/lib/horario";
import { quienEs } from "@/lib/mesas";
import { sinNombre, telefonoLegible } from "@/lib/solicitud";
import type { Tienda } from "@/lib/tienda";
import { PizzaDibujada } from "../Pizza";

export type Mover = (pedido: PedidoPanel, accion: Accion | "hora", datos?: Record<string, unknown>) => void;

type Props = {
  pedido: PedidoPanel;
  ahora: number;
  tienda: Tienda;
  ocupado: boolean;
  /** Su mesa ya había pedido antes. */
  otraVez?: boolean;
  mover: Mover;
  corregir: (p: PedidoPanel) => void;
  sentar: (p: PedidoPanel) => void;
  cancelar: (p: PedidoPanel) => void;
};

const siguiente: Partial<Record<PedidoPanel["estado"], [Accion, string]>> = {
  aceptado: ["empezar", "Empezar a preparar"],
  preparando: ["lista", "Ya está listo"],
  en_camino: ["entregar", "Entregado"],
};

export function Comanda({ pedido: p, ahora, tienda, ocupado, otraVez, mover, corregir, sentar, cancelar }: Props) {
  const [ajustando, setAjustando] = useState(false);
  const { estado } = p;
  const paraCocinar = estado === "nuevo" || estado === "aceptado" || estado === "preparando";
  const [accion, etiqueta] = estado === "listo" ? (p.entrega === "domicilio" ? (["salio", "Salió a entregar"] as const) : (["entregar", "Entregado"] as const)) : (siguiente[estado] ?? []);

  return (
    <article className="comanda" data-estado={estado} aria-label={`Pedido ${p.numero}, de ${quienEs(p)}`}>
      <header>
        <h3>{quienEs(p)}</h3>
        <p className="comanda-numero">{p.numero}</p>
        <p className="comanda-tipo">{!p.mesa ? nombreDeEntrega(p.entrega) : otraVez ? "Pidieron más" : p.nombre === sinNombre ? "Comer ahí" : p.nombre}</p>
        <Tiempo pedido={p} ahora={ahora} minutos={tienda.minutos} />
      </header>

      <div className="comanda-cuerpo">
        {paraCocinar ? <Renglones pedido={p} /> : <p className="comanda-resumen">{resumenDe(p.renglones)}</p>}
        {p.nota && paraCocinar && <p className="comanda-nota">{p.nota}</p>}

        {estado === "cancelado" ? (
          <p>El cliente lo canceló. No hay que prepararlo.</p>
        ) : p.mesa ? (
          p.cobradoEn && <p>Ya está pagado.</p>
        ) : estado === "aceptado" || estado === "preparando" ? (
          <details>
            <summary>{p.direccion ? (p.telefono ? "Dirección, teléfono y pago" : "Dirección y pago") : p.telefono ? "Teléfono y pago" : "Total y pago"}</summary>
            <Entregar pedido={p} />
          </details>
        ) : (
          <Entregar pedido={p} />
        )}
      </div>

      {estado === "nuevo" && <Aceptar pedido={p} ahora={ahora} tienda={tienda} ocupado={ocupado} mover={mover} />}
      {ajustando && estado === "preparando" && (
        <fieldset className="comanda-minutos">
          <legend>Estará listo en</legend>
          {[5, 10, 15, 20, 30, 45].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                mover(p, "hora", { minutos: m });
                setAjustando(false);
              }}
            >
              {m} min
            </button>
          ))}
        </fieldset>
      )}

      <footer>
        {accion && (
          <button type="button" className="boton" aria-disabled={ocupado} onClick={() => mover(p, accion)}>
            {ocupado ? "Guardando…" : etiqueta}
          </button>
        )}
        <div>
          {estado === "preparando" && (
            <button type="button" className="boton-texto" aria-expanded={ajustando} onClick={() => setAjustando(!ajustando)}>
              Cambiar hora
            </button>
          )}
          {sePuedeCorregir(p) && (
            <button type="button" className="boton-texto" onClick={() => corregir(p)}>
              Corregir
            </button>
          )}
          {p.entrega === "aqui" && !p.mesa && (estado === "preparando" || estado === "listo") && tienda.mesas > 0 && (
            <button type="button" className="boton-texto" onClick={() => sentar(p)}>
              Poner en una mesa
            </button>
          )}
          {alHacer("regresar", p) && (
            <button type="button" className="boton-texto" onClick={() => mover(p, "regresar")}>
              Regresar un paso
            </button>
          )}
          {estado !== "cancelado" && (
            <button type="button" className="boton-texto" onClick={() => cancelar(p)}>
              {estado === "nuevo" ? "No se puede" : "Cancelar"}
            </button>
          )}
        </div>
      </footer>
    </article>
  );
}

/** Lo que importa del reloj en cada momento, y si ya corre prisa. */
function Tiempo({ pedido: p, ahora, minutos }: { pedido: PedidoPanel; ahora: number; minutos: number }) {
  const hoy = new Date(ahora);
  const prometida = p.listaA && new Date(p.listaA);
  let principal = "";
  let detalle = "";
  let prisa = false;

  if (p.estado === "nuevo") {
    const espera = ahora - Date.parse(p.creadoEn);
    principal = p.para ? `Para ${diaDe(new Date(p.para), hoy)} a ${laHora(new Date(p.para))}` : "Lo antes posible";
    detalle = espera < MINUTO ? "Acaba de llegar" : `Llegó hace ${rato(espera)}`;
    prisa = !p.para && espera > 4 * MINUTO;
  } else if (p.estado === "aceptado" && prometida) {
    const empezar = new Date(prometida.getTime() - minutos * MINUTO);
    principal = `Para ${diaDe(prometida, hoy)} a ${laHora(prometida)}`;
    prisa = ahora >= empezar.getTime();
    detalle = prisa ? "Ya toca empezarlo" : `Empieza a ${laHora(empezar)}`;
  } else if (p.estado === "preparando" && prometida) {
    const falta = prometida.getTime() - ahora;
    principal = `Para ${laHora(prometida)}`;
    prisa = falta < 0;
    detalle = Math.abs(falta) < MINUTO ? "Ya es hora" : prisa ? `Va ${rato(-falta)} tarde` : `Faltan ${rato(falta)}`;
  } else if (p.estado === "listo" && p.listoEn) {
    principal = "Listo";
    detalle = `Desde ${laHora(new Date(p.listoEn))}`;
  } else if (p.estado === "en_camino" && p.enCaminoEn) {
    principal = "En camino";
    detalle = `Salió a ${laHora(new Date(p.enCaminoEn))}`;
  } else {
    principal = "Cancelado";
  }
  return (
    <p className="comanda-tiempo" data-prisa={prisa || undefined}>
      <strong>{principal}</strong>
      <span>{detalle}</span>
    </p>
  );
}

export function Renglones({ pedido }: { pedido: PedidoPanel }) {
  return (
    <ul className="comanda-lista">
      {pedido.renglones.map((r) => {
        const dibujo = ingredientesDe(r.clave);
        return (
          <li key={r.clave}>
            <span className="comanda-cuantas">{r.cantidad}</span>
            <div>
              <h4>{r.nombre}</h4>
              {r.detalle && <p>{r.detalle}</p>}
            </div>
            {dibujo && <PizzaDibujada {...dibujo} />}
          </li>
        );
      })}
    </ul>
  );
}

/** Distancia en línea recta desde la pizzería. */
function distancia({ lat, lng }: { lat: number; lng: number }) {
  const rad = Math.PI / 180;
  const { lat: a, lng: b } = negocio.coordenadas;
  const x = (lng - b) * rad * Math.cos(((lat + a) / 2) * rad);
  const y = (lat - a) * rad;
  const m = Math.hypot(x, y) * 6_371_000;
  return m < 950 ? `${Math.max(1, Math.round(m / 50)) * 50} m` : `${(m / 1000).toFixed(m < 9_950 ? 1 : 0)} km`;
}

/** Todo lo que hace falta para entregarlo y cobrarlo. */
export function Entregar({ pedido: p }: { pedido: PedidoPanel }) {
  const total = totalConEnvio(p);
  const lugar = p.ubicacion ? `${p.ubicacion.lat},${p.ubicacion.lng}` : `${p.direccion}, Tapalpa, Jalisco`;
  return (
    <dl className="comanda-datos">
      {p.direccion && (
        <>
          <dt>Dirección</dt>
          <dd>
            {p.direccion}
            {p.referencias && <span>{p.referencias}</span>}
            <a className="comanda-mapa" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lugar)}`} target="_blank" rel="noopener">
              {p.ubicacion ? `Ver su ubicación, a ${distancia(p.ubicacion)} en línea recta` : "Buscar en el mapa"}
            </a>
          </dd>
        </>
      )}
      {p.telefono && (
        <>
          <dt>Teléfono</dt>
          <dd>
            <a href={`tel:${p.telefono}`}>{telefonoLegible(p.telefono)}</a>
          </dd>
        </>
      )}
      <dt>Total</dt>
      <dd>
        <strong>{pesos(total)}</strong>
        {p.entrega === "domicilio" && <span>{p.envio === null ? "Falta sumar el envío" : p.envio ? `Incluye ${pesos(p.envio)} de envío` : "Envío gratis"}</span>}
        <span>
          {formasDePago.find((f) => f.id === p.pago)?.nombre}
          {p.pagaCon && (p.pagaCon >= total ? `, paga con ${pesos(p.pagaCon)}: lleva ${pesos(p.pagaCon - total)} de cambio` : `, dijo que paga con ${pesos(p.pagaCon)}`)}
        </span>
      </dd>
    </dl>
  );
}

function Aceptar({ pedido: p, ahora, tienda, ocupado, mover }: Pick<Props, "pedido" | "ahora" | "tienda" | "ocupado" | "mover">) {
  const opciones = [...new Set([20, 30, 45, 60, tienda.minutos])].sort((a, b) => a - b);
  const [minutos, setMinutos] = useState(tienda.minutos);
  const [envio, setEnvio] = useState(String(p.envio ?? ""));
  const [falta, setFalta] = useState(false);
  const domicilio = p.entrega === "domicilio";
  const cuando = p.para ? new Date(p.para) : dentroDe(ahora, minutos);

  return (
    <form
      className="comanda-aceptar"
      onSubmit={(e) => {
        e.preventDefault();
        if (ocupado) return;
        const costo = Number(envio.replace(/[$,\s]/g, "") || NaN);
        if (domicilio && !(Number.isInteger(costo) && costo >= 0)) return setFalta(true);
        mover(p, "aceptar", { minutos, envio: domicilio ? costo : 0 });
      }}
    >
      {!p.para && (
        <fieldset className="comanda-minutos">
          <legend>{domicilio ? "Llega en" : "Estará listo en"}</legend>
          {opciones.map((m) => (
            <label key={m}>
              <input type="radio" name={`minutos-${p.numero}`} checked={minutos === m} onChange={() => setMinutos(m)} />
              <span>{m} min</span>
            </label>
          ))}
        </fieldset>
      )}
      {domicilio && (
        <div className="comanda-envio">
          <label htmlFor={`envio-${p.numero}`}>Costo del envío</label>
          <input
            id={`envio-${p.numero}`}
            inputMode="numeric"
            placeholder="$"
            maxLength={5}
            value={envio}
            onChange={(e) => {
              setEnvio(e.target.value);
              setFalta(false);
            }}
            aria-invalid={falta}
            aria-describedby={falta ? `falta-${p.numero}` : undefined}
          />
          {falta && (
            <p className="campo-error" id={`falta-${p.numero}`}>
              Escribe cuánto cobras por llevarlo. Si no cobras, pon 0.
            </p>
          )}
        </div>
      )}
      <button type="submit" className="boton" aria-disabled={ocupado}>
        {ocupado ? "Aceptando…" : `Aceptar para ${laHora(cuando)}`}
      </button>
    </form>
  );
}
