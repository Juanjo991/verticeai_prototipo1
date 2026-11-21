"""API HTTP de Vértice: fachada de la PWA sobre el núcleo.

Arranque:
    ./.venv/bin/uvicorn api.main:app --host 127.0.0.1 --port 8000
"""
from __future__ import annotations

import os
import time
from collections import defaultdict
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from api.auth import (borrar_cookie, crear_token, poner_cookie,
                      verificar_clave)
from api.deps import get_nucleo, require_sesion
from api.rutas import escritura, lectura

app = FastAPI(
    title="Vértice API",
    version="0.1.0",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
)

_origen_dev = os.environ.get("VERTICE_DEV_ORIGIN", "").strip()
if _origen_dev:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[_origen_dev],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

app.include_router(lectura.router, prefix="/api/v1")
app.include_router(escritura.router, prefix="/api/v1")

# Rate limit simple en memoria: 5 intentos cada 15 minutos por IP.
_intentos: dict[str, list[float]] = defaultdict(list)


class Login(BaseModel):
    clave: str


@app.get("/api/v1/salud")
def salud(n=Depends(get_nucleo)):
    n.c.execute("SELECT 1").fetchone()
    return {"estado": "ok", "version": "0.1.0"}


@app.post("/api/v1/sesion")
def iniciar_sesion(datos: Login, request: Request, response: Response):
    ip = request.client.host if request.client else "desconocida"
    ahora = time.time()
    _intentos[ip] = [t for t in _intentos[ip] if ahora - t < 900]
    if len(_intentos[ip]) >= 5:
        raise HTTPException(status_code=429, detail="Demasiados intentos")
    guardado = os.environ.get("VERTICE_CLAVE_HASH", "").strip()
    if not guardado:
        raise HTTPException(status_code=503, detail="Falta VERTICE_CLAVE_HASH")
    if not verificar_clave(datos.clave, guardado):
        _intentos[ip].append(ahora)
        raise HTTPException(status_code=401, detail="Clave incorrecta")
    try:
        token = crear_token()
    except RuntimeError as ex:
        raise HTTPException(status_code=503, detail=str(ex))
    poner_cookie(response, token)
    _intentos.pop(ip, None)
    return {"autenticado": True}


@app.get("/api/v1/sesion")
def estado_sesion(_: dict = Depends(require_sesion)):
    return {"autenticado": True}


@app.delete("/api/v1/sesion")
def cerrar_sesion(response: Response):
    borrar_cookie(response)
    return {"autenticado": False}
# La PWA se sirve al final, después de todas las rutas de la API.
_WEB = Path(__file__).resolve().parent.parent / "web" / "dist"
if _WEB.exists():
    app.mount("/assets", StaticFiles(directory=_WEB / "assets"), name="assets")

    @app.get("/{ruta:path}", include_in_schema=False)
    def spa(ruta: str):
        archivo = _WEB / ruta
        if ruta and archivo.is_file():
            return FileResponse(archivo)
        return FileResponse(_WEB / "index.html")
