import { mapa } from "@/lib/mapa";

export function Mapa() {
  const [ix, iy] = mapa.inicio;
  const [dx, dy] = mapa.destino;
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
      <g transform={`translate(${dx + 12} ${dy - 4})`}>
        <circle r="27" className="mapa-pin" />
        <svg x="-19" y="-12" width="38" height="24" viewBox="0 0 240 150" color="#fff">
          <use href="/logo.svg#rebanada" />
        </svg>
      </g>
    </svg>
  );
}
