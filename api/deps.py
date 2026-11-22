"""Dependencias de FastAPI: núcleo por request y sesión obligatoria."""
from __future__ import annotations

import logging
import sqlite3

from fastapi import Depends, HTTPException, Request

from nucleo import Nucleo

from .auth import COOKIE, leer_token

LOGGER = logging.getLogger("vertice.api")


def get_nucleo():
    """Una conexión SQLite por request; no se comparte entre hilos."""
    try:
        n = Nucleo()
    except (FileNotFoundError, ValueError, sqlite3.Error) as ex:
        # El detalle queda en el log; al cliente no se le revelan rutas ni
        # nombres internos de tablas.
        LOGGER.warning("No se pudo abrir la base: %s", ex)
        raise HTTPException(
            status_code=503,
            detail={"codigo": "base", "mensaje": "Servicio no disponible"})
    try:
        yield n
    finally:
        n.cerrar()


def require_sesion(request: Request) -> dict:
    payload = leer_token(request.cookies.get(COOKIE))
    if not payload:
        raise HTTPException(
            status_code=401,
            detail={"codigo": "sesion", "mensaje": "No autorizado"})
    return payload


def nucleo_y_sesion(n: Nucleo = Depends(get_nucleo),
                    _: dict = Depends(require_sesion)):
    return n