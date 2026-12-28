export function Interruptor({ puesto, alCambiar, titulo, texto }: { puesto: boolean; alCambiar: (p: boolean) => void; titulo: string; texto: string }) {
  return (
    <button type="button" role="switch" aria-checked={puesto} className="ajuste interruptor" onClick={() => alCambiar(!puesto)}>
      <span>
        <strong>{titulo}</strong>
        <span>{texto}</span>
      </span>
      <span className="interruptor-riel" aria-hidden="true" />
    </button>
  );
}
