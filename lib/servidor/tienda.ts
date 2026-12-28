import "server-only";
import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import { formasDePago, type Pago } from "@/lib/datos";
import { tiendaApagada, vencimiento, type Modo, type Tienda } from "@/lib/tienda";
import { ejecutar, fila, hayBase } from "./bd";
import { Falla } from "./ruta";

type Fila = { modo: Modo; modo_hasta: Date | null; domicilio: boolean; envio: number | null; minutos: number; pagos: Pago[]; lista: boolean };

/** Como está en este momento. */
export async function consultarTienda(): Promise<Tienda> {
  if (!hayBase()) return tiendaApagada;
  const a = (await fila<Fila>("select modo, modo_hasta, domicilio, envio, minutos, pagos, clave is not null as lista from ajustes"))!;
  return { lista: a.lista, modo: a.modo, hasta: a.modo_hasta?.toISOString() ?? null, domicilio: a.domicilio, envio: a.envio, minutos: a.minutos, pagos: a.pagos };
}

/**
 * La misma información, guardada dentro de la página. Así las visitas no despiertan a la base de datos:
 * solo se vuelve a consultar cuando alguien cambia algo en el panel, o cada hora por si acaso.
 */
export async function tiendaGuardada(): Promise<Tienda> {
  "use cache";
  cacheTag("tienda");
  cacheLife({ stale: 300, revalidate: 3600, expire: 30 * 24 * 3600 });
  return consultarTienda();
}

export const refrescarPagina = () => revalidateTag("tienda", { expire: 0 });

const entero = (v: unknown, min: number, max: number, mensaje: string) => {
  if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) throw new Falla(400, mensaje);
  return v;
};

/** Cambia solo lo que venga en `cambios`. */
export async function ajustarTienda(cambios: Record<string, unknown>, ahora: Date): Promise<Tienda> {
  const columnas: Record<string, unknown> = {};
  if ("modo" in cambios) {
    const modo = (["horario", "abierto", "pausa", "cerrado"] as const).find((m) => m === cambios.modo);
    if (!modo) throw new Falla(400, "Ese modo no existe.");
    const minutos = cambios.duracion == null ? null : entero(cambios.duracion, 5, 24 * 60, "Esa duración no se puede.");
    columnas.modo = modo;
    columnas.modo_hasta = vencimiento(modo, minutos, ahora);
  }
  if ("domicilio" in cambios) columnas.domicilio = cambios.domicilio === true;
  if ("envio" in cambios) columnas.envio = cambios.envio === null ? null : entero(cambios.envio, 0, 2000, "Escribe el costo del envío con números, sin centavos.");
  if ("minutos" in cambios) columnas.minutos = entero(cambios.minutos, 5, 180, "Escribe entre 5 y 180 minutos.");
  if ("pagos" in cambios) {
    const pagos = formasDePago.map((p) => p.id).filter((id) => Array.isArray(cambios.pagos) && cambios.pagos.includes(id));
    if (!pagos.length) throw new Falla(400, "Deja al menos una forma de pago.");
    columnas.pagos = pagos;
  }
  const nombres = Object.keys(columnas);
  if (nombres.length) {
    await ejecutar(`update ajustes set ${nombres.map((n, i) => `${n} = $${i + 1}`).join(", ")}`, Object.values(columnas));
    refrescarPagina();
  }
  return consultarTienda();
}
