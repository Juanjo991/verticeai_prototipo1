"""Comprar stock: gramos, monto, proveedor y confirmación con el nuevo promedio."""
from bot import estados
from reportes import gramos, parsear_gramos, parsear_monto, pesos

CANCELAR = ("cancelar", "❌ Cancelar")


def iniciar():
    return estados.respuesta("¿Cuántos gramos entraron?", [CANCELAR],
                             estados.nuevo("stock", "gramos"))


def _pedir_monto(estado, confirmar_despues=False):
    datos = dict(estado["datos"])
    if confirmar_despues or datos.get("confirmar_despues_de_monto"):
        datos["confirmar_despues_de_monto"] = True
    return estados.respuesta("¿Cuánto pagaste?", [CANCELAR],
                             estados.nuevo("stock", "monto", datos))


def _pedir_proveedor(n, estado):
    datos = dict(estado["datos"])
    proveedores = n.proveedores_recientes(2)
    datos["proveedores"] = proveedores
    botones = [(f"stock:prov:{i}", nombre) for i, nombre in enumerate(proveedores)]
    botones += [("stock:prov:nuevo", "➕ Nuevo"),
                ("stock:prov:saltar", "⏭️ Saltar"), CANCELAR]
    return estados.respuesta("¿A quién le compraste?", botones,
                             estados.nuevo("stock", "proveedor", datos))


def _confirmar(n, estado):
    d = estado["datos"]
    antes = n.stock()["gramos"]
    despues = antes + d["gramos"]
    costo_antes = n.costo_promedio()
    costo_despues = n.costo_promedio_con(d["gramos"], d["monto"])
    por_gramo = round(d["monto"] / d["gramos"])
    texto = (
        f"Compra de {gramos(d['gramos'])} por {pesos(d['monto'])}, "
        f"a {pesos(por_gramo)} el gramo.\n"
        f"Proveedor: {d.get('proveedor') or '—'}.\n"
        f"Stock {gramos(antes)} → {gramos(despues)}.\n"
        f"Costo promedio {pesos(costo_antes)} → {pesos(costo_despues)}."
    )
    return estados.respuesta(
        texto,
        [("stock:guardar", "✅ Guardar"), ("stock:corregir", "✏️ Corregir"), CANCELAR],
        estados.nuevo("stock", "confirmar", d),
    )


def _guardar(n, estado):
    d = estado["datos"]
    res = n.registrar_compra(gramos=d["gramos"], monto=d["monto"],
                             proveedor=d.get("proveedor"))
    if not res["ok"]:
        return estados.respuesta(f"No se pudo guardar: {res['error']}",
                                 [CANCELAR], estado)
    stock = n.stock()
    costo = n.costo_promedio()
    return estados.respuesta(
        f"Listo. Stock {gramos(stock['gramos'])}. "
        f"Costo promedio {pesos(costo)} por gramo.",
        [("a:stock", "📥 Anotar otra compra"),
         (f"anular:compra:{res['compra_id']}", "🗑️ Anular"), ("menu", "🏠 Menú")],
        None,
    )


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
        return _pedir_monto(estados.nuevo("stock", "monto", datos),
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
            return _confirmar(n, estados.nuevo("stock", "confirmar", datos))
        return _pedir_proveedor(n, estados.nuevo("stock", "monto", datos))

    if paso == "proveedor_nuevo":
        nombre = (entrada or "").strip()
        return _confirmar(n, estados.nuevo("stock", "confirmar",
                                           {**d, "proveedor": nombre or None}))

    return estados.respuesta("Usa los botones.", [CANCELAR], estado)


def boton(n, estado, callback):
    d = estado["datos"]

    if callback in ("cancelar", "menu"):
        return estados.respuesta("", [], None)

    if callback == "stock:prov:nuevo":
        return estados.respuesta("¿Cómo se llama el proveedor?", [CANCELAR],
                                 estados.nuevo("stock", "proveedor_nuevo", dict(d)))

    if callback == "stock:prov:saltar":
        return _confirmar(n, estados.nuevo("stock", "confirmar",
                                           {**d, "proveedor": None}))

    if callback.startswith("stock:prov:"):
        i = int(callback.split(":")[-1])
        proveedores = d.get("proveedores", [])
        nombre = proveedores[i] if 0 <= i < len(proveedores) else None
        return _confirmar(n, estados.nuevo("stock", "confirmar",
                                           {**d, "proveedor": nombre}))

    if callback == "stock:guardar":
        return _guardar(n, estado)

    if callback == "stock:corregir":
        return estados.respuesta(
            "¿Qué quieres cambiar?",
            [("stock:corregir:gramos", "⚖️ Gramos"),
             ("stock:corregir:monto", "💵 Monto"),
             ("stock:corregir:proveedor", "🚚 Proveedor"),
             ("stock:volver", "↩️ Volver a la confirmación")],
            estados.nuevo("stock", "corregir", dict(d)),
        )

    if callback == "stock:corregir:gramos":
        datos = {k: v for k, v in d.items() if k != "monto"}
        datos["corrigiendo"] = "gramos"
        return estados.respuesta("¿Cuántos gramos?", [CANCELAR],
                                 estados.nuevo("stock", "gramos", datos))

    if callback == "stock:corregir:monto":
        return estados.respuesta("Escribe el monto.", [CANCELAR],
                                 estados.nuevo("stock", "monto",
                                               {**d, "confirmar_despues_de_monto": True}))

    if callback == "stock:corregir:proveedor":
        return _pedir_proveedor(n, estados.nuevo("stock", "proveedor", dict(d)))

    if callback == "stock:volver":
        return _confirmar(n, estados.nuevo("stock", "confirmar", dict(d)))

    return estados.respuesta("Usa los botones.", [CANCELAR], estado)
