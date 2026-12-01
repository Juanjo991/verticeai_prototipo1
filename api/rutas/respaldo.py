"""Rutas de respaldo: copia local, descarga y conexión con Google Drive.

Son operaciones de administración, no escrituras del negocio: no pasan por la
idempotencia de ventas/pagos. Todas exigen sesión porque exponen rutas del
servidor y credenciales.
"""
from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from api.deps import get_nucleo, require_sesion
from nucleo import Nucleo
from servicios import google_drive, respaldo

LOGGER = logging.getLogger("vertice.respaldo")

router = APIRouter(dependencies=[Depends(require_sesion)])


class CredencialesIn(BaseModel):
    client_id: str = Field(min_length=1)
    client_secret: str = Field(min_length=1)


class VerificarIn(BaseModel):
    id: str = Field(min_length=1)


def _error_google(ex: google_drive.ErrorGoogle) -> HTTPException:
    estado = 409 if ex.codigo in ("sin_cliente", "sin_pendiente",
                                  "sin_conectar") else 502
    return HTTPException(
        status_code=estado,
        detail={"codigo": ex.codigo, "mensaje": str(ex)},
    )


@router.get("/respaldo")
def estado_respaldo():
    return {
        "local": respaldo.estado_local(),
        "google": google_drive.estado(),
    }


@router.get("/respaldo/lista")
def lista_respaldos():
    return {"respaldos": respaldo.listar()}


@router.get("/respaldo/descargar/{nombre}")
def descargar_respaldo(nombre: str):
    try:
        ruta = respaldo.validar_nombre(nombre)
    except ValueError as ex:
        raise HTTPException(
            status_code=404,
            detail={"codigo": "no_encontrado", "mensaje": str(ex)},
        ) from ex
    return FileResponse(
        ruta,
        media_type="application/octet-stream",
        filename=nombre,
    )


@router.put("/respaldo/google/credenciales")
def guardar_credenciales(datos: CredencialesIn):
    google_drive.guardar_cliente(
        datos.client_id.strip(), datos.client_secret.strip())
    return {"ok": True, "google": google_drive.estado()}


@router.delete("/respaldo/google")
def desconectar_google():
    borrado = google_drive.borrar()
    return {"ok": True, "borrado": borrado, "google": google_drive.estado()}


@router.post("/respaldo/google/iniciar")
def iniciar_google():
    try:
        return google_drive.iniciar_dispositivo()
    except google_drive.ErrorGoogle as ex:
        raise _error_google(ex) from ex


@router.post("/respaldo/google/verificar")
def verificar_google(datos: VerificarIn):
    try:
        return google_drive.verificar_dispositivo(datos.id)
    except google_drive.ErrorGoogle as ex:
        raise _error_google(ex) from ex


@router.post("/respaldo/ahora")
def respaldar_ahora(n: Nucleo = Depends(get_nucleo)):
    resultado = respaldo.crear_respaldo(n.ruta)
    if not resultado.get("ok"):
        raise HTTPException(
            status_code=500,
            detail={"codigo": "respaldo",
                    "mensaje": resultado.get("error", "No se pudo respaldar")},
        )

    # La rotación es parte del mismo gesto: si el dueño pide "respaldar
    # ahora", no queremos que los archivos viejos se acumulen sin control.
    respaldo.podar()

    subida = None
    if google_drive.estado()["conectado"]:
        try:
            subida = google_drive.subir(resultado["ruta"])
        except google_drive.ErrorGoogle as ex:
            LOGGER.warning("El respaldo local quedó, pero la subida falló: %s", ex)
            subida = {"ok": False, "codigo": ex.codigo, "error": str(ex)}

    return {"ok": True, "respaldo": resultado, "subida": subida}
