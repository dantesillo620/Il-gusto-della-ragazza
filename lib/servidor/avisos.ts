import "server-only";
import { generateRequestDetails, generateVAPIDKeys } from "web-push";
import { urlDelSitio } from "@/lib/sitio";
import { ejecutar, fila, filas } from "./bd";
import { Falla } from "./ruta";

/** Lo que recibe `public/sw.js` para mostrar la notificación. */
export type Aviso = {
  titulo: string;
  texto: string;
  /** Qué abre al tocarla. */
  url: string;
  /** Un aviso nuevo con la misma etiqueta reemplaza al anterior. */
  etiqueta: string;
  /** Se queda en pantalla hasta que alguien la toque. */
  insistente?: boolean;
};

type Destino = { id: number; destino: string; p256dh: string; auth: string };

/**
 * Los servicios de notificaciones de los navegadores. El servidor le escribe a la dirección que mande el
 * navegador, así que sin esta lista cualquiera podría usarlo para mandar peticiones a donde quisiera.
 */
const servicios = [/^fcm\.googleapis\.com$/, /^([\w-]+\.)*push\.services\.mozilla\.com$/, /^([\w-]+\.)*push\.apple\.com$/, /^([\w-]+\.)*notify\.windows\.com$/];

export function suscripcionValida(entrada: unknown) {
  const s = entrada as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | null | undefined;
  try {
    const url = new URL(String(s?.endpoint));
    const base64 = (v: unknown, bytes: number): v is string => typeof v === "string" && /^[\w-]+=*$/.test(v) && Buffer.from(v, "base64url").length === bytes;
    if (url.protocol === "https:" && !url.port && url.href.length < 1000 && servicios.some((x) => x.test(url.hostname)) && base64(s?.keys?.p256dh, 65) && base64(s?.keys?.auth, 16))
      return { destino: url.href, p256dh: s!.keys!.p256dh as string, auth: s!.keys!.auth as string };
  } catch {}
  throw new Falla(400, "Este navegador no permite activar los avisos.");
}

/** Las llaves que identifican a la página ante los servicios de avisos. Se crean solas la primera vez. */
async function llaves() {
  const nuevas = generateVAPIDKeys();
  const r = await fila<{ publica: string; privada: string }>(
    `update ajustes set
       vapid_privada = case when vapid_publica is null then $2 else vapid_privada end,
       vapid_publica = coalesce(vapid_publica, $1)
     returning vapid_publica as publica, vapid_privada as privada`,
    [nuevas.publicKey, nuevas.privateKey],
  );
  return r!;
}

export const llavePublica = async () => (await fila<{ l: string | null }>("select vapid_publica as l from ajustes"))?.l ?? (await llaves()).publica;

/** Un navegador puede seguir ofreciendo una suscripción que su servicio ya dio de baja. Con el 410 pide una nueva. */
async function suscripcionVigente(entrada: unknown) {
  const s = suscripcionValida(entrada);
  if (await fila("select 1 from avisos where destino = $1 and caduca limit 1", [s.destino])) throw new Falla(410, "Los avisos de este navegador caducaron. Actívalos otra vez.");
  return s;
}

export async function suscribirPanel(sesion: string, entrada: unknown) {
  const s = await suscripcionVigente(entrada);
  await ejecutar("delete from avisos where sesion = $1 and destino <> $2", [sesion, s.destino]);
  await ejecutar(
    `insert into avisos (destino, p256dh, auth, sesion) values ($1, $2, $3, $4)
     on conflict (destino) where sesion is not null do update set p256dh = excluded.p256dh, auth = excluded.auth, sesion = excluded.sesion`,
    [s.destino, s.p256dh, s.auth, sesion],
  );
}

export async function suscribirCliente(pedido: number, entrada: unknown) {
  const s = await suscripcionVigente(entrada);
  await ejecutar(
    `insert into avisos (destino, p256dh, auth, pedido) values ($1, $2, $3, $4)
     on conflict (destino, pedido) where pedido is not null do update set p256dh = excluded.p256dh, auth = excluded.auth`,
    [s.destino, s.p256dh, s.auth, pedido],
  );
}

async function enviar(destinos: Destino[], aviso: Aviso, segundos: number): Promise<number> {
  if (!destinos.length) return 0;
  const l = await llaves();
  const vapidDetails = {
    subject: urlDelSitio.startsWith("https") ? urlDelSitio : "mailto:pruebas@example.com",
    publicKey: l.publica,
    privateKey: l.privada,
  };
  const enviados = await Promise.all(
    destinos.map(async (d) => {
      try {
        const p = generateRequestDetails({ endpoint: d.destino, keys: { p256dh: d.p256dh, auth: d.auth } }, JSON.stringify(aviso), {
          TTL: segundos,
          urgency: "high",
          vapidDetails,
        });
        const headers = Object.fromEntries(Object.entries(p.headers).filter(([n]) => n !== "Content-Length")) as Record<string, string>;
        const r = await fetch(p.endpoint, { method: "POST", headers, body: new Uint8Array(p.body), redirect: "error", signal: AbortSignal.timeout(8_000) });
        // El navegador ya no existe o quitó el permiso.
        if (r.status === 404 || r.status === 410) await ejecutar("update avisos set caduca = true where destino = $1", [d.destino]);
        if (!r.ok) console.warn(`Aviso rechazado por ${new URL(d.destino).hostname}: ${r.status}`, (await r.text()).slice(0, 200));
        return r.ok;
      } catch (e) {
        console.warn(`No se pudo avisar por ${new URL(d.destino).hostname}:`, e instanceof Error ? e.message : e);
        return false;
      }
    }),
  );
  return enviados.filter(Boolean).length;
}

const UNA_HORA = 3600;

/** A todos los equipos con el panel. Devuelve a cuántos llegó. */
export async function avisarPanel(aviso: Aviso) {
  const destinos = await filas<Destino>("select a.id, destino, p256dh, auth from avisos a join sesiones s on s.huella = a.sesion where s.vence_en > now() and not caduca");
  return enviar(destinos, aviso, UNA_HORA);
}

export async function avisarEquipo(sesion: string, aviso: Aviso) {
  return enviar(await filas<Destino>("select id, destino, p256dh, auth from avisos where sesion = $1 and not caduca", [sesion]), aviso, 60);
}

export async function avisarCliente(pedido: number, aviso: Aviso) {
  return enviar(await filas<Destino>("select id, destino, p256dh, auth from avisos where pedido = $1 and not caduca", [pedido]), aviso, UNA_HORA);
}
