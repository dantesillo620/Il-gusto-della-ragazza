import Image from "next/image";
import type { CSSProperties } from "react";
import type { Ingrediente } from "@/lib/datos";
import pizza from "@/lib/pizza.json";
import masa from "@/public/pizza/masa.webp";

type Capa = Ingrediente | "queso";

const [anchoHoja, altoHoja] = pizza.hoja;
const cortes = pizza.cortes as Record<Capa, number[][]>;
const porciento = (n: number) => `${Math.round(n * 10_000) / 100}%`;

/** El pedazo de la hoja de ingredientes donde está este recorte. */
function recorte(capa: Capa, cual: number): CSSProperties {
  const [x, y, w, h] = cortes[capa][cual];
  return {
    aspectRatio: `${w} / ${h}`,
    backgroundPosition: `${porciento(x / (anchoHoja - w))} ${porciento(y / (altoHoja - h))}`,
    backgroundSize: `${porciento(anchoHoja / w)} auto`,
  };
}

/** De abajo hacia arriba, dónde cae cada pedazo. Es el mismo acomodo de las fotos de las pizzas de la casa. */
const piezas = (pizza.capas as Capa[]).map((capa) => ({
  capa,
  estilos: (pizza.acomodo as Record<Capa, number[][]>)[capa].map(([x, y, giro, escala, cual], i) => ({
    ...recorte(capa, cual),
    left: porciento(0.5 + x / 100),
    top: porciento(0.5 + y / 100),
    width: porciento((cortes[capa][cual][2] * escala) / pizza.mide),
    rotate: `${giro}deg`,
    animationDelay: `${i * 16}ms`,
  })),
}));

/** La masa con queso y, encima, los ingredientes que se van escogiendo. */
export function PizzaReal({ lleva, quesoExtra }: { lleva: readonly Ingrediente[]; quesoExtra: boolean }) {
  return (
    <div className="pizza-real" aria-hidden="true">
      <Image src={masa} alt="" sizes="(max-width: 900px) 60vw, 50vw" />
      {piezas
        .filter(({ capa }) => (capa === "queso" ? quesoExtra : lleva.includes(capa)))
        .map(({ capa, estilos }) => (
          <div key={capa}>
            {estilos.map((estilo, i) => (
              <span key={i} className="pieza" style={estilo} />
            ))}
          </div>
        ))}
    </div>
  );
}

/** Cuál de los recortes se reconoce mejor solo. */
const muestra: Partial<Record<Ingrediente, number>> = { jamon: 3, jitomate: 1, champinon: 1, pimiento: 2, tocino: 2, jalapeno: 4, pina: 4, aceituna: 0, chorizo: 5, carne: 2 };

export function MuestraIngrediente({ id }: { id: Ingrediente }) {
  const cual = muestra[id] ?? 0;
  const [, , w, h] = cortes[id][cual];
  return (
    <span className="muestra" aria-hidden="true">
      <span className="pieza" style={{ ...recorte(id, cual), width: porciento(Math.min(1, w / h)) }} />
    </span>
  );
}
