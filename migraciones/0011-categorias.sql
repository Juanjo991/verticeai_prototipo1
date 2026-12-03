-- ------------------------------------------------------------
-- categorias — las opciones de gasto que ve el dueño. Con codigo son las que
-- la base conoce; sin codigo se guardan como 'otro' con su nombre.
-- ------------------------------------------------------------
CREATE TABLE categorias (
  id        INTEGER PRIMARY KEY,
  ambito    TEXT NOT NULL CHECK (ambito IN ('negocio', 'personal')),
  codigo    TEXT,
  nombre    TEXT NOT NULL CHECK (length(nombre) BETWEEN 1 AND 40),
  icono     TEXT NOT NULL,
  orden     INTEGER NOT NULL DEFAULT 100,
  archivada INTEGER NOT NULL DEFAULT 0 CHECK (archivada IN (0, 1))
);
CREATE UNIQUE INDEX ux_categorias_nombre
  ON categorias (ambito, nombre COLLATE NOCASE);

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

INSERT OR IGNORE INTO config (clave, valor) VALUES ('nombre_negocio', '');
