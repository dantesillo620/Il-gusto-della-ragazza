import { mapa } from "@/lib/mapa";

/** Los pasos del letrero por la ruta, de la plaza a la pizzería. */
const viaje = (() => {
  const puntos = mapa.ruta.slice(1).split("L").map((p) => p.split(" ").map(Number));
  const largos = puntos.map(([x, y], i) => (i ? Math.hypot(x - puntos[i - 1][0], y - puntos[i - 1][1]) : 0));
  const total = largos.reduce((a, b) => a + b);
  const [llegaX, llegaY] = [mapa.destino[0] + 12, mapa.destino[1] - 4];
  let va = 0;
  const pasos = puntos.map(([x, y], i) => {
    va += largos[i];
    const ultimo = i === puntos.length - 1;
    return `${((va / total) * 100).toFixed(1)}%{transform:translate(${ultimo ? llegaX : x}px,${ultimo ? llegaY : y}px)}`;
  });
  return { llega: `translate(${llegaX}px,${llegaY}px)`, pasos: `@keyframes viaja{${pasos.join("")}}` };
})();

export function Mapa() {
  const [ix, iy] = mapa.inicio;
  return (
    <svg
      className="mapa"
      viewBox="-300 -250 640 500"
      role="img"
      aria-label="Mapa de Tapalpa: de la plaza a la pizzería, derecho por la calle Morelos"
      preserveAspectRatio="xMidYMid slice"
    >
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path className="mapa-anden" d={mapa.andadores} />
        <path className="mapa-calle" d={mapa.calles} />
        <path className="mapa-calle mapa-principal" d={mapa.principales} />
      </g>
      <path className="mapa-plaza" d={mapa.plazas} />
      <path className="mapa-templo" d={mapa.templos} />
      <path className="mapa-ruta" d={mapa.ruta} pathLength={1} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <circle className="mapa-inicio" cx={ix} cy={iy} r="7" />
      <g className="mapa-letras">
        <text x={ix - 14} y={iy + 26} textAnchor="end">
          Plaza
        </text>
        <text transform="translate(18 2) rotate(20)">Morelos</text>
        <text transform="translate(141 199) rotate(-71)" className="mapa-chica">
          Independencia
        </text>
      </g>
      <style>{viaje.pasos}</style>
      <g className="mapa-letrero" style={{ transform: viaje.llega }}>
        <circle r="27" className="mapa-pin" />
        <svg x="-19" y="-12" width="38" height="24" viewBox="0 0 240 150" color="#fff">
          <use href="/logo.svg#rebanada" />
        </svg>
      </g>
    </svg>
  );
}
