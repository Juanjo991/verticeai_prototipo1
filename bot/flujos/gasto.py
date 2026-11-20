"""Gasto del negocio: transporte, packaging u otro."""
from bot import estados
from reportes import parsear_monto, pesos

CANCELAR = ("cancelar", "❌ Cancelar")
CATEGORIAS = ("transporte", "packaging", "otro")
NOMBRES = {"transporte": "transporte", "packaging": "packaging", "otro": "otro"}


def iniciar():
    return estados.respuesta(
        "¿Qué gasto?",
        [("gasto:cat:transporte", "🚗 Transporte"),
         ("gasto:cat:packaging", "🛍️ Packaging"),
         ("gasto:cat:otro", "📝 Otro"), CANCELAR],
        estados.nuevo("gasto", "categoria"),
    )


def _pedir_monto(estado):
    return estados.respuesta("¿Cuánto?", [CANCELAR],
                             estados.nuevo("gasto", "monto", dict(estado["datos"])))


def _confirmar(n, estado):
    d = estado["datos"]
    caja = n.donde_esta_la_plata()["caja"]
    texto = (f"Gasto de {pesos(d['monto'])} en {NOMBRES[d['categoria']]}.\n"
             f"Caja del negocio: {pesos(caja)} → {pesos(caja - d['monto'])}.")
    if d.get("nota"):
        texto += f"\nNota: {d['nota']}."
    return estados.respuesta(
        texto,
        [("gasto:guardar", "✅ Guardar"), ("gasto:corregir", "✏️ Corregir"), CANCELAR],
        estados.nuevo("gasto", "confirmar", d),
    )


def _guardar(n, estado):
    d = estado["datos"]
    res = n.registrar_gasto(d["categoria"], d["monto"], nota=d.get("nota"))
    if not res["ok"]:
        return estados.respuesta(f"No se pudo guardar: {res['error']}",
                                 [CANCELAR], estado)
    caja = n.caja()
    return estados.respuesta(
        f"Listo. Gastos del mes: {pesos(caja['gastos'])}.",
        [("a:gasto", "💸 Anotar otro"),
         (f"anular:gasto:{res['id']}", "🗑️ Anular"), ("menu", "🏠 Menú")],
        None,
    )


def texto(n, estado, entrada):
    paso = estado["paso"]
    d = estado["datos"]

    if paso == "monto":
        m = parsear_monto(entrada)
        if m is None:
            return estados.respuesta("No entendí. Escríbelo así: 1000, 1.000 o 1k.",
                                     [CANCELAR], estado)
        datos = {**d, "monto": m}
        if d["categoria"] == "otro":
            return estados.respuesta("Escribe una nota corta.",
                                     [("gasto:nota_saltar", "⏭️ Saltar"), CANCELAR],
                                     estados.nuevo("gasto", "nota", datos))
        return _confirmar(n, estados.nuevo("gasto", "confirmar", datos))

    if paso == "nota":
        datos = {**d, "nota": (entrada or "").strip() or None}
        return _confirmar(n, estados.nuevo("gasto", "confirmar", datos))

    return estados.respuesta("Usa los botones.", [CANCELAR], estado)


def boton(n, estado, callback):
    d = estado["datos"]

    if callback in ("cancelar", "menu"):
        return estados.respuesta("", [], None)

    if callback.startswith("gasto:cat:"):
        categoria = callback.split(":")[-1]
        if categoria not in CATEGORIAS:
            return estados.respuesta("Categoría desconocida.", [CANCELAR], estado)
        return _pedir_monto(estados.nuevo("gasto", "monto",
                                          {**d, "categoria": categoria}))

    if callback == "gasto:nota_saltar":
        datos = {**d, "nota": None}
        return _confirmar(n, estados.nuevo("gasto", "confirmar", datos))

    if callback == "gasto:guardar":
        return _guardar(n, estado)

    if callback == "gasto:corregir":
        return estados.respuesta(
            "¿Qué quieres cambiar?",
            [("gasto:corregir:monto", "💵 Monto"),
             ("gasto:corregir:cat", "🚗 Categoría"),
             ("gasto:volver", "↩️ Volver a la confirmación")],
            estados.nuevo("gasto", "corregir", dict(d)),
        )

    if callback == "gasto:corregir:monto":
        return estados.respuesta("Escribe el monto.", [CANCELAR],
                                 estados.nuevo("gasto", "monto", dict(d)))

    if callback == "gasto:corregir:cat":
        return estados.respuesta(
            "¿Qué gasto?",
            [("gasto:cat:transporte", "🚗 Transporte"),
             ("gasto:cat:packaging", "🛍️ Packaging"),
             ("gasto:cat:otro", "📝 Otro"), CANCELAR],
            estados.nuevo("gasto", "categoria", dict(d)),
        )

    if callback == "gasto:volver":
        return _confirmar(n, estados.nuevo("gasto", "confirmar", dict(d)))

    return estados.respuesta("Usa los botones.", [CANCELAR], estado)
