import { avisarEquipo, suscribirPanel } from "@/lib/servidor/avisos";
import { ejecutar } from "@/lib/servidor/bd";
import { cuerpo, Falla, ruta } from "@/lib/servidor/ruta";
import { exigirSesion } from "@/lib/servidor/sesion";

/** Avisar a este equipo cuando entre un pedido. */
export const POST = ruta(async (peticion) => {
  const sesion = await exigirSesion();
  await suscribirPanel(sesion, (await cuerpo(peticion)).suscripcion);
});

/** Dejar de avisarle a este equipo. */
export const DELETE = ruta(async () => {
  await ejecutar("delete from avisos where sesion = $1", [await exigirSesion()]);
});

/** Mandarle a este equipo un aviso de prueba. */
export const PUT = ruta(async () => {
  const llego = await avisarEquipo(await exigirSesion(), {
    titulo: "Así te avisamos",
    texto: "Cuando entre un pedido verás una notificación como esta.",
    url: "/panel",
    etiqueta: "prueba",
  });
  if (!llego) throw new Falla(502, "El aviso no salió. Intenta de nuevo en un minuto.");
});
