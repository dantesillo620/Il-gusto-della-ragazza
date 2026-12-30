import { articulo, articuloLibre, entregas, maxPorRenglon, maxPorRenglonEnPanel, piezasDe, totalDe, type Articulo, type Entrega, type Renglon } from "./carta";
import { enLinea, formasDePago, type Pago } from "./datos";
import { dentroDe, MINUTO } from "./horario";
import { maxMesas } from "./mesas";
import { disponibilidad, horaValida, type Tienda } from "./tienda";

/** Lo que manda la página al pedir. Se revisa igual en el navegador, para ayudar, y en el servidor, para estar seguros. */
export type Solicitud = {
  intento: string;
  renglones: { clave: string; cantidad: number }[];
  /** Total que vio el cliente: si los precios cambiaron mientras pedía, se le avisa antes de cobrarle otra cosa. */
  subtotal: number;
  entrega: Entrega;
  para: string | null;
  nombre: string;
  telefono: string;
  direccion: string;
  referencias: string;
  ubicacion: { lat: number; lng: number } | null;
  pago: Pago;
  pagaCon: number | null;
  nota: string;
};

export type Campo = "nombre" | "telefono" | "direccion" | "envio" | "para" | "entrega" | "pago" | "pagaCon" | "pedido";
export type Errores = Partial<Record<Campo, string>>;

export type PedidoRevisado = Omit<Solicitud, "renglones" | "para" | "direccion" | "referencias" | "nota"> & {
  renglones: Renglon[];
  para: Date | null;
  direccion: string | null;
  referencias: string | null;
  nota: string | null;
};

/** Diez dígitos en México; con + al inicio se acepta un número de otro país. null si no parece teléfono. */
export function telefonoLimpio(texto: string): string | null {
  const digitos = texto.replace(/\D/g, "");
  if (digitos.length === 10) return digitos;
  if (/^52\d{10}$/.test(digitos)) return digitos.slice(2);
  if (/^521\d{10}$/.test(digitos)) return digitos.slice(3);
  if (texto.trim().startsWith("+") && digitos.length >= 8 && digitos.length <= 15) return `+${digitos}`;
  return null;
}

/** "343 688 0161" */
export const telefonoLegible = (t: string) => (/^\d{10}$/.test(t) ? `${t.slice(0, 3)} ${t.slice(3, 6)} ${t.slice(6)}` : t);

const texto = (v: unknown, max: number) =>
  typeof v === "string"
    ? v
        .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, max)
    : "";

const numeroEntre = (v: unknown, min: number, max: number) => (typeof v === "number" && v >= min && v <= max ? v : null);

const enteroEntre = (v: unknown, min: number, max: number) => (Number.isInteger(v) ? numeroEntre(v, min, max) : null);

const objeto = (v: unknown) => (typeof v === "object" && v ? v : {}) as Record<string, unknown>;

/** Traduce las claves recibidas a renglones con su precio de hoy, o null si alguna no existe. */
function leerRenglones(entrada: unknown, buscar: (clave: string) => Articulo | null, maximo: number): Renglon[] | null {
  const renglones: Renglon[] = [];
  for (const r of (Array.isArray(entrada) ? entrada.slice(0, 60) : []) as { clave?: unknown; cantidad?: unknown }[]) {
    const base = typeof r?.clave === "string" ? buscar(r.clave) : null;
    const cantidad = enteroEntre(Number(r?.cantidad), 1, maximo);
    if (!base || !cantidad) return null;
    renglones.push({ ...base, cantidad });
  }
  return renglones;
}

export const esIntento = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);

export function revisar(
  entrada: unknown,
  tienda: Tienda,
  ahora: Date,
): { pedido: PedidoRevisado; errores?: undefined } | { errores: Errores; pedido?: undefined } {
  const s = objeto(entrada);
  const errores: Errores = {};

  const leidos = leerRenglones(s.renglones, articulo, maxPorRenglon);
  const renglones = leidos ?? [];
  if (!leidos) errores.pedido = "Algo de tu pedido ya no está en el menú. Actualiza la página para verlo como está hoy.";
  else if (!renglones.length) errores.pedido = "Tu pedido está vacío.";
  else if (piezasDe(renglones) > enLinea.maxPiezas) errores.pedido = "Es un pedido muy grande. Llámanos para ponernos de acuerdo.";
  else if (totalDe(renglones) !== s.subtotal) errores.pedido = "Los precios cambiaron. Actualiza la página para ver tu total de hoy.";
  else if (!esIntento(s.intento)) errores.pedido = "No se pudo leer tu pedido. Actualiza la página e intenta de nuevo.";

  const entrega = entregas.find((e) => e.id === s.entrega)?.id;
  if (!entrega) errores.entrega = "Escoge cómo la quieres.";
  else if (entrega === "domicilio" && !tienda.domicilio) errores.entrega = "Por ahora no hay servicio a domicilio.";

  const nombre = texto(s.nombre, 60);
  if (nombre.length < 2) errores.nombre = "Escribe tu nombre para saber de quién es.";

  const telefono = telefonoLimpio(typeof s.telefono === "string" ? s.telefono.slice(0, 40) : "");
  if (!telefono) errores.telefono = "Escribe los 10 dígitos de tu teléfono.";

  const domicilio = entrega === "domicilio";
  const direccion = domicilio ? texto(s.direccion, 160) : "";
  if (domicilio && direccion.length < 5) errores.direccion = "Escribe la calle y el número, o el nombre del lugar.";
  const u = s.ubicacion as { lat?: unknown; lng?: unknown } | null | undefined;
  const lat = numeroEntre(u?.lat, -90, 90);
  const lng = numeroEntre(u?.lng, -180, 180);

  const d = disponibilidad(tienda, ahora);
  let para: Date | null = null;
  if (s.para === null || s.para === undefined || s.para === "") {
    if (d.recibe && !d.inmediato) errores.para = "Ahorita está cerrado. Escoge una hora.";
  } else {
    para = new Date(String(s.para));
    if (Number.isNaN(para.getTime()) || (d.recibe && !horaValida(tienda, para, ahora))) errores.para = "Esa hora ya no está disponible. Escoge otra.";
  }

  const pago = formasDePago.find((p) => p.id === s.pago)?.id;
  if (!pago || !tienda.pagos.includes(pago)) errores.pago = "Escoge cómo vas a pagar.";
  let pagaCon: number | null = null;
  if (domicilio && pago === "efectivo" && s.pagaCon !== null && s.pagaCon !== undefined) {
    pagaCon = numeroEntre(s.pagaCon, 1, 100_000);
    if (pagaCon === null || !Number.isInteger(pagaCon)) errores.pagaCon = "Escribe la cantidad con números.";
    else if (pagaCon < totalDe(renglones)) errores.pagaCon = "Es menos que el total de tu pedido.";
  }

  if (Object.keys(errores).length) return { errores };
  return {
    pedido: {
      intento: (s.intento as string).toLowerCase(),
      renglones,
      subtotal: totalDe(renglones),
      entrega: entrega!,
      para,
      nombre,
      telefono: telefono!,
      direccion: direccion || null,
      referencias: (domicilio && texto(s.referencias, 160)) || null,
      ubicacion: domicilio && lat !== null && lng !== null ? { lat, lng } : null,
      pago: pago!,
      pagaCon,
      nota: texto(s.nota, 280) || null,
    },
  };
}

/* ---------- Lo que registra la pizzería ---------- */

/** Un pedido hecho en persona o por teléfono, como lo manda el panel. */
export type Registro = Omit<Solicitud, "ubicacion"> & {
  envio: number | null;
  /** En cuánto estará, si es para ahora. */
  minutos: number;
  /** Ya se lo llevaron: no pasa por la cocina, solo se apunta la venta. */
  entregado: boolean;
  /** Si comen ahí: se suma a la cuenta de esa mesa. */
  mesa?: number | null;
};

export type RegistroRevisado = Omit<PedidoRevisado, "telefono"> & {
  telefono: string | null;
  envio: number;
  estado: "aceptado" | "preparando" | "entregado";
  listaA: Date;
  mesa: number | null;
};

/** Cómo se llama un pedido cuando no preguntaron el nombre. */
export const sinNombre = "Mostrador";

/** Limpio tal como se va a guardar: así el panel arma la misma clave que el servidor va a aceptar. */
export const textoLibre = (v: unknown) => texto(v, 60);

/** El pedido que se está corrigiendo, como estaba. */
type Anterior = { para: string | null; renglones: Renglon[] };

/** Lo que ya llevaba el pedido conserva el precio que se le dijo al cliente; lo demás, al de hoy. */
export function articuloDelPanel(clave: string, antes?: Anterior | null): Articulo | null {
  const deAntes = antes?.renglones.find((r) => r.clave === clave);
  if (deAntes) return { clave, nombre: deAntes.nombre, detalle: deAntes.detalle, precio: deAntes.precio };
  const libre = articuloLibre(clave);
  return libre ? (textoLibre(libre.nombre) === libre.nombre ? libre : null) : articulo(clave);
}

/** La lista con más o menos de un artículo. Al quedar en cero, sale de ella. */
export function sumar(renglones: Renglon[], clave: string, diferencia: number, antes?: Anterior | null): Renglon[] {
  const actual = renglones.find((r) => r.clave === clave);
  const base = actual ?? articuloDelPanel(clave, antes);
  if (!base) return renglones;
  const nuevo = { ...base, cantidad: Math.min(maxPorRenglonEnPanel, (actual?.cantidad ?? 0) + diferencia) };
  if (nuevo.cantidad < 1) return renglones.filter((r) => r !== actual);
  return actual ? renglones.map((r) => (r === actual ? nuevo : r)) : [...renglones, nuevo];
}

/** Casi todo es opcional, y no importa si la página está recibiendo pedidos: quien registra tiene al cliente enfrente. */
export function revisarRegistro(
  entrada: unknown,
  ahora: Date,
  antes: Anterior | null = null,
): { pedido: RegistroRevisado; errores?: undefined } | { errores: Errores; pedido?: undefined } {
  const s = objeto(entrada);
  const errores: Errores = {};

  const leidos = leerRenglones(s.renglones, (clave) => articuloDelPanel(clave, antes), maxPorRenglonEnPanel);
  const renglones = leidos ?? [];
  if (!leidos) errores.pedido = "Algo de este pedido ya no está en el menú. Actualiza el panel.";
  else if (!renglones.length) errores.pedido = "Todavía no lleva nada. Toca lo que pidió.";
  else if (totalDe(renglones) !== s.subtotal) errores.pedido = "Los precios cambiaron. Actualiza el panel para ver los de hoy.";
  else if (!esIntento(s.intento)) errores.pedido = "No se pudo leer el pedido. Actualiza el panel e intenta de nuevo.";

  const entrega = entregas.find((e) => e.id === s.entrega)?.id;
  if (!entrega) errores.entrega = "Escoge cómo la quiere.";
  const domicilio = entrega === "domicilio";
  const mesa = entrega === "aqui" && s.mesa ? enteroEntre(s.mesa, 1, maxMesas) : null;
  if (entrega === "aqui" && s.mesa && !mesa) errores.entrega = "Esa mesa no existe.";

  const numero = typeof s.telefono === "string" ? s.telefono.slice(0, 40).trim() : "";
  const telefono = numero ? telefonoLimpio(numero) : null;
  if (numero && !telefono) errores.telefono = "Son 10 dígitos. Si no lo tienes, déjalo vacío.";

  const direccion = domicilio ? texto(s.direccion, 160) : "";
  if (domicilio && direccion.length < 5) errores.direccion = "Escribe a dónde se lleva.";
  const envio = domicilio ? enteroEntre(s.envio, 0, 2000) : 0;
  if (envio === null) errores.envio = "Escribe cuánto cobras por llevarlo. Si no cobras, pon 0.";

  const entregado = s.entregado === true;
  const minutos = enteroEntre(s.minutos, 5, 180);
  const para = entregado || s.para === null || s.para === undefined || s.para === "" ? null : new Date(String(s.para));
  if (!entregado && !para && minutos === null) errores.para = "Escoge en cuánto estará.";
  // La hora que ya tenía un pedido apartado se respeta aunque haya pasado: quizá solo le corrigen el nombre.
  if (para && para.getTime() !== Date.parse(antes?.para ?? "")) {
    const falta = para.getTime() - ahora.getTime();
    if (!(falta > 0 && falta < 60 * 24 * 60 * MINUTO)) errores.para = "Esa hora ya no se puede. Escoge otra.";
  }

  const pago = formasDePago.find((p) => p.id === s.pago)?.id;
  if (!pago) errores.pago = "Escoge cómo paga.";
  let pagaCon: number | null = null;
  if (domicilio && pago === "efectivo" && s.pagaCon !== null && s.pagaCon !== undefined) {
    pagaCon = enteroEntre(s.pagaCon, 1, 100_000);
    if (pagaCon === null) errores.pagaCon = "Escribe la cantidad con números.";
    else if (pagaCon < totalDe(renglones) + (envio ?? 0)) errores.pagaCon = "Es menos que el total.";
  }

  if (Object.keys(errores).length) return { errores };
  return {
    pedido: {
      intento: (s.intento as string).toLowerCase(),
      renglones,
      subtotal: totalDe(renglones),
      entrega: entrega!,
      para,
      estado: entregado ? "entregado" : para ? "aceptado" : "preparando",
      listaA: entregado ? ahora : (para ?? dentroDe(ahora.getTime(), minutos!)),
      nombre: texto(s.nombre, 60) || sinNombre,
      telefono,
      direccion: direccion || null,
      referencias: (domicilio && texto(s.referencias, 160)) || null,
      ubicacion: null,
      envio: envio!,
      pago: pago!,
      pagaCon,
      nota: texto(s.nota, 280) || null,
      mesa,
    },
  };
}
