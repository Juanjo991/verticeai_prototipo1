#!/usr/bin/env python3
"""Migración 8: lotes y costo FIFO.

Uso:
    ./.venv/bin/python scripts/migracion_8_lotes.py

La base anterior calculaba el costo de venta con el promedio de todas las
compras. Eso no se puede descomponer en lotes sin reescribir ventas ya
cerradas. Por eso la migración no toca la historia: crea un **lote de saldo
inicial** con el stock y el costo que la base ya tenía, y desde ahí las
compras y ventas nuevas usan FIFO. Si después se anula un movimiento
anterior a la migración, el núcleo inserta un lote de compensación para que
el stock siga cuadrando.

Hace un respaldo antes de tocar la base.
"""
from __future__ import annotations

import os
import sqlite3
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo

RAIZ = Path(__file__).resolve().parent.parent
DESTINO = Path(os.environ.get("VERTICE_DATOS", RAIZ))
DB = DESTINO / "negocio.db"

TABLAS = """
CREATE TABLE IF NOT EXISTS lotes (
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
CREATE INDEX IF NOT EXISTS ix_lotes_fecha ON lotes(fecha, prioridad, id);
CREATE TABLE IF NOT EXISTS consumos_lote (
  id          INTEGER PRIMARY KEY,
  lote_id     INTEGER NOT NULL REFERENCES lotes(id),
  venta_id    INTEGER REFERENCES ventas(id),
  ajuste_id   INTEGER REFERENCES ajustes(id),
  gramos      INTEGER NOT NULL CHECK (gramos > 0),
  costo_clp   INTEGER NOT NULL CHECK (costo_clp >= 0),
  creado_en   TEXT NOT NULL,
  CHECK ((venta_id IS NOT NULL) <> (ajuste_id IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS ix_consumos_lote_lote ON consumos_lote(lote_id);
CREATE INDEX IF NOT EXISTS ix_consumos_lote_venta ON consumos_lote(venta_id);
CREATE INDEX IF NOT EXISTS ix_consumos_lote_ajuste ON consumos_lote(ajuste_id);
"""

VISTAS = """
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

CREATE VIEW v_stock_historico AS
SELECT COALESCE(SUM(costo_restante_clp), 0) AS costo_clp
FROM v_lotes_restantes;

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
"""


def _sentencias(sql):
    """Parte un bloque de DDL en sentencias para no salir de la transacción."""
    return [parte.strip() for parte in sql.split(";") if parte.strip()]


def _respaldo(con):
    respaldo = DB.parent / "backups" / f"{DB.name}.antes-migracion-8"
    respaldo.parent.mkdir(parents=True, exist_ok=True)
    destino = sqlite3.connect(respaldo)
    con.backup(destino)
    destino.close()
    os.chmod(respaldo, 0o600)
    try:
        os.chmod(respaldo.parent, 0o700)
    except OSError:
        pass
    return respaldo


def _ahora(con):
    fila = con.execute(
        "SELECT valor FROM config WHERE clave = 'zona_horaria'").fetchone()
    tz = ZoneInfo(fila[0]) if fila else ZoneInfo("America/Santiago")
    momento = datetime.now(tz)
    return momento.date().isoformat(), momento.isoformat(timespec="seconds")


def main() -> int:
    if not DB.exists():
        print(f"No existe {DB}. Crea la base primero.")
        return 1

    con = sqlite3.connect(DB)
    con.row_factory = sqlite3.Row

    version = con.execute(
        "SELECT 1 FROM _migraciones WHERE version = 8").fetchone()
    if version:
        print("La migración 8 ya está aplicada. Nada que hacer.")
        con.close()
        return 0

    try:
        viejo_gramos = int(con.execute(
            "SELECT gramos FROM v_stock_actual").fetchone()[0])
        viejo_costo = int(con.execute(
            "SELECT costo_clp FROM v_stock_historico").fetchone()[0])
    except sqlite3.Error as ex:
        con.close()
        print(f"No pude leer el stock anterior ({ex}); no migro a ciegas.")
        return 1

    respaldo = _respaldo(con)
    fecha, ahora = _ahora(con)

    try:
        con.execute("BEGIN")
        for sentencia in _sentencias(TABLAS):
            con.execute(sentencia)
        # Las tablas de lotes son nuevas; si un intento anterior dejó algo,
        # se reconstruyen desde el saldo actual.
        con.execute("DELETE FROM consumos_lote")
        con.execute("DELETE FROM lotes")
        con.execute(
            "INSERT INTO lotes "
            "(origen, origen_id, fecha, prioridad, gramos, costo_total_clp, "
            " creado_en) VALUES ('migracion', 1, ?, 0, ?, ?, ?)",
            (fecha, viejo_gramos, viejo_costo, ahora))
        con.execute("DROP VIEW IF EXISTS v_stock_promedio")
        con.execute("DROP VIEW IF EXISTS v_costo_promedio")
        con.execute("DROP VIEW IF EXISTS v_stock_historico")
        con.execute("DROP VIEW IF EXISTS v_stock_actual")
        con.execute("DROP VIEW IF EXISTS v_lotes_restantes")
        for sentencia in _sentencias(VISTAS):
            con.execute(sentencia)
        nuevo_gramos = int(con.execute(
            "SELECT gramos FROM v_stock_actual").fetchone()[0])
        nuevo_costo = int(con.execute(
            "SELECT costo_clp FROM v_stock_historico").fetchone()[0])
        if nuevo_gramos != viejo_gramos or nuevo_costo != viejo_costo:
            raise RuntimeError(
                "El saldo inicial no coincide: "
                f"gramos {viejo_gramos} -> {nuevo_gramos}, "
                f"costo {viejo_costo} -> {nuevo_costo}")
        con.execute(
            "INSERT OR IGNORE INTO _migraciones (version, nombre) "
            "VALUES (8, 'lotes y costo FIFO')")
        con.commit()
    except Exception as ex:
        con.rollback()
        con.close()
        print(f"Migración 8 falló y se deshizo: {ex}")
        print(f"Respaldo intacto: {respaldo}")
        return 1

    integridad = con.execute("PRAGMA integrity_check").fetchone()[0]
    con.close()

    print(f"Migración 8 aplicada. Respaldo: {respaldo}")
    print(f"  lote inicial: {viejo_gramos} g, ${viejo_costo}, "
          f"integridad {integridad}")
    print("  desde ahora las compras y ventas nuevas usan FIFO por lote.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
