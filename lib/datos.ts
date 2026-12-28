/**
 * Todo lo que el negocio puede querer cambiar vive en este archivo.
 * Fuente: ficha de Google Maps y menú de enero de 2026 publicado por la pizzería.
 */

export const negocio = {
  nombre: "Il gusto della ragazza",
  lema: "Sabe especial",
  telefono: "343 688 0161",
  telefonoEnlace: "+523436880161",
  direccion: "Morelos esquina Independencia 50C",
  colonia: "El Fresnito, 49340 Tapalpa, Jalisco",
  mapa: "https://maps.app.goo.gl/ocaFi4Umphsz1z2q6",
  redes: [
    { id: "facebook", nombre: "Facebook", enlace: "https://www.facebook.com/profile.php?id=100094096157746" },
    { id: "instagram", nombre: "Instagram", enlace: "https://www.instagram.com/ilgustodellaragazza/" },
  ],
  coordenadas: { lat: 19.9437975, lng: -103.7547333 },
  /** Contadas a mano en la ficha de Google. Al actualizar una cifra, revisar todas. */
  resenas: {
    promedio: 4.8,
    total: 22,
    cincoEstrellas: 20,
    fecha: "diciembre de 2026",
    frase: "Las mejores pizzas de Tapalpa !!",
    conComentario: 15,
    /** En cuántas de las reseñas con comentario se elogia cada cosa. */
    temas: [
      { nombre: "El sabor", veces: 12 },
      { nombre: "El lugar", veces: 5 },
      { nombre: "Los ingredientes", veces: 4 },
      { nombre: "El servicio", veces: 2 },
      { nombre: "El precio", veces: 2 },
    ],
    escribir: "https://search.google.com/local/writereview?placeid=ChIJUd-TMACbJYQRrZW9lGYuXO8",
  },
} as const;

/**
 * Mientras sea una propuesta, los buscadores no la indexan y el pie lo aclara.
 * Al aprobarse, cambiar a false.
 */
export const esPropuesta = true;

export const ingredientes = [
  { id: "pepperoni", nombre: "Pepperoni" },
  { id: "salami", nombre: "Salami" },
  { id: "jamon", nombre: "Jamón" },
  { id: "tocino", nombre: "Tocino" },
  { id: "chorizo", nombre: "Chorizo" },
  { id: "salchicha", nombre: "Salchicha" },
  { id: "carne", nombre: "Carne molida" },
  { id: "champinon", nombre: "Champiñón" },
  { id: "pimiento", nombre: "Pimiento" },
  { id: "jalapeno", nombre: "Jalapeño" },
  { id: "jitomate", nombre: "Jitomate" },
  { id: "cebolla", nombre: "Cebolla" },
  { id: "aceituna", nombre: "Aceituna" },
  { id: "pina", nombre: "Piña" },
] as const;

export type Ingrediente = (typeof ingredientes)[number]["id"];

export type Pizza = {
  id: string;
  nombre: string;
  lleva: Ingrediente[];
  precio: number;
};

export const pizzas: Pizza[] = [
  { id: "hawaiana", nombre: "Hawaiana", lleva: ["jamon", "pina"], precio: 220 },
  { id: "pinaroni", nombre: "Piñaroni", lleva: ["pepperoni", "pina"], precio: 220 },
  { id: "champironi", nombre: "Champironi", lleva: ["pepperoni", "champinon"], precio: 220 },
  { id: "chiperoni", nombre: "Chiperoni", lleva: ["pepperoni", "jalapeno"], precio: 220 },
  { id: "vegetariana", nombre: "Vegetariana", lleva: ["pina", "pimiento", "champinon", "aceituna"], precio: 230 },
  { id: "ranchera", nombre: "Ranchera", lleva: ["jamon", "jalapeno", "jitomate"], precio: 230 },
  { id: "mexicana", nombre: "Mexicana", lleva: ["tocino", "pimiento", "jalapeno", "chorizo", "jitomate"], precio: 250 },
  { id: "italiana", nombre: "Italiana", lleva: ["salami", "pepperoni", "pimiento", "champinon"], precio: 250 },
  { id: "carnes-frias", nombre: "Carnes frías", lleva: ["salami", "pepperoni", "jamon", "tocino", "salchicha"], precio: 250 },
  {
    id: "ragazza",
    nombre: "Ragazza",
    lleva: ["salami", "pina", "champinon", "tocino", "chorizo", "pimiento", "aceituna"],
    precio: 280,
  },
  {
    id: "especial",
    nombre: "Especial",
    lleva: ["carne", "jamon", "salami", "cebolla", "champinon", "pepperoni"],
    precio: 280,
  },
];

export const armar = { primero: 200, extra: 20, quesoExtra: 30 } as const;

export const bebidas = [
  { id: "refresco", nombre: "Refresco", precio: 25 },
  { id: "agua", nombre: "Agua de sabor", precio: 25 },
  { id: "corona-clara", nombre: "Corona clara", precio: 25 },
  { id: "corona-oscura", nombre: "Corona oscura", precio: 25 },
  { id: "refresco-familiar", nombre: "Refresco familiar", precio: 60 },
] as const;

/** Reglas de los pedidos en línea. Lo que cambia cada día (pausas, envío, formas de pago) se maneja desde el panel. */
export const enLinea = {
  /** Minutos mínimos entre que se pide y la hora que se puede escoger. */
  anticipacion: 30,
  /** Cada cuántos minutos se ofrece una hora. */
  intervalo: 15,
  /** La última hora que se puede escoger, en minutos antes de cerrar. */
  margenCierre: 15,
  /** Con más piezas conviene ponerse de acuerdo por teléfono. */
  maxPiezas: 40,
} as const;

export const formasDePago = [
  { id: "efectivo", nombre: "Efectivo" },
  { id: "transferencia", nombre: "Transferencia" },
  { id: "tarjeta", nombre: "Tarjeta" },
] as const;

export type Pago = (typeof formasDePago)[number]["id"];

/** De qué hora a qué hora se atiende, en formato de 24 h. */
export type Horas = { abre: number; cierra: number };

/** Lo de siempre. 0 = domingo, hora del centro de México. Un día distinto, como un festivo, se cambia desde el panel. */
export const horario: Record<number, Horas | null> = {
  0: { abre: 14, cierra: 22 },
  1: null,
  2: null,
  3: null,
  4: { abre: 17, cierra: 22 },
  5: { abre: 17, cierra: 22 },
  6: { abre: 14, cierra: 22 },
};

/** Lo más temprano y lo más tarde que se puede escoger en el panel para un día distinto. */
export const jornada = { desde: 10, hasta: 23 } as const;

export const esIngrediente = (id: string): id is Ingrediente => ingredientes.some((i) => i.id === id);

export const nombreDe = (id: Ingrediente) => ingredientes.find((i) => i.id === id)!.nombre;

/** "Jamón, jalapeño y jitomate" */
export function enumerar(ids: readonly Ingrediente[]) {
  const n = ids.map((id, i) => (i ? nombreDe(id).toLowerCase() : nombreDe(id)));
  return n.length < 2 ? (n[0] ?? "") : `${n.slice(0, -1).join(", ")} y ${n.at(-1)}`;
}

/** "$1,240" */
export const pesos = (n: number) => `$${n.toLocaleString("en-US")}`;

const mismos = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((x) => b.includes(x));

/** Si la combinación ya existe en el menú, se cobra con ese nombre y ese precio. */
export const pizzaDeLaCasa = (lleva: readonly Ingrediente[]) => pizzas.find((p) => mismos(p.lleva, lleva));

export function precioArmada(lleva: readonly Ingrediente[], quesoExtra: boolean) {
  if (!lleva.length) return 0;
  const base = pizzaDeLaCasa(lleva)?.precio ?? armar.primero + armar.extra * (lleva.length - 1);
  return base + (quesoExtra ? armar.quesoExtra : 0);
}

/** Pizzas del menú a las que solo les falta un ingrediente. */
export const casiDeLaCasa = (lleva: readonly Ingrediente[]) =>
  pizzas
    .filter((p) => p.lleva.length === lleva.length + 1 && lleva.every((i) => p.lleva.includes(i)))
    .map((p) => ({ pizza: p, falta: p.lleva.find((i) => !lleva.includes(i))! }));
