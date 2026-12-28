-- Días que no siguen el horario de siempre, como los festivos:
-- {"2026-12-31": "cerrado", "2027-01-04": {"abre": 14, "cierra": 22}}
alter table ajustes add column dias jsonb not null default '{}' check (jsonb_typeof(dias) = 'object');
