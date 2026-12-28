import { after } from "next/server";
import type { Accion } from "@/lib/estados";
import { avisarCliente } from "@/lib/servidor/avisos";
import { avisoParaCliente, cambiarHora, moverPedido } from "@/lib/servidor/pedidos";
import { cuerpo, Falla, ruta } from "@/lib/servidor/ruta";
import { exigirSesion } from "@/lib/servidor/sesion";

const acciones = ["aceptar", "empezar", "lista", "salio", "entregar", "cancelar", "regresar", "hora"] as const satisfies readonly (Accion | "hora")[];

/** Mueve un pedido: `{ accion, desde, minutos?, envio?, motivo? }` */
export const POST = ruta<RouteContext<"/api/panel/pedidos/[numero]">>(async (peticion, { params }) => {
  await exigirSesion();
  const numero = Number((await params).numero);
  const datos = await cuerpo(peticion);
  const accion = acciones.find((a) => a === datos.accion);
  if (!accion || !Number.isSafeInteger(numero)) throw new Falla(400, "Esa acción no existe.");

  const ahora = new Date();
  const pedido = accion === "hora" ? await cambiarHora(numero, datos.minutos, ahora) : await moverPedido(numero, accion, datos, ahora);
  const aviso = avisoParaCliente(pedido, accion);
  if (aviso) after(() => avisarCliente(pedido.numero, aviso));
  return { pedido };
});
