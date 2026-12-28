import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { negocio } from "@/lib/datos";
import "../pedido/pedido.css";

export const metadata: Metadata = {
  title: "Aviso de privacidad, Il gusto della ragazza",
  description: "Qué datos pedimos al hacer un pedido, para qué y por cuánto tiempo.",
};

export default function Pagina() {
  return (
    <main className="privacidad">
      <Link href="/">
        <Logo forma="nombre" titulo={`${negocio.nombre}, volver al inicio`} />
      </Link>
      <h1>Aviso de privacidad</h1>
      <p>
        {negocio.nombre}, con domicilio en {negocio.direccion}, {negocio.colonia}, es responsable de los datos que nos das al hacer un pedido, sea
        en esta página, por teléfono o en persona.
      </p>

      <h2>Qué datos pedimos</h2>
      <p>
        Tu nombre y tu teléfono. Si pides a domicilio, también tu dirección, las señas para llegar y, solo si tú la agregas, tu ubicación. No
        pedimos datos de tarjetas ni otros datos sensibles.
      </p>

      <h2>Para qué los usamos</h2>
      <p>Para preparar tu pedido, entregarlo, cobrarlo y llamarte si hay alguna duda. No los usamos para mandarte publicidad.</p>

      <h2>Quién los ve</h2>
      <p>
        Las personas que atienden la pizzería y quien reparte. La página y su base de datos funcionan con los servicios de Vercel y Neon, que los
        guardan en Estados Unidos por encargo nuestro. No los vendemos ni los compartimos con nadie más, salvo que lo pida una autoridad.
      </p>

      <h2>Cuánto tiempo los guardamos</h2>
      <p>
        A los 90 días borramos tu nombre, teléfono, dirección, ubicación y nota. Solo queda qué se pidió y cuánto costó. Tu navegador recuerda
        tus datos para que no los vuelvas a escribir; se borran al borrar los datos de navegación.
      </p>

      <h2>Tus derechos</h2>
      <p>
        Puedes pedirnos ver, corregir o borrar tus datos, u oponerte a que los usemos. Llama al{" "}
        <a href={`tel:${negocio.telefonoEnlace}`}>{negocio.telefono}</a> o ven a la pizzería, y dinos el número de tu pedido y el teléfono con el
        que lo hiciste.
      </p>

      <h2>Avisos y estadísticas</h2>
      <p>
        Si activas los avisos de tu pedido, guardamos una clave de tu navegador para poder mandártelos y la borramos cuando el pedido termina.
        También contamos las visitas a la página de inicio, sin cookies y sin saber quién eres.
      </p>

      <h2>Cambios</h2>
      <p>Si este aviso cambia, la versión nueva estará en esta misma página. Última actualización: 28 de diciembre de 2026.</p>
    </main>
  );
}
