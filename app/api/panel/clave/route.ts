import { anotarIntento, intentosDe } from "@/lib/servidor/limites";
import { cuerpo, Falla, ruta } from "@/lib/servidor/ruta";
import { cambiarClave, claveCorrecta, claveGuardada, exigirSesion, revisarClave } from "@/lib/servidor/sesion";

export const POST = ruta(async (peticion) => {
  const sesion = await exigirSesion();
  const { actual, nueva } = await cuerpo(peticion);
  if ((await intentosDe("clave", sesion, 900)) >= 10) throw new Falla(429, "Demasiados intentos. Espera 15 minutos y vuelve a probar.");
  await anotarIntento("clave", sesion);
  if (typeof actual !== "string" || !(await claveCorrecta(actual, await claveGuardada()))) throw new Falla(400, "La contraseña actual no es correcta.");
  await cambiarClave(sesion, revisarClave(nueva));
});
