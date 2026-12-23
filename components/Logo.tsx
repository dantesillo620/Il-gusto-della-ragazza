export function Logo({ forma, className, titulo }: { forma: "nombre" | "sello" | "rebanada"; className?: string; titulo?: string }) {
  const caja = { nombre: "0 0 628 272", sello: "0 0 694 696", rebanada: "0 0 240 150" }[forma];
  return (
    <svg viewBox={caja} className={className} role={titulo ? "img" : undefined} aria-label={titulo} aria-hidden={titulo ? undefined : true}>
      <use href={`/logo.svg#${forma}`} />
    </svg>
  );
}
