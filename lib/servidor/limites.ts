import "server-only";
import { createHash } from "node:crypto";
import { ejecutar, fila } from "./bd";

const claveDe = (que: string, quien: string) => `${que}:${createHash("sha256").update(quien).digest("base64url").slice(0, 24)}`;

/** Cuántas veces lo ha intentado en los últimos `segundos`. */
export async function intentosDe(que: string, quien: string, segundos: number): Promise<number> {
  const r = await fila<{ n: number }>("select count(*) as n from intentos where clave = $1 and en > now() - make_interval(secs => $2)", [
    claveDe(que, quien),
    segundos,
  ]);
  return r!.n;
}

export const anotarIntento = (que: string, quien: string, pedido: number | null = null) =>
  ejecutar("insert into intentos (clave, pedido) values ($1, $2)", [claveDe(que, quien), pedido]);

export const olvidarIntentos = (que: string, quien: string) => ejecutar("delete from intentos where clave = $1", [claveDe(que, quien)]);
