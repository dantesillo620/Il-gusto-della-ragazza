import { cuerpo, Falla, ruta } from "@/lib/servidor/ruta";
import { abrirSesion, enlaceVigente, estrenarClave, revisarClave } from "@/lib/servidor/sesion";
import { refrescarPagina } from "@/lib/servidor/tienda";

/** Crea la contraseña con un enlace de un solo uso. Sin `clave`, solo dice si el enlace todavía sirve. */
export const POST = ruta(async (peticion) => {
  const { enlace, clave } = await cuerpo(peticion);
  const vencido = new Falla(410, "Este enlace ya se usó o venció. Pide uno nuevo.");
  if (typeof enlace !== "string" || !(await enlaceVigente(enlace))) throw vencido;
  if (clave === undefined) return;
  if (!(await estrenarClave(enlace, revisarClave(clave)))) throw vencido;
  await abrirSesion(peticion);
  refrescarPagina();
});
