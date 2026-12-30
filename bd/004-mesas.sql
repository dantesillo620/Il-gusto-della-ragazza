-- Quienes comen ahí van pidiendo y pagan al final. Cada cosa que piden es un pedido aparte, para que la cocina vea
-- solo lo nuevo; la cuenta de una mesa son todos sus pedidos sin cobrar.
alter table ajustes add column mesas integer not null default 0 check (mesas between 0 and 60);  -- 0: nadie ha dicho cuántas hay

alter table pedidos
  add column mesa        integer check (mesa between 1 and 60),
  add column cobrado_en  timestamptz,                             -- solo importa en los de una mesa; null: todavía deben
  add constraint mesa_solo_aqui check (mesa is null or entrega = 'aqui');
create index pedidos_por_cobrar on pedidos (mesa) where mesa is not null and cobrado_en is null and estado <> 'cancelado';
