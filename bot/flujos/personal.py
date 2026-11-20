"""Plata personal: gasto, ingreso extra, retiro y ahorro."""
from bot import estados
from reportes import parsear_monto, pesos

CANCELAR = ("cancelar", "❌ Cancelar")
CATEGORIAS = ("comida", "transporte", "ocio", "salud", "ropa", "otro")
TIPOS = ("trabajo", "regalo", "otro")
NOMBRES = {"comida": "comida", "transporte": "transporte", "ocio": "ocio",
           "salud": "salud", "ropa": "ropa", "otro": "otro",
           "trabajo": "trabajo", "regalo": "regalo"}


def iniciar(tipo):
    if tipo == "gasto":
        return estados.respuesta(
            "¿En qué?",
            [("personal:cat:comida", "🍔 Comida"),
             ("personal:cat:transporte", "🚌 Transporte"),
             ("personal:cat:ocio", "🎉 Ocio"),
             ("personal:cat:salud", "💊 Salud"),
             ("personal:cat:ropa", "👕 Ropa"),
             ("personal:cat:otro", "📝 Otro"), CANCELAR],
            estados.nuevo("personal", "categoria", {"tipo": "gasto"}),
        )
    if tipo == "ingreso":
        return estados.respuesta(
            "¿De qué?",
            [("personal:tipo:trabajo", "💼 Trabajo"),
             ("personal:tipo:regalo", "🎁 Regalo"),
             ("personal:tipo:otro", "📝 Otro"), CANCELAR],
            estados.nuevo("personal", "tipo_ingreso", {"tipo": "ingreso"}),
        )
    if tipo in ("retiro", "ahorro"):
        return estados.respuesta("¿Cuánto?", [CANCELAR],
                                 estados.nuevo("personal", "monto", {"tipo": tipo}))
    return estados.respuesta("Tipo desconocido.", [CANCELAR], None)


def _pedir_monto(estado):
    return estados.respuesta("¿Cuánto?", [CANCELAR],
                             estados.nuevo("personal", "monto", dict(estado["datos"])))


def _confirmar(n, estado):
    d = estado["datos"]
    tipo = d["tipo"]
    if tipo == "gasto":
        texto = f"Gasto personal de {pesos(d['monto'])} en {NOMBRES[d['categoria']]}."
    elif tipo == "ingreso":
        texto = f"Ingreso extra de {pesos(d['monto'])} por {NOMBRES[d['tipo_ingreso']]}."
    elif tipo == "retiro":
        plata = n.donde_esta_la_plata()
        texto = (f"Retiro de {pesos(d['monto'])}.\n"
                 f"Caja: {pesos(plata['caja'])} → {pesos(plata['caja'] - d['monto'])}.")
    else:
        plata = n.donde_esta_la_plata()
        texto = (f"Ahorro de {pesos(d['monto'])}.\n"
                 f"Ahorro acumulado: {pesos(plata['ahorro'])} → "
                 f"{pesos(plata['ahorro'] + d['monto'])}.")
    return estados.respuesta(
        texto,
        [("personal:guardar", "✅ Guardar"),
         ("personal:corregir", "✏️ Corregir"), CANCELAR],
        estados.nuevo("personal", "confirmar", d),
    )


def _guardar(n, estado):
    d = estado["datos"]
    tipo = d["tipo"]
    if tipo == "gasto":
        res = n.registrar_gasto_personal(d["categoria"], d["monto"])
        tabla = "gasto_personal"
        texto = f"Listo. Gastos personales del mes: {pesos(n.resumen_personal()['gastos'])}."
    elif tipo == "ingreso":
        res = n.registrar_ingreso(d["tipo_ingreso"], d["monto"])
        tabla = "ingreso"
        texto = f"Listo. Ingresos extra del mes: {pesos(n.resumen_personal()['ingresos'])}."
    else:
        res = n.distribuir(tipo, d["monto"])
        tabla = "transferencia"
        plata = n.donde_esta_la_plata()
        if tipo == "retiro":
            texto = (f"Listo. Retiraste {pesos(d['monto'])}. "
                     f"Caja: {pesos(plata['caja'])}.")
        else:
            texto = (f"Listo. Ahorraste {pesos(d['monto'])}. "
                     f"Ahorro: {pesos(plata['ahorro'])}.")
        if tipo == "retiro" and res.get("excede_caja"):
            texto += "\nOjo: retiraste más de lo que había en caja."

    if not res["ok"]:
        return estados.respuesta(f"No se pudo guardar: {res['error']}",
                                 [CANCELAR], estado)
    return estados.respuesta(
        texto,
        [(f"personal:{tipo}", "➕ Anotar otro"),
         (f"anular:{tabla}:{res['id']}", "🗑️ Anular"), ("menu", "🏠 Menú")],
        None,
    )


def texto(n, estado, entrada):
    if estado["paso"] != "monto":
        return estados.respuesta("Usa los botones.", [CANCELAR], estado)
    m = parsear_monto(entrada)
    if m is None:
        return estados.respuesta("No entendí. Escríbelo así: 1000, 1.000 o 1k.",
                                 [CANCELAR], estado)
    datos = {**estado["datos"], "monto": m}
    return _confirmar(n, estados.nuevo("personal", "confirmar", datos))


def boton(n, estado, callback):
    d = estado["datos"]

    if callback in ("cancelar", "menu"):
        return estados.respuesta("", [], None)

    if callback.startswith("personal:cat:"):
        categoria = callback.split(":")[-1]
        if categoria not in CATEGORIAS:
            return estados.respuesta("Categoría desconocida.", [CANCELAR], estado)
        return _pedir_monto(estados.nuevo("personal", "monto",
                                          {**d, "categoria": categoria}))

    if callback.startswith("personal:tipo:"):
        tipo_ingreso = callback.split(":")[-1]
        if tipo_ingreso not in TIPOS:
            return estados.respuesta("Tipo desconocido.", [CANCELAR], estado)
        return _pedir_monto(estados.nuevo("personal", "monto",
                                          {**d, "tipo_ingreso": tipo_ingreso}))

    if callback == "personal:guardar":
        return _guardar(n, estado)

    if callback == "personal:corregir":
        return estados.respuesta(
            "¿Qué quieres cambiar?",
            [("personal:corregir:monto", "💵 Monto"),
             ("personal:volver", "↩️ Volver a la confirmación")],
            estados.nuevo("personal", "corregir", dict(d)),
        )

    if callback == "personal:corregir:monto":
        return estados.respuesta("Escribe el monto.", [CANCELAR],
                                 estados.nuevo("personal", "monto", dict(d)))

    if callback == "personal:volver":
        return _confirmar(n, estados.nuevo("personal", "confirmar", dict(d)))

    return estados.respuesta("Usa los botones.", [CANCELAR], estado)
