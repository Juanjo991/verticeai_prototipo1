"""Gestión de un pedido: editar, concretar o consultar."""
from datetime import datetime, timedelta

from bot import estados
from reportes import fecha, gramos, mes_largo, parsear_fecha, parsear_gramos, parsear_monto, pesos

CANCELAR = ("cancelar", "❌ Cancelar")


def iniciar_edicion(n, venta_id, campo):
    v = n.venta(venta_id)
    if not v or v["estado"] != "borrador":
        return estados.respuesta("Ese pedido ya no está pendiente.",
                                 [("volver", "↩️ Volver")], None)
    datos = {"venta_id": venta_id, "campo": campo, "alias": v["alias"]}
    if campo == "gramos":
        return estados.respuesta("¿Cuántos gramos?", [CANCELAR],
                                 estados.nuevo("pedidos", "gramos", datos))
    if campo == "monto":
        return estados.respuesta("Escribe el monto.", [CANCELAR],
                                 estados.nuevo("pedidos", "monto", datos))
    if campo == "fecha":
        return estados.respuesta(
            "¿Para cuándo?",
            [(f"pedidos:fecha:hoy:{venta_id}", "📅 Hoy"),
             (f"pedidos:fecha:manana:{venta_id}", "📅 Mañana"),
             (f"pedidos:fecha:otro:{venta_id}", "✏️ Otro día"),
             (f"pedidos:fecha:sin:{venta_id}", "⏭️ Sin fecha"), CANCELAR],
            estados.nuevo("pedidos", "fecha", datos),
        )
    return estados.respuesta("Campo desconocido.", [CANCELAR], None)


def iniciar_concretar(n, venta_id):
    v = n.venta(venta_id)
    if not v or v["estado"] != "borrador":
        return estados.respuesta("Ese pedido ya no está pendiente.",
                                 [("volver", "↩️ Volver")], None)
    return estados.respuesta(
        f"Concretar el pedido de {v['alias'] or '—'}: "
        f"{gramos(v['gramos'])} por {pesos(v['monto_clp'])}.\n¿Cómo pagó?",
        [(f"pedidos:pago:efectivo:{venta_id}", "💵 Efectivo"),
         (f"pedidos:pago:transferencia:{venta_id}", "🏦 Transferencia"),
         (f"pedidos:pago:fiado:{venta_id}", "🤝 Fiado"), CANCELAR],
        estados.nuevo("pedidos", "concretar", {"venta_id": venta_id}),
    )


def _editar(n, estado, campo, valor):
    d = estado["datos"]
    res = n.editar_pedido(d["venta_id"], **{campo: valor})
    if not res["ok"]:
        return estados.respuesta(f"No se pudo guardar: {res['error']}",
                                 [CANCELAR], estado)
    return estados.respuesta(
        "Actualizado.",
        [(f"pedidos:ver:{d['venta_id']}", "📦 Ver pedido"), ("menu", "🏠 Menú")],
        None,
    )


def _concretar(n, venta_id, pago):
    res = n.confirmar_pedido(venta_id, pago)
    if not res["ok"]:
        return estados.respuesta(f"No se pudo concretar: {res['error']}",
                                 [("volver", "↩️ Volver")], None)
    v = n.venta(venta_id)
    stock = n.stock()
    texto = (f"Listo. Venta {res['numero_mes']} de {mes_largo(n.hoy()[:7])}.\n"
             f"Stock {gramos(stock['gramos'])}.")
    if pago == "fiado":
        texto += f"\nQuedó debiendo {pesos(v['monto_clp'])}."
    return estados.respuesta(
        texto,
        [("ir:pedidos", "📦 Ver pedidos"), ("menu", "🏠 Menú")],
        None,
    )


def texto(n, estado, entrada):
    paso = estado["paso"]

    if paso == "gramos":
        g = parsear_gramos(entrada)
        if g is None:
            return estados.respuesta("No entendí. Escríbelo así: 200, 200 g o 0,2 kg.",
                                     [CANCELAR], estado)
        return _editar(n, estado, "gramos", g)

    if paso == "monto":
        m = parsear_monto(entrada)
        if m is None:
            return estados.respuesta("No entendí. Escríbelo así: 4000, 4.000 o 4k.",
                                     [CANCELAR], estado)
        return _editar(n, estado, "monto", m)

    if paso == "fecha_otro":
        f = parsear_fecha(entrada)
        if f is None:
            return estados.respuesta("No entendí. Escríbelo así: 21/11/2026.",
                                     [CANCELAR], estado)
        return _editar(n, estado, "fecha_entrega", f)

    return estados.respuesta("Usa los botones.", [CANCELAR], estado)


def boton(n, estado, callback):
    d = estado["datos"]

    if callback in ("cancelar", "menu"):
        return estados.respuesta("", [], None)

    if callback.startswith("pedidos:fecha:"):
        partes = callback.split(":")
        opcion, venta_id = partes[2], int(partes[3])
        if opcion == "hoy":
            return _editar(n, estado, "fecha_entrega", n.hoy())
        if opcion == "manana":
            manana = (datetime.fromisoformat(n.hoy()) + timedelta(days=1)).date().isoformat()
            return _editar(n, estado, "fecha_entrega", manana)
        if opcion == "sin":
            return _editar(n, estado, "fecha_entrega", None)
        if opcion == "otro":
            return estados.respuesta("Escríbela así: 21/11/2026.", [CANCELAR],
                                     estados.nuevo("pedidos", "fecha_otro",
                                                   {"venta_id": venta_id}))

    if callback.startswith("pedidos:pago:"):
        partes = callback.split(":")
        pago, venta_id = partes[2], int(partes[3])
        return _concretar(n, venta_id, pago)

    return estados.respuesta("Usa los botones.", [CANCELAR], estado)
