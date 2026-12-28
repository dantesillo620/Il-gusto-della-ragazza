import { negocio } from "@/lib/datos";
import { porQueNo, type Motivo, type Tienda } from "@/lib/tienda";

export function Llamar({ className }: { className: string }) {
  return (
    <a className={className} href={`tel:${negocio.telefonoEnlace}`}>
      Llamar al {negocio.telefono}
    </a>
  );
}

/** Por qué no se puede pedir por la página en este momento y qué hacer mientras. */
export function SinPedidos({ motivo, tienda, ahora }: { motivo: Motivo; tienda: Tienda; ahora: Date }) {
  // Cerrado no se ofrece llamar: desde un día cerrado no se encarga, tampoco por teléfono.
  if (motivo === "cerrado") return <p className="hoja-cerrado">{porQueNo(motivo, tienda, ahora)} Lo que escogiste se queda guardado.</p>;
  return (
    <>
      <p className="hoja-ayuda">{porQueNo(motivo, tienda, ahora)}</p>
      <Llamar className="boton" />
    </>
  );
}
