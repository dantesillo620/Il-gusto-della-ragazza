"use client";

import { useEffect, useRef } from "react";
import { negocio } from "@/lib/datos";
import { Logo } from "./Logo";

const secciones = [
  { a: "#arma", nombre: "Arma la tuya" },
  { a: "#resenas", nombre: "Reseñas" },
  { a: "#horario", nombre: "Horario" },
];

/** Arriba va sobre la foto. Al bajar se quita para no estorbar y al subir regresa: el menú queda siempre a un toque. */
export function Nav() {
  const nav = useRef<HTMLElement>(null);

  useEffect(() => {
    const barra = nav.current!;
    let antes = scrollY;
    const alMover = () => {
      const y = Math.max(0, scrollY);
      const lejos = y > 60;
      if (lejos && Math.abs(y - antes) < 8) return;
      barra.toggleAttribute("data-oculta", lejos && y > antes);
      if (!lejos) barra.removeAttribute("data-fondo");
      else if (y < antes) barra.setAttribute("data-fondo", "");
      antes = y;
    };
    addEventListener("scroll", alMover, { passive: true });
    return () => removeEventListener("scroll", alMover);
  }, []);

  // Un enlace a otra parte de la página deja en el historial un paso sin los datos de Next, y al regresar de un
  // pedido con «atrás» cambiaría la dirección pero no la página. Se le ponen los del paso anterior. Y sin el «#menu»,
  // porque si no el navegador regresa al principio de esa parte y no a donde se había quedado.
  useEffect(() => {
    let datos: unknown = history.state;
    const completar = () => {
      if (history.state) datos = history.state;
      else history.replaceState(datos, "", location.pathname + location.search);
    };
    addEventListener("hashchange", completar);
    return () => removeEventListener("hashchange", completar);
  }, []);

  return (
    <nav ref={nav} className="nav" aria-label="Principal">
      <a href="#inicio" className="nav-logo">
        <Logo forma="nombre" titulo={negocio.nombre} />
      </a>
      <ul>
        <li>
          <a href="#menu">Menú</a>
        </li>
        {secciones.map((s) => (
          <li key={s.a} className="nav-ancha">
            <a href={s.a}>{s.nombre}</a>
          </li>
        ))}
        <li>
          <a href="#llegar">Cómo llegar</a>
        </li>
      </ul>
    </nav>
  );
}
