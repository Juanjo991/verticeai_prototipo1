"""Aplica las migraciones pendientes de `migraciones/`, con respaldo previo.

Uso:
    VERTICE_DATOS=~/.local/share/vertice ./.venv/bin/python scripts/migrar.py

Cada archivo `NNNN-nombre.sql` corre una sola vez, entero o nada, y queda
anotado en `_migraciones`.
"""
from __future__ import annotations

import os
import sqlite3
import sys
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
MIGRACIONES = RAIZ / "migraciones"


def migrar(ruta: Path, carpeta: Path = MIGRACIONES) -> list[str]:
    """Devuelve los nombres aplicados. Si una falla, lanza y no deja medias."""
    con = sqlite3.connect(ruta, timeout=30)
    try:
        hechas = {f[0] for f in con.execute("SELECT version FROM _migraciones")}
        pendientes = [p for p in sorted(carpeta.glob("*.sql"))
                      if int(p.name.split("-")[0]) not in hechas]
        if not pendientes:
            return []
        _respaldar(con, ruta)
        for archivo in pendientes:
            version, nombre = archivo.stem.split("-", 1)
            try:
                con.executescript(
                    "BEGIN;\n" + archivo.read_text(encoding="utf-8")
                    + "\nINSERT INTO _migraciones (version, nombre) VALUES "
                    f"({int(version)}, '{nombre}');\nCOMMIT;")
            except sqlite3.Error:
                con.rollback()
                raise
        return [p.name for p in pendientes]
    finally:
        con.close()


def _respaldar(con: sqlite3.Connection, ruta: Path) -> None:
    carpeta = ruta.parent / "backups"
    carpeta.mkdir(mode=0o700, parents=True, exist_ok=True)
    destino = carpeta / f"pre-migracion-{time.strftime('%Y%m%d-%H%M%S')}.db"
    copia = sqlite3.connect(destino)
    try:
        con.backup(copia)
    finally:
        copia.close()
    os.chmod(destino, 0o600)
    print(f"Respaldo previo: {destino}")


def main() -> int:
    ruta = Path(os.environ.get("VERTICE_DATOS", RAIZ)) / "negocio.db"
    if not ruta.exists():
        print(f"No existe la base {ruta}", file=sys.stderr)
        return 1
    hechas = migrar(ruta)
    print("Aplicadas: " + ", ".join(hechas) if hechas else "Todo al día.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
