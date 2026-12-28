import { pedidosDelDia, registrarPedido } from "@/lib/servidor/pedidos";
import { cuerpo, Falla, ruta } from "@/lib/servidor/ruta";
import { exigirSesion, renovarSesion } from "@/lib/servidor/sesion";
import { tablero } from "@/lib/servidor/tablero";
import { revisarRegistro } from "@/lib/solicitud";

/** Los pedidos en curso o, con `?dia=2026-12-31`, los de ese día. */
export const GET = ruta(async (peticion) => {
  const sesion = await exigirSesion();
  const dia = peticion.nextUrl.searchParams.get("dia");
  if (dia) return { pedidos: await pedidosDelDia(dia) };

  await renovarSesion(sesion, peticion);
  return tablero();
});

/** Registra un pedido que alguien hizo en persona o por teléfono. */
export const POST = ruta(async (peticion) => {
  await exigirSesion();
  const ahora = new Date();
  const { pedido, errores } = revisarRegistro(await cuerpo(peticion), ahora);
  if (errores) throw new Falla(400, errores.pedido ?? "Revisa lo que está marcado.", { errores });
  return { pedido: await registrarPedido(pedido, ahora) };
});
