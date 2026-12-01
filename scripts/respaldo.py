#!/usr/bin/env python3
"""Respaldo programado de Vértice.

Uso:
    ./.venv/bin/python scripts/respaldo.py            # copia local + sube si hay cuenta
    ./.venv/bin/python scripts/respaldo.py --solo-local
    ./.venv/bin/python scripts/respaldo.py --lista
    ./.venv/bin/python scripts/respaldo.py --restaurar backups/negocio-2026-12-01_060000.db

Pensado para cron:
    0 */6 * * * cd /ruta/al/repo && ./.venv/bin/python scripts/respaldo.py >> backups/respaldo.log 2>&1

La copia siempre se hace y se verifica antes de subir. Si Google falla, el
respaldo local queda igual y el script sale con código 2 para que quede en el
log. Si no hay cuenta conectada, no es un error: sale 0 y lo deja anotado.
"""
import argparse
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from servicios import google_drive, respaldo


def _listar() -> int:
    items = respaldo.listar()
    if not items:
        print(f"No hay respaldos en {respaldo.directorio_respaldos()}")
        return 0
    print(f"Respaldos en {respaldo.directorio_respaldos()}:")
    for item in items:
        kb = item["bytes"] / 1024
        print(f"  {item['fecha'][:19]}  {kb:9.1f} KB  {item['nombre']}")
    return 0


def _restaurar(archivo: str) -> int:
    origen = Path(archivo)
    if not origen.is_file():
        print(f"No existe {origen}", file=sys.stderr)
        return 1
    integridad = respaldo._integrity(origen)
    if integridad != "ok":
        print(f"El respaldo no pasa integrity_check: {integridad}",
              file=sys.stderr)
        return 1

    marca = datetime.now(timezone.utc).strftime("%Y-%m-%d_%H%M%S")
    destino = respaldo.ruta_base_datos().with_name(
        f"negocio.db.restaurado-{marca}")
    destino.write_bytes(origen.read_bytes())
    try:
        destino.chmod(0o600)
    except OSError:
        pass

    print(f"Copia restaurada y verificada en:\n  {destino}\n")
    print("Para dejar la base buena:")
    print("  1. Detén el servidor (systemctl stop vertice o el proceso de uvicorn).")
    print("  2. Mueve la base actual a un lado, no la borres:")
    print(f"       mv {respaldo.ruta_base_datos()} "
          f"{respaldo.ruta_base_datos()}.antes-de-restaurar")
    print(f"  3. Pon la copia en su lugar:")
    print(f"       mv {destino} {respaldo.ruta_base_datos()}")
    print("  4. Arranca el servidor y revisa /api/v1/salud.")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Respaldo de Vértice")
    parser.add_argument("--lista", action="store_true",
                        help="Muestra los respaldos disponibles y sale")
    parser.add_argument("--solo-local", action="store_true",
                        help="No sube a Google Drive")
    parser.add_argument("--sin-podar", action="store_true",
                        help="No borra respaldos viejos")
    parser.add_argument("--dias", type=int, default=respaldo.DIAS_RETENCION,
                        help="Días de retención (por defecto 7)")
    parser.add_argument("--restaurar", metavar="ARCHIVO",
                        help="Verifica un respaldo y deja una copia lista para usar")
    args = parser.parse_args()

    if args.lista:
        return _listar()
    if args.restaurar:
        return _restaurar(args.restaurar)

    resultado = respaldo.crear_respaldo()
    if not resultado.get("ok"):
        print(f"ERROR: {resultado.get('error')}", file=sys.stderr)
        return 3
    print(f"Respaldo local: {resultado['nombre']} "
          f"({resultado['bytes'] / 1024:.1f} KB, {resultado['integridad']})")

    if not args.sin_podar:
        rotacion = respaldo.podar(dias=args.dias)
        if rotacion["borrados"]:
            print(f"Rotación: {len(rotacion['borrados'])} archivo(s) viejo(s) borrado(s)")

    if args.solo_local:
        return 0

    estado = google_drive.estado()
    if not estado["conectado"]:
        print("Google Drive: sin cuenta conectada; solo quedó la copia local.")
        return 0

    try:
        subida = google_drive.subir(resultado["ruta"])
    except google_drive.ErrorGoogle as ex:
        print(f"ERROR al subir a Google Drive: {ex}", file=sys.stderr)
        return 2
    print(f"Google Drive: subido como {subida['nombre']} "
          f"({subida['bytes'] / 1024:.1f} KB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
