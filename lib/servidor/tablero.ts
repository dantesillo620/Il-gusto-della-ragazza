import "server-only";
import { pedidosEnCurso, ponerAlDia } from "./pedidos";
import { consultarTienda } from "./tienda";

/** Todo lo que el panel enseña en su pantalla principal. */
export async function tablero() {
  const ahora = Date.now();
  await ponerAlDia(ahora);
  const [pedidos, tienda] = await Promise.all([pedidosEnCurso(), consultarTienda()]);
  return { pedidos, tienda, ahora, version: process.env.VERCEL_DEPLOYMENT_ID ?? "local" };
}
