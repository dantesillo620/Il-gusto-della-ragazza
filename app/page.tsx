import { Analytics } from "@vercel/analytics/next";
import Image from "next/image";
import Link from "next/link";
import { Armar } from "@/components/Armar";
import { AvisoDePedidos, EstadoAbierto } from "@/components/Estado";
import { Icono } from "@/components/Iconos";
import { Logo } from "@/components/Logo";
import { Mapa } from "@/components/Mapa";
import { Menu } from "@/components/Menu";
import { Pedido } from "@/components/Pedido";
import { Semana } from "@/components/Semana";
import { ProveedorTienda } from "@/components/Tienda";
import { armar, negocio, pesos } from "@/lib/datos";
import { tiendaGuardada } from "@/lib/servidor/tienda";
import type { Tienda } from "@/lib/tienda";
import fachada from "@/public/fotos/fachada.jpg";
import letrero from "@/public/fotos/letrero.jpg";
import pizzaChampironi from "@/public/fotos/pizza-champironi.webp";
import fotoChampironi from "@/public/fotos/champironi.jpg";
import fotoHawaiana from "@/public/fotos/pepperoni-hawaiana.jpg";
import fotoMexicana from "@/public/fotos/chiperoni-mexicana.jpg";
import fotoRagazza from "@/public/fotos/ragazza.jpg";

const { resenas } = negocio;

const preguntasDe = ({ domicilio, envio, lista }: Tienda) => [
  {
    p: "¿Llevan a domicilio?",
    r: !domicilio
      ? "Por ahora no. Puedes comer aquí o pedir para llevar."
      : !lista
        ? "Sí. Llámanos y te decimos si llegamos y cuánto cuesta el envío."
        : `Sí. Haz tu pedido aquí mismo y escoge «A domicilio». ${envio === null ? "Te confirmamos si llegamos y cuánto cuesta el envío" : `El envío cuesta ${pesos(envio)}`}.`,
  },
  {
    p: "Somos un grupo grande, ¿qué hacemos?",
    r: `Pide antes de llegar. En las noches con muchos pedidos la espera puede crecer. ${lista ? "Puedes escoger a qué hora las quieres" : "Si nos avisas con tiempo, te decimos a qué hora estarían listas"}.`,
  },
  {
    p: "¿Puedo agregarle ingredientes?",
    r: `Sí. Cada ingrediente extra cuesta ${pesos(armar.extra)} y el queso extra ${pesos(armar.quesoExtra)}.`,
  },
  {
    p: "¿Dónde me estaciono?",
    r: "En la calle. Es gratis.",
  },
];

const datosEstructurados = {
  "@context": "https://schema.org",
  "@type": "Restaurant",
  name: negocio.nombre,
  servesCuisine: "Pizza",
  telephone: negocio.telefonoEnlace,
  priceRange: "$$",
  address: {
    "@type": "PostalAddress",
    streetAddress: negocio.direccion,
    addressLocality: "Tapalpa",
    addressRegion: "Jalisco",
    postalCode: "49340",
    addressCountry: "MX",
  },
  sameAs: negocio.redes.map((r) => r.enlace),
  geo: { "@type": "GeoCoordinates", latitude: negocio.coordenadas.lat, longitude: negocio.coordenadas.lng },
  openingHoursSpecification: [
    { "@type": "OpeningHoursSpecification", dayOfWeek: ["Thursday", "Friday"], opens: "17:00", closes: "22:00" },
    { "@type": "OpeningHoursSpecification", dayOfWeek: ["Saturday", "Sunday"], opens: "14:00", closes: "22:00" },
  ],
};

export default async function Inicio() {
  const tienda = await tiendaGuardada();
  return (
    <ProveedorTienda inicial={tienda}>
      <a className="saltar" href="#menu">
        Ir al menú
      </a>

      <header className="portada">
        <Image src={fachada} alt="La pizzería de noche: casa blanca con techo de teja, faroles encendidos y el letrero de madera" preload fill sizes="(max-width: 900px) 300vw, 100vw" className="portada-foto" />
        <div className="portada-sombra" />
        <nav className="nav" aria-label="Principal">
          <a href="#inicio" className="nav-logo">
            <Logo forma="nombre" titulo={negocio.nombre} />
          </a>
          <ul>
            <li>
              <a href="#menu">Menú</a>
            </li>
            <li className="nav-ancha">
              <a href="#arma">Arma la tuya</a>
            </li>
            <li className="nav-ancha">
              <a href="#resenas">Reseñas</a>
            </li>
            <li className="nav-ancha">
              <a href="#horario">Horario</a>
            </li>
            <li>
              <a href="#llegar">Cómo llegar</a>
            </li>
          </ul>
        </nav>
        <div className="portada-texto" id="inicio">
          <h1>
            En Tapalpa, la pizza <span>sabe especial</span>
          </h1>
          <div className="portada-abajo">
            <EstadoAbierto />
            <p>{tienda.domicilio ? "Come aquí, pide para llevar o a domicilio." : "Come aquí o pide para llevar."}</p>
            <div className="portada-acciones">
              <a className="boton" href="#menu">
                Ver el menú
              </a>
              <a className="boton-texto" href={`tel:${negocio.telefonoEnlace}`}>
                Llamar
              </a>
            </div>
          </div>
        </div>
      </header>

      <main>
        <section className="tamano" aria-labelledby="t-tamano">
          <h2 id="t-tamano">
            <span className="tamano-numero">40</span>&nbsp;<span className="tamano-unidad">cm</span>
          </h2>
          <div className="tamano-caja">
            <Image src={pizzaChampironi} alt="Pizza Champironi vista desde arriba, con pepperoni y champiñón" sizes="(max-width: 900px) 100vw, 60vw" className="tamano-pizza" />
          </div>
          <p>Un solo tamaño, para compartir. Escoge una de la casa o arma la tuya desde {pesos(armar.primero)}.</p>
        </section>

        <section className="menu" id="menu" aria-labelledby="t-menu">
          <h2 id="t-menu">Once pizzas de la casa</h2>
          <AvisoDePedidos />
          <Menu />
        </section>

        <section className="armar" id="arma">
          <Armar />
        </section>

        <section className="fotos" aria-labelledby="t-fotos">
          <h2 id="t-fotos">Así salen de la cocina</h2>
          <figure className="foto-a">
            <Image src={fotoMexicana} alt="Pizza con pepperoni y jalapeño de un lado, y tocino, pimiento, chorizo y jitomate del otro" sizes="(max-width: 900px) 100vw, 62vw" />
            <figcaption>Chiperoni y Mexicana, en la misma caja</figcaption>
          </figure>
          <figure className="foto-b">
            <Image src={fotoChampironi} alt="Pizza de pepperoni y champiñón sobre papel de cuadros" sizes="(max-width: 900px) 60vw, 30vw" />
            <figcaption>Champironi</figcaption>
          </figure>
          <figure className="foto-c">
            <Image src={fotoRagazza} alt="Pizza Ragazza con piña, champiñón, chorizo, pimiento y aceituna" sizes="(max-width: 900px) 100vw, 45vw" />
            <figcaption>Ragazza, la de siete ingredientes</figcaption>
          </figure>
          <figure className="foto-d">
            <Image src={fotoHawaiana} alt="Pizza con pepperoni de un lado, y jamón con piña del otro" sizes="(max-width: 900px) 100vw, 45vw" />
            <figcaption>Pepperoni y Hawaiana</figcaption>
          </figure>
        </section>

        <section className="lugar" aria-labelledby="t-lugar">
          <Image src={letrero} alt="Letrero redondo de madera tallada con el logotipo y la frase «sabe especial», junto a los faroles del balcón" fill sizes="(max-width: 900px) 200vw, 100vw" className="lugar-foto" />
          <div className="lugar-texto">
            <h2 id="t-lugar">Busca el letrero de madera</h2>
            <p>
              Estamos en una casa de teja con balcones, en la esquina de Morelos e Independencia. El ambiente es relajado y es buen lugar para
              venir con niños.
            </p>
          </div>
        </section>

        <section className="resenas" id="resenas" aria-labelledby="t-resenas">
          <figure className="resenas-frase">
            <blockquote>«{resenas.frase}»</blockquote>
            <figcaption>De una reseña de cinco estrellas en Google</figcaption>
          </figure>

          <div className="resenas-rebanadas" aria-hidden="true">
            {Array.from({ length: resenas.total }, (_, i) => (
              <Logo key={i} forma="rebanada" className={i < resenas.cincoEstrellas ? undefined : "apagada"} />
            ))}
          </div>

          <div className="resenas-resumen">
            <h2 id="t-resenas">
              {resenas.cincoEstrellas} de {resenas.total} reseñas nos dan cinco estrellas
            </h2>
            <p>
              El promedio en Google es de {resenas.promedio}, a {resenas.fecha}.
            </p>
            <div className="resenas-acciones">
              <a className="boton" href={negocio.mapa} target="_blank" rel="noopener">
                Leer las reseñas
              </a>
              <a className="boton-texto" href={resenas.escribir} target="_blank" rel="noopener">
                Escribir una reseña
              </a>
            </div>
          </div>

          <div className="resenas-temas">
            <h3>Lo que más les gusta</h3>
            <ul>
              {resenas.temas.map((t) => (
                <li key={t.nombre}>
                  <span>{t.nombre}</span>
                  <span className="resenas-barra" style={{ ["--parte" as string]: t.veces / resenas.conComentario }} aria-hidden="true" />
                  <span className="resenas-veces">
                    {t.veces}
                    <span className="solo-lector"> reseñas</span>
                  </span>
                </li>
              ))}
            </ul>
            <p>Veces que lo elogian en las {resenas.conComentario} reseñas con comentario.</p>
          </div>
        </section>

        <section className="horario" id="horario" aria-labelledby="t-horario">
          <h2 id="t-horario">Abrimos de jueves a domingo</h2>
          <Semana />
        </section>

        <section className="llegar" id="llegar" aria-labelledby="t-llegar">
          <Mapa />
          <div className="llegar-texto">
            <h2 id="t-llegar">A unos 400 metros de la plaza, derecho por Morelos</h2>
            <address>
              {negocio.direccion}
              <br />
              {negocio.colonia}
            </address>
            <a className="boton" href={negocio.mapa} target="_blank" rel="noopener">
              Abrir en Google Maps
            </a>
          </div>

        </section>

        <section className="preguntas" aria-labelledby="t-preguntas">
          <h2 id="t-preguntas">Antes de venir</h2>
          <div>
            {preguntasDe(tienda).map(({ p, r }, i) => (
              <details key={p} name="preguntas" open={i === 0}>
                <summary>
                  {p}
                  <svg viewBox="0 0 20 20" aria-hidden="true">
                    <path d="M4 10h12" />
                    <path className="palo" d="M10 4v12" />
                  </svg>
                </summary>
                <p>{r}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="pie">
        <Logo forma="sello" titulo={`${negocio.nombre}, ${negocio.lema.toLowerCase()}`} className="pie-sello" />
        <div className="pie-texto">
          <p className="pie-llamado">¿Hoy toca pizza?</p>
          <a className="pie-telefono" href={`tel:${negocio.telefonoEnlace}`}>
            {negocio.telefono}
          </a>
          <p>
            Jueves y viernes de 5 a 10 p.m.
            <br />
            Sábado y domingo de 2 a 10 p.m.
          </p>
          <ul className="pie-redes">
            {negocio.redes.map((r) => (
              <li key={r.id}>
                <a href={r.enlace} target="_blank" rel="noopener">
                  <Icono de={r.id} />
                  {r.nombre}
                </a>
              </li>
            ))}
          </ul>
          <p>
            <Link href="/privacidad">Aviso de privacidad</Link>
          </p>
        </div>
      </footer>

      <Pedido />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(datosEstructurados) }} />
      <Analytics />
    </ProveedorTienda>
  );
}
