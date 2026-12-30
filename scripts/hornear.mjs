/**
 * «Hornea» las fotos de las pizzas: junta la masa y los ingredientes de scripts/horno según lo que lleva
 * cada una en lib/datos.ts. Correrlo cuando cambie una receta:
 *
 *   npm run hornear
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { pizzas } from "../lib/datos.ts";

const ruta = (r) => fileURLToPath(new URL(`../${r}`, import.meta.url));
const { hoja, mide, capas, cortes, acomodo } = JSON.parse(readFileSync(ruta("lib/pizza.json"), "utf8"));
const masa = readFileSync(ruta("scripts/horno/masa.webp"));
const ingredientes = readFileSync(ruta("scripts/horno/ingredientes.webp"));

const recortes = new Map();
const recorte = (id, cual) => {
  const clave = `${id}-${cual}`;
  if (!recortes.has(clave)) {
    const [left, top, width, height] = cortes[id][cual];
    recortes.set(clave, sharp(ingredientes).extract({ left, top, width, height }).png().toBuffer());
  }
  return recortes.get(clave);
};

const guarda = async (imagen, archivo, calidad) => {
  const { size } = await imagen.webp({ quality: calidad, alphaQuality: 90, effort: 6 }).toFile(ruta(`public/pizza/${archivo}.webp`));
  console.log(`${archivo}: ${Math.round(size / 1024)} KB`);
};

await Promise.all([
  // «Arma la tuya» usa la masa sola y la hoja de ingredientes, una para computadora y otra para teléfono
  guarda(sharp(masa).resize(1200), "masa", 80),
  guarda(sharp(ingredientes).resize(Math.round(hoja[0] * 0.72)), "ingredientes", 80),
  guarda(sharp(ingredientes).resize(Math.round(hoja[0] * 0.45)), "ingredientes-chica", 78),
  ...pizzas.map(async ({ id, lleva }) => {
    const encima = await Promise.all(
      capas
        .filter((c) => lleva.includes(c))
        .flatMap((c) => acomodo[c].map((p) => [c, ...p]))
        .map(async ([ingrediente, x, y, giro, escala, cual]) => {
          const { data, info } = await sharp(await recorte(ingrediente, cual))
            .resize(Math.round(cortes[ingrediente][cual][2] * escala))
            .rotate(giro, { background: "#0000" })
            .png()
            .toBuffer({ resolveWithObject: true });
          return { input: data, left: Math.round(mide * (0.5 + x / 100) - info.width / 2), top: Math.round(mide * (0.5 + y / 100) - info.height / 2) };
        }),
    );
    await guarda(sharp(await sharp(masa).composite(encima).png().toBuffer()).resize(1200), id, 82);
  }),
]);

// Una prueba compara esto con lib/datos.ts, para que ninguna foto se quede con la receta anterior.
writeFileSync(ruta("lib/horneadas.json"), `${JSON.stringify(Object.fromEntries(pizzas.map((p) => [p.id, p.lleva])), null, 2)}\n`);
