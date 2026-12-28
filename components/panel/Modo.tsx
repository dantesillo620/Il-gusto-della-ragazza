"use client";

import { useRef, useState } from "react";
import { api, mensajeDe } from "@/lib/cliente";
import { cuandoEs, estadoEn, laHora, modoVigente } from "@/lib/horario";
import { vencimiento, type Modo, type Tienda } from "@/lib/tienda";
import { Icono } from "../Iconos";

/** "hasta las 7:30 p.m.", "hasta mañana a la 1 a.m." o "hasta que la quites" */
export const hastaCuando = (tienda: Tienda, ahora: Date) => `hasta ${tienda.hasta ? cuandoEs(new Date(tienda.hasta), ahora) : "que la quites"}`;

/** Cómo está la pizzería en este momento, y el botón para cambiarlo. */
export function ModoDeLaTienda({ tienda, ahora, alCambiar, verCalendario }: { tienda: Tienda; ahora: Date; alCambiar: (t: Tienda) => void; verCalendario: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [ocupado, setOcupado] = useState(false);
  const [falla, setFalla] = useState("");
  const modo = modoVigente(tienda, ahora);
  const estado = estadoEn(tienda, ahora);
  const normal = estadoEn({ ...tienda, modo: "horario", hasta: null }, ahora);

  const poner = async (nuevo: Modo, duracion?: number) => {
    if (ocupado) return;
    setOcupado(true);
    setFalla("");
    try {
      alCambiar((await api<{ tienda: Tienda }>("panel/ajustes", "PATCH", { modo: nuevo, duracion })).tienda);
      dialogo.current?.close();
    } catch (e) {
      setFalla(mensajeDe(e));
    }
    setOcupado(false);
  };

  const opcion = (de: Modo, titulo: string, texto: string) => (
    <button type="button" className="modo-opcion" aria-pressed={modo === de} onClick={() => poner(de)}>
      <strong>{titulo}</strong>
      <span>{texto}</span>
    </button>
  );

  return (
    <>
      <button type="button" className="modo" data-modo={modo === "pausa" ? "pausa" : estado.abierto ? "abierto" : "cerrado"} onClick={() => dialogo.current?.showModal()}>
        <span className="modo-luz" aria-hidden="true" />
        <span className="modo-corto">{modo === "pausa" ? "En pausa" : estado.abierto ? "Abierto" : "Cerrado"}</span>
        <span className="modo-largo">{modo === "pausa" ? `En pausa ${hastaCuando(tienda, ahora)}` : estado.texto}</span>
        <span className="modo-cambiar">Cambiar</span>
      </button>

      <dialog ref={dialogo} className="aviso" aria-labelledby="t-modo" onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
        <div>
          <header>
            <h2 id="t-modo">¿Reciben pedidos?</h2>
            <button type="button" className="hoja-cerrar" aria-label="Cerrar" onClick={() => dialogo.current?.close()}>
              <Icono de="cerrar" />
            </button>
          </header>
          {opcion("horario", "Según el horario", normal.texto)}
          {opcion("abierto", "Abierto ahora", `Aunque hoy no toque. Vuelve al horario a ${laHora(vencimiento("abierto", null, ahora)!)}`)}
          {opcion("cerrado", "Cerrado por hoy", "Solo hoy. Mañana vuelve al horario.")}
          <div className="modo-opcion" aria-current={modo === "pausa" || undefined}>
            <strong>Pausar los pedidos en línea</strong>
            <span>La página avisa que intenten más tarde o llamen.</span>
            <div>
              <button type="button" onClick={() => poner("pausa", 30)}>
                30 min
              </button>
              <button type="button" onClick={() => poner("pausa", 60)}>
                1 hora
              </button>
              <button type="button" onClick={() => poner("pausa")}>
                Hasta que la quite
              </button>
            </div>
          </div>
          <button
            type="button"
            className="boton-texto"
            onClick={() => {
              dialogo.current?.close();
              verCalendario();
            }}
          >
            Cerrar o abrir otro día
          </button>
          {falla && (
            <p className="falla" role="alert">
              {falla}
            </p>
          )}
        </div>
      </dialog>
    </>
  );
}
