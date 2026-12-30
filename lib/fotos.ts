import type { StaticImageData } from "next/image";
import carnesFrias from "@/public/pizza/carnes-frias.webp";
import champironi from "@/public/pizza/champironi.webp";
import chiperoni from "@/public/pizza/chiperoni.webp";
import especial from "@/public/pizza/especial.webp";
import hawaiana from "@/public/pizza/hawaiana.webp";
import italiana from "@/public/pizza/italiana.webp";
import mexicana from "@/public/pizza/mexicana.webp";
import pinaroni from "@/public/pizza/pinaroni.webp";
import ragazza from "@/public/pizza/ragazza.webp";
import ranchera from "@/public/pizza/ranchera.webp";
import vegetariana from "@/public/pizza/vegetariana.webp";

/** La foto de cada pizza de la casa, el color sobre el que se muestra y el de las letras encima. Las fotos salen de `npm run hornear`. */
export const retratos: Record<string, { foto: StaticImageData; tono: string; tinta: string }> = {
  hawaiana: { foto: hawaiana, tono: "#ffb84d", tinta: "#0d1228" },
  pinaroni: { foto: pinaroni, tono: "#f7514f", tinta: "#fff" },
  champironi: { foto: champironi, tono: "#1b2246", tinta: "#fff" },
  chiperoni: { foto: chiperoni, tono: "#4f7a35", tinta: "#fff" },
  vegetariana: { foto: vegetariana, tono: "#bcd873", tinta: "#0d1228" },
  ranchera: { foto: ranchera, tono: "#c22a33", tinta: "#fff" },
  mexicana: { foto: mexicana, tono: "#1c6348", tinta: "#fff" },
  italiana: { foto: italiana, tono: "#e0532c", tinta: "#fff" },
  "carnes-frias": { foto: carnesFrias, tono: "#ffd3c6", tinta: "#0d1228" },
  ragazza: { foto: ragazza, tono: "#f7514f", tinta: "#fff" },
  especial: { foto: especial, tono: "#ffb84d", tinta: "#0d1228" },
};
