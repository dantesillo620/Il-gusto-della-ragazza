import { ruta } from "@/lib/servidor/ruta";
import { consultarTienda } from "@/lib/servidor/tienda";

/** ¿Están recibiendo pedidos en este momento? */
export const GET = ruta(async () => ({ tienda: await consultarTienda() }));
