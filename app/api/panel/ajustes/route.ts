import { cuerpo, ruta } from "@/lib/servidor/ruta";
import { equipos, exigirSesion } from "@/lib/servidor/sesion";
import { ajustarTienda } from "@/lib/servidor/tienda";

export const GET = ruta(async () => ({ equipos: await equipos(await exigirSesion()) }));

export const PATCH = ruta(async (peticion) => {
  await exigirSesion();
  return { tienda: await ajustarTienda(await cuerpo(peticion), new Date()) };
});
