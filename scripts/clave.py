#!/usr/bin/env python3
"""Genera el hash de la clave de la API para VERTICE_CLAVE_HASH.

Uso:
    ./.venv/bin/python scripts/clave.py

Pide la clave sin mostrarla. Copia el resultado a ~/developer/.env.
"""
import getpass
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from api.auth import hash_clave


def main():
    clave = getpass.getpass("Clave de la API: ")
    if len(clave) < 12:
        print("Usa al menos 12 caracteres.")
        return 1
    if clave != getpass.getpass("Repite la clave: "):
        print("No coinciden.")
        return 1
    print(hash_clave(clave))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())