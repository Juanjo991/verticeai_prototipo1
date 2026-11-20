"""Consumo personal rápido: botones de 1, 2 o 3 gramos, u otro.

Solo pide gramos. El costo lo calcula el núcleo con el promedio del momento.
"""
from bot import estados
from reportes import gramos, parsear_gramos

CANCELAR = ("cancelar", "❌ Cancelar")


def iniciar():
    return estados.respuesta(
        "¿Cuánto te fumaste?",
        [("consumo:g:1", "1 g"), ("consumo:g:2", "2 g"), ("consumo:g:3", "3 g"),
         ("consumo:otro", "✏️ Otro"), CANCELAR],
        estados.nuevo("consumo", "gramos"),
    )


def _confirmar(n, estado, gramos_cantidad):
    stock = n.stock()["gramos"]
    return estados.respuesta(
        f"Consumo personal de {gramos(gramos_cantidad)}.\n"
        f"Stock {gramos(stock)} → {gramos(stock - gramos_cantidad)}.",
        [("consumo:guardar", "✅ Guardar"), CANCELAR],
        estados.nuevo("consumo", "confirmar",
                      {"gramos": gramos_cantidad}),
    )


def texto(n, estado, entrada):
    if estado["paso"] != "gramos":
        return estados.respuesta("Usa los botones.", [CANCELAR], estado)
    cantidad = parsear_gramos(entrada)
    if cantidad is None:
        return estados.respuesta(
            "No entendí. Escríbelo así: 1, 2 g o 0,3 kg.",
            [CANCELAR], estado,
        )
    return _confirmar(n, estado, cantidad)


def boton(n, estado, callback):
    if callback in ("cancelar", "menu"):
        return estados.respuesta("", [], None)

    if callback.startswith("consumo:g:"):
        cantidad = int(callback.split(":")[-1])
        return _confirmar(n, estado, cantidad)

    if callback == "consumo:otro":
        return estados.respuesta("¿Cuántos gramos?", [CANCELAR],
                                 estados.nuevo("consumo", "gramos"))

    if callback == "consumo:guardar":
        cantidad = estado["datos"]["gramos"]
        res = n.registrar_ajuste("faltante", cantidad, "consumo personal")
        if not res["ok"]:
            return estados.respuesta(f"No se pudo guardar: {res['error']}",
                                     [CANCELAR], estado)
        stock = n.stock()["gramos"]
        return estados.respuesta(
            f"Listo. Consumo de {gramos(cantidad)} anotado.\n"
            f"Stock {gramos(stock)}.",
            [("a:consumo", "🚬 Anotar otro"),
             (f"anular:ajuste:{res['id']}", "🗑️ Anular"), ("menu", "🏠 Menú")],
            None,
        )

    return estados.respuesta("Usa los botones.", [CANCELAR], estado)
