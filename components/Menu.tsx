"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { bebidas, enumerar, pesos, pizzas } from "@/lib/datos";
import { retratos } from "@/lib/fotos";
import { usePedido } from "@/lib/pedido";
import { Cantidad } from "./Cantidad";

/** La carta. En computadora la acompaña la foto grande de la pizza que se está leyendo; en teléfono cada renglón lleva la suya. */
export function Menu({ children }: { children: React.ReactNode }) {
  const [vista, setVista] = useState(0);
  // Solo se cargan las fotos de alrededor, y las que ya pasaron
  const [hasta, setHasta] = useState(1);
  const lista = useRef<HTMLUListElement>(null);
  const { cantidadDe } = usePedido();

  const ver = (i: number) => {
    setVista(i);
    setHasta((h) => Math.max(h, i + 1));
  };

  useEffect(() => {
    // Al bajar, se ve la del renglón que va a media pantalla
    const ojo = new IntersectionObserver(
      (renglones) => {
        for (const r of renglones) if (r.isIntersecting) ver([...lista.current!.children].indexOf(r.target));
      },
      { rootMargin: "-48% 0px -51%" },
    );
    for (const r of lista.current!.children) ojo.observe(r);
    return () => ojo.disconnect();
  }, []);

  const { tono, tinta } = retratos[pizzas[vista].id];
  const lleva = (id: string) => ({ ["--n" as string]: cantidadDe(`casa:${id}`) });
  const lugar = (i: number) => (i < vista ? "antes" : i > vista ? "luego" : undefined);

  return (
    <div className="menu-rejilla">
      <div className="vitrina" aria-hidden="true" style={{ backgroundColor: tono, color: tinta }}>
        {pizzas.map((p, i) => (
          <p key={p.id} data-lugar={lugar(i)}>
            <span>{p.nombre}</span>
          </p>
        ))}
        {pizzas.slice(0, hasta + 1).map((p, i) => (
          <span key={p.id} className="vitrina-pizza" data-lugar={lugar(i)}>
            <Image src={retratos[p.id].foto} alt="" sizes="48vw" style={lleva(p.id)} />
          </span>
        ))}
      </div>

      <div className="menu-listas">
        {children}
        <ul className="menu-lista" ref={lista}>
          {pizzas.map((p, i) => (
            <li
              key={p.id}
              data-activa={vista === i || undefined}
              onPointerEnter={(e) => e.pointerType === "mouse" && ver(i)}
              onFocus={() => ver(i)}
            >
              <Image src={retratos[p.id].foto} alt="" className="menu-mini" sizes="10rem" style={lleva(p.id)} />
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
