#!/usr/bin/env python3
"""Migración 9: nombre libre para la categoría "Otro" de los gastos.

Uso:
    VERTICE_DATOS=~/.local/share/vertice ./.venv/bin/python scripts/migracion_9_categoria_gasto.py

Agrega `categoria_detalle` a `gastos`. La categoría base sigue siendo una de
transporte, packaging u otro; el nombre libre se guarda aparte y no se mezcla
con la nota. Hace un respaldo antes de tocar la base.
"""
import os
import sqlite3
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DESTINO = Path(os.environ.get("VERTICE_DATOS", RAIZ))
DB = DESTINO / "negocio.db"


def main():
    if not DB.exists():
        print(f"No existe {DB}. Crea la base primero.")
        return 1

    con = sqlite3.connect(DB)
    columnas = {fila[1] for fila in con.execute("PRAGMA table_info(gastos)")}
    version = con.execute(
        "SELECT 1 FROM _migraciones WHERE version = 9").fetchone()
    if "categoria_detalle" in columnas and version:
        print("La categoría detallada ya existe. Nada que hacer.")
        con.close()
        return 0

    respaldo = DB.parent / "backups" / f"{DB.name}.antes-migracion-9"
    respaldo.parent.mkdir(parents=True, exist_ok=True)
    destino = sqlite3.connect(respaldo)
    con.backup(destino)
    destino.close()
    os.chmod(respaldo, 0o600)
    try:
        os.chmod(respaldo.parent, 0o700)
    except OSError:
        pass

    if "categoria_detalle" not in columnas:
        con.execute("ALTER TABLE gastos ADD COLUMN categoria_detalle TEXT")
    con.execute(
        "INSERT OR IGNORE INTO _migraciones (version, nombre) "
        "VALUES (9, 'detalle de categoría de gasto')")
    con.commit()
    con.close()

    print(f"Migración 9 aplicada. Respaldo: {respaldo}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
