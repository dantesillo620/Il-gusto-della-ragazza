// Aplica los archivos de bd/ que falten. Corre antes de cada `dev` y de cada `build`.
import { readdir, readFile } from "node:fs/promises";
import pg from "pg";

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) {
  console.log("Sin DATABASE_URL: la página funciona, pero sin pedidos en línea.");
  process.exit(0);
}

const carpeta = new URL("../bd/", import.meta.url);
const bd = new pg.Client({ connectionString: url.replace("sslmode=require", "sslmode=verify-full") });
await bd.connect();
try {
  // Si dos publicaciones coinciden, la segunda espera a que termine la primera.
  await bd.query("select pg_advisory_lock(49340)");
  await bd.query("create table if not exists migraciones (nombre text primary key, aplicada_en timestamptz not null default now())");
  const { rows } = await bd.query("select nombre from migraciones");
  const hechas = new Set(rows.map((r) => r.nombre));
  for (const nombre of (await readdir(carpeta)).filter((n) => n.endsWith(".sql")).sort()) {
    if (hechas.has(nombre)) continue;
    await bd.query("begin");
    await bd.query(await readFile(new URL(nombre, carpeta), "utf8"));
    await bd.query("insert into migraciones (nombre) values ($1)", [nombre]);
    await bd.query("commit");
    console.log(`Base de datos: ${nombre} aplicado.`);
  }
} finally {
  await bd.end();
}
