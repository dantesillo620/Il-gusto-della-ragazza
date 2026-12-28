import { after } from "next/server";
import { cuandoEs } from "@/lib/horario";
import { avisarPanel } from "@/lib/servidor/avisos";
import { cancelarComoCliente, conPunto, consultarPedido } from "@/lib/servidor/pedidos";
import { Falla, ruta } from "@/lib/servidor/ruta";

type Contexto = RouteContext<"/api/pedidos/[codigo]">;

export const GET = ruta<Contexto>(async (_, { params }) => {
  const r = await consultarPedido((await params).codigo);
  if (!r) throw new Falla(404, "No encontramos ese pedido.");
  return r;
});

/** El cliente cancela su propio pedido. */
export const DELETE = ruta<Contexto>(async (_, { params }) => {
  const { pedido, antes } = await cancelarComoCliente((await params).codigo);
  // Si ya lo habían aceptado para más tarde, hay que avisar que no lo preparen.
  if (antes === "aceptado")
    after(() =>
      avisarPanel({
        titulo: `${pedido.nombre} canceló su pedido`,
        texto: conPunto(`Era el pedido ${pedido.numero}${pedido.para ? `, para ${cuandoEs(new Date(pedido.para), new Date())}` : ""}`),
        url: "/panel",
        etiqueta: `pedido-${pedido.numero}`,
        insistente: true,
      }),
    );
  return { pedido };
});
