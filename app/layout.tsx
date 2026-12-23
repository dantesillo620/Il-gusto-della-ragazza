import type { Metadata, Viewport } from "next";
import { League_Spartan } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { IngredientesSVG } from "@/components/Pizza";
import { esPropuesta } from "@/lib/datos";
import "./globals.css";

const letra = League_Spartan({ subsets: ["latin"], variable: "--letra", display: "swap" });

const dominio = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "localhost:3000";
const descripcion =
  "Pizzas de 40 cm en Tapalpa, Jalisco. Come aquí, pide para llevar o a domicilio. Abrimos de jueves a domingo.";

export const metadata: Metadata = {
  metadataBase: new URL(`${dominio.startsWith("localhost") ? "http" : "https"}://${dominio}`),
  title: "Il gusto della ragazza, pizzería en Tapalpa",
  description: descripcion,
  openGraph: {
    title: "Il gusto della ragazza, pizzería en Tapalpa",
    description: descripcion,
    locale: "es_MX",
    type: "website",
    url: "/",
  },
  robots: esPropuesta ? { index: false, follow: false } : undefined,
};

export const viewport: Viewport = { themeColor: "#0d1228" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-MX" className={letra.variable}>
      <body>
        <IngredientesSVG />
        {children}
        <Analytics />
      </body>
    </html>
  );
}
