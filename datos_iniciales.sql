-- Configuración inicial del negocio.
-- Son valores de arranque: se cambian con un UPDATE, sin tocar el esquema.

INSERT INTO config (clave, valor) VALUES
  ('moneda',                  'CLP'),
  ('zona_horaria',            'America/Santiago'),
  ('duenio_nombre',           'Nico'),
  ('producto_nombre',         'tabaco'),
  ('precio_referencia_gramo', '2000'),
  ('stock_minimo_g',          '0'),
  ('alerta_stock',            '1'),
  ('apertura_desde',          '2026-11-19');

INSERT INTO _migraciones (version, nombre) VALUES (1, 'esquema inicial v1');
