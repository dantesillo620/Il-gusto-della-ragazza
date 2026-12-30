"use client";

import { useState } from "react";
import { articuloLibre, claveArmada, claveLibre, piezasDe, type Renglon } from "@/lib/carta";
import { armar, bebidas, ingredientes, pesos, pizzaDeLaCasa, pizzas, precioArmada, type Ingrediente } from "@/lib/datos";
import type { PedidoPanel } from "@/lib/estados";
import { sumar, textoLibre } from "@/lib/solicitud";
import { Icono } from "../Iconos";
import { IconoIngrediente, PizzaDibujada } from "../Pizza";
import { Campo, cantidadDe } from "./Campo";
import { Ventana } from "./Ventana";

const quesoExtra = claveLibre("Queso extra", armar.quesoExtra);
const sinNada: Ingrediente[] = [];

export type Cambiar = (clave: string, diferencia: number) => void;

/** Suma y quita de una lista, y lo dice para quien no ve la pantalla. `antes` conserva los precios de un pedido que se corrige. */
export function useSumar(renglones: Renglon[], alCambiar: (r: Renglon[]) => void, antes?: PedidoPanel | null) {
  const [dicho, setDicho] = useState("");
  const cambiar: Cambiar = (clave, diferencia) => {
    const nuevos = sumar(renglones, clave, diferencia, antes);
    if (nuevos === renglones) return;
    const quedo = nuevos.find((r) => r.clave === clave);
    setDicho(quedo ? `${quedo.cantidad} ${quedo.nombre}.` : `Ya no lleva ${renglones.find((r) => r.clave === clave)?.nombre}.`);
    alCambiar(nuevos);
  };
  return { cambiar, dicho };
}

/** Todo el menú a un toque. Las comparten «Nuevo pedido» y las mesas. */
export function Teclas({ titulo, renglones, cambiar, children }: { titulo: string; renglones: Renglon[]; cambiar: Cambiar; /** Lo que va junto al título. */ children?: React.ReactNode }) {
  const [abierto, setAbierto] = useState<"armar" | "otra" | null>(null);
  const cuantas = (clave: string) => renglones.find((r) => r.clave === clave)?.cantidad ?? 0;
  const armadas = piezasDe(renglones.filter((r) => r.clave.startsWith("armada:")));
  const otras = piezasDe(renglones.filter((r) => r.clave.startsWith("otra:") && r.clave !== quesoExtra));

  return (
    <>
      <header>
        <h2>{titulo}</h2>
        {children}
      </header>
      <div className="registrar-teclas">
        {pizzas.map((p) => (
          <Tecla key={p.id} nombre={p.nombre} precio={pesos(p.precio)} lleva={cuantas(`casa:${p.id}`)} alTocar={() => cambiar(`casa:${p.id}`, 1)}>
            <PizzaDibujada lleva={p.lleva} />
          </Tecla>
        ))}
        <Tecla nombre="A su gusto" precio={`Desde ${pesos(armar.primero)}`} lleva={armadas} alTocar={() => setAbierto("armar")}>
          <PizzaDibujada lleva={sinNada} />
        </Tecla>
      </div>
      <h2>Para tomar y algo más</h2>
      <div className="registrar-teclas">
        {bebidas.map((b) => (
          <Tecla key={b.id} nombre={b.nombre} precio={pesos(b.precio)} lleva={cuantas(`bebida:${b.id}`)} alTocar={() => cambiar(`bebida:${b.id}`, 1)} />
        ))}
        <Tecla nombre="Queso extra" precio={pesos(armar.quesoExtra)} lleva={cuantas(quesoExtra)} alTocar={() => cambiar(quesoExtra, 1)} />
        <Tecla nombre="Otra cosa" precio="Pones el precio" lleva={otras} alTocar={() => setAbierto("otra")} />
      </div>
      {abierto === "armar" && <ArmarPizza alAgregar={(clave) => cambiar(clave, 1)} alCerrar={() => setAbierto(null)} />}
      {abierto === "otra" && <OtraCosa alAgregar={(clave) => cambiar(clave, 1)} alCerrar={() => setAbierto(null)} />}
    </>
  );
}

/** Un artículo del menú. Cada toque agrega uno. */
function Tecla({ nombre, precio, lleva, alTocar, children }: { nombre: string; precio: string; lleva: number; alTocar: () => void; children?: React.ReactNode }) {
  return (
    <button type="button" className="tecla" data-lleva={lleva > 0 || undefined} onClick={alTocar} aria-label={`${nombre}, ${precio}${lleva ? `. Lleva ${lleva}` : ""}`}>
      {children}
      <span>
        <strong>{nombre}</strong>
        {precio}
      </span>
      {lleva > 0 && (
        <span className="tecla-cuantas" key={lleva}>
          {lleva}
        </span>
      )}
    </button>
  );
}

/** Lo que se va sumando, con su más y su menos. */
export function Lista({ renglones, cambiar }: { renglones: Renglon[]; cambiar: Cambiar }) {
  return (
    <ul className="registrar-lista" aria-label="Lo que lleva">
      {renglones.map((r) => (
        <li key={r.clave}>
          <div>
            <h3>{r.nombre}</h3>
            {r.clave.startsWith("armada:") && <p>{r.detalle}</p>}
          </div>
          <div className="cantidad" data-con>
            <button type="button" onClick={() => cambiar(r.clave, -1)} aria-label={`Quitar ${r.nombre}`}>
              <Icono de="menos" />
            </button>
            <span>{r.cantidad}</span>
            <button type="button" onClick={() => cambiar(r.clave, 1)} aria-label={`Agregar ${r.nombre}`}>
              <Icono de="mas" />
            </button>
          </div>
          <p>{pesos(r.precio * r.cantidad)}</p>
        </li>
      ))}
    </ul>
  );
}

function ArmarPizza({ alAgregar, alCerrar }: { alAgregar: (clave: string) => void; alCerrar: () => void }) {
  const [lleva, setLleva] = useState<Ingrediente[]>([]);
  const [queso, setQueso] = useState(false);
  const alternar = (id: Ingrediente) => setLleva((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  const nombre = pizzaDeLaCasa(lleva)?.nombre;

  return (
    <Ventana
      titulo="A su gusto"
      alCerrar={alCerrar}
      alAceptar={() => {
        if (lleva.length) alAgregar(claveArmada(lleva, queso));
        return lleva.length > 0;
      }}
    >
      <div className="fichas" role="group" aria-label="Ingredientes">
        {ingredientes.map((i) => (
          <button key={i.id} type="button" className="ficha" aria-pressed={lleva.includes(i.id)} onClick={() => alternar(i.id)}>
            <IconoIngrediente id={i.id} />
            {i.nombre}
          </button>
        ))}
        <button type="button" className="ficha ficha-queso" aria-pressed={queso} onClick={() => setQueso(!queso)}>
          Queso extra
        </button>
      </div>
      <button type="submit" className="boton" disabled={!lleva.length}>
        {lleva.length ? `Agregar ${nombre ?? "pizza"} de ${pesos(precioArmada(lleva, queso))}` : "Escoge los ingredientes"}
      </button>
    </Ventana>
  );
}

/** Para lo que no está en el menú: una mitad y mitad, un postre, un encargo especial. */
function OtraCosa({ alAgregar, alCerrar }: { alAgregar: (clave: string) => void; alCerrar: () => void }) {
  const [errores, setErrores] = useState<{ que?: string; precio?: string }>({});
  return (
    <Ventana
      titulo="Otra cosa"
      alCerrar={alCerrar}
      alAceptar={(campos) => {
        const que = textoLibre(campos.get("que"));
        const precio = cantidadDe(String(campos.get("precio")));
        const clave = claveLibre(que, precio ?? 0);
        if (articuloLibre(clave)) {
          alAgregar(clave);
          return true;
        }
        setErrores({
          que: que.length < 2 ? "Escribe qué es." : undefined,
          precio: precio && Number.isInteger(precio) && precio > 0 && precio < 100_000 ? undefined : "Escribe cuánto cuesta, sin centavos.",
        });
        return false;
      }}
    >
      <Campo data-primero nombre="que" etiqueta="¿Qué es?" placeholder="Mitad Ragazza, mitad Hawaiana" error={errores.que} maxLength={60} />
      <Campo nombre="precio" etiqueta="Precio" placeholder="$" error={errores.precio} inputMode="numeric" maxLength={8} />
      <button type="submit" className="boton">
        Agregar
      </button>
    </Ventana>
  );
}
