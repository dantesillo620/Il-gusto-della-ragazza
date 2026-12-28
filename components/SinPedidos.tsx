import { negocio } from "@/lib/datos";

export function Llamar({ className }: { className: string }) {
  return (
    <a className={className} href={`tel:${negocio.telefonoEnlace}`}>
      Llamar al {negocio.telefono}
    </a>
  );
}

/** Por qué no se puede pedir por la página en este momento, y cómo pedir de todas formas. */
export function SinPedidos({ motivo }: { motivo: "apagada" | "pausa" }) {
  return (
    <>
      <p className="hoja-ayuda">
        {motivo === "pausa"
          ? "En este momento no estamos tomando pedidos por la página. Intenta en un rato o llámanos."
          : "Por ahora los pedidos son por teléfono. Llama y di que viste el menú aquí."}
      </p>
      <Llamar className="boton" />
    </>
  );
}
