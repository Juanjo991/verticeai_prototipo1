"""Flujo de venta. Funciones puras: reciben estado y entrada, devuelven respuesta.

No saben de Telegram. El bot solo traduce mensajes y botones a estas funciones.
"""
from bot import estados
from reportes import gramos, mes_largo, parsear_gramos, parsear_monto, pesos

CANCELAR = ("cancelar", "❌ Cancelar")
FORMAS = ("efectivo", "transferencia", "fiado")


# ----------------------------------------------------------------------
# Pantallas
# ----------------------------------------------------------------------
def _pedir_monto(n, estado, confirmar_despues=False):
    calc = n.calcular_venta(estado["datos"]["gramos"], None)
    datos = {**estado["datos"], "sugerencia": calc["monto_clp"]}
    if confirmar_despues or datos.get("confirmar_despues_de_monto"):
        datos["confirmar_despues_de_monto"] = True
    texto = (
        f"{gramos(calc['gramos'])}. ¿En cuánto lo cerraste?\n"
        f"Referencia: {gramos(calc['gramos'])} × "
        f"{pesos(calc['precio_referencia_gramo'])} = {pesos(calc['monto_clp'])}"
    )
    return estados.respuesta(
        texto,
        [("venta:usar", f"✅ Usar {pesos(calc['monto_clp'])}"),
         ("venta:otro", "✏️ Otro monto"), CANCELAR],
        estados.nuevo("venta", "monto", datos),
    )


def _pedir_cliente(estado, confirmar_despues=False):
    datos = dict(estado["datos"])
    if confirmar_despues:
        datos["confirmar_despues_de_cliente"] = True
    return estados.respuesta(
        "¿A quién?",
        [("venta:anonimo", "👤 Anónimo"), ("venta:buscar", "🔍 Buscar"),
         ("venta:nuevo", "➕ Nuevo"), CANCELAR],
        estados.nuevo("venta", "cliente", datos),
    )


def _pedir_pago(estado):
    datos = dict(estado["datos"])
    botones = [("venta:pago:efectivo", "💵 Efectivo"),
               ("venta:pago:transferencia", "🏦 Transferencia")]
    if datos.get("persona_id") is not None:
        botones.append(("venta:pago:fiado", "🤝 Fiado"))
    botones.append(CANCELAR)
    return estados.respuesta("¿Cómo pagó?", botones,
                             estados.nuevo("venta", "pago", datos))


def _modo_confirmar(estado, datos):
    return estados.nuevo("venta", "confirmar", datos)


def _confirmar(n, estado):
    d = estado["datos"]
    calc = n.calcular_venta(d["gramos"], d["monto"])
    stock_antes = calc["stock_gramos"]
    stock_despues = stock_antes - d["gramos"]
    alias = d.get("alias") or "Anónimo"
    texto = (
        f"Venta de {mes_largo(n.hoy()[:7])}.\n"
        f"{gramos(d['gramos'])} por {pesos(d['monto'])}.\n"
        f"Cliente: {alias}.\n"
        f"Pago: {d['forma_pago']}.\n\n"
        f"Costo {pesos(calc['costo_total_clp'])} · Margen {pesos(calc['margen_clp'])}.\n"
        f"Stock {gramos(stock_antes)} → {gramos(stock_despues)}."
    )
    return estados.respuesta(
        texto,
        [("venta:guardar", "✅ Guardar"), ("venta:corregir", "✏️ Corregir"), CANCELAR],
        _modo_confirmar(estado, d),
    )


def _guardar(n, estado):
    d = estado["datos"]
    res = n.registrar_venta(
        persona_id=d.get("persona_id"), gramos=d["gramos"], monto=d["monto"],
        forma_pago=d["forma_pago"],
    )
    if not res["ok"]:
        return estados.respuesta(f"No se pudo guardar: {res['error']}",
                                 [CANCELAR], estado)
    stock = n.stock()
    caja = n.caja()
    texto = (
        f"Listo. Venta {res['numero_mes']} de {mes_largo(n.hoy()[:7])}.\n"
        f"Stock {gramos(stock['gramos'])} · Caja del mes {pesos(caja['caja'])}."
    )
    if d["forma_pago"] == "fiado":
        texto += f"\nQuedó debiendo {pesos(d['monto'])}."
    return estados.respuesta(
        texto,
        [("a:venta", "💵 Anotar otra venta"),
         (f"anular:venta:{res['venta_id']}", "🗑️ Anular"), ("menu", "🏠 Menú")],
        None,
    )


def _buscar(n, estado, texto):
    d = estado["datos"]
    encontrados = n.buscar_persona(texto)
    if len(encontrados) == 1:
        p = encontrados[0]
        datos = {**d, "persona_id": p["id"], "alias": p["alias"]}
        if d.get("confirmar_despues_de_cliente"):
            return _confirmar(n, _modo_confirmar(estado, datos))
        return _pedir_pago(estados.nuevo("venta", "pago", datos))
    if not encontrados:
        datos = {**d, "alias_buscado": (texto or "").strip()}
        return estados.respuesta(
            f"No encontré a {texto}. ¿Lo creo?",
            [("venta:crear", "➕ Crear"), ("venta:buscar", "🔍 Buscar otra vez"),
             ("venta:anonimo", "👤 Anónimo"), CANCELAR],
            estados.nuevo("venta", "cliente", datos),
        )
    botones = [(f"venta:cliente:{p['id']}", p["alias"]) for p in encontrados[:6]]
    botones += [("venta:buscar", "🔍 Buscar otra vez"), CANCELAR]
    return estados.respuesta("Encontré varios. ¿Cuál?", botones,
                             estados.nuevo("venta", "cliente", dict(d)))


def iniciar():
    return estados.respuesta("¿Cuántos gramos?", [CANCELAR],
                             estados.nuevo("venta", "gramos"))


# ----------------------------------------------------------------------
# Entradas
# ----------------------------------------------------------------------
def texto(n, estado, entrada):
    paso = estado["paso"]
    d = estado["datos"]

    if paso == "gramos":
        g = parsear_gramos(entrada)
        if g is None:
            return estados.respuesta(
                "No entendí. Escríbelo así: 300, 300 g o 0,3 kg.",
                [CANCELAR], estado,
            )
        calc = n.calcular_venta(g, None)
        datos = {**d, "gramos": g}
        datos.pop("monto", None)
        if d.get("corrigiendo") == "gramos":
            datos.pop("corrigiendo", None)
            datos["confirmar_despues_de_monto"] = True
        if calc["excede_stock"]:
            return estados.respuesta(
                f"Tienes {gramos(calc['stock_gramos'])} anotados y quieres vender "
                f"{gramos(g)}. ¿Seguir?",
                [("venta:si_stock", "✅ Sí, vender"),
                 ("venta:otro_gramos", "✏️ Corregir"), CANCELAR],
                estados.nuevo("venta", "confirmar_stock", datos),
            )
        return _pedir_monto(n, estados.nuevo("venta", "monto", datos),
                            confirmar_despues=datos.get("confirmar_despues_de_monto", False))

    if paso == "monto":
        m = parsear_monto(entrada)
        if m is None:
            return estados.respuesta(
                "No entendí. Escríbelo así: 6000, 6.000 o 6k.",
                [CANCELAR], estado,
            )
        datos = {**d, "monto": m}
        if datos.get("confirmar_despues_de_monto"):
            datos.pop("confirmar_despues_de_monto", None)
            return _confirmar(n, _modo_confirmar(estado, datos))
        return _pedir_cliente(estados.nuevo("venta", "monto", datos))

    if paso in ("cliente", "cliente_buscar"):
        return _buscar(n, estado, entrada)

    if paso == "cliente_nuevo":
        alias = (entrada or "").strip()
        if not alias:
            return estados.respuesta("El alias no puede estar vacío.",
                                     [CANCELAR], estado)
        res = n.crear_persona(alias)
        if not res["ok"]:
            return estados.respuesta(res["error"], [CANCELAR], estado)
        p = res["persona"]
        datos = {**d, "persona_id": p["id"], "alias": p["alias"]}
        if d.get("confirmar_despues_de_cliente"):
            return _confirmar(n, _modo_confirmar(estado, datos))
        return _pedir_pago(estados.nuevo("venta", "pago", datos))

    return estados.respuesta("Usa los botones.", [CANCELAR], estado)


def boton(n, estado, callback):
    d = estado["datos"]

    if callback in ("cancelar", "menu"):
        return estados.respuesta("", [], None)

    if callback == "venta:si_stock":
        return _pedir_monto(n, estados.nuevo("venta", "monto", dict(d)),
                            confirmar_despues=d.get("confirmar_despues_de_monto", False))

    if callback == "venta:otro_gramos":
        datos = {k: v for k, v in d.items() if k != "gramos"}
        return estados.respuesta("¿Cuántos gramos?", [CANCELAR],
                                 estados.nuevo("venta", "gramos", datos))

    if callback == "venta:usar":
        datos = {**d, "monto": d.get("sugerencia", 0)}
        if datos.get("confirmar_despues_de_monto"):
            datos.pop("confirmar_despues_de_monto", None)
            return _confirmar(n, _modo_confirmar(estado, datos))
        return _pedir_cliente(estados.nuevo("venta", "monto", datos))

    if callback == "venta:otro":
        return estados.respuesta("Escribe el monto.",
                                 [CANCELAR], estados.nuevo("venta", "monto", dict(d)))

    if callback == "venta:anonimo":
        datos = {**d, "persona_id": None, "alias": "Anónimo"}
        if d.get("confirmar_despues_de_cliente"):
            return _confirmar(n, _modo_confirmar(estado, datos))
        return _pedir_pago(estados.nuevo("venta", "pago", datos))

    if callback == "venta:buscar":
        return estados.respuesta("Escribe el alias.",
                                 [CANCELAR],
                                 estados.nuevo("venta", "cliente_buscar", dict(d)))

    if callback == "venta:nuevo":
        return estados.respuesta("¿Cómo lo llamas?",
                                 [CANCELAR],
                                 estados.nuevo("venta", "cliente_nuevo", dict(d)))

    if callback == "venta:crear":
        alias = d.get("alias_buscado", "")
        res = n.crear_persona(alias)
        if not res["ok"]:
            return estados.respuesta(res["error"], [CANCELAR], estado)
        p = res["persona"]
        datos = {**d, "persona_id": p["id"], "alias": p["alias"]}
        if d.get("confirmar_despues_de_cliente"):
            return _confirmar(n, _modo_confirmar(estado, datos))
        return _pedir_pago(estados.nuevo("venta", "pago", datos))

    if callback.startswith("venta:cliente:"):
        persona_id = int(callback.split(":")[-1])
        p = n.persona(persona_id)
        if not p:
            return estados.respuesta("No encontré a ese cliente.",
                                     [CANCELAR], estado)
        datos = {**d, "persona_id": p["id"], "alias": p["alias"]}
        if d.get("confirmar_despues_de_cliente"):
            return _confirmar(n, _modo_confirmar(estado, datos))
        return _pedir_pago(estados.nuevo("venta", "pago", datos))

    if callback.startswith("venta:pago:"):
        forma = callback.split(":")[-1]
        if forma not in FORMAS:
            return estados.respuesta("Forma de pago desconocida.",
                                     [CANCELAR], estado)
        if forma == "fiado" and d.get("persona_id") is None:
            return _pedir_cliente(estados.nuevo("venta", "cliente", dict(d)))
        datos = {**d, "forma_pago": forma}
        return _confirmar(n, _modo_confirmar(estado, datos))

    if callback == "venta:guardar":
        return _guardar(n, estado)

    if callback == "venta:corregir":
        return estados.respuesta(
            "¿Qué quieres cambiar?",
            [("venta:corregir:gramos", "⚖️ Gramos"),
             ("venta:corregir:monto", "💵 Monto"),
             ("venta:corregir:cliente", "👤 Cliente"),
             ("venta:corregir:pago", "💳 Pago"),
             ("venta:volver", "↩️ Volver a la confirmación")],
            estados.nuevo("venta", "corregir", dict(d)),
        )

    if callback == "venta:corregir:gramos":
        datos = {k: v for k, v in d.items() if k != "monto"}
        datos["corrigiendo"] = "gramos"
        return estados.respuesta("¿Cuántos gramos?", [CANCELAR],
                                 estados.nuevo("venta", "gramos", datos))

    if callback == "venta:corregir:monto":
        datos = {**d, "confirmar_despues_de_monto": True}
        return estados.respuesta("Escribe el monto.", [CANCELAR],
                                 estados.nuevo("venta", "monto", datos))

    if callback == "venta:corregir:cliente":
        datos = {**d, "confirmar_despues_de_cliente": True}
        return _pedir_cliente(estados.nuevo("venta", "cliente", datos))

    if callback == "venta:corregir:pago":
        return _pedir_pago(estados.nuevo("venta", "pago", dict(d)))

    if callback == "venta:volver":
        return _confirmar(n, estados.nuevo("venta", "confirmar", dict(d)))

    return estados.respuesta("Usa los botones.", [CANCELAR], estado)
