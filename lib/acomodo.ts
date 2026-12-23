import { ingredientes, type Ingrediente } from "./datos";

/**
 * Acomoda los ingredientes sobre la pizza (radio 330, centro 0,0).
 * Es determinista: servidor y navegador dibujan exactamente lo mismo.
 */
export type Pieza = { x: number; y: number; giro: number; escala: number };

const piezasPor: Record<Ingrediente, number> = {
  pepperoni: 17,
  salami: 13,
  jamon: 14,
  tocino: 14,
  chorizo: 18,
  salchicha: 14,
  carne: 18,
  champinon: 13,
  pimiento: 12,
  jalapeno: 14,
  jitomate: 9,
  cebolla: 11,
  aceituna: 17,
  pina: 15,
};

function azar(semilla: number) {
  let s = semilla;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const acomodo = (() => {
  const r = azar(2025);
  const todas: { x: number; y: number }[] = [];
  const salida = {} as Record<Ingrediente, Pieza[]>;
  for (const { id } of ingredientes) {
    const propias: Pieza[] = [];
    for (let n = 0; n < piezasPor[id]; n++) {
      let mejor = { x: 0, y: 0 };
      let puntaje = -1;
      for (let k = 0; k < 60; k++) {
        // Muestreo por rechazo dentro del círculo de queso: evita funciones trigonométricas.
        const x = (r() * 2 - 1) * 300;
        const y = (r() * 2 - 1) * 300;
        if (x * x + y * y > 300 * 300) continue;
        const cerca = (l: { x: number; y: number }[]) =>
          l.reduce((m, p) => Math.min(m, (p.x - x) ** 2 + (p.y - y) ** 2), 1e6);
        const v = Math.min(cerca(propias), cerca(todas) * 5);
        if (v > puntaje) {
          puntaje = v;
          mejor = { x, y };
        }
      }
      propias.push({
        x: Math.round(mejor.x),
        y: Math.round(mejor.y),
        giro: Math.floor(r() * 360),
        escala: Math.round((0.9 + r() * 0.22) * 100) / 100,
      });
    }
    todas.push(...propias);
    salida[id] = propias;
  }
  return salida;
})();
