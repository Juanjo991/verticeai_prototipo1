"""Entrega de la PWA sin salir de la carpeta web/dist.

La ruta catch-all de FastAPI recibe todo lo que no es una ruta de la API.
Este módulo concentra la validación para que `main.py` no tenga que
preocuparse por rutas absolutas, `..` ni archivos que no son de la PWA.

Regla: solo se sirven archivos que existan dentro del directorio del build y
que tengan una extensión permitida. Cualquier otro intento devuelve 404.
"""
from __future__ import annotations

from pathlib import Path, PurePosixPath

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

# Extensiones que la PWA puede necesitar. La lista es cerrada a propósito:
# no se sirven bases, código fuente, secretos ni archivos desconocidos.
EXTENSIONES_PERMITIDAS = frozenset({
    ".html", ".js", ".mjs", ".css", ".svg", ".png", ".jpg", ".jpeg",
    ".webp", ".ico", ".json", ".webmanifest", ".txt",
    ".woff", ".woff2", ".ttf", ".otf",
})


def _indice(base: Path) -> Path:
    indice = base / "index.html"
    if not indice.is_file():
        raise HTTPException(status_code=404, detail="PWA no disponible")
    return indice


def resolver_estatico(base: Path, ruta: str) -> Path:
    """Devuelve el archivo seguro a servir o lanza 404.

    - Rutas absolutas y con `..` se rechazan antes de tocar el disco.
    - Los archivos ocultos (`.env`, `.git`, etc.) se rechazan.
    - Si el archivo existe pero su extensión no está permitida, 404.
    - Si no existe y la ruta no parece un archivo, devuelve `index.html`
      para que React Router dibuje la pantalla.
    """
    base = base.resolve()

    if not ruta or ruta == "/":
        return _indice(base)

    # El framework entrega `//etc/passwd` como `/etc/passwd`.
    if ruta.startswith("/") or "\\" in ruta:
        raise HTTPException(status_code=404, detail="Ruta no permitida")

    partes = PurePosixPath(ruta).parts
    if any(parte in (".", "..") or parte.startswith(".") for parte in partes):
        raise HTTPException(status_code=404, detail="Ruta no permitida")

    try:
        destino = (base / ruta).resolve()
    except (OSError, ValueError):
        raise HTTPException(status_code=404, detail="Ruta no permitida")

    if not destino.is_relative_to(base):
        raise HTTPException(status_code=404, detail="Ruta no permitida")

    if destino.is_file():
        if destino.suffix.lower() not in EXTENSIONES_PERMITIDAS:
            raise HTTPException(status_code=404, detail="Archivo no permitido")
        return destino

    # Un asset que no existe no debe caer en la SPA: si tiene extensión,
    # se trata como archivo faltante y no como una ruta de React Router.
    if PurePosixPath(ruta).suffix:
        raise HTTPException(status_code=404, detail="Archivo no encontrado")

    return _indice(base)


def montar_spa(app: FastAPI, directorio: Path | str) -> bool:
    """Monta `/assets` y la catch-all de la PWA al final de la aplicación.

    Devuelve False si no existe el build, para que la API pueda arrancar sin
    la PWA (por ejemplo, en pruebas o antes de `npm run build`).
    """
    base = Path(directorio).resolve()
    if not (base / "index.html").is_file():
        return False

    assets = base / "assets"
    if assets.is_dir():
        app.mount("/assets", StaticFiles(directory=assets), name="assets")

    @app.get("/{ruta:path}", include_in_schema=False)
    def spa(ruta: str):
        # Una ruta de API desconocida no debe devolver la PWA con 200.
        if ruta.split("/", 1)[0].lower() == "api":
            raise HTTPException(status_code=404, detail="Ruta no encontrada")
        return FileResponse(resolver_estatico(base, ruta))

    return True
