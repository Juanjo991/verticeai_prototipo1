"""Simulador de la conversación: el bot completo en la terminal, sin Telegram.

Uso:
    python3 -m bot.simular

Usa la misma sesión y navegación que el bot real (bot/sesion.py): todo lo que
se puede hacer en Telegram se puede hacer acá, sin excepciones. Trabaja sobre
la base del repo (negocio.db) o la de VERTICE_DATOS si está definida.

Escribe el número de un botón para apretarlo, texto libre para responder,
/menu para volver al inicio y salir para terminar.
"""
import sys
from pathlib import Path

if __package__ in (None, ""):
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from bot.sesion import Sesion
from nucleo import Nucleo


def mostrar(r):
    print()
    if r["texto"]:
        print(r["texto"])
    for i, (_, etiqueta) in enumerate(r["botones"], 1):
        print(f"  {i}. {etiqueta}")


def main():
    try:
        n = Nucleo()
    except FileNotFoundError as ex:
        print(ex)
        return 1

    s = Sesion(n)
    r = s.inicio()
    mostrar(r)

    while True:
        try:
            entrada = input("\n> ").strip()
        except (EOFError, KeyboardInterrupt):
            print()
            break
        if entrada.lower() in ("salir", "exit", "quit"):
            break
        if entrada in ("/menu", "/start", "/cancel"):
            r = s.inicio()
        elif entrada.isdigit() and 1 <= int(entrada) <= len(r["botones"]):
            r = s.callback(r["botones"][int(entrada) - 1][0])
        else:
            r = s.texto(entrada)
        mostrar(r)

    n.cerrar()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())