// Permite usar los módulos de lib/servidor fuera de Next: `server-only` existe solo para que se queje el empaquetador.
import { registerHooks } from "node:module";

const vacio = new URL("../node_modules/server-only/empty.js", import.meta.url).href;

registerHooks({
  resolve: (nombre, contexto, seguir) => (nombre === "server-only" ? { url: vacio, shortCircuit: true } : seguir(nombre, contexto)),
});
