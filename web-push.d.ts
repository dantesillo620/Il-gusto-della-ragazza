/** Lo único que usamos de web-push, que no trae tipos: cifrar el mensaje y firmarlo. El envío lo hacemos con fetch. */
declare module "web-push" {
  export function generateVAPIDKeys(): { publicKey: string; privateKey: string };
  export function generateRequestDetails(
    suscripcion: { endpoint: string; keys: { p256dh: string; auth: string } },
    mensaje: string,
    opciones: {
      TTL: number;
      urgency: "very-low" | "low" | "normal" | "high";
      vapidDetails: { subject: string; publicKey: string; privateKey: string };
    },
  ): { method: string; headers: Record<string, string | number>; body: Buffer; endpoint: string };
}
