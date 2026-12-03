-- Configuración inicial del negocio.
-- Son valores de arranque: se cambian con un UPDATE, sin tocar el esquema.

INSERT INTO config (clave, valor) VALUES
  ('moneda',                  'CLP'),
  ('zona_horaria',            'America/Santiago'),
  ('duenio_nombre',           ''),
  ('nombre_negocio',          ''),
  ('producto_nombre',         'tabaco'),
  ('precio_referencia_gramo', '2000'),
  ('stock_minimo_g',          '0'),
  ('alerta_stock',            '1'),
  ('apertura_desde',          '2026-11-19');

INSERT INTO cuentas (codigo, nombre, orden, es_negocio) VALUES
  ('empresa',  'Negocio',  1, 1),
  ('bolsillo', 'Bolsillo', 2, 0),
  ('ahorro',   'Ahorro',   3, 0);

INSERT INTO aperturas (id, fecha, estado, capital_aportado_clp, notas,
                       datos_faltantes, creada_en)
VALUES (1, '2026-11-19', 'pendiente', 0, 'Apertura inicial pendiente',
        '["bolsillo_clp","ahorro_clp","stock_gramos","stock_costo_clp"]',
        datetime('now'));

INSERT INTO apertura_saldos (cuenta, saldo_clp) VALUES
  ('empresa', 0), ('bolsillo', 0), ('ahorro', 0);

INSERT INTO apertura_stock (id, gramos, costo_total_clp) VALUES (1, 0, 0);

INSERT INTO _migraciones (version, nombre) VALUES (1, 'esquema inicial v1');
INSERT INTO _migraciones (version, nombre) VALUES (8, 'lotes y costo FIFO');
INSERT INTO _migraciones (version, nombre) VALUES (9, 'detalle de categoría de gasto');
INSERT INTO _migraciones (version, nombre) VALUES (10, 'detalle de categoría personal');
INSERT INTO _migraciones (version, nombre) VALUES (11, 'categorias');

INSERT INTO categorias (ambito, codigo, nombre, icono, orden) VALUES
  ('negocio',  'transporte', 'Transporte',    'transporte',    1),
  ('negocio',  'packaging',  'Packaging',     'bolsa',         2),
  ('negocio',  NULL,         'Herramientas',  'herramientas',  3),
  ('negocio',  NULL,         'Servicios',     'luz',           4),
  ('negocio',  NULL,         'Arriendo',      'casa',          5),
  ('negocio',  NULL,         'Publicidad',    'megafono',      6),
  ('personal', 'comida',     'Comida',        'comida',        1),
  ('personal', 'ocio',       'Ocio',          'ocio',          2),
  ('personal', 'salud',      'Salud',         'salud',         3),
  ('personal', 'ropa',       'Ropa',          'ropa',          4),
  ('personal', NULL,         'Hogar',         'casa',          5),
  ('personal', NULL,         'Cuentas',       'luz',           6);
