"use client";

import { Activity, startTransition, useEffect, useRef, useState, ViewTransition } from "react";
import { useReloj } from "@/lib/ahora";
import { registrarAvisos, permiso, useSoporte } from "@/lib/avisos";
import { api, ErrorDeApi, mensajeDe } from "@/lib/cliente";
import { pesos } from "@/lib/datos";
import { alHacer, porCobrar, terminado, type Accion, type EstadoPedido, type PedidoPanel } from "@/lib/estados";
import { cuandoEs, estadoEn, MINUTO, modoVigente } from "@/lib/horario";
import { cuentasDe, mesasQueHay, quienEs } from "@/lib/mesas";
import { usePreferencias } from "@/lib/preferencias";
import { sumar } from "@/lib/solicitud";
import { useSondeo } from "@/lib/sondeo";
import { disponibilidad, type Tienda } from "@/lib/tienda";
import { despertarTimbre, usePantallaEncendida, useTimbre } from "@/lib/timbre";
import { Icono } from "../Iconos";
import { Logo } from "../Logo";
import { Ajustes } from "./Ajustes";
import { ActivarAvisos } from "./ActivarAvisos";
import { CancelarPedido } from "./Cancelar";
import type { Cobro } from "./Cobrar";
import { Comanda, type Mover } from "./Comanda";
import { EscogerMesa } from "./EscogerMesa";
import { Historial } from "./Historial";
import { Mesa, sinBorrador, type Borrador } from "./Mesa";
import { Mesas } from "./Mesas";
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
  ["mesas", "Mesas"],
  ["historial", "Historial"],
  ["ajustes", "Ajustes"],
] as const;

const cual = (p: PedidoPanel) => (p.mesa ? `Lo de la mesa ${p.mesa}` : `El pedido ${p.numero}`);

const hecho: Partial<Record<Accion | "hora", (p: PedidoPanel) => string>> = {
  empezar: (p) => `${cual(p)} pasó a preparación.`,
  lista: (p) => `${cual(p)} está listo.`,
  salio: (p) => `${cual(p)} va en camino.`,
  entregar: (p) => `${cual(p)} quedó entregado.`,
  cancelar: (p) => (p.mesa ? `Lo quitaste de la mesa ${p.mesa}.` : `Cancelaste el pedido ${p.numero}.`),
};

/** Lo que se va a pasar a una mesa. */
type Mudanza = { titulo: string; /** Cómo se dice al terminar. */ que: string; de: number | null; pedidos: number[]; /** Se cambia la mesa entera, con lo que falte mandar. */ entera?: boolean };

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
  /** La mesa abierta, y lo que falta mandar de cada una. */
  const [mesa, setMesa] = useState<number | null>(null);
  const [borradores, setBorradores] = useState<Record<number, Borrador>>({});
  const [mudanza, setMudanza] = useState<Mudanza | null>(null);
  /** Cada pedido que se registra empieza en blanco. */
  const [borrador, setBorrador] = useState(0);
  const [sinConexion, setSinConexion] = useState(false);
  /** Una tablet siempre encendida nunca vuelve a cargar la página: hay que decirle que ya salió otra. */
  const [hayOtra, setHayOtra] = useState(false);
  const [ocupados, setOcupados] = useState<number[]>([]);
  const [cancelando, setCancelando] = useState<PedidoPanel | null>(null);
  const [nota, setNota] = useState<{ texto: string; deshacer?: () => void } | null>(null);
  /** Números de pedido que alguien ya vio: su timbre no vuelve a sonar. */
  const [vistos, setVistos] = useState<number[]>([]);
  const [despierto, setDespierto] = useState(false);
  const cambios = useRef(0);
  /** El último registro que se quedó sin respuesta. */
  const perdido = useRef<{ intento: string; deMesa: boolean } | null>(null);
  const prefiere = usePreferencias();
  const soporte = useSoporte();

  const estado = estadoEn(tienda, new Date(ahora));
  const { recibe } = disponibilidad(tienda, new Date(ahora));
  const enPausa = modoVigente(tienda, new Date(ahora)) === "pausa";
  const visibles = pedidos.filter((p) => !terminado(p.estado) || (p.canceladoPor === "cliente" && !vistos.includes(p.numero)));
  const nuevos = visibles.filter((p) => p.estado === "nuevo");
  const llaman = visibles.filter((p) => (p.estado === "nuevo" || p.estado === "cancelado") && !vistos.includes(p.numero));
  const cuentas = cuentasDe(pedidos);
  // Una cuenta que se quedó abierta desde ayer no debe tener despierta a la base de datos.
  const hayMovimiento =
    estado.abierto || visibles.some((p) => !p.para || Date.parse(p.para) - ahora < 120 * MINUTO) || pedidos.some((p) => porCobrar(p) && ahora - Date.parse(p.creadoEn) < 360 * MINUTO);

  const alInicio = () => window.scrollTo({ top: 0, behavior: "instant" });

  const irA = (v: typeof vista, corregir: PedidoPanel | null = null, abrir: number | null = null) => {
    setVista(v);
    setCorrigiendo(corregir);
    setMesa(abrir);
    // El aviso de lo último que se hizo taparía las teclas.
    if (v === "registrar" || abrir) setNota(null);
    alInicio();
  };

  /** Al terminar con una mesa se vuelve a ver todas, si no se fueron ya a otro lado. */
  const cerrarMesa = (n: number) => {
    setMesa((m) => (m === n ? null : m));
    alInicio();
  };

  const alRegistrar = (p: PedidoPanel, deMesa = false) => {
    cambios.current++;
    perdido.current = null;
    startTransition(() => setPedidos((l) => [...l.filter((x) => x.numero !== p.numero), p]));
    if (deMesa) setBorradores((b) => Object.fromEntries(Object.entries(b).filter(([, x]) => x.intento !== p.intento)));
    else setBorrador((n) => n + 1);
    const cuando = p.estado === "entregado" ? "como entregado." : `para ${cuandoEs(new Date(p.listaA!), new Date(ahora))}`;
    setNota({ texto: !p.mesa ? `El pedido ${p.numero} quedó registrado ${cuando}` : p.estado === "entregado" ? `Lo sumaste a la cuenta de la mesa ${p.mesa}.` : `La cocina ya tiene lo de la mesa ${p.mesa}.` });
    if (deMesa) cerrarMesa(p.mesa!);
    else if (vista === "registrar" && !corrigiendo) irA(p.mesa ? "mesas" : "pedidos");
  };

  const consultar = async () => {
    const version = cambios.current;
    try {
      const r = await api<typeof inicial>("panel/pedidos");
      setSinConexion(false);
      setHayOtra(r.version !== inicial.version);
      ajustarReloj(r.ahora);
      const buscado = perdido.current;
      const rescatado = buscado && r.pedidos.find((p) => p.intento === buscado.intento);
      if (rescatado) return alRegistrar(rescatado, buscado.deMesa);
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

  const reemplazar = (...nuevos: PedidoPanel[]) => startTransition(() => setPedidos((l) => l.map((x) => nuevos.find((p) => p.numero === x.numero) ?? x)));

  const mover: Mover = async (p, accion, datos) => {
    if (ocupados.includes(p.numero)) return;
    setOcupados((l) => [...l, p.numero]);
    cambios.current++;
    try {
      const r = await api<{ pedido: PedidoPanel }>(`panel/pedidos/${p.numero}`, "POST", { accion, desde: p.estado, ...datos });
      reemplazar(r.pedido);
      const texto = hecho[accion]?.(r.pedido);
      setNota(texto ? { texto, deshacer: alHacer("regresar", r.pedido) ? () => mover(r.pedido, "regresar") : undefined } : null);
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
    if (p.mesa) setCorrigiendo(null);
    else irA("pedidos");
    setNota({ texto: p.mesa ? `Corregiste la cuenta de la mesa ${p.mesa}.` : `Corregiste el pedido ${p.numero}.` });
  };

  /** Lo que se hace con una cuenta. Si no se pudo, dice por qué y vuelve a preguntar cómo quedó. */
  const enCuenta = async (datos: { accion: "cobrar" | "deshacer" | "pasar"; mesa: number | null; pedidos?: number[]; pago?: string; total?: number }) => {
    cambios.current++;
    try {
      const r = await api<{ pedidos: PedidoPanel[] }>("panel/mesas", "POST", datos);
      cambios.current++;
      reemplazar(...r.pedidos);
      return r.pedidos.map((p) => p.numero);
    } catch (e) {
      setNota({ texto: alFallar(e) });
      await consultar();
      return null;
    }
  };

  const cobrar = async (n: number, { pago, total, cambio }: Cobro) => {
    const cobrados = await enCuenta({ accion: "cobrar", mesa: n, pago, total });
    if (!cobrados) return;
    cerrarMesa(n);
    setNota({ texto: `La mesa ${n} pagó ${pesos(total)}.${cambio ? ` Dales ${pesos(cambio)} de cambio.` : ""}`, deshacer: () => enCuenta({ accion: "deshacer", mesa: n, pedidos: cobrados }) });
  };

  /** Lo que falta mandar de una mesa se va con ella y se junta con lo que faltara mandar de la otra. */
  const pasarBorrador = (de: number, a: number) =>
    setBorradores(({ [de]: va, ...resto }) => {
      if (!va) return resto;
      const { [a]: esta = sinBorrador } = resto;
      return { ...resto, [a]: { renglones: va.renglones.reduce((l, r) => sumar(l, r.clave, r.cantidad), esta.renglones), nota: [esta.nota, va.nota].filter(Boolean).join(". "), intento: va.intento ?? esta.intento } };
    });

  const pasar = async ({ que, de, pedidos, entera }: Mudanza, a: number) => {
    const mudar = async (desde: number | null, hacia: number | null) => {
      if (pedidos.length && !(await enCuenta({ accion: "pasar", mesa: hacia, pedidos }))) return false;
      if (!entera || !desde || !hacia) return true;
      pasarBorrador(desde, hacia);
      setMesa((m) => (m === desde ? hacia : m));
      return true;
    };
    if (await mudar(de, a)) setNota({ texto: `${que} la mesa ${a}.`, deshacer: () => mudar(a, de) });
  };

  /** Si mientras tanto lo cobraron, lo quitaron o lo pasaron a otra mesa, ya no hay qué corregir. */
  const arreglando = mesa ? cuentas.get(mesa)?.find((p) => p.numero === corrigiendo?.numero) : undefined;

  const callar = () => setVistos((l) => [...l, ...llaman.map((p) => p.numero)]);

  return (
    <div className="panel" data-vista={vista === "mesas" && mesa ? "registrar" : vista}>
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
                              <Comanda
                                pedido={p}
                                ahora={ahora}
                                tienda={tienda}
                                ocupado={ocupados.includes(p.numero)}
                                otraVez={porCobrar(p) && cuentas.get(p.mesa!)![0].numero < p.numero}
                                mover={mover}
                                corregir={(x) => (x.mesa ? irA("mesas", x, x.mesa) : irA("registrar", x))}
                                sentar={(x) => setMudanza({ titulo: "¿En qué mesa están?", que: `Lo de ${quienEs(x)} quedó en`, de: null, pedidos: [x.numero] })}
                                cancelar={setCancelando}
                              />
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
        {vista === "mesas" && !mesa && <Mesas tienda={tienda} cuentas={cuentas} borradores={borradores} ahora={ahora} alAbrir={(n) => irA("mesas", null, n)} alCambiar={cambiarTienda} />}
        {vista === "mesas" && mesa && (
          <Mesa
            key={`${mesa}-${arreglando?.numero}`}
            mesa={mesa}
            cuenta={cuentas.get(mesa) ?? []}
            tienda={tienda}
            ahora={ahora}
            borrador={borradores[mesa] ?? sinBorrador}
            alCambiar={(b) => {
              // Si lo que se perdió sí llegó, ya no es lo que dice aquí: al mandarlo se corrige.
              if (perdido.current?.intento === borradores[mesa]?.intento) perdido.current = null;
              setBorradores((l) => ({ ...l, [mesa]: b }));
            }}
            corrigiendo={arreglando}
            corregir={(p) => irA("mesas", p, mesa)}
            alGuardar={(p) => (arreglando ? alCorregir(p) : alRegistrar(p, true))}
            alPerderse={(intento) => {
              perdido.current = { intento, deMesa: true };
            }}
            alCobrar={(cobro) => cobrar(mesa, cobro)}
            pasar={(p) =>
              setMudanza(
                p
                  ? { titulo: "¿De qué mesa es?", que: "Lo pasaste a", de: mesa, pedidos: [p.numero] }
                  : { titulo: "¿A cuál se cambian?", que: `Pasaste la mesa ${mesa} a`, de: mesa, pedidos: (cuentas.get(mesa) ?? []).map((x) => x.numero), entera: true },
              )
            }
            quitar={setCancelando}
            alSalir={() => irA("mesas")}
          />
        )}
        {vista === "registrar" && corrigiendo && (
          <Registrar key={`corregir-${corrigiendo.numero}`} tienda={tienda} cuentas={cuentas} ahora={new Date(ahora)} pedido={corrigiendo} alGuardar={alCorregir} alSalir={() => irA("pedidos")} />
        )}
        {/* Si a medio registrar hay que contestar otro pedido, lo que se llevaba no se pierde. */}
        <Activity mode={vista === "registrar" && !corrigiendo ? "visible" : "hidden"}>
          <Registrar
            key={borrador}
            tienda={tienda}
            cuentas={cuentas}
            ahora={new Date(ahora)}
            alGuardar={(p) => alRegistrar(p)}
            alPerderse={(intento) => {
              perdido.current = intento ? { intento, deMesa: false } : null;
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
                  nota.deshacer!();
                }}
              >
                Deshacer
              </button>
            )}
          </div>
        )}
      </div>

      {cancelando && <CancelarPedido pedido={cancelando} alCerrar={() => setCancelando(null)} alCancelar={(motivo) => mover(cancelando, "cancelar", { motivo })} />}
      {mudanza && (
        <EscogerMesa titulo={mudanza.titulo} mesas={mesasQueHay(tienda.mesas, cuentas).filter((n) => n !== mudanza.de)} cuentas={cuentas} alEscoger={(n) => pasar(mudanza, n)} alCerrar={() => setMudanza(null)} />
      )}
      <span className="solo-lector" aria-live="assertive">
        {nuevos.length ? `${nuevos.length} por contestar. El último, de ${nuevos.at(-1)!.nombre}.` : ""}
      </span>
    </div>
  );
}

/** Primero lo que urge: lo que se prometió para antes o lo que lleva más tiempo esperando. */
const orden = (p: PedidoPanel) => Date.parse(p.listaA ?? p.para ?? p.creadoEn);
