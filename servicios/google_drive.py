"""Conexión con Google Drive para subir los respaldos.

Usa el flujo de dispositivo ("OAuth 2.0 for TV and Limited-Input Device
Applications"): el VPS pide un código, la persona lo escribe en
`google.com/device` desde cualquier teléfono y el VPS recibe el token. No hace
falta abrir un navegador en el servidor.

Asume un solo proceso de Uvicorn: los intentos pendientes viven en memoria.
Con varios workers, el polling podría caer en un worker distinto.

Credenciales: se guardan en un archivo JSON aparte de la base, con permisos
600. A propósito NO van dentro de `negocio.db`: así un respaldo de la base no
arrastra el `client_secret` ni el `refresh_token`.

Variables de entorno:
- `VERTICE_GOOGLE_CRED`  ruta del JSON de credenciales (por defecto junto a la base).
- `VERTICE_GOOGLE_CARPETA`  ID opcional de una carpeta de Drive donde subir.
"""
from __future__ import annotations

import json
import logging
import os
import secrets
import threading
import time
from datetime import datetime, timezone
from pathlib import Path

import httpx

LOGGER = logging.getLogger("vertice.respaldo")

DISPOSITIVO_URL = "https://oauth2.googleapis.com/device/code"
TOKEN_URL = "https://oauth2.googleapis.com/token"
INFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo"
SUBIR_URL = "https://www.googleapis.com/upload/drive/v3/files"
SCOPE = "https://www.googleapis.com/auth/drive.file openid email"

RAIZ = Path(__file__).resolve().parent.parent


class ErrorGoogle(Exception):
    """Falla de Google o de la configuración, con código estable."""

    def __init__(self, mensaje: str, codigo: str = "google",
                 estado: int | None = None):
        super().__init__(mensaje)
        self.codigo = codigo
        self.estado = estado


def ruta_credenciales() -> Path:
    if os.environ.get("VERTICE_GOOGLE_CRED"):
        return Path(os.environ["VERTICE_GOOGLE_CRED"])
    datos = Path(os.environ.get("VERTICE_DATOS", RAIZ))
    return datos / "respaldo_google.json"


def leer() -> dict:
    ruta = ruta_credenciales()
    if not ruta.is_file():
        return {}
    try:
        datos = json.loads(ruta.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as ex:
        LOGGER.warning("No se pudo leer %s: %s", ruta, ex)
        return {}
    return datos if isinstance(datos, dict) else {}


def _guardar(datos: dict) -> None:
    ruta = ruta_credenciales()
    ruta.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    temporal = ruta.with_suffix(ruta.suffix + ".tmp")
    temporal.write_text(json.dumps(datos, indent=2, ensure_ascii=False),
                        encoding="utf-8")
    try:
        os.chmod(temporal, 0o600)
    except OSError:
        pass
    os.replace(temporal, ruta)


def guardar_cliente(client_id: str, client_secret: str) -> None:
    """Guarda el ID y el secreto del cliente OAuth.

    Si el ID cambia, el token anterior deja de servir: se descarta.
    """
    actual = leer()
    if actual.get("client_id") != client_id:
        actual = {}
    actual["client_id"] = client_id
    actual["client_secret"] = client_secret
    _guardar(actual)


def borrar() -> bool:
    ruta = ruta_credenciales()
    if ruta.is_file():
        ruta.unlink()
        return True
    return False


def estado() -> dict:
    datos = leer()
    return {
        "cliente_configurado": bool(
            datos.get("client_id") and datos.get("client_secret")),
        "conectado": bool(datos.get("refresh_token")),
        "cuenta": datos.get("cuenta"),
        "cliente_id": datos.get("client_id"),
        "hay_secreto": bool(datos.get("client_secret")),
        "ultima_subida": datos.get("ultima_subida"),
        "carpeta": datos.get("carpeta"),
    }


# ----------------------------------------------------------------------
# Llamadas HTTP: un solo punto de salida para poder probarlas sin red.
# ----------------------------------------------------------------------
def _pedir(metodo: str, url: str, **kwargs) -> dict:
    with httpx.Client(timeout=30) as cliente:
        respuesta = cliente.request(metodo, url, **kwargs)
    if respuesta.status_code >= 400:
        try:
            detalle = respuesta.json()
        except ValueError:
            detalle = {}
        codigo = detalle.get("error") if isinstance(detalle, dict) else None
        mensaje = (detalle.get("error_description")
                   if isinstance(detalle, dict) else None)
        raise ErrorGoogle(
            mensaje or f"Google respondió {respuesta.status_code}",
            codigo=codigo or "google",
            estado=respuesta.status_code,
        )
    if not respuesta.content:
        return {}
    return respuesta.json()


# ----------------------------------------------------------------------
# Flujo de dispositivo
# ----------------------------------------------------------------------
_pendientes: dict[str, dict] = {}
_candado = threading.Lock()


def iniciar_dispositivo() -> dict:
    datos = leer()
    if not (datos.get("client_id") and datos.get("client_secret")):
        raise ErrorGoogle(
            "Primero guarda el ID y el secreto del cliente de Google.",
            codigo="sin_cliente")

    respuesta = _pedir("POST", DISPOSITIVO_URL, data={
        "client_id": datos["client_id"],
        "scope": SCOPE,
    })
    identificador = secrets.token_urlsafe(16)
    intervalo = int(respuesta.get("interval") or 5)
    expira = int(respuesta.get("expires_in") or 1800)
    with _candado:
        _pendientes[identificador] = {
            "device_code": respuesta["device_code"],
            "client_id": datos["client_id"],
            "client_secret": datos["client_secret"],
            "expira": time.time() + expira,
            "intervalo": intervalo,
        }
    return {
        "id": identificador,
        "codigo": respuesta.get("user_code"),
        "url": respuesta.get("verification_url")
        or respuesta.get("verification_uri"),
        "expira_en": expira,
        "intervalo": intervalo,
    }


def verificar_dispositivo(identificador: str) -> dict:
    """Consulta una vez el estado del flujo. El navegador repite la llamada."""
    with _candado:
        pendiente = _pendientes.get(identificador)
    if not pendiente:
        raise ErrorGoogle(
            "El intento expiró o no existe. Vuelve a empezar.",
            codigo="sin_pendiente")
    if time.time() > pendiente["expira"]:
        with _candado:
            _pendientes.pop(identificador, None)
        return {"estado": "expirado"}

    try:
        respuesta = _pedir("POST", TOKEN_URL, data={
            "client_id": pendiente["client_id"],
            "client_secret": pendiente["client_secret"],
            "device_code": pendiente["device_code"],
            "grant_type": "urn:ietf:params:oauth:grant-type:device_code",
        })
    except ErrorGoogle as ex:
        if ex.codigo == "authorization_pending":
            return {"estado": "pendiente"}
        if ex.codigo == "slow_down":
            pendiente["intervalo"] = pendiente["intervalo"] + 5
            return {"estado": "pendiente", "intervalo": pendiente["intervalo"]}
        if ex.codigo == "access_denied":
            with _candado:
                _pendientes.pop(identificador, None)
            return {"estado": "rechazado"}
        if ex.codigo == "expired_token":
            with _candado:
                _pendientes.pop(identificador, None)
            return {"estado": "expirado"}
        raise

    with _candado:
        _pendientes.pop(identificador, None)

    refresh = respuesta.get("refresh_token")
    if not refresh:
        raise ErrorGoogle(
            "Google no entregó un token permanente. Revoca el acceso de la "
            "app en tu cuenta de Google y vuelve a intentarlo.",
            codigo="sin_refresh")

    datos = leer()
    datos.update({
        "client_id": pendiente["client_id"],
        "client_secret": pendiente["client_secret"],
        "refresh_token": refresh,
        "access_token": respuesta.get("access_token"),
        "access_expira": time.time() + int(respuesta.get("expires_in") or 3600),
        "conectado_en": datetime.now(timezone.utc).isoformat(),
    })
    cuenta = None
    if respuesta.get("access_token"):
        cuenta = _cuenta(respuesta["access_token"])
        if cuenta:
            datos["cuenta"] = cuenta
    _guardar(datos)
    return {"estado": "conectado", "cuenta": cuenta}


def _cuenta(token: str) -> str | None:
    try:
        info = _pedir("GET", INFO_URL,
                      headers={"Authorization": f"Bearer {token}"})
    except ErrorGoogle as ex:
        LOGGER.warning("No se pudo leer la cuenta de Google: %s", ex)
        return None
    return info.get("email")


def _token(datos: dict, forzar: bool = False) -> str:
    if not datos.get("refresh_token"):
        raise ErrorGoogle("No hay una cuenta de Google conectada.",
                          codigo="sin_conectar")
    if (not forzar and datos.get("access_token")
            and time.time() < float(datos.get("access_expira") or 0) - 60):
        return datos["access_token"]

    respuesta = _pedir("POST", TOKEN_URL, data={
        "client_id": datos["client_id"],
        "client_secret": datos["client_secret"],
        "refresh_token": datos["refresh_token"],
        "grant_type": "refresh_token",
    })
    datos["access_token"] = respuesta["access_token"]
    datos["access_expira"] = time.time() + int(respuesta.get("expires_in") or 3600)
    _guardar(datos)
    return datos["access_token"]


# ----------------------------------------------------------------------
# Subida
# ----------------------------------------------------------------------
def _multipart(nombre: str, contenido: bytes,
               carpeta: str | None = None) -> tuple[bytes, str]:
    limite = "----vertice" + secrets.token_hex(12)
    metadatos: dict = {"name": nombre}
    if carpeta:
        metadatos["parents"] = [carpeta]
    cuerpo = b"".join([
        f"--{limite}\r\n"
        f"Content-Type: application/json; charset=UTF-8\r\n\r\n".encode(),
        json.dumps(metadatos, ensure_ascii=False).encode("utf-8"),
        b"\r\n",
        f"--{limite}\r\n"
        f"Content-Type: application/octet-stream\r\n\r\n".encode(),
        contenido,
        b"\r\n",
        f"--{limite}--\r\n".encode(),
    ])
    return cuerpo, f"multipart/related; boundary={limite}"


def subir(ruta: Path | str, nombre: str | None = None) -> dict:
    archivo = Path(ruta)
    if not archivo.is_file():
        raise ErrorGoogle(f"No existe el archivo {archivo}", codigo="sin_archivo")
    datos = leer()
    if not datos.get("refresh_token"):
        raise ErrorGoogle("No hay una cuenta de Google conectada.",
                          codigo="sin_conectar")

    nombre = nombre or archivo.name
    contenido = archivo.read_bytes()
    carpeta = os.environ.get("VERTICE_GOOGLE_CARPETA") or datos.get("carpeta")

    def _intentar(token: str) -> dict:
        cuerpo, tipo = _multipart(nombre, contenido, carpeta)
        return _pedir(
            "POST",
            f"{SUBIR_URL}?uploadType=multipart"
            "&fields=id,name,size,createdTime,webViewLink",
            content=cuerpo,
            headers={
                "Authorization": f"Bearer {token}",
                "Content-Type": tipo,
            },
        )

    try:
        respuesta = _intentar(_token(datos))
    except ErrorGoogle as ex:
        if ex.estado != 401:
            raise
        respuesta = _intentar(_token(datos, forzar=True))

    datos["ultima_subida"] = datetime.now(timezone.utc).isoformat()
    datos["ultima_subida_id"] = respuesta.get("id")
    _guardar(datos)
    return {
        "ok": True,
        "id": respuesta.get("id"),
        "nombre": respuesta.get("name", nombre),
        "bytes": len(contenido),
        "enlace": respuesta.get("webViewLink"),
    }
