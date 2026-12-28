-- Configuración del negocio: siempre hay exactamente una fila.
create table ajustes (
  unico          boolean primary key default true check (unico),
  modo           text not null default 'horario' check (modo in ('horario', 'abierto', 'pausa', 'cerrado')),
  modo_hasta     timestamptz,                                   -- null: hasta que lo cambien
  domicilio      boolean not null default true,
  envio          integer check (envio >= 0),                    -- null: se dice al aceptar el pedido
  minutos        integer not null default 30 check (minutos between 5 and 180),
  pagos          text[] not null default '{efectivo}' check (cardinality(pagos) > 0),
  clave          text,                                          -- null: nadie ha estrenado el panel
  vapid_publica  text,
  vapid_privada  text
);
insert into ajustes default values;

create table sesiones (
  huella     text primary key,                                  -- sha256 del token; el token solo vive en la cookie
  equipo     text not null,
  creada_en  timestamptz not null default now(),
  vista_en   timestamptz not null default now(),
  vence_en   timestamptz not null
);

-- Enlaces de un solo uso para crear la contraseña del panel.
create table enlaces (
  huella     text primary key,
  creado_en  timestamptz not null default now(),
  vence_en   timestamptz not null,
  usado_en   timestamptz
);

create table pedidos (
  id              bigint generated always as identity (start with 101) primary key,
  codigo          text not null unique,                         -- va en la dirección que sigue el cliente
  intento         uuid not null unique,                         -- reintentar no duplica el pedido
  estado          text not null default 'nuevo'
                  check (estado in ('nuevo', 'aceptado', 'preparando', 'listo', 'en_camino', 'entregado', 'cancelado')),
  entrega         text not null check (entrega in ('llevar', 'aqui', 'domicilio')),
  nombre          text not null,
  telefono        text,
  direccion       text,
  referencias     text,
  latitud         double precision,
  longitud        double precision,
  renglones       jsonb not null,                               -- con los nombres y precios del momento
  nota            text,
  subtotal        integer not null check (subtotal > 0),
  envio           integer check (envio >= 0),                   -- null: por confirmar
  pago            text not null,
  paga_con        integer,
  para            timestamptz,                                  -- null: lo antes posible
  lista_a         timestamptz,                                  -- hora que se le prometió al cliente
  motivo          text,
  cancelado_por   text check (cancelado_por in ('negocio', 'cliente', 'sistema')),
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  aceptado_en     timestamptz,
  listo_en        timestamptz,
  en_camino_en    timestamptz,
  terminado_en    timestamptz
);
create index pedidos_activos on pedidos (creado_en) where estado not in ('entregado', 'cancelado');
create index pedidos_por_fecha on pedidos (creado_en);

-- Equipos que reciben notificaciones: los del panel (sesion) o el de un cliente (pedido).
create table avisos (
  id         bigint generated always as identity primary key,
  destino    text not null,
  p256dh     text not null,
  auth       text not null,
  sesion     text references sesiones (huella) on delete cascade,
  pedido     bigint references pedidos (id) on delete cascade,
  -- El servicio del navegador dijo que esta dirección ya no existe. Se conserva para no volver a aceptarla.
  caduca     boolean not null default false,
  creado_en  timestamptz not null default now(),
  check ((sesion is null) <> (pedido is null))
);
create unique index avisos_panel on avisos (destino) where sesion is not null;
create unique index avisos_cliente on avisos (destino, pedido) where pedido is not null;

-- Freno contra abuso. Se guarda la huella de quien intenta, no su dirección IP, y se borra en un día.
create table intentos (
  clave   text not null,
  pedido  bigint references pedidos (id) on delete cascade,     -- al aceptarlo, el intento deja de contar
  en      timestamptz not null default now()
);
create index intentos_por_clave on intentos (clave, en);
create index intentos_por_pedido on intentos (pedido) where pedido is not null;
