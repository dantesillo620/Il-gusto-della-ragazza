import { useId } from "react";

/** "$1,000" → 1000. Vacío → null. */
export const cantidadDe = (t: string) => {
  const limpio = t.replace(/[$,\s]/g, "");
  return limpio ? Number(limpio) : null;
};

export function Campo({
  nombre,
  etiqueta,
  error,
  oculto = false,
  ...input
}: { nombre: string; etiqueta: string; error?: string; oculto?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div className="campo" hidden={oculto}>
      <label htmlFor={id}>{etiqueta}</label>
      <input id={id} name={nombre} autoComplete="off" enterKeyHint="done" aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-e` : undefined} {...input} />
      {error && (
        <p className="campo-error" id={`${id}-e`}>
          {error}
        </p>
      )}
    </div>
  );
}

/** «Intro» en el teclado de la tablet solo lo cierra: no debe mandar nada a medias. */
export function soloCerrarTeclado(e: React.KeyboardEvent) {
  if (e.key !== "Enter" || !(e.target instanceof HTMLInputElement)) return;
  e.preventDefault();
  if (e.target.type !== "radio") e.target.blur();
}
