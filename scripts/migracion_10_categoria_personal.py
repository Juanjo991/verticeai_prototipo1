#!/usr/bin/env python3
"""Migración 10: nombre libre para "Otro" en gastos personales e ingresos.

Uso:
    VERTICE_DATOS=~/.local/share/vertice ./.venv/bin/python scripts/migracion_10_categoria_personal.py

Agrega `categoria_detalle` a `gastos_personales` e `ingresos`. La categoría base
sigue siendo una de las permitidas; el nombre libre se guarda aparte y no se
mezcla con la nota. Hace un respaldo antes de tocar la base.
"""
import os
import sqlite3
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DESTINO = Path(os.environ.get("VERTICE_DATOS", RAIZ))
DB = DESTINO / "negocio.db"

TABLAS = ("gastos_personales", "ingresos")


def main():
    if not DB.exists():
        print(f"No existe {DB}. Crea la base primero.")
        return 1

    con = sqlite3.connect(DB)
    faltantes = [
        tabla for tabla in TABLAS
        if "categoria_detalle" not in {
            fila[1] for fila in con.execute(f"PRAGMA table_info({tabla})")
        }
    ]
    version = con.execute(
        "SELECT 1 FROM _migraciones WHERE version = 10").fetchone()
    if not faltantes and version:
        print("La categoría detallada personal ya existe. Nada que hacer.")
        con.close()
        return 0

    respaldo = DB.parent / "backups" / f"{DB.name}.antes-migracion-10"
    respaldo.parent.mkdir(parents=True, exist_ok=True)
    destino = sqlite3.connect(respaldo)
    con.backup(destino)
    destino.close()
    os.chmod(respaldo, 0o600)
    try:
        os.chmod(respaldo.parent, 0o700)
    except OSError:
        pass

    for tabla in faltantes:
        con.execute(f"ALTER TABLE {tabla} ADD COLUMN categoria_detalle TEXT")
    con.execute(
        "INSERT OR IGNORE INTO _migraciones (version, nombre) "
        "VALUES (10, 'detalle de categoría personal')")
    con.commit()
    con.close()

    print(f"Migración 10 aplicada. Respaldo: {respaldo}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
