import { cobrarMesa, deshacerCobro, pasarAMesa } from "@/lib/servidor/mesas";
import { cuerpo, Falla, ruta } from "@/lib/servidor/ruta";
import { exigirSesion } from "@/lib/servidor/sesion";

/** Lo que se hace con la cuenta de una mesa. Lo que van pidiendo se registra como cualquier otro pedido, con su `mesa`. */
export const POST = ruta(async (peticion) => {
  await exigirSesion();
  const { accion, mesa, pedidos, pago, total } = await cuerpo(peticion);
  const ahora = new Date();
  switch (accion) {
    case "cobrar":
      return { pedidos: await cobrarMesa(mesa, pago, total, ahora) };
    case "deshacer":
      return { pedidos: await deshacerCobro(mesa, pedidos, ahora) };
    case "pasar":
      return { pedidos: await pasarAMesa(mesa, pedidos, ahora) };
  }
  throw new Falla(400, "Esa acción no existe.");
});
