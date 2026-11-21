"""Dependencias de FastAPI: núcleo por request y sesión obligatoria."""
from __future__ import annotations

from fastapi import Depends, HTTPException, Request

from nucleo import Nucleo

from .auth import COOKIE, leer_token


def get_nucleo():
    """Una conexión SQLite por request; no se comparte entre hilos."""
    try:
        n = Nucleo()
    except FileNotFoundError as ex:
        raise HTTPException(status_code=503, detail=str(ex))
    try:
        yield n
    finally:
        n.cerrar()


def require_sesion(request: Request) -> dict:
    payload = leer_token(request.cookies.get(COOKIE))
    if not payload:
        raise HTTPException(status_code=401, detail="No autorizado")
    return payload


def nucleo_y_sesion(n: Nucleo = Depends(get_nucleo),
                    _: dict = Depends(require_sesion)):
    return n