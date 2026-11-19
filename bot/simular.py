"""Simulador de la conversación, sin Telegram.

Uso:
    python3 bot/simular.py
    python3 -m bot.simular

Trabaja sobre la base real del repo (negocio.db). Escribe salir para terminar.
"""
import sys
from pathlib import Path

if __package__ in (None, ""):
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from bot import menu
from bot.flujos import consumo, venta
from nucleo import Nucleo


def mostrar(texto, botones):
    print()
    if texto:
        print(texto)
    for i, (_, etiqueta) in enumerate(botones, 1):
        print(f"  {i}. {etiqueta}")


def elegir(botones, entrada):
    if not entrada.isdigit():
        return None
    i = int(entrada)
    return botones[i - 1][0] if 1 <= i <= len(botones) else None


def pantalla(nombre):
    p = menu.PANTALLAS[nombre]
    return p.texto, menu.botones_de(nombre)


def main():
    try:
        n = Nucleo()
    except FileNotFoundError as ex:
        print(ex)
        return 1

    estado = None
    texto, botones = pantalla("inicio")
    mostrar(texto, botones)

    while True:
        try:
            entrada = input("\n> ").strip()
        except (EOFError, KeyboardInterrupt):
            print()
            break
        if entrada.lower() in ("salir", "exit", "quit"):
            break

        callback = elegir(botones, entrada)

        if estado is not None:
            if callback is None:
                if estado["flujo"] == "venta":
                    r = venta.texto(n, estado, entrada)
                else:
                    r = consumo.texto(n, estado, entrada)
            elif callback in ("cancelar", "menu"):
                estado = None
                texto, botones = pantalla("inicio")
                mostrar(texto, botones)
                continue
            elif estado["flujo"] == "venta":
                r = venta.boton(n, estado, callback)
            else:
                r = consumo.boton(n, estado, callback)
            estado = r["estado"]
            texto, botones = r["texto"], r["botones"]
            mostrar(texto, botones)
            continue

        if callback is None:
            print("Usa los botones o escribe salir.")
            continue

        if callback in ("menu", "volver"):
            texto, botones = pantalla("inicio")
            mostrar(texto, botones)
            continue

        if callback.startswith("ir:"):
            texto, botones = pantalla(callback.split(":")[1])
            mostrar(texto, botones)
            continue

        if callback.startswith("a:"):
            flujo = menu.ACCIONES.get(callback)
            if flujo == "venta":
                r = venta.iniciar()
            elif flujo == "consumo":
                r = consumo.iniciar()
            else:
                print("Todavía no está implementado.")
                continue
            estado = r["estado"]
            texto, botones = r["texto"], r["botones"]
            mostrar(texto, botones)
            continue

        if callback.startswith("pend:"):
            print(f"{menu.PENDIENTES[callback]}: todavía no está implementado.")
            continue

        print("Opción desconocida.")

    n.cerrar()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
