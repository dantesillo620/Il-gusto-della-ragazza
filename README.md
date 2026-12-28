# Il gusto della ragazza

Sitio web de la pizzería Il gusto della ragazza, en Tapalpa, Jalisco. El cliente pide en la página y sigue su pedido; la pizzería lo recibe en su propio panel. Es una propuesta: mientras no se apruebe, los buscadores no la indexan.

## Trabajar en local

Hace falta Node 22 o más y Postgres.

```bash
npm install
createdb ragazza
cp .env.example .env.local
npm run dev
```

`npm run ejemplo` llena la base local con pedidos en todas las etapas y pone una contraseña de prueba para entrar a `/panel`; está escrita en `scripts/ejemplo.mts`. Solo funciona con una base en `localhost`.

`npm test` corre las pruebas. Usan otra base, que se crea una vez con `createdb ragazza_pruebas` y se borra por completo en cada corrida.

## Dónde cambiar las cosas

- **Precios, pizzas, bebidas, horario de siempre, teléfono y dirección:** `lib/datos.ts`
- **Pasar de propuesta a sitio oficial:** `esPropuesta = false` en `lib/datos.ts`
- **Fotos:** `public/fotos`
- **Textos de la página:** `app/page.tsx`
- **Aviso de privacidad:** `app/privacidad/page.tsx`
- **Días que abren o cierran fuera de lo normal, servicio a domicilio, costo del envío, tiempo de preparación, formas de pago, pausar pedidos:** en el panel, sin tocar código

## El panel de la pizzería

Está en `/panel`. Se entra con una sola contraseña, desde los equipos que hagan falta.

**Dar acceso.** `npm run panel:enlace` crea un enlace de un solo uso, válido por 7 días, para que la pizzería ponga su contraseña. Sirve también si la olvidan: al usarlo se cierran las demás sesiones. Necesita la CLI de Vercel con acceso al proyecto. Para la base local, `npm run panel:enlace:local`.

Hasta que alguien crea la contraseña, la página no recibe pedidos en línea y solo invita a llamar.

**Cuándo se puede pedir.** Solo para el mismo día y solo si ese día abren: desde la medianoche hasta la hora de cerrar. En un día cerrado no se recibe nada, ni siquiera para otra fecha. En «Ajustes» hay un calendario para bloquear un día, abrir uno en el que normalmente cierran o cambiarle las horas; la página lo anuncia junto al horario dos semanas antes. Los festivos que suelen cambiar el horario salen con un «?» hasta que alguien contesta si abren. La regla está en `lib/tienda.ts`.

**El recorrido de un pedido** está en `lib/estados.ts`:

```
nuevo → en preparación → listo → en camino → entregado
      → aceptado, si es para más tarde → en preparación …
```

«En camino» solo existe a domicilio. El cliente puede cancelar mientras no se esté preparando; la pizzería, en cualquier momento y con un motivo que el cliente lee.

**Cómo se entera la pizzería.** Con el panel abierto suena un timbre al llegar cada pedido y otra vez cada minuto hasta que contestan. Con el panel cerrado llega una notificación del sistema, que se repite a los 2 y a los 4 minutos si nadie contesta. En iPhone y iPad las notificaciones solo funcionan si antes se agrega el panel a la pantalla de inicio.

## Cómo está hecho

- La base de datos es Postgres. Los cambios a su estructura van en `bd/`, en archivos numerados que se aplican solos antes de cada `dev` y de cada `build`. Un archivo ya publicado no se edita: se agrega otro.
- Los precios, el horario y los datos se revisan con las mismas reglas en el navegador y en el servidor (`lib/solicitud.ts`). El servidor es el que manda.
- El panel y la página del pedido preguntan cada pocos segundos si hay cambios. Fuera de horario y sin pedidos casi no preguntan, para que la base descanse.
- Las notificaciones usan el estándar Web Push, sin servicios de pago. Sus llaves se crean solas y viven en la base.
- Una tarea diaria (`schedules` en `vercel.json`) cierra los pedidos que quedaron abiertos y borra los datos personales a los 90 días.

## Publicar

Cada push a `main` publica la página en Vercel. La base de datos es `ragazza-db`, en Neon, conectada solo a producción: las vistas previas funcionan sin pedidos en línea. Las visitas se ven en la pestaña Analytics del proyecto.

## Origen del contenido

Logotipo, menú (enero de 2026), horario y fotos salen de lo que la pizzería publicó en su ficha de Google Maps. El mapa usa datos de OpenStreetMap (ODbL).
