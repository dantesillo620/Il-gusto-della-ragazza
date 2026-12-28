import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { ejecutar, fila, filas } from "./bd";
import { Falla } from "./ruta";

const GALLETA = "panel";
/** Se renueva sola con el uso: el equipo de la cocina no tiene por qué volver a entrar cada semana. */
const DIAS = 180;

export const claveMinima = 8;

export const huella = (token: string) => createHash("sha256").update(token).digest("hex");
export const tokenNuevo = () => randomBytes(32).toString("base64url");

/* ---------- Contraseña ---------- */

const costo = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };

const derivar = (clave: string, sal: Buffer) =>
  new Promise<Buffer>((listo, falla) =>
    scrypt(clave.normalize("NFKC"), sal, 32, costo, (e, resultado) => (e ? falla(e) : listo(resultado))),
  );

export async function cifrarClave(clave: string) {
  const sal = randomBytes(16);
  return `scrypt.${sal.toString("base64url")}.${(await derivar(clave, sal)).toString("base64url")}`;
}

export async function claveCorrecta(clave: string, guardada: string | null | undefined) {
  // Sin contraseña guardada se hace el mismo trabajo, para que el tiempo de respuesta no lo delate.
  const [, sal, esperado] = (guardada ?? `scrypt.${"A".repeat(22)}.${"A".repeat(43)}`).split(".");
  const resultado = await derivar(clave, Buffer.from(sal, "base64url"));
  return timingSafeEqual(resultado, Buffer.from(esperado, "base64url")) && Boolean(guardada);
}

export function revisarClave(clave: unknown): string {
  if (typeof clave !== "string" || clave.length < claveMinima) throw new Falla(400, `Usa al menos ${claveMinima} caracteres.`);
  if (clave.length > 200) throw new Falla(400, "Es demasiado larga.");
  if (/^(.)\1+$/.test(clave) || /^(12345678|123456789|1234567890|87654321|password|contraseña|pizzeria|pizzería|ragazza1?)$/i.test(clave))
    throw new Falla(400, "Es muy fácil de adivinar. Prueba con tres palabras juntas.");
  return clave;
}

/* ---------- Sesión ---------- */

/** "iPhone", "Chrome en Mac": para reconocer cada equipo en los ajustes. */
export function nombreDeEquipo(agente: string) {
  if (/iPhone/.test(agente)) return "iPhone";
  if (/iPad/.test(agente)) return "iPad";
  const navegador = /Edg/.test(agente) ? "Edge" : /SamsungBrowser/.test(agente) ? "Samsung Internet" : /Firefox/.test(agente) ? "Firefox" : /Chrome/.test(agente) ? "Chrome" : /Safari/.test(agente) ? "Safari" : "Navegador";
  const sistema = /Android/.test(agente) ? "Android" : /Windows/.test(agente) ? "Windows" : /Mac OS X/.test(agente) ? "Mac" : /CrOS/.test(agente) ? "Chromebook" : /Linux/.test(agente) ? "Linux" : "";
  return sistema ? `${navegador} en ${sistema}` : navegador;
}

async function ponerGalleta(token: string, peticion: NextRequest) {
  (await cookies()).set(GALLETA, token, {
    httpOnly: true,
    secure: peticion.nextUrl.protocol === "https:" || peticion.headers.get("x-forwarded-proto") === "https",
    sameSite: "lax",
    path: "/",
    maxAge: DIAS * 24 * 60 * 60,
  });
}

export async function abrirSesion(peticion: NextRequest) {
  const token = tokenNuevo();
  await ejecutar("insert into sesiones (huella, equipo, vence_en) values ($1, $2, now() + make_interval(days => $3))", [
    huella(token),
    nombreDeEquipo(peticion.headers.get("user-agent") ?? ""),
    DIAS,
  ]);
  await ponerGalleta(token, peticion);
}

/** La huella de la sesión abierta en este navegador, o null. */
export async function sesionActual(): Promise<string | null> {
  const token = (await cookies()).get(GALLETA)?.value;
  if (!token) return null;
  const s = await fila("select 1 from sesiones where huella = $1 and vence_en > now()", [huella(token)]);
  return s ? huella(token) : null;
}

/** Para las rutas del panel: devuelve la huella de la sesión o corta la petición. */
export async function exigirSesion(): Promise<string> {
  const sesion = await sesionActual();
  if (!sesion) throw new Falla(401, "Tu sesión terminó. Vuelve a entrar.");
  return sesion;
}

/** Alarga la sesión con el uso, a lo más una vez por hora. */
export async function renovarSesion(sesion: string, peticion: NextRequest) {
  const renovada = await ejecutar(
    `update sesiones set vista_en = now(), vence_en = now() + make_interval(days => $2)
     where huella = $1 and vista_en < now() - interval '1 hour'`,
    [sesion, DIAS],
  );
  const token = (await cookies()).get(GALLETA)?.value;
  if (renovada && token) await ponerGalleta(token, peticion);
}

export async function cerrarSesion(sesion: string, todas: boolean) {
  await ejecutar(todas ? "delete from sesiones" : "delete from sesiones where huella = $1", todas ? [] : [sesion]);
  (await cookies()).delete(GALLETA);
}

/* ---------- Estrenar el panel o recuperar el acceso ---------- */

/** `npm run panel:enlace` crea estos enlaces. Sirven una sola vez. */
export const enlaceVigente = async (token: string) =>
  Boolean(await fila("select 1 from enlaces where huella = $1 and usado_en is null and vence_en > now()", [huella(token)]));

/** Gasta el enlace y guarda la contraseña en el mismo paso. Falso si el enlace ya no servía. */
export async function estrenarClave(token: string, clave: string): Promise<boolean> {
  const hecho = await ejecutar(
    `with enlace as (
       update enlaces set usado_en = now() where huella = $1 and usado_en is null and vence_en > now() returning 1
     )
     update ajustes set clave = $2 where exists (select 1 from enlace)`,
    [huella(token), await cifrarClave(clave)],
  );
  if (hecho) await ejecutar("delete from sesiones");
  return hecho > 0;
}

export const claveGuardada = async () => (await fila<{ clave: string | null }>("select clave from ajustes"))!.clave;

export async function cambiarClave(sesion: string, clave: string) {
  await ejecutar("update ajustes set clave = $1", [await cifrarClave(clave)]);
  await ejecutar("delete from sesiones where huella <> $1", [sesion]);
}

export type Equipo = { nombre: string; vistoEn: string; avisos: boolean; este: boolean };

export async function equipos(sesion: string): Promise<Equipo[]> {
  const lista = await filas<{ nombre: string; vista: Date; avisos: boolean; este: boolean }>(
    `select equipo as nombre, vista_en as vista, huella = $1 as este, exists (select 1 from avisos where sesion = huella and not caduca) as avisos
     from sesiones where vence_en > now() order by este desc, vista_en desc limit 20`,
    [sesion],
  );
  return lista.map(({ vista, ...e }) => ({ ...e, vistoEn: vista.toISOString() }));
}
