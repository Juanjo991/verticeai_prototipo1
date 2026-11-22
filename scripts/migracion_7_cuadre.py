#!/usr/bin/env python3
"""Migración 7: agrega la apertura al cuadre interno.

Uso:
    ./.venv/bin/python scripts/migracion_7_cuadre.py

Recrea la vista v_cuadre para que la identidad contable cierre cuando hay
stock inicial. Hace un respaldo antes de tocar la base.
"""
import os
import sqlite3
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DESTINO = Path(os.environ.get("VERTICE_DATOS", RAIZ))
DB = DESTINO / "negocio.db"

VISTA = """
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
"""


def main():
    if not DB.exists():
        print(f"No existe {DB}. Crea la base primero.")
        return 1

    con = sqlite3.connect(DB)
    columnas = {
        fila[1] for fila in con.execute("PRAGMA table_info(v_cuadre)")
    }
    version = con.execute(
        "SELECT 1 FROM _migraciones WHERE version = 7").fetchone()
    if "apertura" in columnas and version:
        print("La vista v_cuadre ya tiene apertura. Nada que hacer.")
        con.close()
        return 0

    respaldo = DB.parent / "backups" / f"{DB.name}.antes-migracion-7"
    respaldo.parent.mkdir(parents=True, exist_ok=True)
    destino = sqlite3.connect(respaldo)
    con.backup(destino)
    destino.close()
    os.chmod(respaldo, 0o600)
    try:
        os.chmod(respaldo.parent, 0o700)
    except OSError:
        pass

    con.execute("DROP VIEW IF EXISTS v_cuadre")
    con.executescript(VISTA)
    con.execute(
        "INSERT OR IGNORE INTO _migraciones (version, nombre) "
        "VALUES (7, 'cuadre con apertura')")
    con.commit()
    con.close()

    print(f"Migración 7 aplicada. Respaldo: {respaldo}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
