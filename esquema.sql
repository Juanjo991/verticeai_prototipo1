-- ============================================================
-- VÉRTICE — Prototipo 1
-- Tabaco a granel, negocio informal.
--
-- 17 tablas. Cada una responde una pregunta que el dueño
-- puede hacer en voz alta.
--
-- Reglas que la base impone sola:
--   · una venta confirmada no se edita
--   · un pago no supera el total de su venta
--   · el stock es una suma, nunca una columna
--   · el costo de cada venta se congela al confirmarla
--   · nada se borra: se anula
-- ============================================================

PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;

-- ------------------------------------------------------------
-- config — el cajón de los ajustes
-- ------------------------------------------------------------
CREATE TABLE config (
  clave TEXT PRIMARY KEY,
  valor TEXT NOT NULL
);

CREATE TABLE _migraciones (
  version    INTEGER PRIMARY KEY,
  nombre     TEXT NOT NULL,
  aplicada_en TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Idempotencia de la API: la misma clave y el mismo cuerpo no duplican.
CREATE TABLE operaciones_idempotentes (
  clave          TEXT PRIMARY KEY,
  endpoint       TEXT NOT NULL,
  huella         TEXT NOT NULL,
  estado_http    INTEGER NOT NULL,
  respuesta_json TEXT NOT NULL,
  creada_en      TEXT NOT NULL,
  expira_en      TEXT
);

-- ------------------------------------------------------------
-- cuentas — las tres billeteras del dueño
-- Empresa es el negocio; bolsillo y ahorro son personales.
-- Los saldos no se guardan: se derivan de movimientos.
-- ------------------------------------------------------------
CREATE TABLE cuentas (
  codigo     TEXT PRIMARY KEY CHECK (codigo IN ('empresa', 'bolsillo', 'ahorro')),
  nombre     TEXT NOT NULL,
  orden      INTEGER NOT NULL UNIQUE,
  es_negocio INTEGER NOT NULL CHECK (es_negocio IN (0, 1))
);

-- ------------------------------------------------------------
-- transferencias — mover plata entre cuentas, no crearla
-- Una transferencia no cambia la ganancia ni la riqueza total.
-- ------------------------------------------------------------
CREATE TABLE transferencias (
  id               INTEGER PRIMARY KEY,
  fecha            TEXT NOT NULL,
  desde            TEXT NOT NULL REFERENCES cuentas(codigo),
  hacia            TEXT NOT NULL REFERENCES cuentas(codigo),
  monto_clp        INTEGER NOT NULL CHECK (monto_clp > 0),
  motivo           TEXT NOT NULL CHECK (trim(motivo) <> ''),
  nota             TEXT,
  origen           TEXT NOT NULL DEFAULT 'app'
                   CHECK (origen IN ('app', 'migracion')),
  origen_id        INTEGER,
  anulada_en       TEXT,
  motivo_anulacion TEXT,
  creado_en        TEXT NOT NULL,
  CHECK (desde <> hacia),
  CHECK (
    (desde = 'empresa' AND hacia = 'bolsillo'
      AND motivo IN ('retiro_ganancia', 'devolucion_inversion', 'otro_retiro'))
    OR (desde = 'bolsillo' AND hacia = 'empresa' AND motivo = 'inversion')
    OR (desde = 'bolsillo' AND hacia = 'ahorro' AND motivo = 'ahorro')
    OR (desde = 'ahorro' AND hacia = 'bolsillo' AND motivo = 'desahorro')
    OR (desde = 'empresa' AND hacia = 'ahorro' AND motivo = 'ahorro')
    OR (desde = 'ahorro' AND hacia = 'empresa' AND motivo = 'inversion')
  ),
  CHECK (anulada_en IS NULL OR
         (motivo_anulacion IS NOT NULL AND trim(motivo_anulacion) <> '')),
  UNIQUE (origen, origen_id)
);

CREATE INDEX ix_transferencias_fecha ON transferencias(fecha);
CREATE INDEX ix_transferencias_desde ON transferencias(desde, fecha);
CREATE INDEX ix_transferencias_hacia ON transferencias(hacia, fecha);

-- ------------------------------------------------------------
-- apertura — con qué arranca el negocio y el dueño
-- Se carga una vez; mientras esté pendiente, el cuadre se avisa.
-- ------------------------------------------------------------
CREATE TABLE aperturas (
  id                   INTEGER PRIMARY KEY CHECK (id = 1),
  fecha                TEXT NOT NULL,
  estado               TEXT NOT NULL DEFAULT 'pendiente'
                       CHECK (estado IN ('pendiente', 'confirmada')),
  capital_aportado_clp INTEGER NOT NULL DEFAULT 0 CHECK (capital_aportado_clp >= 0),
  notas                TEXT,
  datos_faltantes      TEXT,
  creada_en            TEXT NOT NULL,
  confirmada_en        TEXT,
  CHECK (estado = 'pendiente' OR confirmada_en IS NOT NULL)
);

CREATE TABLE apertura_saldos (
  cuenta    TEXT PRIMARY KEY REFERENCES cuentas(codigo),
  saldo_clp INTEGER NOT NULL CHECK (saldo_clp >= 0)
);

CREATE TABLE apertura_stock (
  id              INTEGER PRIMARY KEY CHECK (id = 1),
  gramos          INTEGER NOT NULL CHECK (gramos >= 0),
  costo_total_clp INTEGER NOT NULL CHECK (costo_total_clp >= 0)
);

-- ------------------------------------------------------------
-- personas — ¿quién me compró y de dónde salió?
--
-- `alias` es el identificador visible: nombre, apodo o como
-- aparece en WhatsApp. `alias_normalizado` es para buscar y
-- comparar sin depender de tildes ni mayúsculas.
-- ------------------------------------------------------------
CREATE TABLE personas (
  id                INTEGER PRIMARY KEY,
  alias             TEXT NOT NULL,
  alias_normalizado TEXT NOT NULL,
  origen            TEXT CHECK (origen IN ('universidad', 'amigo', 'otro')),
  contacto          TEXT,
  notas             TEXT,
  eliminado_en      TEXT,
  creada_en         TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX ux_personas_alias
  ON personas(alias_normalizado)
  WHERE eliminado_en IS NULL;

-- ------------------------------------------------------------
-- ventas — ¿qué vendí, cuándo y a cuánto?
--
-- `fecha` es la fecha real de la venta (la entrega efectiva).
-- `fecha_entrega` es la promesa del pedido; solo existe en
-- borradores.
-- ------------------------------------------------------------
CREATE TABLE ventas (
  id               INTEGER PRIMARY KEY,
  persona_id       INTEGER REFERENCES personas(id),
  fecha            TEXT NOT NULL,
  fecha_entrega    TEXT,
  gramos           INTEGER NOT NULL CHECK (gramos > 0),
  monto_clp        INTEGER NOT NULL CHECK (monto_clp >= 0),
  costo_total_clp  INTEGER NOT NULL CHECK (costo_total_clp >= 0),
  forma_pago       TEXT CHECK (forma_pago IN ('efectivo', 'transferencia', 'fiado')),
  estado           TEXT NOT NULL DEFAULT 'confirmada'
                   CHECK (estado IN ('borrador', 'confirmada', 'anulada')),
  numero_mes       INTEGER,
  motivo_anulacion TEXT,
  creada_en        TEXT NOT NULL DEFAULT (datetime('now')),
  actualizada_en   TEXT
);

CREATE INDEX ix_ventas_persona ON ventas(persona_id, fecha);
CREATE INDEX ix_ventas_fecha   ON ventas(fecha);
CREATE INDEX ix_ventas_entrega ON ventas(fecha_entrega) WHERE estado = 'borrador';
CREATE UNIQUE INDEX ux_ventas_numero_mes
  ON ventas(substr(fecha, 1, 7), numero_mes)
  WHERE numero_mes IS NOT NULL;

-- ------------------------------------------------------------
-- pagos — ¿me pagó o quedó debiendo?
-- Un pago anulado es una devolución: la fila queda, pero no
-- cuenta en la caja ni en la deuda.
-- ------------------------------------------------------------
CREATE TABLE pagos (
  id               INTEGER PRIMARY KEY,
  venta_id         INTEGER NOT NULL REFERENCES ventas(id),
  fecha            TEXT NOT NULL,
  monto_clp        INTEGER NOT NULL CHECK (monto_clp > 0),
  medio            TEXT CHECK (medio IN ('efectivo', 'transferencia')),
  anulada_en       TEXT,
  motivo_anulacion TEXT,
  creado_en        TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX ix_pagos_venta ON pagos(venta_id);

-- ------------------------------------------------------------
-- compras — ¿qué compré y a cuánto?
-- Entra stock y sale plata. No es un gasto.
-- ------------------------------------------------------------
CREATE TABLE compras (
  id               INTEGER PRIMARY KEY,
  fecha            TEXT NOT NULL,
  gramos           INTEGER NOT NULL CHECK (gramos > 0),
  monto_clp        INTEGER NOT NULL CHECK (monto_clp > 0),
  proveedor        TEXT,
  nota             TEXT,
  anulada_en       TEXT,
  motivo_anulacion TEXT,
  creado_en        TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ------------------------------------------------------------
-- gastos — ¿en qué se va la plata del negocio?
-- Transporte, packaging y otro. No incluye mercadería.
-- ------------------------------------------------------------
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

CREATE TABLE gastos (
  id               INTEGER PRIMARY KEY,
  fecha            TEXT NOT NULL,
  categoria        TEXT NOT NULL CHECK (categoria IN ('transporte', 'packaging', 'otro')),
  categoria_detalle TEXT,
  monto_clp        INTEGER NOT NULL CHECK (monto_clp > 0),
  nota             TEXT,
  anulada_en       TEXT,
  motivo_anulacion TEXT,
  creado_en        TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ------------------------------------------------------------
-- gastos_personales — ¿en qué se me va la plata a mí?
-- ------------------------------------------------------------
CREATE TABLE gastos_personales (
  id               INTEGER PRIMARY KEY,
  fecha            TEXT NOT NULL,
  categoria        TEXT NOT NULL CHECK (categoria IN
                   ('comida', 'transporte', 'ocio', 'salud', 'ropa', 'otro')),
  categoria_detalle TEXT,
  monto_clp        INTEGER NOT NULL CHECK (monto_clp > 0),
  nota             TEXT,
  anulada_en       TEXT,
  motivo_anulacion TEXT,
  creado_en        TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ------------------------------------------------------------
-- ingresos — plata que entra y no viene de una venta.
-- ------------------------------------------------------------
CREATE TABLE ingresos (
  id               INTEGER PRIMARY KEY,
  fecha            TEXT NOT NULL,
  tipo             TEXT NOT NULL CHECK (tipo IN ('trabajo', 'regalo', 'otro')),
  categoria_detalle TEXT,
  monto_clp        INTEGER NOT NULL CHECK (monto_clp > 0),
  nota             TEXT,
  anulada_en       TEXT,
  motivo_anulacion TEXT,
  creado_en        TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ------------------------------------------------------------
-- ajustes — ¿por qué no cuadra el stock?
-- Faltantes (consumo, regalo, pérdida) y sobrantes.
-- `costo_total_clp` es la foto del costo de lo que salió sin
-- venta. Se muestra aparte; no resta la ganancia (ADR-0010).
-- ------------------------------------------------------------
CREATE TABLE ajustes (
  id               INTEGER PRIMARY KEY,
  fecha            TEXT NOT NULL,
  tipo             TEXT NOT NULL CHECK (tipo IN ('faltante', 'sobrante')),
  gramos           INTEGER NOT NULL CHECK (gramos > 0),
  costo_total_clp  INTEGER NOT NULL DEFAULT 0 CHECK (costo_total_clp >= 0),
  motivo           TEXT,
  anulada_en       TEXT,
  motivo_anulacion TEXT,
  creado_en        TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ------------------------------------------------------------
-- lotes — cada compra es un lote con su propio costo
--
-- El costo de una venta sale de los gramos que consume de cada
-- lote, del más antiguo al más nuevo (FIFO). No hay promedio
-- para el margen: cada gramo vale lo que costó su compra.
--
-- `prioridad` ordena el consumo: apertura (0), compra (1) y
-- sobrante (2). El id desempata.
-- ------------------------------------------------------------
CREATE TABLE lotes (
  id              INTEGER PRIMARY KEY,
  origen          TEXT NOT NULL CHECK (origen IN (
                    'apertura', 'compra', 'sobrante', 'migracion',
                    'anulacion_venta', 'anulacion_compra',
                    'anulacion_faltante', 'anulacion_sobrante')),
  origen_id       INTEGER NOT NULL,
  fecha           TEXT NOT NULL,
  prioridad       INTEGER NOT NULL CHECK (prioridad IN (0, 1, 2)),
  gramos          INTEGER NOT NULL CHECK (
                    gramos >= 0 OR origen IN (
                      'migracion', 'anulacion_compra', 'anulacion_sobrante')),
  costo_total_clp INTEGER NOT NULL CHECK (
                    costo_total_clp >= 0 OR origen IN (
                      'migracion', 'anulacion_compra', 'anulacion_sobrante')),
  creado_en       TEXT NOT NULL,
  UNIQUE (origen, origen_id)
);

CREATE INDEX ix_lotes_fecha ON lotes(fecha, prioridad, id);

-- Qué gramos de qué lote consumió cada venta o ajuste.
-- Las ventas anuladas y los ajustes anulados dejan de contar
-- sin borrar la fila: el consumo queda como historia.
CREATE TABLE consumos_lote (
  id          INTEGER PRIMARY KEY,
  lote_id     INTEGER NOT NULL REFERENCES lotes(id),
  venta_id    INTEGER REFERENCES ventas(id),
  ajuste_id   INTEGER REFERENCES ajustes(id),
  gramos      INTEGER NOT NULL CHECK (gramos > 0),
  costo_clp   INTEGER NOT NULL CHECK (costo_clp >= 0),
  creado_en   TEXT NOT NULL,
  CHECK ((venta_id IS NOT NULL) <> (ajuste_id IS NOT NULL))
);

CREATE INDEX ix_consumos_lote_lote ON consumos_lote(lote_id);
CREATE INDEX ix_consumos_lote_venta ON consumos_lote(venta_id);
CREATE INDEX ix_consumos_lote_ajuste ON consumos_lote(ajuste_id);

-- ------------------------------------------------------------
-- distribuciones — ¿qué hice con la ganancia?
-- Solo lo que sale del negocio: retiro y ahorro.
-- ------------------------------------------------------------
CREATE TABLE distribuciones (
  id               INTEGER PRIMARY KEY,
  fecha            TEXT NOT NULL,
  tipo             TEXT NOT NULL CHECK (tipo IN ('retiro', 'ahorro')),
  monto_clp        INTEGER NOT NULL CHECK (monto_clp > 0),
  nota             TEXT,
  anulada_en       TEXT,
  motivo_anulacion TEXT,
  creado_en        TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TRIGGERS
-- ============================================================

CREATE TRIGGER trg_venta_inmutable
BEFORE UPDATE ON ventas
WHEN NOT (
  NEW.id IS OLD.id
  AND NEW.creada_en IS OLD.creada_en
  AND (
    OLD.estado = 'borrador'
    OR (
      OLD.estado = 'confirmada' AND NEW.estado = 'anulada'
      AND NEW.motivo_anulacion IS NOT NULL
      AND trim(NEW.motivo_anulacion) <> ''
      AND NEW.persona_id IS OLD.persona_id
      AND NEW.fecha IS OLD.fecha
      AND NEW.fecha_entrega IS OLD.fecha_entrega
      AND NEW.gramos IS OLD.gramos
      AND NEW.monto_clp IS OLD.monto_clp
      AND NEW.costo_total_clp IS OLD.costo_total_clp
      AND NEW.forma_pago IS OLD.forma_pago
      AND NEW.numero_mes IS OLD.numero_mes
    )
  )
)
BEGIN
  SELECT RAISE(ABORT,
    'Una venta confirmada no se edita: se anula con motivo y se registra de nuevo');
END;

CREATE TRIGGER trg_venta_no_vuelve
BEFORE UPDATE OF estado ON ventas
WHEN OLD.estado = 'confirmada' AND NEW.estado = 'borrador'
BEGIN
  SELECT RAISE(ABORT, 'Una venta confirmada no vuelve a borrador');
END;

CREATE TRIGGER trg_venta_anulada_final
BEFORE UPDATE OF estado ON ventas
WHEN OLD.estado = 'anulada' AND NEW.estado <> 'anulada'
BEGIN
  SELECT RAISE(ABORT, 'Una venta anulada no se reabre');
END;

CREATE TRIGGER trg_venta_no_borrar
BEFORE DELETE ON ventas
BEGIN
  SELECT RAISE(ABORT, 'Las ventas no se borran: se anulan');
END;

CREATE TRIGGER trg_pago_no_borrar
BEFORE DELETE ON pagos
BEGIN
  SELECT RAISE(ABORT, 'Los pagos no se borran: se anulan');
END;

CREATE TRIGGER trg_pago_valido
BEFORE INSERT ON pagos
BEGIN
  SELECT RAISE(ABORT, 'La venta no está confirmada')
  WHERE (SELECT estado FROM ventas WHERE id = NEW.venta_id) <> 'confirmada';

  SELECT RAISE(ABORT, 'Los pagos superan el total de la venta')
  WHERE (SELECT COALESCE(SUM(monto_clp), 0) FROM pagos
         WHERE venta_id = NEW.venta_id AND anulada_en IS NULL)
        + NEW.monto_clp
        > (SELECT monto_clp FROM ventas WHERE id = NEW.venta_id);
END;

-- Al anular una venta, sus pagos se anulan con ella.
CREATE TRIGGER trg_anular_pagos
AFTER UPDATE OF estado ON ventas
WHEN NEW.estado = 'anulada' AND OLD.estado <> 'anulada'
BEGIN
  UPDATE pagos
     SET anulada_en = COALESCE(NEW.actualizada_en, datetime('now')),
         motivo_anulacion = NEW.motivo_anulacion
   WHERE venta_id = NEW.id AND anulada_en IS NULL;
END;

-- ------------------------------------------------------------
-- Constitución de los movimientos de plata (ADR-0007 y 0012):
-- solo pueden nacer y anularse. Nunca editarse, resucitarse
-- ni borrarse, sin importar qué programa escriba en la base.
-- La única UPDATE permitida es poner anulada_en y su motivo.
-- ------------------------------------------------------------

CREATE TRIGGER trg_pago_inmutable
BEFORE UPDATE ON pagos
WHEN NOT (
  OLD.anulada_en IS NULL AND NEW.anulada_en IS NOT NULL
  AND NEW.motivo_anulacion IS NOT NULL AND trim(NEW.motivo_anulacion) <> ''
  AND NEW.id IS OLD.id
  AND NEW.venta_id IS OLD.venta_id AND NEW.fecha IS OLD.fecha
  AND NEW.monto_clp IS OLD.monto_clp AND NEW.medio IS OLD.medio
  AND NEW.creado_en IS OLD.creado_en
)
BEGIN
  SELECT RAISE(ABORT, 'Un pago no se edita ni se resucita: solo se anula');
END;

CREATE TRIGGER trg_compra_inmutable
BEFORE UPDATE ON compras
WHEN NOT (
  OLD.anulada_en IS NULL AND NEW.anulada_en IS NOT NULL
  AND NEW.motivo_anulacion IS NOT NULL AND trim(NEW.motivo_anulacion) <> ''
  AND NEW.id IS OLD.id
  AND NEW.fecha IS OLD.fecha AND NEW.gramos IS OLD.gramos
  AND NEW.monto_clp IS OLD.monto_clp AND NEW.proveedor IS OLD.proveedor
  AND NEW.nota IS OLD.nota AND NEW.creado_en IS OLD.creado_en
)
BEGIN
  SELECT RAISE(ABORT, 'Una compra no se edita: se anula y se registra de nuevo');
END;

CREATE TRIGGER trg_gasto_inmutable
BEFORE UPDATE ON gastos
WHEN NOT (
  OLD.anulada_en IS NULL AND NEW.anulada_en IS NOT NULL
  AND NEW.motivo_anulacion IS NOT NULL AND trim(NEW.motivo_anulacion) <> ''
  AND NEW.id IS OLD.id
  AND NEW.fecha IS OLD.fecha AND NEW.categoria IS OLD.categoria
  AND NEW.monto_clp IS OLD.monto_clp AND NEW.nota IS OLD.nota
  AND NEW.creado_en IS OLD.creado_en
)
BEGIN
  SELECT RAISE(ABORT, 'Un gasto no se edita: se anula y se registra de nuevo');
END;

CREATE TRIGGER trg_gasto_personal_inmutable
BEFORE UPDATE ON gastos_personales
WHEN NOT (
  OLD.anulada_en IS NULL AND NEW.anulada_en IS NOT NULL
  AND NEW.motivo_anulacion IS NOT NULL AND trim(NEW.motivo_anulacion) <> ''
  AND NEW.id IS OLD.id
  AND NEW.fecha IS OLD.fecha AND NEW.categoria IS OLD.categoria
  AND NEW.monto_clp IS OLD.monto_clp AND NEW.nota IS OLD.nota
  AND NEW.creado_en IS OLD.creado_en
)
BEGIN
  SELECT RAISE(ABORT, 'Un gasto personal no se edita: se anula y se registra de nuevo');
END;

CREATE TRIGGER trg_ingreso_inmutable
BEFORE UPDATE ON ingresos
WHEN NOT (
  OLD.anulada_en IS NULL AND NEW.anulada_en IS NOT NULL
  AND NEW.motivo_anulacion IS NOT NULL AND trim(NEW.motivo_anulacion) <> ''
  AND NEW.id IS OLD.id
  AND NEW.fecha IS OLD.fecha AND NEW.tipo IS OLD.tipo
  AND NEW.monto_clp IS OLD.monto_clp AND NEW.nota IS OLD.nota
  AND NEW.creado_en IS OLD.creado_en
)
BEGIN
  SELECT RAISE(ABORT, 'Un ingreso no se edita: se anula y se registra de nuevo');
END;

CREATE TRIGGER trg_ajuste_inmutable
BEFORE UPDATE ON ajustes
WHEN NOT (
  OLD.anulada_en IS NULL AND NEW.anulada_en IS NOT NULL
  AND NEW.motivo_anulacion IS NOT NULL AND trim(NEW.motivo_anulacion) <> ''
  AND NEW.id IS OLD.id
  AND NEW.fecha IS OLD.fecha AND NEW.tipo IS OLD.tipo
  AND NEW.gramos IS OLD.gramos AND NEW.costo_total_clp IS OLD.costo_total_clp
  AND NEW.motivo IS OLD.motivo AND NEW.creado_en IS OLD.creado_en
)
BEGIN
  SELECT RAISE(ABORT, 'Un ajuste no se edita: se anula y se registra de nuevo');
END;

CREATE TRIGGER trg_distribucion_inmutable
BEFORE UPDATE ON distribuciones
WHEN NOT (
  OLD.anulada_en IS NULL AND NEW.anulada_en IS NOT NULL
  AND NEW.motivo_anulacion IS NOT NULL AND trim(NEW.motivo_anulacion) <> ''
  AND NEW.id IS OLD.id
  AND NEW.fecha IS OLD.fecha AND NEW.tipo IS OLD.tipo
  AND NEW.monto_clp IS OLD.monto_clp AND NEW.nota IS OLD.nota
  AND NEW.creado_en IS OLD.creado_en
)
BEGIN
  SELECT RAISE(ABORT, 'Una distribución no se edita: se anula y se registra de nuevo');
END;

CREATE TRIGGER trg_compra_no_borrar
BEFORE DELETE ON compras
BEGIN
  SELECT RAISE(ABORT, 'Las compras no se borran: se anulan');
END;

CREATE TRIGGER trg_gasto_no_borrar
BEFORE DELETE ON gastos
BEGIN
  SELECT RAISE(ABORT, 'Los gastos no se borran: se anulan');
END;

CREATE TRIGGER trg_gasto_personal_no_borrar
BEFORE DELETE ON gastos_personales
BEGIN
  SELECT RAISE(ABORT, 'Los gastos personales no se borran: se anulan');
END;

CREATE TRIGGER trg_ingreso_no_borrar
BEFORE DELETE ON ingresos
BEGIN
  SELECT RAISE(ABORT, 'Los ingresos no se borran: se anulan');
END;

CREATE TRIGGER trg_ajuste_no_borrar
BEFORE DELETE ON ajustes
BEGIN
  SELECT RAISE(ABORT, 'Los ajustes no se borran: se anulan');
END;

CREATE TRIGGER trg_distribucion_no_borrar
BEFORE DELETE ON distribuciones
BEGIN
  SELECT RAISE(ABORT, 'Las distribuciones no se borran: se anulan');
END;

-- Transferencias: solo nacen o se anulan, nunca se editan ni se borran.
CREATE TRIGGER trg_transferencia_inmutable
BEFORE UPDATE ON transferencias
WHEN NOT (
  OLD.anulada_en IS NULL AND NEW.anulada_en IS NOT NULL
  AND NEW.motivo_anulacion IS NOT NULL AND trim(NEW.motivo_anulacion) <> ''
  AND NEW.id IS OLD.id
  AND NEW.fecha IS OLD.fecha AND NEW.desde IS OLD.desde
  AND NEW.hacia IS OLD.hacia AND NEW.monto_clp IS OLD.monto_clp
  AND NEW.motivo IS OLD.motivo AND NEW.nota IS OLD.nota
  AND NEW.origen IS OLD.origen AND NEW.origen_id IS OLD.origen_id
  AND NEW.creado_en IS OLD.creado_en
)
BEGIN
  SELECT RAISE(ABORT, 'Una transferencia no se edita: se anula con motivo');
END;

CREATE TRIGGER trg_transferencia_no_borrar
BEFORE DELETE ON transferencias
BEGIN
  SELECT RAISE(ABORT, 'Las transferencias no se borran: se anulan');
END;

-- La tabla vieja de distribuciones queda congelada como archivo histórico.
CREATE TRIGGER trg_distribucion_congelada_insert
BEFORE INSERT ON distribuciones
BEGIN
  SELECT RAISE(ABORT, 'distribuciones quedó congelada: usa transferencias');
END;

CREATE TRIGGER trg_distribucion_congelada_update
BEFORE UPDATE ON distribuciones
BEGIN
  SELECT RAISE(ABORT, 'distribuciones quedó congelada: usa transferencias');
END;

-- ============================================================
-- VISTAS
-- ============================================================

-- Gramos y costo que quedan en cada lote. Un consumo cuenta solo si su
-- venta está confirmada o si su ajuste no está anulado. Si la compra o el
-- sobrante que creó el lote está anulado, el lote no aporta stock: solo
-- resta lo que ya se consumió (así una anulación tardía deja el stock
-- negativo en vez de inventar gramos).
CREATE VIEW v_lotes_restantes AS
WITH consumido AS (
  SELECT c.lote_id,
         SUM(c.gramos) AS gramos,
         SUM(c.costo_clp) AS costo
  FROM consumos_lote c
  WHERE (c.venta_id IS NOT NULL
         AND EXISTS (SELECT 1 FROM ventas v
                     WHERE v.id = c.venta_id AND v.estado = 'confirmada'))
     OR (c.ajuste_id IS NOT NULL
         AND EXISTS (SELECT 1 FROM ajustes a
                     WHERE a.id = c.ajuste_id AND a.anulada_en IS NULL))
  GROUP BY c.lote_id
)
SELECT l.id, l.origen, l.origen_id, l.fecha, l.prioridad,
       l.gramos AS gramos_iniciales,
       l.costo_total_clp AS costo_inicial_clp,
       CASE
         WHEN (l.origen = 'compra'
               AND EXISTS (SELECT 1 FROM compras co
                           WHERE co.id = l.origen_id AND co.anulada_en IS NOT NULL))
           OR (l.origen = 'sobrante'
               AND EXISTS (SELECT 1 FROM ajustes a
                           WHERE a.id = l.origen_id AND a.anulada_en IS NOT NULL))
         THEN -COALESCE(c.gramos, 0)
         ELSE l.gramos - COALESCE(c.gramos, 0)
       END AS gramos_restantes,
       CASE
         WHEN (l.origen = 'compra'
               AND EXISTS (SELECT 1 FROM compras co
                           WHERE co.id = l.origen_id AND co.anulada_en IS NOT NULL))
           OR (l.origen = 'sobrante'
               AND EXISTS (SELECT 1 FROM ajustes a
                           WHERE a.id = l.origen_id AND a.anulada_en IS NOT NULL))
         THEN -COALESCE(c.costo, 0)
         ELSE l.costo_total_clp - COALESCE(c.costo, 0)
       END AS costo_restante_clp
FROM lotes l
LEFT JOIN consumido c ON c.lote_id = l.id;

CREATE VIEW v_stock_actual AS
SELECT COALESCE(SUM(gramos_restantes), 0) AS gramos
FROM v_lotes_restantes;

-- Costo histórico remanente: la suma de lo que queda en cada lote.
-- Es el que usa el cuadre; no es un promedio.
CREATE VIEW v_stock_historico AS
SELECT COALESCE(SUM(costo_restante_clp), 0) AS costo_clp
FROM v_lotes_restantes;

-- Promedio solo para mostrar en pantalla. El margen de una venta NO usa
-- este número: usa el costo de los lotes que consume.
CREATE VIEW v_costo_promedio AS
SELECT CASE
  WHEN (SELECT gramos FROM v_stock_actual) > 0
  THEN CAST(ROUND(
    (SELECT costo_clp FROM v_stock_historico) * 1.0
    / (SELECT gramos FROM v_stock_actual)
  ) AS INTEGER)
  ELSE 0
END AS costo_gramo_clp;

CREATE VIEW v_stock_promedio AS
SELECT (SELECT gramos FROM v_stock_actual)
       * (SELECT costo_gramo_clp FROM v_costo_promedio) AS costo_clp;

CREATE VIEW v_ventas_mensuales AS
SELECT substr(fecha, 1, 7) AS periodo,
       COUNT(*)             AS ventas,
       SUM(gramos)          AS gramos,
       SUM(monto_clp)       AS monto,
       SUM(costo_total_clp) AS costo
FROM ventas
WHERE estado = 'confirmada'
GROUP BY periodo;

CREATE VIEW v_ganancia_mensual AS
WITH periodos AS (
  SELECT DISTINCT substr(fecha, 1, 7) AS periodo FROM ventas WHERE estado = 'confirmada'
  UNION SELECT DISTINCT substr(fecha, 1, 7) FROM gastos WHERE anulada_en IS NULL
  UNION SELECT DISTINCT substr(fecha, 1, 7) FROM ajustes WHERE anulada_en IS NULL
),
g AS (
  SELECT substr(fecha, 1, 7) AS periodo, SUM(monto_clp) AS gastos
  FROM gastos WHERE anulada_en IS NULL GROUP BY periodo
),
a AS (
  SELECT substr(fecha, 1, 7) AS periodo,
         SUM(CASE WHEN tipo = 'faltante' THEN costo_total_clp
                  ELSE -costo_total_clp END) AS merma
  FROM ajustes WHERE anulada_en IS NULL GROUP BY periodo
)
SELECT p.periodo,
       COALESCE(v.ventas, 0) AS ventas,
       COALESCE(v.gramos, 0) AS gramos,
       COALESCE(v.monto, 0)  AS monto,
       COALESCE(v.costo, 0)  AS costo,
       COALESCE(g.gastos, 0) AS gastos,
       COALESCE(a.merma, 0)  AS merma,
       COALESCE(v.monto, 0) - COALESCE(v.costo, 0)
         - COALESCE(g.gastos, 0) AS ganancia
FROM periodos p
LEFT JOIN v_ventas_mensuales v ON v.periodo = p.periodo
LEFT JOIN g ON g.periodo = p.periodo
LEFT JOIN a ON a.periodo = p.periodo;

CREATE VIEW v_caja_mensual AS
WITH periodos AS (
  SELECT DISTINCT substr(fecha, 1, 7) AS periodo FROM pagos WHERE anulada_en IS NULL
  UNION SELECT DISTINCT substr(fecha, 1, 7) FROM compras WHERE anulada_en IS NULL
  UNION SELECT DISTINCT substr(fecha, 1, 7) FROM gastos WHERE anulada_en IS NULL
  UNION SELECT DISTINCT substr(fecha, 1, 7) FROM transferencias WHERE anulada_en IS NULL
)
SELECT p.periodo, COALESCE(e.entradas, 0) AS entradas,
       COALESCE(c.compras, 0) AS compras,
       COALESCE(g.gastos, 0)  AS gastos,
       COALESCE(t.retiros, 0) AS retiros,
       COALESCE(t.ahorro, 0)  AS ahorro,
       COALESCE(t.inversiones, 0) AS inversiones,
       COALESCE(e.entradas, 0) + COALESCE(t.inversiones, 0)
         - COALESCE(c.compras, 0) - COALESCE(g.gastos, 0)
         - COALESCE(t.retiros, 0) - COALESCE(t.ahorro, 0) AS caja
FROM periodos p
LEFT JOIN (SELECT substr(fecha, 1, 7) AS periodo, SUM(monto_clp) AS entradas
           FROM pagos WHERE anulada_en IS NULL GROUP BY periodo) e ON e.periodo = p.periodo
LEFT JOIN (SELECT substr(fecha, 1, 7) AS periodo, SUM(monto_clp) AS compras
           FROM compras WHERE anulada_en IS NULL GROUP BY periodo) c ON c.periodo = p.periodo
LEFT JOIN (SELECT substr(fecha, 1, 7) AS periodo, SUM(monto_clp) AS gastos
           FROM gastos WHERE anulada_en IS NULL GROUP BY periodo) g ON g.periodo = p.periodo
LEFT JOIN (SELECT substr(fecha, 1, 7) AS periodo,
                  SUM(CASE WHEN desde = 'empresa' AND hacia = 'bolsillo'
                           THEN monto_clp ELSE 0 END) AS retiros,
                  SUM(CASE WHEN desde = 'empresa' AND hacia = 'ahorro'
                           THEN monto_clp ELSE 0 END) AS ahorro,
                  SUM(CASE WHEN desde IN ('bolsillo', 'ahorro') AND hacia = 'empresa'
                           THEN monto_clp ELSE 0 END) AS inversiones
           FROM transferencias WHERE anulada_en IS NULL GROUP BY periodo) t
  ON t.periodo = p.periodo;

CREATE VIEW v_por_cobrar AS
SELECT v.id AS venta_id, v.persona_id, v.fecha, p.alias, v.monto_clp,
       COALESCE(SUM(pa.monto_clp), 0) AS pagado,
       v.monto_clp - COALESCE(SUM(pa.monto_clp), 0) AS saldo
FROM ventas v
LEFT JOIN personas p ON p.id = v.persona_id
LEFT JOIN pagos pa ON pa.venta_id = v.id AND pa.anulada_en IS NULL
WHERE v.estado = 'confirmada'
GROUP BY v.id
HAVING saldo > 0;

CREATE VIEW v_resumen_cliente AS
SELECT p.id AS persona_id, p.alias, p.origen, p.contacto,
       COUNT(v.id) AS compras,
       COALESCE(SUM(v.monto_clp), 0) AS total_clp,
       COALESCE((SELECT SUM(pa.monto_clp)
                 FROM pagos pa
                 JOIN ventas v2 ON v2.id = pa.venta_id
                 WHERE v2.persona_id = p.id
                   AND v2.estado = 'confirmada'
                   AND pa.anulada_en IS NULL), 0) AS total_cobrado_clp,
       MIN(v.fecha) AS primera_compra,
       MAX(v.fecha) AS ultima_compra,
       COALESCE((SELECT SUM(c.saldo) FROM v_por_cobrar c
                 WHERE c.persona_id = p.id), 0) AS deuda_clp
FROM personas p
LEFT JOIN ventas v ON v.persona_id = p.id AND v.estado = 'confirmada'
WHERE p.eliminado_en IS NULL
GROUP BY p.id;

-- Un solo lugar donde cada movimiento se mapea a una cuenta.
-- No incluye ventas ni ajustes: no mueven caja.
CREATE VIEW v_movimientos_cuenta AS
SELECT 'empresa' AS cuenta, +1 AS signo, monto_clp, fecha, 'pago' AS tipo, id AS origen_id
FROM pagos WHERE anulada_en IS NULL
UNION ALL
SELECT 'empresa', -1, monto_clp, fecha, 'compra', id
FROM compras WHERE anulada_en IS NULL
UNION ALL
SELECT 'empresa', -1, monto_clp, fecha, 'gasto', id
FROM gastos WHERE anulada_en IS NULL
UNION ALL
SELECT 'bolsillo', +1, monto_clp, fecha, 'ingreso', id
FROM ingresos WHERE anulada_en IS NULL
UNION ALL
SELECT 'bolsillo', -1, monto_clp, fecha, 'gasto_personal', id
FROM gastos_personales WHERE anulada_en IS NULL
UNION ALL
SELECT desde, -1, monto_clp, fecha, 'transferencia', id
FROM transferencias WHERE anulada_en IS NULL
UNION ALL
SELECT hacia, +1, monto_clp, fecha, 'transferencia', id
FROM transferencias WHERE anulada_en IS NULL;

CREATE VIEW v_saldos_cuenta AS
SELECT c.codigo AS cuenta, c.nombre, c.es_negocio,
       COALESCE((SELECT s.saldo_clp FROM apertura_saldos s
                 WHERE s.cuenta = c.codigo), 0)
       + COALESCE((SELECT SUM(m.signo * m.monto_clp)
                   FROM v_movimientos_cuenta m
                   WHERE m.cuenta = c.codigo), 0) AS saldo_clp
FROM cuentas c;

CREATE VIEW v_flujo_cuenta_mensual AS
SELECT cuenta,
       substr(fecha, 1, 7) AS periodo,
       SUM(CASE WHEN signo = +1 THEN monto_clp ELSE 0 END) AS entradas_clp,
       SUM(CASE WHEN signo = -1 THEN monto_clp ELSE 0 END) AS salidas_clp,
       SUM(signo * monto_clp) AS neto_clp
FROM v_movimientos_cuenta
GROUP BY cuenta, periodo;

-- Capital aportado neto: plata del dueño que entró a la empresa y no se devolvió.
CREATE VIEW v_capital_aportado AS
SELECT COALESCE(SUM(
  CASE WHEN motivo = 'inversion' THEN monto_clp
       WHEN motivo = 'devolucion_inversion' THEN -monto_clp
       ELSE 0 END), 0) AS capital_clp
FROM transferencias
WHERE anulada_en IS NULL;

-- Utilidad retenida: ganancia acumulada menos consumo y retiros de utilidad.
CREATE VIEW v_utilidad_retenida AS
SELECT
  (SELECT COALESCE(SUM(monto_clp - costo_total_clp), 0)
   FROM ventas WHERE estado = 'confirmada')
  - (SELECT COALESCE(SUM(monto_clp), 0)
     FROM gastos WHERE anulada_en IS NULL)
  - (SELECT COALESCE(SUM(CASE WHEN tipo = 'faltante' THEN costo_total_clp
                              ELSE -costo_total_clp END), 0)
     FROM ajustes WHERE anulada_en IS NULL)
  - (SELECT COALESCE(SUM(CASE
       WHEN desde = 'empresa' AND motivo IN ('retiro_ganancia', 'otro_retiro')
         THEN monto_clp
       WHEN desde = 'empresa' AND hacia = 'ahorro' AND motivo = 'ahorro'
         THEN monto_clp
       ELSE 0 END), 0)
     FROM transferencias WHERE anulada_en IS NULL)
  AS utilidad_clp;

CREATE VIEW v_cuadre AS
WITH a AS (
  SELECT
    (SELECT saldo_clp FROM v_saldos_cuenta WHERE cuenta = 'empresa') AS empresa,
    (SELECT costo_clp FROM v_stock_historico) AS stock,
    (SELECT COALESCE(SUM(saldo), 0) FROM v_por_cobrar) AS por_cobrar,
    (SELECT COALESCE(costo_total_clp, 0) FROM apertura_stock WHERE id = 1) AS apertura
), c AS (
  SELECT (SELECT capital_clp FROM v_capital_aportado) AS capital,
         (SELECT utilidad_clp FROM v_utilidad_retenida) AS utilidad
)
SELECT a.empresa, a.stock, a.por_cobrar, a.apertura,
       a.empresa + a.stock + a.por_cobrar AS activos,
       c.capital, c.utilidad,
       a.empresa + a.stock + a.por_cobrar - c.capital - c.utilidad
         - a.apertura AS diferencia
FROM a, c;

CREATE VIEW v_donde_esta_la_plata AS
SELECT
  (SELECT saldo_clp FROM v_saldos_cuenta WHERE cuenta = 'empresa') AS empresa,
  (SELECT saldo_clp FROM v_saldos_cuenta WHERE cuenta = 'bolsillo') AS bolsillo,
  (SELECT saldo_clp FROM v_saldos_cuenta WHERE cuenta = 'ahorro') AS ahorro,
  (SELECT costo_clp FROM v_stock_historico) AS stock_historico,
  (SELECT costo_clp FROM v_stock_promedio) AS stock_promedio,
  (SELECT COALESCE(SUM(saldo), 0) FROM v_por_cobrar) AS por_cobrar,
  (SELECT saldo_clp FROM v_saldos_cuenta WHERE cuenta = 'empresa')
    + (SELECT saldo_clp FROM v_saldos_cuenta WHERE cuenta = 'bolsillo')
    + (SELECT saldo_clp FROM v_saldos_cuenta WHERE cuenta = 'ahorro')
    + (SELECT costo_clp FROM v_stock_historico)
    + (SELECT COALESCE(SUM(saldo), 0) FROM v_por_cobrar) AS total,
  (SELECT saldo_clp FROM v_saldos_cuenta WHERE cuenta = 'empresa') AS caja,
  (SELECT costo_clp FROM v_stock_historico) AS stock;

-- La red de seguridad: una transferencia no puede dejar la cuenta de origen
-- en negativo. Se crea después de las vistas, porque las consulta.
CREATE TRIGGER trg_transferencia_saldo
BEFORE INSERT ON transferencias
WHEN NEW.anulada_en IS NULL
BEGIN
  SELECT RAISE(ABORT, 'Saldo insuficiente en la cuenta de origen')
  WHERE NEW.monto_clp > COALESCE(
    (SELECT saldo_clp FROM v_saldos_cuenta WHERE cuenta = NEW.desde), 0);
END;

CREATE VIEW v_pedidos AS
SELECT v.id, v.persona_id, p.alias, v.fecha AS fecha_pedido,
       v.fecha_entrega, v.gramos, v.monto_clp, v.creada_en
FROM ventas v
LEFT JOIN personas p ON p.id = v.persona_id
WHERE v.estado = 'borrador'
ORDER BY v.fecha_entrega IS NULL, v.fecha_entrega, v.id;
