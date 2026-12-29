"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { api } from "@/lib/cliente";
import { horario, jornada, type Horas } from "@/lib/datos";
import { terminado, type PedidoPanel } from "@/lib/estados";
import { festivoDe } from "@/lib/festivos";
import { claveDeDia, deHoraAHora, dias, estadoEn, hora, horasDe, meses, modoVigente, momento, porConfirmar, reloj } from "@/lib/horario";
import type { Tienda } from "@/lib/tienda";
import { Interruptor } from "./Interruptor";
import { alFallar } from "./Panel";

type Props = { tienda: Tienda; ahora: Date; pedidos: PedidoPanel[]; alCambiar: (t: Tienda) => void };

const MEDIODIA = 12 * 60;
const pasos: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
/** Con qué horas se abre un día en el que normalmente no hay servicio. */
const alAbrir: Horas = { abre: 17, cierra: 22 };

/** Lugar de la semana, con el lunes primero: de 0 a 6. */
const columna = (fecha: Date) => (reloj(fecha).dia + 6) % 7;
const mayuscula = (t: string) => t[0].toUpperCase() + t.slice(1);
const rango = (desde: number, hasta: number) => Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i);
const nombreDe = (fecha: Date) => `${dias[reloj(fecha).dia]} ${reloj(fecha).numero} de ${meses[reloj(fecha).mes]}`;

/** Los días por venir, un arreglo por mes. El primero es hoy. */
function mesesDesde(ahora: Date, cuantos: number) {
  const todos: Date[][] = [];
  for (let mas = 0; ; mas++) {
    const fecha = momento(ahora, mas, MEDIODIA);
    if (!mas || reloj(fecha).numero === 1) {
      if (todos.length === cuantos) return todos;
      todos.push([]);
    }
    todos.at(-1)!.push(fecha);
  }
}

/** Cómo queda un día. Para hoy cuenta también lo que se haya puesto a mano con «Cambiar». */
function comoQueda(tienda: Tienda, fecha: Date, ahora: Date) {
  const dia = claveDeDia(fecha);
  const siempre = horario[reloj(fecha).dia];
  const horas = horasDe(tienda, fecha);
  const modo = dia === claveDeDia(ahora) ? modoVigente(tienda, ahora) : "horario";
  const aMano = modo === "abierto" || modo === "cerrado";
  const abren = aMano ? modo === "abierto" : Boolean(horas);
  return {
    dia,
    siempre,
    horas,
    aMano,
    abren,
    distinto: abren !== Boolean(siempre) || (abren && !aMano && (horas?.abre !== siempre?.abre || horas?.cierra !== siempre?.cierra)),
    duda: !aMano && porConfirmar(tienda, fecha),
  };
}

export function Calendario({ tienda, ahora, pedidos, alCambiar }: Props) {
  const [cuantos, setCuantos] = useState(2);
  const [elegido, setElegido] = useState<string | null>(null);
  const [enfocado, setEnfocado] = useState<string | null>(null);
  const bloques = mesesDesde(ahora, cuantos);
  const visibles = bloques.flat();
  const hoy = claveDeDia(ahora);
  // Con el teclado se entra a un solo día y de ahí se camina con las flechas.
  const entrada = visibles.some((f) => claveDeDia(f) === enfocado) ? enfocado : hoy;

  const caminar = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const boton = (e.target as HTMLElement).closest(".calendario-dia");
    if (!boton || !pasos[e.key]) return;
    e.preventDefault();
    const botones = [...e.currentTarget.querySelectorAll<HTMLElement>(".calendario-dia")];
    botones[botones.findIndex((b) => b === boton) + pasos[e.key]]?.focus();
  };

  return (
    <>
      <div className="calendario" onKeyDown={caminar}>
        {bloques.map((mes) => {
          const nombre = mayuscula(meses[reloj(mes[0]).mes]);
          const festivos = mes.filter((f) => festivoDe(claveDeDia(f)));
          return (
            <div key={claveDeDia(mes[0]).slice(0, 7)} role="group" aria-label={nombre}>
              <h3>{nombre}</h3>
              <div className="calendario-mes">
                {["L", "M", "M", "J", "V", "S", "D"].map((letra, i) => (
                  <span key={i} className="calendario-letra" aria-hidden="true">
                    {letra}
                  </span>
                ))}
                {mes.map((fecha, i) => {
                  const { dia, horas, aMano, abren, distinto, duda } = comoQueda(tienda, fecha, ahora);
                  const festivo = festivoDe(dia);
                  const terminaLaSemana = columna(fecha) === 6 || i === mes.length - 1;
                  const suFicha = terminaLaSemana && mes.slice(Math.max(0, i - columna(fecha)), i + 1).find((f) => claveDeDia(f) === elegido);
                  return (
                    <Fragment key={dia}>
                      <button
                        type="button"
                        className="calendario-dia"
                        style={i ? undefined : { gridColumnStart: columna(fecha) + 1 }}
                        data-abren={abren || undefined}
                        tabIndex={dia === entrada ? 0 : -1}
                        aria-expanded={dia === elegido}
                        aria-controls={dia === elegido ? "ficha-del-dia" : undefined}
                        aria-label={[dia === hoy && "Hoy", nombreDe(fecha), festivo, duda ? "por confirmar" : !abren ? "cerrado" : aMano || !horas ? "abierto ahora" : `abren ${deHoraAHora(horas)}`].filter(Boolean).join(", ")}
                        onFocus={() => setEnfocado(dia)}
                        onClick={() => setElegido(dia === elegido ? null : dia)}
                      >
                        {reloj(fecha).numero}
                        {dia === hoy && <span className="calendario-hoy">hoy</span>}
                        {(duda || distinto) && <Marca duda={duda} />}
                      </button>
                      {suFicha && <Ficha key={elegido} fecha={suFicha} tienda={tienda} ahora={ahora} pedidos={pedidos} alCambiar={alCambiar} />}
                    </Fragment>
                  );
                })}
              </div>
              {/* Como en los calendarios de papel. Quien lo escucha ya oyó el nombre en cada día. */}
              {festivos.length > 0 && (
                <ul className="calendario-festivos" aria-hidden="true">
                  {festivos.map((f) => (
                    <li key={claveDeDia(f)}>
                      <strong>{reloj(f).numero}</strong> {festivoDe(claveDeDia(f))}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      <ul className="calendario-claves" aria-hidden="true">
        <li>
          <span className="calendario-muestra" data-abren />
          Abren
        </li>
        <li>
          <span className="calendario-muestra" />
          Cerrado
        </li>
        <li>
          <Marca />
          Distinto a lo normal
        </li>
        {visibles.some((f) => comoQueda(tienda, f, ahora).duda) && (
          <li>
            <Marca duda />
            Festivo por confirmar
          </li>
        )}
      </ul>
      {cuantos < 12 && (
        <button type="button" className="boton-texto" onClick={() => setCuantos(cuantos + 1)}>
          Ver {meses[reloj(momento(visibles.at(-1)!, 1, MEDIODIA)).mes]}
        </button>
      )}
    </>
  );
}

const Marca = ({ duda = false }) => (
  <span className="calendario-marca" data-duda={duda || undefined}>
    {duda && "?"}
  </span>
);

/** Lo que se puede cambiar de un día. Se abre debajo de su semana. */
function Ficha({ fecha, tienda, ahora, pedidos, alCambiar }: Props & { fecha: Date }) {
  const caja = useRef<HTMLDivElement>(null);
  const [mensaje, setMensaje] = useState<{ texto: string; mal?: boolean } | null>(null);
  const { dia, siempre, horas, aMano, abren, distinto, duda } = comoQueda(tienda, fecha, ahora);
  const festivo = festivoDe(dia);
  /** Un festivo ya contestado se puede volver a dejar en duda, por si fue un error o cambian de opinión. */
  const contestado = Boolean(festivo && siempre && !aMano && tienda.dias[dia]);
  const nombre = dias[reloj(fecha).dia].toLowerCase();
  const encargados = pedidos.filter((p) => !terminado(p.estado) && claveDeDia(new Date(p.para ?? p.creadoEn)) === dia).length;

  // En el celular puede abrirse fuera de la vista.
  useEffect(() => {
    caja.current?.scrollIntoView({ block: "nearest" });
  }, []);

  const guardar = async (valor: Horas | "cerrado" | null) => {
    try {
      // Si hoy lo habían abierto o cerrado a mano, vale lo último que se decidió.
      const r = await api<{ tienda: Tienda }>("panel/ajustes", "PATCH", { dias: { [dia]: valor }, ...(aMano && { modo: "horario" }) });
      alCambiar(r.tienda);
      setMensaje({ texto: "Guardado. La página ya lo tiene." });
      // Al contestar, la pregunta desaparece junto con el botón que se tocó. Al dejarlo en duda, igual.
      if (duda || !valor) caja.current?.focus({ preventScroll: true });
    } catch (e) {
      setMensaje({ texto: alFallar(e), mal: true });
    }
  };

  return (
    <div ref={caja} className="calendario-ficha" id="ficha-del-dia" role="group" aria-labelledby="t-ficha" tabIndex={-1}>
      <h4 id="t-ficha">
        {nombreDe(fecha)}
        {festivo && `, ${festivo}`}
      </h4>
      {duda ? (
        <>
          <p>Si nadie contesta, ese día la página recibe pedidos como siempre y pide llamar antes de venir. ¿Van a abrir {deHoraAHora(siempre!)}?</p>
          <div className="calendario-respuestas">
            <button type="button" onClick={() => guardar(siempre!)}>
              Sí abrimos
            </button>
            <button type="button" onClick={() => guardar("cerrado")}>
              No abrimos
            </button>
          </div>
        </>
      ) : (
        <>
          <Interruptor
            puesto={abren}
            alCambiar={(abrir) => guardar(abrir ? (siempre ?? alAbrir) : "cerrado")}
            titulo="Abren este día"
            texto={abren ? "Se puede pedir en la página." : "No se puede pedir en la página."}
          />
          {abren && aMano && <p>{estadoEn(tienda, ahora).texto}</p>}
          {abren && !aMano && horas && (
            <div className="calendario-horas">
              <label>
                Abren
                <select
                  value={horas.abre}
                  onChange={(e) => {
                    const abre = Number(e.target.value);
                    guardar({ abre, cierra: abre < horas.cierra ? horas.cierra : Math.min(abre + horas.cierra - horas.abre, jornada.hasta) });
                  }}
                >
                  {rango(jornada.desde, jornada.hasta - 1).map((h) => (
                    <option key={h} value={h}>
                      {hora(h)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Cierran
                <select value={horas.cierra} onChange={(e) => guardar({ abre: horas.abre, cierra: Number(e.target.value) })}>
                  {rango(horas.abre + 1, jornada.hasta).map((h) => (
                    <option key={h} value={h}>
                      {hora(h)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
          {distinto && (
            <p>
              Normalmente los {nombre.endsWith("s") ? nombre : `${nombre}s`} {siempre ? `abren ${deHoraAHora(siempre)}` : "no abren."}
            </p>
          )}
          {!abren && encargados > 0 && (
            <p className="calendario-ojo">
              Ya hay {encargados === 1 ? "un pedido" : `${encargados} pedidos`} para ese día. {encargados === 1 ? "Cancélalo" : "Cancélalos"} en «Pedidos» para que el cliente se entere.
            </p>
          )}
          {contestado && (
            <button type="button" className="boton-texto" onClick={() => guardar(null)}>
              Todavía no sabemos
            </button>
          )}
        </>
      )}
      <p className={mensaje?.mal ? "falla" : "ajustes-guardado"} role="status">
        {mensaje?.texto}
      </p>
    </div>
  );
}
