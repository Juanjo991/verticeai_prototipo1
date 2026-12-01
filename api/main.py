"""API HTTP de Vértice: fachada de la PWA sobre el núcleo.

Arranque:
    ./.venv/bin/uvicorn api.main:app --host 127.0.0.1 --port 8000
"""
from __future__ import annotations

import logging
import os
import time
from collections import defaultdict
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from starlette.middleware.gzip import GZipMiddleware

from api.auth import (COOKIE, borrar_cookie, crear_token, leer_token,
                      poner_cookie, verificar_clave)
from api.deps import get_nucleo, require_sesion
from api.estaticos import montar_spa
from api.rutas import escritura, lectura, respaldo as rutas_respaldo

# En producción (HTTPS detrás de Tailscale con VERTICE_COOKIE_SECURE=1) la
# documentación viva exige sesión. Se evalúa por pedido, no al importar.
def _es_produccion() -> bool:
    return os.environ.get("VERTICE_COOKIE_SECURE", "0").strip() == "1"


app = FastAPI(
    title="Vértice API",
    version="0.1.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
)

LOGGER = logging.getLogger("vertice.api")

_origen_dev = os.environ.get("VERTICE_DEV_ORIGIN", "").strip()
if _origen_dev:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[_origen_dev],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

# Comprime las respuestas grandes (JS, CSS, JSON). No cambia el código.
app.add_middleware(GZipMiddleware, minimum_size=500)

app.include_router(lectura.router, prefix="/api/v1")
app.include_router(escritura.router, prefix="/api/v1")
app.include_router(rutas_respaldo.router, prefix="/api/v1")


_RUTAS_DOCS = ("/api/docs", "/api/redoc", "/api/openapi.json",
               "/api/docs/oauth2-redirect")


@app.middleware("http")
async def cabeceras_seguridad(request: Request, call_next):
    # En producción la documentación viva exige sesión: no se expone el
    # esquema sin autenticación. En desarrollo local queda abierta.
    if _es_produccion() and request.url.path in _RUTAS_DOCS:
        if not leer_token(request.cookies.get(COOKIE)):
            return Response(
                '{"detalle": "No autorizado"}',
                status_code=401,
                media_type="application/json",
            )
    respuesta = await call_next(request)
    respuesta.headers.setdefault("X-Content-Type-Options", "nosniff")
    respuesta.headers.setdefault("Referrer-Policy", "no-referrer")
    respuesta.headers.setdefault("X-Frame-Options", "DENY")
    # CSP v1: 'unsafe-inline' es una concesión para el script de tema que corre
    # antes del render y para los style={{}} (anchors de gráficos, barras).
    # Follow-up: nonce/hash del script inline para quitar 'unsafe-inline'.
    respuesta.headers.setdefault(
        "Content-Security-Policy",
        "default-src 'self'; "
        "script-src 'self' 'unsafe-inline'; "
        "style-src 'self' 'unsafe-inline'; "
        "img-src 'self' data:; "
        "font-src 'self'; "
        "connect-src 'self'; "
        "object-src 'none'; "
        "frame-ancestors 'none'; "
        "base-uri 'none'; "
        "form-action 'self'",
    )
    if _es_produccion():
        respuesta.headers.setdefault(
            "Strict-Transport-Security",
            "max-age=31536000; includeSubDomains",
        )
    ruta = request.url.path
    if ruta.startswith("/api"):
        respuesta.headers["Cache-Control"] = "no-store"
        respuesta.headers["Pragma"] = "no-cache"
    elif ruta.startswith("/assets/"):
        # Los assets llevan hash en el nombre: se pueden guardar para siempre.
        respuesta.headers["Cache-Control"] = (
            "public, max-age=31536000, immutable")
    else:
        respuesta.headers.setdefault("Cache-Control", "no-cache")
    return respuesta

# Rate limit simple en memoria: 5 intentos cada 15 minutos por IP.
_intentos: dict[str, list[float]] = defaultdict(list)


class Login(BaseModel):
    clave: str


@app.get("/api/v1/salud")
def salud(n=Depends(get_nucleo)):
    try:
        estado = n.salud()
    except Exception as ex:
        LOGGER.warning("Healthcheck falló: %s", ex)
        raise HTTPException(
            status_code=503,
            detail={"codigo": "base", "mensaje": "Servicio no disponible"})
    if not estado.get("ok"):
        LOGGER.warning("Healthcheck: %s", estado)
        raise HTTPException(
            status_code=503,
            detail={"codigo": "base", "mensaje": "Servicio no disponible"})

    pwa = "ok" if (_WEB / "index.html").is_file() else "falta"
    return {"estado": "ok", "version": "0.1.0",
            "base": "ok", "esquema": "ok", "pwa": pwa}


@app.post("/api/v1/sesion")
def iniciar_sesion(datos: Login, request: Request, response: Response,
                   n=Depends(get_nucleo)):
    ip = request.client.host if request.client else "desconocida"
    ahora = time.time()
    _intentos[ip] = [t for t in _intentos[ip] if ahora - t < 900]
    if len(_intentos[ip]) >= 5:
        raise HTTPException(
            status_code=429,
            detail={"codigo": "limite", "mensaje": "Demasiados intentos"})
    guardado = os.environ.get("VERTICE_CLAVE_HASH", "").strip()
    if not guardado:
        LOGGER.warning("Falta VERTICE_CLAVE_HASH")
        raise HTTPException(
            status_code=503,
            detail={"codigo": "base", "mensaje": "Servicio no disponible"})
    if not verificar_clave(datos.clave, guardado):
        _intentos[ip].append(ahora)
        raise HTTPException(
            status_code=401,
            detail={"codigo": "credenciales", "mensaje": "Clave incorrecta"})
    try:
        token = crear_token()
    except RuntimeError as ex:
        LOGGER.warning("No se pudo crear la sesión: %s", ex)
        raise HTTPException(
            status_code=503,
            detail={"codigo": "base", "mensaje": "Servicio no disponible"})
    poner_cookie(response, token)
    _intentos.pop(ip, None)
    return {"autenticado": True, "hoy": n.hoy()}


@app.get("/api/v1/sesion")
def estado_sesion(_: dict = Depends(require_sesion),
                  n=Depends(get_nucleo)):
    # La fecha es la del negocio (config.zona_horaria), no la del servidor.
    return {"autenticado": True, "hoy": n.hoy()}


@app.delete("/api/v1/sesion")
def cerrar_sesion(response: Response):
    borrar_cookie(response)
    return {"autenticado": False}
# La PWA se sirve al final, después de todas las rutas de la API.
_WEB = Path(
    os.environ.get("VERTICE_WEB_DIST")
    or Path(__file__).resolve().parent.parent / "web" / "dist"
).resolve()
montar_spa(app, _WEB)
