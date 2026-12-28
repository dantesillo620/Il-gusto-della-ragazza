import { after } from "next/server";
import type { Accion } from "@/lib/estados";
import { avisarCliente } from "@/lib/servidor/avisos";
import { avisoParaCliente, cambiarHora, corregirPedido, moverPedido, pedidoDelPanel } from "@/lib/servidor/pedidos";
import { cuerpo, Falla, ruta } from "@/lib/servidor/ruta";
import { exigirSesion } from "@/lib/servidor/sesion";
import { revisarRegistro } from "@/lib/solicitud";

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

/** Corrige un pedido que registró la pizzería. */
export const PUT = ruta<RouteContext<"/api/panel/pedidos/[numero]">>(async (peticion, { params }) => {
  await exigirSesion();
  const numero = Number((await params).numero);
  const actual = Number.isSafeInteger(numero) ? await pedidoDelPanel(numero) : null;
  if (!actual) throw new Falla(404, "Ese pedido no existe.");
  const ahora = new Date();
  const { pedido, errores } = revisarRegistro(await cuerpo(peticion), ahora, actual);
  if (errores) throw new Falla(400, errores.pedido ?? "Revisa lo que está marcado.", { errores });
  return { pedido: await corregirPedido(actual, pedido, ahora) };
});
