import { handleSchedule } from "@vercel/schedules";
import { hayBase } from "@/lib/servidor/bd";
import { ponerAlDia } from "@/lib/servidor/pedidos";

/**
 * Cada madrugada, aunque nadie abra el panel: así se cumple el plazo de 90 días del aviso de privacidad.
 * En Vercel esta función no tiene dirección pública; solo la llama su reloj (ver `schedules` en vercel.json).
 */
export const POST = handleSchedule(async () => {
  if (hayBase()) await ponerAlDia(Date.now());
});
