import { cuerpo, ruta } from "@/lib/servidor/ruta";
import { equipos, exigirSesion } from "@/lib/servidor/sesion";
import { ajustarTienda, refrescarPagina } from "@/lib/servidor/tienda";

export const GET = ruta(async () => ({ equipos: await equipos(await exigirSesion()) }));

export const PATCH = ruta(async (peticion) => {
  await exigirSesion();
  const tienda = await ajustarTienda(await cuerpo(peticion), new Date());
  refrescarPagina();
  return { tienda };
});
