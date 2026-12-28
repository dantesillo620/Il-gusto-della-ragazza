const trazos = {
  cerrar: "M4 4l12 12M16 4L4 16",
  mas: "M4 10h12M10 4v12",
  menos: "M4 10h12",
  regresar: "M12.5 4L6.5 10l6 6",
  avanzar: "M7.5 4l6 6-6 6",
  listo: "M4 10.5l4 4 8-9",
  facebook: "M10 2a8 8 0 1 0 0 16a8 8 0 0 0 0-16zM12.9 6.3h-.8A2.1 2.1 0 0 0 10 8.4V18M7.7 10.9h4.7",
  instagram: "M6.5 2.5h7a4 4 0 0 1 4 4v7a4 4 0 0 1-4 4h-7a4 4 0 0 1-4-4v-7a4 4 0 0 1 4-4zM10 6.7a3.3 3.3 0 1 0 0 6.6a3.3 3.3 0 0 0 0-6.6zM14.2 5.8v.01",
} as const;

export function Icono({ de }: { de: keyof typeof trazos }) {
  return (
    <svg viewBox="0 0 20 20" className="icono" aria-hidden="true">
      <path d={trazos[de]} />
    </svg>
  );
}
