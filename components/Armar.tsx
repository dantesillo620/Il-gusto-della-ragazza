"use client";

import { useEffect, useRef, useState } from "react";
import {
  armar,
  casiDeLaCasa,
  enumerar,
  ingredientes,
  nombreDe,
  pesos,
  pizzaDeLaCasa,
  precioArmada,
  type Ingrediente,
} from "@/lib/datos";
import { claveArmada } from "@/lib/carta";
import { cambiar, usePedido } from "@/lib/pedido";
import { MuestraIngrediente, PizzaReal } from "./PizzaReal";

export function Armar() {
  const [lleva, setLleva] = useState<Ingrediente[]>(["jamon", "jalapeno"]);
  const [queso, setQueso] = useState(false);
  const { cantidadDe } = usePedido();

  // Las fotos de los ingredientes se cargan hasta que alguien se acerca a esta parte
  const caja = useRef<HTMLDivElement>(null);
  const [cerca, setCerca] = useState(false);
  useEffect(() => {
    const ojo = new IntersectionObserver(([e]) => e.isIntersecting && setCerca(true), { rootMargin: "900px 0px" });
    ojo.observe(caja.current!);
    return () => ojo.disconnect();
  }, []);

  const casa = pizzaDeLaCasa(lleva);
  const casi = casiDeLaCasa(lleva).slice(0, 2);
  const precio = precioArmada(lleva, queso);
  const clave = claveArmada(lleva, queso);
  const enPedido = lleva.length ? cantidadDe(clave) : 0;

  const alternar = (id: Ingrediente) => setLleva((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));

  return (
    <div className="armar-rejilla" ref={caja} data-cerca={cerca || undefined}>
      <div className="armar-pizza">
        <PizzaReal lleva={lleva} quesoExtra={queso} />
      </div>

      <div className="armar-panel">
        <h2>Arma la tuya</h2>
        <p className="armar-reglas">
          Con un ingrediente cuesta {pesos(armar.primero)}. Cada ingrediente extra, {pesos(armar.extra)}. Queso extra,{" "}
          {pesos(armar.quesoExtra)}.
        </p>

        <div className="fichas" role="group" aria-label="Ingredientes">
          {ingredientes.map((i) => (
            <button key={i.id} type="button" className="ficha" aria-pressed={lleva.includes(i.id)} onClick={() => alternar(i.id)}>
              <MuestraIngrediente id={i.id} />
              {i.nombre}
            </button>
          ))}
          <button type="button" className="ficha ficha-queso" aria-pressed={queso} onClick={() => setQueso(!queso)}>
            Queso extra
          </button>
        </div>

        <div className="armar-resultado">
          <div className="armar-nombre" aria-live="polite">
            <p className="armar-titulo">{lleva.length === 0 ? "Escoge tu primer ingrediente" : casa ? `Es una ${casa.nombre}` : "Pizza a tu gusto"}</p>
            <p>
              {lleva.length === 0
                ? "La pizza ya trae queso y salsa."
                : `${enumerar(lleva)}${queso ? ", con queso extra" : ""}`}
            </p>
          </div>
          <p className="armar-precio">{lleva.length ? pesos(precio) : ""}</p>
        </div>

        <div className="armar-ideas">
          {casi.map(({ pizza, falta }) => (
            <button key={pizza.id} type="button" onClick={() => alternar(falta)}>
              Con {nombreDe(falta).toLowerCase()} es una {pizza.nombre} de {pesos(pizza.precio)}
            </button>
          ))}
        </div>

        <div className="armar-acciones">
          <button type="button" className="boton" disabled={!lleva.length} onClick={() => cambiar(clave, 1)}>
            {enPedido ? "Agregar otra" : "Agregar al pedido"}
          </button>
          <button
            type="button"
            className="boton-texto"
            disabled={!lleva.length && !queso}
            onClick={() => {
              setLleva([]);
              setQueso(false);
            }}
          >
            Empezar de cero
          </button>
        </div>
        <p className="armar-aviso" role="status">
          {enPedido ? `Llevas ${enPedido} como esta en tu pedido.` : ""}
        </p>
      </div>
    </div>
  );
}
