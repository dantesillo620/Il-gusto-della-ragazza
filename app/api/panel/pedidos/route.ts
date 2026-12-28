import { pedidosDelDia } from "@/lib/servidor/pedidos";
import { ruta } from "@/lib/servidor/ruta";
import { exigirSesion, renovarSesion } from "@/lib/servidor/sesion";
import { tablero } from "@/lib/servidor/tablero";

/** Los pedidos en curso o, con `?dia=2026-12-31`, los de ese día. */
export const GET = ruta(async (peticion) => {
  const sesion = await exigirSesion();
  const dia = peticion.nextUrl.searchParams.get("dia");
  if (dia) return { pedidos: await pedidosDelDia(dia) };

  await renovarSesion(sesion, peticion);
  return tablero();
});
