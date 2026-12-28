// Crea un enlace de un solo uso para poner (o recuperar) la contraseña del panel. Vence en 7 días.
import { createHash, randomBytes } from "node:crypto";
import pg from "pg";

// `vercel env run` también carga .env.local, y ahí DATABASE_URL es la base local. La otra solo existe en producción.
const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) {
  console.error("Falta DATABASE_URL.");
  process.exit(1);
}
const local = /@?(localhost|127\.0\.0\.1)[:/]/.test(url);
const sitio = local ? "http://localhost:3000" : "https://il-gusto-della-ragazza.vercel.app";
const token = randomBytes(32).toString("base64url");

const bd = new pg.Client({ connectionString: url.replace("sslmode=require", "sslmode=verify-full") });
await bd.connect();
try {
  await bd.query("insert into enlaces (huella, vence_en) values ($1, now() + interval '7 days')", [createHash("sha256").update(token).digest("hex")]);
} finally {
  await bd.end();
}
// Va después de # para que no viaje en la dirección ni quede en los registros del servidor.
console.log(`\nAbre este enlace para crear la contraseña del panel. Sirve una vez y vence en 7 días:\n\n${sitio}/panel/crear#${token}\n`);
