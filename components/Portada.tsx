import Image from "next/image";
import { armar, negocio, pesos } from "@/lib/datos";
import casa from "@/public/fotos/casa.webp";
import champironi from "@/public/fotos/pizza-champironi.webp";
import luna from "@/public/fotos/luna.webp";
import { Avance } from "./Avance";
import { EstadoAbierto } from "./Estado";

/** Dónde está cada farol en la foto y de qué tamaño es su luz, en porcentaje. Se prenden en este orden. */
const faroles = [
  [43.3, 74.7, 17],
  [55.2, 53.5, 16],
  [31.9, 62, 14],
  [14.8, 67.4, 11],
  [1.1, 88.6, 11],
];

const estrellas = (() => {
  let s = 41;
  const r = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  return Array.from({ length: 90 }, () => [r() * 160, r() * 100, 0.05 + r() ** 3 * 0.17, 0.25 + r() * 0.65].map((n) => +n.toFixed(2)));
})();

/** Hacia dónde se separa cada rebanada, y el corte que la deja sola. */
const rebanadas = Array.from({ length: 8 }, (_, i) => {
  const rumbo = (g: number) => [Math.cos((g * Math.PI) / 180), Math.sin((g * Math.PI) / 180)];
  const [x, y] = rumbo(i * 45);
  const orilla = [i * 45 - 22.5, i * 45 + 22.5].map((g) => rumbo(g).map((n) => `${(50 + n * 76).toFixed(2)}%`).join(" "));
  return { ["--x" as string]: x.toFixed(4), ["--y" as string]: y.toFixed(4), clipPath: `polygon(50% 50%, ${orilla.join(", ")})` };
});

const medidas = "(max-width: 900px) 92vw, 60vw";

/**
 * La luna que sale detrás del techo es su Champironi vista con luz de noche. Al bajar se acerca, toma color
 * y se parte para compartir. Con el movimiento reducido son dos partes fijas: la casa con su luna y, abajo, la pizza.
 */
export function Portada({ domicilio }: { domicilio: boolean }) {
  return (
    <section className="cuento" id="inicio" aria-labelledby="t-inicio" suppressHydrationWarning>
      <Avance />
      <div className="escena">
        <div className="portada al-bajar">
          <h1 id="t-inicio">
            <span>
              <span>En Tapalpa,</span>
            </span>{" "}
            <span>
              <span>la pizza</span>
            </span>{" "}
            <span>
              <span>sabe especial</span>
            </span>
          </h1>
          <div className="portada-abajo">
            <EstadoAbierto />
            <p>{domicilio ? "Come aquí, pide para llevar o a domicilio." : "Come aquí o pide para llevar."}</p>
            <div className="portada-acciones">
              <a className="boton" href="#menu">
                Ver el menú
              </a>
              <a className="boton-texto" href={`tel:${negocio.telefonoEnlace}`}>
                Llamar
              </a>
            </div>
          </div>
        </div>

        <svg className="estrellas al-bajar" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true" fill="#fff">
          {estrellas.map(([x, y, r, o], i) => (
            <circle key={i} cx={x} cy={y} r={r} opacity={o} />
          ))}
        </svg>

        <div className="casa al-bajar">
          <Image src={casa} alt="La pizzería de noche: casa blanca con techo de teja, faroles encendidos y el letrero de madera" preload sizes="(max-aspect-ratio: 1/1) 80vh, 100vw" />
          {faroles.map(([x, y, lado], i) => (
            <span key={i} className="farol" style={{ left: `${x}%`, top: `${y}%`, width: `${lado}%`, ["--i" as string]: i }} />
          ))}
        </div>

        <span className="inunda al-bajar" />

        <div className="luna al-bajar">
          <div className="luna-sube">
            <span className="luna-halo al-bajar" />
            <span className="luna-sombra al-bajar" />
            <div className="luna-gira al-bajar">
              <Image src={champironi} alt="Pizza Champironi vista desde arriba, con pepperoni y champiñón" className="luna-pizza al-bajar" sizes={medidas} loading="eager" />
              {rebanadas.map((corte, i) => (
                <Image key={i} src={champironi} alt="" className="rebanada al-bajar" style={corte} sizes={medidas} loading="eager" />
              ))}
              <Image src={luna} alt="" className="luna-clara al-bajar" sizes={medidas} loading="eager" />
            </div>
          </div>
        </div>
        <Image src={luna} alt="" className="luna-quieta" sizes="42vw" />

        <section className="cuarenta" aria-labelledby="t-tamano">
          <h2 id="t-tamano">
            <span className="cuarenta-numero al-bajar">40</span> <span className="cuarenta-unidad al-bajar">cm</span>
          </h2>
          <p className="al-bajar">
            Un solo tamaño, para compartir. <span>Desde {pesos(armar.primero)}.</span>
          </p>
        </section>
      </div>
    </section>
  );
}
