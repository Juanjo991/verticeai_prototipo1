"""Cobrar una deuda: monto total o parcial, y medio de pago."""
from bot import estados
from reportes import parsear_monto, pesos

CANCELAR = ("cancelar", "❌ Cancelar")


def iniciar(n, venta_id):
    v = n.venta(venta_id)
    if not v or v["saldo"] <= 0:
        return estados.respuesta("Esa venta no tiene deuda.",
                                 [("volver", "↩️ Volver")], None)
    return estados.respuesta(
        f"{v['alias'] or 'Sin cliente'} debe {pesos(v['saldo'])}.\n"
        "¿Cuánto te pagó?",
        [("cobrar:todo", f"✅ Cobrar {pesos(v['saldo'])}"),
         ("cobrar:otro", "✏️ Otro monto"), CANCELAR],
        estados.nuevo("cobrar", "monto",
                      {"venta_id": venta_id, "saldo": v["saldo"],
                       "alias": v["alias"]}),
    )


def _pedir_medio(estado):
    return estados.respuesta(
        "¿Cómo te pagó?",
        [("cobrar:medio:efectivo", "💵 Efectivo"),
         ("cobrar:medio:transferencia", "🏦 Transferencia"), CANCELAR],
        estados.nuevo("cobrar", "medio", dict(estado["datos"])),
    )


def _confirmar(n, estado):
    d = estado["datos"]
    texto = (f"Cobro de {pesos(d['monto'])} a {d.get('alias') or 'Sin cliente'}.\n"
             f"Saldo: {pesos(d['saldo'])} → {pesos(d['saldo'] - d['monto'])}.")
    return estados.respuesta(
        texto,
        [("cobrar:guardar", "✅ Guardar"), CANCELAR],
        estados.nuevo("cobrar", "confirmar", d),
    )


def _guardar(n, estado):
    d = estado["datos"]
    res = n.registrar_pago(d["venta_id"], d["monto"], medio=d["medio"])
    if not res["ok"]:
        return estados.respuesta(f"No se pudo guardar: {res['error']}",
                                 [CANCELAR], estado)
    return estados.respuesta(
        f"Cobrado. Saldo: {pesos(res['saldo'])}.",
        [("cobrar:pag:1", "💰 Cobrar otra"),
         (f"anular:pago:{res['pago_id']}", "🗑️ Anular"), ("menu", "🏠 Menú")],
        None,
    )


def texto(n, estado, entrada):
    if estado["paso"] != "monto":
        return estados.respuesta("Usa los botones.", [CANCELAR], estado)
    m = parsear_monto(entrada)
    if m is None:
        return estados.respuesta("No entendí. Escríbelo así: 2000, 2.000 o 2k.",
                                 [CANCELAR], estado)
    if m <= 0 or m > estado["datos"]["saldo"]:
        return estados.respuesta(
            f"Tiene que ser mayor que cero y no superar {pesos(estado['datos']['saldo'])}.",
            [CANCELAR], estado)
    datos = {**estado["datos"], "monto": m}
    return _pedir_medio(estados.nuevo("cobrar", "medio", datos))


def boton(n, estado, callback):
    d = estado["datos"]

    if callback in ("cancelar", "menu"):
        return estados.respuesta("", [], None)

    if callback == "cobrar:todo":
        datos = {**d, "monto": d["saldo"]}
        return _pedir_medio(estados.nuevo("cobrar", "medio", datos))

    if callback == "cobrar:otro":
        return estados.respuesta("Escribe el monto.", [CANCELAR],
                                 estados.nuevo("cobrar", "monto", dict(d)))

    if callback.startswith("cobrar:medio:"):
        medio = callback.split(":")[-1]
        datos = {**d, "medio": medio}
        return _confirmar(n, estados.nuevo("cobrar", "confirmar", datos))

    if callback == "cobrar:guardar":
        return _guardar(n, estado)

    return estados.respuesta("Usa los botones.", [CANCELAR], estado)
