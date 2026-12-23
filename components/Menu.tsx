"use client";

import { useState } from "react";
import { bebidas, enumerar, pesos, pizzas } from "@/lib/datos";
import { Cantidad } from "./Cantidad";
import { PizzaDibujada } from "./Pizza";

export function Menu() {
  const [vista, setVista] = useState(pizzas[0]);
  return (
    <div className="menu-rejilla">
      <div className="menu-vista" aria-hidden="true">
        <div className="papel" />
        <div className="menu-dibujo">
          <span className="menu-sombra" />
          <PizzaDibujada lleva={vista.lleva} animar className="menu-pizza" />
        </div>
        <p>{vista.nombre}</p>
      </div>
      <div className="menu-listas">
        <ul className="menu-lista">
          {pizzas.map((p) => (
            <li
              key={p.id}
              data-activa={vista.id === p.id || undefined}
              onPointerEnter={(e) => e.pointerType === "mouse" && setVista(p)}
              onFocus={() => setVista(p)}
            >
              <PizzaDibujada lleva={p.lleva} className="menu-mini" />
              <div className="menu-texto">
                <h3>{p.nombre}</h3>
                <p>{enumerar(p.lleva)}</p>
              </div>
              <p className="menu-precio">{pesos(p.precio)}</p>
              <Cantidad clave={`casa:${p.id}`} nombre={p.nombre} />
            </li>
          ))}
        </ul>
        <h3 className="menu-bebidas-titulo">Para tomar</h3>
        <ul className="menu-lista menu-bebidas">
          {bebidas.map((b) => (
            <li key={b.id}>
              <h4>{b.nombre}</h4>
              <p className="menu-precio">{pesos(b.precio)}</p>
              <Cantidad clave={`bebida:${b.id}`} nombre={b.nombre} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
