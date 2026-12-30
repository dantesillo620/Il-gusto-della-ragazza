import "server-only";
import { randomBytes } from "node:crypto";
import { totalDe, type Entrega, type Renglon } from "@/lib/carta";
import { pesos, type Pago } from "@/lib/datos";
import { alHacer, clientePuedeCancelar, sePuedeCorregir, totalConEnvio, type Accion, type EstadoPedido, type PedidoCliente, type PedidoPanel } from "@/lib/estados";
import { claveDeDia, cuandoEs, dentroDe, esDia, MINUTO } from "@/lib/horario";
import { esIntento, type PedidoRevisado, type RegistroRevisado } from "@/lib/solicitud";
import type { Tienda } from "@/lib/tienda";
import { ejecutar, fila, filas } from "./bd";
import { Falla } from "./ruta";

export type Fila = {
  id: number;
  codigo: string;
  intento: string;
  origen: PedidoPanel["origen"];
  estado: EstadoPedido;
  entrega: Entrega;
  nombre: string;
  telefono: string | null;
  direccion: string | null;
  referencias: string | null;
  latitud: number | null;
  longitud: number | null;
  renglones: Renglon[];
  nota: string | null;
  subtotal: number;
  envio: number | null;
  pago: Pago;
  paga_con: number | null;
  para: Date | null;
  lista_a: Date | null;
  motivo: string | null;
  cancelado_por: PedidoCliente["canceladoPor"];
  mesa: number | null;
  cobrado_en: Date | null;
  creado_en: Date;
  actualizado_en: Date;
  aceptado_en: Date | null;
  listo_en: Date | null;
  en_camino_en: Date | null;
  terminado_en: Date | null;
};

const iso = (d: Date | null) => d?.toISOString() ?? null;

/** Lo que puede ver el cliente: sin teléfono ni ubicación, por si comparte el enlace. */
const paraCliente = (f: Fila): PedidoCliente => ({
  numero: f.id,
  codigo: f.codigo,
  estado: f.estado,
  entrega: f.entrega,
  nombre: f.nombre,
  direccion: f.direccion,
  renglones: f.renglones,
  nota: f.nota,
  subtotal: f.subtotal,
  envio: f.envio,
  pago: f.pago,
  pagaCon: f.paga_con,
  para: iso(f.para),
  listaA: iso(f.lista_a),
  motivo: f.motivo,
  canceladoPor: f.cancelado_por,
  creadoEn: f.creado_en.toISOString(),
  aceptadoEn: iso(f.aceptado_en),
  listoEn: iso(f.listo_en),
  enCaminoEn: iso(f.en_camino_en),
  terminadoEn: iso(f.terminado_en),
});

export const paraPanel = (f: Fila): PedidoPanel => ({
  ...paraCliente(f),
  origen: f.origen,
  intento: f.intento,
  telefono: f.telefono,
  referencias: f.referencias,
  ubicacion: f.latitud !== null && f.longitud !== null ? { lat: f.latitud, lng: f.longitud } : null,
  mesa: f.mesa,
  cobradoEn: iso(f.cobrado_en),
  actualizadoEn: f.actualizado_en.toISOString(),
});

/** Lo que se guarda igual venga de la página o del panel. */
const columnasDe = (p: PedidoRevisado | RegistroRevisado) => ({
  entrega: p.entrega,
  nombre: p.nombre,
  telefono: p.telefono,
  direccion: p.direccion,
  referencias: p.referencias,
  latitud: p.ubicacion?.lat ?? null,
  longitud: p.ubicacion?.lng ?? null,
  renglones: JSON.stringify(p.renglones),
  nota: p.nota,
  subtotal: totalDe(p.renglones),
  pago: p.pago,
  paga_con: p.pagaCon,
});

/** Agrega un pedido. `siYaEstaba` dice qué hacer si ese intento ya se había guardado. */
const insertar = (columnas: Record<string, unknown>, siYaEstaba: string) => {
  const nombres = Object.keys(columnas);
  return fila<Fila>(
    `insert into pedidos (${nombres.join(", ")}) values (${nombres.map((_, i) => `$${i + 1}`).join(", ")})
     on conflict (intento) do ${siYaEstaba} returning *`,
    Object.values(columnas),
  );
};

const porIntento = async (intento: string) => paraPanel((await fila<Fila>("select * from pedidos where intento = $1", [intento]))!);

const codigoNuevo = () => randomBytes(16).toString("base64url");

/* ---------- Lado del cliente ---------- */

/** Guarda el pedido. Si ese mismo intento ya se había guardado, devuelve el que existe. */
export async function crearPedido(p: PedidoRevisado, tienda: Tienda): Promise<{ pedido: PedidoPanel; nuevo: boolean }> {
  const envio = p.entrega === "domicilio" ? tienda.envio : 0;
  const f = await insertar({ codigo: codigoNuevo(), intento: p.intento, ...columnasDe(p), envio, para: p.para }, "nothing");
  return f ? { pedido: paraPanel(f), nuevo: true } : { pedido: await porIntento(p.intento), nuevo: false };
}

export async function pedidoPorIntento(intento: unknown) {
  if (!esIntento(intento)) return null;
  return (await fila<{ codigo: string; numero: number }>("select codigo, id as numero from pedidos where intento = $1", [intento])) ?? null;
}

export async function pedidosSinAtender(telefono: string) {
  return (await fila<{ n: number }>("select count(*) as n from pedidos where telefono = $1 and estado = 'nuevo'", [telefono]))!.n;
}

const codigoValido = (c: string) => /^[\w-]{22}$/.test(c);

export async function pedidoDelCliente(codigo: string): Promise<PedidoCliente | null> {
  const f = codigoValido(codigo) ? await fila<Fila>("select * from pedidos where codigo = $1", [codigo]) : undefined;
  return f ? paraCliente(f) : null;
}

export async function cancelarComoCliente(codigo: string): Promise<{ pedido: PedidoCliente; antes: EstadoPedido }> {
  const antes = await pedidoDelCliente(codigo);
  if (!antes) throw new Falla(404, "No encontramos ese pedido.");
  const f = clientePuedeCancelar(antes.estado)
    ? await fila<Fila>(
        `update pedidos set estado = 'cancelado', cancelado_por = 'cliente', terminado_en = now(), actualizado_en = now()
         where codigo = $1 and estado = $2 returning *`,
        [codigo, antes.estado],
      )
    : undefined;
  if (!f) throw new Falla(409, "Ya estamos preparando tu pedido. Llámanos para cancelarlo.", { pedido: await pedidoDelCliente(codigo) });
  return { pedido: paraCliente(f), antes: antes.estado };
}

/** El pedido y la hora en que se consultó, para calcular los minutos con el reloj del servidor. */
export async function consultarPedido(codigo: string) {
  const pedido = await pedidoDelCliente(codigo);
  return pedido && { pedido, ahora: Date.now() };
}

/* ---------- Lado de la pizzería ---------- */

let ultimaLimpieza = 0;

/** Cierra lo que se quedó abierto de días anteriores y borra los datos personales y las fechas que ya no hacen falta. */
export async function ponerAlDia(ahora: number) {
  if (ahora - ultimaLimpieza < 10 * MINUTO) return;
  ultimaLimpieza = ahora;
  await ejecutar(
    `update pedidos set
       estado = case when estado = 'nuevo' then 'cancelado' else 'entregado' end,
       cancelado_por = case when estado = 'nuevo' then 'sistema' end,
       terminado_en = now(), actualizado_en = now()
     where estado not in ('entregado', 'cancelado')
       and greatest(actualizado_en, coalesce(lista_a, para, creado_en)) < now() - interval '6 hours'`,
  );
  await ejecutar(
    `update pedidos set nombre = 'Cliente', telefono = null, direccion = null, referencias = null, latitud = null, longitud = null, nota = null
     where creado_en < now() - interval '90 days' and (nombre <> 'Cliente' or telefono is not null or direccion is not null or nota is not null)`,
  );
  await ejecutar("delete from intentos where en < now() - interval '1 day'");
  await ejecutar("delete from sesiones where vence_en < now()");
  await ejecutar("delete from enlaces where vence_en < now()");
  await ejecutar("update ajustes set dias = coalesce((select jsonb_object_agg(key, value) from jsonb_each(dias) where key >= $1), '{}') where dias <> '{}'", [claveDeDia(new Date(ahora))]);
  await ejecutar("delete from avisos a using pedidos p where p.id = a.pedido and p.terminado_en < now() - interval '1 hour'");
}

/** Lo que está en curso y lo que deben las mesas, más lo que se terminó o se cobró hace poco por si hay que deshacerlo. */
export async function pedidosEnCurso(): Promise<PedidoPanel[]> {
  return (
    await filas<Fila>(
      `select * from pedidos
       where estado not in ('entregado', 'cancelado') or terminado_en > now() - interval '10 minutes'
         or (mesa is not null and cobrado_en is null and estado <> 'cancelado') or cobrado_en > now() - interval '10 minutes'
       order by creado_en`,
    )
  ).map(paraPanel);
}

/** Los pedidos de un día en Tapalpa: cuentan en el día para el que eran, no en el que se hicieron. */
export async function pedidosDelDia(dia: string): Promise<PedidoPanel[]> {
  if (!esDia(dia)) throw new Falla(400, "Ese día no existe.");
  return (
    await filas<Fila>(
      `select * from pedidos
       where (coalesce(para, creado_en) at time zone 'America/Mexico_City')::date = $1::date
       order by coalesce(para, creado_en) desc`,
      [dia],
    )
  ).map(paraPanel);
}

export async function pedidoDelPanel(numero: number) {
  const f = await fila<Fila>("select * from pedidos where id = $1", [numero]);
  return f ? paraPanel(f) : null;
}

/**
 * Guarda un pedido que registró la pizzería. Entra ya aceptado: nadie tiene que contestarlo.
 * Si se perdió la respuesta y lo mandan otra vez, quizá con algún cambio, se actualiza el mismo.
 */
export async function registrarPedido(p: RegistroRevisado, ahora: Date): Promise<PedidoPanel> {
  const entregado = p.estado === "entregado" ? ahora : null;
  const cambia = {
    ...columnasDe(p),
    estado: p.estado,
    envio: p.envio,
    para: p.para,
    lista_a: p.listaA,
    listo_en: entregado,
    en_camino_en: p.entrega === "domicilio" ? entregado : null,
    terminado_en: entregado,
    actualizado_en: ahora,
    mesa: p.mesa,
  };
  const f = await insertar(
    { codigo: codigoNuevo(), intento: p.intento, origen: "panel", creado_en: ahora, aceptado_en: ahora, ...cambia },
    `update set ${Object.keys(cambia).map((n) => `${n} = excluded.${n}`).join(", ")}
     where pedidos.origen = 'panel' and pedidos.cobrado_en is null
       and (pedidos.estado in ('aceptado', 'preparando') or (pedidos.mesa is not null and pedidos.estado = 'entregado'))`,
  );
  return f ? paraPanel(f) : porIntento(p.intento);
}

/** Cambia lo que lleva o los datos de un pedido que registró la pizzería, sin moverlo de donde va. */
export async function corregirPedido(actual: PedidoPanel, p: RegistroRevisado, ahora: Date): Promise<PedidoPanel> {
  const cambios: Record<string, unknown> = { ...columnasDe(p), envio: p.envio, actualizado_en: ahora };
  // La hora solo se corrige aquí si está apartado; en preparación se cambia desde su comanda.
  if (actual.estado === "aceptado" && p.para) Object.assign(cambios, { para: p.para, lista_a: p.para });
  // Si ya no comen ahí, dejan la mesa.
  if (p.entrega !== "aqui") cambios.mesa = null;
  const nombres = Object.keys(cambios);
  const f = sePuedeCorregir(actual)
    ? await fila<Fila>(`update pedidos set ${nombres.map((n, i) => `${n} = $${i + 3}`).join(", ")} where id = $1 and estado = $2 and cobrado_en is null returning *`, [
        actual.numero,
        actual.estado,
        ...Object.values(cambios),
      ])
    : undefined;
  if (!f) throw new Falla(409, "Este pedido ya no se puede corregir. Así va ahora.", { pedido: await pedidoDelPanel(actual.numero) });
  return paraPanel(f);
}

const enteroEntre = (v: unknown, min: number, max: number) => (typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : null);

/**
 * Mueve un pedido por su recorrido. `desde` es el estado que se veía en pantalla: si otro equipo
 * ya lo movió, no se hace nada y se devuelve cómo quedó.
 */
export async function moverPedido(numero: number, accion: Accion, datos: Record<string, unknown>, ahora: Date): Promise<PedidoPanel> {
  const actual = await pedidoDelPanel(numero);
  if (!actual) throw new Falla(404, "Ese pedido no existe.");
  const hacia = alHacer(accion, actual);
  if (!hacia || (typeof datos.desde === "string" && datos.desde !== actual.estado)) {
    const quien = actual.canceladoPor === "cliente" ? "El cliente ya canceló este pedido." : "Este pedido ya cambió. Así va ahora.";
    throw new Falla(409, quien, { pedido: actual });
  }

  const cambios: Record<string, unknown> = { estado: hacia, actualizado_en: ahora };
  if (accion === "aceptar") {
    cambios.aceptado_en = ahora;
    const minutos = enteroEntre(datos.minutos, 5, 180);
    if (!actual.para && minutos === null) throw new Falla(400, "Escoge en cuánto tiempo estará.");
    cambios.lista_a = actual.para ?? dentroDe(ahora.getTime(), minutos!);
    if (actual.entrega === "domicilio") {
      const envio = enteroEntre(datos.envio, 0, 2000);
      if (envio === null) throw new Falla(400, "Escribe el costo del envío. Si no lo cobras, pon 0.");
      cambios.envio = envio;
    }
  }
  if (accion === "lista") cambios.listo_en = ahora;
  if (accion === "salio") cambios.en_camino_en = ahora;
  if (accion === "entregar") cambios.terminado_en = ahora;
  if (accion === "cancelar") {
    const motivo = typeof datos.motivo === "string" ? datos.motivo.replace(/\s+/g, " ").trim().slice(0, 160) : "";
    if (!motivo) throw new Falla(400, "Escoge un motivo: el cliente lo va a leer.");
    Object.assign(cambios, { motivo, cancelado_por: "negocio", terminado_en: ahora });
  }
  if (accion === "regresar") {
    // Se borra la hora del paso que se deshace.
    if (actual.estado === "entregado") cambios.terminado_en = null;
    if (actual.estado === "en_camino") cambios.en_camino_en = null;
    if (actual.estado === "listo") cambios.listo_en = null;
  }

  const nombres = Object.keys(cambios);
  const f = await fila<Fila>(
    `update pedidos set ${nombres.map((n, i) => `${n} = $${i + 4}`).join(", ")} where id = $1 and estado = $2 and (cobrado_en is null) = $3 returning *`,
    [numero, actual.estado, !actual.cobradoEn, ...Object.values(cambios)],
  );
  if (!f) throw new Falla(409, "Este pedido ya cambió. Así va ahora.", { pedido: await pedidoDelPanel(numero) });
  if (accion === "aceptar") await ejecutar("delete from intentos where pedido = $1", [numero]);
  return paraPanel(f);
}

/** Cambia la hora prometida sin mover el pedido de estado. */
export async function cambiarHora(numero: number, minutos: unknown, ahora: Date): Promise<PedidoPanel> {
  const m = enteroEntre(minutos, 5, 180);
  if (m === null) throw new Falla(400, "Escoge en cuánto tiempo estará.");
  const f = await fila<Fila>("update pedidos set lista_a = $2, actualizado_en = $3 where id = $1 and estado = 'preparando' returning *", [
    numero,
    dentroDe(ahora.getTime(), m),
    ahora,
  ]);
  if (!f) throw new Falla(409, "Este pedido ya cambió. Así va ahora.", { pedido: await pedidoDelPanel(numero) });
  return paraPanel(f);
}

/* ---------- Textos de los avisos ---------- */

/** Una hora ya termina en punto: «a las 8 p.m.» no lleva otro. */
export const conPunto = (texto: string) => texto.replace(/\.?$/, ".");

export function avisoDePedido(p: PedidoPanel, recordatorio = 0, ahora = new Date()) {
  const como = { llevar: "para llevar", aqui: "para comer ahí", domicilio: "a domicilio" }[p.entrega];
  const cuando = p.para ? `, para ${cuandoEs(new Date(p.para), ahora)}` : "";
  const piezas = p.renglones.reduce((n, r) => n + r.cantidad, 0);
  return {
    titulo: recordatorio ? `${p.nombre} sigue esperando respuesta` : `Pedido nuevo de ${pesos(totalConEnvio(p))}, ${como}`,
    texto: recordatorio
      ? conPunto(`Hizo su pedido hace ${recordatorio} minutos: ${pesos(totalConEnvio(p))}, ${como}${cuando}`)
      : conPunto(`${p.nombre}: ${p.renglones[0].cantidad} ${p.renglones[0].nombre}${piezas > p.renglones[0].cantidad ? ` y ${piezas - p.renglones[0].cantidad} más` : ""}${cuando}`),
    url: "/panel",
    etiqueta: `pedido-${p.numero}`,
    insistente: true,
  };
}

/** Lo que se le avisa al cliente cuando su pedido cambia, o null si ese cambio no le importa. */
export function avisoParaCliente(p: PedidoPanel, accion: Accion | "hora", ahora = new Date()) {
  const hora = p.listaA ? cuandoEs(new Date(p.listaA), ahora).replace(/^las? /, "a $&") : "";
  const domicilio = p.entrega === "domicilio";
  const textos: Partial<Record<Accion | "hora", [string, string]>> = {
    aceptar: ["Aceptamos tu pedido", `${conPunto(`${domicilio ? "Te llega" : "Estará listo"} ${hora}`)} Son ${pesos(totalConEnvio(p))}.`],
    hora: ["Cambió la hora de tu pedido", conPunto(`Ahora ${domicilio ? "te llega" : "estará listo"} ${hora}`)],
    salio: ["Tu pedido va en camino", p.pago === "efectivo" ? `Ten listos ${pesos(totalConEnvio(p))} en efectivo.` : `Son ${pesos(totalConEnvio(p))}.`],
    cancelar: ["No pudimos tomar tu pedido", conPunto(p.motivo ?? "")],
  };
  if (!domicilio) textos.lista = ["Tu pedido está listo", p.entrega === "llevar" ? "Ya puedes pasar por él." : "Te esperamos en tu mesa."];
  const t = textos[accion];
  return t ? { titulo: t[0], texto: t[1], url: `/pedido/${p.codigo}`, etiqueta: `seguimiento-${p.numero}` } : null;
}
