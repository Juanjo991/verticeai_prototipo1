"""Idempotencia de escrituras: misma clave + mismo cuerpo = una sola operación."""
from __future__ import annotations

import hashlib
import json
import logging
import sqlite3

from fastapi import HTTPException
from fastapi.responses import JSONResponse

LOGGER = logging.getLogger("vertice.api")

# Código estable del núcleo -> código HTTP. El mensaje puede cambiar; el
# código no, y el cliente no depende del texto para saber qué pasó.
CODIGOS_HTTP = {
    "validacion": 422,
    "no_encontrado": 404,
    "conflicto": 409,
    "saldo": 409,
    "estado": 409,
    "base": 503,
    "interno": 500,
}


class ErrorNegocio(Exception):
    """Transporta un resultado del núcleo para deshacer la transacción."""

    def __init__(self, resultado):
        super().__init__(resultado.get("error", "Error de negocio"))
        self.resultado = resultado


def _huella(payload: dict) -> str:
    texto = json.dumps(payload, sort_keys=True, separators=(",", ":"),
                       default=str)
    return hashlib.sha256(texto.encode("utf-8")).hexdigest()


def _detalle(codigo: str, mensaje: str) -> dict:
    return {"codigo": codigo, "mensaje": mensaje}


def ejecutar(n, clave, endpoint, payload, accion, estado_http=200):
    if not clave or not clave.strip():
        raise HTTPException(
            status_code=400,
            detail=_detalle("idempotencia", "Falta el header Idempotency-Key"))

    huella = _huella(payload)

    try:
        # La clave, la acción y la respuesta se confirman juntas. Si algo
        # falla, se deshace todo y no queda una venta sin su registro.
        with n.transaccion_escritura():
            previo = n.idempotencia_buscar(clave)
            if previo:
                if previo["endpoint"] != endpoint or previo["huella"] != huella:
                    raise HTTPException(
                        status_code=409,
                        detail=_detalle(
                            "idempotencia",
                            "La clave de idempotencia ya se usó con otro cuerpo"))
                return JSONResponse(
                    content=json.loads(previo["respuesta_json"]),
                    status_code=previo["estado_http"])

            resultado = accion()
            if not resultado.get("ok"):
                raise ErrorNegocio(resultado)

            n.idempotencia_guardar(
                clave, endpoint, huella, estado_http,
                json.dumps(resultado, ensure_ascii=False))
    except HTTPException:
        raise
    except ErrorNegocio as ex:
        resultado = ex.resultado
        codigo = resultado.get("codigo") or "conflicto"
        estado = CODIGOS_HTTP.get(codigo, 409)
        raise HTTPException(
            status_code=estado,
            detail=_detalle(codigo,
                            resultado.get("error", "No se pudo guardar")))
    except sqlite3.IntegrityError as ex:
        LOGGER.warning("Conflicto de integridad: %s", ex)
        raise HTTPException(
            status_code=409,
            detail=_detalle("conflicto",
                            "No se pudo guardar por un conflicto con otra operación"))
    except sqlite3.OperationalError as ex:
        LOGGER.exception("La base no está disponible: %s", ex)
        raise HTTPException(
            status_code=503,
            detail=_detalle("base", "Servicio no disponible"))
    except sqlite3.Error as ex:
        LOGGER.exception("Error de base inesperado: %s", ex)
        raise HTTPException(
            status_code=503,
            detail=_detalle("base", "Servicio no disponible"))
    except Exception as ex:
        LOGGER.exception("Error inesperado al guardar: %s", ex)
        raise HTTPException(
            status_code=500,
            detail=_detalle("interno", "No se pudo completar la operación"))

    return JSONResponse(content=resultado, status_code=estado_http)
