import { after } from "next/server";
import { MINUTO } from "@/lib/horario";
import { avisarPanel } from "@/lib/servidor/avisos";
import { anotarIntento, intentosDe } from "@/lib/servidor/limites";
import { avisoDePedido, crearPedido, pedidoDelPanel, pedidoPorIntento, pedidosSinAtender } from "@/lib/servidor/pedidos";
import { cuerpo, Falla, quienPide, ruta } from "@/lib/servidor/ruta";
import { consultarTienda } from "@/lib/servidor/tienda";
import { revisar } from "@/lib/solicitud";
import { disponibilidad } from "@/lib/tienda";

/** Lo que dura la vigilancia de un pedido que nadie contesta. */
export const maxDuration = 300;

const espera = (ms: number) => new Promise((listo) => setTimeout(listo, ms));

export const POST = ruta(async (peticion) => {
  const datos = await cuerpo(peticion);
  const repetido = await pedidoPorIntento(datos.intento);
  if (repetido) return repetido;

  const ahora = new Date();
  const tienda = await consultarTienda();
  const d = disponibilidad(tienda, ahora);
  if (!d.recibe) throw new Falla(409, "En este momento no se reciben pedidos en línea.", { tienda });

  const { pedido: revisado, errores } = revisar(datos, tienda, ahora);
  if (errores) throw new Falla(400, "Revisa tus datos.", { errores, tienda });

  // Con datos del celular, muchos clientes salen por la misma conexión: solo cuentan los pedidos que no se han aceptado.
  const quien = quienPide(peticion);
  if ((await pedidosSinAtender(revisado.telefono)) >= 3) throw new Falla(429, "Ya mandaste varios pedidos. Espera a que te contestemos o llámanos.");
  if ((await intentosDe("pedido", quien, 600)) >= 10) throw new Falla(429, "Tenemos muchos pedidos sin contestar. Intenta en unos minutos o llámanos.");

  const { pedido, nuevo } = await crearPedido(revisado, tienda);
  if (nuevo) {
    await anotarIntento("pedido", quien, pedido.numero);
    after(async () => {
      await avisarPanel(avisoDePedido(pedido));
      if (!d.inmediato) return; // Está cerrado: lo verán al abrir, no hace falta insistir.
      for (const minutos of [2, 4]) {
        await espera(2 * MINUTO);
        const p = await pedidoDelPanel(pedido.numero);
        if (p?.estado !== "nuevo") return;
        await avisarPanel(avisoDePedido(p, minutos));
      }
    });
  }
  return { codigo: pedido.codigo, numero: pedido.numero };
});
