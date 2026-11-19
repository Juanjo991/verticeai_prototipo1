#!/usr/bin/env python3
"""Crea la base del prototipo 1 desde cero.

Uso:
    python3 crear_db.py
    VERTICE_DATOS=/var/lib/vertice python3 crear_db.py --forzar

Se niega a sobrescribir una base existente salvo con --forzar.
"""
import os
import sqlite3
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
DESTINO = Path(os.environ.get("VERTICE_DATOS", AQUI))
DB = DESTINO / "negocio.db"


def ejecutar(con, archivo):
    con.executescript((AQUI / archivo).read_text(encoding="utf-8"))


def main():
    if DB.exists() and "--forzar" not in sys.argv:
        print(f"Ya existe {DB}. Usa --forzar para recrearla (se pierde todo).")
        return 1

    DESTINO.mkdir(parents=True, exist_ok=True)
    if DB.exists():
        DB.unlink()
    for sufijo in ("-wal", "-shm"):
        extra = Path(str(DB) + sufijo)
        if extra.exists():
            extra.unlink()

    con = sqlite3.connect(DB)
    con.execute("PRAGMA foreign_keys = ON")
    ejecutar(con, "esquema.sql")
    ejecutar(con, "datos_iniciales.sql")
    con.commit()

    tablas = con.execute(
        "SELECT COUNT(*) FROM sqlite_master "
        "WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
    ).fetchone()[0]
    vistas = con.execute(
        "SELECT COUNT(*) FROM sqlite_master WHERE type = 'view'"
    ).fetchone()[0]

    print(f"Base creada: {DB}")
    print(f"  {tablas} tablas, {vistas} vistas")
    con.close()
    os.chmod(DB, 0o600)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
