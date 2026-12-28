import { useSyncExternalStore } from "react";
import { api, ErrorDeApi } from "./cliente";

/** `instalar`: en iPhone y iPad los avisos solo funcionan si la página se agregó a la pantalla de inicio. */
export type Soporte = "si" | "instalar" | "no";

function soporte(): Soporte {
  if ("serviceWorker" in navigator && "PushManager" in window && "Notification" in window) return "si";
  const ios = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return ios ? "instalar" : "no";
}

const nunca = () => () => {};

/** null mientras no se sabe: solo el navegador puede contestar. */
export const useSoporte = () => useSyncExternalStore<Soporte | null>(nunca, soporte, () => null);

export const permiso = () => ("Notification" in window ? Notification.permission : "denied");

const aBytes = (llave: string) => Uint8Array.from(atob(llave.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** La primera vez, Chrome a veces se queda sin contestar. Volver a pedírselo lo destraba. */
async function suscribirse(pushManager: PushManager, clave: Uint8Array<ArrayBuffer>) {
  for (let intento = 1; intento <= 3; intento++) {
    const s = await Promise.race([
      pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: clave }),
      new Promise<null>((listo) => setTimeout(listo, 8_000, null)),
    ]);
    if (s) return s;
  }
  throw new Error("El navegador no contestó al activar los avisos.");
}

/** `rechazada`: la dirección que el servidor ya no acepta, para pedirle otra al navegador. */
async function suscripcion(llave: string, rechazada?: string) {
  await navigator.serviceWorker.register("/sw.js");
  const { pushManager } = await navigator.serviceWorker.ready;
  const clave = aBytes(llave);
  const previa = await pushManager.getSubscription();
  if (previa) {
    const suya = new Uint8Array(previa.options.applicationServerKey ?? new ArrayBuffer(0));
    if (previa.endpoint !== rechazada && suya.length === clave.length && suya.every((b, i) => b === clave[i])) return previa;
    await previa.unsubscribe();
  }
  return suscribirse(pushManager, clave);
}

/** Registra este navegador en `ruta`. No pregunta nada: el permiso ya debe estar dado. */
export async function registrarAvisos(ruta: string, llave: string) {
  const s = await suscripcion(llave);
  try {
    await api(ruta, "POST", { suscripcion: s });
  } catch (e) {
    if (!(e instanceof ErrorDeApi && e.estado === 410)) throw e;
    await api(ruta, "POST", { suscripcion: await suscripcion(llave, s.endpoint) });
  }
}

/** Manda un aviso de prueba. Si no sale, vuelve a registrar este navegador y lo intenta otra vez. */
export async function probarAvisos(ruta: string, llave: string) {
  try {
    await api(ruta, "PUT");
  } catch (e) {
    if (!(e instanceof ErrorDeApi && e.estado === 502)) throw e;
    await registrarAvisos(ruta, llave);
    await api(ruta, "PUT");
  }
}

/**
 * Pide permiso, registra y manda un primer aviso para comprobar que sí llegan. Hay que llamarla
 * directamente al tocar un botón. Devuelve el problema, o null si quedó.
 */
export async function activarAvisos(ruta: string, llave: string): Promise<string | null> {
  if ((await Notification.requestPermission()) !== "granted")
    return "Los avisos están bloqueados en este navegador. Permítelos en los ajustes del sitio y vuelve a intentar.";
  try {
    await registrarAvisos(ruta, llave);
    await probarAvisos(ruta, llave);
    return null;
  } catch (e) {
    console.warn(e);
    return "No se pudieron activar los avisos. Intenta de nuevo.";
  }
}
