"""Anular un movimiento: pregunta el motivo y lo anula. Funciones puras.

ADR-0007: nada se borra, se anula con motivo. El motivo lo elige el dueño:
error de tipeo, duplicada, devolución u otro escrito. Sirve para cualquier
movimiento (venta, compra, gasto, ajuste, pago, etc.).
"""
from bot import estados

CANCELAR = ("cancelar", "❌ Cancelar")

MOTIVOS = (
    ("anular:motivo:tipeo", "✏️ Error de tipeo"),
    ("anular:motivo:duplicada", "📑 Duplicada"),
    ("anular:motivo:devolucion", "↩️ Devolución"),
    ("anular:motivo:otro", "📝 Otro"),
)
ETIQUETAS = {
    "tipeo": "error de tipeo",
    "duplicada": "duplicada",
    "devolucion": "devolución",
}

# Tabla del historial -> función del núcleo. Lista cerrada a propósito.
TABLAS = {
    "venta": "anular_venta",
    "compra": "anular_compra",
    "gasto": "anular_gasto",
    "gasto_personal": "anular_gasto_personal",
    "ingreso": "anular_ingreso",
    "ajuste": "anular_ajuste",
    "distribucion": "anular_distribucion",
    "transferencia": "anular_transferencia",
    "pago": "anular_pago",
}


def iniciar(n, callback):
    """callback viene como 'anular:{tabla}:{id}' desde un botón de resultado."""
    partes = callback.split(":")
    if len(partes) != 3 or partes[1] not in TABLAS:
        return estados.respuesta("No sé anular eso.", [("menu", "🏠 Menú")], None)
    return estados.respuesta(
        "¿Por qué lo anulas? Deja de contar, la fila queda.",
        list(MOTIVOS) + [CANCELAR],
        estados.nuevo("anular", "motivo",
                      {"tabla": partes[1], "id": partes[2]}),
    )


def boton(n, estado, callback):
    d = estado["datos"]

    if callback in ("cancelar", "menu"):
        return estados.respuesta("", [], None)

    if callback == "anular:motivo:otro":
        return estados.respuesta("Escribe el motivo.", [CANCELAR],
                                 estados.nuevo("anular", "motivo_texto", dict(d)))

    if callback.startswith("anular:motivo:"):
        clave = callback.split(":")[-1]
        return _anular(n, d, ETIQUETAS.get(clave, clave))

    return estados.respuesta("Usa los botones.", [CANCELAR], estado)


def texto(n, estado, entrada):
    if estado["paso"] != "motivo_texto":
        return estados.respuesta("Usa los botones.", [CANCELAR], estado)
    motivo = (entrada or "").strip()
    if not motivo:
        return estados.respuesta("El motivo no puede estar vacío.", [CANCELAR], estado)
    return _anular(n, estado["datos"], motivo)


def _anular(n, d, motivo):
    funcion = getattr(n, TABLAS[d["tabla"]])
    res = funcion(int(d["id"]), motivo)
    if not res["ok"]:
        return estados.respuesta(res["error"], [("menu", "🏠 Menú")], None)
    return estados.respuesta(
        "Anulado. Deja de contar, la fila queda.",
        [("menu", "🏠 Menú")], None,
    )