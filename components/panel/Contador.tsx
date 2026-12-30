import { Icono } from "../Iconos";

/** Un número que se sube y se baja sin abrir el teclado. */
export function Contador({ valor, min = 0, max, alCambiar, de }: { valor: number; min?: number; max: number; alCambiar: (n: number) => void; de: string }) {
  return (
    <div className="cantidad" data-con>
      <button type="button" disabled={valor <= min} onClick={() => alCambiar(valor - 1)} aria-label={`Una menos de ${de}`}>
        <Icono de="menos" />
      </button>
      <output aria-label={de}>{valor}</output>
      <button type="button" disabled={valor >= max} onClick={() => alCambiar(valor + 1)} aria-label={`Una más de ${de}`}>
        <Icono de="mas" />
      </button>
    </div>
  );
}
