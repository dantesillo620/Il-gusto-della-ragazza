import { cuerpo, ruta } from "@/lib/servidor/ruta";
import { cerrarSesion, exigirSesion } from "@/lib/servidor/sesion";

export const POST = ruta(async (peticion) => {
  const sesion = await exigirSesion();
  await cerrarSesion(sesion, (await cuerpo(peticion)).todas === true);
});
