# Il gusto della ragazza

Sitio web de la pizzería Il gusto della ragazza, en Tapalpa, Jalisco. Es una propuesta: mientras no se apruebe, los buscadores no la indexan y el pie de página lo aclara.

## Trabajar en local

```bash
npm install
npm run dev
```

## Dónde cambiar las cosas

- **Precios, pizzas, bebidas, horario, teléfono y dirección:** `lib/datos.ts`
- **Número de WhatsApp que recibe los pedidos:** `negocio.whatsapp` en `lib/datos.ts`
- **Pasar de propuesta a sitio oficial:** `esPropuesta = false` en `lib/datos.ts`
- **Fotos:** `public/fotos`
- **Textos de la página:** `app/page.tsx`

## Publicar

Cada push a `main` publica la página en Vercel. Las visitas se ven en la pestaña Analytics del proyecto.

## Origen del contenido

Logotipo, menú (enero de 2026), horario y fotos salen de lo que la pizzería publicó en su ficha de Google Maps. El mapa usa datos de OpenStreetMap (ODbL). Los pedidos no pasan por un servidor: el sitio arma el mensaje y el cliente lo envía por WhatsApp.
