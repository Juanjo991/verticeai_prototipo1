-- ============================================================
-- VÉRTICE — Prototipo 1
-- Base del negocio: venta de chocolate a granel, informal.
--
-- Once tablas. Cada una responde una pregunta que el dueño
-- puede hacer en voz alta.
--
-- Reglas que la base impone sola:
--   · una venta confirmada no se edita
--   · un pago no supera el total de su venta
--   · el stock es una suma, nunca una columna
--   · el costo de cada venta se congela al confirmarla
-- ============================================================

PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;

-- ------------------------------------------------------------
-- config — el cajón de los ajustes
-- Clave y valor. Nada del negocio: cómo se comporta el sistema.
-- ------------------------------------------------------------
CREATE TABLE config (
  clave TEXT PRIMARY KEY,
  valor TEXT NOT NULL
);

-- Versión del esquema. Permite actualizar una base existente.
CREATE TABLE _migraciones (
  version    INTEGER PRIMARY KEY,
  nombre     TEXT NOT NULL,
  aplicada_en TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ------------------------------------------------------------
-- personas — ¿quién me compró y de dónde salió?
--
-- `alias` es el identificador visible: nombre, apodo o como
-- aparece en WhatsApp. No hay teléfono ni RUT: no hacen falta
-- para vender y son datos que no se usan.
-- `origen` es opcional; el bot lo pregunta solo si es nuevo.
-- `notas` existe, pero solo la escribirá el agente.
-- ------------------------------------------------------------
CREATE TABLE personas (
  id          INTEGER PRIMARY KEY,
  alias       TEXT NOT NULL,
  origen      TEXT CHECK (origen IN ('universidad', 'amigo', 'otro')),
  contacto    TEXT,
  notas       TEXT,
  eliminado_en TEXT,
  creada_en   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX ux_personas_alias
  ON personas(lower(alias))
  WHERE eliminado_en IS NULL;

-- ------------------------------------------------------------
-- ventas — ¿qué vendí, cuándo y a cuánto?
--
-- `gramos` y `monto_clp` son el hecho. No hay precio unitario:
-- el precio por gramo se deriva y el monto es el que se cerró.
-- `costo_total_clp` es la foto del costo al confirmar: si el
-- costo promedio sube después, esta venta no se recalcula.
-- `persona_id` puede ser NULL: venta anónima, sin ficha.
--
-- Estados:
--   borrador   — pedido anotado, editable, no cuenta
--   confirmada — entregado, cuenta para stock, ingreso y caja
--   anulada    — se cayó, no cuenta, queda la huella
-- ------------------------------------------------------------
CREATE TABLE ventas (
  id              INTEGER PRIMARY KEY,
  persona_id      INTEGER REFERENCES personas(id),
  fecha           TEXT NOT NULL,
  gramos          INTEGER NOT NULL CHECK (gramos > 0),
  monto_clp       INTEGER NOT NULL CHECK (monto_clp >= 0),
  costo_total_clp INTEGER NOT NULL CHECK (costo_total_clp >= 0),
  forma_pago      TEXT CHECK (forma_pago IN ('efectivo', 'transferencia', 'fiado')),
  estado          TEXT NOT NULL DEFAULT 'confirmada'
                  CHECK (estado IN ('borrador', 'confirmada', 'anulada')),
  motivo_anulacion TEXT,
  creada_en       TEXT NOT NULL DEFAULT (datetime('now')),
  actualizada_en  TEXT
);

CREATE INDEX ix_ventas_persona ON ventas(persona_id, fecha);
CREATE INDEX ix_ventas_fecha   ON ventas(fecha);

-- ------------------------------------------------------------
-- pagos — ¿me pagó o quedó debiendo?
--
-- La venta es el ingreso; el pago es la caja. Se separan para
-- poder representar el fiado y los pagos parciales.
-- Solo se abona a ventas confirmadas, y nunca de más.
-- ------------------------------------------------------------
CREATE TABLE pagos (
  id        INTEGER PRIMARY KEY,
  venta_id  INTEGER NOT NULL REFERENCES ventas(id) ON DELETE CASCADE,
  fecha     TEXT NOT NULL,
  monto_clp INTEGER NOT NULL CHECK (monto_clp > 0),
  medio     TEXT,
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX ix_pagos_venta ON pagos(venta_id);

-- ------------------------------------------------------------
-- compras — ¿qué compré y a cuánto?
--
-- Entra stock y sale plata. No es un gasto: la mercadería
-- cambia de forma. El costo del gramo sale de aquí.
-- ------------------------------------------------------------
CREATE TABLE compras (
  id        INTEGER PRIMARY KEY,
  fecha     TEXT NOT NULL,
  gramos    INTEGER NOT NULL CHECK (gramos > 0),
  monto_clp INTEGER NOT NULL CHECK (monto_clp > 0),
  proveedor TEXT,
  nota      TEXT,
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ------------------------------------------------------------
-- gastos — ¿en qué se va la plata del negocio?
-- Delivery, packaging, arriendo, insumos, inversión.
-- No incluye mercadería: eso es una compra.
-- ------------------------------------------------------------
CREATE TABLE gastos (
  id        INTEGER PRIMARY KEY,
  fecha     TEXT NOT NULL,
  categoria TEXT NOT NULL CHECK (categoria IN
            ('delivery', 'packaging', 'arriendo', 'insumos',
             'marketing', 'inversion', 'otro')),
  monto_clp INTEGER NOT NULL CHECK (monto_clp > 0),
  nota      TEXT,
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ------------------------------------------------------------
-- gastos_personales — ¿en qué se me va la plata a mí?
-- Tabla aparte a propósito: no es un gasto del negocio y no
-- debe reducir la ganancia.
-- ------------------------------------------------------------
CREATE TABLE gastos_personales (
  id        INTEGER PRIMARY KEY,
  fecha     TEXT NOT NULL,
  categoria TEXT NOT NULL CHECK (categoria IN
            ('comida', 'transporte', 'ocio', 'salud', 'ropa', 'otro')),
  monto_clp INTEGER NOT NULL CHECK (monto_clp > 0),
  nota      TEXT,
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ------------------------------------------------------------
-- ingresos — ¿tuve plata que no vino de vender chocolate?
-- Trabajos sueltos, regalos, ventas de otra cosa.
-- Cuenta para el bolsillo, no para la ganancia del negocio.
-- ------------------------------------------------------------
CREATE TABLE ingresos (
  id        INTEGER PRIMARY KEY,
  fecha     TEXT NOT NULL,
  tipo      TEXT NOT NULL CHECK (tipo IN ('trabajo', 'regalo', 'otro')),
  monto_clp INTEGER NOT NULL CHECK (monto_clp > 0),
  nota      TEXT,
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ------------------------------------------------------------
-- ajustes — ¿por qué no cuadra el stock?
-- Faltantes (merma, regalo, recuento) y sobrantes.
-- Solo gramos: no mueve plata.
-- ------------------------------------------------------------
CREATE TABLE ajustes (
  id        INTEGER PRIMARY KEY,
  fecha     TEXT NOT NULL,
  tipo      TEXT NOT NULL CHECK (tipo IN ('faltante', 'sobrante')),
  gramos    INTEGER NOT NULL CHECK (gramos > 0),
  motivo    TEXT,
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ------------------------------------------------------------
-- distribuciones — ¿qué hice con la ganancia?
-- Solo lo que sale del negocio: retiro al bolsillo y ahorro.
-- La reinversión no se registra: es lo que queda.
-- ------------------------------------------------------------
CREATE TABLE distribuciones (
  id        INTEGER PRIMARY KEY,
  fecha     TEXT NOT NULL,
  tipo      TEXT NOT NULL CHECK (tipo IN ('retiro', 'ahorro')),
  monto_clp INTEGER NOT NULL CHECK (monto_clp > 0),
  nota      TEXT,
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ============================================================
-- TRIGGERS — invariantes, no cálculos
-- ============================================================

-- Una venta confirmada no se reescribe.
CREATE TRIGGER trg_venta_inmutable
BEFORE UPDATE OF persona_id, fecha, gramos, monto_clp, costo_total_clp, forma_pago
ON ventas
WHEN OLD.estado <> 'borrador'
BEGIN
  SELECT RAISE(ABORT,
    'Una venta confirmada no se edita: anúlala y registra de nuevo');
END;

-- Una venta confirmada no vuelve a borrador.
CREATE TRIGGER trg_venta_no_vuelve
BEFORE UPDATE OF estado ON ventas
WHEN OLD.estado = 'confirmada' AND NEW.estado = 'borrador'
BEGIN
  SELECT RAISE(ABORT, 'Una venta confirmada no vuelve a borrador');
END;

-- Una venta anulada no se reabre.
CREATE TRIGGER trg_venta_anulada_final
BEFORE UPDATE OF estado ON ventas
WHEN OLD.estado = 'anulada' AND NEW.estado <> 'anulada'
BEGIN
  SELECT RAISE(ABORT, 'Una venta anulada no se reabre');
END;

-- No se anula una venta que ya tiene pagos registrados.
CREATE TRIGGER trg_anular_sin_pagos
BEFORE UPDATE OF estado ON ventas
WHEN NEW.estado = 'anulada'
     AND EXISTS (SELECT 1 FROM pagos WHERE venta_id = OLD.id)
BEGIN
  SELECT RAISE(ABORT, 'No se puede anular una venta con pagos registrados');
END;

-- Solo se abona a ventas confirmadas, y nunca de más.
CREATE TRIGGER trg_pago_valido
BEFORE INSERT ON pagos
BEGIN
  SELECT RAISE(ABORT, 'La venta no está confirmada')
  WHERE (SELECT estado FROM ventas WHERE id = NEW.venta_id) <> 'confirmada';

  SELECT RAISE(ABORT, 'Los pagos superan el total de la venta')
  WHERE (SELECT COALESCE(SUM(monto_clp), 0) FROM pagos WHERE venta_id = NEW.venta_id)
        + NEW.monto_clp
        > (SELECT monto_clp FROM ventas WHERE id = NEW.venta_id);
END;

-- ============================================================
-- VISTAS — las respuestas, para la etapa siguiente
-- ============================================================

-- Costo promedio del gramo: todo lo gastado / todo lo comprado.
CREATE VIEW v_costo_promedio AS
SELECT CASE WHEN COALESCE(SUM(gramos), 0) > 0
            THEN CAST(ROUND(SUM(monto_clp) * 1.0 / SUM(gramos)) AS INTEGER)
            ELSE 0 END AS costo_gramo_clp
FROM compras;

-- Stock: compras menos ventas confirmadas, más ajustes.
CREATE VIEW v_stock_actual AS
SELECT
  (SELECT COALESCE(SUM(gramos), 0) FROM compras)
  - (SELECT COALESCE(SUM(gramos), 0) FROM ventas WHERE estado = 'confirmada')
  - (SELECT COALESCE(SUM(gramos), 0) FROM ajustes WHERE tipo = 'faltante')
  + (SELECT COALESCE(SUM(gramos), 0) FROM ajustes WHERE tipo = 'sobrante')
  AS gramos;

-- Ventas y costo por mes.
CREATE VIEW v_ventas_mensuales AS
SELECT substr(fecha, 1, 7) AS periodo,
       COUNT(*)            AS ventas,
       SUM(gramos)         AS gramos,
       SUM(monto_clp)      AS monto,
       SUM(costo_total_clp) AS costo
FROM ventas
WHERE estado = 'confirmada'
GROUP BY periodo;

-- Ganancia: ventas menos costo de lo vendido menos gastos.
-- Los periodos salen de ventas y de gastos: un mes con solo gastos
-- también existe y muestra pérdida.
CREATE VIEW v_ganancia_mensual AS
WITH periodos AS (
  SELECT DISTINCT substr(fecha, 1, 7) AS periodo FROM ventas WHERE estado = 'confirmada'
  UNION
  SELECT DISTINCT substr(fecha, 1, 7) FROM gastos
)
SELECT p.periodo,
       COALESCE(v.ventas, 0) AS ventas,
       COALESCE(v.gramos, 0) AS gramos,
       COALESCE(v.monto, 0)  AS monto,
       COALESCE(v.costo, 0)  AS costo,
       COALESCE(g.gastos, 0) AS gastos,
       COALESCE(v.monto, 0) - COALESCE(v.costo, 0) - COALESCE(g.gastos, 0) AS ganancia
FROM periodos p
LEFT JOIN v_ventas_mensuales v ON v.periodo = p.periodo
LEFT JOIN (SELECT substr(fecha, 1, 7) AS periodo, SUM(monto_clp) AS gastos
           FROM gastos GROUP BY periodo) g
  ON g.periodo = p.periodo;

-- Caja del mes: lo que entró menos lo que salió.
-- Los periodos salen de todas las tablas de plata: un mes sin pagos
-- pero con compras también tiene caja (negativa).
CREATE VIEW v_caja_mensual AS
WITH periodos AS (
  SELECT DISTINCT substr(fecha, 1, 7) AS periodo FROM pagos
  UNION SELECT DISTINCT substr(fecha, 1, 7) FROM compras
  UNION SELECT DISTINCT substr(fecha, 1, 7) FROM gastos
  UNION SELECT DISTINCT substr(fecha, 1, 7) FROM distribuciones
)
SELECT p.periodo, COALESCE(e.entradas, 0) AS entradas,
       COALESCE(c.compras, 0) AS compras,
       COALESCE(g.gastos, 0)  AS gastos,
       COALESCE(d.retiros, 0) AS retiros,
       COALESCE(d.ahorro, 0)  AS ahorro,
       COALESCE(e.entradas, 0) - COALESCE(c.compras, 0) - COALESCE(g.gastos, 0)
         - COALESCE(d.retiros, 0) - COALESCE(d.ahorro, 0) AS caja
FROM periodos p
LEFT JOIN (SELECT substr(fecha, 1, 7) AS periodo, SUM(monto_clp) AS entradas
           FROM pagos GROUP BY periodo) e ON e.periodo = p.periodo
LEFT JOIN (SELECT substr(fecha, 1, 7) AS periodo, SUM(monto_clp) AS compras
           FROM compras GROUP BY periodo) c ON c.periodo = p.periodo
LEFT JOIN (SELECT substr(fecha, 1, 7) AS periodo, SUM(monto_clp) AS gastos
           FROM gastos GROUP BY periodo) g ON g.periodo = p.periodo
LEFT JOIN (SELECT substr(fecha, 1, 7) AS periodo,
                  SUM(CASE WHEN tipo = 'retiro' THEN monto_clp ELSE 0 END) AS retiros,
                  SUM(CASE WHEN tipo = 'ahorro' THEN monto_clp ELSE 0 END) AS ahorro
           FROM distribuciones GROUP BY periodo) d ON d.periodo = p.periodo;

-- Quién debe y cuánto.
CREATE VIEW v_por_cobrar AS
SELECT v.id AS venta_id, v.fecha, p.alias, v.monto_clp,
       COALESCE(SUM(pa.monto_clp), 0) AS pagado,
       v.monto_clp - COALESCE(SUM(pa.monto_clp), 0) AS saldo
FROM ventas v
LEFT JOIN personas p ON p.id = v.persona_id
LEFT JOIN pagos pa ON pa.venta_id = v.id
WHERE v.estado = 'confirmada'
GROUP BY v.id
HAVING saldo > 0;

-- Resumen por cliente. Las ventas anónimas no aparecen acá.
CREATE VIEW v_resumen_cliente AS
SELECT p.id AS persona_id, p.alias, p.origen, p.contacto,
       COUNT(v.id) AS compras,
       COALESCE(SUM(v.monto_clp), 0) AS total_clp,
       MIN(v.fecha) AS primera_compra,
       MAX(v.fecha) AS ultima_compra,
       CAST(julianday('now') - julianday(MAX(v.fecha)) AS INTEGER) AS dias_sin_comprar
FROM personas p
LEFT JOIN ventas v ON v.persona_id = p.id AND v.estado = 'confirmada'
WHERE p.eliminado_en IS NULL
GROUP BY p.id;

-- Dónde está la plata: caja, stock, por cobrar y ahorro.
CREATE VIEW v_donde_esta_la_plata AS
SELECT
  (SELECT COALESCE(SUM(monto_clp), 0) FROM pagos)
  - (SELECT COALESCE(SUM(monto_clp), 0) FROM compras)
  - (SELECT COALESCE(SUM(monto_clp), 0) FROM gastos)
  - (SELECT COALESCE(SUM(monto_clp), 0) FROM distribuciones) AS caja,
  (SELECT gramos FROM v_stock_actual)
    * (SELECT costo_gramo_clp FROM v_costo_promedio) AS stock,
  (SELECT COALESCE(SUM(saldo), 0) FROM v_por_cobrar) AS por_cobrar,
  (SELECT COALESCE(SUM(monto_clp), 0) FROM distribuciones WHERE tipo = 'ahorro') AS ahorro;
