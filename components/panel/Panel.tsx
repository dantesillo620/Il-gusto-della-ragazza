"use client";

import { Activity, startTransition, useEffect, useRef, useState, ViewTransition } from "react";
import { useReloj } from "@/lib/ahora";
import { registrarAvisos, permiso, useSoporte } from "@/lib/avisos";
import { api, ErrorDeApi, mensajeDe } from "@/lib/cliente";
import { alHacer, terminado, type Accion, type EstadoPedido, type PedidoPanel } from "@/lib/estados";
import { cuandoEs, estadoEn, MINUTO, modoVigente } from "@/lib/horario";
import { usePreferencias } from "@/lib/preferencias";
import { useSondeo } from "@/lib/sondeo";
import { disponibilidad, type Tienda } from "@/lib/tienda";
import { despertarTimbre, usePantallaEncendida, useTimbre } from "@/lib/timbre";
import { Icono } from "../Iconos";
import { Logo } from "../Logo";
import { Ajustes } from "./Ajustes";
import { ActivarAvisos } from "./ActivarAvisos";
import { CancelarPedido } from "./Cancelar";
import { Comanda, type Mover } from "./Comanda";
import { Historial } from "./Historial";
import { hastaCuando, ModoDeLaTienda } from "./Modo";
import { Registrar } from "./Registrar";

type Grupo = { id: string; titulo: string; estados: EstadoPedido[]; vacio: string };

/** Lo que espera de un lado; lo que ya se está haciendo, del otro. Con la tablet acostada, el segundo lado se parte en dos columnas. */
const lados: Grupo[][] = [
  [
    { id: "nuevos", titulo: "Por contestar", estados: ["nuevo", "cancelado"], vacio: "Nadie está esperando respuesta." },
    { id: "despues", titulo: "Para más tarde", estados: ["aceptado"], vacio: "Nada apartado." },
  ],
  [
    { id: "cocina", titulo: "En preparación", estados: ["preparando"], vacio: "Nada en el horno." },
    { id: "listos", titulo: "Listos", estados: ["listo", "en_camino"], vacio: "Nada por entregar." },
  ],
];

const vistas = [
  ["pedidos", "Pedidos"],
  ["historial", "Historial"],
  ["ajustes", "Ajustes"],
] as const;

const hecho: Partial<Record<Accion | "hora", (p: PedidoPanel) => string>> = {
  empezar: (p) => `El pedido ${p.numero} pasó a preparación.`,
  lista: (p) => `El pedido ${p.numero} está listo.`,
  salio: (p) => `El pedido ${p.numero} va en camino.`,
  entregar: (p) => `El pedido ${p.numero} quedó entregado.`,
  cancelar: (p) => `Cancelaste el pedido ${p.numero}.`,
};

/** Cuántos esperan respuesta, en la pestaña y en el ícono de la pantalla de inicio. */
function marcarPendientes(n: number) {
  document.title = n ? `(${n}) Pedidos` : "Pedidos";
  if (n) navigator.setAppBadge?.(n).catch(() => {});
  else navigator.clearAppBadge?.().catch(() => {});
}

/** Sin sesión no hay nada que enseñar: se vuelve a cargar y aparece la entrada. */
export function alFallar(e: unknown) {
  if (e instanceof ErrorDeApi && e.estado === 401) location.reload();
  return mensajeDe(e);
}

export function Panel({ inicial, llave }: { inicial: { pedidos: PedidoPanel[]; tienda: Tienda; ahora: number; version: string }; llave: string }) {
  const [pedidos, setPedidos] = useState(inicial.pedidos);
  const [tienda, setTienda] = useState(inicial.tienda);
  const [ahora, ajustarReloj] = useReloj(inicial.ahora);
  const [vista, setVista] = useState<(typeof vistas)[number][0] | "registrar">("pedidos");
  const [corrigiendo, setCorrigiendo] = useState<PedidoPanel | null>(null);
  /** Cada pedido que se registra empieza en blanco. */
  const [borrador, setBorrador] = useState(0);
  const [sinConexion, setSinConexion] = useState(false);
  /** Una tablet siempre encendida nunca vuelve a cargar la página: hay que decirle que ya salió otra. */
  const [hayOtra, setHayOtra] = useState(false);
  const [ocupados, setOcupados] = useState<number[]>([]);
  const [cancelando, setCancelando] = useState<PedidoPanel | null>(null);
  const [nota, setNota] = useState<{ texto: string; deshacer?: PedidoPanel } | null>(null);
  /** Números de pedido que alguien ya vio: su timbre no vuelve a sonar. */
  const [vistos, setVistos] = useState<number[]>([]);
  const [despierto, setDespierto] = useState(false);
  const cambios = useRef(0);
  /** El intento del último registro que se quedó sin respuesta. */
  const perdido = useRef<string | null>(null);
  const prefiere = usePreferencias();
  const soporte = useSoporte();

  const estado = estadoEn(tienda, new Date(ahora));
  const { recibe } = disponibilidad(tienda, new Date(ahora));
  const enPausa = modoVigente(tienda, new Date(ahora)) === "pausa";
  const visibles = pedidos.filter((p) => !terminado(p.estado) || (p.canceladoPor === "cliente" && !vistos.includes(p.numero)));
  const nuevos = visibles.filter((p) => p.estado === "nuevo");
  const llaman = visibles.filter((p) => (p.estado === "nuevo" || p.estado === "cancelado") && !vistos.includes(p.numero));
  const hayMovimiento = estado.abierto || visibles.some((p) => !p.para || Date.parse(p.para) - ahora < 120 * MINUTO);

  const irA = (v: typeof vista, corregir: PedidoPanel | null = null) => {
    setVista(v);
    setCorrigiendo(corregir);
    // El aviso de lo último que se hizo taparía las teclas.
    if (v === "registrar") setNota(null);
    window.scrollTo({ top: 0, behavior: "instant" });
  };

  const alRegistrar = (p: PedidoPanel) => {
    cambios.current++;
    perdido.current = null;
    startTransition(() => setPedidos((l) => [...l.filter((x) => x.numero !== p.numero), p]));
    setBorrador((n) => n + 1);
    setNota({ texto: `El pedido ${p.numero} quedó registrado ${p.estado === "entregado" ? "como entregado." : `para ${cuandoEs(new Date(p.listaA!), new Date(ahora))}`}` });
    if (vista === "registrar" && !corrigiendo) irA("pedidos");
  };

  const consultar = async () => {
    const version = cambios.current;
    try {
      const r = await api<typeof inicial>("panel/pedidos");
      setSinConexion(false);
      setHayOtra(r.version !== inicial.version);
      ajustarReloj(r.ahora);
      const rescatado = r.pedidos.find((p) => p.intento === perdido.current);
      if (rescatado) return alRegistrar(rescatado);
      // Si mientras tanto se movió un pedido desde aquí, esta respuesta ya es vieja.
      if (version !== cambios.current) return;
      setTienda(r.tienda);
      if (JSON.stringify(r.pedidos) !== JSON.stringify(pedidos)) startTransition(() => setPedidos(r.pedidos));
    } catch (e) {
      alFallar(e);
      setSinConexion(e instanceof ErrorDeApi && e.estado === 0);
    }
  };
  // Fuera de horario y sin pedidos casi no se pregunta, para que la base de datos descanse.
  useSondeo(consultar, hayMovimiento ? 5_000 : 30 * MINUTO, hayMovimiento ? 15_000 : null);

  useTimbre(prefiere.timbre && despierto ? llaman.map((p) => p.numero) : [], estado.abierto);
  usePantallaEncendida(prefiere.pantalla && hayMovimiento);

  useEffect(() => {
    const tocar = () => {
      despertarTimbre();
      setDespierto(true);
    };
    window.addEventListener("pointerdown", tocar);
    window.addEventListener("keydown", tocar);
    return () => {
      window.removeEventListener("pointerdown", tocar);
      window.removeEventListener("keydown", tocar);
    };
  }, []);

  // La suscripción a los avisos va ligada a la sesión: se vuelve a registrar cada vez que se abre el panel.
  useEffect(() => {
    if (prefiere.avisos && permiso() === "granted") registrarAvisos("panel/avisos", llave).catch(console.warn);
  }, [prefiere.avisos, llave]);

  useEffect(() => marcarPendientes(nuevos.length), [nuevos.length]);

  useEffect(() => {
    if (!nota) return;
    const t = setTimeout(() => setNota(null), 8_000);
    return () => clearTimeout(t);
  }, [nota]);

  /** Lo que se cambia desde aquí vale más que una consulta que ya venía en camino. */
  const cambiarTienda = (t: Tienda) => {
    cambios.current++;
    setTienda(t);
  };

  const reemplazar = (p: PedidoPanel) => startTransition(() => setPedidos((l) => l.map((x) => (x.numero === p.numero ? p : x))));

  const mover: Mover = async (p, accion, datos) => {
    if (ocupados.includes(p.numero)) return;
    setOcupados((l) => [...l, p.numero]);
    cambios.current++;
    try {
      const r = await api<{ pedido: PedidoPanel }>(`panel/pedidos/${p.numero}`, "POST", { accion, desde: p.estado, ...datos });
      reemplazar(r.pedido);
      const texto = hecho[accion]?.(r.pedido);
      setNota(texto ? { texto, deshacer: alHacer("regresar", r.pedido) ? r.pedido : undefined } : null);
    } catch (e) {
      const texto = alFallar(e);
      if (e instanceof ErrorDeApi && e.datos.pedido) reemplazar(e.datos.pedido as PedidoPanel);
      setNota({ texto });
    }
    cambios.current++;
    setOcupados((l) => l.filter((n) => n !== p.numero));
  };

  const alCorregir = (p: PedidoPanel) => {
    cambios.current++;
    reemplazar(p);
    setNota({ texto: `Corregiste el pedido ${p.numero}.` });
    irA("pedidos");
  };

  const callar = () => setVistos((l) => [...l, ...llaman.map((p) => p.numero)]);

  return (
    <div className="panel" data-vista={vista}>
      <header className="panel-cabeza">
        <Logo forma="nombre" titulo="Il gusto della ragazza" className="panel-logo" />
        <ModoDeLaTienda tienda={tienda} ahora={new Date(ahora)} alCambiar={cambiarTienda} verCalendario={() => irA("ajustes")} />
        <nav aria-label="Panel">
          {vistas.map(([id, nombre]) => (
            <button key={id} type="button" aria-current={vista === id ? "page" : undefined} onClick={() => irA(id)}>
              {nombre}
              {id === "pedidos" && nuevos.length > 0 && <span className="panel-cuenta">{nuevos.length}</span>}
            </button>
          ))}
          <button type="button" className="panel-nuevo" aria-current={vista === "registrar" ? "page" : undefined} onClick={() => irA("registrar")}>
            <Icono de="mas" />
            <span>Nuevo pedido</span>
          </button>
        </nav>
      </header>

      <div className="panel-franjas">
        {sinConexion && (
          <p className="franja" data-tono="mal" role="alert">
            Sin conexión. Los pedidos nuevos no aparecen hasta que regrese el internet.
          </p>
        )}
        {hayOtra && (
          <div className="franja">
            <p>Hay una versión nueva del panel.</p>
            <button type="button" className="boton-texto" onClick={() => location.reload()}>
              Actualizar
            </button>
          </div>
        )}
        {enPausa && (
          <div className="franja" data-tono="ojo">
            <p>Los pedidos en línea están en pausa {hastaCuando(tienda, new Date(ahora))}</p>
            <button
              type="button"
              className="boton-texto"
              onClick={() =>
                api<{ tienda: Tienda }>("panel/ajustes", "PATCH", { modo: "horario" })
                  .then((r) => cambiarTienda(r.tienda))
                  .catch((e) => setNota({ texto: alFallar(e) }))
              }
            >
              Quitar la pausa
            </button>
          </div>
        )}
        {llaman.length > 0 && prefiere.timbre && (
          <div className="franja" data-tono="llama">
            <p>{!despierto ? "Toca la pantalla para que suene el timbre." : !llaman.some((p) => p.estado === "nuevo") ? "Un cliente canceló su pedido." : estado.abierto ? "Suena cada minuto." : "Llegó un pedido."}</p>
            <button type="button" className="boton-texto" onClick={callar}>
              Callar
            </button>
          </div>
        )}
        {!prefiere.avisos && soporte && soporte !== "no" && vista === "pedidos" && !visibles.length && <ActivarAvisos llave={llave} soporte={soporte} />}
      </div>

      <main>
        {vista === "pedidos" &&
          (visibles.length ? (
            <div className="tablero">
              {lados.map((grupos) => (
                <div key={grupos[0].id} className="tablero-lado">
                  {grupos.map((g) => {
                    const suyos = visibles.filter((p) => g.estados.includes(p.estado)).sort((a, b) => orden(a) - orden(b));
                    return (
                      <section key={g.id} className="tablero-grupo" data-grupo={g.id} data-vacio={!suyos.length || undefined} aria-labelledby={`t-${g.id}`}>
                        <h2 id={`t-${g.id}`}>
                          {g.titulo} <span>{suyos.filter((p) => p.estado !== "cancelado").length || ""}</span>
                        </h2>
                        {suyos.length === 0 && <p>{g.vacio}</p>}
                        {suyos.map((p) => (
                          <ViewTransition key={p.numero} name={`comanda-${p.numero}`}>
                            <div>
                              <Comanda pedido={p} ahora={ahora} tienda={tienda} ocupado={ocupados.includes(p.numero)} mover={mover} corregir={(x) => irA("registrar", x)} cancelar={setCancelando} />
                              {p.estado === "cancelado" && (
                                <button type="button" className="boton-texto comanda-enterado" onClick={() => setVistos((l) => [...l, p.numero])}>
                                  Enterado
                                </button>
                              )}
                            </div>
                          </ViewTransition>
                        ))}
                      </section>
                    );
                  })}
                </div>
              ))}
            </div>
          ) : (
            <div className="panel-vacio">
              <h2>{estado.abierto ? "Sin pedidos por ahora" : estado.texto}</h2>
              <p>
                {estado.abierto
                  ? "Cuando entre uno por la página va a sonar el timbre y aparecerá aquí. Los que hagan en persona o por teléfono los registras tú en «Nuevo pedido»."
                  : recibe
                    ? "La página ya recibe pedidos para hoy. Cuando entre uno aparecerá aquí."
                    : "Mientras tanto, la página no recibe pedidos. Si hoy van a atender, toca «Cambiar» y escoge «Abierto ahora»."}
              </p>
              {recibe && (
                <a className="boton-texto" href="/" target="_blank">
                  Hacer un pedido de prueba
                </a>
              )}
            </div>
          ))}
        {vista === "registrar" && corrigiendo && (
          <Registrar key={`corregir-${corrigiendo.numero}`} tienda={tienda} ahora={new Date(ahora)} pedido={corrigiendo} alGuardar={alCorregir} alSalir={() => irA("pedidos")} />
        )}
        {/* Si a medio registrar hay que contestar otro pedido, lo que se llevaba no se pierde. */}
        <Activity mode={vista === "registrar" && !corrigiendo ? "visible" : "hidden"}>
          <Registrar
            key={borrador}
            tienda={tienda}
            ahora={new Date(ahora)}
            alGuardar={alRegistrar}
            alPerderse={(intento) => {
              perdido.current = intento;
            }}
            alSalir={() => {
              // Si el que se perdió sí llegó, aparecerá en el tablero sin tocar el que empiecen ahora.
              perdido.current = null;
              setBorrador(borrador + 1);
            }}
          />
        </Activity>
        {vista === "historial" && <Historial ahora={ahora} alRegresar={consultar} />}
        {vista === "ajustes" && <Ajustes tienda={tienda} ahora={new Date(ahora)} pedidos={pedidos} llave={llave} soporte={soporte} alCambiar={cambiarTienda} />}
      </main>

      <div className="nota" role="status">
        {nota && (
          <div>
            <p>{nota.texto}</p>
            {nota.deshacer && (
              <button
                type="button"
                className="boton-texto"
                onClick={() => {
                  setNota(null);
                  mover(nota.deshacer!, "regresar");
                }}
              >
                Deshacer
              </button>
            )}
          </div>
        )}
      </div>

      {cancelando && <CancelarPedido pedido={cancelando} alCerrar={() => setCancelando(null)} alCancelar={(motivo) => mover(cancelando, "cancelar", { motivo })} />}
      <span className="solo-lector" aria-live="assertive">
        {nuevos.length ? `${nuevos.length} por contestar. El último, de ${nuevos.at(-1)!.nombre}.` : ""}
      </span>
    </div>
  );
}

/** Primero lo que urge: lo que se prometió para antes o lo que lleva más tiempo esperando. */
const orden = (p: PedidoPanel) => Date.parse(p.listaA ?? p.para ?? p.creadoEn);
