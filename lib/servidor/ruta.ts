import "server-only";
import { unstable_rethrow } from "next/navigation";
import { connection, type NextRequest } from "next/server";
import { hayBase } from "./bd";

/** Un error que sí se le explica a quien hizo la petición. */
export class Falla extends Error {
  constructor(
    readonly estado: number,
    mensaje: string,
    readonly extra: Record<string, unknown> = {},
  ) {
    super(mensaje);
  }
}

const sinGuardar = { "Cache-Control": "no-store" };

/** Envuelve una ruta de la API: nada se guarda en caché, los errores salen en español y solo la propia página puede escribir. */
export function ruta<Contexto = unknown>(hacer: (peticion: NextRequest, contexto: Contexto) => Promise<unknown>) {
  return async (peticion: NextRequest, contexto: Contexto): Promise<Response> => {
    try {
      await connection();
      if (peticion.method !== "GET") {
        const origen = peticion.headers.get("sec-fetch-site");
        if (origen && origen !== "same-origin") throw new Falla(403, "Esta petición viene de otro sitio.");
      }
      if (!hayBase()) throw new Falla(503, "Los pedidos en línea no están disponibles en esta versión de la página.");
      return Response.json((await hacer(peticion, contexto)) ?? {}, { headers: sinGuardar });
    } catch (e) {
      unstable_rethrow(e);
      if (e instanceof Falla) return Response.json({ error: e.message, ...e.extra }, { status: e.estado, headers: sinGuardar });
      console.error(`${peticion.method} ${peticion.nextUrl.pathname}`, e);
      return Response.json({ error: "Algo falló de nuestro lado. Intenta de nuevo." }, { status: 500, headers: sinGuardar });
    }
  };
}

/** El cuerpo JSON de la petición, con un tope de tamaño. */
export async function cuerpo(peticion: NextRequest): Promise<Record<string, unknown>> {
  if (!peticion.headers.get("content-type")?.startsWith("application/json")) throw new Falla(415, "Se esperaba JSON.");
  const texto = await peticion.text();
  if (texto.length > 20_000) throw new Falla(413, "Son demasiados datos.");
  try {
    const datos: unknown = JSON.parse(texto);
    if (typeof datos === "object" && datos && !Array.isArray(datos)) return datos as Record<string, unknown>;
  } catch {}
  throw new Falla(400, "No se entendió la petición.");
}

/** En Vercel esta cabecera la pone la plataforma: el visitante no la puede falsificar. */
export const quienPide = (peticion: NextRequest) => peticion.headers.get("x-real-ip") ?? "local";
