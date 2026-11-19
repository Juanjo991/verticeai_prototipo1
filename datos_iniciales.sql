-- Configuración inicial del negocio.
-- Son valores de arranque: se cambian con un UPDATE, sin tocar el esquema.

INSERT INTO config (clave, valor) VALUES
  ('moneda',                  'CLP'),
  ('zona_horaria',            'America/Santiago'),
  ('iva_pct',                 '0'),
  ('producto_nombre',         'chocolate'),
  ('precio_referencia_gramo', '2000'),
  ('stock_minimo_g',          '0'),
  ('alerta_stock',            '1');

INSERT INTO _migraciones (version, nombre) VALUES (1, 'esquema inicial v1');
