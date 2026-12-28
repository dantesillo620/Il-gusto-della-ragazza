import { anotarIntento, intentosDe, olvidarIntentos } from "@/lib/servidor/limites";
import { cuerpo, Falla, quienPide, ruta } from "@/lib/servidor/ruta";
import { abrirSesion, claveCorrecta, claveGuardada } from "@/lib/servidor/sesion";

const QUINCE_MINUTOS = 15 * 60;

export const POST = ruta(async (peticion) => {
  const { clave } = await cuerpo(peticion);
  const quien = quienPide(peticion);
  if ((await intentosDe("entrar", quien, QUINCE_MINUTOS)) >= 10 || (await intentosDe("entrar", "todos", QUINCE_MINUTOS)) >= 100)
    throw new Falla(429, "Demasiados intentos. Espera 15 minutos y vuelve a probar.");

  // Se anota antes de revisar: así muchas pruebas al mismo tiempo no se saltan el límite.
  await Promise.all([anotarIntento("entrar", quien), anotarIntento("entrar", "todos")]);
  if (typeof clave !== "string" || clave.length > 200 || !(await claveCorrecta(clave, await claveGuardada())))
    throw new Falla(401, "La contraseña no es correcta.");
  await olvidarIntentos("entrar", quien);
  await abrirSesion(peticion);
});
