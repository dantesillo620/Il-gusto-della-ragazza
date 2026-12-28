import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/Logo";
import { Seguimiento } from "@/components/Seguimiento";
import { Llamar } from "@/components/SinPedidos";
import { negocio } from "@/lib/datos";
import { llavePublica } from "@/lib/servidor/avisos";
import { hayBase } from "@/lib/servidor/bd";
import { consultarPedido } from "@/lib/servidor/pedidos";
import { tiendaGuardada } from "@/lib/servidor/tienda";
import "../pedido.css";

export const metadata: Metadata = {
  title: "Tu pedido, Il gusto della ragazza",
  description: "Sigue tu pedido y ve a qué hora estará.",
  robots: { index: false, follow: false },
};

export default function Pagina({ params }: PageProps<"/pedido/[codigo]">) {
  return (
    <main className="seg">
      <Link href="/" className="seg-logo">
        <Logo forma="nombre" titulo={`${negocio.nombre}, volver al inicio`} />
      </Link>
      <Suspense fallback={<p className="seg-cargando">Buscando tu pedido…</p>}>
        <Cargar params={params} />
      </Suspense>
    </main>
  );
}

async function Cargar({ params }: Pick<PageProps<"/pedido/[codigo]">, "params">) {
  const { codigo } = await params;
  const r = hayBase() ? await consultarPedido(codigo) : null;
  if (!r)
    return (
      <section className="seg-nada">
        <h1>No encontramos ese pedido</h1>
        <p>Revisa que el enlace esté completo. Si acabas de pedir, llámanos y lo buscamos por tu nombre.</p>
        <Llamar className="boton" />
      </section>
    );
  const [tienda, llave] = await Promise.all([tiendaGuardada(), llavePublica()]);
  return <Seguimiento inicial={r.pedido} servidor={r.ahora} tienda={tienda} llave={llave} />;
}
