const trazos = {
  cerrar: "M4 4l12 12M16 4L4 16",
  mas: "M4 10h12M10 4v12",
  menos: "M4 10h12",
  regresar: "M12.5 4L6.5 10l6 6",
  avanzar: "M7.5 4l6 6-6 6",
  listo: "M4 10.5l4 4 8-9",
} as const;

export function Icono({ de }: { de: keyof typeof trazos }) {
  return (
    <svg viewBox="0 0 20 20" className="icono" aria-hidden="true">
      <path d={trazos[de]} />
    </svg>
  );
}
