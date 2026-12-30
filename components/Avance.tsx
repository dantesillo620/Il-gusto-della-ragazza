"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * Antes de pintar: que al recargar, o al abrir con «#menu», se llegue ahí de un salto; y si la portada se puede mover,
 * quién la mueve, el navegador con puro CSS o el guion de abajo.
 */
const decidir = `document.documentElement.style.scrollBehavior="auto";matchMedia("(prefers-reduced-motion: reduce)").matches||(document.currentScript.parentElement.dataset.mueve=CSS.supports("animation-timeline","view()")?"css":"js")`;

/**
 * La portada se mueve según cuánto se ha bajado. La mayoría de los navegadores lo hacen solos;
 * a los que todavía no saben, se les va diciendo el avance, de 0 a 1.
 */
export function Avance() {
  const guion = useRef<HTMLScriptElement>(null);

  // Al volver de otra página también se llega de un salto a donde se había quedado. Después, los enlaces se deslizan.
  useLayoutEffect(() => {
    const { style } = document.documentElement;
    const suave = () => style.removeProperty("scroll-behavior");
    style.scrollBehavior = "auto";
    const espera = setTimeout(suave, 500);
    return () => {
      clearTimeout(espera);
      suave();
    };
  }, []);

  useLayoutEffect(() => {
    const cuento = guion.current!.parentElement!;
    const quieta = matchMedia("(prefers-reduced-motion: reduce)");
    const solo = CSS.supports("animation-timeline", "view()");
    let pendiente = 0;
    const medir = () => {
      pendiente = 0;
      const { top, height } = cuento.getBoundingClientRect();
      cuento.style.setProperty("--p", Math.min(1, Math.max(0, -top / (height - innerHeight))).toFixed(4));
    };
    const alBajar = () => (pendiente ||= requestAnimationFrame(medir));
    const acomodar = () => {
      if (quieta.matches) delete cuento.dataset.mueve;
      else cuento.dataset.mueve = solo ? "css" : "js";
      if (!solo) medir();
    };
    acomodar();
    quieta.addEventListener("change", acomodar);
    if (!solo) {
      addEventListener("scroll", alBajar, { passive: true });
      addEventListener("resize", alBajar);
    }
    return () => {
      cancelAnimationFrame(pendiente);
      quieta.removeEventListener("change", acomodar);
      removeEventListener("scroll", alBajar);
      removeEventListener("resize", alBajar);
    };
  }, []);

  return <script ref={guion} dangerouslySetInnerHTML={{ __html: decidir }} />;
}
