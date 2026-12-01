"""Respaldos de la base: copia consistente, verificación y rotación.

La copia se hace con la API de backup de SQLite (`Connection.backup`), no
copiando el archivo a mano: así el respaldo sale íntegro aunque el servidor
esté escribiendo y la base use WAL.

Los respaldos programados viven en `VERTICE_RESPALDOS` (por defecto
`backups/`), con nombres `negocio-AAAA-MM-DD_HHMMSS.db`. La rotación solo
toca archivos con ese patrón: nunca borra las copias `.antes-migracion-*`.
"""
from __future__ import annotations

import os
import re
import sqlite3
import time
from datetime import datetime, timezone
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent

# Nombre exacto de los respaldos que administra este módulo.
PATRON = re.compile(r"^negocio-\d{4}-\d{2}-\d{2}_\d{6}\.db$")

DIAS_RETENCION = 7
MINIMO_CONSERVAR = 8


def ruta_base_datos() -> Path:
    """Misma regla que Nucleo: VERTICE_DATOS/negocio.db o la raíz del repo."""
    return Path(os.environ.get("VERTICE_DATOS", RAIZ)) / "negocio.db"


def directorio_respaldos() -> Path:
    return Path(os.environ.get("VERTICE_RESPALDOS", RAIZ / "backups"))


def _preparar_directorio(directorio: Path) -> None:
    directorio.mkdir(parents=True, exist_ok=True, mode=0o700)
    try:
        os.chmod(directorio, 0o700)
    except OSError:
        # En sistemas donde no se pueden cambiar permisos (p. ej. FAT) la
        # copia sigue siendo válida; no se aborta por esto.
        pass


def _integrity(ruta: Path) -> str:
    con = sqlite3.connect(f"file:{ruta}?mode=ro", uri=True)
    try:
        fila = con.execute("PRAGMA integrity_check").fetchone()
    finally:
        con.close()
    return fila[0] if fila else "sin resultado"


def crear_respaldo(ruta_db: Path | str | None = None,
                   directorio: Path | str | None = None,
                   ahora: datetime | None = None) -> dict:
    """Crea una copia consistente y verifica su integridad.

    Devuelve `{ok, nombre, ruta, bytes, integridad, fecha}`. Si la copia no
    pasa `integrity_check`, el archivo se borra y `ok` es False: nunca se
    deja un respaldo corrupto como si fuera bueno.
    """
    origen = Path(ruta_db) if ruta_db else ruta_base_datos()
    if not origen.is_file():
        return {"ok": False, "error": f"No existe la base {origen}"}

    destino_dir = Path(directorio) if directorio else directorio_respaldos()
    _preparar_directorio(destino_dir)

    momento = ahora or datetime.now(timezone.utc)
    nombre = f"negocio-{momento:%Y-%m-%d_%H%M%S}.db"
    destino = destino_dir / nombre
    temporal = destino_dir / f".{nombre}.tmp"

    con_origen = sqlite3.connect(f"file:{origen}?mode=ro", uri=True, timeout=30)
    try:
        con_destino = sqlite3.connect(temporal)
        try:
            con_origen.backup(con_destino)
        finally:
            con_destino.close()
    finally:
        con_origen.close()

    integridad = _integrity(temporal)
    if integridad != "ok":
        temporal.unlink(missing_ok=True)
        return {"ok": False, "error": f"La copia no pasó integrity_check: {integridad}"}

    os.replace(temporal, destino)
    try:
        os.chmod(destino, 0o600)
    except OSError:
        pass

    return {
        "ok": True,
        "nombre": nombre,
        "ruta": str(destino),
        "bytes": destino.stat().st_size,
        "integridad": integridad,
        "fecha": momento.isoformat(),
    }


def listar(directorio: Path | str | None = None) -> list[dict]:
    """Respaldos administrados, del más nuevo al más viejo."""
    destino_dir = Path(directorio) if directorio else directorio_respaldos()
    if not destino_dir.is_dir():
        return []
    archivos = [p for p in destino_dir.iterdir()
                if p.is_file() and PATRON.match(p.name)]
    archivos.sort(key=lambda p: p.stat().st_mtime, reverse=True)
    return [
        {
            "nombre": p.name,
            "ruta": str(p),
            "bytes": p.stat().st_size,
            "fecha": datetime.fromtimestamp(
                p.stat().st_mtime, tz=timezone.utc).isoformat(),
        }
        for p in archivos
    ]


def podar(directorio: Path | str | None = None,
          dias: int = DIAS_RETENCION,
          conservar: int = MINIMO_CONSERVAR,
          ahora: float | None = None) -> dict:
    """Borra respaldos viejos respetando un mínimo.

    Conserva siempre los `conservar` más nuevos y, además, todo lo que tenga
    menos de `dias` días. Nunca toca archivos ajenos al patrón.
    """
    destino_dir = Path(directorio) if directorio else directorio_respaldos()
    archivos = [p for p in (listar(destino_dir) if destino_dir.is_dir() else [])]
    rutas = [Path(a["ruta"]) for a in archivos]  # ya vienen ordenados
    momento = ahora if ahora is not None else time.time()
    limite = dias * 86400

    borrados: list[str] = []
    for indice, ruta in enumerate(rutas):
        if indice < conservar:
            continue
        if momento - ruta.stat().st_mtime < limite:
            continue
        ruta.unlink(missing_ok=True)
        borrados.append(ruta.name)

    return {"borrados": borrados, "conservados": len(rutas) - len(borrados)}


def estado_local(directorio: Path | str | None = None) -> dict:
    destino_dir = Path(directorio) if directorio else directorio_respaldos()
    items = listar(destino_dir)
    return {
        "directorio": str(destino_dir),
        "disponibles": len(items),
        "ultimo": items[0] if items else None,
        "retencion_dias": DIAS_RETENCION,
    }


def validar_nombre(nombre: str, directorio: Path | str | None = None) -> Path:
    """Devuelve la ruta de un respaldo existente o lanza ValueError.

    Se usa para descargar: solo nombres del patrón, sin rutas ni `..`.
    """
    if not PATRON.match(nombre or ""):
        raise ValueError("Nombre de respaldo inválido")
    destino_dir = Path(directorio) if directorio else directorio_respaldos()
    ruta = (destino_dir / nombre).resolve()
    if ruta.parent != destino_dir.resolve():
        raise ValueError("Nombre de respaldo inválido")
    if not ruta.is_file():
        raise ValueError("El respaldo no existe")
    return ruta
