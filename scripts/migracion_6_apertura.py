#!/usr/bin/env python3
"""Migración 6: agrega datos_faltantes a la apertura.

Uso:
    ./.venv/bin/python scripts/migracion_6_apertura.py

Hace un respaldo antes de tocar la base. Si la columna ya existe, no cambia
nada. La migración es para bases creadas antes de la apertura simplificada.
"""
import os
import sqlite3
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DESTINO = Path(os.environ.get("VERTICE_DATOS", RAIZ))
DB = DESTINO / "negocio.db"


def main():
    if not DB.exists():
        print(f"No existe {DB}. Crea la base primero.")
        return 1

    con = sqlite3.connect(DB)
    columnas = {
        fila[1] for fila in con.execute("PRAGMA table_info(aperturas)")
    }
    if "datos_faltantes" in columnas:
        print("La columna datos_faltantes ya existe. Nada que hacer.")
        con.close()
        return 0

    respaldo = DB.parent / "backups" / f"{DB.name}.antes-migracion-6"
    respaldo.parent.mkdir(parents=True, exist_ok=True)
    destino = sqlite3.connect(respaldo)
    con.backup(destino)
    destino.close()
    # El respaldo contiene datos del negocio: no debe quedar legible por otros.
    os.chmod(respaldo, 0o600)
    try:
        os.chmod(respaldo.parent, 0o700)
    except OSError:
        pass

    con.execute("ALTER TABLE aperturas ADD COLUMN datos_faltantes TEXT")
    con.execute(
        "UPDATE aperturas SET datos_faltantes = ? "
        "WHERE id = 1 AND estado = 'pendiente' AND datos_faltantes IS NULL",
        ('["bolsillo_clp","ahorro_clp","stock_gramos","stock_costo_clp"]',),
    )
    con.execute(
        "INSERT OR IGNORE INTO _migraciones (version, nombre) "
        "VALUES (6, 'apertura simplificada')")
    con.commit()
    con.close()

    print(f"Migración 6 aplicada. Respaldo: {respaldo}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
