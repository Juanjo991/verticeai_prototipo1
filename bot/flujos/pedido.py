"""Flujo de pedido: gramos, monto, cliente y fecha de entrega.

No descuenta stock hasta que se concreta. El cliente es obligatorio.
"""
from datetime import datetime, timedelta

from bot import estados
from reportes import fecha, gramos, parsear_fecha, parsear_gramos, parsear_monto, pesos

CANCELAR = ("cancelar", "❌ Cancelar")


def iniciar():
    return estados.respuesta("¿Cuántos gramos?", [CANCELAR],
                             estados.nuevo("pedido", "gramos"))


def _pedir_monto(n, estado, confirmar_despues=False):
    calc = n.calcular_venta(estado["datos"]["gramos"], None)
    datos = {**estado["datos"], "sugerencia": calc["monto_clp"]}
    if confirmar_despues or datos.get("confirmar_despues_de_monto"):
        datos["confirmar_despues_de_monto"] = True
    return estados.respuesta(
        f"{gramos(calc['gramos'])}. ¿En cuánto lo cerraste?\n"
        f"Referencia: {gramos(calc['gramos'])} × "
        f"{pesos(calc['precio_referencia_gramo'])} = {pesos(calc['monto_clp'])}",
        [("pedido:usar", f"✅ Usar {pesos(calc['monto_clp'])}"),
         ("pedido:otro", "✏️ Otro monto"), CANCELAR],
        estados.nuevo("pedido", "monto", datos),
    )


def _pedir_cliente(estado, confirmar_despues=False):
    datos = dict(estado["datos"])
    if confirmar_despues:
        datos["confirmar_despues_de_cliente"] = True
    return estados.respuesta(
        "¿Para quién es el pedido?",
        [("pedido:buscar", "🔍 Buscar"), ("pedido:nuevo", "➕ Nuevo"), CANCELAR],
        estados.nuevo("pedido", "cliente", datos),
    )


def _pedir_fecha(estado):
    return estados.respuesta(
        "¿Para cuándo lo quiere?",
        [("pedido:fecha:hoy", "📅 Hoy"), ("pedido:fecha:manana", "📅 Mañana"),
         ("pedido:fecha:otro", "✏️ Otro día"),
         ("pedido:fecha:sin", "⏭️ Sin fecha"), CANCELAR],
        estados.nuevo("pedido", "fecha", dict(estado["datos"])),
    )


def _confirmar(n, estado):
    d = estado["datos"]
    cuando = (f"para el {fecha(d['fecha_entrega'])}"
              if d.get("fecha_entrega") else "sin fecha")
    texto = (
        f"Pedido {cuando}.\n"
        f"{gramos(d['gramos'])} por {pesos(d['monto'])}.\n"
        f"Cliente: {d.get('alias') or '—'}.\n\n"
        "No descuenta stock todavía."
    )
    return estados.respuesta(
        texto,
        [("pedido:guardar", "✅ Guardar"), ("pedido:corregir", "✏️ Corregir"), CANCELAR],
        estados.nuevo("pedido", "confirmar", d),
    )


def _guardar(n, estado):
    d = estado["datos"]
    res = n.crear_pedido(persona_id=d.get("persona_id"), gramos=d["gramos"],
                         monto=d["monto"], fecha_entrega=d.get("fecha_entrega"))
    if not res["ok"]:
        return estados.respuesta(f"No se pudo guardar: {res['error']}",
                                 [CANCELAR], estado)
    cuando = (f"para el {fecha(d['fecha_entrega'])}"
              if d.get("fecha_entrega") else "sin fecha")
    return estados.respuesta(
        f"Listo. Pedido {cuando} guardado.\nNo descuenta stock.",
        [("a:pedido", "📦 Anotar otro pedido"), ("menu", "🏠 Menú")],
        None,
    )


def _buscar(n, estado, texto):
    d = estado["datos"]
    encontrados = n.buscar_persona(texto)
    if len(encontrados) == 1:
        p = encontrados[0]
        datos = {**d, "persona_id": p["id"], "alias": p["alias"]}
        if d.get("confirmar_despues_de_cliente"):
            return _confirmar(n, estados.nuevo("pedido", "confirmar", datos))
        return _pedir_fecha(estados.nuevo("pedido", "fecha", datos))
    if not encontrados:
        datos = {**d, "alias_buscado": (texto or "").strip()}
        return estados.respuesta(
            f"No encontré a {texto}. ¿Lo creo?",
            [("pedido:crear", "➕ Crear"),
             ("pedido:buscar", "🔍 Buscar otra vez"), CANCELAR],
            estados.nuevo("pedido", "cliente", datos),
        )
    botones = [(f"pedido:cliente:{p['id']}", p["alias"]) for p in encontrados[:6]]
    botones += [("pedido:buscar", "🔍 Buscar otra vez"), CANCELAR]
    return estados.respuesta("Encontré varios. ¿Cuál?", botones,
                             estados.nuevo("pedido", "cliente", dict(d)))


def texto(n, estado, entrada):
    paso = estado["paso"]
    d = estado["datos"]

    if paso == "gramos":
        g = parsear_gramos(entrada)
        if g is None:
            return estados.respuesta(
                "No entendí. Escríbelo así: 300, 300 g o 0,3 kg.",
                [CANCELAR], estado)
        datos = {**d, "gramos": g}
        datos.pop("monto", None)
        if d.get("corrigiendo") == "gramos":
            datos.pop("corrigiendo", None)
            datos["confirmar_despues_de_monto"] = True
        return _pedir_monto(n, estados.nuevo("pedido", "monto", datos),
                            confirmar_despues=datos.get("confirmar_despues_de_monto", False))

    if paso == "monto":
        m = parsear_monto(entrada)
        if m is None:
            return estados.respuesta(
                "No entendí. Escríbelo así: 6000, 6.000 o 6k.",
                [CANCELAR], estado)
        datos = {**d, "monto": m}
        if datos.get("confirmar_despues_de_monto"):
            datos.pop("confirmar_despues_de_monto", None)
            return _confirmar(n, estados.nuevo("pedido", "confirmar", datos))
        return _pedir_cliente(estados.nuevo("pedido", "monto", datos))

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
            return _confirmar(n, estados.nuevo("pedido", "confirmar", datos))
        return _pedir_fecha(estados.nuevo("pedido", "fecha", datos))

    if paso == "fecha_otro":
        f = parsear_fecha(entrada)
        if f is None:
            return estados.respuesta("No entendí. Escríbelo así: 21/11/2026.",
                                     [CANCELAR], estado)
        return _confirmar(n, estados.nuevo("pedido", "confirmar",
                                           {**d, "fecha_entrega": f}))

    return estados.respuesta("Usa los botones.", [CANCELAR], estado)


def boton(n, estado, callback):
    d = estado["datos"]

    if callback in ("cancelar", "menu"):
        return estados.respuesta("", [], None)

    if callback == "pedido:usar":
        datos = {**d, "monto": d.get("sugerencia", 0)}
        if datos.get("confirmar_despues_de_monto"):
            datos.pop("confirmar_despues_de_monto", None)
            return _confirmar(n, estados.nuevo("pedido", "confirmar", datos))
        return _pedir_cliente(estados.nuevo("pedido", "monto", datos))

    if callback == "pedido:otro":
        return estados.respuesta("Escribe el monto.", [CANCELAR],
                                 estados.nuevo("pedido", "monto", dict(d)))

    if callback == "pedido:buscar":
        return estados.respuesta("Escribe el alias.", [CANCELAR],
                                 estados.nuevo("pedido", "cliente_buscar", dict(d)))

    if callback == "pedido:nuevo":
        return estados.respuesta("¿Cómo lo llamas?", [CANCELAR],
                                 estados.nuevo("pedido", "cliente_nuevo", dict(d)))

    if callback == "pedido:crear":
        res = n.crear_persona(d.get("alias_buscado", ""))
        if not res["ok"]:
            return estados.respuesta(res["error"], [CANCELAR], estado)
        p = res["persona"]
        datos = {**d, "persona_id": p["id"], "alias": p["alias"]}
        if d.get("confirmar_despues_de_cliente"):
            return _confirmar(n, estados.nuevo("pedido", "confirmar", datos))
        return _pedir_fecha(estados.nuevo("pedido", "fecha", datos))

    if callback.startswith("pedido:cliente:"):
        persona_id = int(callback.split(":")[-1])
        p = n.persona(persona_id)
        if not p:
            return estados.respuesta("No encontré a ese cliente.",
                                     [CANCELAR], estado)
        datos = {**d, "persona_id": p["id"], "alias": p["alias"]}
        if d.get("confirmar_despues_de_cliente"):
            return _confirmar(n, estados.nuevo("pedido", "confirmar", datos))
        return _pedir_fecha(estados.nuevo("pedido", "fecha", datos))

    if callback == "pedido:fecha:hoy":
        return _confirmar(n, estados.nuevo("pedido", "confirmar",
                                           {**d, "fecha_entrega": n.hoy()}))

    if callback == "pedido:fecha:manana":
        manana = (datetime.fromisoformat(n.hoy()) + timedelta(days=1)).date().isoformat()
        return _confirmar(n, estados.nuevo("pedido", "confirmar",
                                           {**d, "fecha_entrega": manana}))

    if callback == "pedido:fecha:otro":
        return estados.respuesta("Escríbela así: 21/11/2026.", [CANCELAR],
                                 estados.nuevo("pedido", "fecha_otro", dict(d)))

    if callback == "pedido:fecha:sin":
        return _confirmar(n, estados.nuevo("pedido", "confirmar",
                                           {**d, "fecha_entrega": None}))

    if callback == "pedido:guardar":
        return _guardar(n, estado)

    if callback == "pedido:corregir":
        return estados.respuesta(
            "¿Qué quieres cambiar?",
            [("pedido:corregir:gramos", "⚖️ Gramos"),
             ("pedido:corregir:monto", "💵 Monto"),
             ("pedido:corregir:cliente", "👤 Cliente"),
             ("pedido:corregir:fecha", "📅 Fecha"),
             ("pedido:volver", "↩️ Volver a la confirmación")],
            estados.nuevo("pedido", "corregir", dict(d)),
        )

    if callback == "pedido:corregir:gramos":
        datos = {k: v for k, v in d.items() if k != "monto"}
        datos["corrigiendo"] = "gramos"
        return estados.respuesta("¿Cuántos gramos?", [CANCELAR],
                                 estados.nuevo("pedido", "gramos", datos))

    if callback == "pedido:corregir:monto":
        return estados.respuesta("Escribe el monto.", [CANCELAR],
                                 estados.nuevo("pedido", "monto",
                                               {**d, "confirmar_despues_de_monto": True}))

    if callback == "pedido:corregir:cliente":
        return _pedir_cliente(estados.nuevo("pedido", "cliente",
                                            {**d, "confirmar_despues_de_cliente": True}))

    if callback == "pedido:corregir:fecha":
        return _pedir_fecha(estados.nuevo("pedido", "fecha", dict(d)))

    if callback == "pedido:volver":
        return _confirmar(n, estados.nuevo("pedido", "confirmar", dict(d)))

    return estados.respuesta("Usa los botones.", [CANCELAR], estado)
