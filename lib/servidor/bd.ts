import "server-only";
import { attachDatabasePool } from "@vercel/functions";
import { Pool, types, type QueryResultRow } from "pg";

// Los identificadores caben de sobra en un número de JavaScript.
types.setTypeParser(types.builtins.INT8, Number);

const compartido = globalThis as { ragazzaBD?: Pool };

export const hayBase = () => Boolean(process.env.DATABASE_URL);

function conexion() {
  if (!compartido.ragazzaBD) {
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL?.replace("sslmode=require", "sslmode=verify-full"),
      max: 5,
      idleTimeoutMillis: 5_000,
      connectionTimeoutMillis: 10_000,
    });
    // Neon se duerme cuando no hay uso y cierra las conexiones libres: es normal, la siguiente consulta abre otra.
    pool.on("error", (e) => console.warn("Conexión cerrada por la base de datos:", e.message));
    attachDatabasePool(pool);
    compartido.ragazzaBD = pool;
  }
  return compartido.ragazzaBD;
}

export async function filas<T extends QueryResultRow>(consulta: string, valores: unknown[] = []): Promise<T[]> {
  return (await conexion().query<T>(consulta, valores)).rows;
}

export async function fila<T extends QueryResultRow>(consulta: string, valores: unknown[] = []): Promise<T | undefined> {
  return (await filas<T>(consulta, valores))[0];
}

/** Cuántas filas cambió. */
export async function ejecutar(consulta: string, valores: unknown[] = []): Promise<number> {
  return (await conexion().query(consulta, valores)).rowCount ?? 0;
}
