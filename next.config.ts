import type { NextConfig } from "next";

const privadas = [
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "X-Robots-Tag", value: "noindex" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  headers: () => [
    {
      source: "/:ruta*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        // Nadie puede meter la página dentro de otra para engañar a quien toca un botón del panel.
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
      ],
    },
    // La dirección de un pedido es su llave: no se le manda a los sitios a los que enlaza.
    { source: "/pedido/:codigo*", headers: privadas },
    { source: "/panel/:ruta*", headers: privadas },
    { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
  ],
};

export default nextConfig;
