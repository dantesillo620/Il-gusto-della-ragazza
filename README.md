# Il gusto della ragazza

Sitio web de la pizzería Il gusto della ragazza, en Tapalpa, Jalisco. El cliente pide en la página y sigue su pedido; la pizzería lo recibe en su propio panel, donde también registra lo que le piden en persona o por teléfono. Es una propuesta: mientras no se apruebe, los buscadores no la indexan.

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
- **Recetas de las pizzas:** `lib/datos.ts` y después `npm run hornear`, que vuelve a armar las fotos del menú. Una prueba avisa si se olvida
- **Fotos:** `public/fotos`; las del menú, `public/pizza` y `lib/fotos.ts`
- **Festivos que marca el calendario del panel:** `lib/festivos.ts`
- **Textos de la página:** `components/Portada.tsx` y `app/page.tsx`; sus estilos, `app/inicio.css`
- **Aviso de privacidad:** `app/privacidad/page.tsx`
- **Días que abren o cierran fuera de lo normal, servicio a domicilio, costo del envío, tiempo de preparación, formas de pago, cuántas mesas hay, pausar pedidos:** en el panel, sin tocar código

## El panel de la pizzería

Está en `/panel`. Se entra con una sola contraseña, desde los equipos que hagan falta.

**Dar acceso.** `npm run panel:enlace` crea un enlace de un solo uso, válido por 7 días, para que la pizzería ponga su contraseña. Sirve también si la olvidan: al usarlo se cierran las demás sesiones. Necesita la CLI de Vercel con acceso al proyecto. Para la base local, `npm run panel:enlace:local`.

Hasta que alguien crea la contraseña, la página no recibe pedidos en línea y solo invita a llamar.

**Cuándo se puede pedir.** Solo para el mismo día y solo si ese día abren: desde la medianoche hasta la hora de cerrar. En un día cerrado no se recibe nada, ni siquiera para otra fecha. En «Ajustes» hay un calendario para bloquear un día, abrir uno en el que normalmente cierran o cambiarle las horas; la página lo anuncia junto al horario dos semanas antes. Los festivos salen por su nombre debajo de cada mes; los puentes, la Semana Santa y las elecciones se calculan solos cada año. Si caen en un día que abren, llevan un «?» hasta que alguien contesta si van a abrir; si nadie contesta, ese día se reciben pedidos como siempre y la página pide llamar antes de venir. Una respuesta se deshace con «Todavía no sabemos». La regla está en `lib/tienda.ts`.

**Registrar lo que no llegó por la página.** En «Nuevo pedido» se tocan los productos y el botón de abajo; el nombre, el teléfono y lo demás son opcionales. Entra directo a preparación, sin timbre. También se puede apartar para otro día en que abran o apuntar como ya entregado, para que la venta cuente en el historial. Funciona aunque la página esté cerrada o en pausa. Lo que no está en el menú va en «Otra cosa», con su precio. Un pedido registrado aquí se puede corregir mientras no salga; el que mandó un cliente, no, porque ya vio su total.

**Las mesas.** En «Mesas» hay un cuadro por cada una; la primera vez pregunta cuántas son. Al tocar una se apunta lo que piden, y se puede volver a tocar las veces que haga falta: a la cocina le llega solo lo nuevo y, si son puras bebidas, se suman a la cuenta sin pasar por ahí. «Cobrar» suma todo, dice cuánto dar de cambio y deja la mesa libre; un cobro por error se deshace ahí mismo o después, desde el historial. Un pedido se corrige, se quita o se pasa a otra mesa mientras no paguen, y si la otra está ocupada se juntan las cuentas. Quien pidió en la página para comer ahí se sienta con «Poner en una mesa». Una cuenta que nadie cobra se queda abierta: no se cierra sola. No divide la cuenta, no hace facturas y necesita internet para apuntar y cobrar.

**En una tablet.** El panel está hecho para vivir en una, acostada o parada. Conviene agregarlo a la pantalla de inicio desde Chrome o Safari, dejarla conectada a la corriente y con volumen. Mientras estén abiertos no se apaga la pantalla. Después de abrirlo hay que tocarlo una vez para que el timbre pueda sonar. Cuando se publica una versión nueva, el panel lo avisa con un botón para actualizar.

**El recorrido de un pedido** está en `lib/estados.ts`:

```
nuevo → en preparación → listo → en camino → entregado
      → aceptado, si es para más tarde → en preparación …
```

«En camino» solo existe a domicilio. El cliente puede cancelar mientras no se esté preparando; la pizzería, en cualquier momento y con un motivo que el cliente lee.

**Cómo se entera la pizzería.** Con el panel abierto suena un timbre al llegar cada pedido y otra vez cada minuto hasta que contestan. Con el panel cerrado llega una notificación del sistema, que se repite a los 2 y a los 4 minutos si nadie contesta. En iPhone y iPad las notificaciones solo funcionan si antes se agrega el panel a la pantalla de inicio.

## Cómo está hecho

- La portada (`components/Portada.tsx`) se mueve al bajar: la luna es su Champironi con luz de noche, se acerca, toma color y se parte. Lo hace el navegador con puro CSS; a los que no saben, `components/Avance.tsx` les va diciendo cuánto se ha bajado. Con el movimiento reducido, o sin JavaScript, son dos partes fijas. Las demás secciones solo se animan en los navegadores que lo hacen solos.
- Las once fotos del menú y las de «Arma la tuya» son montajes: `npm run hornear` acomoda sobre la masa los ingredientes de `scripts/horno`. Para usar la foto real de una pizza, se cambia en `lib/fotos.ts`.
- La base de datos es Postgres. Los cambios a su estructura van en `bd/`, en archivos numerados que se aplican solos antes de cada `dev` y de cada `build`. Un archivo ya publicado no se edita: se agrega otro.
- Los precios, el horario y los datos se revisan con las mismas reglas en el navegador y en el servidor (`lib/solicitud.ts`). El servidor es el que manda. Escribir un precio a mano solo se puede desde el panel, con la sesión abierta.
- La cuenta de una mesa no es una tabla aparte: cada cosa que piden es un pedido normal con su número de mesa, y la cuenta son los que faltan de cobrar (`lib/mesas.ts`). Al cobrar se manda el total que se veía en pantalla; si otro equipo agregó algo mientras tanto, no se cobra y se enseña la cuenta nueva.
- Reintentar no duplica un pedido: cada uno lleva su propio número de intento. Si se pierde la conexión justo al registrarlo, el panel lo reconoce en cuanto regresa.
- El panel y la página del pedido preguntan cada pocos segundos si hay cambios. Fuera de horario y sin pedidos casi no preguntan, para que la base descanse.
- Las notificaciones usan el estándar Web Push, sin servicios de pago. Sus llaves se crean solas y viven en la base.
- Una tarea diaria (`schedules` en `vercel.json`) cierra los pedidos que quedaron abiertos y borra los datos personales a los 90 días.

## Publicar

Cada push a `main` publica la página en Vercel. La base de datos es `ragazza-db`, en Neon, conectada solo a producción: las vistas previas funcionan sin pedidos en línea. Las visitas se ven en la pestaña Analytics del proyecto.

## Origen del contenido

Logotipo, menú (enero de 2026), horario y fotos salen de lo que la pizzería publicó en su ficha de Google Maps. En la foto de la casa se quitó el cielo para poner la luna de la portada. Los ingredientes de los montajes están recortados de esas mismas fotos, menos el salami, la salchicha, la carne molida y la cebolla, que no salen en ninguna y se recrearon. El mapa usa datos de OpenStreetMap (ODbL).
