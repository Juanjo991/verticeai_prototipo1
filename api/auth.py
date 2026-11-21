"""Autenticación de un solo usuario para la API.

La contraseña no se guarda en claro: se guarda un hash scrypt en
VERTICE_CLAVE_HASH. La sesión es una cookie firmada con HMAC; no hay JWT ni
tokens en localStorage.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
import time

COOKIE = "vertice_sesion"
DURACION_DIAS = 30


def _b64(datos: bytes) -> str:
    return base64.urlsafe_b64encode(datos).decode("ascii").rstrip("=")


def _unb64(texto: str) -> bytes:
    return base64.urlsafe_b64decode(texto + "=" * (-len(texto) % 4))


def hash_clave(clave: str, n: int = 2 ** 14) -> str:
    """Devuelve scrypt$n$r$p$salt$hash, listo para VERTICE_CLAVE_HASH."""
    salt = secrets.token_bytes(16)
    derivada = hashlib.scrypt(
        clave.encode("utf-8"), salt=salt, n=n, r=8, p=1, dklen=32
    )
    return f"scrypt${n}$8$1${_b64(salt)}${_b64(derivada)}"


def verificar_clave(clave: str, guardado: str) -> bool:
    try:
        algoritmo, n, r, p, salt, esperado = guardado.split("$")
        if algoritmo != "scrypt":
            return False
        derivada = hashlib.scrypt(
            clave.encode("utf-8"), salt=_unb64(salt),
            n=int(n), r=int(r), p=int(p), dklen=len(_unb64(esperado)),
        )
        return hmac.compare_digest(derivada, _unb64(esperado))
    except (ValueError, TypeError, AttributeError):
        return False


def _secreto() -> str:
    return os.environ.get("VERTICE_SESION_SECRET", "").strip()


def crear_token(dias: int = DURACION_DIAS) -> str:
    secreto = _secreto()
    if not secreto:
        raise RuntimeError("Falta VERTICE_SESION_SECRET")
    payload = {"exp": int(time.time()) + dias * 86400,
               "nonce": secrets.token_hex(12)}
    cuerpo = _b64(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    firma = _b64(hmac.new(secreto.encode("utf-8"), cuerpo.encode("ascii"),
                          hashlib.sha256).digest())
    return f"{cuerpo}.{firma}"


def leer_token(token: str | None) -> dict | None:
    if not token or "." not in token:
        return None
    cuerpo, firma = token.rsplit(".", 1)
    secreto = _secreto()
    if not secreto:
        return None
    esperada = _b64(hmac.new(secreto.encode("utf-8"), cuerpo.encode("ascii"),
                             hashlib.sha256).digest())
    if not hmac.compare_digest(firma, esperada):
        return None
    try:
        payload = json.loads(_unb64(cuerpo))
    except (ValueError, TypeError):
        return None
    if int(payload.get("exp", 0)) < time.time():
        return None
    return payload


def poner_cookie(respuesta, token: str) -> None:
    respuesta.set_cookie(
        COOKIE, token, max_age=DURACION_DIAS * 86400,
        httponly=True, samesite="strict", path="/",
        secure=os.environ.get("VERTICE_COOKIE_SECURE", "0") == "1",
    )


def borrar_cookie(respuesta) -> None:
    respuesta.delete_cookie(COOKIE, path="/")