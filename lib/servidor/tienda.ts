import "server-only";
import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import { formasDePago, horario, jornada, type Horas, type Pago } from "@/lib/datos";
import { festivoDe } from "@/lib/festivos";
import { claveDeDia, esDia, momento } from "@/lib/horario";
import { maxMesas } from "@/lib/mesas";
import { tiendaApagada, vencimiento, type Modo, type Tienda } from "@/lib/tienda";
import { ejecutar, fila, hayBase } from "./bd";
import { Falla } from "./ruta";

type Fila = { modo: Modo; modo_hasta: Date | null; dias: Tienda["dias"]; domicilio: boolean; envio: number | null; minutos: number; pagos: Pago[]; mesas: number; lista: boolean };

/** Como está en este momento. */
export async function consultarTienda(): Promise<Tienda> {
  if (!hayBase()) return tiendaApagada;
  const a = (await fila<Fila>("select modo, modo_hasta, dias, domicilio, envio, minutos, pagos, mesas, clave is not null as lista from ajustes"))!;
  return { lista: a.lista, modo: a.modo, hasta: a.modo_hasta?.toISOString() ?? null, dias: a.dias, domicilio: a.domicilio, envio: a.envio, minutos: a.minutos, pagos: a.pagos, mesas: a.mesas };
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

/** Revisa las fechas que se quieren cambiar. Las que quedan como siempre van en null, que las quita de la lista. */
function revisarDias(entrada: unknown, ahora: Date) {
  if (typeof entrada !== "object" || !entrada) throw new Falla(400, "No se entendió qué día cambiar.");
  const dias: Record<string, Horas | "cerrado" | null> = {};
  for (const [dia, v] of Object.entries(entrada)) {
    if (!esDia(dia) || dia < claveDeDia(ahora) || dia > claveDeDia(momento(ahora, 366, 0))) throw new Falla(400, "Ese día no se puede cambiar.");
    const siempre = horario[new Date(dia).getUTCDay()];
    // También se puede pedir null: el día vuelve a lo de siempre y, si es festivo, queda otra vez por confirmar.
    if (v === "cerrado" || v === null) {
      dias[dia] = siempre && v;
      continue;
    }
    const { abre, cierra } = (v ?? {}) as Record<string, unknown>;
    const horas = {
      abre: entero(abre, jornada.desde, jornada.hasta - 1, "Escoge a qué hora abren."),
      cierra: entero(cierra, jornada.desde + 1, jornada.hasta, "Escoge a qué hora cierran."),
    };
    if (horas.cierra <= horas.abre) throw new Falla(400, "La hora de cerrar tiene que ser después de la de abrir.");
    // En un festivo se guarda aunque sea lo de siempre: es la manera de confirmar que sí abren.
    dias[dia] = horas.abre === siempre?.abre && horas.cierra === siempre.cierra && !festivoDe(dia) ? null : horas;
  }
  return dias;
}

/** Cambia solo lo que venga en `cambios`. Después hay que llamar a `refrescarPagina`. */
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
  if ("mesas" in cambios) columnas.mesas = entero(cambios.mesas, 0, maxMesas, `Pueden ser hasta ${maxMesas} mesas.`);
  if ("dias" in cambios) columnas.dias = revisarDias(cambios.dias, ahora);
  const nombres = Object.keys(columnas);
  if (nombres.length) {
    // Los días se suman a los que ya había, así dos equipos pueden cambiar fechas distintas al mismo tiempo.
    const nuevo = (n: string, i: number) => (n === "dias" ? `jsonb_strip_nulls(dias || $${i + 1})` : `$${i + 1}`);
    await ejecutar(`update ajustes set ${nombres.map((n, i) => `${n} = ${nuevo(n, i)}`).join(", ")}`, Object.values(columnas));
  }
  return consultarTienda();
}
