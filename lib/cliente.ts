/** Lo que respondió el servidor cuando algo no salió. `estado` 0 significa que ni siquiera se pudo conectar. */
export class ErrorDeApi extends Error {
  constructor(
    readonly estado: number,
    mensaje: string,
    readonly datos: Record<string, unknown> = {},
  ) {
    super(mensaje);
  }
}

export async function api<T = unknown>(ruta: string, metodo: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" = "GET", cuerpo?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/api/${ruta}`, {
      method: metodo,
      headers: cuerpo === undefined ? undefined : { "Content-Type": "application/json" },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new ErrorDeApi(0, "No pudimos conectar. Revisa tu internet e intenta de nuevo.");
  }
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) throw new ErrorDeApi(r.status, datos.error ?? "Algo falló. Intenta de nuevo.", datos);
  return datos;
}

export const mensajeDe = (e: unknown) => (e instanceof ErrorDeApi ? e.message : "Algo falló. Intenta de nuevo.");

/** Memoria de este navegador. Sin almacenamiento disponible simplemente no recuerda. */
export const memoria = {
  leer<T>(llave: string): T | null {
    try {
      return JSON.parse(localStorage.getItem(llave) ?? "null");
    } catch {
      return null;
    }
  },
  guardar(llave: string, valor: unknown) {
    try {
      if (valor === null) localStorage.removeItem(llave);
      else localStorage.setItem(llave, JSON.stringify(valor));
    } catch {}
  },
};
