import { terminado } from "@/lib/estados";
import { avisarCliente, suscribirCliente } from "@/lib/servidor/avisos";
import { anotarIntento, intentosDe } from "@/lib/servidor/limites";
import { pedidoDelCliente } from "@/lib/servidor/pedidos";
import { cuerpo, Falla, ruta } from "@/lib/servidor/ruta";

type Contexto = RouteContext<"/api/pedidos/[codigo]/avisos">;

async function pedidoEnCurso({ params }: Contexto) {
  const pedido = await pedidoDelCliente((await params).codigo);
  if (!pedido || terminado(pedido.estado)) throw new Falla(404, "Ese pedido ya terminó.");
  if ((await intentosDe("aviso", pedido.codigo, 3600)) >= 20) throw new Falla(429, "Demasiados intentos. Prueba más tarde.");
  await anotarIntento("aviso", pedido.codigo);
  return pedido;
}

/** Avisarle al cliente cuando cambie su pedido. */
export const POST = ruta<Contexto>(async (peticion, contexto) => {
  const { numero } = await pedidoEnCurso(contexto);
  await suscribirCliente(numero, (await cuerpo(peticion)).suscripcion);
});

/** Confirmarle, con un aviso de verdad, que los va a recibir. */
export const PUT = ruta<Contexto>(async (_, contexto) => {
  const { numero, codigo } = await pedidoEnCurso(contexto);
  const llego = await avisarCliente(numero, {
    titulo: "Aquí te avisamos",
    texto: "Cuando cambie tu pedido verás una notificación como esta.",
    url: `/pedido/${codigo}`,
    etiqueta: `seguimiento-${numero}`,
  });
  if (!llego) throw new Falla(502, "El aviso no salió. Intenta de nuevo en un minuto.");
});
