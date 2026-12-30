import "server-only";
import { formasDePago } from "@/lib/datos";
import type { PedidoPanel } from "@/lib/estados";
import { maxMesas } from "@/lib/mesas";
import { filas } from "./bd";
import { paraPanel, type Fila } from "./pedidos";
import { Falla } from "./ruta";

/** Lo que se le sigue debiendo a una mesa. */
const sinCobrar = "cobrado_en is null and estado <> 'cancelado'";

function mesaValida(mesa: unknown): number {
  if (typeof mesa !== "number" || !Number.isInteger(mesa) || mesa < 1 || mesa > maxMesas) throw new Falla(400, "Esa mesa no existe.");
  return mesa;
}

function numerosValidos(numeros: unknown): number[] {
  if (!Array.isArray(numeros) || !numeros.length || numeros.length > 200 || !numeros.every(Number.isSafeInteger)) throw new Falla(400, "No se entendió qué pedidos son.");
  return numeros;
}

/** Cobra todo lo que debe una mesa. `total` es lo que se veía en pantalla: si otro equipo cambió la cuenta, no se cobra. */
export async function cobrarMesa(cual: unknown, forma: unknown, total: unknown, ahora: Date): Promise<PedidoPanel[]> {
  const mesa = mesaValida(cual);
  const pago = formasDePago.find((f) => f.id === forma)?.id;
  if (!pago || !Number.isSafeInteger(total)) throw new Falla(400, "Escoge cómo pagan.");
  const cobrados = await filas<Fila>(
    `with cuenta as (select id, subtotal + coalesce(envio, 0) as pesos from pedidos where mesa = $1 and ${sinCobrar} for update)
     update pedidos set cobrado_en = $2, actualizado_en = $2, pago = $3
     where id in (select id from cuenta) and (select sum(pesos) from cuenta) = $4 returning *`,
    [mesa, ahora, pago, total],
  );
  if (!cobrados.length) throw new Falla(409, `La cuenta de la mesa ${mesa} cambió. Revísala antes de cobrarla.`);
  return cobrados.map(paraPanel);
}

/** Vuelve a abrir una cuenta que se cobró por error. */
export async function deshacerCobro(cual: unknown, numeros: unknown, ahora: Date): Promise<PedidoPanel[]> {
  const mesa = mesaValida(cual);
  const abiertos = await filas<Fila>(
    `update pedidos set cobrado_en = null, actualizado_en = $3
     where id = any($2::bigint[]) and mesa = $1 and cobrado_en is not null and not exists (select 1 from pedidos where mesa = $1 and ${sinCobrar}) returning *`,
    [mesa, numerosValidos(numeros), ahora],
  );
  if (!abiertos.length) throw new Falla(409, `La mesa ${mesa} ya tiene otra cuenta. Cóbrala o cámbiala de mesa primero.`);
  return abiertos.map(paraPanel);
}

/** Pasa pedidos de quienes comen ahí a una mesa, o los deja sin mesa con null. Si estaba ocupada, se suman a su cuenta. */
export async function pasarAMesa(cual: unknown, numeros: unknown, ahora: Date): Promise<PedidoPanel[]> {
  const mesa = cual === null ? null : mesaValida(cual);
  const pasados = await filas<Fila>(
    `update pedidos set mesa = $1, actualizado_en = $3
     where id = any($2::bigint[]) and entrega = 'aqui' and estado <> 'nuevo' and ${sinCobrar} and (mesa is not null or estado <> 'entregado') returning *`,
    [mesa, numerosValidos(numeros), ahora],
  );
  if (!pasados.length) throw new Falla(409, "Eso ya se cobró o se canceló. Así va ahora.");
  return pasados.map(paraPanel);
}
