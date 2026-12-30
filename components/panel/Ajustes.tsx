"use client";

import { useEffect, useRef, useState } from "react";
import { permiso, probarAvisos, type Soporte } from "@/lib/avisos";
import { api } from "@/lib/cliente";
import { formasDePago } from "@/lib/datos";
import type { PedidoPanel } from "@/lib/estados";
import { diaDe, laHora } from "@/lib/horario";
import { maxMesas } from "@/lib/mesas";
import { preferir, usePreferencias } from "@/lib/preferencias";
import type { Equipo } from "@/lib/servidor/sesion";
import type { Tienda } from "@/lib/tienda";
import { despertarTimbre, sonarTimbre } from "@/lib/timbre";
import { ActivarAvisos } from "./ActivarAvisos";
import { Calendario } from "./Calendario";
import { Contador } from "./Contador";
import { Interruptor } from "./Interruptor";
import { alFallar } from "./Panel";

type Props = { tienda: Tienda; ahora: Date; pedidos: PedidoPanel[]; llave: string; soporte: Soporte | null; alCambiar: (t: Tienda) => void };

export function Ajustes({ tienda, ahora, pedidos, llave, soporte, alCambiar }: Props) {
  const [guardado, setGuardado] = useState<{ texto: string; mal?: boolean } | null>(null);
  const [envio, setEnvio] = useState(String(tienda.envio ?? ""));
  const [mesas, setMesas] = useState(tienda.mesas);
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);

  const guardar = async (cambios: Record<string, unknown>) => {
    try {
      alCambiar((await api<{ tienda: Tienda }>("panel/ajustes", "PATCH", cambios)).tienda);
      setGuardado({ texto: "Guardado. La página ya lo tiene." });
    } catch (e) {
      setGuardado({ texto: alFallar(e), mal: true });
    }
  };
  /** De 0 a 12 son doce toques: se guarda cuando dejan de tocar. */
  const guardarMesas = (n: number) => {
    setMesas(n);
    clearTimeout(espera.current);
    espera.current = setTimeout(() => guardar({ mesas: n }), 700);
  };
  const guardarEnvio = () => {
    const limpio = envio.replace(/[$,\s]/g, "");
    const valor = limpio ? Number(limpio) : null;
    if (valor !== tienda.envio) guardar({ envio: valor });
  };

  return (
    <div className="ajustes">
      <section aria-labelledby="t-dias">
        <h2 id="t-dias">Días que abren</h2>
        <p className="ajustes-texto">Toca un día para cerrarlo, abrirlo o cambiarle la hora. En un día cerrado la página no recibe pedidos, ni siquiera para otra fecha.</p>
        <Calendario tienda={tienda} ahora={ahora} pedidos={pedidos} alCambiar={alCambiar} />
      </section>

      <section aria-labelledby="t-pedidos">
        <h2 id="t-pedidos">Pedidos</h2>
        <Interruptor puesto={tienda.domicilio} alCambiar={(domicilio) => guardar({ domicilio })} titulo="Servicio a domicilio" texto="Apágalo cuando no haya quien reparta." />
        {tienda.domicilio && (
          <div className="ajuste">
            <label htmlFor="envio">
              <strong>Costo del envío</strong>
              <span>Déjalo vacío para decidirlo en cada pedido.</span>
            </label>
            <input
              id="envio"
              inputMode="numeric"
              placeholder="$"
              maxLength={5}
              value={envio}
              onChange={(e) => setEnvio(e.target.value)}
              onBlur={guardarEnvio}
              onKeyDown={(e) => e.key === "Enter" && guardarEnvio()}
            />
          </div>
        )}
        <fieldset className="ajuste">
          <legend>
            <strong>Tiempo normal de un pedido</strong>
            <span>Aparece escogido al aceptar. Lo puedes cambiar en cada uno.</span>
          </legend>
          <div className="comanda-minutos">
            {[...new Set([20, 30, 45, 60, tienda.minutos])]
              .sort((a, b) => a - b)
              .map((m) => (
                <label key={m}>
                  <input type="radio" name="minutos" checked={tienda.minutos === m} onChange={() => guardar({ minutos: m })} />
                  <span>{m} min</span>
                </label>
              ))}
          </div>
        </fieldset>
        <fieldset className="ajuste">
          <legend>
            <strong>Formas de pago</strong>
            <span>El cliente escoge entre las que dejes marcadas.</span>
          </legend>
          <div className="comanda-minutos ajuste-pagos">
            {formasDePago.map((f) => {
              const puesta = tienda.pagos.includes(f.id);
              return (
                <label key={f.id}>
                  <input
                    type="checkbox"
                    checked={puesta}
                    onChange={() => guardar({ pagos: puesta ? tienda.pagos.filter((p) => p !== f.id) : [...tienda.pagos, f.id] })}
                  />
                  <span>{f.nombre}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <div className="ajuste">
          <p>
            <strong>Mesas</strong>
            <span>Cuántas hay para comer ahí. Cada una lleva su cuenta en «Mesas».</span>
          </p>
          <Contador valor={mesas} max={maxMesas} alCambiar={guardarMesas} de="mesas" />
        </div>
        <p className={guardado?.mal ? "falla" : "ajustes-guardado"} role="status">
          {guardado?.texto}
        </p>
      </section>

      <EsteEquipo llave={llave} soporte={soporte} />
      <Acceso />
    </div>
  );
}

function EsteEquipo({ llave, soporte }: { llave: string; soporte: Soporte | null }) {
  const p = usePreferencias();
  const [prueba, setPrueba] = useState("");
  const activos = p.avisos && permiso() === "granted";
  return (
    <section aria-labelledby="t-equipo">
      <h2 id="t-equipo">En este equipo</h2>
      <Interruptor puesto={p.timbre} alCambiar={(timbre) => preferir({ timbre })} titulo="Timbre" texto="Con el panel abierto, suena al llegar un pedido y cada minuto hasta que contesten." />
      <Interruptor puesto={p.pantalla} alCambiar={(pantalla) => preferir({ pantalla })} titulo="Pantalla encendida" texto="No se apaga sola mientras estén abiertos o haya pedidos." />
      {soporte === "no" && <p className="ajuste">Este navegador no permite avisos. Usa Chrome, Edge, Firefox o Safari.</p>}
      {activos ? (
        <>
          <Interruptor
            puesto
            alCambiar={() => {
              preferir({ avisos: false });
              api("panel/avisos", "DELETE").catch(alFallar);
            }}
            titulo="Avisos"
            texto="Llegan aunque el panel esté cerrado o el celular guardado."
          />
          <div className="ajustes-pruebas">
            <button
              type="button"
              className="boton-texto"
              onClick={() => {
                setPrueba("Mandando el aviso…");
                probarAvisos("panel/avisos", llave).then(
                  () => setPrueba("Enviado. Si no lo ves en unos segundos, revisa que el sistema permita notificaciones de este navegador."),
                  (e) => setPrueba(alFallar(e)),
                );
              }}
            >
              Mandar un aviso de prueba
            </button>
            <button
              type="button"
              className="boton-texto"
              onClick={() => {
                despertarTimbre();
                setTimeout(sonarTimbre, 100);
              }}
            >
              Probar el timbre
            </button>
          </div>
        </>
      ) : (
        soporte && soporte !== "no" && <ActivarAvisos llave={llave} soporte={soporte} />
      )}
      <p className="ajustes-guardado" role="status">
        {prueba}
      </p>
    </section>
  );
}

const consultarEquipos = () => api<{ equipos: Equipo[] }>("panel/ajustes").then((r) => ({ lista: r.equipos, ahora: new Date() }));

function Acceso() {
  const [equipos, setEquipos] = useState<{ lista: Equipo[]; ahora: Date } | null>(null);
  const [mensaje, setMensaje] = useState<{ texto: string; mal?: boolean } | null>(null);
  const [cambiando, setCambiando] = useState(false);

  useEffect(() => {
    consultarEquipos().then(setEquipos, alFallar);
  }, []);

  const salir = (todas: boolean) =>
    api("panel/salir", "POST", { todas }).then(
      () => location.reload(),
      (e) => setMensaje({ texto: alFallar(e), mal: true }),
    );

  return (
    <section aria-labelledby="t-acceso">
      <h2 id="t-acceso">Quién puede entrar</h2>
      <p className="ajustes-texto">Cualquiera con la contraseña, desde esta misma dirección. Estos equipos tienen la sesión abierta:</p>
      <ul className="equipos">
        {equipos?.lista.map((e, i) => (
          <li key={i}>
            <strong>{e.nombre}</strong>
            <span>
              {e.este ? "Es este" : `Visto ${diaDe(new Date(e.vistoEn), equipos.ahora)} a ${laHora(new Date(e.vistoEn))}`}
              {e.avisos && ", recibe avisos"}
            </span>
          </li>
        ))}
      </ul>

      {cambiando ? (
        <form
          className="ajustes-clave"
          onSubmit={async (e) => {
            e.preventDefault();
            const campos = new FormData(e.currentTarget);
            try {
              await api("panel/clave", "POST", { actual: campos.get("actual"), nueva: campos.get("nueva") });
              setCambiando(false);
              setMensaje({ texto: "Contraseña cambiada. Los demás equipos tienen que volver a entrar." });
              consultarEquipos().then(setEquipos, alFallar);
            } catch (e) {
              setMensaje({ texto: alFallar(e), mal: true });
            }
          }}
        >
          <input type="text" name="usuario" autoComplete="username" defaultValue="pizzeria" hidden readOnly />
          <div className="campo">
            <label htmlFor="actual">Contraseña actual</label>
            <input id="actual" name="actual" type="password" autoComplete="current-password" required />
          </div>
          <div className="campo">
            <label htmlFor="nueva">Contraseña nueva, de 8 letras o más</label>
            <input id="nueva" name="nueva" type="password" autoComplete="new-password" minLength={8} required />
          </div>
          <div className="ajustes-pruebas">
            <button type="submit" className="boton">
              Guardar contraseña
            </button>
            <button type="button" className="boton-texto" onClick={() => setCambiando(false)}>
              Dejar la de siempre
            </button>
          </div>
        </form>
      ) : (
        <div className="ajustes-pruebas">
          <button type="button" className="boton-texto" onClick={() => setCambiando(true)}>
            Cambiar la contraseña
          </button>
          <button type="button" className="boton-texto" onClick={() => salir(false)}>
            Salir en este equipo
          </button>
          <button type="button" className="boton-texto" onClick={() => salir(true)}>
            Salir en todos
          </button>
        </div>
      )}
      <p className={mensaje?.mal ? "falla" : "ajustes-guardado"} role="status">
        {mensaje?.texto}
      </p>
    </section>
  );
}
