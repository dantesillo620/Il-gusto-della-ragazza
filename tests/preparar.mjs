// Se carga antes de cada archivo de pruebas.
import "../scripts/cargador.mjs";

const url = process.env.DATABASE_URL_PRUEBAS ?? "postgres://localhost:5432/ragazza_pruebas";
// Las pruebas borran todo: solo se permite una base que diga claramente que es para eso.
if (!new URL(url).pathname.endsWith("_pruebas")) throw new Error("La base de datos de pruebas debe terminar en _pruebas.");
process.env.DATABASE_URL = url;
delete process.env.DATABASE_URL_UNPOOLED;
