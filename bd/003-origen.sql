-- De dónde salió cada pedido: de la página o registrado por la pizzería en el panel.
alter table pedidos add column origen text not null default 'pagina' check (origen in ('pagina', 'panel'));
