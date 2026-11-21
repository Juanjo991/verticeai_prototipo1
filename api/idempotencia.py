"""Idempotencia de escrituras: misma clave + mismo cuerpo = una sola operación."""
from __future__ import annotations

import hashlib
import json

from fastapi import HTTPException
from fastapi.responses import JSONResponse


def _huella(payload: dict) -> str:
    texto = json.dumps(payload, sort_keys=True, separators=(",", ":"),
                       default=str)
    return hashlib.sha256(texto.encode("utf-8")).hexdigest()


def ejecutar(n, clave, endpoint, payload, accion, estado_http=200):
    if not clave or not clave.strip():
        raise HTTPException(status_code=400,
                            detail="Falta el header Idempotency-Key")
    huella = _huella(payload)
    previo = n.idempotencia_buscar(clave)
    if previo:
        if previo["endpoint"] != endpoint or previo["huella"] != huella:
            raise HTTPException(
                status_code=409,
                detail="La clave de idempotencia ya se usó con otro cuerpo")
        return JSONResponse(content=json.loads(previo["respuesta_json"]),
                            status_code=previo["estado_http"])
    resultado = accion()
    if not resultado.get("ok"):
        raise HTTPException(status_code=409,
                            detail=resultado.get("error", "No se pudo guardar"))
    n.idempotencia_guardar(clave, endpoint, huella, estado_http,
                           json.dumps(resultado, ensure_ascii=False))
    return JSONResponse(content=resultado, status_code=estado_http)