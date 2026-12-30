// Llena la base local con pedidos de ejemplo para ver el panel en movimiento. Borra los pedidos que hubiera.
import { randomUUID } from "node:crypto";
import type { Accion } from "@/lib/estados";
import { claveDeDia, dentroDe, momento } from "@/lib/horario";
import { ejecutar, fila } from "@/lib/servidor/bd";
import { cobrarMesa, pasarAMesa } from "@/lib/servidor/mesas";
import { crearPedido, moverPedido, registrarPedido } from "@/lib/servidor/pedidos";
import { cifrarClave } from "@/lib/servidor/sesion";
import { totalDe, articulo } from "@/lib/carta";
import { revisarRegistro, type PedidoRevisado, type Registro } from "@/lib/solicitud";
import { tiendaApagada } from "@/lib/tienda";

if (!["localhost", "127.0.0.1"].includes(new URL(process.env.DATABASE_URL!).hostname)) throw new Error("Los ejemplos son solo para la base de datos local.");

/** Solo sirve en la base local. */
const CLAVE_LOCAL = "tres pizzas calientes";

await ejecutar("truncate pedidos, avisos, intentos restart identity cascade");
const { clave } = (await fila<{ clave: string | null }>("select clave from ajustes"))!;
if (!clave) await ejecutar("update ajustes set clave = $1", [await cifrarClave(CLAVE_LOCAL)]);
await ejecutar("update ajustes set dias = '{}', modo = 'abierto', modo_hasta = now() + interval '3 hours', envio = 40, pagos = '{efectivo,transferencia}', mesas = 8");

const tienda = { ...tiendaApagada, lista: true, envio: 40 };
const hace = (minutos: number) => new Date(Date.now() - minutos * 60_000);

async function ejemplo(datos: Partial<PedidoRevisado> & { lleva: [string, number][] }, llego: number, pasos: [Accion, number, Record<string, unknown>?][] = []) {
  const { lleva, ...resto } = datos;
  const renglones = lleva.map(([clave, cantidad]) => ({ ...articulo(clave)!, cantidad }));
  const { pedido } = await crearPedido(
    {
      intento: randomUUID(),
      renglones,
      subtotal: totalDe(renglones),
      entrega: "llevar",
      para: null,
      nombre: "Ana López",
      telefono: "3435550101",
      direccion: null,
      referencias: null,
      ubicacion: null,
      pago: "efectivo",
      pagaCon: null,
      nota: null,
      ...resto,
    },
    tienda,
  );
  await ejecutar("update pedidos set creado_en = $2, actualizado_en = $2 where id = $1", [pedido.numero, hace(llego)]);
  for (const [accion, minutos, extra] of pasos) await moverPedido(pedido.numero, accion, { minutos: 30, envio: 40, motivo: "Ya vamos a cerrar", ...extra }, hace(minutos));
  return pedido.numero;
}

/** Uno que alguien pidió en persona o por teléfono y se registró en el panel. */
async function registrado(datos: Partial<Registro> & { lleva: [string, number][] }, llego: number) {
  const { lleva, ...resto } = datos;
  const renglones = lleva.map(([clave, cantidad]) => ({ ...articulo(clave)!, cantidad }));
  const { pedido } = revisarRegistro({ intento: randomUUID(), renglones, subtotal: totalDe(renglones), entrega: "llevar", minutos: 30, pago: "efectivo", ...resto }, hace(llego));
  return (await registrarPedido(pedido!, hace(llego))).numero;
}

/** Lo que una mesa pidió de una vez. */
async function enMesa(mesa: number, lleva: [string, number][], llego: number, pasos: [Accion, number][] = []) {
  const numero = await registrado({ entrega: "aqui", mesa, lleva, entregado: lleva.every(([clave]) => clave.startsWith("bebida:")) }, llego);
  for (const [accion, minutos] of pasos) await moverPedido(numero, accion, {}, hace(minutos));
}

// Ayer
const ayer = await ejemplo({ nombre: "Lupita", lleva: [["casa:mexicana", 2]] }, 1500, [["aceptar", 1495], ["lista", 1465], ["entregar", 1455]]);
await ejecutar("update pedidos set creado_en = $2 where id = $1", [ayer, momento(new Date(), -1, 19 * 60 + 12)]);
// Hoy, ya terminados
await ejemplo({ nombre: "Jorge", entrega: "aqui", lleva: [["casa:especial", 1], ["bebida:corona-clara", 4]] }, 95, [["aceptar", 93], ["lista", 65], ["entregar", 62]]);
await ejemplo({ nombre: "Familia Ruiz", pago: "transferencia", lleva: [["casa:ragazza", 3], ["bebida:refresco-familiar", 2]] }, 80, [["aceptar", 78], ["lista", 44], ["entregar", 38]]);
await registrado({ lleva: [["bebida:corona-oscura", 2]], entregado: true }, 58);
await ejemplo({ nombre: "Paty", entrega: "domicilio", direccion: "Camino a Las Piedrotas km 4", lleva: [["casa:hawaiana", 1]] }, 70, [["cancelar", 66, { motivo: "No llegamos a esa dirección" }]]);
// En curso
await ejemplo(
  { nombre: "Rosa Elena", entrega: "domicilio", direccion: "Matamoros 87", referencias: "Casa amarilla, frente a la tienda", ubicacion: { lat: 19.9486, lng: -103.7601 }, pagaCon: 500, lleva: [["casa:italiana", 1], ["bebida:refresco", 2]] },
  41,
  [["aceptar", 39], ["lista", 8], ["salio", 5]],
);
await ejemplo({ nombre: "Memo", lleva: [["casa:chiperoni", 2]] }, 36, [["aceptar", 34], ["lista", 2]]);
await ejemplo({ nombre: "Doña Carmen", nota: "Una sin cebolla, por favor. Es para un cumpleaños.", lleva: [["casa:especial", 2], ["casa:hawaiana", 1]] }, 33, [["aceptar", 32]]);
const luis = await ejemplo({ nombre: "Luis Ángel", entrega: "aqui", lleva: [["armada:jamon+jalapeno:queso", 1], ["bebida:agua", 2]] }, 14, [["aceptar", 12]]);
await pasarAMesa(6, [luis], hace(3));
await ejemplo({ nombre: "Mariana", entrega: "aqui", lleva: [["casa:vegetariana", 1]] }, 11, [["aceptar", 10]]);
await ejemplo({ nombre: "Grupo de Ciclismo", para: dentroDe(Date.now(), 150), lleva: [["casa:carnes-frias", 4], ["casa:vegetariana", 2], ["bebida:refresco-familiar", 3]] }, 50, [["aceptar", 48]]);
await registrado({ nombre: "Don Chuy", nota: "La mitad sin jalapeño", lleva: [["casa:ranchera", 1], ["bebida:refresco", 2]] }, 6);
// Mesas: una ya pagó, una está comiendo, a una le falta su pizza, a otra hay que llevársela y en la 6 está quien pidió en la página
await enMesa(2, [["casa:ragazza", 1], ["bebida:refresco", 2]], 130, [["lista", 112], ["entregar", 111]]);
await enMesa(2, [["bebida:corona-clara", 2]], 100);
await cobrarMesa(2, "efectivo", 380, hace(64));
await enMesa(1, [["casa:carnes-frias", 1], ["bebida:refresco", 3]], 52, [["lista", 34], ["entregar", 33]]);
await enMesa(3, [["casa:hawaiana", 1], ["bebida:agua", 2]], 47, [["lista", 28], ["entregar", 27]]);
await enMesa(3, [["bebida:corona-oscura", 2]], 21);
await enMesa(3, [["casa:especial", 1]], 9);
await enMesa(5, [["casa:mexicana", 2], ["bebida:refresco-familiar", 1]], 25, [["lista", 1]]);
// Por contestar
await ejemplo(
  { nombre: "Sofía Hernández", entrega: "domicilio", direccion: "Hidalgo 12", referencias: "Portón verde, tocar fuerte", ubicacion: { lat: 19.9527, lng: -103.7589 }, pagaCon: 1000, nota: "La Ragazza sin aceituna", lleva: [["casa:ragazza", 2], ["bebida:refresco", 1]] },
  5,
);
await ejemplo({ nombre: "Beto", lleva: [["casa:pinaroni", 1]] }, 0);

console.log(`Listo: ${claveDeDia(new Date())}, con pedidos en cada estado. La contraseña local del panel está en scripts/ejemplo.mts, si no habías creado otra.`);
process.exit();
